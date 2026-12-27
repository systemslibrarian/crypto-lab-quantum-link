import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import pyodideAssets from 'crypto-lab-hidden-bit/vite-pyodide';
import pythonKit from 'crypto-lab-hidden-bit/vite-python-kit';

// The fixed project base is also the browser identity check's expected slug.
const commit = process.env.VITE_COMMIT_SHA ?? process.env.GITHUB_SHA ?? 'local';
const port = 4800;

export default defineConfig({
  base: '/crypto-lab-quantum-link/',
  server: { host: '127.0.0.1', port, strictPort: true },
  preview: { host: '127.0.0.1', port, strictPort: true },
  build: { target: 'es2022', emptyOutDir: true },
  plugins: [
    pyodideAssets(),
    pythonKit({
      directory: 'python',
      fileName: 'quantum-link-python-kit.zip',
      prefix: 'quantum-link-python-kit',
    }),
    {
    name: 'quantum-link-deployment-evidence',
    enforce: 'post',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replaceAll('%VITE_COMMIT_SHA%', commit);
      }
    },
    writeBundle(outputOptions, bundle) {
      const directory = outputOptions.dir;
      if (!directory) throw new Error('The deployment evidence plugin requires an output directory.');
      // Hash the final files after every plugin's write, not generateBundle's intermediate chunks.
      const assets = Object.keys(bundle)
        .filter(path => /\.(?:js|css)$/.test(path))
        .map(path => {
          const bytes = readFileSync(resolve(directory, path));
          return {
            path,
            bytes: bytes.length,
            sha256: createHash('sha256').update(bytes).digest('hex'),
            mime: path.endsWith('.css') ? 'text/css' : 'text/javascript'
          };
        });
      writeFileSync(
        resolve(directory, 'deployment.json'),
        JSON.stringify({ schema: 1, commit, assets }, null, 2) + '\n',
      );
    }
  }],
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30000,
    hookTimeout: 30000,
    passWithNoTests: false
  }
});
