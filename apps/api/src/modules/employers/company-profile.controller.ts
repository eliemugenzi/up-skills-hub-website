import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpStatus,
  Param,
  Put,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  COMPANY_LOGO_UPLOAD,
  companyProfileResponseSchema,
  ErrorCode,
  Role,
  updateCompanyProfileSchema,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { type UploadedImage } from '../content/content.service';
import { CompanyProfileService } from './company-profile.service';

class CompanyProfileResponseDto extends createZodDto(companyProfileResponseSchema) {}
class UpdateCompanyProfileDto extends createZodDto(updateCompanyProfileSchema) {}

const logoUpload = FileInterceptor('logo', {
  limits: { fileSize: COMPANY_LOGO_UPLOAD.maxBytes, files: 1, fields: 0 },
});

/** E7 Company profile (FR-EMP-07), for the signed-in employer. */
@ApiTags('employer')
@Roles(Role.EMPLOYER)
@Controller('employer/company')
export class CompanyProfileController {
  constructor(private readonly company: CompanyProfileService) {}

  @Get()
  @ZodResponse({ status: 200, type: CompanyProfileResponseDto })
  async get(@CurrentUser() user: AuthUser) {
    return { profile: await this.company.get(user.id) };
  }

  @Put()
  @ZodResponse({ status: 200, type: CompanyProfileResponseDto })
  async update(@Body() body: UpdateCompanyProfileDto, @CurrentUser() user: AuthUser) {
    return { profile: await this.company.update(user.id, body) };
  }

  @Put('logo')
  @UseInterceptors(logoUpload)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['logo'],
      properties: {
        logo: { type: 'string', format: 'binary', description: 'PNG, JPG or WebP, 2 MB.' },
      },
    },
  })
  @ZodResponse({ status: 200, type: CompanyProfileResponseDto })
  async setLogo(@UploadedFile() logo: UploadedImage | undefined, @CurrentUser() user: AuthUser) {
    return { profile: await this.company.setLogo(user.id, logo) };
  }

  @Delete('logo')
  @ZodResponse({ status: 200, type: CompanyProfileResponseDto })
  async removeLogo(@CurrentUser() user: AuthUser) {
    return { profile: await this.company.removeLogo(user.id) };
  }
}

/** Employer logos, public like the company name beside a task. */
@ApiTags('employers')
@Public()
@Controller('employers/logos')
export class EmployerLogoController {
  constructor(private readonly company: CompanyProfileService) {}

  @Get(':name')
  @Header('Cache-Control', 'public, max-age=86400')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Content-Security-Policy', "default-src 'none'")
  @ApiProduces('image/png', 'image/jpeg', 'image/webp')
  @ApiOkResponse({ description: 'The logo', schema: { type: 'string', format: 'binary' } })
  async logo(@Param('name') name: string) {
    const file = await this.company.logo(name);
    if (!file) throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'File not found.');
    return new StreamableFile(file.body, {
      type: file.contentType,
      length: file.size,
      disposition: 'inline',
    });
  }
}
