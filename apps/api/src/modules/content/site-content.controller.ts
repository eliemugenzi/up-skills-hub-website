import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  CONTENT_IMAGE_UPLOAD,
  ErrorCode,
  Role,
  SiteImageSection,
  SiteSection,
  teamMemberInputSchema,
} from '@up-skills-hub/shared';
import { ZodResponse, ZodValidationException } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { OkResponseDto } from '../auth/auth.dto';
import { type UploadedImage } from './content.service';
import {
  AdminSiteContentResponseDto,
  AdminTeamListResponseDto,
  AdminTeamMemberResponseDto,
  AboutSectionDto,
  ApproachSectionDto,
  ContactSectionDto,
  HeroSectionDto,
  IntroSectionDto,
  SocialSectionDto,
  StatsSectionDto,
  MoveDto,
  PublicSiteContentResponseDto,
  TeamMemberFormDto,
  VisibilityDto,
} from './content.dto';
import { SiteContentService } from './site-content.service';

const image = (field: string) =>
  FileInterceptor(field, {
    limits: { fileSize: CONTENT_IMAGE_UPLOAD.maxBytes, files: 1, fields: 1 },
  });

const imageBody = (field: string, withData: boolean) => ({
  schema: {
    type: 'object',
    required: withData ? ['data'] : [field],
    properties: {
      ...(withData
        ? { data: { type: 'string', description: 'The person as JSON (teamMemberInputSchema).' } }
        : {}),
      [field]: { type: 'string', format: 'binary', description: 'PNG, JPG or WebP, at most 2 MB.' },
    },
  },
});

function teamFields(body: TeamMemberFormDto) {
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
  const parsed = teamMemberInputSchema.safeParse(json);
  if (!parsed.success) throw new ZodValidationException(parsed.error);
  return parsed.data;
}

/** The public site's editable text, figures, contact details and team (AD9). */
@ApiTags('content')
@Controller()
export class SiteContentController {
  constructor(private readonly site: SiteContentService) {}

  @Public()
  @Get('site-content')
  @ZodResponse({ status: 200, type: PublicSiteContentResponseDto })
  async content() {
    return { content: await this.site.publicContent() };
  }
}

/** AD9 Site content (FR-ADM-08, FR-ABT-01), for admins only. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminSiteContentController {
  constructor(private readonly site: SiteContentService) {}

  @Get('site-content')
  @ZodResponse({ status: 200, type: AdminSiteContentResponseDto })
  async content() {
    return this.site.adminContent();
  }

  // Each PUT publishes one section: the public site shows it straight away.

  @Put('site-content/hero')
  @ZodResponse({ status: 200, type: AdminSiteContentResponseDto })
  async hero(@Body() value: HeroSectionDto, @CurrentUser() admin: AuthUser) {
    return this.site.updateSection({ section: SiteSection.HERO, value }, admin.id);
  }

  @Put('site-content/stats')
  @ZodResponse({ status: 200, type: AdminSiteContentResponseDto })
  async stats(@Body() value: StatsSectionDto, @CurrentUser() admin: AuthUser) {
    return this.site.updateSection({ section: SiteSection.STATS, value }, admin.id);
  }

  @Put('site-content/intro')
  @ZodResponse({ status: 200, type: AdminSiteContentResponseDto })
  async intro(@Body() value: IntroSectionDto, @CurrentUser() admin: AuthUser) {
    return this.site.updateSection({ section: SiteSection.INTRO, value }, admin.id);
  }

  @Put('site-content/about')
  @ZodResponse({ status: 200, type: AdminSiteContentResponseDto })
  async about(@Body() value: AboutSectionDto, @CurrentUser() admin: AuthUser) {
    return this.site.updateSection({ section: SiteSection.ABOUT, value }, admin.id);
  }

  @Put('site-content/approach')
  @ZodResponse({ status: 200, type: AdminSiteContentResponseDto })
  async approach(@Body() value: ApproachSectionDto, @CurrentUser() admin: AuthUser) {
    return this.site.updateSection({ section: SiteSection.APPROACH, value }, admin.id);
  }

  @Put('site-content/contact')
  @ZodResponse({ status: 200, type: AdminSiteContentResponseDto })
  async contact(@Body() value: ContactSectionDto, @CurrentUser() admin: AuthUser) {
    return this.site.updateSection({ section: SiteSection.CONTACT, value }, admin.id);
  }

  @Put('site-content/social')
  @ZodResponse({ status: 200, type: AdminSiteContentResponseDto })
  async social(@Body() value: SocialSectionDto, @CurrentUser() admin: AuthUser) {
    return this.site.updateSection({ section: SiteSection.SOCIAL, value }, admin.id);
  }

  @Put('site-content/:section/image')
  @ApiParam({ name: 'section', enum: Object.values(SiteImageSection) })
  @UseInterceptors(image('image'))
  @ApiConsumes('multipart/form-data')
  @ApiBody(imageBody('image', false))
  @ZodResponse({ status: 200, type: AdminSiteContentResponseDto })
  async image(
    @Param('section', new ParseEnumPipe(SiteImageSection)) section: SiteImageSection,
    @UploadedFile() file: UploadedImage | undefined,
    @CurrentUser() admin: AuthUser,
  ) {
    return this.site.setSectionImage(section, file, admin.id);
  }

  @Post('team')
  @UseInterceptors(image('photo'))
  @ApiConsumes('multipart/form-data')
  @ApiBody(imageBody('photo', true))
  @ZodResponse({ status: 201, type: AdminTeamMemberResponseDto })
  async createMember(
    @Body() body: TeamMemberFormDto,
    @UploadedFile() photo: UploadedImage | undefined,
    @CurrentUser() admin: AuthUser,
  ) {
    return { member: await this.site.createTeamMember(teamFields(body), photo, admin.id) };
  }

  /** Without a new photo, the current one stays. */
  @Put('team/:id')
  @UseInterceptors(image('photo'))
  @ApiConsumes('multipart/form-data')
  @ApiBody(imageBody('photo', true))
  @ZodResponse({ status: 200, type: AdminTeamMemberResponseDto })
  async updateMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: TeamMemberFormDto,
    @UploadedFile() photo: UploadedImage | undefined,
    @CurrentUser() admin: AuthUser,
  ) {
    return { member: await this.site.updateTeamMember(id, teamFields(body), photo, admin.id) };
  }

  @Put('team/:id/visibility')
  @ZodResponse({ status: 200, type: AdminTeamMemberResponseDto })
  async memberVisibility(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: VisibilityDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { member: await this.site.setTeamMemberVisibility(id, body.visible, admin.id) };
  }

  @Post('team/:id/move')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminTeamListResponseDto })
  async moveMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: MoveDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { team: await this.site.moveTeamMember(id, body.direction, admin.id) };
  }

  @Delete('team/:id')
  @ZodResponse({ status: 200, type: OkResponseDto })
  async deleteMember(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    await this.site.deleteTeamMember(id, admin.id);
    return { ok: true as const };
  }
}
