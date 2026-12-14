import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { type Env } from '../config/env';
import { buildDataSourceOptions } from './data-source-options';

/**
 * Database connection. Feature modules register their entities with
 * `TypeOrmModule.forFeature([...])` and only their services inject
 * repositories; controllers never touch the database.
 */
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        ...buildDataSourceOptions({
          DATABASE_URL: config.get('DATABASE_URL', { infer: true }),
          DATABASE_LOGGING: config.get('DATABASE_LOGGING', { infer: true }),
        }),
        // Entities are picked up from forFeature() registrations instead of a glob.
        entities: [],
        autoLoadEntities: true,
      }),
    }),
  ],
})
export class DatabaseModule {}
