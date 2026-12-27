import { randomUUID } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import {
  detectAttachmentType,
  type EmployerTask,
  ErrorCode,
  PaymentStatus,
  postingFee,
  type PostingInfo,
  Role,
  TASK_ATTACHMENTS,
  type TaskForm,
  TaskDeadlineKind,
  TaskStatus,
  UserStatus,
} from '@up-skills-hub/shared';
import { DataSource, type EntityManager, In } from 'typeorm';
import { ApiException } from '../../common/exceptions/api.exception';
import { EmployerProfile } from '../employers/employer-profile.entity';
import { Payment } from '../payments/payment.entity';
import { toPaymentView } from '../payments/payments.service';
import { SettingsService } from '../settings/settings.service';
import { Skill } from '../skills/skill.entity';
import { sortSkills, toSkillView } from '../skills/skills.service';
import { StorageService } from '../storage/storage.service';
import { type StoredAttachment, Task } from './task.entity';
import { assertTransition } from './task-status';

export interface UploadedFile {
  originalname: string;
  buffer: Buffer;
  size: number;
}

/** Attachment keys in storage: `tasks/<uuid>.<ext>`. */
export const ATTACHMENT_KEY = /^[0-9a-f-]{36}\.(pdf|png|jpg|docx)$/;
const EXTENSION: Record<StoredAttachment['type'], string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};

export function invalid(field: string, message: string) {
  return new ApiException(HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_FAILED, message, [
    { path: [field], message },
  ]);
}

export const attachmentUrl = (taskId: string, key: string) =>
  `/api/tasks/${taskId}/attachments/${key}`;

