import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentsModule } from '../payments/payments.module';
import { MessagesModule } from '../messages/messages.module';
import { RatingsModule } from '../ratings/ratings.module';
import { SettingsModule } from '../settings/settings.module';
import { AdminTasksController } from './admin-tasks.controller';
import { AdminTasksService } from './admin-tasks.service';
import { Application } from './application.entity';
import { EmployerCompletionController, TraineeCompletionController } from './completion.controller';
import { CompletionService } from './completion.service';
import { DirectPayment } from './direct-payment.entity';
import {
  EmployerJobsController,
  JobsController,
  TraineeApplicationsController,
} from './jobs.controller';
import { JobsService } from './jobs.service';
import { Task } from './task.entity';
import { TaskExpiryService } from './task-expiry.service';
import { TaskInvite } from './task-invite.entity';
import { EmployerHiringController, TraineeJobsController } from './hiring.controller';
import { HiringService } from './hiring.service';
import { EmployerTasksController, TaskFilesController } from './tasks.controller';
import { TasksService } from './tasks.service';

/**
 * Marketplace tasks: posting (M5), AD4 approvals, browsing and applying
 * (M3, M4), My Jobs (E2), hiring (E3, T3), completion and payments (E5, E6) and the daily expiry. Status rules live in task-status.ts.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Task, Application, TaskInvite, DirectPayment]),
    SettingsModule,
    PaymentsModule,
    MessagesModule,
    RatingsModule,
  ],
  controllers: [
    EmployerTasksController,
    TaskFilesController,
    AdminTasksController,
    JobsController,
    TraineeApplicationsController,
    EmployerJobsController,
    EmployerHiringController,
    TraineeJobsController,
    EmployerCompletionController,
    TraineeCompletionController,
  ],
  providers: [
    TasksService,
    AdminTasksService,
    JobsService,
    HiringService,
    CompletionService,
    TaskExpiryService,
  ],
})
export class TasksModule {}
