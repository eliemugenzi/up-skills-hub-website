import {
  completeEnrolmentSchema,
  createTraineeResponseSchema,
  createTraineeSchema,
  traineeBulkResponseSchema,
  traineeBulkSchema,
  traineeDetailResponseSchema,
  traineeImportResponseSchema,
  traineeListQuerySchema,
  traineeListResponseSchema,
  setInternshipStageSchema,
  updateTraineeSchema,
} from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class TraineeListQueryDto extends createZodDto(traineeListQuerySchema) {}
export class TraineeListResponseDto extends createZodDto(traineeListResponseSchema) {}
export class TraineeDetailResponseDto extends createZodDto(traineeDetailResponseSchema) {}
export class CreateTraineeDto extends createZodDto(createTraineeSchema) {}
export class CreateTraineeResponseDto extends createZodDto(createTraineeResponseSchema) {}
export class UpdateTraineeDto extends createZodDto(updateTraineeSchema) {}
export class TraineeBulkDto extends createZodDto(traineeBulkSchema) {}
export class TraineeBulkResponseDto extends createZodDto(traineeBulkResponseSchema) {}
export class CompleteEnrolmentDto extends createZodDto(completeEnrolmentSchema) {}
export class TraineeImportResponseDto extends createZodDto(traineeImportResponseSchema) {}

/** The other multipart field of POST /admin/trainees/import: "true" only checks the file. */
export class TraineeImportFormDto extends createZodDto(
  z.object({ dryRun: z.enum(['true', 'false']).default('true') }),
) {}
export class SetInternshipStageDto extends createZodDto(setInternshipStageSchema) {}
