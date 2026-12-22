import { employerRegistrationSchema } from '@up-skills-hub/shared';
import { createZodDto } from 'nestjs-zod';

export class EmployerRegistrationDto extends createZodDto(employerRegistrationSchema) {}
