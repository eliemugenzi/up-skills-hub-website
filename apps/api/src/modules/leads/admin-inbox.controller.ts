import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import { Role } from '@up-skills-hub/shared';
import { ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { InboxService } from './inbox.service';
import {
  AddInboxNoteDto,
  InboxCountsResponseDto,
  InboxExportQueryDto,
  InboxItemResponseDto,
  InboxListQueryDto,
  InboxListResponseDto,
  SetInboxStatusDto,
} from './leads.dto';

/** AD10 Inbox (FR-ADM-07): contact messages and service requests, for admins only. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin/inbox')
export class AdminInboxController {
  constructor(private readonly inbox: InboxService) {}

  @Get()
  @ZodResponse({ status: 200, type: InboxListResponseDto })
  async list(@Query() query: InboxListQueryDto) {
    return this.inbox.list(query);
  }

  /** New items per kind and status, for the sidebar. */
  @Get('counts')
  @ZodResponse({ status: 200, type: InboxCountsResponseDto })
  async counts() {
    return { counts: await this.inbox.counts() };
  }

  @Get('export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="inbox.csv"')
  @Header('Cache-Control', 'no-store')
  @ApiProduces('text/csv')
  @ApiOkResponse({ description: 'CSV file', schema: { type: 'string' } })
  async export(@Query() query: InboxExportQueryDto) {
    return this.inbox.exportCsv(query);
  }

  @Get(':id')
  @ZodResponse({ status: 200, type: InboxItemResponseDto })
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return { item: await this.inbox.get(id) };
  }

  @Put(':id/status')
  @ZodResponse({ status: 200, type: InboxItemResponseDto })
  async status(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SetInboxStatusDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { item: await this.inbox.setStatus(id, body.status, admin.id) };
  }

  @Post(':id/notes')
  @ZodResponse({ status: 201, type: InboxItemResponseDto })
  async note(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AddInboxNoteDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { item: await this.inbox.addNote(id, body, admin.id) };
  }
}
