import { type CourseMode, formatRwf, type PaymentFrequency } from '@up-skills-hub/shared';

/**
 * The branded email frame and its building blocks (DESIGN.md, adapted to
 * what email clients render): a cream page, a white card with the logo
 * badge and the written name above it, and the dark green footer band.
 *
 * Email clients ignore stylesheets and most modern CSS, so everything is a
 * table with inline styles. Colours and sizes come only from EMAIL_TOKENS,
 * which copy DESIGN.md; never write a hex value or font size elsewhere.
 */
export const EMAIL_TOKENS = {
  color: {
    primary: '#0048A8',
    onPrimary: '#FFFFFF',
    primaryContainer: '#E3ECF8',
    onPrimaryContainer: '#00336F',
    secondaryContainer: '#E4EFE8',
    onSecondaryContainer: '#1B4D33',
    accent: '#1A7585',
    accentOnDark: '#7FD4DF',
    surface: '#FFFFFF',
    surfaceAlt: '#F7F5EC',
    surfaceInverse: '#143D29',
    onSurface: '#14202B',
    onSurfaceVariant: '#4A5866',
    onSurfaceInverse: '#F7F5EC',
    outline: '#DDE2E6',
    success: '#17703D',
    successContainer: '#E2F4E8',
    warning: '#9A5B00',
    warningContainer: '#FFF1D6',
  },
  // Figtree where the client loads web fonts (Apple Mail, iOS); the same
  // sizes in Helvetica or Arial elsewhere (Gmail, Outlook).
  font: "Figtree, 'Helvetica Neue', Helvetica, Arial, sans-serif",
  mono: "'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', monospace",
  radius: { control: '10px', card: '16px', pill: '999px' },
} as const;

const { color: c, font, mono, radius } = EMAIL_TOKENS;

/** One chosen program, e.g. "Web Design · Onsite · 70,000 RWF per month". */
export interface ChoiceLine {
  name: string;
  mode: CourseMode | null;
  fee: number | null;
  paymentFrequency: PaymentFrequency | null;
}

export type StatusTone = 'info' | 'success' | 'warning';

/** The building blocks an email body is made of, rendered as HTML and as plain text. */
export type EmailBlock =
  | { type: 'heading'; overline?: string; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'button'; label: string; url: string }
  | { type: 'code'; label: string; code: string }
  | {
      type: 'details';
      rows: { label: string; value: string; mono?: boolean }[];
    }
  | { type: 'programs'; items: ChoiceLine[] }
  | { type: 'status'; tone: StatusTone; label: string; text: string }
  | { type: 'note'; text: string };

/** What a template returns. MailerService renders the HTML when it sends. */
export interface EmailMessage {
  subject: string;
  /** The line inboxes show after the subject. */
  preheader: string;
  blocks: EmailBlock[];
  /** Plain-text version, sent alongside the HTML (and read by tests). */
  text: string;
}

