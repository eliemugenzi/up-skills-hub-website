import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminEmployersController } from './admin-employers.controller';
import { AdminEmployersService } from './admin-employers.service';
import { EmployerProfile } from './employer-profile.entity';
import { EmployerHomeController } from './employer-home.controller';
import { EmployersController } from './employers.controller';
import { EmployersService } from './employers.service';

/** Employer accounts: the public sign-up request (FR-AUTH-05) and AD3 approvals (FR-ADM-02). */
@Module({
  imports: [TypeOrmModule.forFeature([EmployerProfile])],
  controllers: [EmployersController, EmployerHomeController, AdminEmployersController],
  providers: [EmployersService, AdminEmployersService],
})
export class EmployersModule {}
