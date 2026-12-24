import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import {
  type AdminPartner,
  type AdminService,
  CONTENT_IMAGE_UPLOAD,
  type ContentImageType,
  detectImageType,
  ErrorCode,
  InboxKind,
  type MoveDirection,
  type Partner as PartnerView,
  partnerInputSchema,
  type Service as ServiceView,
  updateServiceSchema,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager, type EntityTarget, MoreThan, LessThan } from 'typeorm';
import { type z } from 'zod';
import { ApiException } from '../../common/exceptions/api.exception';
import { AuditService } from '../audit/audit.service';
import { InboxMessage } from '../leads/inbox-message.entity';
import { StorageService } from '../storage/storage.service';
import { Partner } from './partner.entity';
import { SiteService } from './service.entity';

/** Folders of public content files: /api/content/files/<folder>/<name>. */
export const CONTENT_FOLDERS = [
  'services',
  'partners',
  'site',
  'team',
  'stories',
  'programs',
] as const;
export type ContentFolder = (typeof CONTENT_FOLDERS)[number];
/** File names the API itself gives uploads: a UUID and an image extension. */
/** Names the API generated: images, and course outline PDFs (AD5). */
export const CONTENT_FILE_NAME = /^[0-9a-f-]{36}\.(png|jpg|webp|pdf)$/;

const EXTENSIONS: Record<ContentImageType, 'png' | 'jpg' | 'webp'> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

export interface UploadedImage {
  buffer: Buffer;
  size: number;
  /** The name on the user's computer, when the upload sent one. */
  originalname?: string;
}

/** The first of this month in Kigali (UTC+2), as an instant. */
export function startOfKigaliMonth(now = new Date()): Date {
  const kigali = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  return new Date(Date.UTC(kigali.getUTCFullYear(), kigali.getUTCMonth(), 1) - 2 * 60 * 60 * 1000);
}

/**
 * Checks an uploaded image by its bytes: PNG, JPG or WebP, at most 2 MB.
 * SVG is refused on purpose: it can carry scripts.
 */
export function checkContentImage(
  file: UploadedImage | undefined,
  field: string,
): { buffer: Buffer; contentType: ContentImageType; extension: 'png' | 'jpg' | 'webp' } {
  const problem = (message: string) =>
    new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, message, [
      { path: [field], message },
    ]);
  if (!file || file.size === 0) throw problem('Choose an image.');
  const type = detectImageType(new Uint8Array(file.buffer.subarray(0, 12)));
  if (!type) throw problem('Upload a PNG, JPG or WebP image.');
  if (file.size > CONTENT_IMAGE_UPLOAD.maxBytes) throw problem('The image is larger than 2 MB.');
  return { buffer: file.buffer, contentType: type, extension: EXTENSIONS[type] };
}

/**
 * AD13 Services & partners (FR-SRV-01, FR-ADM-08). The public site reads
 * what is visible, in order; admins edit, hide and reorder services, and
 * add, edit, hide, reorder and delete partners. Every change is audited.
 * Uploaded images are stored privately and served by the API under
 * /api/content/files, so the bucket itself never becomes public.
 */
