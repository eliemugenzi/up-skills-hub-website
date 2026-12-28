import { formatDate } from '@up-skills-hub/shared';

/*
 * CT1: the certificate page (docs/certificate-generation.md 6, FR-CRT-18..24),
 * rebuilt from the Stitch export design/CT1-certificate-template. One HTML
 * document serves both the admin's live preview and the PDF, so the two can't
 * drift. It is A4 landscape at 96 dpi (1123 × 794 px) and loads nothing from
 * the network: fonts, logo and QR code come in as data.
 *
 * The colours are the official certificate's (navy, gold, cream), not the
 * website's DESIGN.md palette: the certificate is a printed document that
 * reproduces Up Skills Hub's template (NFR-CRT-07).
 */

export type CertificateTemplateAssets = {
  /** @font-face rules with the fonts embedded as data URLs. */
  fontFaces: string;
  /** The logo badge as a data URL. */
  emblem: string;
};

export type CertificateTemplateInput = {
  number: string;
  recipientName: string;
  programLabel: string;
  startDate: string | null;
  endDate: string | null;
  issueDate: string | null;
  /** The QR code as an inline SVG (FR-CRT-20). */
  qrSvg: string;
  footer: { address: string; website: string; email: string; phone: string };
  /** FR-CRT-30, T10 revoked: a "REVOKED" stamp across the page. */
  revoked?: boolean;
};

const NAVY = '#1F2A48';
const GOLD = '#C6A15B';
const CREAM = '#F8F4EA';
const GREY = '#5A6475';
const BODY = '#2B3445';
const FOOTER = '#6B7280';
/** DESIGN.md error, for the revoked stamp only. */
const ERROR = '#C2362B';

/** FR-CRT-22: the name starts at the design's size and shrinks to fit one line. */
export const NAME_MAX_PX = 36;
export const NAME_MIN_PX = 24;

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const date = (value: string | null) => (value ? formatDate(value) : '—');

/*
 * The signatures and seal are the drawn stand-ins from the Stitch export
 * (CQ7). Decided 28 Dec 2026: they are used everywhere until Up Skills Hub
 * sends the real transparent files, which then replace these three constants.
 */
const CEO_SIGNATURE = `<svg class="signature" viewBox="0 0 180 64" fill="none" aria-hidden="true"><path d="M68 16C52 8 20 14 18 29C16 42 50 42 74 31M67 29C64 43 59 54 54 58C58 49 66 36 74 31C78 29 79 34 83 33C86 28 89 34 92 33C95 28 98 34 101 33C104 28 107 34 110 33C113 28 116 34 119 33C124 30 132 29 148 28M86 22C91 18 96 24 101 21" stroke="#4A5568" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const DIRECTOR_SIGNATURE = `<svg class="signature" viewBox="0 0 180 64" fill="none" aria-hidden="true"><path d="M18 48L66 15L61 44M32 35L152 22M64 37C68 31 71 39 75 35C78 30 81 37 84 34C87 29 90 36 93 32C96 28 99 34 103 31C107 27 112 31 120 27M118 35L140 18" stroke="#4A5568" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const SEAL = `<svg class="seal" viewBox="0 0 100 100" fill="none" aria-hidden="true"><defs><path id="sealTop" d="M 16,50 A 34,34 0 1,1 84,50"/><path id="sealBottom" d="M 16,50 A 34,34 0 0,0 84,50"/></defs><circle cx="50" cy="50" r="44" stroke="#8C939D" stroke-width="2"/><circle cx="50" cy="50" r="27" stroke="#8C939D" stroke-width="1.25"/><text fill="#6E7580" font-size="8.2" font-weight="700" font-family="Figtree, sans-serif" letter-spacing="1.1"><textPath href="#sealTop" startOffset="50%" text-anchor="middle">UP SKILLS HUB LTD</textPath></text><text fill="#6E7580" font-size="7.2" font-weight="600" font-family="Figtree, sans-serif" letter-spacing="1.2"><textPath href="#sealBottom" startOffset="50%" text-anchor="middle">· KIGALI · RWANDA ·</textPath></text><text x="50" y="47" text-anchor="middle" fill="#6E7580" font-size="14" font-weight="800" font-family="Figtree, sans-serif">U</text><text x="50" y="61" text-anchor="middle" fill="#6E7580" font-size="14" font-weight="800" font-family="Figtree, sans-serif">SH</text></svg>`;

