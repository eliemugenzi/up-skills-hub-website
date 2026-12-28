import { Module } from '@nestjs/common';
import { TrainersModule } from '../trainers/trainers.module';
import { AdminOverviewService } from './admin-overview.service';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

/** Admin figures and charts (AD1 overview; AD8 reports, FR-ADM-09). */
@Module({
  imports: [TrainersModule],
  controllers: [ReportsController],
  providers: [AdminOverviewService, ReportsService],
})
export class ReportsModule {}
