import { Controller, Get, Res } from '@nestjs/common';
import { ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { type HealthResponse } from '@up-skills-hub/shared';
import { Response } from 'express';
import { ZodResponse } from 'nestjs-zod';
import { Public } from '../../common/decorators/auth.decorators';
import { HealthResponseDto } from './health.dto';
import { HealthService } from './health.service';

@ApiTags('health')
@Public()
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /** Liveness and database check for load balancers and uptime monitors. Returns 503 when unhealthy. */
  @Get()
  @ZodResponse({ status: 200, type: HealthResponseDto })
  @ApiServiceUnavailableResponse({
    type: HealthResponseDto,
    description: 'The database is unreachable.',
  })
  async check(@Res({ passthrough: true }) res: Response): Promise<HealthResponse> {
    const result = await this.health.check();
    if (result.status !== 'OK') res.status(503);
    return result;
  }
}
