import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  rateSchema,
  ratingResponseSchema,
  Role,
  traineeRatingsResponseSchema,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { RatingsService } from './ratings.service';

class RateDto extends createZodDto(rateSchema) {}
class RatingResponseDto extends createZodDto(ratingResponseSchema) {}
class TraineeRatingsResponseDto extends createZodDto(traineeRatingsResponseSchema) {}

/**
 * FR-HIR-05: the employer rates the trainee (E5) and the trainee rates the
 * employer (T5), once each per completed task; editable for 48 hours.
 */
@ApiTags('ratings')
@Roles(Role.EMPLOYER, Role.TRAINEE)
@Controller('ratings')
export class RatingsController {
  constructor(private readonly ratings: RatingsService) {}

  @Post('tasks/:taskId')
  @ZodResponse({ status: 201, type: RatingResponseDto })
  async rate(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() body: RateDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { rating: await this.ratings.rate(user, taskId, body) };
  }

  @Patch('tasks/:taskId')
  @ZodResponse({ status: 200, type: RatingResponseDto })
  async edit(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() body: RateDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { rating: await this.ratings.edit(user, taskId, body) };
  }
}

/** T5 My ratings (FR-TRN-06). */
@ApiTags('trainee')
@Roles(Role.TRAINEE)
@Controller('trainee')
export class TraineeRatingsController {
  constructor(private readonly ratings: RatingsService) {}

  @Get('ratings')
  @ZodResponse({ status: 200, type: TraineeRatingsResponseDto })
  async list(@CurrentUser() user: AuthUser) {
    return this.ratings.traineeRatings(user.id);
  }
}
