import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const manifest = JSON.parse(readFileSync(resolve(root, 'dist/deployment.json'), 'utf8'));
assert.equal(manifest.schema, 1);
assert.ok(Array.isArray(manifest.assets) && manifest.assets.length > 0);
const paths = new Set();
for (const asset of manifest.assets) {
  assert.match(asset.path, /^assets\/[A-Za-z0-9_.-]+\.(?:js|css)$/);
  assert.ok(!paths.has(asset.path), `Duplicate deployment asset: ${asset.path}`);
  paths.add(asset.path);
  const bytes = readFileSync(resolve(root, 'dist', asset.path));
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  assert.equal(bytes.length, asset.bytes, `${asset.path}: manifest byte length differs from disk`);
  assert.equal(sha256, asset.sha256, `${asset.path}: manifest SHA-256 differs from disk`);
}
assert.ok([...paths].some(path => path.endsWith('.js')));
assert.ok([...paths].some(path => path.endsWith('.css')));
console.log(`Deployment manifest matches ${paths.size} final on-disk JavaScript/CSS assets.`);