const STYLES = `
@page { size: A4 landscape; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 1123px; height: 794px; }
body { background: ${CREAM}; color: ${NAVY}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.serif { font-family: 'Libre Baskerville', Georgia, serif; }
.sans { font-family: 'Figtree', Arial, sans-serif; }
.page { position: relative; width: 1123px; height: 794px; overflow: hidden; background: ${CREAM}; }
.revoked { position: absolute; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center; pointer-events: none; }
.revoked span { transform: rotate(-12deg); border: 6px solid ${ERROR}; border-radius: 8px; background: rgba(248, 244, 234, 0.9);
  padding: 12px 56px; color: ${ERROR}; font-size: 96px; font-weight: 700; letter-spacing: 0.12em; line-height: 1; }
.navy { position: absolute; inset: 16px; border: 8px solid ${NAVY}; }
.gold { position: absolute; inset: 24px; border: 1.5px solid ${GOLD}; padding: 26px 48px 22px;
  display: flex; flex-direction: column; justify-content: space-between; }
.corner { position: absolute; width: 44px; height: 44px; }
.corner.tl { top: -1.5px; left: -1.5px; }
.corner.br { bottom: -1.5px; right: -1.5px; }
.top { display: flex; justify-content: space-between; font-size: 12px; font-weight: 700; }
.centre { display: flex; flex-direction: column; align-items: center; text-align: center; margin: auto 0; padding-top: 8px; }
h1 { font-size: 42px; font-weight: 700; line-height: 1.25; letter-spacing: -0.01em; }
.rule { width: 460px; display: flex; align-items: center; gap: 12px; margin: 12px 0 24px; }
.rule span { flex: 1; height: 1.5px; background: ${GOLD}; }
.rule svg { width: 12px; height: 12px; }
.award { font-size: 12px; font-weight: 500; letter-spacing: 0.24em; text-transform: uppercase; color: ${GREY}; }
.name { font-size: ${NAME_MAX_PX}px; font-weight: 700; line-height: 1.25; margin-top: 12px;
  white-space: nowrap; max-width: 900px; overflow: hidden; }
.body { font-size: 14px; line-height: 1.75; color: ${BODY}; max-width: 730px; margin-top: 20px; }
.dates { display: flex; justify-content: center; align-items: baseline; gap: 40px; margin-top: 20px; font-size: 13px; white-space: nowrap; }
.dates div { display: flex; align-items: baseline; gap: 8px; }
.bottom { display: flex; flex-direction: column; gap: 16px; }
.row { display: grid; grid-template-columns: 1.25fr auto auto auto 1.25fr; align-items: end; gap: 24px; padding: 0 8px; }
.signer { display: flex; flex-direction: column; align-items: center; }
.signature { width: 160px; height: 56px; margin-bottom: 4px; }
.line { width: 100%; height: 1px; background: ${NAVY}; }
.signer b { font-size: 12px; margin-top: 6px; }
.signer small { font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; color: ${GREY}; }
.mark { display: flex; justify-content: center; padding-bottom: 4px; }
.seal { width: 82px; height: 82px; }
.emblem { width: 86px; height: 86px; border-radius: 50%; object-fit: contain; }
.qr { display: flex; flex-direction: column; align-items: center; }
.qr div { padding: 6px; background: #FFFFFF; border: 1px solid ${NAVY}; }
.qr svg { display: block; width: 70px; height: 70px; }
.qr span { font-size: 10px; font-weight: 700; margin-top: 4px; }
.footer { border-top: 1px solid #9CA3AF; padding-top: 10px; display: flex; flex-direction: column; align-items: center;
  gap: 2px; font-size: 10.5px; color: ${FOOTER}; text-align: center; }
`;

/** Shrinks the name until it fits on one line (FR-CRT-22). Runs before printing. */
const FIT_NAME = `
(function () {
  var name = document.querySelector('.name');
  if (!name) return;
  var size = ${NAME_MAX_PX};
  while (name.scrollWidth > name.clientWidth && size > ${NAME_MIN_PX}) {
    size -= 1;
    name.style.fontSize = size + 'px';
  }
  document.body.setAttribute('data-ready', 'true');
})();
`;

export function renderCertificateHtml(
  input: CertificateTemplateInput,
  assets: CertificateTemplateAssets,
): string {
  const label = escapeHtml(input.programLabel || '—');
  const footerLine = [input.footer.website, input.footer.email, input.footer.phone]
    .filter(Boolean)
    .map(escapeHtml)
    .join(' · ');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Certificate ${escapeHtml(input.number)}</title>
<style>${assets.fontFaces}${STYLES}</style>
</head>
<body>
<main class="page">
  <div class="navy">
    <div class="gold">
      <svg class="corner tl" viewBox="0 0 44 44" aria-hidden="true"><path d="M0 0H44V8H8V44H0V0Z" fill="${GOLD}"/></svg>
      <svg class="corner br" viewBox="0 0 44 44" aria-hidden="true"><path d="M44 44H0V36H36V0H44V44Z" fill="${GOLD}"/></svg>
      <div class="top sans">
        <span>Certificate ID: ${escapeHtml(input.number)}</span>
        <span>Issue Date: ${date(input.issueDate)}</span>
      </div>
      <div class="centre">
        <h1 class="serif">Certificate of Completion</h1>
        <div class="rule"><span></span><svg viewBox="0 0 12 12" aria-hidden="true"><rect x="6" y="1" width="7" height="7" transform="rotate(45 6 1)" fill="${GOLD}"/></svg><span></span></div>
        <p class="award sans">This certificate is awarded to</p>
        <p class="name serif">${escapeHtml(input.recipientName || '—')}</p>
        <p class="body serif">For successfully completing the ${label} at Up Skills Hub. The recipient has successfully fulfilled all program requirements, including practical training, project-based learning, assessments, and competency evaluations, demonstrating the knowledge, technical skills, and professional standards expected of the program.</p>
        <div class="dates sans">
          <div><b>Start Date:</b><span>${date(input.startDate)}</span></div>
          <div><b>End Date:</b><span>${date(input.endDate)}</span></div>
        </div>
      </div>
      <div class="bottom sans">
        <div class="row">
          <div class="signer">${CEO_SIGNATURE}<div class="line"></div><b>Clarisse Uwizeyimana</b><small>Founder &amp; CEO</small></div>
          <div class="mark">${SEAL}</div>
          <div class="mark"><img class="emblem" src="${assets.emblem}" alt="Up Skills Hub"></div>
          <div class="qr"><div>${input.qrSvg}</div><span>Scan to verify</span></div>
          <div class="signer">${DIRECTOR_SIGNATURE}<div class="line"></div><b>Christophe Nshimiyimana</b><small>Program Director</small></div>
        </div>
        <div class="footer">
          <span>Up Skills Hub, ${escapeHtml(input.footer.address)}</span>
          <span>${footerLine}</span>
        </div>
      </div>
    </div>
  </div>
  ${input.revoked ? '<div class="revoked" role="img" aria-label="Revoked"><span class="serif">REVOKED</span></div>' : ''}
</main>
<script>${FIT_NAME}</script>
</body>
</html>`;
}
