import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminProgramsController } from './admin-programs.controller';
import { AdminProgramsService } from './admin-programs.service';
import { InternshipLevel, Program, ProgramOption } from './program.entity';
import { ProgramsController } from './programs.controller';
import { ProgramsService } from './programs.service';

@Module({
  imports: [TypeOrmModule.forFeature([Program, ProgramOption, InternshipLevel])],
  controllers: [ProgramsController, AdminProgramsController],
  providers: [ProgramsService, AdminProgramsService],
  exports: [ProgramsService],
})
export class ProgramsModule {}
