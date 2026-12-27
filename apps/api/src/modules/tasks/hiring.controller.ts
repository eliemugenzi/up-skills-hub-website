import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  applicantsQuerySchema,
  applicantTasksResponseSchema,
  employerNavCountsResponseSchema,
  ErrorCode,
  hireApplicantResponseSchema,
  hireApplicantSchema,
  markDoneResponseSchema,
  reviewApplicationResponseSchema,
  reviewApplicationSchema,
  Role,
  taskApplicantsResponseSchema,
  traineeJobsQuerySchema,
  traineeJobsResponseSchema,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { HiringService } from './hiring.service';

class ApplicantsQueryDto extends createZodDto(applicantsQuerySchema) {}
class TaskApplicantsResponseDto extends createZodDto(taskApplicantsResponseSchema) {}
class ReviewApplicationDto extends createZodDto(reviewApplicationSchema) {}
class ReviewApplicationResponseDto extends createZodDto(reviewApplicationResponseSchema) {}
class HireApplicantDto extends createZodDto(hireApplicantSchema) {}
class HireApplicantResponseDto extends createZodDto(hireApplicantResponseSchema) {}
class ApplicantTasksResponseDto extends createZodDto(applicantTasksResponseSchema) {}
class EmployerNavCountsResponseDto extends createZodDto(employerNavCountsResponseSchema) {}
class TraineeJobsQueryDto extends createZodDto(traineeJobsQuerySchema) {}
class TraineeJobsResponseDto extends createZodDto(traineeJobsResponseSchema) {}
class MarkDoneResponseDto extends createZodDto(markDoneResponseSchema) {}

/** E3 Applicants: review and hire (FR-EMP-03, FR-HIR-01). */
@ApiTags('employer')
@Roles(Role.EMPLOYER)
@Controller('employer')
export class EmployerHiringController {
  constructor(private readonly hiring: HiringService) {}

  @Get('tasks/:id/applicants')
  @ZodResponse({ status: 200, type: TaskApplicantsResponseDto })
  async applicants(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ApplicantsQueryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.hiring.applicants(user.id, id, query);
  }

  @Patch('applications/:id')
  @ZodResponse({ status: 200, type: ReviewApplicationResponseDto })
  async review(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ReviewApplicationDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { application: await this.hiring.review(user.id, id, body) };
  }

  @Post('applications/:id/hire')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: HireApplicantResponseDto })
  async hire(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: HireApplicantDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { hired: await this.hiring.hire(user.id, id, body) };
  }

  /** Open and in-progress tasks with their applicants, for the Applicants page. */
  @Get('applicant-tasks')
  @ZodResponse({ status: 200, type: ApplicantTasksResponseDto })
  async applicantTasks(@CurrentUser() user: AuthUser) {
    return { tasks: await this.hiring.applicantTasks(user.id) };
  }

  @Get('nav-counts')
  @ZodResponse({ status: 200, type: EmployerNavCountsResponseDto })
  async navCounts(@CurrentUser() user: AuthUser) {
    return { newApplicants: await this.hiring.newApplicantCount(user.id) };
  }

  /** An applicant's photo or project image, for the employer they applied to. */
  @Get('applicant-files/:name')
  @Header('Cache-Control', 'private, max-age=300')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Content-Security-Policy', "default-src 'none'")
  @ApiProduces('image/png', 'image/jpeg', 'image/webp')
  @ApiOkResponse({ description: 'The image', schema: { type: 'string', format: 'binary' } })
  async file(@Param('name') name: string, @CurrentUser() user: AuthUser) {
    const file = await this.hiring.applicantFile(user.id, name);
    if (!file) throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'File not found.');
    return new StreamableFile(file.body, {
      type: file.contentType,
      length: file.size,
      disposition: 'inline',
    });
  }
}

/** T3 My jobs (FR-TRN-04, FR-TRN-05) and marking work done (FR-HIR-04). */
@ApiTags('trainee')
@Roles(Role.TRAINEE)
@Controller('trainee')
export class TraineeJobsController {
  constructor(private readonly hiring: HiringService) {}

  @Get('jobs')
  @ZodResponse({ status: 200, type: TraineeJobsResponseDto })
  async jobs(@Query() query: TraineeJobsQueryDto, @CurrentUser() user: AuthUser) {
    return this.hiring.traineeJobs(user.id, query);
  }

  @Post('jobs/:id/done')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: MarkDoneResponseDto })
  async markDone(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return this.hiring.markDone(user.id, id);
  }
}