/** Where the site lives, for the logo and the footer link. */
export interface EmailBrand {
  webOrigin: string;
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export function describeChoice(choice: ChoiceLine): string {
  const parts = [choice.name];
  if (choice.mode) parts.push(modeLabel(choice.mode));
  const fee = feeLabel(choice);
  if (fee) parts.push(fee);
  return parts.join(' · ');
}

function modeLabel(mode: CourseMode): string {
  return mode === 'ONLINE' ? 'Online' : 'Onsite';
}

function feeLabel(choice: ChoiceLine): string | null {
  if (choice.fee === null || !choice.paymentFrequency) return null;
  return `${formatRwf(choice.fee)} ${choice.paymentFrequency === 'ONCE' ? 'paid once' : 'per month'}`;
}

/** Builds a message: the plain text comes from the same blocks as the HTML. */
export function email(subject: string, preheader: string, blocks: EmailBlock[]): EmailMessage {
  return { subject, preheader, blocks, text: renderText(blocks) };
}

export function renderText(blocks: EmailBlock[]): string {
  const parts = blocks.map((block): string => {
    switch (block.type) {
      case 'heading':
        return block.text;
      case 'paragraph':
      case 'note':
        return block.text;
      case 'button':
        return `${block.label}: ${block.url}`;
      case 'code':
        return `${block.label}: ${block.code}`;
      case 'details':
        return block.rows.map((row) => `${row.label}: ${row.value}`).join('\n');
      case 'programs':
        return block.items.map((item) => `• ${describeChoice(item)}`).join('\n');
      case 'status':
        return `${block.label}: ${block.text}`;
    }
  });
  return `${parts.join('\n\n')}\n\n--\nUp Skills Hub · Excellence in IT Services · Kigali, Rwanda\n`;
}

const text = (size: number, lineHeight: number, weight: number, colour: string) =>
  `font-family:${font};font-size:${size}px;line-height:${lineHeight}px;font-weight:${weight};color:${colour}`;

const TONES: Record<StatusTone, { fg: string; bg: string }> = {
  info: { fg: c.onPrimaryContainer, bg: c.primaryContainer },
  success: { fg: c.success, bg: c.successContainer },
  warning: { fg: c.warning, bg: c.warningContainer },
};

function pill(label: string, fg: string, bg: string): string {
  return `<span style="display:inline-block;padding:2px 10px;border-radius:${radius.pill};background:${bg};${text(12, 16, 600, fg)}">${escapeHtml(label)}</span>`;
}

function renderBlock(block: EmailBlock): string {
  switch (block.type) {
    case 'heading':
      return (
        (block.overline
          ? `<p style="margin:0 0 8px;${text(12, 16, 700, c.accent)};text-transform:uppercase;letter-spacing:0.08em">${escapeHtml(block.overline)}</p>`
          : '') +
        `<h1 class="email-h1" style="margin:0 0 16px;${text(24, 32, 800, c.onSurface)};letter-spacing:-0.01em">${escapeHtml(block.text)}</h1>`
      );
    case 'paragraph':
      return `<p style="margin:0 0 16px;${text(16, 24, 400, c.onSurface)}">${escapeHtml(block.text)}</p>`;
    case 'note':
      return `<p style="margin:16px 0 0;${text(14, 20, 400, c.onSurfaceVariant)}">${escapeHtml(block.text)}</p>`;
    case 'button':
      return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 8px"><tr><td style="border-radius:${radius.control};background:${c.primary}"><a href="${escapeHtml(block.url)}" style="display:inline-block;padding:14px 28px;border-radius:${radius.control};${text(16, 20, 600, c.onPrimary)};text-decoration:none">${escapeHtml(block.label)}</a></td></tr></table><p style="margin:0 0 16px;${text(14, 20, 400, c.onSurfaceVariant)};word-break:break-all">If the button does not work, copy this link into your browser:<br><a href="${escapeHtml(block.url)}" style="color:${c.primary}">${escapeHtml(block.url)}</a></p>`;
    case 'code':
      return `<p style="margin:8px 0 8px;${text(14, 20, 600, c.onSurfaceVariant)}">${escapeHtml(block.label)}</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px"><tr><td align="center" style="padding:16px 24px;border-radius:${radius.control};background:${c.primaryContainer};${text(32, 40, 800, c.onPrimaryContainer)};letter-spacing:8px;font-variant-numeric:tabular-nums">${escapeHtml(block.code)}</td></tr></table>`;
    case 'details':
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 16px;border-radius:${radius.control};background:${c.surfaceAlt}">${block.rows
        .map(
          (row, index) =>
            `<tr><td style="padding:12px 20px;${index ? `border-top:1px solid ${c.outline};` : ''}"><p style="margin:0;${text(12, 16, 500, c.onSurfaceVariant)}">${escapeHtml(row.label)}</p><p style="margin:2px 0 0;${text(18, 28, 700, c.onSurface)}${row.mono ? `;font-family:${mono};letter-spacing:0.04em` : ''}">${escapeHtml(row.value)}</p></td></tr>`,
        )
        .join('')}</table>`;
    case 'programs':
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;border:1px solid ${c.outline};border-radius:${radius.control}">${block.items
        .map((item, index) => {
          const fee = feeLabel(item);
          const meta = [
            item.mode
              ? pill(
                  modeLabel(item.mode),
                  item.mode === 'ONLINE' ? c.onPrimaryContainer : c.onSecondaryContainer,
                  item.mode === 'ONLINE' ? c.primaryContainer : c.secondaryContainer,
                )
              : '',
            fee
              ? `<span style="${text(14, 20, 400, c.onSurfaceVariant)}">${escapeHtml(fee)}</span>`
              : '',
          ]
            .filter(Boolean)
            .join('&nbsp;&nbsp;');
          return `<tr><td style="padding:14px 20px;${index ? `border-top:1px solid ${c.outline};` : ''}"><p style="margin:0;${text(16, 24, 600, c.onSurface)}">${escapeHtml(item.name)}</p>${meta ? `<p style="margin:6px 0 0">${meta}</p>` : ''}</td></tr>`;
        })
        .join('')}</table>`;
    case 'status': {
      const tone = TONES[block.tone];
      return `<p style="margin:0 0 8px">${pill(block.label, tone.fg, tone.bg)}</p><p style="margin:0 0 16px;${text(16, 24, 400, c.onSurface)}">${escapeHtml(block.text)}</p>`;
    }
  }
}

