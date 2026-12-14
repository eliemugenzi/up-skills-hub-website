import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { DataSource } from 'typeorm';
import { validateEnv } from '../config/env';
import { buildDataSourceOptions } from './data-source-options';

// Entry point for the TypeORM CLI (see the db:* scripts). It runs outside
// Nest, so it loads apps/api/.env itself.
const envFile = resolve(__dirname, '..', '..', '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default new DataSource(buildDataSourceOptions(validateEnv(process.env)));
