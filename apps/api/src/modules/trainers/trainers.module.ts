import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminTrainersController } from './admin-trainers.controller';
import { TrainerAreaController } from './trainer-area.controller';
import { TrainerAssignmentHistory } from './trainer-assignment-history.entity';
import { TrainerAssignment } from './trainer-assignment.entity';
import { TrainerAssignmentsService } from './trainer-assignments.service';
import { TrainerSubject } from './trainer-subject.entity';
import { TrainersService } from './trainers.service';

/** SRD 5.2: trainers, what they teach and who they are assigned to. */
@Module({
  imports: [
    TypeOrmModule.forFeature([TrainerSubject, TrainerAssignment, TrainerAssignmentHistory]),
  ],
  controllers: [AdminTrainersController, TrainerAreaController],
  providers: [TrainersService, TrainerAssignmentsService],
  exports: [TrainerAssignmentsService],
})
export class TrainersModule {}
