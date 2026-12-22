import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@up-skills-hub/shared';
import { ZodResponse } from 'nestjs-zod';
import { Roles } from '../../common/decorators/auth.decorators';
import { AdminOverviewService } from './admin-overview.service';
import { AdminOverviewResponseDto } from './reports.dto';

@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin')
export class ReportsController {
  constructor(private readonly overview: AdminOverviewService) {}

  /** AD1: the admin dashboard's home. */
  @Get('overview')
  @ZodResponse({ status: 200, type: AdminOverviewResponseDto })
  async getOverview() {
    return this.overview.overview();
  }
}
