import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SiteSection, formatPhone } from '@up-skills-hub/shared';
import { type Browser, chromium } from 'playwright-core';
import QRCode from 'qrcode';
import { DataSource } from 'typeorm';
import { type Env } from '../../config/env';
import { SiteSectionRow } from '../content/site-section.entity';
import {
  type CertificateTemplateAssets,
  type CertificateTemplateInput,
  renderCertificateHtml,
} from './certificate-template';

export type CertificateFields = Omit<CertificateTemplateInput, 'qrSvg' | 'footer'>;

/** NFR-CRT-04: a PDF must be ready within 10 seconds. */
const RENDER_TIMEOUT_MS = 10_000;

const FONTS: { family: string; weight: number; file: string }[] = [
  {
    family: 'Libre Baskerville',
    weight: 400,
    file: '@fontsource/libre-baskerville/files/libre-baskerville-latin-400-normal.woff2',
  },
  {
    family: 'Libre Baskerville',
    weight: 700,
    file: '@fontsource/libre-baskerville/files/libre-baskerville-latin-700-normal.woff2',
  },
  ...[400, 500, 600, 700, 800].map((weight) => ({
    family: 'Figtree',
    weight,
    file: `@fontsource/figtree/files/figtree-latin-${weight}-normal.woff2`,
  })),
];

/**
 * CT1 (FR-CRT-20, FR-CRT-21, NFR-CRT-07): builds the certificate page and
 * prints it to an A4 landscape PDF with headless Chromium, fonts embedded and
 * text selectable. One browser is started on first use and shared.
 */
@Injectable()
export class CertificateRendererService implements OnModuleDestroy {
  private readonly logger = new Logger(CertificateRendererService.name);
  private assets?: Promise<CertificateTemplateAssets>;
  private browser?: Promise<Browser>;

  constructor(
    private readonly dataSource: DataSource,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** The verification address the QR code opens (FR-CRT-20). */
  verifyUrl(number: string): string {
    const origin = this.config.get('WEB_ORIGIN', { infer: true }).replace(/\/$/, '');
    return `${origin}/verify/${encodeURIComponent(number)}`;
  }

  /** The QR code printed on the certificate, as SVG: it opens /verify/{number}. */
  qrSvg(number: string): Promise<string> {
    return QRCode.toString(this.verifyUrl(number), {
      type: 'svg',
      margin: 0,
      errorCorrectionLevel: 'M',
      color: { dark: '#111827', light: '#FFFFFF' },
    });
  }

  /** The full certificate page: the live preview shows exactly what is printed. */
  async html(fields: CertificateFields): Promise<string> {
    const [assets, footer, qrSvg] = await Promise.all([
      this.loadAssets(),
      this.footer(),
      this.qrSvg(fields.number || 'USH'),
    ]);
    return renderCertificateHtml({ ...fields, qrSvg, footer }, assets);
  }

  async pdf(fields: CertificateFields): Promise<Buffer> {
    const html = await this.html(fields);
    const browser = await this.launch();
    const context = await browser.newContext({ viewport: { width: 1123, height: 794 } });
    try {
      const page = await context.newPage();
      // Nothing is loaded from the network: everything is in the document.
      await page.route('**/*', (route) => route.abort());
      await page.setContent(html, { waitUntil: 'load', timeout: RENDER_TIMEOUT_MS });
      await page.waitForSelector('body[data-ready="true"]', { timeout: RENDER_TIMEOUT_MS });
      // The fonts are embedded, so they are ready once the page has loaded.
      await page.evaluate('document.fonts.ready');
      return await page.pdf({
        width: '297mm',
        height: '210mm',
        printBackground: true,
        preferCSSPageSize: true,
      });
    } finally {
      await context.close();
    }
  }

  async onModuleDestroy(): Promise<void> {
    const browser = await this.browser?.catch(() => undefined);
    await browser?.close().catch(() => undefined);
  }

  private launch(): Promise<Browser> {
    if (!this.browser) {
      const executablePath = this.config.get('CHROMIUM_PATH', { infer: true }) || undefined;
      this.browser = chromium
        .launch({ executablePath, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
        .then((browser) => {
          browser.on('disconnected', () => (this.browser = undefined));
          return browser;
        })
        .catch((error: unknown) => {
          this.browser = undefined;
          this.logger.error(`Could not start Chromium for certificates: ${String(error)}`);
          throw error;
        });
    }
    return this.browser;
  }

  private loadAssets(): Promise<CertificateTemplateAssets> {
    this.assets ??= (async () => {
      const faces = await Promise.all(
        FONTS.map(async ({ family, weight, file }) => {
          const data = (await readFile(require.resolve(file))).toString('base64');
          return `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;src:url(data:font/woff2;base64,${data}) format('woff2');}`;
        }),
      );
      const asset = async (file: string, type: string) =>
        `data:${type};base64,${(await readFile(join(__dirname, 'assets', file))).toString('base64')}`;
      return {
        fontFaces: faces.join(''),
        emblem: await asset('emblem.jpeg', 'image/jpeg'),
        ceoSignature: await asset('clarisse-signature.png', 'image/png'),
        directorSignature: await asset('christophe-signature.png', 'image/png'),
      };
    })().catch((error: unknown) => {
      this.assets = undefined;
      throw error;
    });
    return this.assets;
  }

  /** CQ2: the footer prints the website's contact details (AD9), so they never disagree. */
  private async footer(): Promise<CertificateTemplateInput['footer']> {
    const row = await this.dataSource
      .getRepository(SiteSectionRow)
      .findOneBy({ key: SiteSection.CONTACT });
    const contact = (row?.value ?? {}) as { address?: string; email?: string; phone?: string };
    const website = new URL(this.config.get('WEB_ORIGIN', { infer: true })).host;
    return {
      address: contact.address ?? 'Remera, Kigali, Rwanda',
      website,
      email: contact.email ?? '',
      phone: contact.phone ? formatPhone(contact.phone) : '',
    };
  }
}
