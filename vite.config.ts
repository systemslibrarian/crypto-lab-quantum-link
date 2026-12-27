import { createHash } from 'node:crypto';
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
    generateBundle(_options, bundle) {
      const assets = Object.entries(bundle)
        .filter(([path]) => /\.(?:js|css)$/.test(path))
        .map(([path, file]) => {
          const source = file.type === 'chunk' ? file.code : file.source;
          const bytes = typeof source === 'string' ? Buffer.from(source, 'utf8') : Buffer.from(source);
          return {
            path,
            bytes: bytes.length,
            sha256: createHash('sha256').update(bytes).digest('hex'),
            mime: path.endsWith('.css') ? 'text/css' : 'text/javascript'
          };
        });
      this.emitFile({
        type: 'asset',
        fileName: 'deployment.json',
        source: JSON.stringify({ schema: 1, commit, assets }, null, 2) + '\n'
      });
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
