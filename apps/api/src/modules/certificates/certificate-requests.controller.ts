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
  StreamableFile,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  type ApiBodyOptions,
  ApiConsumes,
  ApiOkResponse,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import {
  adminDecisionSchema,
  CERTIFICATE_REQUEST_LIMITS,
  certificateRequestInputSchema,
  certificateRequestListResponseSchema,
  certificateRequestResponseSchema,
  ErrorCode,
  myCertificateRequestsResponseSchema,
  REQUEST_DOCUMENT,
  RequestDocumentKind,
  Role,
  trainerDecisionSchema,
  trainerQueueResponseSchema,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { z } from 'zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { type UploadedFile as Upload } from '../tasks/tasks.service';
import {
  CertificateRequestsService,
  DOCUMENT_SEGMENTS,
  type RequestFiles,
} from './certificate-requests.service';

class RequestInputDto extends createZodDto(certificateRequestInputSchema) {}
class RequestResponseDto extends createZodDto(certificateRequestResponseSchema) {}
class MyRequestsResponseDto extends createZodDto(myCertificateRequestsResponseSchema) {}
class TrainerDecisionDto extends createZodDto(trainerDecisionSchema) {}
class AdminDecisionDto extends createZodDto(adminDecisionSchema) {}
class TrainerQueueResponseDto extends createZodDto(trainerQueueResponseSchema) {}
class RequestListResponseDto extends createZodDto(certificateRequestListResponseSchema) {}
class CountResponseDto extends createZodDto(z.object({ count: z.number().int() })) {}

const documents = FileFieldsInterceptor(
  [
    { name: 'finalReport', maxCount: 1 },
    { name: 'logbook', maxCount: 1 },
  ],
  { limits: { fileSize: REQUEST_DOCUMENT.maxBytes, files: 2, fields: 12 } },
);

type UploadedDocuments = { finalReport?: Upload[]; logbook?: Upload[] };
const filesOf = (uploads: UploadedDocuments | undefined): RequestFiles => ({
  FINAL_REPORT: uploads?.finalReport?.[0],
  LOGBOOK: uploads?.logbook?.[0],
});

const L = CERTIFICATE_REQUEST_LIMITS;
const formBody: ApiBodyOptions = {
  schema: {
    type: 'object',
    required: [
      'enrolmentId',
      'recipientName',
      'startDate',
      'endDate',
      'projectName',
      'projectDescription',
      'accomplishments',
      'declaration',
    ],
    properties: {
      enrolmentId: { type: 'string', format: 'uuid' },
      recipientName: { type: 'string', maxLength: L.recipientName },
      startDate: { type: 'string', format: 'date' },
      endDate: { type: 'string', format: 'date' },
      projectName: { type: 'string', maxLength: L.projectName },
      projectDescription: { type: 'string', maxLength: L.projectDescription },
      accomplishments: { type: 'string', maxLength: L.accomplishments },
      projectLink: { type: 'string', maxLength: L.link },
      liveLink: { type: 'string', maxLength: L.link },
      declaration: { type: 'string', enum: ['true'] },
      finalReport: {
        type: 'string',
        format: 'binary',
        description: 'Interns: PDF or DOCX, 10 MB.',
      },
      logbook: { type: 'string', format: 'binary', description: 'Interns: PDF or DOCX, 10 MB.' },
    },
  },
};

/** T9 and the T8 Requests tab: the signed-in trainee's or intern's requests (FR-CRT-01..10). */
@ApiTags('trainee')
@Roles(Role.TRAINEE)
@Controller('trainee/certificate-requests')
export class MyCertificateRequestsController {
  constructor(private readonly requests: CertificateRequestsService) {}

  @Get()
  @ZodResponse({ status: 200, type: MyRequestsResponseDto })
  async list(@CurrentUser() user: AuthUser) {
    return this.requests.mine(user.id);
  }

  @Get(':id')
  @ZodResponse({ status: 200, type: RequestResponseDto })
  async get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return { request: await this.requests.mineOne(user.id, id) };
  }

  @Post()
  @UseInterceptors(documents)
  @ApiConsumes('multipart/form-data')
  @ApiBody(formBody)
  @ZodResponse({ status: 201, type: RequestResponseDto })
  async submit(
    @Body() body: RequestInputDto,
    @UploadedFiles() uploads: UploadedDocuments | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return { request: await this.requests.submit(user.id, body, filesOf(uploads)) };
  }

  @Put(':id')
  @UseInterceptors(documents)
  @ApiConsumes('multipart/form-data')
  @ApiBody(formBody)
  @ZodResponse({ status: 200, type: RequestResponseDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RequestInputDto,
    @UploadedFiles() uploads: UploadedDocuments | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return { request: await this.requests.update(user.id, id, body, filesOf(uploads)) };
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: RequestResponseDto })
  async cancel(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return { request: await this.requests.cancel(user.id, id) };
  }
}

