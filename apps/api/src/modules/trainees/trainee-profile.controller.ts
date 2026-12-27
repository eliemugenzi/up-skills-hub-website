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
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  ErrorCode,
  moveSchema,
  myProfileResponseSchema,
  PORTFOLIO_IMAGE_UPLOAD,
  portfolioProjectFormSchema,
  PROFILE_PHOTO_UPLOAD,
  Role,
  updateMyProfileSchema,
  updateMySkillsSchema,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse, ZodValidationException } from 'nestjs-zod';
import { z } from 'zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { type UploadedImage } from '../content/content.service';
import { TraineeProfileService } from './trainee-profile.service';

class MyProfileResponseDto extends createZodDto(myProfileResponseSchema) {}
class UpdateMyProfileDto extends createZodDto(updateMyProfileSchema) {}
class UpdateMySkillsDto extends createZodDto(updateMySkillsSchema) {}
class MoveProjectDto extends createZodDto(moveSchema) {}
class ProjectFormDto extends createZodDto(z.object({ data: z.string().max(4000) })) {}

const imageField = {
  type: 'string',
  format: 'binary',
  description: 'PNG, JPG or WebP.',
} as const;

const photoUpload = FileInterceptor('photo', {
  limits: { fileSize: PROFILE_PHOTO_UPLOAD.maxBytes, files: 1, fields: 0 },
});
const projectUpload = FilesInterceptor('images', PORTFOLIO_IMAGE_UPLOAD.maxCount, {
  limits: {
    fileSize: PORTFOLIO_IMAGE_UPLOAD.maxBytes,
    files: PORTFOLIO_IMAGE_UPLOAD.maxCount,
    fields: 1,
  },
});
const projectBody = {
  schema: {
    type: 'object',
    required: ['data'],
    properties: {
      data: { type: 'string', description: 'The project form as JSON.' },
      images: { type: 'array', items: imageField, description: 'Up to 5 new images, 5 MB each.' },
    },
  },
};

function projectForm(body: ProjectFormDto) {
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
  const parsed = portfolioProjectFormSchema.safeParse(json);
  if (!parsed.success) throw new ZodValidationException(parsed.error);
  return parsed.data;
}

/**
 * T6 My profile and T2 Skills & portfolio: the signed-in trainee's or
 * intern's own profile (FR-TRN-01–03). Nobody else's profile is reachable here.
 */
@ApiTags('trainee')
@Roles(Role.TRAINEE)
@Controller('trainee/profile')
export class TraineeProfileController {
  constructor(private readonly profiles: TraineeProfileService) {}

  @Get()
  @ZodResponse({ status: 200, type: MyProfileResponseDto })
  async mine(@CurrentUser() user: AuthUser) {
    return { profile: await this.profiles.mine(user.id) };
  }

  @Put()
  @ZodResponse({ status: 200, type: MyProfileResponseDto })
  async update(@Body() body: UpdateMyProfileDto, @CurrentUser() user: AuthUser) {
    return { profile: await this.profiles.update(user.id, body) };
  }

  @Put('photo')
  @UseInterceptors(photoUpload)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['photo'],
      properties: { photo: { ...imageField, description: 'PNG, JPG or WebP, at most 2 MB.' } },
    },
  })
  @ZodResponse({ status: 200, type: MyProfileResponseDto })
  async setPhoto(@UploadedFile() photo: UploadedImage | undefined, @CurrentUser() user: AuthUser) {
    return { profile: await this.profiles.setPhoto(user.id, photo) };
  }

  @Delete('photo')
  @ZodResponse({ status: 200, type: MyProfileResponseDto })
  async removePhoto(@CurrentUser() user: AuthUser) {
    return { profile: await this.profiles.removePhoto(user.id) };
  }

  @Put('skills')
  @ZodResponse({ status: 200, type: MyProfileResponseDto })
  async setSkills(@Body() body: UpdateMySkillsDto, @CurrentUser() user: AuthUser) {
    return { profile: await this.profiles.setSkills(user.id, body) };
  }

  @Post('projects')
  @UseInterceptors(projectUpload)
  @ApiConsumes('multipart/form-data')
  @ApiBody(projectBody)
  @ZodResponse({ status: 201, type: MyProfileResponseDto })
  async createProject(
    @Body() body: ProjectFormDto,
    @UploadedFiles() images: UploadedImage[] | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return {
      profile: await this.profiles.createProject(user.id, projectForm(body), images ?? []),
    };
  }

  @Put('projects/:id')
  @UseInterceptors(projectUpload)
  @ApiConsumes('multipart/form-data')
  @ApiBody(projectBody)
  @ZodResponse({ status: 200, type: MyProfileResponseDto })
  async updateProject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ProjectFormDto,
    @UploadedFiles() images: UploadedImage[] | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return {
      profile: await this.profiles.updateProject(user.id, id, projectForm(body), images ?? []),
    };
  }

  @Delete('projects/:id')
  @ZodResponse({ status: 200, type: MyProfileResponseDto })
  async deleteProject(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return { profile: await this.profiles.deleteProject(user.id, id) };
  }

  @Post('projects/:id/move')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: MyProfileResponseDto })
  async moveProject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: MoveProjectDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { profile: await this.profiles.moveProject(user.id, id, body.direction) };
  }

  /** The trainee's own photo or project image, whether the profile is public or not. */
  @Get('files/:name')
  @Header('Cache-Control', 'private, max-age=3600')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Content-Security-Policy', "default-src 'none'")
  @ApiProduces('image/png', 'image/jpeg', 'image/webp')
  @ApiOkResponse({ description: 'The image', schema: { type: 'string', format: 'binary' } })
  async file(@Param('name') name: string, @CurrentUser() user: AuthUser) {
    const file = await this.profiles.ownFile(user.id, name);
    if (!file) throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'File not found.');
    return new StreamableFile(file.body, {
      type: file.contentType,
      length: file.size,
      disposition: 'inline',
    });
  }
}
