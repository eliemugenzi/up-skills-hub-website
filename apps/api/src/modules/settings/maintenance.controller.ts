import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  adminMaintenanceResponseSchema,
  maintenanceInputSchema,
  Role,
  siteStatusResponseSchema,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import { SettingsService } from './settings.service';

class SiteStatusResponseDto extends createZodDto(siteStatusResponseSchema) {}
class MaintenanceInputDto extends createZodDto(maintenanceInputSchema) {}
class AdminMaintenanceResponseDto extends createZodDto(adminMaintenanceResponseSchema) {}

/** S5: whether the site is in maintenance mode, for the web app and the maintenance page. */
@ApiTags('content')
@Controller('status')
export class SiteStatusController {
  constructor(private readonly settings: SettingsService) {}

  @Public()
  @Get()
  @ZodResponse({ status: 200, type: SiteStatusResponseDto })
  async get() {
    return { maintenance: await this.settings.maintenance() };
  }
}

/** AD11 Maintenance: the switch, the expected return time and what's changing. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin/settings/maintenance')
export class AdminMaintenanceController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @ZodResponse({ status: 200, type: AdminMaintenanceResponseDto })
  async get() {
    return { maintenance: await this.settings.adminMaintenance() };
  }

  @Put()
  @ZodResponse({ status: 200, type: AdminMaintenanceResponseDto })
  async update(@Body() body: MaintenanceInputDto, @CurrentUser() user: AuthUser) {
    return { maintenance: await this.settings.updateMaintenance(user.id, body) };
  }
}
