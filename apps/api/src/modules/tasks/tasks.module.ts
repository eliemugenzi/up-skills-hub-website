import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentsModule } from '../payments/payments.module';
import { SettingsModule } from '../settings/settings.module';
import { AdminTasksController } from './admin-tasks.controller';
import { AdminTasksService } from './admin-tasks.service';
import { Task } from './task.entity';
import { EmployerTasksController, TaskFilesController } from './tasks.controller';
import { TasksService } from './tasks.service';

/** Marketplace tasks: posting (M5) and AD4 approvals. Status rules live in task-status.ts. */
@Module({
  imports: [TypeOrmModule.forFeature([Task]), SettingsModule, PaymentsModule],
  controllers: [EmployerTasksController, TaskFilesController, AdminTasksController],
  providers: [TasksService, AdminTasksService],
})
export class TasksModule {}
