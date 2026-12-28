import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const rootDir = resolve(import.meta.dir, '..');
const distDir = join(rootDir, 'dist');
const distAssetsDir = join(distDir, 'assets');
const publicDir = join(rootDir, 'public');
const stylesDir = join(rootDir, 'src', 'styles');

async function build(): Promise<void> {
  // 1. Clean and prepare dist/
  rmSync(distDir, { recursive: true, force: true });
  mkdirSync(distAssetsDir, { recursive: true });

  // 2. Copy public/* into dist/
  if (existsSync(publicDir)) {
    cpSync(publicDir, distDir, { recursive: true });
  }

  // 3. Bundle main application -> dist/assets/app.js
  const appBuild = await Bun.build({
    entrypoints: [join(rootDir, 'src', 'main.ts')],
    outdir: distAssetsDir,
    naming: 'app.[ext]',
    target: 'browser',
    format: 'esm',
    minify: true,
    sourcemap: 'linked',
  });

  if (!appBuild.success) {
    console.error('App bundle failed:');
    for (const log of appBuild.logs) {
      console.error(log);
    }
    process.exit(1);
  }

  // 4. Bundle AI Web Worker -> dist/assets/ai.worker.js
  const workerBuild = await Bun.build({
    entrypoints: [join(rootDir, 'src', 'engine', 'ai.worker.ts')],
    outdir: distAssetsDir,
    naming: 'ai.worker.[ext]',
    target: 'browser',
    format: 'esm',
    minify: true,
  });

  if (!workerBuild.success) {
    console.error('Worker bundle failed:');
    for (const log of workerBuild.logs) {
      console.error(log);
    }
    process.exit(1);
  }

  // 5. Copy CSS files -> dist/assets/
  const cssFiles = ['tokens.css', 'app.css', 'board.css'];
  for (const file of cssFiles) {
    const srcPath = join(stylesDir, file);
    if (!existsSync(srcPath)) {
      console.error(`Missing stylesheet: ${srcPath}`);
      process.exit(1);
    }
    cpSync(srcPath, join(distAssetsDir, file));
  }

  // 6. Copy index.html -> dist/index.html
  const indexSrc = join(rootDir, 'index.html');
  if (!existsSync(indexSrc)) {
    console.error(`Missing index.html: ${indexSrc}`);
    process.exit(1);
  }
  cpSync(indexSrc, join(distDir, 'index.html'));

  console.log('Build succeeded: dist/ is ready.');
  for (const output of [...appBuild.outputs, ...workerBuild.outputs]) {
    console.log(`  - ${output.path} (${output.size} bytes)`);
  }
}

await build();
