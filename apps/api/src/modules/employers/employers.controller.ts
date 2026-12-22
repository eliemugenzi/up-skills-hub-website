import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { AuthThrottle } from '../../common/decorators/auth-throttle.decorator';
import { Public } from '../../common/decorators/auth.decorators';
import { OkResponseDto } from '../auth/auth.dto';
import { EmployerRegistrationDto } from './employers.dto';
import { EmployersService } from './employers.service';

@ApiTags('employers')
@Controller('employers')
export class EmployersController {
  constructor(private readonly employers: EmployersService) {}

  /** FR-AUTH-05: public "Register as an Employer" request. The account stays pending until approved. */
  @Public()
  @AuthThrottle()
  @Post('register')
  @ZodResponse({ status: 201, type: OkResponseDto })
  async register(@Body() body: EmployerRegistrationDto) {
    await this.employers.register(body);
    return { ok: true as const };
  }
}
