#!/usr/bin/env node
// Screenshots a Stitch export and/or the built page at the same widths so you
// can compare them side by side.
//
//   node .claude/skills/stitch-to-page/scripts/screenshot.mjs \
//     --design design/P2-courses/code.html \
//     --url http://localhost:3000/courses \
//     --out <scratch dir> [--widths 360,768,1280]
//
// Either --design or --url may be omitted. The export loads Tailwind and
// Lucide from CDNs, so it needs network access. Uses the Playwright install
// from apps/web (run `pnpm --filter web exec playwright install chromium` once).
import { existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((pairs, value, i, all) => {
    if (value.startsWith('--')) pairs.push([value.slice(2), all[i + 1]]);
    return pairs;
  }, []),
);
if ((!args.design && !args.url) || !args.out) {
  console.error(
    'Usage: screenshot.mjs [--design <file.html>] [--url <http://…>] --out <dir> [--widths 360,768,1280]',
  );
  process.exit(1);
}

let root = process.cwd();
while (!existsSync(join(root, 'pnpm-workspace.yaml'))) {
  const parent = dirname(root);
  if (parent === root) throw new Error('Run this inside the up-skills-hub repository.');
  root = parent;
}
const { chromium } = createRequire(join(root, 'apps', 'web', 'package.json'))('@playwright/test');

const widths = (args.widths ?? '360,768,1280').split(',').map(Number);
const out = resolve(args.out);
mkdirSync(out, { recursive: true });

const targets = [];
if (args.design) {
  const file = resolve(args.design);
  targets.push({
    name: `design-${basename(dirname(file))}-${basename(file, '.html')}`,
    url: pathToFileURL(file).href,
  });
}
if (args.url)
  targets.push({
    name: `app-${new URL(args.url).pathname.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'home'}`,
    url: args.url,
  });

const browser = await chromium.launch();
try {
  for (const target of targets) {
    for (const width of widths) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      await page.goto(target.url, { waitUntil: 'networkidle', timeout: 60_000 });
      // Let fonts, CDN Tailwind and icon replacement settle.
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500);
      const path = join(out, `${target.name}-${width}.png`);
      await page.screenshot({ path, fullPage: true });
      console.log(path);
      await page.close();
    }
  }
} finally {
  await browser.close();
}
