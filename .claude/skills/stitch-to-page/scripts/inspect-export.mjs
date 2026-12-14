#!/usr/bin/env node
// Summarises a Stitch export so you know what you are about to build before
// reading the full HTML. Usage (from anywhere inside the repo):
//   node .claude/skills/stitch-to-page/scripts/inspect-export.mjs P2
//   node .claude/skills/stitch-to-page/scripts/inspect-export.mjs design/P2-courses
// Prints Markdown: expected screen, content check, duplicates, outline,
// components, icons, images, forms, behaviour scripts and classes to translate.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, relative, resolve } from 'node:path';

const arg = process.argv[2];
if (!arg) {
  console.error('Usage: inspect-export.mjs <screen ID like P2 | path to design folder>');
  process.exit(1);
}

let root = process.cwd();
while (!existsSync(join(root, 'pnpm-workspace.yaml'))) {
  const parent = dirname(root);
  if (parent === root) {
    console.error('Run this inside the up-skills-hub repository.');
    process.exit(1);
  }
  root = parent;
}
const designRoot = join(root, 'design');

// Icon names exported by the installed lucide-react, to catch renamed icons.
let lucideNames;
try {
  const webRequire = createRequire(join(root, 'apps', 'web', 'package.json'));
  lucideNames = new Set(Object.keys(webRequire('lucide-react')));
} catch {
  lucideNames = undefined;
}

function resolveFolder(input) {
  const asPath = resolve(process.cwd(), input);
  if (existsSync(asPath) && statSync(asPath).isDirectory()) return asPath;
  const id = input.toUpperCase();
  const match = readdirSync(designRoot).find((d) => d.toUpperCase().split('-')[0] === id);
  if (!match) {
    console.error(
      `No folder for ${input} in design/. Folders: ${readdirSync(designRoot).join(', ')}`,
    );
    process.exit(1);
  }
  return join(designRoot, match);
}

const folder = resolveFolder(arg);
const folderName = basename(folder);
const screenId = folderName.split('-')[0].toUpperCase();
const htmlFiles = readdirSync(folder)
  .filter((f) => f.endsWith('.html'))
  .sort((a, b) => (a === 'code.html' ? -1 : b === 'code.html' ? 1 : a.localeCompare(b)));
const otherFiles = readdirSync(folder).filter((f) => !f.endsWith('.html'));

const strip = (s) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
const count = (arr) =>
  Object.entries(arr.reduce((m, k) => ((m[k] = (m[k] ?? 0) + 1), m), {})).sort(
    (a, b) => b[1] - a[1],
  );
const pascal = (s) =>
  s
    .split('-')
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join('');
const words = (s) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, ' ')
      .split(/\s+/)
      .filter(
        (w) =>
          w.length > 2 &&
          !['the', 'and', 'for', 'page', 'form', 'with', 'skills', 'hub'].includes(w),
      ),
  );

// Expected screen and its Stitch prompt from docs/stitch-screens.md.
let expected;
let promptText = '';
const inventoryPath = join(root, 'docs', 'stitch-screens.md');
if (existsSync(inventoryPath)) {
  const doc = readFileSync(inventoryPath, 'utf8');
  const row = doc.split('\n').find((l) => l.startsWith(`| ${screenId} |`));
  if (row) {
    const [, , name, purpose, priority] = row.split('|').map((c) => c.trim());
    expected = { name, purpose, priority };
  }
  const heading = doc.search(new RegExp(`^### ${screenId} `, 'm'));
  if (heading >= 0) {
    const fenceStart = doc.indexOf('```', heading);
    const fenceEnd = doc.indexOf('```', fenceStart + 3);
    if (fenceStart >= 0 && fenceEnd > fenceStart) promptText = doc.slice(fenceStart + 3, fenceEnd);
  }
}

// Duplicate detection across every export.
const hashes = new Map();
for (const dir of readdirSync(designRoot)) {
  const d = join(designRoot, dir);
  if (!statSync(d).isDirectory()) continue;
  for (const f of readdirSync(d).filter((x) => x.endsWith('.html'))) {
    const h = createHash('sha1')
      .update(readFileSync(join(d, f)))
      .digest('hex');
    hashes.set(h, [...(hashes.get(h) ?? []), `${dir}/${f}`]);
  }
}

const out = [];
const p = (s = '') => out.push(s);
p(`# Stitch export: ${folderName}`);
p();
p(
  `- Expected (docs/stitch-screens.md): ${expected ? `**${screenId} ${expected.name}**: ${expected.purpose} (${expected.priority})` : `no inventory row for ${screenId}`}`,
);
p(
  `- Files: ${[...htmlFiles, ...otherFiles].map((f) => `${f} (${Math.round(statSync(join(folder, f)).size / 1024)} KB)`).join(', ')}`,
);

const warnings = [];

