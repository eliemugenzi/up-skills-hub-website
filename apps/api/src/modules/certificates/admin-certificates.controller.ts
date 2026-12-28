import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import { ErrorCode, Role } from '@up-skills-hub/shared';
import { ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import {
  CertificateCandidatesQueryDto,
  CertificateCandidatesResponseDto,
  CertificateDetailDto,
  CertificateListQueryDto,
  CertificateListResponseDto,
  CertificatePreviewResponseDto,
  CertificateReasonDto,
  CertificateResponseDto,
  EditCertificateDto,
  GenerateCertificateDto,
  PreviewCertificateDto,
} from './certificates.dto';
import { CertificatesService } from './certificates.service';

/** AD15 Certificates (FR-CRT-31..36). Admins only. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin/certificates')
export class AdminCertificatesController {
  constructor(private readonly certificates: CertificatesService) {}

  @Get()
  @ZodResponse({ status: 200, type: CertificateListResponseDto })
  list(@Query() query: CertificateListQueryDto) {
    return this.certificates.list(query);
  }

  /** FR-CRT-32: the filtered list as CSV. */
  @Get('export.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="certificates.csv"')
  @Header('Cache-Control', 'no-store')
  @ApiProduces('text/csv')
  @ApiOkResponse({ description: 'CSV file', schema: { type: 'string' } })
  csv(@Query() query: CertificateListQueryDto) {
    return this.certificates.csv(query);
  }

  /** FR-CRT-36: the stored PDFs of the filtered list. */
  @Get('download.zip')
  @Header('Cache-Control', 'private, no-store')
  @ApiProduces('application/zip')
  @ApiOkResponse({ description: 'ZIP file', schema: { type: 'string', format: 'binary' } })
  async zip(@Query() query: CertificateListQueryDto) {
    return new StreamableFile(await this.certificates.zip(query), {
      type: 'application/zip',
      disposition: 'attachment; filename="certificates.zip"',
    });
  }

  /** FR-CRT-33: people to generate a certificate for, with their programs. */
  @Get('candidates')
  @ZodResponse({ status: 200, type: CertificateCandidatesResponseDto })
  candidates(@Query() query: CertificateCandidatesQueryDto) {
    return this.certificates.candidates(query.q);
  }

  /** The live preview: the certificate page as HTML, exactly as it is printed. */
  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: CertificatePreviewResponseDto })
  async preview(@Body() body: PreviewCertificateDto) {
    return { html: await this.certificates.preview(body) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ZodResponse({ status: 201, type: CertificateResponseDto })
  async generate(@Body() body: GenerateCertificateDto, @CurrentUser() me: AuthUser) {
    return { certificate: await this.certificates.generate(body, me.id) };
  }

  @Get(':id')
  @ZodResponse({ status: 200, type: CertificateDetailDto })
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.certificates.detail(id);
  }

  @Get(':id/pdf')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    description: 'The certificate PDF',
    schema: { type: 'string', format: 'binary' },
  })
  async pdf(@Param('id', ParseUUIDPipe) id: string) {
    const file = await this.certificates.pdf(id);
    if (!file) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'File not found.');
    }
    return new StreamableFile(file.body, {
      type: 'application/pdf',
      length: file.size,
      // Opens in the browser's PDF viewer; it is our own file, not an upload.
      disposition: `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    });
  }

  @Patch(':id')
  @ZodResponse({ status: 200, type: CertificateResponseDto })
  async edit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: EditCertificateDto,
    @CurrentUser() me: AuthUser,
  ) {
    return { certificate: await this.certificates.edit(id, body, me.id) };
  }

  @Post(':id/revoke')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: CertificateResponseDto })
  async revoke(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CertificateReasonDto,
    @CurrentUser() me: AuthUser,
  ) {
    return { certificate: await this.certificates.revoke(id, body, me.id) };
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: CertificateResponseDto })
  async restore(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CertificateReasonDto,
    @CurrentUser() me: AuthUser,
  ) {
    return { certificate: await this.certificates.restore(id, body, me.id) };
  }
}