const KIND_BY_SEGMENT = Object.fromEntries(
  Object.entries(DOCUMENT_SEGMENTS).map(([kind, segment]) => [segment, kind]),
) as Record<string, RequestDocumentKind>;

/** NFR-CRT-03: interns' documents, for the owner, their trainer and admins. */
@ApiTags('certificates')
@Roles(Role.TRAINEE, Role.TRAINER, Role.ADMIN)
@Controller('certificate-requests')
export class CertificateRequestDocumentsController {
  constructor(private readonly requests: CertificateRequestsService) {}

  @Get(':id/documents/:kind')
  @Header('Cache-Control', 'private, max-age=300')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Content-Security-Policy', "default-src 'none'")
  @ApiProduces('application/octet-stream')
  @ApiOkResponse({ description: 'The document', schema: { type: 'string', format: 'binary' } })
  async document(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('kind') segment: string,
    @CurrentUser() user: AuthUser,
  ) {
    const kind = KIND_BY_SEGMENT[segment];
    const file = kind ? await this.requests.document(user, id, kind) : null;
    if (!file) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Document not found.');
    }
    const inline = file.contentType === 'application/pdf';
    return new StreamableFile(file.body, {
      type: file.contentType,
      length: file.size,
      disposition: `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    });
  }
}

/** TR1 Review queue and Reviewed (FR-CRT-11, 12, 16, 17, 46). */
@ApiTags('trainer')
@Roles(Role.TRAINER)
@Controller('trainer/requests')
export class TrainerRequestsController {
  constructor(private readonly requests: CertificateRequestsService) {}

  @Get()
  @ZodResponse({ status: 200, type: TrainerQueueResponseDto })
  async queue(@CurrentUser() me: AuthUser) {
    return this.requests.trainerQueue(me.id);
  }

  /** The sidebar's pending count. */
  @Get('count')
  @ZodResponse({ status: 200, type: CountResponseDto })
  async count(@CurrentUser() me: AuthUser) {
    return { count: await this.requests.trainerQueueCount(me.id) };
  }

  @Get('reviewed')
  @ZodResponse({ status: 200, type: RequestListResponseDto })
  async reviewed(@CurrentUser() me: AuthUser) {
    return { requests: await this.requests.trainerReviewed(me.id) };
  }

  @Get(':id')
  @ZodResponse({ status: 200, type: RequestResponseDto })
  async get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() me: AuthUser) {
    return { request: await this.requests.trainerDetail(me.id, id) };
  }

  @Post(':id/decision')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: RequestResponseDto })
  async decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: TrainerDecisionDto,
    @CurrentUser() me: AuthUser,
  ) {
    return { request: await this.requests.trainerDecide(me.id, id, body) };
  }
}

/** AD15 Approval queue (FR-CRT-13..15). */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin/certificate-requests')
export class AdminCertificateRequestsController {
  constructor(private readonly requests: CertificateRequestsService) {}

  @Get()
  @ZodResponse({ status: 200, type: RequestListResponseDto })
  async queue() {
    return { requests: await this.requests.adminQueue() };
  }

  @Get('count')
  @ZodResponse({ status: 200, type: CountResponseDto })
  async count() {
    return { count: await this.requests.adminQueueCount() };
  }

  @Get(':id')
  @ZodResponse({ status: 200, type: RequestResponseDto })
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return { request: await this.requests.adminDetail(id) };
  }

  @Post(':id/decision')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: RequestResponseDto })
  async decide(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AdminDecisionDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { request: await this.requests.adminDecide(admin.id, id, body) };
  }
}