for (const file of htmlFiles) {
  const html = readFileSync(join(folder, file), 'utf8');
  const hash = createHash('sha1').update(html).digest('hex');
  const dupes = (hashes.get(hash) ?? []).filter((x) => x !== `${folderName}/${file}`);
  if (dupes.length)
    warnings.push(
      `${file} is byte-identical to ${dupes.join(', ')}. One of these exports is probably wrong.`,
    );

  const title = strip(html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '');
  const h1 = strip(html.match(/<h1[\s\S]*?<\/h1>/)?.[0] ?? '');
  const body = html.slice(html.indexOf('<body'));

  // Does the page's H1 or title appear in this screen's Stitch prompt?
  if (promptText) {
    const promptWords = words(promptText);
    const matches = (text) => {
      const pageWords = [...words(text)];
      return (
        !pageWords.length ||
        pageWords.filter((w) => promptWords.has(w)).length / pageWords.length >= 0.5
      );
    };
    if (!matches(h1) && !matches(title.replace(/[—-] Up Skills Hub.*$/, ''))) {
      warnings.push(
        `Content check: ${file} has H1 "${h1}" (title "${title}"), which does not appear in the ${screenId} "${expected?.name ?? ''}" prompt. It may be another screen's export.`,
      );
    }
  }

  p();
  p(`## ${file}`);
  p();
  p(`- Title: ${title || '(none)'}`);
  p(`- H1: ${h1 || '(none)'}`);

  // Outline: headings in document order with their landmark.
  p();
  p('### Outline');
  const outline = [];
  for (const m of body.matchAll(
    /<(header|nav|main|footer|aside|section|dialog|form)\b([^>]*)>|<(h2|h3)\b[^>]*>([\s\S]*?)<\/\3>/g,
  )) {
    if (m[1]) {
      const label =
        m[2].match(/aria-label(?:ledby)?="([^"]+)"/)?.[1] ??
        m[2].match(/\bid="([^"]+)"/)?.[1] ??
        '';
      outline.push(`- <${m[1]}>${label ? ` ${label}` : ''}`);
    } else {
      outline.push(`${m[3] === 'h2' ? '  - H2' : '    - H3'}: ${strip(m[4]).slice(0, 90)}`);
    }
  }
  p(outline.length ? outline.join('\n') : '(no landmarks or headings found)');

  // Stitch component annotations: hints for which primitive to use.
  const comps = [
    ...body.matchAll(/data-component-type="([^"]+)"[^>]*?data-component-variant="([^"]+)"/g),
  ].map((m) => `${m[1]}/${m[2]}`);
  p();
  p('### Components (Stitch annotations, type/variant × count)');
  p(
    comps.length
      ? count(comps)
          .map(([k, n]) => `${k} ×${n}`)
          .join(', ')
      : '(none annotated)',
  );

  const icons = [...new Set([...body.matchAll(/data-lucide="([^"]+)"/g)].map((m) => m[1]))];
  p();
  p('### Icons → lucide-react');
  p(icons.length ? icons.map((i) => `${i} → ${pascal(i)}`).join(', ') : '(none)');
  if (lucideNames) {
    const missing = icons.filter((i) => !lucideNames.has(pascal(i)));
    if (missing.length)
      p(
        `- Not in installed lucide-react (renamed or removed; pick the current name): ${missing.join(', ')}`,
      );
  } else if (icons.length) {
    p('- lucide-react is not installed in apps/web: run `pnpm --filter web add lucide-react`');
  }

  p();
  p('### Images');
  const imgs = [...body.matchAll(/<img\b([^>]*)>/g)].map((m) => {
    const alt = m[1].match(/alt="([^"]*)"/)?.[1] ?? '(no alt)';
    const src = m[1].match(/src="([^"]*)"/)?.[1] ?? '';
    const host = src.startsWith('http') ? new URL(src).host : src.slice(0, 40);
    const kind =
      /logo/i.test(alt) || /^up skills hub$/i.test(alt.trim())
        ? 'LOGO → use <Logo />'
        : host.includes('googleusercontent')
          ? 'Stitch placeholder, do not hotlink'
          : host;
    return `- "${alt}" (${kind})`;
  });
  p(imgs.length ? imgs.join('\n') : '(none)');
  const inlineSvgs = (body.match(/<svg\b/g) ?? []).length;
  if (inlineSvgs)
    p(`- ${inlineSvgs} inline <svg> (decorations, logos or illustrations: check each)`);

  // Forms and fields.
  const fields = [...body.matchAll(/<(input|select|textarea)\b([^>]*)>/g)].map((m) => {
    const a = m[2];
    const get = (n) => a.match(new RegExp(`\\b${n}="([^"]*)"`))?.[1];
    const id = get('id');
    const label = id
      ? strip(body.match(new RegExp(`<label[^>]*for="${id}"[^>]*>([\\s\\S]*?)</label>`))?.[1] ?? '')
      : '';
    return `- ${m[1]}${get('type') ? `[${get('type')}]` : ''} name=${get('name') ?? '?'}${label ? ` label="${label.slice(0, 50)}"` : ''}${/\brequired\b/.test(a) ? ' required' : ''}${get('placeholder') ? ` placeholder="${get('placeholder')}"` : ''}`;
  });
  p();
  p(`### Form fields (${(body.match(/<form\b/g) ?? []).length} form elements)`);
  p(fields.length ? fields.join('\n') : '(none)');

  // Behaviour scripts to re-implement in React.
  p();
  p('### Behaviour (inline scripts → React state, URL params or primitives)');
  const scripts = [...body.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map((m) => m[1])
    .filter((s) => !/lucide\.createIcons\(\)\);?\s*$/.test(s.trim()));
  if (!scripts.length) p('(none beyond icon setup)');
  scripts.forEach((s, i) => {
    const ids = [
      ...new Set([...s.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map((m) => m[1])),
    ];
    const sels = [
      ...new Set([...s.matchAll(/querySelector(?:All)?\(['"]([^'"]+)['"]\)/g)].map((m) => m[1])),
    ];
    const events = [
      ...new Set([...s.matchAll(/addEventListener\(['"]([^'"]+)['"]/g)].map((m) => m[1])),
    ];
    const fns = [...new Set([...s.matchAll(/function\s+(\w+)/g)].map((m) => m[1]))];
    p(
      `- Script ${i + 1} (${s.length} chars): functions ${fns.join(', ') || '-'}; events ${events.join(', ') || '-'}; elements #${ids.join(', #') || '-'} ${sels.join(' ')}`,
    );
  });
  const dataAttrs = count(
    [...body.matchAll(/\bdata-(?!component-|design-text-token|lucide|stitch-vh)([a-z-]+)=/g)].map(
      (m) => m[1],
    ),
  );
  if (dataAttrs.length)
    p(
      `- Data attributes (hint at the data model): ${dataAttrs.map(([k, n]) => `data-${k} ×${n}`).join(', ')}`,
    );

  // Classes that need translating (see references/token-map.md).
  const classes = [...body.matchAll(/class="([^"]*)"/g)]
    .flatMap((m) => m[1].split(/\s+/))
    .map((c) => c.replace(/^([a-z0-9-]+:)+/, ''));
  const flag = (re) => count(classes.filter((c) => re.test(c)));
  const groups = [
    ['Arbitrary values', /\[/],
    [
      'Font-family classes (delete: Figtree is global)',
      /^font-(display|h[1-4]|body|label|caption|overline)$/,
    ],
    [
      'Named max-w/w/h traps (Tailwind container sizes in Stitch, spacing tokens here)',
      /^(max-w|min-w|w|h|size)-(xs|sm|md|lg|xl|[2-7]xl)$/,
    ],
    ['Motion tokens', /^(duration|ease|delay)-(state-change|surface-enter|surface-exit)$/],
  ];
  p();
  p('### Classes to translate (references/token-map.md)');
  for (const [label, re] of groups) {
    const hits = flag(re);
    if (hits.length) p(`- ${label}: ${hits.map(([k, n]) => `${k} ×${n}`).join(', ')}`);
  }
  const mdPrefixed = [...body.matchAll(/class="([^"]*)"/g)]
    .flatMap((m) => m[1].split(/\s+/))
    .filter((c) => /(^|:)md:/.test(c));
  if (mdPrefixed.length)
    p(
      `- \`md:\` prefixes ×${mdPrefixed.length} (no md breakpoint here; use sm: or lg:): ${[...new Set(mdPrefixed)].slice(0, 8).join(', ')}${mdPrefixed.length > 8 ? ' …' : ''}`,
    );
  const vh = [...new Set([...body.matchAll(/data-stitch-vh="([^"]+)"/g)].map((m) => m[1]))];
  if (vh.length) p(`- Viewport hints (use the right-hand class): ${vh.join(', ')}`);
  const styles = (body.match(/\sstyle="/g) ?? []).length;
  if (styles) p(`- ${styles} inline style attributes: replace with tokens`);
  const hex = [...new Set(body.match(/#[0-9a-fA-F]{6}\b/g) ?? [])];
  if (hex.length) p(`- Hex colours in markup: ${hex.join(', ')} (map to colour tokens)`);
  const iframes = [...body.matchAll(/<iframe\b[^>]*src="([^"]+)"/g)].map((m) => new URL(m[1]).host);
  if (iframes.length) p(`- iframes: ${iframes.join(', ')}`);
}

p();
p('## Warnings');
p(
  warnings.length
    ? warnings.map((w) => `- ⚠ ${w}`).join('\n')
    : '- None. The export looks like the screen its folder names.',
);
p();
p(`_Read the full HTML next: ${htmlFiles.map((f) => relative(root, join(folder, f))).join(', ')}_`);

console.log(out.join('\n'));
