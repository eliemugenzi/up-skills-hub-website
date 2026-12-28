import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminCertificatesController } from './admin-certificates.controller';
import { CertificateRendererService } from './certificate-renderer.service';
import { CertificateEvent } from './certificate-event.entity';
import { Certificate } from './certificate.entity';
import { CertificatesService } from './certificates.service';
import {
  MyCertificatesController,
  VerifyCertificateController,
} from './holder-certificates.controller';
import { HolderCertificatesService } from './holder-certificates.service';

/** Certificates of completion: the CT1 PDF and AD15 (docs/certificate-generation.md). */
@Module({
  imports: [TypeOrmModule.forFeature([Certificate, CertificateEvent])],
  controllers: [AdminCertificatesController, MyCertificatesController, VerifyCertificateController],
  providers: [CertificatesService, CertificateRendererService, HolderCertificatesService],
  exports: [CertificatesService, CertificateRendererService],
})
export class CertificatesModule {}
