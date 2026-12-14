import { type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { cleanupOpenApiDoc } from 'nestjs-zod';
import { type Env } from './config/env';

export const API_PREFIX = 'api';

/**
 * HTTP setup shared by main.ts and the e2e tests, so tests exercise the same
 * middleware, prefix and CORS rules as production.
 */
export function configureApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.setGlobalPrefix(API_PREFIX);
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: config.get('WEB_ORIGIN', { infer: true }),
    credentials: true,
  });
  app.enableShutdownHooks();
}

export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Up Skills Hub API')
      .setDescription('REST API for the Up Skills Hub website, Talent Marketplace and dashboards.')
      .setVersion('0.1.0')
      .build(),
  );
  return cleanupOpenApiDoc(document);
}
