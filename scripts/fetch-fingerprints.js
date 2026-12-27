import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WEBAPPANALYZER_COMMIT = '7dba7bf3e8b4f25c6a5b4b2c9f5e7a0e73e6a1bf';
const BASE = `https://raw.githubusercontent.com/enthec/webappanalyzer/${WEBAPPANALYZER_COMMIT}/src`;
const TECHNOLOGY_FILES = ['_', ...'abcdefghijklmnopqrstuvwxyz'].map((letter) => `technologies/${letter}.json`);
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'fingerprints');

async function download(path) {
  const response = await fetch(`${BASE}/${path}`);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  const target = join(outDir, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, await response.text());
}

await Promise.all(['categories.json', ...TECHNOLOGY_FILES].map(download));
console.log(`Fingerprints from enthec/webappanalyzer@${WEBAPPANALYZER_COMMIT.slice(0, 7)} saved to ${outDir}`);
