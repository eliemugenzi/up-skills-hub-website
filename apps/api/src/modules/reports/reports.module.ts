import { Module } from '@nestjs/common';
import { AdminOverviewService } from './admin-overview.service';
import { ReportsController } from './reports.controller';

/** Admin figures and charts (AD1 overview; FR-ADM reports later). */
@Module({
  controllers: [ReportsController],
  providers: [AdminOverviewService],
})
export class ReportsModule {}
