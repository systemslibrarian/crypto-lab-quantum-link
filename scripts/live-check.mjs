import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

const expected = process.env.EXPECTED_COMMIT ?? process.env.GITHUB_SHA;
if (!expected || !/^[0-9a-f]{40}$/.test(expected)) throw new Error('EXPECTED_COMMIT must be the complete deployed commit SHA.');
const site = new URL(process.env.SITE_URL ?? 'https://systemslibrarian.github.io/crypto-lab-quantum-link/');
if (site.protocol !== 'https:' || !site.pathname.endsWith('/')) throw new Error('SITE_URL must be an HTTPS directory URL.');
const cacheToken = expected + '-' + Date.now();

async function responseAt(path) {
  const url = new URL(path, site);
  if (url.origin !== site.origin || !url.pathname.startsWith(site.pathname)) {
    throw new Error('Deployment asset escaped the published project base: ' + path);
  }
  url.searchParams.set('verify', cacheToken);
  const response = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'Cache-Control': 'no-cache' } });
  if (!response.ok) throw new Error(url.pathname + ' returned HTTP ' + response.status);
  return response;
}

async function verify() {
  const entry = await responseAt('./');
  if (!entry.headers.get('content-type')?.includes('text/html')) throw new Error('The published entry must be HTML.');
  const html = await entry.text();
  let declared = '';
  for (const tag of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attributes = Object.fromEntries([...tag[0].matchAll(/([-\w]+)\s*=\s*["']([^"']*)["']/g)].map((m) => [m[1].toLowerCase(), m[2]]));
    if (attributes.name === 'build-commit') declared = attributes.content;
  }
  if (declared !== expected) throw new Error('Published HTML commit ' + declared + ' does not match ' + expected);

  const manifestResponse = await responseAt('deployment.json');
  const manifest = await manifestResponse.json();
  if (manifest.schema !== 1 || manifest.commit !== expected || !Array.isArray(manifest.assets) || manifest.assets.length === 0) {
    throw new Error('The published asset manifest is missing or belongs to another commit.');
  }
  if (!manifest.assets.some((a) => a.path.endsWith('.js')) || !manifest.assets.some((a) => a.path.endsWith('.css'))) {
    throw new Error('The deployed manifest must account for JavaScript and styles.');
  }
  const verified = await Promise.all(manifest.assets.map(async (asset) => {
    if (!/^[A-Za-z0-9_./-]+\.(?:js|css)$/.test(asset.path) || asset.path.includes('..') ||
        !/^[0-9a-f]{64}$/.test(asset.sha256) || !Number.isInteger(asset.bytes) || asset.bytes <= 0) {
      throw new Error('Malformed asset manifest record.');
    }
    const response = await responseAt(asset.path);
    const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (asset.path.endsWith('.css') ? mime !== 'text/css' : !['text/javascript', 'application/javascript'].includes(mime ?? '')) {
      throw new Error('Wrong MIME type for ' + asset.path + ': ' + mime);
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    const hash = createHash('sha256').update(bytes).digest('hex');
    if (bytes.length !== asset.bytes || hash !== asset.sha256) throw new Error('Published bytes differ from the built asset: ' + asset.path);
    return { path: asset.path, bytes: bytes.length, sha256: hash };
  }));
  console.log('LIVE_VERIFIED ' + JSON.stringify({ url: site.href, commit: expected, assets: verified }));
}

for (let attempt = 1; attempt <= 6; attempt++) {
  try {
    await verify();
    break;
  } catch (error) {
    if (attempt === 6) throw error;
    console.warn('Pages propagation check ' + attempt + ': ' + String(error));
    await delay(10000);
  }
}
