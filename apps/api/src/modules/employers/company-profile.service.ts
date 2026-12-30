import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import {
  COMPANY_LOGO_UPLOAD,
  type CompanyProfile,
  detectImageType,
  ErrorCode,
  type updateCompanyProfileSchema,
  toInternationalPhone,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager } from 'typeorm';
import { type z } from 'zod';
import { ApiException } from '../../common/exceptions/api.exception';
import { AuditService } from '../audit/audit.service';
import { type UploadedImage } from '../content/content.service';
import { StorageService } from '../storage/storage.service';
import { User } from '../users/user.entity';
import { EmployerProfile } from './employer-profile.entity';

/** Logo files in storage: `company/<uuid>.<ext>`. */
export const LOGO_FILE_NAME = /^[0-9a-f-]{36}\.(png|jpg|webp)$/;
const EXTENSIONS = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' } as const;
export const logoUrl = (name: string | null) => (name ? `/api/employers/logos/${name}` : null);

function invalid(field: string, message: string) {
  return new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, message, [
    { path: [field], message },
  ]);
}

/**
 * E7 Company profile (FR-EMP-07): what trainees see beside the employer's
 * tasks (name, logo, industry, district, description, website) and the
 * contact details only Up Skills Hub sees (contact person, phone). The
 * account type and sign-in email are fixed here.
 */
@Injectable()
export class CompanyProfileService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
  ) {}

  async get(userId: string): Promise<CompanyProfile> {
    return this.view(await this.profileOf(this.dataSource.manager, userId));
  }

  async update(
    userId: string,
    input: z.output<typeof updateCompanyProfileSchema>,
  ): Promise<CompanyProfile> {
    return this.dataSource.transaction(async (manager) => {
      const profile = await this.profileOf(manager, userId);
      Object.assign(profile, {
        name: input.name,
        industry: input.industry,
        district: input.district,
        description: input.description,
        website: input.website,
        tin: input.tin,
        contactPerson: input.contactPerson,
      });
      await manager.getRepository(EmployerProfile).save(profile);
      const phone = toInternationalPhone(input.phone);
      await manager.update(User, { id: userId }, { phone });
      profile.user!.phone = phone;
      await this.audit.record(
        {
          actorId: userId,
          action: 'employer.profile.update',
          entity: 'employer',
          entityId: profile.id,
        },
        manager,
      );
      return this.view(profile);
    });
  }

  async setLogo(userId: string, file: UploadedImage | undefined): Promise<CompanyProfile> {
    if (!file || file.size === 0) throw invalid('logo', 'Choose an image.');
    const type = detectImageType(new Uint8Array(file.buffer.subarray(0, 12)));
    if (!type) throw invalid('logo', 'Upload a PNG, JPG or WebP image.');
    if (file.size > COMPANY_LOGO_UPLOAD.maxBytes)
      throw invalid('logo', 'The image is larger than 2 MB.');
    const name = `${randomUUID()}.${EXTENSIONS[type]}`;
    await this.storage.put(`company/${name}`, file.buffer, type);
    return this.dataSource.transaction(async (manager) => {
      const profile = await this.profileOf(manager, userId);
      profile.logoUrl = name;
      await manager.getRepository(EmployerProfile).save(profile);
      return this.view(profile);
    });
  }

  async removeLogo(userId: string): Promise<CompanyProfile> {
    return this.dataSource.transaction(async (manager) => {
      const profile = await this.profileOf(manager, userId);
      profile.logoUrl = null;
      await manager.getRepository(EmployerProfile).save(profile);
      return this.view(profile);
    });
  }

  /** A logo of an approved employer: public, like the name beside a task. */
  async logo(name: string) {
    if (!LOGO_FILE_NAME.test(name)) return null;
    const [found] = (await this.dataSource.query(
      `SELECT 1 FROM employer_profiles e JOIN users u ON u.id = e.user_id
       WHERE e.logo_url = $1 AND u.status = 'ACTIVE' LIMIT 1`,
      [name],
    )) as unknown[];
    return found ? this.storage.get(`company/${name}`) : null;
  }

  private async profileOf(manager: EntityManager, userId: string) {
    const profile = await manager
      .getRepository(EmployerProfile)
      .findOne({ where: { userId }, relations: { user: true } });
    if (!profile?.user) {
      throw new ApiException(
        HttpStatus.NOT_FOUND,
        ErrorCode.NOT_FOUND,
        'Company profile not found.',
      );
    }
    return profile;
  }

  private view(profile: EmployerProfile): CompanyProfile {
    return {
      type: profile.type,
      name: profile.name,
      logoUrl: logoUrl(profile.logoUrl),
      industry: profile.industry,
      district: profile.district,
      description: profile.description,
      website: profile.website,
      tin: profile.tin,
      contactPerson: profile.contactPerson,
      phone: profile.user?.phone ?? null,
      email: profile.user?.email ?? '',
    };
  }
}
