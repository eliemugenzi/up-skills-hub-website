import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { API_PREFIX, buildOpenApiDocument } from './app.setup';

/**
 * Writes apps/api/openapi.json without starting the server or connecting to
 * the database (preview mode builds the module graph only). The web app
 * generates its typed client from this file: `pnpm --filter web api:generate`.
 */
async function exportSpec(): Promise<void> {
  const app = await NestFactory.create(AppModule, { preview: true, logger: ['error'] });
  // Providers are not created in preview mode, so only the route prefix is applied.
  app.setGlobalPrefix(API_PREFIX);
  const target = resolve(__dirname, '..', 'openapi.json');
  writeFileSync(target, `${JSON.stringify(buildOpenApiDocument(app), null, 2)}\n`);
  await app.close();
  console.warn(`OpenAPI spec written to ${target}`);
}

void exportSpec();
