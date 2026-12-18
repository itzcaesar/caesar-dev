/**
 * Generates public/og.png (1200x630) in the same monochrome ASCII editorial aesthetic.
 * Re-run with `npm run og`.
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ghPath = fileURLToPath(new URL('../src/data/github.json', import.meta.url));
const outPath = fileURLToPath(new URL('../public/og.png', import.meta.url));
const gh = JSON.parse(await readFile(ghPath, 'utf8'));

const commits = new Intl.NumberFormat('en-US').format(gh.contributions?.total ?? 0);
const repos = gh.publicRepos ?? 0;

const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#0c0c0c"/>
  <!-- Subtle full-width woodblock ridge ASCII lines -->
  <g fill="#e5e5e5" fill-opacity="0.14" font-family="Consolas, Menlo, monospace" font-size="15">
    <text x="24" y="120">       /////               //////////                     //////             ////</text>
    <text x="24" y="210">   ^^^^^^^:::::^^^^^   ^^^^^^^^^:::::^^^^^^^    ^^^^^:::::^^^^^^^^   ^^^^:::::^^^</text>
    <text x="24" y="340">#######///////########//////########///////########//////########//////########</text>
    <text x="24" y="470">~~~~~-----~~~~~-----~~~~~-----~~~~~-----~~~~~-----~~~~~-----~~~~~-----~~~~~----</text>
  </g>

  <!-- Crisp editorial outline frame -->
  <rect x="64" y="64" width="1072" height="502" fill="#0c0c0c" fill-opacity="0.78" stroke="#2a2a2a" stroke-width="1.5"/>

  <!-- Top bar inside frame -->
  <text x="112" y="126" fill="#8a8a8a" font-family="Consolas, Menlo, monospace" font-size="18" letter-spacing="1.5">CAESAR.IS-A.DEV</text>
  <text x="1088" y="126" text-anchor="end" fill="#666666" font-family="Consolas, Menlo, monospace" font-size="18">BANDUNG, ID</text>
  <line x1="112" y1="150" x2="1088" y2="150" stroke="#242424" stroke-width="1"/>

  <!-- Name & Role -->
  <text x="112" y="255" fill="#e5e5e5" font-family="Consolas, Menlo, monospace" font-size="52" font-weight="700">muhammad caesar rifqi</text>
  <text x="112" y="308" fill="#9a9a9a" font-family="Consolas, Menlo, monospace" font-size="24">software engineer &amp; game developer</text>

  <text x="112" y="376" fill="#777777" font-family="Consolas, Menlo, monospace" font-size="20">Backend infrastructure, web platforms, native C++ software, and game systems.</text>

  <!-- Bottom telemetry -->
  <line x1="112" y1="472" x2="1088" y2="472" stroke="#242424" stroke-width="1"/>
  <text x="112" y="518" fill="#8a8a8a" font-family="Consolas, Menlo, monospace" font-size="18">${commits} commits · ${repos} public repos · OpenMix · AL-Store · MIDAS</text>
</svg>
`;

await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(outPath);
console.log('og.png — 1200x630 generated');
