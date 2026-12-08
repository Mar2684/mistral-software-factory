// CI factory-dashboard (cartouche cadrage) :
//   1. cargo test sur le crate core 100 % std (mini-JSON, scan, git, github) — avec retries
//      AppLocker/Smart App Control (os error 4551) : plusieurs CARGO_TARGET_DIR candidats,
//      jusqu'à 10 tentatives avec pauses ; ECHEC si 0 test exécuté.
//   2. tsc --noEmit (front strict)
//   3. tests front jsdom rejoués sur le snapshot réel — ECHEC si « Ran 0 tests ».
// `npm run ci` échoue (exit != 0) si une étape échoue ou si 0 test a tourné.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { cwd: racine, encoding: 'utf8', ...opts });
  return { status: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

// ---------- 1. cargo test (crate core std) avec retries AppLocker ----------
async function cargoTestCore() {
  const candidats = [];
  for (let i = 0; i < 3; i++) candidats.push(mkdtempSync(join(tmpdir(), 'fd-cargo-ci-')));
  const tentatives = 10;
  let dernier = '';
  let testsLances = 0;
  for (let t = 1; t <= tentatives; t++) {
    const targetDir = candidats[(t - 1) % candidats.length];
    const r = run('cargo', ['test', '--manifest-path', 'core/Cargo.toml', '--', '--test-threads=4'], {
      env: { ...process.env, CARGO_TARGET_DIR: targetDir },
    });
    dernier = r.out;
    const m = dernier.match(/test result: ok\. (\d+) passed;/g) || [];
    testsLances = m.reduce((a, s) => a + parseInt(s.match(/(\d+) passed/)[1], 10), 0);
    if (r.status === 0 && testsLances > 0) {
      console.log(`[cargo] tentative ${t}/${tentatives} : ${testsLances} tests OK (target ${targetDir})`);
      for (const c of candidats) { try { rmSync(c, { recursive: true, force: true }); } catch {} }
      return true;
    }
    const bloque = /os error 4551|stratégie de contrôle d'application/i.test(dernier);
    console.log(`[cargo] tentative ${t}/${tentatives} status=${r.status} tests=${testsLances}${bloque ? ' (os error 4551 AppLocker — retry)' : ''}`);
    await sleep(4000 + t * 500);
  }
  console.error('[cargo] ECHEC après ' + tentatives + ' tentatives. 0 test exécuté = échec CI.');
  console.error(dernier.slice(-3000));
  return false;
}

// ---------- 2. tsc ----------
function tsc() {
  // npx est un .cmd sous Windows : on appelle le binaire JS de typescript directement
  const r = run(process.execPath, [join(racine, 'node_modules', 'typescript', 'bin', 'tsc'), '--noEmit']);
  if (r.status !== 0) {
    console.error('[tsc] ECHEC\n' + r.out.slice(-3000));
    return false;
  }
  console.log('[tsc] OK');
  return true;
}

// ---------- 3. tests front jsdom sur snapshot réel ----------
function frontTests() {
  const r = run('node', ['tests/run-tests.mjs']);
  console.log(r.out.trim().split('\n').slice(-6).join('\n'));
  if (r.status !== 0 || !/Ran (\d+) tests — \d+ passed, 0 failed/.test(r.out)) {
    console.error('[front] ECHEC (0 test ou failures)');
    return false;
  }
  const m = r.out.match(/Ran (\d+) tests — (\d+) passed, (\d+) failed/);
  if (!m || parseInt(m[1], 10) === 0 || parseInt(m[3], 10) !== 0) {
    console.error('[front] ECHEC : Ran 0 tests = échec CI');
    return false;
  }
  console.log(`[front] OK : Ran ${m[1]} tests, ${m[2]} passed, 0 failed (snapshot réel)`);
  return true;
}

const a = await cargoTestCore();
const b = tsc();
const c = frontTests();
if (a && b && c) {
  console.log('\nCI factory-dashboard : VERTE (cargo core + tsc + front jsdom réel)');
  process.exit(0);
} else {
  console.error('\nCI factory-dashboard : ROUGE');
  process.exit(1);
}
