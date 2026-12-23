import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags } from '@nestjs/swagger';
import {
  type AdminLoginResponse,
  AdminLoginStep,
  AUTH_COOKIES,
  type ResetTokenStatus,
  type SessionResponse,
} from '@up-skills-hub/shared';
import { type Request, type Response } from 'express';
import { ZodResponse } from 'nestjs-zod';
import { AuthThrottle } from '../../common/decorators/auth-throttle.decorator';
import {
  AllowPasswordChange,
  type AuthUser,
  CurrentUser,
  Public,
} from '../../common/decorators/auth.decorators';
import { type Env } from '../../config/env';
import { type User } from '../users/user.entity';
import {
  clearAuthCookies,
  type CookieSettings,
  setAccessCookie,
  setRefreshCookie,
} from './auth-cookies';
import {
  AdminLoginResponseDto,
  AdminLoginDto,
  AdminVerifyDto,
  CheckResetTokenDto,
  EmployerLoginDto,
  ForgotPasswordDto,
  OkResponseDto,
  ResetPasswordDto,
  ResetTokenStatusDto,
  SessionResponseDto,
  ChangePasswordDto,
  SetPasswordDto,
  TraineeLoginDto,
} from './auth.dto';
import { AuthService, type IssuedSession } from './auth.service';

type LoggedInRequest = Request & { user: User };

const refreshCookieOf = (req: Request): string | undefined =>
  (req.cookies as Record<string, string> | undefined)?.[AUTH_COOKIES.REFRESH_TOKEN];

/** SRD §5. Sessions live in httpOnly cookies; response bodies never carry tokens. */
@ApiTags('auth')
@Controller('auth')
export class AuthController {
  private readonly cookies: CookieSettings;

  constructor(
    private readonly auth: AuthService,
    config: ConfigService<Env, true>,
  ) {
    this.cookies = {
      secure: config.get('COOKIE_SECURE', { infer: true }),
      accessMaxAgeSeconds: config.get('JWT_ACCESS_TTL_SECONDS', { infer: true }),
    };
  }

  /** FR-AUTH-01: Trainee or Intern ID + password. */
  @Public()
  @AuthThrottle()
  @UseGuards(AuthGuard('trainee-local'))
  @Post('login/trainee')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: SessionResponseDto })
  async loginTrainee(
    @Req() req: LoggedInRequest,
    @Body() body: TraineeLoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    return this.signIn(res, await this.auth.issueSession(req.user, body.remember));
  }

  /** FR-AUTH-04: employer email + password. Pending employers get ACCOUNT_PENDING. */
  @Public()
  @AuthThrottle()
  @UseGuards(AuthGuard('employer-local'))
  @Post('login/employer')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: SessionResponseDto })
  async loginEmployer(
    @Req() req: LoggedInRequest,
    @Body() body: EmployerLoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    return this.signIn(res, await this.auth.issueSession(req.user, body.remember));
  }

  /**
   * FR-AUTH-09 step 1: checks the staff password and emails a 6-digit code
   * (CODE_SENT), or signs in at once while ADMIN_LOGIN_CODE=OFF (SIGNED_IN).
   */
  @Public()
  @AuthThrottle()
  @UseGuards(AuthGuard('admin-local'))
  @Post('login/admin')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: AdminLoginResponseDto })
  async loginAdmin(
    @Req() req: LoggedInRequest,
    @Body() _body: AdminLoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AdminLoginResponse> {
    const result = await this.auth.startAdminLogin(req.user);
    if (result.step === AdminLoginStep.CODE_SENT) {
      return { step: result.step, challenge: result.challenge, user: null };
    }
    const { user } = this.signIn(res, result.session);
    return { step: result.step, challenge: null, user };
  }

  /** FR-AUTH-09 step 2: the emailed code completes the staff login. */
  @Public()
  @AuthThrottle()
  @Post('login/admin/verify')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: SessionResponseDto })
  async verifyAdmin(
    @Body() body: AdminVerifyDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    return this.signIn(res, await this.auth.verifyAdminChallenge(body.challengeId, body.code));
  }

  /** Swaps the refresh cookie for a new access and refresh cookie (rotation). */
  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: SessionResponseDto })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    const token = refreshCookieOf(req);
    try {
      return this.signIn(res, await this.auth.refresh(token ?? ''));
    } catch (error) {
      clearAuthCookies(res, this.cookies);
      throw error;
    }
  }

  /** Ends this browser's session. Works even when the access token has expired. */
  @Public()
  @Post('logout')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: OkResponseDto })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(refreshCookieOf(req));
    clearAuthCookies(res, this.cookies);
    return { ok: true as const };
  }

  /** The signed-in user. */
  @AllowPasswordChange()
  @Get('me')
  @ZodResponse({ status: 200, type: SessionResponseDto })
  async me(@CurrentUser() user: AuthUser): Promise<SessionResponse> {
    return { user: await this.auth.me(user) };
  }

  /**
   * Change your password while signed in: needs the current one. Keeps this
   * session and signs out every other one.
   */
  @AuthThrottle()
  @Post('password/change')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: SessionResponseDto })
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body() body: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    const result = await this.auth.changePassword(user, body);
    setAccessCookie(res, result.accessToken, this.cookies);
    return { user: result.user };
  }

  /** FR-AUTH-03: set a new password, only while a system-generated one must be changed. */
  @AllowPasswordChange()
  @AuthThrottle()
  @Post('password')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: SessionResponseDto })
  async setPassword(
    @CurrentUser() user: AuthUser,
    @Body() body: SetPasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionResponse> {
    const result = await this.auth.setPassword(user, body.newPassword);
    setAccessCookie(res, result.accessToken, this.cookies);
    return { user: result.user };
  }

  /** FR-AUTH-06: always answers the same, whether or not the account exists. */
  @Public()
  @AuthThrottle()
  @Post('forgot-password')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: OkResponseDto })
  async forgotPassword(@Body() body: ForgotPasswordDto) {
    await this.auth.forgotPassword(body);
    return { ok: true as const };
  }

  /** Lets the reset page show "expired" before the visitor types a new password. */
  @Public()
  @AuthThrottle()
  @Post('reset-password/check')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: ResetTokenStatusDto })
  checkResetToken(@Body() body: CheckResetTokenDto): Promise<ResetTokenStatus> {
    return this.auth.checkResetToken(body.token);
  }

  /** FR-AUTH-06: sets a new password from an emailed link and signs out every session. */
  @Public()
  @AuthThrottle()
  @Post('reset-password')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: OkResponseDto })
  async resetPassword(@Body() body: ResetPasswordDto) {
    await this.auth.resetPassword(body.token, body.newPassword);
    return { ok: true as const };
  }

  private signIn(res: Response, issued: IssuedSession): SessionResponse {
    setAccessCookie(res, issued.accessToken, this.cookies);
    setRefreshCookie(res, issued.refreshToken, issued.refreshMaxAgeSeconds, this.cookies);
    return { user: issued.user };
  }
}
