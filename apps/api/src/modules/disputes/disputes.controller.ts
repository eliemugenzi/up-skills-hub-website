import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  adminDisputeDetailResponseSchema,
  adminDisputesQuerySchema,
  adminDisputesResponseSchema,
  adminReviewResponseSchema,
  adminReviewsQuerySchema,
  adminReviewsResponseSchema,
  hideReviewSchema,
  openDisputeSchema,
  resolveDisputeSchema,
  Role,
  taskDisputeResponseSchema,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { z } from 'zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { AdminReviewsService } from './admin-reviews.service';
import { DisputesService } from './disputes.service';

class OpenDisputeDto extends createZodDto(openDisputeSchema) {}
class TaskDisputeResponseDto extends createZodDto(taskDisputeResponseSchema) {}
class AdminDisputesQueryDto extends createZodDto(adminDisputesQuerySchema) {}
class AdminDisputesResponseDto extends createZodDto(adminDisputesResponseSchema) {}
class AdminDisputeDetailResponseDto extends createZodDto(adminDisputeDetailResponseSchema) {}
class ResolveDisputeDto extends createZodDto(resolveDisputeSchema) {}
class AdminReviewsQueryDto extends createZodDto(adminReviewsQuerySchema) {}
class AdminReviewsResponseDto extends createZodDto(adminReviewsResponseSchema) {}
class AdminReviewResponseDto extends createZodDto(adminReviewResponseSchema) {}
class HideReviewDto extends createZodDto(hideReviewSchema) {}
class OpenCountResponseDto extends createZodDto(z.object({ open: z.number().int() })) {}

/** FR-HIR-07: the employer or the hired trainee opens a dispute on their task. */
@ApiTags('disputes')
@Roles(Role.EMPLOYER, Role.TRAINEE)
@Controller('tasks')
export class DisputesController {
  constructor(private readonly disputes: DisputesService) {}

  @Post(':id/dispute')
  @ZodResponse({ status: 201, type: TaskDisputeResponseDto })
  async open(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: OpenDisputeDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { dispute: await this.disputes.open(user, id, body) };
  }
}

/** AD14 Disputes and reviews (FR-ADM-06). */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminDisputesController {
  constructor(
    private readonly disputes: DisputesService,
    private readonly reviews: AdminReviewsService,
  ) {}

  /** The sidebar badge. */
  @Get('disputes/open-count')
  @ZodResponse({ status: 200, type: OpenCountResponseDto })
  async openCount() {
    return { open: await this.disputes.openCount() };
  }

  @Get('disputes')
  @ZodResponse({ status: 200, type: AdminDisputesResponseDto })
  async list(@Query() query: AdminDisputesQueryDto) {
    return this.disputes.list(query);
  }

  @Get('disputes/:id')
  @ZodResponse({ status: 200, type: AdminDisputeDetailResponseDto })
  async detail(@Param('id', ParseUUIDPipe) id: string) {
    return { dispute: await this.disputes.detail(id) };
  }

  @Post('disputes/:id/resolve')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminDisputeDetailResponseDto })
  async resolve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ResolveDisputeDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { dispute: await this.disputes.resolve(user.id, id, body) };
  }

  @Get('reviews')
  @ZodResponse({ status: 200, type: AdminReviewsResponseDto })
  async listReviews(@Query() query: AdminReviewsQueryDto) {
    return this.reviews.list(query);
  }

  @Post('reviews/:id/hide')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminReviewResponseDto })
  async hide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: HideReviewDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { review: await this.reviews.hide(user.id, id, body.reason) };
  }

  @Delete('reviews/:id/hide')
  @ZodResponse({ status: 200, type: AdminReviewResponseDto })
  async restore(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return { review: await this.reviews.restore(user.id, id) };
  }
}
