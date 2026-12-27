import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentsModule } from '../payments/payments.module';
import { SettingsModule } from '../settings/settings.module';
import { AdminTasksController } from './admin-tasks.controller';
import { AdminTasksService } from './admin-tasks.service';
import { Application } from './application.entity';
import {
  EmployerJobsController,
  JobsController,
  TraineeApplicationsController,
} from './jobs.controller';
import { JobsService } from './jobs.service';
import { Task } from './task.entity';
import { TaskExpiryService } from './task-expiry.service';
import { TaskInvite } from './task-invite.entity';
import { EmployerTasksController, TaskFilesController } from './tasks.controller';
import { TasksService } from './tasks.service';

/**
 * Marketplace tasks: posting (M5), AD4 approvals, browsing and applying
 * (M3, M4), My Jobs (E2) and the daily expiry. Status rules live in task-status.ts.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Task, Application, TaskInvite]),
    SettingsModule,
    PaymentsModule,
  ],
  controllers: [
    EmployerTasksController,
    TaskFilesController,
    AdminTasksController,
    JobsController,
    TraineeApplicationsController,
    EmployerJobsController,
  ],
  providers: [TasksService, AdminTasksService, JobsService, TaskExpiryService],
})
export class TasksModule {}
