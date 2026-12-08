// Régénère tests/snapshot-real.json depuis la machine réelle :
// `cargo run --release -p fdcore --bin dump` (cache de scan isolé, aucune écriture dans ~/.vibe).
// Les tests front jsdom rejouent ensuite le rendu sur ce snapshot réel (cartouche CI).

import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(racine, 'core', 'target'), { recursive: true });
const r = spawnSync('cargo', ['run', '--manifest-path', 'core/Cargo.toml', '--release', '--bin', 'dump'], {
  cwd: racine,
  encoding: 'utf8',
  env: { ...process.env, FACTORY_CACHE_FILE: join(racine, 'core', 'target', 'dump-cache.json') },
  maxBuffer: 256 * 1024 * 1024,
});
if (r.status !== 0) {
  console.error('[snapshot] ECHEC cargo dump\n' + (r.stderr || ''));
  process.exit(1);
}
// sanity : JSON valide et non vide
JSON.parse(r.stdout);
writeFileSync(join(racine, 'tests', 'snapshot-real.json'), r.stdout);
console.log('[snapshot] tests/snapshot-real.json régénéré (' + (r.stdout.length / 1024).toFixed(0) + ' Ko, snapshot RÉEL)');
process.exit(0);
