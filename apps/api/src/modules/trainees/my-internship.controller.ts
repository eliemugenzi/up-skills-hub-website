import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  adminInternRecordResponseSchema,
  DELIVERABLE_FILE,
  DELIVERABLE_NOTE_MAX,
  deliverableInputSchema,
  deliverableResponseSchema,
  ErrorCode,
  internshipDetailsSchema,
  myInternshipResponseSchema,
  recordMentorshipFeeSchema,
  reviewDeliverableSchema,
  Role,
  submitDeliverableSchema,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { type UploadedFile as Upload } from '../tasks/tasks.service';
import { MyInternshipService } from './my-internship.service';

class MyInternshipResponseDto extends createZodDto(myInternshipResponseSchema) {}
class SubmitDeliverableDto extends createZodDto(submitDeliverableSchema) {}
class DeliverableResponseDto extends createZodDto(deliverableResponseSchema) {}
class InternshipDetailsDto extends createZodDto(internshipDetailsSchema) {}
class DeliverableInputDto extends createZodDto(deliverableInputSchema) {}
class ReviewDeliverableDto extends createZodDto(reviewDeliverableSchema) {}
class RecordMentorshipFeeDto extends createZodDto(recordMentorshipFeeSchema) {}
class AdminInternRecordResponseDto extends createZodDto(adminInternRecordResponseSchema) {}

const fileUpload = FileInterceptor('file', {
  limits: { fileSize: DELIVERABLE_FILE.maxBytes, files: 1, fields: 1 },
});

/** I2 My internship (FR-INT-01): the signed-in intern's internship and submissions. */
@ApiTags('trainee')
@Roles(Role.TRAINEE)
@Controller('trainee/internship')
export class MyInternshipController {
  constructor(private readonly internship: MyInternshipService) {}

  @Get()
  @ZodResponse({ status: 200, type: MyInternshipResponseDto })
  async get(@CurrentUser() user: AuthUser) {
    return { internship: await this.internship.forIntern(user.id) };
  }

  @Post('deliverables/:id/submission')
  @UseInterceptors(fileUpload)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        note: { type: 'string', maxLength: DELIVERABLE_NOTE_MAX },
        file: { type: 'string', format: 'binary', description: 'One file, up to 10 MB.' },
      },
    },
  })
  @ZodResponse({ status: 201, type: DeliverableResponseDto })
  async submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SubmitDeliverableDto,
    @UploadedFile() file: Upload | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return { deliverable: await this.internship.submit(user.id, id, file, body.note) };
  }
}

/** Submitted deliverable files, for the intern who sent them and staff. */
@ApiTags('trainee')
@Roles(Role.TRAINEE, Role.ADMIN)
@Controller('internship/deliverables')
export class DeliverableFilesController {
  constructor(private readonly internship: MyInternshipService) {}

  @Get(':id/file')
  @Header('Cache-Control', 'private, max-age=300')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Content-Security-Policy', "default-src 'none'")
  @ApiProduces('application/octet-stream')
  @ApiOkResponse({ description: 'The file', schema: { type: 'string', format: 'binary' } })
  async file(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    const file = await this.internship.file(user, id);
    if (!file) throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'File not found.');
    const inline = file.contentType.startsWith('image/') || file.contentType === 'application/pdf';
    return new StreamableFile(file.body, {
      type: file.contentType,
      length: file.size,
      disposition: `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    });
  }
}

/** Staff side of I2: details, deliverables and reviews, and the mentorship fee. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin/trainees/:id/enrolments/:enrolmentId/internship')
export class AdminInternshipRecordController {
  constructor(private readonly internship: MyInternshipService) {}

  @Get()
  @ZodResponse({ status: 200, type: AdminInternRecordResponseDto })
  async get(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('enrolmentId', ParseUUIDPipe) enrolmentId: string,
  ) {
    return { internship: await this.internship.adminRecord(id, enrolmentId) };
  }

  @Put()
  @ZodResponse({ status: 200, type: AdminInternRecordResponseDto })
  async save(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('enrolmentId', ParseUUIDPipe) enrolmentId: string,
    @Body() body: InternshipDetailsDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { internship: await this.internship.saveDetails(id, enrolmentId, body, admin.id) };
  }

  @Post('deliverables')
  @ZodResponse({ status: 201, type: AdminInternRecordResponseDto })
  async addDeliverable(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('enrolmentId', ParseUUIDPipe) enrolmentId: string,
    @Body() body: DeliverableInputDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { internship: await this.internship.addDeliverable(id, enrolmentId, body, admin.id) };
  }

  @Put('deliverables/:deliverableId')
  @ZodResponse({ status: 200, type: AdminInternRecordResponseDto })
  async updateDeliverable(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('enrolmentId', ParseUUIDPipe) enrolmentId: string,
    @Param('deliverableId', ParseUUIDPipe) deliverableId: string,
    @Body() body: DeliverableInputDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return {
      internship: await this.internship.updateDeliverable(
        id,
        enrolmentId,
        deliverableId,
        body,
        admin.id,
      ),
    };
  }

  @Delete('deliverables/:deliverableId')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminInternRecordResponseDto })
  async removeDeliverable(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('enrolmentId', ParseUUIDPipe) enrolmentId: string,
    @Param('deliverableId', ParseUUIDPipe) deliverableId: string,
    @CurrentUser() admin: AuthUser,
  ) {
    return {
      internship: await this.internship.removeDeliverable(id, enrolmentId, deliverableId, admin.id),
    };
  }

  @Post('deliverables/:deliverableId/review')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminInternRecordResponseDto })
  async review(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('enrolmentId', ParseUUIDPipe) enrolmentId: string,
    @Param('deliverableId', ParseUUIDPipe) deliverableId: string,
    @Body() body: ReviewDeliverableDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return {
      internship: await this.internship.review(id, enrolmentId, deliverableId, body, admin.id),
    };
  }

  @Post('fee')
  @ZodResponse({ status: 201, type: AdminInternRecordResponseDto })
  async recordFee(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('enrolmentId', ParseUUIDPipe) enrolmentId: string,
    @Body() body: RecordMentorshipFeeDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { internship: await this.internship.recordFee(id, enrolmentId, body, admin.id) };
  }

  @Delete('fee/:paymentId')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminInternRecordResponseDto })
  async deleteFee(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('enrolmentId', ParseUUIDPipe) enrolmentId: string,
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @CurrentUser() admin: AuthUser,
  ) {
    return { internship: await this.internship.deleteFee(id, enrolmentId, paymentId, admin.id) };
  }
}
