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
  applicantCardResponseSchema,
  applicationResponseSchema,
  applyForTaskSchema,
  cancelTaskResponseSchema,
  invitableTasksResponseSchema,
  inviteTraineeSchema,
  jobDetailResponseSchema,
  jobListQuerySchema,
  jobListResponseSchema,
  myJobsQuerySchema,
  myJobsResponseSchema,
  Role,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { z } from 'zod';
import {
  type AuthUser,
  CurrentUser,
  OptionalAuth,
  Public,
  Roles,
} from '../../common/decorators/auth.decorators';
import { JobsService } from './jobs.service';

class JobListQueryDto extends createZodDto(jobListQuerySchema) {}
class JobListResponseDto extends createZodDto(jobListResponseSchema) {}
class JobDetailResponseDto extends createZodDto(jobDetailResponseSchema) {}
class ApplyForTaskDto extends createZodDto(applyForTaskSchema) {}
class ApplicationResponseDto extends createZodDto(applicationResponseSchema) {}
class ApplicantCardResponseDto extends createZodDto(applicantCardResponseSchema) {}
class MyJobsQueryDto extends createZodDto(myJobsQuerySchema) {}
class MyJobsResponseDto extends createZodDto(myJobsResponseSchema) {}
class CancelTaskResponseDto extends createZodDto(cancelTaskResponseSchema) {}
class InvitableTasksResponseDto extends createZodDto(invitableTasksResponseSchema) {}
class InviteTraineeDto extends createZodDto(inviteTraineeSchema) {}
class InvitableQueryDto extends createZodDto(
  z.object({ slug: z.string().trim().min(1).max(80) }),
) {}

/** M3 Browse Jobs and M4 Task details (FR-JOB-01–03). */
@ApiTags('jobs')
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Public()
  @Get()
  @ZodResponse({ status: 200, type: JobListResponseDto })
  async list(@Query() query: JobListQueryDto) {
    return this.jobs.list(query);
  }

  /** Public; a signed-in trainee also gets their application, the employer their own view. */
  @Public()
  @OptionalAuth()
  @Get(':id')
  @ZodResponse({ status: 200, type: JobDetailResponseDto })
  async detail(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser | null) {
    return { job: await this.jobs.detail(user ?? null, id) };
  }
}

/** M4 apply and withdraw (FR-JOB-04), for trainees and interns. */
@ApiTags('trainee')
@Roles(Role.TRAINEE)
@Controller('trainee')
export class TraineeApplicationsController {
  constructor(private readonly jobs: JobsService) {}

  @Get('applicant-card')
  @ZodResponse({ status: 200, type: ApplicantCardResponseDto })
  async card(@CurrentUser() user: AuthUser) {
    return { card: await this.jobs.applicantCard(user.id) };
  }

  @Post('jobs/:id/application')
  @ZodResponse({ status: 201, type: ApplicationResponseDto })
  async apply(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ApplyForTaskDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { application: await this.jobs.apply(user.id, id, body) };
  }

  @Delete('jobs/:id/application')
  @ZodResponse({ status: 200, type: ApplicationResponseDto })
  async withdraw(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return { application: await this.jobs.withdraw(user.id, id) };
  }
}

/** E2 My Jobs (FR-EMP-02, FR-EMP-03) and M2 Hire Now (FR-PRF-03). */
@ApiTags('employer')
@Roles(Role.EMPLOYER)
@Controller('employer')
export class EmployerJobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get('jobs')
  @ZodResponse({ status: 200, type: MyJobsResponseDto })
  async myJobs(@Query() query: MyJobsQueryDto, @CurrentUser() user: AuthUser) {
    return this.jobs.myJobs(user.id, query);
  }

  @Post('tasks/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: CancelTaskResponseDto })
  async cancel(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.jobs.cancel(user.id, id);
  }

  /** The employer's open tasks, marked for this trainee. */
  @Get('invitable-tasks')
  @ZodResponse({ status: 200, type: InvitableTasksResponseDto })
  async invitable(@Query() query: InvitableQueryDto, @CurrentUser() user: AuthUser) {
    return { tasks: await this.jobs.invitableTasks(user.id, query.slug) };
  }

  @Post('tasks/:id/invites')
  @ZodResponse({ status: 201, type: InvitableTasksResponseDto })
  async invite(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: InviteTraineeDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { tasks: await this.jobs.invite(user.id, id, body.slug) };
  }
}
