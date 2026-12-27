import {
  Body,
  Controller,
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
  adminTaskDetailResponseSchema,
  adminTaskListQuerySchema,
  adminTaskListResponseSchema,
  rejectTaskSchema,
  Role,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { AdminTasksService } from './admin-tasks.service';

class AdminTaskListQueryDto extends createZodDto(adminTaskListQuerySchema) {}
class AdminTaskListResponseDto extends createZodDto(adminTaskListResponseSchema) {}
class AdminTaskDetailResponseDto extends createZodDto(adminTaskDetailResponseSchema) {}
class RejectTaskDto extends createZodDto(rejectTaskSchema) {}

/** AD4 Task approvals (FR-ADM-04). */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin/tasks')
export class AdminTasksController {
  constructor(private readonly tasks: AdminTasksService) {}

  @Get()
  @ZodResponse({ status: 200, type: AdminTaskListResponseDto })
  async list(@Query() query: AdminTaskListQueryDto) {
    return this.tasks.list(query);
  }

  @Get(':id')
  @ZodResponse({ status: 200, type: AdminTaskDetailResponseDto })
  async detail(@Param('id', ParseUUIDPipe) id: string) {
    return { task: await this.tasks.detail(id) };
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminTaskDetailResponseDto })
  async approve(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return { task: await this.tasks.approve(user.id, id) };
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminTaskDetailResponseDto })
  async reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RejectTaskDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { task: await this.tasks.reject(user.id, id, body) };
  }
}
