import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@up-skills-hub/shared';
import { ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import {
  AdminSkillListResponseDto,
  AdminSkillResponseDto,
  CreateSkillDto,
  MergeSkillDto,
  SkillListResponseDto,
  UpdateSkillDto,
} from './skills.dto';
import { SkillsService } from './skills.service';

/** The skills trainees pick from, and later the Browse Talent filter (FR-TAL-02). */
@ApiTags('skills')
@Controller('skills')
export class SkillsController {
  constructor(private readonly skills: SkillsService) {}

  @Public()
  @Get()
  @ZodResponse({ status: 200, type: SkillListResponseDto })
  async list() {
    return { skills: await this.skills.visibleSkills() };
  }
}

/** AD9 Skills list: add, rename, move, hide and merge (FR-ADM-08). */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin/skills')
export class AdminSkillsController {
  constructor(private readonly skills: SkillsService) {}

  @Get()
  @ZodResponse({ status: 200, type: AdminSkillListResponseDto })
  async list() {
    return { skills: await this.skills.adminSkills() };
  }

  @Post()
  @ZodResponse({ status: 201, type: AdminSkillResponseDto })
  async create(@Body() body: CreateSkillDto, @CurrentUser() user: AuthUser) {
    return { skill: await this.skills.create(body, user.id) };
  }

  @Patch(':id')
  @ZodResponse({ status: 200, type: AdminSkillResponseDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateSkillDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { skill: await this.skills.update(id, body, user.id) };
  }

  @Post(':id/merge')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminSkillListResponseDto })
  async merge(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: MergeSkillDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { skills: await this.skills.merge(id, body.intoId, user.id) };
  }
}
