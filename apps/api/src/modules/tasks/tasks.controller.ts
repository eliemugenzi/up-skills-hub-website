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
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  employerTaskResponseSchema,
  ErrorCode,
  postingInfoSchema,
  Role,
  TASK_ATTACHMENTS,
  taskFormSchema,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse, ZodValidationException } from 'nestjs-zod';
import { z } from 'zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { TasksService, type UploadedFile } from './tasks.service';

class EmployerTaskResponseDto extends createZodDto(employerTaskResponseSchema) {}
class PostingInfoResponseDto extends createZodDto(postingInfoSchema) {}
class TaskFormDto extends createZodDto(z.object({ data: z.string().max(12_000) })) {}

const attachmentsUpload = FilesInterceptor('attachments', TASK_ATTACHMENTS.maxCount, {
  limits: { fileSize: TASK_ATTACHMENTS.maxBytes, files: TASK_ATTACHMENTS.maxCount, fields: 1 },
});
const taskBody = {
  schema: {
    type: 'object',
    required: ['data'],
    properties: {
      data: { type: 'string', description: 'The task form as JSON.' },
      attachments: {
        type: 'array',
        items: { type: 'string', format: 'binary' },
        description: 'Up to 3 PDF, PNG, JPG or DOCX files, 10 MB each.',
      },
    },
  },
};

function taskForm(body: TaskFormDto) {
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
  const parsed = taskFormSchema.safeParse(json);
  if (!parsed.success) throw new ZodValidationException(parsed.error);
  return parsed.data;
}

/** M5 Post a job (FR-PST-01, FR-PST-02), for approved employers. */
@ApiTags('employer')
@Roles(Role.EMPLOYER)
@Controller('employer')
export class EmployerTasksController {
  constructor(private readonly tasks: TasksService) {}

  /** The fee rules and who the task is posted as. */
  @Get('posting')
  @ZodResponse({ status: 200, type: PostingInfoResponseDto })
  async posting(@CurrentUser() user: AuthUser) {
    return this.tasks.postingInfo(user.id);
  }

  @Post('tasks')
  @UseInterceptors(attachmentsUpload)
  @ApiConsumes('multipart/form-data')
  @ApiBody(taskBody)
  @ZodResponse({ status: 201, type: EmployerTaskResponseDto })
  async create(
    @Body() body: TaskFormDto,
    @UploadedFiles() files: UploadedFile[] | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return { task: await this.tasks.create(user.id, taskForm(body), files ?? []) };
  }

  @Get('tasks/:id')
  @ZodResponse({ status: 200, type: EmployerTaskResponseDto })
  async get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return { task: await this.tasks.get(user.id, id) };
  }

  @Put('tasks/:id')
  @UseInterceptors(attachmentsUpload)
  @ApiConsumes('multipart/form-data')
  @ApiBody(taskBody)
  @ZodResponse({ status: 200, type: EmployerTaskResponseDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: TaskFormDto,
    @UploadedFiles() files: UploadedFile[] | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return { task: await this.tasks.update(user.id, id, taskForm(body), files ?? []) };
  }

  /** Throws away a task that was never paid for. */
  @Delete('tasks/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async discard(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    await this.tasks.discard(user.id, id);
  }
}

/** Task attachments, for the task's employer and admins. */
@ApiTags('tasks')
@Controller('tasks')
export class TaskFilesController {
  constructor(private readonly tasks: TasksService) {}

  @Get(':id/attachments/:key')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Content-Security-Policy', "default-src 'none'")
  @ApiProduces(...TASK_ATTACHMENTS.mimeTypes)
  @ApiOkResponse({ description: 'The file', schema: { type: 'string', format: 'binary' } })
  async attachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('key') key: string,
    @CurrentUser() user: AuthUser,
  ) {
    const file = await this.tasks.attachment(user, id, key);
    if (!file) throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'File not found.');
    return new StreamableFile(file.body, {
      type: file.contentType,
      length: file.size,
      // Downloaded, never shown inline: a document from the public can't run here.
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    });
  }
}
