import {
  certificateCandidatesQuerySchema,
  certificateCandidatesResponseSchema,
  certificateDetailSchema,
  certificateListQuerySchema,
  certificateListResponseSchema,
  certificatePreviewResponseSchema,
  certificateReasonSchema,
  certificateSchema,
  editCertificateSchema,
  generateCertificateSchema,
  previewCertificateSchema,
} from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class CertificateListQueryDto extends createZodDto(certificateListQuerySchema) {}
export class CertificateListResponseDto extends createZodDto(certificateListResponseSchema) {}
export class CertificateCandidatesQueryDto extends createZodDto(certificateCandidatesQuerySchema) {}
export class CertificateCandidatesResponseDto extends createZodDto(
  certificateCandidatesResponseSchema,
) {}
export class PreviewCertificateDto extends createZodDto(previewCertificateSchema) {}
export class CertificatePreviewResponseDto extends createZodDto(certificatePreviewResponseSchema) {}
export class GenerateCertificateDto extends createZodDto(generateCertificateSchema) {}
export class EditCertificateDto extends createZodDto(editCertificateSchema) {}
export class CertificateReasonDto extends createZodDto(certificateReasonSchema) {}
export class CertificateDetailDto extends createZodDto(certificateDetailSchema) {}
export class CertificateResponseDto extends createZodDto(
  z.object({ certificate: certificateSchema }),
) {}
