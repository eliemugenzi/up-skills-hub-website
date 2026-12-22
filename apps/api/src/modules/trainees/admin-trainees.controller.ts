import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { ErrorCode, Role, TRAINEE_IMPORT_MAX_BYTES } from '@up-skills-hub/shared';
import { ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import {
  CompleteEnrolmentDto,
  CreateTraineeDto,
  CreateTraineeResponseDto,
  SetInternshipStageDto,
  TraineeBulkDto,
  TraineeBulkResponseDto,
  TraineeDetailResponseDto,
  TraineeImportFormDto,
  TraineeImportResponseDto,
  TraineeListQueryDto,
  TraineeListResponseDto,
  UpdateTraineeDto,
} from './admin-trainees.dto';
import { AdminTraineesService } from './admin-trainees.service';

/** What Multer gives for the uploaded CSV (kept in memory). */
type UploadedFileData = { buffer: Buffer; size: number; originalname: string; mimetype: string };

const CSV_TYPES = [
  'text/csv',
  'application/vnd.ms-excel',
  'text/plain',
  'application/octet-stream',
];

/** Ad2 Trainees & Interns (FR-ADM-01). Admins only. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin/trainees')
export class AdminTraineesController {
  constructor(private readonly trainees: AdminTraineesService) {}

  @Get()
  @ZodResponse({ status: 200, type: TraineeListResponseDto })
  async list(@Query() query: TraineeListQueryDto) {
    return this.trainees.list(query);
  }

  /** The "Manual" tab: creates the account and emails the ID and temporary password. */
  @Post()
  @ZodResponse({ status: 201, type: CreateTraineeResponseDto })
  async create(@Body() body: CreateTraineeDto, @CurrentUser() admin: AuthUser) {
    return this.trainees.create(body, admin.id);
  }

  @Post('bulk')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: TraineeBulkResponseDto })
  async bulk(@Body() body: TraineeBulkDto, @CurrentUser() admin: AuthUser) {
    return this.trainees.bulk(body, admin.id);
  }

  /** Checks a CSV file (dryRun "true"), or creates every account in it when all rows are valid. */
  @Post('import')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: TRAINEE_IMPORT_MAX_BYTES, files: 1, fields: 1 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        dryRun: { type: 'string', enum: ['true', 'false'] },
      },
    },
  })
  @ZodResponse({ status: 200, type: TraineeImportResponseDto })
  async import(
    @Body() body: TraineeImportFormDto,
    @UploadedFile() file: UploadedFileData | undefined,
    @CurrentUser() admin: AuthUser,
  ) {
    const name = file?.originalname.toLowerCase() ?? '';
    if (!file || !name.endsWith('.csv') || !CSV_TYPES.includes(file.mimetype)) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_FAILED,
        'Choose a .csv file.',
        [{ path: ['file'], message: 'Choose a .csv file.' }],
      );
    }
    return this.trainees.import(file.buffer, body.dryRun !== 'false', admin.id);
  }

  @Get(':id')
  @ZodResponse({ status: 200, type: TraineeDetailResponseDto })
  async detail(@Param('id', ParseUUIDPipe) id: string) {
    return { trainee: await this.trainees.detail(id) };
  }

  @Patch(':id')
  @ZodResponse({ status: 200, type: TraineeDetailResponseDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateTraineeDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { trainee: await this.trainees.update(id, body, admin.id) };
  }

  @Post(':id/reset-password')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: TraineeDetailResponseDto })
  async resetPassword(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    return { trainee: await this.trainees.resetPassword(id, admin.id) };
  }

  @Post(':id/deactivate')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: TraineeDetailResponseDto })
  async deactivate(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    return { trainee: await this.trainees.setActive(id, false, admin.id) };
  }

  @Post(':id/reactivate')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: TraineeDetailResponseDto })
  async reactivate(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    return { trainee: await this.trainees.setActive(id, true, admin.id) };
  }

  /** Gives the badge: the program is marked completed on that date. */
  @Post(':id/enrolments/:enrolmentId/complete')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: TraineeDetailResponseDto })
  async complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('enrolmentId', ParseUUIDPipe) enrolmentId: string,
    @Body() body: CompleteEnrolmentDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return {
      trainee: await this.trainees.completeEnrolment(id, enrolmentId, body.completedOn, admin.id),
    };
  }

  /** Takes the badge back: the program is active again. */
  @Delete(':id/enrolments/:enrolmentId/complete')
  @ZodResponse({ status: 200, type: TraineeDetailResponseDto })
  async uncomplete(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('enrolmentId', ParseUUIDPipe) enrolmentId: string,
    @CurrentUser() admin: AuthUser,
  ) {
    return { trainee: await this.trainees.completeEnrolment(id, enrolmentId, null, admin.id) };
  }

  /** Moves an intern to a stage of the internship (AD4), or clears it. */
  @Put(':id/enrolments/:enrolmentId/stage')
  @ZodResponse({ status: 200, type: TraineeDetailResponseDto })
  async setStage(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('enrolmentId', ParseUUIDPipe) enrolmentId: string,
    @Body() body: SetInternshipStageDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return {
      trainee: await this.trainees.setInternshipStage(id, enrolmentId, body.stage, admin.id),
    };
  }
}
