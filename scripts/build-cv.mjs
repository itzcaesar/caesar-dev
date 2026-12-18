/**
 * Renders both English and Bahasa Indonesia CV routes from ./dist into
 * crisp single-page A4 vector PDFs inside ./public using headless Chromium/Edge.
 * Run after `npm run build`: `npm run cv`
 */
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const PUBLIC = join(ROOT, 'public');

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
].filter(Boolean);

const BROWSER = CANDIDATES.find((p) => existsSync(p));
if (!BROWSER) {
  throw new Error('No Chromium/Edge binary found to render CV PDFs.');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
};

const server = createServer(async (req, res) => {
  try {
    const clean = (req.url ?? '/').split('?')[0];
    let rel = normalize(clean).replace(/^(\.\.[/\\])+/, '');
    if (rel === '/' || rel === '\\') rel = 'index.html';
    let filePath = join(DIST, rel);
    if (!existsSync(filePath) || !extname(filePath)) {
      filePath = join(DIST, rel, 'index.html');
    }
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address();

const targets = [
  { route: '/cv/', out: join(PUBLIC, 'cv-muhammad-caesar-rifqi-en.pdf') },
  { route: '/id/cv/', out: join(PUBLIC, 'cv-muhammad-caesar-rifqi-id.pdf') },
];

try {
  for (const { route, out } of targets) {
    await execFileAsync(BROWSER, [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--no-pdf-header-footer',
      '--virtual-time-budget=3000',
      `--print-to-pdf=${out}`,
      `http://127.0.0.1:${port}${route}`,
    ]);
    console.log(`pdf — ${out}`);
  }
} finally {
  server.close();
}
