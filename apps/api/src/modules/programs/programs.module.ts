import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminProgramsController } from './admin-programs.controller';
import { AdminProgramsService } from './admin-programs.service';
import { ProgramAnnouncement } from './program-announcement.entity';
import { ProgramAnnouncementsController } from './program-announcements.controller';
import { ProgramAnnouncementsService } from './program-announcements.service';
import { InternshipLevel, Program, ProgramOption } from './program.entity';
import { ProgramsController } from './programs.controller';
import { ProgramsService } from './programs.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Program, ProgramOption, InternshipLevel, ProgramAnnouncement]),
  ],
  controllers: [ProgramsController, AdminProgramsController, ProgramAnnouncementsController],
  providers: [ProgramsService, AdminProgramsService, ProgramAnnouncementsService],
  exports: [ProgramsService],
})
export class ProgramsModule {}
