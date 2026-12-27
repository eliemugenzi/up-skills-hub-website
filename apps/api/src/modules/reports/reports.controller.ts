import { Controller, Get, Header, Query, Res } from '@nestjs/common';
import { ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import { Role } from '@up-skills-hub/shared';
import { type Response } from 'express';
import { ZodResponse } from 'nestjs-zod';
import { Roles } from '../../common/decorators/auth.decorators';
import { AdminOverviewService } from './admin-overview.service';
import {
  AdminOverviewResponseDto,
  ReportsExportQueryDto,
  ReportsQueryDto,
  ReportsResponseDto,
} from './reports.dto';
import { ReportsService } from './reports.service';

@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin')
export class ReportsController {
  constructor(
    private readonly overview: AdminOverviewService,
    private readonly reports: ReportsService,
  ) {}

  /** AD1: the admin dashboard's home. */
  @Get('overview')
  @ZodResponse({ status: 200, type: AdminOverviewResponseDto })
  async getOverview() {
    return this.overview.overview();
  }

  /** AD8 Reports (FR-ADM-09). */
  @Get('reports')
  @ZodResponse({ status: 200, type: ReportsResponseDto })
  async getReports(@Query() query: ReportsQueryDto) {
    return this.reports.report(query);
  }

  /** AD8: the chosen reports as one CSV, a section each. */
  @Get('reports/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  @ApiProduces('text/csv')
  @ApiOkResponse({ description: 'CSV file', schema: { type: 'string' } })
  async export(@Query() query: ReportsExportQueryDto, @Res({ passthrough: true }) res: Response) {
    const { csv, filename } = await this.reports.csv(query);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return csv;
  }
}
