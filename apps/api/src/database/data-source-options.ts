import { join } from 'node:path';
import { type DataSourceOptions } from 'typeorm';
import { type Env } from '../config/env';

/**
 * One definition of the database connection, used by both the Nest app and
 * the TypeORM CLI (migrations). The schema is only ever changed by
 * migrations: `synchronize` stays off in every environment.
 */
export function buildDataSourceOptions(
  env: Pick<Env, 'DATABASE_URL' | 'DATABASE_LOGGING'>,
): DataSourceOptions {
  return {
    type: 'postgres',
    url: env.DATABASE_URL,
    // gen_random_uuid() is built into PostgreSQL 13+, so no extension is needed.
    uuidExtension: 'pgcrypto',
    entities: [join(__dirname, '..', '**', '*.entity.{ts,js}')],
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
    migrationsTableName: 'migrations',
    synchronize: false,
    logging: env.DATABASE_LOGGING,
  };
}