@Injectable()
export class ContentService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
  ) {}

  // Public

  async publicServices(): Promise<ServiceView[]> {
    const rows = await this.dataSource
      .getRepository(SiteService)
      .find({ where: { visible: true }, order: { sortOrder: 'ASC' } });
    return rows.map(toServiceView);
  }

  async publicPartners(): Promise<PartnerView[]> {
    const rows = await this.dataSource
      .getRepository(Partner)
      .find({ where: { visible: true }, order: { sortOrder: 'ASC' } });
    return rows.map(toPartnerView);
  }

  /** A visible service's name, or null: AD10 checks requests against it. */
  async visibleServiceName(slug: string): Promise<string | null> {
    const service = await this.dataSource
      .getRepository(SiteService)
      .findOneBy({ slug, visible: true });
    return service?.name ?? null;
  }

  /** A stored content image, only from the public content folders. */
  async file(folder: string, name: string) {
    if (!(CONTENT_FOLDERS as readonly string[]).includes(folder) || !CONTENT_FILE_NAME.test(name)) {
      return null;
    }
    return this.storage.get(`content/${folder}/${name}`);
  }

  // Services (admin)

  async adminServices(now = new Date()): Promise<AdminService[]> {
    const [rows, counts] = await Promise.all([
      this.dataSource.getRepository(SiteService).find({ order: { sortOrder: 'ASC' } }),
      this.dataSource
        .getRepository(InboxMessage)
        .createQueryBuilder('message')
        .select('message.serviceSlug', 'slug')
        .addSelect('COUNT(*)::int', 'count')
        .where('message.kind = :kind', { kind: InboxKind.SERVICE_REQUEST })
        .andWhere('message.createdAt >= :since', { since: startOfKigaliMonth(now) })
        .groupBy('message.serviceSlug')
        .getRawMany<{ slug: string; count: number }>(),
    ]);
    const requests = new Map(counts.map((row) => [row.slug, row.count]));
    return rows.map((row) => ({
      ...toServiceView(row),
      visible: row.visible,
      requestsThisMonth: requests.get(row.slug) ?? 0,
    }));
  }

  async updateService(
    slug: string,
    input: z.output<typeof updateServiceSchema>,
    actorId: string,
  ): Promise<AdminService> {
    await this.dataSource.transaction(async (manager) => {
      const service = await this.lockService(manager, slug);
      await manager.getRepository(SiteService).update(service.id, input);
      await this.audit.record(
        {
          actorId,
          action: 'service.update',
          entity: 'service',
          entityId: service.id,
          metadata: { slug },
        },
        manager,
      );
    });
    return this.adminService(slug);
  }

  async setServiceVisibility(
    slug: string,
    visible: boolean,
    actorId: string,
  ): Promise<AdminService> {
    await this.dataSource.transaction(async (manager) => {
      const service = await this.lockService(manager, slug);
      if (service.visible === visible) return;
      await manager.getRepository(SiteService).update(service.id, { visible });
      await this.audit.record(
        {
          actorId,
          action: visible ? 'service.show' : 'service.hide',
          entity: 'service',
          entityId: service.id,
          metadata: { slug },
        },
        manager,
      );
    });
    return this.adminService(slug);
  }

  async moveService(
    slug: string,
    direction: MoveDirection,
    actorId: string,
  ): Promise<AdminService[]> {
    await this.dataSource.transaction(async (manager) => {
      const service = await this.lockService(manager, slug);
      await swapPosition(manager, SiteService, service, direction);
      await this.audit.record(
        {
          actorId,
          action: 'service.move',
          entity: 'service',
          entityId: service.id,
          metadata: { slug, direction },
        },
        manager,
      );
    });
    return this.adminServices();
  }

  async setServiceImage(slug: string, file: UploadedImage | undefined, actorId: string) {
    const image = checkContentImage(file, 'image');
    const existing = await this.dataSource.getRepository(SiteService).findOneBy({ slug });
    if (!existing) throw notFound('This service was not found.');
    const imageUrl = await storeContentImage(this.storage, 'services', image);
    await this.dataSource.transaction(async (manager) => {
      const service = await this.lockService(manager, slug);
      await manager.getRepository(SiteService).update(service.id, { imageUrl });
      await this.audit.record(
        {
          actorId,
          action: 'service.image',
          entity: 'service',
          entityId: service.id,
          metadata: { slug },
        },
        manager,
      );
    });
    return this.adminService(slug);
  }

  // Partners (admin)

  async adminPartners(): Promise<AdminPartner[]> {
    const rows = await this.dataSource.getRepository(Partner).find({ order: { sortOrder: 'ASC' } });
    return rows.map(toAdminPartner);
  }

  /** New partners go to the end of the strip. */
  async createPartner(
    input: z.output<typeof partnerInputSchema>,
    logo: UploadedImage | undefined,
    actorId: string,
  ): Promise<AdminPartner> {
    const image = checkContentImage(logo, 'logo');
    const logoUrl = await storeContentImage(this.storage, 'partners', image);
    const partner = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(Partner);
      // Serialises concurrent creates so two partners never share a position.
      await manager.query('LOCK TABLE "partners" IN SHARE ROW EXCLUSIVE MODE');
      const last = await repo.findOne({ where: {}, order: { sortOrder: 'DESC' } });
      const saved = await repo.save(
        repo.create({
          name: input.name,
          websiteUrl: input.websiteUrl || null,
          visible: input.visible,
          logoUrl,
          sortOrder: (last?.sortOrder ?? 0) + 1,
        }),
      );
      await this.audit.record(
        {
          actorId,
          action: 'partner.create',
          entity: 'partner',
          entityId: saved.id,
          metadata: { name: saved.name },
        },
        manager,
      );
      return saved;
    });
    return toAdminPartner(partner);
  }

  /** The logo is replaced only when a new one is sent. */
  async updatePartner(
    id: string,
    input: z.output<typeof partnerInputSchema>,
    logo: UploadedImage | undefined,
    actorId: string,
  ): Promise<AdminPartner> {
    const image = logo && logo.size > 0 ? checkContentImage(logo, 'logo') : null;
    if (!(await this.dataSource.getRepository(Partner).existsBy({ id }))) {
      throw notFound('This partner was not found.');
    }
    const logoUrl = image ? await storeContentImage(this.storage, 'partners', image) : undefined;
    await this.dataSource.transaction(async (manager) => {
      const partner = await this.lockPartner(manager, id);
      await manager.getRepository(Partner).update(partner.id, {
        name: input.name,
        websiteUrl: input.websiteUrl || null,
        visible: input.visible,
        ...(logoUrl ? { logoUrl } : {}),
      });
      await this.audit.record(
        {
          actorId,
          action: 'partner.update',
          entity: 'partner',
          entityId: id,
          metadata: { name: input.name, logo: Boolean(logoUrl) },
        },
        manager,
      );
    });
    return toAdminPartner(await this.dataSource.getRepository(Partner).findOneByOrFail({ id }));
  }

  async setPartnerVisibility(id: string, visible: boolean, actorId: string): Promise<AdminPartner> {
    await this.dataSource.transaction(async (manager) => {
      const partner = await this.lockPartner(manager, id);
      if (partner.visible === visible) return;
      await manager.getRepository(Partner).update(id, { visible });
      await this.audit.record(
        {
          actorId,
          action: visible ? 'partner.show' : 'partner.hide',
          entity: 'partner',
          entityId: id,
          metadata: { name: partner.name },
        },
        manager,
      );
    });
    return toAdminPartner(await this.dataSource.getRepository(Partner).findOneByOrFail({ id }));
  }

  async movePartner(
    id: string,
    direction: MoveDirection,
    actorId: string,
  ): Promise<AdminPartner[]> {
    await this.dataSource.transaction(async (manager) => {
      const partner = await this.lockPartner(manager, id);
      await swapPosition(manager, Partner, partner, direction);
      await this.audit.record(
        {
          actorId,
          action: 'partner.move',
          entity: 'partner',
          entityId: id,
          metadata: { name: partner.name, direction },
        },
        manager,
      );
    });
    return this.adminPartners();
  }

  /** Removes the partner from the site. Its uploaded logo stays in storage. */
  async deletePartner(id: string, actorId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const partner = await this.lockPartner(manager, id);
      await manager.getRepository(Partner).delete(id);
      await this.audit.record(
        {
          actorId,
          action: 'partner.delete',
          entity: 'partner',
          entityId: id,
          metadata: { name: partner.name },
        },
        manager,
      );
    });
  }

  // Helpers

  private async adminService(slug: string): Promise<AdminService> {
    const service = (await this.adminServices()).find((row) => row.slug === slug);
    if (!service) throw notFound('This service was not found.');
    return service;
  }

  private async lockService(manager: EntityManager, slug: string): Promise<SiteService> {
    const service = await manager
      .getRepository(SiteService)
      .findOne({ where: { slug }, lock: { mode: 'pessimistic_write' } });
    if (!service) throw notFound('This service was not found.');
    return service;
  }

  private async lockPartner(manager: EntityManager, id: string): Promise<Partner> {
    const partner = await manager
      .getRepository(Partner)
      .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!partner) throw notFound('This partner was not found.');
    return partner;
  }
}

