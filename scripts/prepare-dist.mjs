// Copy the folia-major web build (dist) into this shell's dist/ and apply the
// stopgap fixes a Capacitor bundle needs.
//
// Why the fixes exist: folia-sonnet's vite.config.ts has a dedicated
// FOLIA_BUILD_TARGET=capacitor mode (relative base './', PWA plugin off).
// folia-major 0.8.2 does not have that switch yet, so a plain `vite build`
// emits absolute asset paths (/assets/...) and registers a service worker,
// neither of which works well inside a Capacitor WebView. Until the switch
// is ported to folia-major, this script patches the built output:
//   1. rewrites absolute /assets/, /icon, /manifest references in HTML files
//      to relative ./ ones;
//   2. drops the service worker files and the registerSW script so the app
//      never tries to register a SW inside WKWebView.
// This is a stopgap, not a substitute for the real build target. It has NOT
// been verified against a real device build yet (no macOS available locally).
//
// Usage: node scripts/prepare-dist.mjs [sourceDistDir] [targetDistDir]
// Defaults: ../folia-major/dist -> ./dist (relative to this repo's root,
// resolved from the current working directory).

import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = resolve(process.argv[2] ?? join(repoRoot, '..', 'folia-major', 'dist'));
const targetDir = resolve(process.argv[3] ?? join(repoRoot, 'dist'));

if (!existsSync(join(sourceDir, 'index.html'))) {
  console.error(`[prepare-dist] No index.html in source dist: ${sourceDir}`);
  console.error('[prepare-dist] Build folia-major first (npm ci && npx vite build).');
  process.exit(1);
}

rmSync(targetDir, { recursive: true, force: true });
cpSync(sourceDir, targetDir, { recursive: true });

// 1. Absolute -> relative asset references in HTML entry files.
for (const entry of readdirSync(targetDir)) {
  if (!entry.endsWith('.html')) continue;
  const file = join(targetDir, entry);
  const html = readFileSync(file, 'utf8');
  const patched = html
    .replaceAll('"/assets/', '"./assets/')
    .replaceAll("'/assets/", "'./assets/")
    .replaceAll('"/icon.svg"', '"./icon.svg"')
    .replaceAll('"/manifest.webmanifest"', '"./manifest.webmanifest"');
  if (patched !== html) writeFileSync(file, patched);
}

// 2. Remove service worker artefacts; Capacitor serves files locally and a
//    stale SW would fight every update.
for (const name of ['sw.js', 'registerSW.js', 'folia-cover-sw.js']) {
  rmSync(join(targetDir, name), { force: true });
}
for (const entry of readdirSync(targetDir)) {
  if (/^workbox-.*\.js$/.test(entry)) rmSync(join(targetDir, entry), { force: true });
}

console.log(`[prepare-dist] Copied ${sourceDir} -> ${targetDir} and patched entry HTML.`);
