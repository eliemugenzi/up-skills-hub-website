import { Controller, Get, Header, Param, ParseUUIDPipe, StreamableFile } from '@nestjs/common';
import { ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  certificateVerificationSchema,
  myCertificateDetailSchema,
  myCertificatesResponseSchema,
  Role,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import { VerifyThrottle } from '../../common/decorators/verify-throttle.decorator';
import { HolderCertificatesService } from './holder-certificates.service';

class CertificateVerificationDto extends createZodDto(certificateVerificationSchema) {}
class MyCertificatesResponseDto extends createZodDto(myCertificatesResponseSchema) {}
class MyCertificateDetailDto extends createZodDto(myCertificateDetailSchema) {}

/**
 * The preview page's own policy: it runs one inline script (fitting the
 * name on one line), uses inline styles and data: fonts and images, loads
 * nothing else, and may only be framed by our own pages.
 */
const PREVIEW_POLICY =
  "default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; " +
  "script-src 'unsafe-inline'; frame-ancestors 'self'";

/** S7 /verify (FR-CRT-38..43): public, rate-limited, data only, never the file. */
@ApiTags('certificates')
@Controller('verify')
export class VerifyCertificateController {
  constructor(private readonly certificates: HolderCertificatesService) {}

  @Public()
  @VerifyThrottle()
  @Get(':number')
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ status: 200, type: CertificateVerificationDto })
  async verify(@Param('number') number: string) {
    return this.certificates.verify(number);
  }
}

/** T8 and T10 (FR-CRT-25..30): the signed-in trainee's or intern's own certificates. */
@ApiTags('trainee')
@Roles(Role.TRAINEE)
@Controller('trainee/certificates')
export class MyCertificatesController {
  constructor(private readonly certificates: HolderCertificatesService) {}

  @Get()
  @ZodResponse({ status: 200, type: MyCertificatesResponseDto })
  async list(@CurrentUser() user: AuthUser) {
    return this.certificates.list(user.id);
  }

  @Get(':id')
  @ZodResponse({ status: 200, type: MyCertificateDetailDto })
  async detail(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.certificates.detail(user.id, id);
  }

  /** The certificate page, framed by T8's cards and T10's full-size preview. */
  @Get(':id/preview')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @Header('Content-Security-Policy', PREVIEW_POLICY)
  // Built from the template on each request: never cached, so it always shows
  // the current state and layout.
  @Header('Cache-Control', 'private, no-store')
  @ApiProduces('text/html')
  @ApiOkResponse({ description: 'The certificate page', schema: { type: 'string' } })
  async preview(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.certificates.previewHtml(user.id, id);
  }

  @Get(':id/pdf')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    description: 'The certificate PDF',
    schema: { type: 'string', format: 'binary' },
  })
  async pdf(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    const file = await this.certificates.pdf(user.id, id);
    return new StreamableFile(file.body, {
      type: 'application/pdf',
      length: file.size,
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    });
  }
}
