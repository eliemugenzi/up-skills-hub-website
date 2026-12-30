import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type ConfigService } from '@nestjs/config';
import { type DataSource } from 'typeorm';
import { type Env } from '../../config/env';
import { CertificateRendererService } from './certificate-renderer.service';
import { escapeHtml, renderCertificateHtml } from './certificate-template';

const fields = {
  number: 'USH-2026-TRA-WD-0004',
  recipientName: 'Aline Uwase',
  programLabel: 'Training Program / Web Design',
  startDate: '2026-09-17',
  endDate: '2026-09-20',
  issueDate: '2026-09-27',
};

describe('CT1 certificate template (FR-CRT-18..24)', () => {
  const assets = {
    fontFaces: '',
    emblem: 'data:image/jpeg;base64,AA==',
    ceoSignature: 'data:image/png;base64,Q0VP',
    directorSignature: 'data:image/png;base64,RElS',
  };
  const page = (overrides: Partial<typeof fields> = {}) =>
    renderCertificateHtml(
      {
        ...fields,
        ...overrides,
        qrSvg: '<svg></svg>',
        footer: {
          address: 'Remera, Kigali',
          website: 'upskillshub.rw',
          email: 'a@b.rw',
          phone: '+250 781',
        },
      },
      assets,
    );

  it('prints the number, name, label and dates as "17 Sept 2026"', () => {
    const html = page();
    expect(html).toContain('Certificate ID: USH-2026-TRA-WD-0004');
    expect(html).toContain('Issue Date: 27 Sept 2026');
    expect(html).toContain('<b>Start Date:</b><span>17 Sept 2026</span>');
    expect(html).toContain('<b>End Date:</b><span>20 Sept 2026</span>');
    expect(html).toContain('completing the Training Program / Web Design at Up Skills Hub');
    expect(html).toContain('Up Skills Hub, Remera, Kigali');
    expect(html).toContain('upskillshub.rw · a@b.rw · +250 781');
  });

  it('stamps REVOKED across a revoked certificate only (FR-CRT-30, T10)', () => {
    expect(page()).not.toContain('class="revoked"');
    const html = renderCertificateHtml(
      {
        ...fields,
        qrSvg: '<svg></svg>',
        footer: { address: 'Remera, Kigali', website: '', email: '', phone: '' },
        revoked: true,
      },
      assets,
    );
    expect(html).toContain('<div class="revoked" role="img" aria-label="Revoked">');
    expect(html).toContain('>REVOKED</span>');
  });

  it('puts each real signature above its signer (CQ7)', () => {
    const html = page();
    const ceo = html.indexOf('src="data:image/png;base64,Q0VP"');
    const director = html.indexOf('src="data:image/png;base64,RElS"');
    expect(ceo).toBeGreaterThan(-1);
    expect(director).toBeGreaterThan(-1);
    expect(ceo).toBeLessThan(html.indexOf('Clarisse Uwizeyimana'));
    expect(html.indexOf('Clarisse Uwizeyimana')).toBeLessThan(director);
    expect(director).toBeLessThan(html.indexOf('Christophe Nshimiyimana'));
  });

  it('escapes what staff type', () => {
    const html = page({ recipientName: '<script>alert(1)</script>' });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain(escapeHtml('<script>alert(1)</script>'));
  });
});

describe('CertificateRendererService', () => {
  const contact = {
    address: 'KG 11 Ave, Remera, Kigali',
    email: 'info@example.rw',
    phone: '+250 781 796 283',
  };
  const dataSource = {
    getRepository: () => ({ findOneBy: () => Promise.resolve({ value: contact }) }),
  } as unknown as DataSource;
  const config = {
    get: (key: string) => (key === 'WEB_ORIGIN' ? 'https://upskillshub.rw' : undefined),
  } as unknown as ConfigService<Env, true>;
  const renderer = new CertificateRendererService(dataSource, config);
  afterAll(() => renderer.onModuleDestroy());

  it('links the QR code to the verification page (FR-CRT-20)', () => {
    expect(renderer.verifyUrl('USH-2026-TRA-WD-0004')).toBe(
      'https://upskillshub.rw/verify/USH-2026-TRA-WD-0004',
    );
  });

  it('prints a revoked certificate with its stamp', async () => {
    const pdf = await renderer.pdf({ ...fields, revoked: true });
    expect(pdf.toString('latin1').startsWith('%PDF-')).toBe(true);
    if (process.env.CERT_PREVIEW_DIR) {
      writeFileSync(join(process.env.CERT_PREVIEW_DIR, 'certificate-revoked.pdf'), pdf);
    }
  }, 30_000);

  it('prints an A4 landscape PDF with the fonts embedded (FR-CRT-21)', async () => {
    const pdf = await renderer.pdf({
      ...fields,
      recipientName: 'Uwimana Mukamurenzi Jeanne d’Arc Valentine Ingabire',
    });
    if (process.env.CERT_PREVIEW_DIR) {
      writeFileSync(join(process.env.CERT_PREVIEW_DIR, 'certificate.pdf'), pdf);
    }
    const text = pdf.toString('latin1');
    expect(text.startsWith('%PDF-')).toBe(true);
    // 297 × 210 mm in points.
    expect(text).toMatch(/\/MediaBox \[0 0 841\.\d+ 59[45]\.\d+\]/);
    expect(text).toMatch(/LibreBaskerville/);
    expect(text).toMatch(/Figtree/);
    if (process.env.CERT_PREVIEW_DIR) {
      writeFileSync(join(process.env.CERT_PREVIEW_DIR, 'certificate.pdf'), pdf);
    }
  }, 30_000);
});
