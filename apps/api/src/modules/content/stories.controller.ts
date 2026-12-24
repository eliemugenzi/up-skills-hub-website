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
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import {
  CONTENT_IMAGE_UPLOAD,
  ErrorCode,
  leadershipInputSchema,
  projectInputSchema,
  Role,
  storyInputSchema,
} from '@up-skills-hub/shared';
import { ZodResponse, ZodValidationException } from 'nestjs-zod';
import { type ZodType, type z } from 'zod';
import { type AuthUser, CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { OkResponseDto } from '../auth/auth.dto';
import { type UploadedImage } from './content.service';
import {
  AdminProjectListResponseDto,
  AdminProjectResponseDto,
  AdminStoriesResponseDto,
  AdminStoryListResponseDto,
  AdminStoryResponseDto,
  MoveDto,
  PublicStoriesResponseDto,
  StoryFormDto,
  VisibilityDto,
} from './content.dto';
import { StoriesService } from './stories.service';

const limits = { fileSize: CONTENT_IMAGE_UPLOAD.maxBytes, fields: 1 };
const oneImage = (field: string) => FileInterceptor(field, { limits: { ...limits, files: 1 } });
const storyImages = FileFieldsInterceptor(
  [
    { name: 'photo', maxCount: 1 },
    { name: 'image', maxCount: 1 },
  ],
  { limits: { ...limits, files: 2 } },
);

const formBody = (what: string, files: string[]) => ({
  schema: {
    type: 'object',
    required: ['data'],
    properties: {
      data: { type: 'string', description: `The ${what} as JSON.` },
      ...Object.fromEntries(
        files.map((file) => [
          file,
          { type: 'string', format: 'binary', description: 'PNG, JPG or WebP, at most 2 MB.' },
        ]),
      ),
    },
  },
});

function fields<T extends ZodType>(schema: T, body: StoryFormDto): z.output<T> {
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
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new ZodValidationException(parsed.error);
  return parsed.data;
}

type StoryUploads = { photo?: UploadedImage[]; image?: UploadedImage[] } | undefined;
const storyFiles = (files: StoryUploads) => ({
  photo: files?.photo?.[0],
  image: files?.image?.[0],
});

/** The public Success Stories page and the Home carousel (FR-STR-01–03). */
@ApiTags('content')
@Controller()
export class StoriesController {
  constructor(private readonly stories: StoriesService) {}

  /** Published stories with consent, visible projects and the CEO's message, in order. */
  @Public()
  @Get('stories')
  @ZodResponse({ status: 200, type: PublicStoriesResponseDto })
  async list() {
    return this.stories.publicStories();
  }
}

/** AD12 Success stories (FR-ADM-08), for admins only. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminStoriesController {
  constructor(private readonly stories: StoriesService) {}

  @Get('stories')
  @ZodResponse({ status: 200, type: AdminStoriesResponseDto })
  async list() {
    return this.stories.adminStories();
  }

  @Post('stories')
  @UseInterceptors(storyImages)
  @ApiConsumes('multipart/form-data')
  @ApiBody(formBody('story (storyInputSchema)', ['photo', 'image']))
  @ZodResponse({ status: 201, type: AdminStoryResponseDto })
  async createStory(
    @Body() body: StoryFormDto,
    @UploadedFiles() files: StoryUploads,
    @CurrentUser() admin: AuthUser,
  ) {
    return {
      story: await this.stories.createStory(
        fields(storyInputSchema, body),
        storyFiles(files),
        admin.id,
      ),
    };
  }

  /** The CEO's message (declared before stories/:id so the path is not read as an id). */
  @Put('stories/leadership')
  @UseInterceptors(oneImage('photo'))
  @ApiConsumes('multipart/form-data')
  @ApiBody(formBody('message (leadershipInputSchema)', ['photo']))
  @ZodResponse({ status: 200, type: AdminStoriesResponseDto })
  async leadership(
    @Body() body: StoryFormDto,
    @UploadedFile() photo: UploadedImage | undefined,
    @CurrentUser() admin: AuthUser,
  ) {
    return this.stories.updateLeadership(fields(leadershipInputSchema, body), photo, admin.id);
  }

  @Put('stories/:id')
  @UseInterceptors(storyImages)
  @ApiConsumes('multipart/form-data')
  @ApiBody(formBody('story (storyInputSchema)', ['photo', 'image']))
  @ZodResponse({ status: 200, type: AdminStoryResponseDto })
  async updateStory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: StoryFormDto,
    @UploadedFiles() files: StoryUploads,
    @CurrentUser() admin: AuthUser,
  ) {
    return {
      story: await this.stories.updateStory(
        id,
        fields(storyInputSchema, body),
        storyFiles(files),
        admin.id,
      ),
    };
  }

  @Put('stories/:id/visibility')
  @ZodResponse({ status: 200, type: AdminStoryResponseDto })
  async storyVisibility(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: VisibilityDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { story: await this.stories.setStoryVisibility(id, body.visible, admin.id) };
  }

  @Post('stories/:id/move')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminStoryListResponseDto })
  async moveStory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: MoveDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { testimonials: await this.stories.moveStory(id, body.direction, admin.id) };
  }

  @Delete('stories/:id')
  @ZodResponse({ status: 200, type: OkResponseDto })
  async deleteStory(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    await this.stories.deleteStory(id, admin.id);
    return { ok: true as const };
  }

  @Post('projects')
  @UseInterceptors(oneImage('image'))
  @ApiConsumes('multipart/form-data')
  @ApiBody(formBody('project (projectInputSchema)', ['image']))
  @ZodResponse({ status: 201, type: AdminProjectResponseDto })
  async createProject(
    @Body() body: StoryFormDto,
    @UploadedFile() image: UploadedImage | undefined,
    @CurrentUser() admin: AuthUser,
  ) {
    return {
      project: await this.stories.createProject(fields(projectInputSchema, body), image, admin.id),
    };
  }

  @Put('projects/:id')
  @UseInterceptors(oneImage('image'))
  @ApiConsumes('multipart/form-data')
  @ApiBody(formBody('project (projectInputSchema)', ['image']))
  @ZodResponse({ status: 200, type: AdminProjectResponseDto })
  async updateProject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: StoryFormDto,
    @UploadedFile() image: UploadedImage | undefined,
    @CurrentUser() admin: AuthUser,
  ) {
    return {
      project: await this.stories.updateProject(
        id,
        fields(projectInputSchema, body),
        image,
        admin.id,
      ),
    };
  }

  @Put('projects/:id/visibility')
  @ZodResponse({ status: 200, type: AdminProjectResponseDto })
  async projectVisibility(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: VisibilityDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { project: await this.stories.setProjectVisibility(id, body.visible, admin.id) };
  }

  @Post('projects/:id/move')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminProjectListResponseDto })
  async moveProject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: MoveDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { projects: await this.stories.moveProject(id, body.direction, admin.id) };
  }

  @Delete('projects/:id')
  @ZodResponse({ status: 200, type: OkResponseDto })
  async deleteProject(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    await this.stories.deleteProject(id, admin.id);
    return { ok: true as const };
  }
}
