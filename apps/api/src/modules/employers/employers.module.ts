import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminEmployersController } from './admin-employers.controller';
import { AdminEmployersService } from './admin-employers.service';
import { CompanyProfileController, EmployerLogoController } from './company-profile.controller';
import { CompanyProfileService } from './company-profile.service';
import { EmployerProfile } from './employer-profile.entity';
import { EmployerHomeController } from './employer-home.controller';
import { EmployersController } from './employers.controller';
import { EmployersService } from './employers.service';

/** Employer accounts: the sign-up request (FR-AUTH-05), AD3 approvals (FR-ADM-02) and the E7 company profile (FR-EMP-07). */
@Module({
  imports: [TypeOrmModule.forFeature([EmployerProfile])],
  controllers: [
    EmployersController,
    EmployerHomeController,
    AdminEmployersController,
    CompanyProfileController,
    EmployerLogoController,
  ],
  providers: [EmployersService, AdminEmployersService, CompanyProfileService],
})
export class EmployersModule {}
