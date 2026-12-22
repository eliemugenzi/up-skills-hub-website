import { Injectable } from '@nestjs/common';
import { type HealthResponse } from '@up-skills-hub/shared';
import { DataSource } from 'typeorm';

@Injectable()
export class HealthService {
  constructor(private readonly dataSource: DataSource) {}

  async check(): Promise<HealthResponse> {
    const databaseUp = await this.dataSource
      .query('SELECT 1')
      .then(() => true)
      .catch(() => false);

    return {
      status: databaseUp ? 'OK' : 'ERROR',
      database: databaseUp ? 'UP' : 'DOWN',
      uptimeSeconds: Math.floor(process.uptime()),
    };
  }
}
