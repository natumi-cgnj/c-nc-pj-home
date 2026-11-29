import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { foxArtwork, verifiedFoxArtwork, companionLayout } from '../policy.cjs';
import { coreBytes } from '../prepare-core.mjs';
import { verifyBundle, CORE_FILES, LIMIT } from '../update-manager.cjs';

const manifest = JSON.parse(fs.readFileSync(new URL('../artwork-manifest.json', import.meta.url)));
const bytes = fs.readFileSync(new URL('../fox-artwork-v1.json', import.meta.url));
const release = { format: 'jane-fox-release-v1', bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex') };

test('each original state has one verified fox image without changing the logical state map', () => {
  const pack = foxArtwork(manifest, JSON.parse(bytes)), verified = verifiedFoxArtwork(manifest, bytes, release);
  assert.equal(pack.size, 25); assert.equal(verified.size, 25);
  assert.deepEqual([...pack.keys()], manifest.images.map(x => x.id));
  assert.equal(verifiedFoxArtwork(manifest, Buffer.concat([bytes, Buffer.of(0)]), release), null);
  for (const art of pack.values()) {
    assert.ok(art.width > 0 && art.height > 0 && art.mime === 'image/webp');
    for (const extent of [220, 320, 440]) {
      const area = { x: -1920, y: 0, width: 1920, height: 1080 };
      for (const anchor of [{ x: -1920, y: 800 }, { x: 0, y: 800 }]) {
        const placed = companionLayout(art, extent, anchor, area, { conversation: true });
        const x = placed.bounds.x + placed.view.art.x;
        assert.ok(x >= area.x - 1 && x + placed.view.art.width <= area.x + area.width + 1);
        assert.ok(placed.view.art.height > 0);
      }
    }
  }
});

test('the released eight-file update is valid for an existing 0.1.2 Windows shell and pins the fox pack', async () => {
  const feed = JSON.parse(fs.readFileSync(new URL('../../desktop-companion-update.json', import.meta.url)));
  const key = fs.readFileSync(new URL('../update-public-key.pem', import.meta.url));
  assert.ok(JSON.stringify(feed).length < LIMIT);
  const verified = verifyBundle(feed, key, '0.1.2');
  assert.equal(verified.version, '0.1.12'); assert.equal(verified.files.size, CORE_FILES.length);
  for (const name of CORE_FILES) assert.ok(verified.files.get(name).equals(await coreBytes(name)), name);
  const main = verified.files.get('main.cjs').toString('utf8');
  assert.ok(main.includes(JSON.stringify(release)));
});
