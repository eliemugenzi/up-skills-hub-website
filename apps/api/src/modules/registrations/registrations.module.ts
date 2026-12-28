import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProgramsModule } from '../programs/programs.module';
import { TraineesModule } from '../trainees/trainees.module';
import { TrainersModule } from '../trainers/trainers.module';
import { Registration, RegistrationChoice, RegistrationPayment } from './registration.entity';
import { AdminRegistrationsController, RegistrationsController } from './registrations.controller';
import { RegistrationsService } from './registrations.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Registration, RegistrationChoice, RegistrationPayment]),
    ProgramsModule,
    TraineesModule,
    TrainersModule,
  ],
  controllers: [RegistrationsController, AdminRegistrationsController],
  providers: [RegistrationsService],
})
export class RegistrationsModule {}
