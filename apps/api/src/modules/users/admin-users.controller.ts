import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@up-skills-hub/shared';
import { ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import {
  AdminUserListResponseDto,
  AdminUserResponseDto,
  InviteAdminDto,
  SecuritySettingsDto,
  UpdateAdminAccountDto,
} from './admin-users.dto';
import { AdminUsersService } from './admin-users.service';

/** AD11 Settings (FR-ADM-10): staff accounts, your own account, security. Admins only. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminUsersController {
  constructor(private readonly admins: AdminUsersService) {}

  @Get('users')
  @ZodResponse({ status: 200, type: AdminUserListResponseDto })
  async list(@CurrentUser() me: AuthUser) {
    return this.admins.list(me.id);
  }

  /** Creates the account and emails a temporary password. */
  @Post('users')
  @HttpCode(HttpStatus.CREATED)
  @ZodResponse({ status: 201, type: AdminUserResponseDto })
  async invite(@Body() body: InviteAdminDto, @CurrentUser() me: AuthUser) {
    return { user: await this.admins.invite(me.id, body) };
  }

  @Post('users/:id/resend-login')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminUserResponseDto })
  async resendLogin(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return { user: await this.admins.resendLogin(me.id, id) };
  }

  @Post('users/:id/deactivate')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminUserResponseDto })
  async deactivate(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return { user: await this.admins.deactivate(me.id, id) };
  }

  @Post('users/:id/reactivate')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminUserResponseDto })
  async reactivate(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return { user: await this.admins.reactivate(me.id, id) };
  }

  /** My account: your name. Change your password with POST /auth/password/change. */
  @Patch('account')
  @ZodResponse({ status: 200, type: AdminUserResponseDto })
  async updateAccount(@Body() body: UpdateAdminAccountDto, @CurrentUser() me: AuthUser) {
    return { user: await this.admins.updateAccount(me.id, body) };
  }

  @Get('settings/security')
  @ZodResponse({ status: 200, type: SecuritySettingsDto })
  security() {
    return this.admins.security();
  }
}
