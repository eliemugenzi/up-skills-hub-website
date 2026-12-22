import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { employerHomeResponseSchema, Role } from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { EmployersService } from './employers.service';

class EmployerHomeResponseDto extends createZodDto(employerHomeResponseSchema) {}

@ApiTags('employer')
@Roles(Role.EMPLOYER)
@Controller('employer')
export class EmployerHomeController {
  constructor(private readonly employers: EmployersService) {}

  /** AD5: the signed-in employer's company on their dashboard home. */
  @Get('home')
  @ZodResponse({ status: 200, type: EmployerHomeResponseDto })
  async getHome(@CurrentUser() user: AuthUser) {
    return this.employers.home(user.id);
  }
}
