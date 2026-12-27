import { Module } from '@nestjs/common';
import { AdminOverviewService } from './admin-overview.service';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

/** Admin figures and charts (AD1 overview; AD8 reports, FR-ADM-09). */
@Module({
  controllers: [ReportsController],
  providers: [AdminOverviewService, ReportsService],
})
export class ReportsModule {}
