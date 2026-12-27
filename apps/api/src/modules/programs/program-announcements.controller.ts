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
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  adminAnnouncementResponseSchema,
  adminAnnouncementsResponseSchema,
  announcementInputSchema,
  Role,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ProgramAnnouncementsService } from './program-announcements.service';

class AnnouncementInputDto extends createZodDto(announcementInputSchema) {}
class AdminAnnouncementsResponseDto extends createZodDto(adminAnnouncementsResponseSchema) {}
class AdminAnnouncementResponseDto extends createZodDto(adminAnnouncementResponseSchema) {}

/** T7 announcements a program's trainees see (FR-TRN-01). Admins only. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin/programs/:id/announcements')
export class ProgramAnnouncementsController {
  constructor(private readonly announcements: ProgramAnnouncementsService) {}

  @Get()
  @ZodResponse({ status: 200, type: AdminAnnouncementsResponseDto })
  async list(@Param('id', ParseUUIDPipe) id: string) {
    return { announcements: await this.announcements.list(id) };
  }

  @Post()
  @ZodResponse({ status: 201, type: AdminAnnouncementResponseDto })
  async create(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AnnouncementInputDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { announcement: await this.announcements.create(id, body, admin.id) };
  }

  @Delete(':announcementId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('announcementId', ParseUUIDPipe) announcementId: string,
    @CurrentUser() admin: AuthUser,
  ) {
    await this.announcements.remove(id, announcementId, admin.id);
  }
}
