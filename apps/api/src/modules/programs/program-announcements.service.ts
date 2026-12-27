import { HttpStatus, Injectable } from '@nestjs/common';
import {
  type AnnouncementInput,
  announcementInputSchema,
  ErrorCode,
  type ProgramAnnouncement as ProgramAnnouncementView,
} from '@up-skills-hub/shared';
import { DataSource } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { AuditService } from '../audit/audit.service';
import { ProgramAnnouncement } from './program-announcement.entity';
import { Program } from './program.entity';

const ADMIN_LIST_SIZE = 50;

const view = (row: ProgramAnnouncement): ProgramAnnouncementView => ({
  id: row.id,
  title: row.title,
  body: row.body,
  publishedAt: row.createdAt.toISOString(),
});

/**
 * T7 announcements (FR-TRN-01): notices staff post for a program; its active
 * trainees see them on My program. No email (PR 5a decision). Audited.
 */
@Injectable()
export class ProgramAnnouncementsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  async list(programId: string): Promise<ProgramAnnouncementView[]> {
    await this.program(programId);
    const rows = await this.dataSource.getRepository(ProgramAnnouncement).find({
      where: { programId },
      order: { createdAt: 'DESC' },
      take: ADMIN_LIST_SIZE,
    });
    return rows.map(view);
  }

  async create(
    programId: string,
    raw: AnnouncementInput,
    adminId: string,
  ): Promise<ProgramAnnouncementView> {
    const input = announcementInputSchema.parse(raw);
    return this.dataSource.transaction(async (manager) => {
      const program = await this.program(programId);
      const repo = manager.getRepository(ProgramAnnouncement);
      const row = await repo.save(
        repo.create({ programId, title: input.title, body: input.body, createdBy: adminId }),
      );
      await this.audit.record(
        {
          actorId: adminId,
          action: 'program.announcement_create',
          entity: 'program',
          entityId: programId,
          metadata: { program: program.name, title: input.title },
        },
        manager,
      );
      return view(row);
    });
  }

  async remove(programId: string, announcementId: string, adminId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(ProgramAnnouncement);
      const row = await repo.findOneBy({ id: announcementId, programId });
      if (!row) {
        throw new ApiException(
          HttpStatus.NOT_FOUND,
          ErrorCode.NOT_FOUND,
          'Announcement not found.',
        );
      }
      await repo.delete(row.id);
      await this.audit.record(
        {
          actorId: adminId,
          action: 'program.announcement_delete',
          entity: 'program',
          entityId: programId,
          metadata: { title: row.title },
        },
        manager,
      );
    });
  }

  private async program(id: string): Promise<Program> {
    const program = await this.dataSource.getRepository(Program).findOneBy({ id });
    if (!program) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Program not found.');
    }
    return program;
  }
}