/** A safe file name to show and download under: no paths or control characters. */
function cleanName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'file';
  // eslint-disable-next-line no-control-regex
  return base.replace(/[\u0000-\u001f\u007f"]/g, '').slice(0, 120) || 'file';
}

/** Today + n days in Kigali, as YYYY-MM-DD. */
export function kigaliDatePlus(days: number, from = new Date()): string {
  const kigali = new Date(from.getTime() + 2 * 3_600_000);
  kigali.setUTCDate(kigali.getUTCDate() + days);
  return kigali.toISOString().slice(0, 10);
}

export async function toEmployerTask(manager: EntityManager, task: Task): Promise<EmployerTask> {
  const payment = await manager
    .getRepository(Payment)
    .findOne({ where: { taskId: task.id }, order: { createdAt: 'DESC' } });
  return {
    id: task.id,
    reference: task.reference,
    title: task.title,
    description: task.description,
    skills: sortSkills(task.skills ?? []).map(toSkillView),
    budgetRwf: task.budgetRwf,
    feeRwf: task.feeRwf,
    deadlineDays: task.deadlineDays,
    deadlineOn: task.deadlineOn,
    attachments: task.attachments.map((file) => ({
      name: file.name,
      url: attachmentUrl(task.id, file.key),
      size: file.size,
    })),
    status: task.status,
    rejectReason: task.rejectReason,
    rejectMessage: task.rejectMessage,
    createdAt: task.createdAt.toISOString(),
    submittedAt: task.submittedAt?.toISOString() ?? null,
    approvedAt: task.approvedAt?.toISOString() ?? null,
    payment: payment ? toPaymentView(payment) : null,
  };
}

/**
 * M5 Post a job (FR-PST-01, FR-PST-02). Only approved employers post. A task
 * is saved as PENDING_PAYMENT with its fee at the current settings and can be
 * edited until the fee is paid; paying moves it on (PaymentsService).
 */
@Injectable()
export class TasksService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly settings: SettingsService,
    private readonly storage: StorageService,
  ) {}

  async postingInfo(userId: string): Promise<PostingInfo> {
    const employer = await this.employerOf(this.dataSource.manager, userId);
    return {
      fees: await this.settings.fees(),
      employer: {
        name: employer.name,
        logoUrl: employer.logoUrl ? `/api/employers/logos/${employer.logoUrl}` : null,
      },
    };
  }

  async get(userId: string, taskId: string): Promise<EmployerTask> {
    const task = await this.ownTask(this.dataSource.manager, userId, taskId);
    return toEmployerTask(this.dataSource.manager, task);
  }

  async create(userId: string, form: TaskForm, files: UploadedFile[]): Promise<EmployerTask> {
    const uploads = this.checkFiles(files, 0);
    const stored = await Promise.all(uploads.map((file) => this.store(file)));
    return this.dataSource.transaction(async (manager) => {
      const employer = await this.employerOf(manager, userId);
      const { skills, feeRwf } = await this.validate(manager, form);
      const [{ seq }] = (await manager.query(
        `SELECT nextval('task_reference_seq')::int AS seq`,
      )) as [{ seq: number }];
      const year = new Date().getUTCFullYear();
      const repo = manager.getRepository(Task);
      const task = await repo.save(
        repo.create({
          reference: `TSK-${year}-${String(seq).padStart(4, '0')}`,
          employerProfileId: employer.id,
          title: form.title,
          description: form.description,
          budgetRwf: form.budgetRwf,
          feeRwf,
          ...deadlineOf(form),
          status: TaskStatus.PENDING_PAYMENT,
          attachments: stored,
          skills,
        }),
      );
      return toEmployerTask(manager, task);
    });
  }

  /** Editing is open until the fee is paid ("Edit task details" on M6). */
  async update(
    userId: string,
    taskId: string,
    form: TaskForm,
    files: UploadedFile[],
  ): Promise<EmployerTask> {
    const uploads = this.checkFiles(files, form.keepAttachments.length);
    const stored = await Promise.all(uploads.map((file) => this.store(file)));
    return this.dataSource.transaction(async (manager) => {
      const task = await this.ownTask(manager, userId, taskId, true);
      if (task.status !== TaskStatus.PENDING_PAYMENT) {
        throw new ApiException(
          HttpStatus.CONFLICT,
          ErrorCode.CONFLICT,
          'This task has been paid for and can no longer be edited here.',
        );
      }
      const pending = await manager
        .getRepository(Payment)
        .countBy({ taskId: task.id, status: PaymentStatus.PENDING });
      if (pending) {
        throw new ApiException(
          HttpStatus.CONFLICT,
          ErrorCode.CONFLICT,
          'Finish or cancel the payment that is waiting before editing the task.',
        );
      }
      const { skills, feeRwf } = await this.validate(manager, form);
      const keep = form.keepAttachments
        .map((url) => url.split('/').pop() ?? '')
        .filter((key) => task.attachments.some((file) => file.key === key));
      Object.assign(task, {
        title: form.title,
        description: form.description,
        budgetRwf: form.budgetRwf,
        feeRwf,
        ...deadlineOf(form),
        attachments: [...task.attachments.filter((file) => keep.includes(file.key)), ...stored],
        skills,
      });
      await manager.getRepository(Task).save(task);
      return toEmployerTask(manager, task);
    });
  }

  /** Throws away a task that was never paid for. */
  async discard(userId: string, taskId: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const task = await this.ownTask(manager, userId, taskId, true);
      assertTransition(task.status, TaskStatus.CANCELLED);
      if (task.status !== TaskStatus.PENDING_PAYMENT) {
        throw new ApiException(
          HttpStatus.CONFLICT,
          ErrorCode.CONFLICT,
          'Only a task that has not been paid for can be discarded.',
        );
      }
      await manager.query(
        `UPDATE payments SET status = 'FAILED', failure = 'CANCELLED', updated_at = now()
         WHERE task_id = $1 AND status = 'PENDING'`,
        [task.id],
      );
      task.status = TaskStatus.CANCELLED;
      await manager.getRepository(Task).save(task);
    });
  }

  /**
   * An attachment (FR-JOB-03): for the task's employer, admins, and trainees
   * or interns while the task is open or once they have applied.
   */
  async attachment(user: { id: string; role: Role }, taskId: string, key: string) {
    if (!ATTACHMENT_KEY.test(key)) return null;
    const task = await this.dataSource.getRepository(Task).findOne({
      where: { id: taskId },
      relations: { employer: true },
    });
    if (!task) return null;
    const allowed =
      user.role === Role.ADMIN ||
      task.employer?.userId === user.id ||
      (user.role === Role.TRAINEE && (await this.traineeMaySee(task, user.id)));
    const file = task.attachments.find((item) => item.key === key);
    if (!allowed || !file) return null;
    const stored = await this.storage.get(`tasks/${key}`);
    return stored ? { ...stored, name: file.name } : null;
  }

  private async traineeMaySee(task: Task, userId: string): Promise<boolean> {
    const [row] = (await this.dataSource.query(
      `SELECT EXISTS (
         SELECT 1 FROM applications a JOIN trainee_profiles p ON p.id = a.trainee_profile_id
         WHERE a.task_id = $1 AND p.user_id = $2) AS applied`,
      [task.id, userId],
    )) as [{ applied: boolean }];
    return task.status === TaskStatus.OPEN || row.applied;
  }

  private async validate(manager: EntityManager, form: TaskForm) {
    const fees = await this.settings.fees(manager);
    if (form.budgetRwf < fees.minimumBudgetRwf) {
      throw invalid(
        'budgetRwf',
        `The minimum budget is ${fees.minimumBudgetRwf.toLocaleString('en-US')} RWF.`,
      );
    }
    const skills = await manager
      .getRepository(Skill)
      .findBy({ id: In(form.skillIds), visible: true });
    if (skills.length !== form.skillIds.length) {
      throw invalid('skillIds', 'One of the skills is no longer in the list.');
    }
    return { skills, feeRwf: postingFee(form.budgetRwf, fees) };
  }

  private checkFiles(files: UploadedFile[], kept: number) {
    if (files.length + kept > TASK_ATTACHMENTS.maxCount) {
      throw invalid('attachments', `Attach at most ${TASK_ATTACHMENTS.maxCount} files.`);
    }
    return files.map((file) => {
      const type = detectAttachmentType(new Uint8Array(file.buffer));
      if (!type) throw invalid('attachments', 'Attach PDF, PNG, JPG or DOCX files.');
      if (file.size > TASK_ATTACHMENTS.maxBytes) {
        throw invalid('attachments', 'Each file can be at most 10 MB.');
      }
      return { ...file, type };
    });
  }

  private async store(file: UploadedFile & { type: StoredAttachment['type'] }) {
    const key = `${randomUUID()}.${EXTENSION[file.type]}`;
    await this.storage.put(`tasks/${key}`, file.buffer, file.type);
    return { key, name: cleanName(file.originalname), size: file.size, type: file.type };
  }

  /** The signed-in employer, approved (FR-PST-01: only approved employers post). */
  private async employerOf(manager: EntityManager, userId: string) {
    const employer = await manager.getRepository(EmployerProfile).findOne({
      where: { userId },
      relations: { user: true },
    });
    if (!employer || employer.user?.role !== Role.EMPLOYER) {
      throw new ApiException(HttpStatus.FORBIDDEN, ErrorCode.FORBIDDEN, 'Employers only.');
    }
    if (employer.user.status !== UserStatus.ACTIVE) {
      throw new ApiException(
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN,
        'Only approved employers can post tasks.',
      );
    }
    return employer;
  }

  private async ownTask(manager: EntityManager, userId: string, taskId: string, lock = false) {
    const query = manager
      .getRepository(Task)
      .createQueryBuilder('task')
      .innerJoin('task.employer', 'employer')
      .where('task.id = :taskId AND employer.userId = :userId', { taskId, userId });
    if (lock) query.setLock('pessimistic_write', undefined, ['task']);
    const found = await query.getOne();
    if (!found) {
      throw new ApiException(HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND, 'Task not found.');
    }
    // Load the skills separately: a lock cannot cover the join table.
    found.skills = await manager
      .createQueryBuilder(Skill, 'skill')
      .innerJoin('task_skills', 'ts', 'ts.skill_id = skill.id')
      .where('ts.task_id = :id', { id: found.id })
      .getMany();
    return found;
  }
}

function deadlineOf(form: TaskForm) {
  return form.deadlineKind === TaskDeadlineKind.DAYS
    ? { deadlineDays: form.deadlineDays ?? null, deadlineOn: null }
    : { deadlineDays: null, deadlineOn: form.deadlineDate ?? null };
}
