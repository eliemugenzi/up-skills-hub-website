import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { type Env, validateEnv } from '../config/env';
import { CertificateRendererService } from '../modules/certificates/certificate-renderer.service';
import { reprintCertificates } from '../modules/certificates/certificate-reprint';
import { StorageService } from '../modules/storage/storage.service';
import dataSource from './data-source';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv })],
})
class ReprintModule {}

/**
 * Prints every certificate's current PDF again with today's template, once,
 * after a template change (production included):
 *
 *   pnpm --filter api certificates:reprint
 *
 * Earlier files stay in storage; each reprint is in the audit log. Holders
 * are not emailed: nothing on their certificate changed but the layout.
 */
async function main(): Promise<void> {
  const context = await NestFactory.createApplicationContext(ReprintModule, {
    logger: ['error', 'warn'],
  });
  const config = context.get<ConfigService<Env, true>>(ConfigService);
  await dataSource.initialize();
  const renderer = new CertificateRendererService(dataSource, config);
  try {
    const result = await reprintCertificates(dataSource, renderer, new StorageService(config));
    console.warn(
      `Certificates: reprinted ${result.reprinted}` +
        (result.failed.length ? `, ${result.failed.length} failed.` : '.'),
    );
    if (result.failed.length) process.exitCode = 1;
  } finally {
    await renderer.onModuleDestroy();
    await dataSource.destroy();
    await context.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
