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
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { CONTENT_IMAGE_UPLOAD, OUTLINE_UPLOAD, Role } from '@up-skills-hub/shared';
import { ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { OkResponseDto } from '../auth/auth.dto';
import { MoveDto, VisibilityDto } from '../content/content.dto';
import { type UploadedImage } from '../content/content.service';
import { AdminProgramsService } from './admin-programs.service';
import {
  AdminInternshipResponseDto,
  AdminProgramListResponseDto,
  AdminProgramResponseDto,
  InternshipInputDto,
  ProgramInputDto,
} from './programs.dto';

const fileBody = (field: string, description: string) => ({
  schema: {
    type: 'object',
    required: [field],
    properties: { [field]: { type: 'string', format: 'binary', description } },
  },
});

/** AD5 Programs (FR-ADM-03), for admins only. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminProgramsController {
  constructor(private readonly programs: AdminProgramsService) {}

  /** Every program, published or not, in website order, with how many people enrolled. */
  @Get('programs')
  @ZodResponse({ status: 200, type: AdminProgramListResponseDto })
  async list() {
    return { programs: await this.programs.list() };
  }

  /** A new training program, hidden until it is published. */
  @Post('programs')
  @ZodResponse({ status: 201, type: AdminProgramResponseDto })
  async create(@Body() body: ProgramInputDto, @CurrentUser() admin: AuthUser) {
    return { program: await this.programs.create(body, admin.id) };
  }

  /** The Academic Internship and its page texts (declared before programs/:id). */
  @Get('programs/internship')
  @ZodResponse({ status: 200, type: AdminInternshipResponseDto })
  async internship() {
    return { internship: await this.programs.internship() };
  }

  @Put('programs/internship')
  @ZodResponse({ status: 200, type: AdminInternshipResponseDto })
  async updateInternship(@Body() body: InternshipInputDto, @CurrentUser() admin: AuthUser) {
    return { internship: await this.programs.updateInternship(body, admin.id) };
  }

  @Get('programs/:id')
  @ZodResponse({ status: 200, type: AdminProgramResponseDto })
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return { program: await this.programs.get(id) };
  }

  /** The slug is kept as it is once the program has been published. */
  @Put('programs/:id')
  @ZodResponse({ status: 200, type: AdminProgramResponseDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ProgramInputDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { program: await this.programs.update(id, body, admin.id) };
  }

  @Post('programs/:id/duplicate')
  @ZodResponse({ status: 201, type: AdminProgramResponseDto })
  async duplicate(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    return { program: await this.programs.duplicate(id, admin.id) };
  }

  /** Publish or unpublish; `visible` is whether it is on the website. */
  @Put('programs/:id/visibility')
  @ZodResponse({ status: 200, type: AdminProgramResponseDto })
  async visibility(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: VisibilityDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { program: await this.programs.setPublished(id, body.visible, admin.id) };
  }

  /** Moves within the program's category. */
  @Post('programs/:id/move')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminProgramListResponseDto })
  async move(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: MoveDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { programs: await this.programs.move(id, body.direction, admin.id) };
  }

  /** Only a program nobody registered or enrolled for (409 otherwise). */
  @Delete('programs/:id')
  @ZodResponse({ status: 200, type: OkResponseDto })
  async delete(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    await this.programs.delete(id, admin.id);
    return { ok: true as const };
  }

  @Put('programs/:id/outline')
  @UseInterceptors(
    FileInterceptor('outline', {
      limits: { fileSize: OUTLINE_UPLOAD.maxBytes + 1, files: 1, fields: 0 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody(fileBody('outline', 'PDF, at most 5 MB.'))
  @ZodResponse({ status: 200, type: AdminProgramResponseDto })
  async outline(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: UploadedImage | undefined,
    @CurrentUser() admin: AuthUser,
  ) {
    return { program: await this.programs.setOutline(id, file, admin.id) };
  }

  @Delete('programs/:id/outline')
  @ZodResponse({ status: 200, type: AdminProgramResponseDto })
  async removeOutline(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    return { program: await this.programs.removeOutline(id, admin.id) };
  }

  @Put('programs/:id/image')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: CONTENT_IMAGE_UPLOAD.maxBytes + 1, files: 1, fields: 0 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody(fileBody('image', 'PNG, JPG or WebP, at most 2 MB.'))
  @ZodResponse({ status: 200, type: AdminProgramResponseDto })
  async image(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: UploadedImage | undefined,
    @CurrentUser() admin: AuthUser,
  ) {
    return { program: await this.programs.setImage(id, file, admin.id) };
  }
}