/** The full HTML document: hidden preview text, logo header, white card, green footer. */
export function renderHtml(message: EmailMessage, brand: EmailBrand): string {
  const site = brand.webOrigin.replace(/\/+$/, '');
  const logo = `${site}/brand/up-skills-hub-emblem-192.png`;
  const siteHost = site.replace(/^https?:\/\//, '');
  // Spacer characters stop clients from filling the preview with body text.
  const preheaderPad = '&#8199;&#847; '.repeat(40);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(message.subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&amp;display=swap" rel="stylesheet">
<style>
  @media (max-width: 620px) {
    .email-card { padding: 28px 20px !important; }
    .email-footer { padding: 20px !important; }
    .email-h1 { font-size: 22px !important; line-height: 30px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${c.surfaceAlt}">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all">${escapeHtml(message.preheader)}${preheaderPad}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${c.surfaceAlt}">
<tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
<tr><td style="padding:0 4px 20px">
<a href="${escapeHtml(site)}" style="text-decoration:none"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:12px"><img src="${escapeHtml(logo)}" width="48" height="48" alt="Up Skills Hub logo" style="display:block;border:0;border-radius:50%"></td>
<td style="${text(20, 28, 800, c.onSurface)}">Up Skills Hub</td>
</tr></table></a>
</td></tr>
<tr><td class="email-card" style="padding:40px;background:${c.surface};border:1px solid ${c.outline};border-radius:${radius.card}">
${message.blocks.map(renderBlock).join('\n')}
</td></tr>
<tr><td style="height:16px;line-height:16px;font-size:0">&nbsp;</td></tr>
<tr><td class="email-footer" style="padding:24px 40px;background:${c.surfaceInverse};border-radius:${radius.card}">
<p style="margin:0 0 4px;${text(12, 16, 700, c.accentOnDark)};text-transform:uppercase;letter-spacing:0.08em">Excellence in IT Services</p>
<p style="margin:0 0 12px;${text(14, 20, 400, c.onSurfaceInverse)}">Gain practical skills. Build real projects. Get mentored. Prepare for your future.</p>
<p style="margin:0;${text(14, 20, 400, c.onSurfaceInverse)}">Up Skills Hub · Kigali, Rwanda · <a href="${escapeHtml(site)}" style="color:${c.accentOnDark}">${escapeHtml(siteHost)}</a></p>
</td></tr>
<tr><td style="padding:16px 4px 0;${text(12, 16, 400, c.onSurfaceVariant)}">You are receiving this email because of your account or a request on Up Skills Hub.</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
