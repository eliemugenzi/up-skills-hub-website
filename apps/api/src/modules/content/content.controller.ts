import { Controller, Get, Header, HttpStatus, Param, StreamableFile } from '@nestjs/common';
import { ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import { ErrorCode } from '@up-skills-hub/shared';
import { ZodResponse } from 'nestjs-zod';
import { Public } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { ContentService } from './content.service';
import { PartnerListResponseDto, ServiceListResponseDto } from './content.dto';

/** Public site content edited in AD13: services (FR-SRV-01), partner logos, and their images. */
@ApiTags('content')
@Controller()
export class ContentController {
  constructor(private readonly content: ContentService) {}

  /** The visible services, in the Admin's order. */
  @Public()
  @Get('services')
  @ZodResponse({ status: 200, type: ServiceListResponseDto })
  async services() {
    return { services: await this.content.publicServices() };
  }

  /** The visible partner logos, in the Admin's order. */
  @Public()
  @Get('partners')
  @ZodResponse({ status: 200, type: PartnerListResponseDto })
  async partners() {
    return { partners: await this.content.publicPartners() };
  }

  /**
   * An uploaded content image, or a course outline PDF (AD5). Only the
   * content folders are served, and only names the API generated; private files (registrations)
   * live elsewhere in the bucket and can never be reached here. Names are
   * unique per upload, so browsers may keep them for a year.
   */
  @Public()
  @Get('content/files/:folder/:name')
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Content-Security-Policy', "default-src 'none'")
  @ApiProduces('image/png', 'image/jpeg', 'image/webp', 'application/pdf')
  @ApiOkResponse({ description: 'The image', schema: { type: 'string', format: 'binary' } })
  async file(@Param('folder') folder: string, @Param('name') name: string) {
    const file = await this.content.file(folder, name);
    if (!file) throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'File not found.');
    // Outline PDFs download: the strict policy above can stop browsers showing them inline.
    const pdf = file.contentType === 'application/pdf';
    return new StreamableFile(file.body, {
      type: file.contentType,
      length: file.size,
      disposition: pdf ? 'attachment; filename="course-outline.pdf"' : 'inline',
    });
  }
}
