// Developer tool: open the page in headless Chrome and save screenshots.
// Usage: node tools/shot.mjs <outDir> [script.mjs]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright-core');
const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const out = process.argv[2] || '/tmp/shots';
mkdirSync(out, { recursive: true });
const port = 8123 + Math.floor(Math.random() * 500);
const server = spawn('node', [join(root, 'tools/server.mjs'), String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));

const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'],
});
export async function open({ width, height, scale = 1, mobile = false, init }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text()); });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(`http://localhost:${port}/index.html`);
  await page.waitForFunction(() => window.__lesionMR && window.__lesionMR.ready, null, { timeout: 60000 });
  await page.waitForTimeout(400);
  return page;
}
try {
  if (process.argv[3]) await (await import(join(process.cwd(), process.argv[3]))).default({ open, out });
  else {
    const d = await open({ width: 1440, height: 900 });
    await d.screenshot({ path: `${out}/desktop.png` });
    const m = await open({ width: 390, height: 844, scale: 2, mobile: true });
    await m.screenshot({ path: `${out}/mobile.png` });
  }
} finally {
  await browser.close(); server.kill();
}
