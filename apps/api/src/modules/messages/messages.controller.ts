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
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  ErrorCode,
  MESSAGE_ATTACHMENT,
  messageResponseSchema,
  readResponseSchema,
  Role,
  sendMessageSchema,
  threadDetailResponseSchema,
  threadListResponseSchema,
  threadQuerySchema,
  unreadCountResponseSchema,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { MessagesService } from './messages.service';
import { type UploadedFile as Upload } from '../tasks/tasks.service';

class ThreadListResponseDto extends createZodDto(threadListResponseSchema) {}
class ThreadQueryDto extends createZodDto(threadQuerySchema) {}
class ThreadDetailResponseDto extends createZodDto(threadDetailResponseSchema) {}
class SendMessageDto extends createZodDto(sendMessageSchema) {}
class MessageResponseDto extends createZodDto(messageResponseSchema) {}
class UnreadCountResponseDto extends createZodDto(unreadCountResponseSchema) {}
class ReadResponseDto extends createZodDto(readResponseSchema) {}

const fileUpload = FileInterceptor('file', {
  limits: { fileSize: MESSAGE_ATTACHMENT.maxBytes, files: 1, fields: 1 },
});

/**
 * E4 / T4 Messages (FR-HIR-02, FR-EMP-05, FR-TRN-07): only the employer and
 * the trainee hired for a task can read or write its thread.
 */
@ApiTags('messages')
@Roles(Role.EMPLOYER, Role.TRAINEE)
@Controller('messages')
export class MessagesController {
  constructor(private readonly messages: MessagesService) {}

  @Get('threads')
  @ZodResponse({ status: 200, type: ThreadListResponseDto })
  async threads(@CurrentUser() user: AuthUser) {
    return { threads: await this.messages.threads(user.id) };
  }

  @Get('unread')
  @ZodResponse({ status: 200, type: UnreadCountResponseDto })
  async unread(@CurrentUser() user: AuthUser) {
    return { unread: await this.messages.unreadCount(user.id) };
  }

  @Get('threads/:taskId')
  @ZodResponse({ status: 200, type: ThreadDetailResponseDto })
  async thread(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Query() query: ThreadQueryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { thread: await this.messages.thread(user.id, taskId, query.before) };
  }

  @Post('threads/:taskId')
  @UseInterceptors(fileUpload)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        body: { type: 'string', maxLength: 2000 },
        file: { type: 'string', format: 'binary', description: 'One file, up to 10 MB.' },
      },
    },
  })
  @ZodResponse({ status: 201, type: MessageResponseDto })
  async send(
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() body: SendMessageDto,
    @UploadedFile() file: Upload | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return { message: await this.messages.send(user.id, taskId, body.body, file) };
  }

  @Post('threads/:taskId/read')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: ReadResponseDto })
  async read(@Param('taskId', ParseUUIDPipe) taskId: string, @CurrentUser() user: AuthUser) {
    return { readAt: await this.messages.markRead(user.id, taskId) };
  }
}

/** Message attachments, for the two people in the thread and admins (disputes). */
@ApiTags('messages')
@Roles(Role.EMPLOYER, Role.TRAINEE, Role.ADMIN)
@Controller('messages/files')
export class MessageFilesController {
  constructor(private readonly messages: MessagesService) {}

  @Get(':id')
  @Header('Cache-Control', 'private, max-age=300')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Content-Security-Policy', "default-src 'none'")
  @ApiProduces('application/octet-stream')
  @ApiOkResponse({ description: 'The file', schema: { type: 'string', format: 'binary' } })
  async file(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    const file = await this.messages.file(user, id);
    if (!file) throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'File not found.');
    const inline = file.contentType.startsWith('image/') || file.contentType === 'application/pdf';
    return new StreamableFile(file.body, {
      type: file.contentType,
      length: file.size,
      disposition: `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    });
  }
}
