import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  StreamableFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  ErrorCode,
  PAYMENT_PROOF_UPLOAD,
  type RegistrationFileField,
  registrationFileFieldSchema,
  registrationSchema,
  Role,
} from '@up-skills-hub/shared';
import { ZodResponse, ZodValidationException } from 'nestjs-zod';
import { AuthThrottle } from '../../common/decorators/auth-throttle.decorator';
import { type AuthUser, CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { OkResponseDto } from '../auth/auth.dto';
import { type UploadedFile } from './registration-files';
import {
  CancelRegistrationDto,
  EnrolFromRegistrationDto,
  EnrolFromRegistrationResponseDto,
  RecordRegistrationPaymentDto,
  RegistrationCountsResponseDto,
  RegistrationDetailResponseDto,
  RegistrationFormDto,
  RegistrationListQueryDto,
  RegistrationListResponseDto,
  RegistrationNotesDto,
} from './registrations.dto';
import { RegistrationsService } from './registrations.service';

type UploadedFields = Partial<Record<RegistrationFileField, UploadedFile[]>>;

/** Files stay in memory (Multer's default; 5 MB each at most) and go straight to private storage. */
const UPLOADS = FileFieldsInterceptor(
  [
    { name: 'paymentProof', maxCount: 1 },
    { name: 'recommendationLetter', maxCount: 1 },
  ],
  {
    limits: { fileSize: PAYMENT_PROOF_UPLOAD.maxBytes, files: 2, fields: 2 },
  },
);

@ApiTags('registrations')
@Controller('registrations')
export class RegistrationsController {
  constructor(private readonly registrations: RegistrationsService) {}

  /**
   * FR-CRD-05, FR-INT-03: the public registration for trainees and interns.
   * Multipart: `data` is the registration as JSON; `paymentProof` (PNG, JPG
   * or PDF) and `recommendationLetter` (PDF, internship only) are optional.
   */
  @Public()
  @AuthThrottle()
  @Post()
  @UseInterceptors(UPLOADS)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['data'],
      properties: {
        data: { type: 'string', description: 'The registration as JSON (registrationSchema).' },
        paymentProof: { type: 'string', format: 'binary' },
        recommendationLetter: { type: 'string', format: 'binary' },
      },
    },
  })
  @ZodResponse({ status: 201, type: OkResponseDto })
  async submit(@Body() body: RegistrationFormDto, @UploadedFiles() files: UploadedFields = {}) {
    let json: unknown;
    try {
      json = JSON.parse(body.data);
    } catch {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_FAILED,
        '`data` must be JSON.',
      );
    }
    const parsed = registrationSchema.safeParse(json);
    if (!parsed.success) throw new ZodValidationException(parsed.error);
    await this.registrations.submit(parsed.data, {
      paymentProof: files.paymentProof?.[0],
      recommendationLetter: files.recommendationLetter?.[0],
    });
    return { ok: true as const };
  }
}

/** FR-ADM-07, FR-ADM-01: the Admin's registrations inbox and account creation. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin/registrations')
export class AdminRegistrationsController {
  constructor(private readonly registrations: RegistrationsService) {}

  /** The inbox (newest first, up to 200) and the count in each status. */
  @Get()
  @ZodResponse({ status: 200, type: RegistrationListResponseDto })
  async list(@Query() query: RegistrationListQueryDto) {
    const [registrations, counts] = await Promise.all([
      this.registrations.list(query),
      this.registrations.counts(),
    ]);
    return { registrations, counts };
  }

  /** The count in each status, for the dashboard sidebar. */
  @Get('counts')
  @ZodResponse({ status: 200, type: RegistrationCountsResponseDto })
  async counts() {
    return { counts: await this.registrations.counts() };
  }

  /** Every matching registration as a CSV file (same filters as the inbox). */
  @Get('export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="registrations.csv"')
  @Header('Cache-Control', 'no-store')
  @ApiProduces('text/csv')
  @ApiOkResponse({ description: 'CSV file', schema: { type: 'string' } })
  async export(@Query() query: RegistrationListQueryDto) {
    return this.registrations.exportCsv(query);
  }

  @Get(':id')
  @ZodResponse({ status: 200, type: RegistrationDetailResponseDto })
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return { registration: await this.registrations.get(id) };
  }

  /** The payment proof or recommendation letter, shown in the browser (never cached). */
  @Get(':id/files/:field')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiProduces('image/png', 'image/jpeg', 'application/pdf')
  @ApiOkResponse({ description: 'The file', schema: { type: 'string', format: 'binary' } })
  async file(@Param('id', ParseUUIDPipe) id: string, @Param('field') field: string) {
    const parsed = registrationFileFieldSchema.safeParse(field);
    if (!parsed.success) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'File not found.');
    }
    const file = await this.registrations.file(id, parsed.data);
    return new StreamableFile(file.body, {
      type: file.contentType,
      length: file.size,
      disposition: 'inline',
    });
  }

  /** Records the registration fee: New → Payment received. */
  @Post(':id/payment')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: RegistrationDetailResponseDto })
  async recordPayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RecordRegistrationPaymentDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { registration: await this.registrations.recordPayment(id, body, admin.id) };
  }

  /** Payment received → Confirmed. */
  @Post(':id/confirm')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: RegistrationDetailResponseDto })
  async confirm(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    return { registration: await this.registrations.confirm(id, admin.id) };
  }

  /** Cancels a registration that has no account yet. */
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: RegistrationDetailResponseDto })
  async cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CancelRegistrationDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { registration: await this.registrations.cancel(id, body, admin.id) };
  }

  /** Replaces the staff notes. */
  @Put(':id/notes')
  @ZodResponse({ status: 200, type: RegistrationDetailResponseDto })
  async notes(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RegistrationNotesDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { registration: await this.registrations.updateNotes(id, body.notes, admin.id) };
  }

  /**
   * Confirmed → Account created: creates the trainee or intern account (or
   * adds the programs to an existing one) and emails the login details.
   */
  @Post(':id/trainee')
  @ZodResponse({ status: 201, type: EnrolFromRegistrationResponseDto })
  async enrol(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: EnrolFromRegistrationDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return this.registrations.enrol(id, admin.id, body);
  }
}
