import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { foxArtwork } from './policy.cjs';
import { CORE_FILES } from './update-manager.cjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const marker = '/* fox-artwork-release */ null';

// Keep full-resolution art separate while pinning the exact file inside the
// signed core. Old 0.1.2+ bootstraps still see eight files.
export async function coreBytes(name) {
  if (!CORE_FILES.includes(name)) throw Error('Unknown companion core file');
  if (name === 'offline.css') return fs.readFile(path.join(root, '../jane-companion.css'));
  if (name === 'icon.png') return fs.readFile(path.join(root, '../apple-touch-icon.png'));
  const bytes = await fs.readFile(path.join(root, name));
  if (name !== 'main.cjs') return bytes;
  const packBytes = await fs.readFile(path.join(root, 'fox-artwork-v1.json'));
  const pack = JSON.parse(packBytes);
  const manifest = JSON.parse(await fs.readFile(path.join(root, 'artwork-manifest.json'), 'utf8'));
  if (!foxArtwork(manifest, pack) || packBytes.length > 4 * 1024 * 1024) throw Error('Incomplete or invalid fox artwork pack');
  const release = { format: 'jane-fox-release-v1', bytes: packBytes.length, sha256: crypto.createHash('sha256').update(packBytes).digest('hex') };
  const source = bytes.toString('utf8');
  if (source.split(marker).length !== 2) throw Error('Missing fox artwork injection marker');
  return Buffer.from(source.replace(marker, JSON.stringify(release)), 'utf8');
}

export async function prepareCore(destination) {
  await fs.mkdir(destination, { recursive: true });
  for (const name of CORE_FILES) await fs.writeFile(path.join(destination, name), await coreBytes(name));
}
