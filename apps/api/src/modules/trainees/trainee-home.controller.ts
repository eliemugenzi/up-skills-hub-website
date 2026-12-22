import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Role, traineeHomeResponseSchema } from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { TraineeHomeService } from './trainee-home.service';

class TraineeHomeResponseDto extends createZodDto(traineeHomeResponseSchema) {}

@ApiTags('trainee')
@Roles(Role.TRAINEE)
@Controller('trainee')
export class TraineeHomeController {
  constructor(private readonly home: TraineeHomeService) {}

  /** AD3/AD4: the signed-in trainee's or intern's dashboard home. */
  @Get('home')
  @ZodResponse({ status: 200, type: TraineeHomeResponseDto })
  async getHome(@CurrentUser() user: AuthUser) {
    return this.home.home(user.id);
  }
}
