import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import {
  ErrorCode,
  PAYMENT_PROOF_UPLOAD,
  type RegistrationFileField,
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
  EnrolFromRegistrationResponseDto,
  RegistrationDetailResponseDto,
  RegistrationFormDto,
  RegistrationListQueryDto,
  RegistrationListResponseDto,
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

  @Get()
  @ZodResponse({ status: 200, type: RegistrationListResponseDto })
  async list(@Query() query: RegistrationListQueryDto) {
    return { registrations: await this.registrations.list(query) };
  }

  @Get(':id')
  @ZodResponse({ status: 200, type: RegistrationDetailResponseDto })
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return { registration: await this.registrations.get(id) };
  }

  /** Creates the trainee or intern account (or adds the programs to an existing one). */
  @Post(':id/trainee')
  @ZodResponse({ status: 201, type: EnrolFromRegistrationResponseDto })
  async enrol(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    return this.registrations.enrol(id, admin.id);
  }
}