/** Anything ordered by Move up / Move down. */
interface Ordered {
  id: string;
  sortOrder: number;
}

/** Swaps a row's position with its neighbour; at either end nothing changes. */
export async function swapPosition<T extends Ordered>(
  manager: EntityManager,
  target: EntityTarget<T>,
  row: T,
  direction: MoveDirection,
  /** Only rows matching this are neighbours, e.g. `{ type }` for one list of a shared table. */
  scope: Record<string, unknown> = {},
): Promise<void> {
  const repo = manager.getRepository<Ordered>(target as EntityTarget<Ordered>);
  const up = direction === 'UP';
  const neighbour = await repo.findOne({
    where: { ...scope, sortOrder: up ? LessThan(row.sortOrder) : MoreThan(row.sortOrder) },
    order: { sortOrder: up ? 'DESC' : 'ASC' },
    lock: { mode: 'pessimistic_write' },
  });
  if (!neighbour) return;
  await repo.update(row.id, { sortOrder: neighbour.sortOrder });
  await repo.update(neighbour.id, { sortOrder: row.sortOrder });
}

/** Stores a checked image under a new name and returns its public web path. */
export async function storeContentImage(
  storage: StorageService,
  folder: ContentFolder,
  image: { buffer: Buffer; contentType: string; extension: string },
): Promise<string> {
  const name = `${randomUUID()}.${image.extension}`;
  await storage.put(`content/${folder}/${name}`, image.buffer, image.contentType);
  return `/api/content/files/${folder}/${name}`;
}

export function notFound(message: string): ApiException {
  return new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, message);
}

function toServiceView(row: SiteService): ServiceView {
  return {
    slug: row.slug,
    name: row.name,
    icon: row.icon,
    summary: row.summary,
    description: row.description,
    benefits: row.benefits,
    imageUrl: row.imageUrl,
    sortOrder: row.sortOrder,
  };
}

function toPartnerView(row: Partner): PartnerView {
  return { id: row.id, name: row.name, logoUrl: row.logoUrl, websiteUrl: row.websiteUrl };
}

function toAdminPartner(row: Partner): AdminPartner {
  return { ...toPartnerView(row), visible: row.visible, sortOrder: row.sortOrder };
}
