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
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { TrainerAssignmentsService } from './trainer-assignments.service';
import {
  ChangeTrainerDto,
  ChangeTrainerResponseDto,
  InviteTrainerDto,
  TrainerDeactivatedResponseDto,
  TrainerListResponseDto,
  TrainerResponseDto,
  TrainerSavedResponseDto,
  TrainerSubjectsResponseDto,
  UpdateTrainerDto,
} from './trainers.dto';
import { TrainersService } from './trainers.service';

/** AD11 Staff → trainers and AD2 trainer changes (SRD 5.2, FR-ADM-14). Admins only. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminTrainersController {
  constructor(
    private readonly trainers: TrainersService,
    private readonly assignments: TrainerAssignmentsService,
  ) {}

  @Get('trainers')
  @ZodResponse({ status: 200, type: TrainerListResponseDto })
  async list() {
    return { trainers: await this.trainers.list() };
  }

  /** The programs and internship areas a trainer can teach. */
  @Get('trainers/subjects')
  @ZodResponse({ status: 200, type: TrainerSubjectsResponseDto })
  async subjects() {
    return { subjects: await this.trainers.subjectOptions() };
  }

  /** Creates the account, emails a temporary password and assigns Unassigned people they teach. */
  @Post('trainers')
  @HttpCode(HttpStatus.CREATED)
  @ZodResponse({ status: 201, type: TrainerSavedResponseDto })
  async invite(@Body() body: InviteTrainerDto, @CurrentUser() me: AuthUser) {
    return this.trainers.invite(me.id, body);
  }

  @Patch('trainers/:id')
  @ZodResponse({ status: 200, type: TrainerSavedResponseDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateTrainerDto,
    @CurrentUser() me: AuthUser,
  ) {
    return this.trainers.update(me.id, id, body);
  }

  @Post('trainers/:id/resend-login')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: TrainerResponseDto })
  async resendLogin(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return { trainer: await this.trainers.resendLogin(me.id, id) };
  }

  /** FR-TRA-08: their people become Unassigned. */
  @Post('trainers/:id/deactivate')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: TrainerDeactivatedResponseDto })
  async deactivate(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.trainers.deactivate(me.id, id);
  }

  @Post('trainers/:id/reactivate')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: TrainerSavedResponseDto })
  async reactivate(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return this.trainers.reactivate(me.id, id);
  }

  /** FR-TRA-05: change the trainer of one person's program, or of several in one program. */
  @Post('trainer-assignments')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: ChangeTrainerResponseDto })
  async change(@Body() body: ChangeTrainerDto, @CurrentUser() me: AuthUser) {
    return { changed: await this.assignments.change(body, me.id) };
  }
}
