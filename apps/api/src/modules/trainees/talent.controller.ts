import { Controller, Get, Header, HttpStatus, Param, Query, StreamableFile } from '@nestjs/common';
import { ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  ErrorCode,
  publicProfileResponseSchema,
  talentListQuerySchema,
  talentListResponseSchema,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { Public } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { TalentService } from './talent.service';

class TalentListQueryDto extends createZodDto(talentListQuerySchema) {}
class TalentListResponseDto extends createZodDto(talentListResponseSchema) {}
class PublicProfileResponseDto extends createZodDto(publicProfileResponseSchema) {}

/** M1 Browse Talent and M2 the public profile: open to everyone (FR-TAL-01–03, FR-PRF-01). */
@ApiTags('talent')
@Public()
@Controller('talent')
export class TalentController {
  constructor(private readonly talent: TalentService) {}

  @Get()
  @ZodResponse({ status: 200, type: TalentListResponseDto })
  list(@Query() query: TalentListQueryDto) {
    return this.talent.list(query);
  }

  /**
   * A public profile's photo or project image. Served only while the profile
   * is public, so browsers may keep it briefly but not for long.
   */
  @Get('files/:name')
  @Header('Cache-Control', 'public, max-age=300')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Content-Security-Policy', "default-src 'none'")
  @ApiProduces('image/png', 'image/jpeg', 'image/webp')
  @ApiOkResponse({ description: 'The image', schema: { type: 'string', format: 'binary' } })
  async file(@Param('name') name: string) {
    const file = await this.talent.publicFile(name);
    if (!file) throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'File not found.');
    return new StreamableFile(file.body, {
      type: file.contentType,
      length: file.size,
      disposition: 'inline',
    });
  }

  @Get(':slug')
  @ZodResponse({ status: 200, type: PublicProfileResponseDto })
  async profile(@Param('slug') slug: string) {
    return { profile: await this.talent.profile(slug) };
  }
}
