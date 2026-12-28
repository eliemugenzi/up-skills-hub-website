import {
  changeTrainerResponseSchema,
  changeTrainerSchema,
  inviteTrainerSchema,
  trainerDeactivatedResponseSchema,
  trainerListResponseSchema,
  trainerMeSchema,
  trainerPeopleResponseSchema,
  trainerSavedResponseSchema,
  trainerSchema,
  trainerSubjectsResponseSchema,
  updateAdminAccountSchema,
  updateTrainerSchema,
} from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export class TrainerListResponseDto extends createZodDto(trainerListResponseSchema) {}
export class TrainerSubjectsResponseDto extends createZodDto(trainerSubjectsResponseSchema) {}
export class InviteTrainerDto extends createZodDto(inviteTrainerSchema) {}
export class UpdateTrainerDto extends createZodDto(updateTrainerSchema) {}
export class TrainerSavedResponseDto extends createZodDto(trainerSavedResponseSchema) {}
export class TrainerDeactivatedResponseDto extends createZodDto(trainerDeactivatedResponseSchema) {}
export class TrainerResponseDto extends createZodDto(z.object({ trainer: trainerSchema })) {}
export class ChangeTrainerDto extends createZodDto(changeTrainerSchema) {}
export class ChangeTrainerResponseDto extends createZodDto(changeTrainerResponseSchema) {}
export class TrainerPeopleResponseDto extends createZodDto(trainerPeopleResponseSchema) {}
export class TrainerMeDto extends createZodDto(trainerMeSchema) {}
export class UpdateTrainerAccountDto extends createZodDto(updateAdminAccountSchema) {}
