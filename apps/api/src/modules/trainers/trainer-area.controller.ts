import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role } from '@up-skills-hub/shared';
import { ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { TrainerAssignmentsService } from './trainer-assignments.service';
import { TrainerMeDto, TrainerPeopleResponseDto, UpdateTrainerAccountDto } from './trainers.dto';
import { TrainersService } from './trainers.service';

/** The trainer's own area (/trainer): only the people assigned to them (FR-TRA-09). */
@ApiTags('trainer')
@Roles(Role.TRAINER)
@Controller('trainer')
export class TrainerAreaController {
  constructor(
    private readonly trainers: TrainersService,
    private readonly assignments: TrainerAssignmentsService,
  ) {}

  /** TR2 My trainees & interns. */
  @Get('people')
  @ZodResponse({ status: 200, type: TrainerPeopleResponseDto })
  async people(@CurrentUser() me: AuthUser) {
    return { people: await this.assignments.peopleOf(me.id) };
  }

  @Get('me')
  @ZodResponse({ status: 200, type: TrainerMeDto })
  async me(@CurrentUser() me: AuthUser) {
    return this.trainers.me(me.id);
  }

  /** My account: their name. Passwords change through POST /auth/password/change. */
  @Patch('account')
  @ZodResponse({ status: 200, type: TrainerMeDto })
  async updateAccount(@Body() body: UpdateTrainerAccountDto, @CurrentUser() me: AuthUser) {
    return this.trainers.updateName(me.id, body.name);
  }
}
