import {
  addInboxNoteSchema,
  contactMessageSchema,
  inboxCountsSchema,
  inboxExportQuerySchema,
  inboxItemResponseSchema,
  inboxListQuerySchema,
  inboxListResponseSchema,
  serviceRequestSchema,
  setInboxStatusSchema,
} from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class ContactMessageDto extends createZodDto(contactMessageSchema) {}
export class ServiceRequestDto extends createZodDto(serviceRequestSchema) {}
export class InboxListQueryDto extends createZodDto(inboxListQuerySchema) {}
export class InboxExportQueryDto extends createZodDto(inboxExportQuerySchema) {}
export class InboxListResponseDto extends createZodDto(inboxListResponseSchema) {}
export class InboxCountsResponseDto extends createZodDto(z.object({ counts: inboxCountsSchema })) {}
export class InboxItemResponseDto extends createZodDto(inboxItemResponseSchema) {}
export class SetInboxStatusDto extends createZodDto(setInboxStatusSchema) {}
export class AddInboxNoteDto extends createZodDto(addInboxNoteSchema) {}
