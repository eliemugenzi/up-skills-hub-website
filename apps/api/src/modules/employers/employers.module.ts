import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmployerProfile } from './employer-profile.entity';
import { EmployerHomeController } from './employer-home.controller';
import { EmployersController } from './employers.controller';
import { EmployersService } from './employers.service';

@Module({
  imports: [TypeOrmModule.forFeature([EmployerProfile])],
  controllers: [EmployersController, EmployerHomeController],
  providers: [EmployersService],
})
export class EmployersModule {}
