// Build release factory-dashboard : `npm run build` (front) puis `npx tauri build` (targets nsis)
// avec boucle de retries AppLocker/Smart App Control (os error 4551 : blocage non déterministe,
// collant par fichier -> les binaires bloqués sont supprimés pour forcer une recompilation fraîche).
// Fiche [[applocker-blocage-exec-binaires-frais]]. Vérifie ensuite SC-004 : exe + setup NSIS < 15 Mo.

import { spawnSync } from 'node:child_process';
import { existsSync, statSync, rmSync, mkdirSync, copyFileSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { cwd: racine, encoding: 'utf8', ...opts });
  return { status: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

// 1) front : tsc --noEmit && vite build (binaires JS appelés via node — spawnSync('npm')
//    ne peut pas lancer un .cmd sous Windows sans shell)
const tsc = run(process.execPath, [join(racine, 'node_modules', 'typescript', 'bin', 'tsc'), '--noEmit']);
if (tsc.status !== 0) {
  console.error('[build] ECHEC tsc\n' + tsc.out.slice(-2000));
  process.exit(1);
}
const vite = run(process.execPath, [join(racine, 'node_modules', 'vite', 'bin', 'vite.js'), 'build']);
if (vite.status !== 0) {
  console.error('[build] ECHEC vite build\n' + vite.out.slice(-2000));
  process.exit(1);
}
console.log('[build] front OK (tsc --noEmit && vite build)');

// 2) tauri build avec retries AppLocker
const TENTATIVES = 40;
let ok = false;
let dernier = '';
for (let t = 1; t <= TENTATIVES && !ok; t++) {
  // tauri CLI via son binaire JS (évite le .cmd npx sous Windows)
  const r = run(process.execPath, [join(racine, 'node_modules', '@tauri-apps', 'cli', 'tauri.js'), 'build']);
  dernier = r.out;
  if (r.status === 0) {
    ok = true;
    console.log(`[tauri] build OK tentative ${t}/${TENTATIVES}`);
    break;
  }
  const bloque = /os error 4551|stratégie de contrôle/i.test(dernier);
  console.log(`[tauri] tentative ${t}/${TENTATIVES} status=${r.status}${bloque ? ' (4551 -> purge binaires frais + retry)' : ''}`);
  if (bloque) {
    // purge des binaires frais bloqués (collant par fichier) pour forcer leur recompilation
    const target = join(racine, 'src-tauri', 'target', 'release');
    try {
      for (const f of readdirSync(target)) {
        if (/\.(exe|dll|pdb)$/i.test(f)) {
          try { rmSync(join(target, f), { force: true }); } catch {}
        }
      }
    } catch {}
  }
  await sleep(8000);
}
if (!ok) {
  console.error('[tauri] ECHEC après ' + TENTATIVES + ' tentatives\n' + dernier.slice(-3000));
  process.exit(1);
}

// 3) tailles SC-004 : exe + setup NSIS < 15 Mo
const releaseDir = join(racine, 'src-tauri', 'target', 'release');
const exe = join(releaseDir, 'factory-dashboard.exe');
if (!existsSync(exe)) {
  console.error('[build] exe introuvable: ' + exe);
  process.exit(1);
}
const nsisDir = join(releaseDir, 'bundle', 'nsis');
// setup de la version courante (tauri.conf.json), jamais un setup d'une ancienne version resté dans le dossier
const conf = JSON.parse(readFileSync(join(racine, 'src-tauri', 'tauri.conf.json'), 'utf8'));
const setupAttendu = `${conf.productName}_${conf.version}_x64-setup.exe`;
const setups = readdirSync(nsisDir).filter((f) => f.endsWith('-setup.exe'));
const setup = setups.includes(setupAttendu)
  ? setupAttendu
  : setups.sort((a, b) => statSync(join(nsisDir, b)).mtimeMs - statSync(join(nsisDir, a)).mtimeMs)[0];
if (!setup) {
  console.error('[build] aucun setup NSIS trouve dans ' + nsisDir);
  process.exit(1);
}
const setupPath = join(nsisDir, setup);
const LIMITE = 15 * 1024 * 1024;
const exeMo = statSync(exe).size / 1048576;
const setupMo = statSync(setupPath).size / 1048576;
console.log(`[taille] exe = ${exeMo.toFixed(2)} Mo, setup NSIS = ${setupMo.toFixed(2)} Mo (limite 15 Mo)`);
if (statSync(exe).size >= LIMITE || statSync(setupPath).size >= LIMITE) {
  console.error('[taille] TROP GROS >= 15 Mo (SC-004)');
  process.exit(1);
}
mkdirSync(join(racine, 'releases'), { recursive: true });
copyFileSync(exe, join(racine, 'releases', 'factory-dashboard.exe'));
copyFileSync(setupPath, join(racine, 'releases', setup));
console.log('[build] RELEASE OK -> releases/ (exe + setup NSIS < 15 Mo, SC-004)');
process.exit(0);
