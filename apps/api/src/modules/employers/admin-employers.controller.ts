import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@up-skills-hub/shared';
import { ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import {
  EmployerDetailResponseDto,
  EmployerListQueryDto,
  EmployerListResponseDto,
  RejectEmployerDto,
} from './admin-employers.dto';
import { AdminEmployersService } from './admin-employers.service';

/** AD3 Employer approvals (FR-ADM-02). Admins only. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin/employers')
export class AdminEmployersController {
  constructor(private readonly employers: AdminEmployersService) {}

  @Get()
  @ZodResponse({ status: 200, type: EmployerListResponseDto })
  async list(@Query() query: EmployerListQueryDto) {
    return this.employers.list(query);
  }

  @Get(':id')
  @ZodResponse({ status: 200, type: EmployerDetailResponseDto })
  async detail(@Param('id', ParseUUIDPipe) id: string) {
    return { employer: await this.employers.detail(id) };
  }

  /** Activates the account and emails a temporary password (FR-AUTH-04). */
  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: EmployerDetailResponseDto })
  async approve(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    return { employer: await this.employers.approve(id, admin.id) };
  }

  /** The reason is emailed to the applicant. */
  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: EmployerDetailResponseDto })
  async reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RejectEmployerDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { employer: await this.employers.reject(id, body.reason, admin.id) };
  }

  @Post(':id/deactivate')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: EmployerDetailResponseDto })
  async deactivate(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    return { employer: await this.employers.deactivate(id, admin.id) };
  }

  @Post(':id/reactivate')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: EmployerDetailResponseDto })
  async reactivate(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    return { employer: await this.employers.reactivate(id, admin.id) };
  }

  /** Emails a new temporary password; the employer is signed out everywhere. */
  @Post(':id/resend-login')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: EmployerDetailResponseDto })
  async resendLogin(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    return { employer: await this.employers.resendLogin(id, admin.id) };
  }
}
