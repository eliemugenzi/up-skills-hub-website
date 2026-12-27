import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module';
import { API_PREFIX, buildOpenApiDocument, configureApp } from './app.setup';
import { type Env } from './config/env';
import { prepareDatabase } from './database/prepare-database';
import { MailerService } from './modules/mailer/mailer.service';

async function bootstrap(): Promise<void> {
  // rawBody: payment webhooks are verified against the exact bytes received.
  const app = await NestFactory.create(AppModule, { rawBody: true });
  configureApp(app);

  const config = app.get<ConfigService<Env, true>>(ConfigService);
  if (config.get('PREPARE_DATABASE_ON_START', { infer: true })) {
    // Before listening: the health check only passes once the schema is current.
    const mailer = app.get(MailerService);
    await prepareDatabase(app.get(DataSource), {
      bootstrapAdminEmail: config.get('BOOTSTRAP_ADMIN_EMAIL', { infer: true }),
      adminLoginUrl: new URL('/admin/login', config.get('WEB_ORIGIN', { infer: true })).toString(),
      send: (to, message) => mailer.send(to, message),
      log: (message) => Logger.log(message, 'PrepareDatabase'),
    });
  }

  if (config.get('NODE_ENV', { infer: true }) !== 'production') {
    // Interactive docs at /docs, raw spec at /docs-json.
    SwaggerModule.setup('docs', app, buildOpenApiDocument(app));
  }

  const port = config.get('PORT', { infer: true });
  await app.listen(port);
  Logger.log(`API listening on http://localhost:${port}/${API_PREFIX}`, 'Bootstrap');
}

void bootstrap();
