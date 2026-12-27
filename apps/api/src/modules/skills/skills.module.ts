import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Skill } from './skill.entity';
import { AdminSkillsController, SkillsController } from './skills.controller';
import { SkillsService } from './skills.service';

/** The skills list (AD9) used by trainee profiles and, later, tasks. */
@Module({
  imports: [TypeOrmModule.forFeature([Skill])],
  controllers: [SkillsController, AdminSkillsController],
  providers: [SkillsService],
  exports: [SkillsService, TypeOrmModule],
})
export class SkillsModule {}
