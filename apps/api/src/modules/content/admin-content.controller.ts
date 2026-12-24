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
import { CONTENT_IMAGE_UPLOAD, ErrorCode, partnerInputSchema, Role } from '@up-skills-hub/shared';
import { ZodResponse, ZodValidationException } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { OkResponseDto } from '../auth/auth.dto';
import { ContentService, type UploadedImage } from './content.service';
import {
  AdminPartnerListResponseDto,
  AdminPartnerResponseDto,
  AdminServiceListResponseDto,
  AdminServiceResponseDto,
  MoveDto,
  PartnerFormDto,
  UpdateServiceDto,
  VisibilityDto,
} from './content.dto';

/** Images stay in memory (2 MB at most; a larger one fails here) and go to storage. */
const image = (field: string) =>
  FileInterceptor(field, {
    limits: { fileSize: CONTENT_IMAGE_UPLOAD.maxBytes, files: 1, fields: 1 },
  });

const IMAGE_BODY = (field: string, withData: boolean) => ({
  schema: {
    type: 'object',
    required: withData ? ['data'] : [field],
    properties: {
      ...(withData
        ? { data: { type: 'string', description: 'The partner as JSON (partnerInputSchema).' } }
        : {}),
      [field]: { type: 'string', format: 'binary', description: 'PNG, JPG or WebP, at most 2 MB.' },
    },
  },
});

function partnerFields(body: PartnerFormDto) {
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
  const parsed = partnerInputSchema.safeParse(json);
  if (!parsed.success) throw new ZodValidationException(parsed.error);
  return parsed.data;
}

/** AD13 Services & partners (FR-ADM-08), for admins only. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminContentController {
  constructor(private readonly content: ContentService) {}

  @Get('services')
  @ZodResponse({ status: 200, type: AdminServiceListResponseDto })
  async services() {
    return { services: await this.content.adminServices() };
  }

  @Put('services/:slug')
  @ZodResponse({ status: 200, type: AdminServiceResponseDto })
  async updateService(
    @Param('slug') slug: string,
    @Body() body: UpdateServiceDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { service: await this.content.updateService(slug, body, admin.id) };
  }

  @Put('services/:slug/visibility')
  @ZodResponse({ status: 200, type: AdminServiceResponseDto })
  async serviceVisibility(
    @Param('slug') slug: string,
    @Body() body: VisibilityDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { service: await this.content.setServiceVisibility(slug, body.visible, admin.id) };
  }

  @Post('services/:slug/move')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminServiceListResponseDto })
  async moveService(
    @Param('slug') slug: string,
    @Body() body: MoveDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { services: await this.content.moveService(slug, body.direction, admin.id) };
  }

  @Put('services/:slug/image')
  @UseInterceptors(image('image'))
  @ApiConsumes('multipart/form-data')
  @ApiBody(IMAGE_BODY('image', false))
  @ZodResponse({ status: 200, type: AdminServiceResponseDto })
  async serviceImage(
    @Param('slug') slug: string,
    @UploadedFile() file: UploadedImage | undefined,
    @CurrentUser() admin: AuthUser,
  ) {
    return { service: await this.content.setServiceImage(slug, file, admin.id) };
  }

  @Get('partners')
  @ZodResponse({ status: 200, type: AdminPartnerListResponseDto })
  async partners() {
    return { partners: await this.content.adminPartners() };
  }

  @Post('partners')
  @UseInterceptors(image('logo'))
  @ApiConsumes('multipart/form-data')
  @ApiBody(IMAGE_BODY('logo', true))
  @ZodResponse({ status: 201, type: AdminPartnerResponseDto })
  async createPartner(
    @Body() body: PartnerFormDto,
    @UploadedFile() logo: UploadedImage | undefined,
    @CurrentUser() admin: AuthUser,
  ) {
    return { partner: await this.content.createPartner(partnerFields(body), logo, admin.id) };
  }

  /** The logo is optional here: without one, the current logo stays. */
  @Put('partners/:id')
  @UseInterceptors(image('logo'))
  @ApiConsumes('multipart/form-data')
  @ApiBody(IMAGE_BODY('logo', true))
  @ZodResponse({ status: 200, type: AdminPartnerResponseDto })
  async updatePartner(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: PartnerFormDto,
    @UploadedFile() logo: UploadedImage | undefined,
    @CurrentUser() admin: AuthUser,
  ) {
    return { partner: await this.content.updatePartner(id, partnerFields(body), logo, admin.id) };
  }

  @Put('partners/:id/visibility')
  @ZodResponse({ status: 200, type: AdminPartnerResponseDto })
  async partnerVisibility(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: VisibilityDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { partner: await this.content.setPartnerVisibility(id, body.visible, admin.id) };
  }

  @Post('partners/:id/move')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminPartnerListResponseDto })
  async movePartner(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: MoveDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { partners: await this.content.movePartner(id, body.direction, admin.id) };
  }

  @Delete('partners/:id')
  @ZodResponse({ status: 200, type: OkResponseDto })
  async deletePartner(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    await this.content.deletePartner(id, admin.id);
    return { ok: true as const };
  }
}
