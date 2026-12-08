// Tests front jsdom — rejoués sur le SNAPSHOT RÉEL de la machine (tests/snapshot-real.json,
// généré par `npm run snapshot` = `cargo run -p fdcore --bin dump`). Cartouche CI :
// `npm run ci` DOIT échouer si 0 test lancé (« Ran 0 tests » = échec).
//
// Le bundle front est produit par esbuild (src/main.ts -> tests/.build/bundle.mjs), puis
// exécuté dans jsdom avec le mock = snapshot réel. Hors Tauri, le mock sert par définition.

import { buildSync } from 'esbuild';
import { JSDOM } from 'jsdom';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const ici = dirname(fileURLToPath(import.meta.url));
const racine = join(ici, '..');
mkdirSync(join(ici, '.build'), { recursive: true });

// 1) bundle front
buildSync({
  entryPoints: [join(racine, 'src/main.ts')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  outfile: join(ici, '.build/bundle.mjs'),
  logLevel: 'silent',
});

// 2) jsdom
const dom = new JSDOM('<!DOCTYPE html><html lang="fr" data-theme="dark"><body><div id="app"></div></body></html>', {
  url: 'http://localhost:1422/',
  pretendToBeVisual: true,
});
for (const k of ['window', 'document', 'localStorage', 'HTMLElement', 'Element', 'Node', 'CustomEvent', 'MutationObserver', 'getComputedStyle', 'DocumentFragment', 'SVGElement']) {
  globalThis[k] = dom.window[k];
}
try {
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
} catch { /* navigator en getter seul : le bundle front n'en a pas besoin */ }
globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0);
globalThis.window = dom.window;

const snapshot = JSON.parse(readFileSync(join(ici, 'snapshot-real.json'), 'utf8'));

// 3) boot du bundle (mock = snapshot réel, aucun __TAURI__ en jsdom)
await import(pathToFileURL(join(ici, '.build/bundle.mjs')).href);
const fd = dom.window.__fd;
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
await tick(80);

// 4) mini framework de test
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
function assert(cond, msg) {
  if (!cond) throw new Error('assertion échouée: ' + msg);
}
function assertEq(a, b, msg) {
  if (a !== b) throw new Error(`assertion échouée: ${msg} (attendu=${JSON.stringify(b)}, obtenu=${JSON.stringify(a)})`);
}
const $ = (s) => dom.window.document.querySelector(s);
const $$ = (s) => [...dom.window.document.querySelectorAll(s)];
const click = (el) => el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));

// ---------------- F1 sidebar ----------------
test('F1 sidebar fixe : logo + 6 onglets + horloge', () => {
  assert($('#sidebar'), 'sidebar présent');
  assert($('#logo').textContent.includes('factory'), 'logo');
  const labels = $$('#nav button').map((b) => b.textContent.trim());
  assertEq(labels.length, 6, '6 onglets');
  for (const l of ["Vue d'ensemble", 'Sessions', 'Projets', 'Fichiers', 'Git', 'Coûts']) assert(labels.includes(l), 'onglet ' + l);
  assert(/^\d{2}:\d{2}:\d{2}$/.test($('#clock').textContent), 'horloge HH:MM:SS, obtenu=' + $('#clock').textContent);
});

// ---------------- F2 topbar + thème ----------------
test('F2 topbar : titre, pastille, Rafraîchir, toggle thème persisté', () => {
  assertEq($('#view-title').textContent, "Vue d'ensemble", 'titre vue');
  assert($('#updated-pill').textContent.includes('à jour à'), 'pastille');
  assert(/^\d{2}:\d{2}:\d{2}$/.test($('#updated').textContent), 'pastille HH:MM:SS');
  assert($('#btn-refresh'), 'bouton Rafraîchir');
  const btn = $('#btn-theme');
  assertEq(btn.textContent, 'Thème clair', 'thème sombre par défaut -> bouton "Thème clair"');
  click(btn);
  assertEq(dom.window.document.documentElement.dataset.theme, 'light', 'thème clair appliqué');
  assertEq(dom.window.localStorage.getItem('fd-theme'), 'light', 'persisté localStorage');
  click(btn);
  assertEq(dom.window.document.documentElement.dataset.theme, 'dark', 'retour sombre');
  assertEq(dom.window.localStorage.getItem('fd-theme'), 'dark', 'persisté dark');
});

// ---------------- F3 KPI (données réelles) ----------------
test('F3 vue ensemble : 6 KPI avec valeurs du snapshot réel', () => {
  fd.shell.showView('overview');
  return tick().then(() => {
    const kpis = $$('#view-overview .kpi');
    assertEq(kpis.length, 6, '6 KPI');
    const labels = kpis.map((k) => k.querySelector('.label').textContent);
    for (const l of ['Projets factory', 'Sessions actives', 'Goals actifs', 'Commits 7 j', 'Tokens 7 j', 'Dernière livraison']) {
      assert(labels.some((x) => x.includes(l)), 'KPI ' + l + ' présent, labels=' + labels.join('|'));
    }
    const k = snapshot.fd_vue_ensemble.kpis;
    assertEq(kpis[0].querySelector('.value').textContent, String(k.projets), 'KPI projets = réel (' + k.projets + ')');
    assertEq(kpis[1].querySelector('.value').textContent, String(k.sessions_actives), 'KPI sessions actives = réel');
    assertEq(kpis[3].querySelector('.value').textContent, String(k.commits_7j), 'KPI commits 7j = réel');
  });
});

// ---------------- F4 sessions en cours ----------------
test('F4 panneau sessions en cours (réel) + état vide', () => {
  const actives = snapshot.fd_vue_ensemble.sessions_actives;
  const cards = $$('#view-overview .session-card');
  assertEq(cards.length, actives.length, 'cartes sessions actives = réel (' + actives.length + ')');
  assert($$('#view-overview .dot.live').length === actives.length, 'pastille "en cours" sur chaque carte');
  assert($$('#view-overview .tokens').every((t) => /tok$/.test(t.textContent.trim())), 'tokens live affichés');
});

// ---------------- F5 goals ----------------
test('F5 panneau goals actifs (état vide propre si aucun goal)', () => {
  const goals = snapshot.fd_vue_ensemble.goals;
  const panel = $$('#view-overview .panel h3').map((h) => h.textContent);
  assert(panel.includes('Goals actifs'), 'panneau Goals actifs présent');
  if (goals.length === 0) {
    assert($('#view-overview').textContent.includes('Aucun goal actif.'), 'état vide propre');
  } else {
    assertEq($$('#view-overview .goal').length, goals.length, 'goals rendus');
  }
});

// ---------------- F6 cartes projets + navigation détail (US2) ----------------
test('F6 cartes projets cliquables -> détail (US2)', () => {
  const cards = $$('#view-overview .proj-card');
  assertEq(cards.length, snapshot.fd_vue_ensemble.projets.length, 'cartes = projets réels');
  assert(cards[0].querySelector('.badge'), 'badge état');
  assert(cards[0].querySelector('.branch'), 'branche');
  assert(cards[0].querySelector('.prog'), 'progression F');
  click(cards[0]);
  return tick().then(() => {
    assertEq(fd.state.view, 'detail', 'vue détail active');
    assert($('#view-detail').classList.contains('active'), 'section détail visible');
    assertEq($('#crumb-proj').textContent, snapshot.fd_vue_ensemble.projets[0].nom, 'crumb projet');
    // retour
    click($('#crumb-back'));
    return tick().then(() => {
      assertEq(fd.state.view, 'overview', 'retour vue ensemble');
      assertEq(fd.state.detailProjet, snapshot.fd_vue_ensemble.projets[0].nom, 'sélection conservée (US2)');
    });
  });
});

// ---------------- F7 onglet sessions ----------------
test('F7 sessions : filtres actives/récentes/toutes/par projet + détail (tokens MAX, loops)', () => {
  fd.shell.showView('sessions');
  return tick().then(() => {
    const chips = $$('#sess-filters .chip[data-f]').map((c) => c.dataset.f);
    assert(chips.includes('actives') && chips.includes('recentes') && chips.includes('toutes'), 'chips filtres');
    assert($('#sel-projet'), 'select par projet');
    const all = snapshot.fd_sessions.sessions;
    const actives = all.filter((s) => s.active);
    assertEq($$('#view-sessions .session-card').length, actives.length, 'filtre Actives par défaut = réel');
    // Toutes
    click($("#sess-filters .chip[data-f='toutes']"));
    assertEq($$('#view-sessions .session-card').length, all.length, 'Toutes = ' + all.length);
    // par projet
    const sel = $('#sel-projet');
    const p0 = all[0].projet;
    sel.value = p0;
    sel.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    const attendus = all.filter((s) => s.projet === p0).length;
    assertEq($$('#view-sessions .session-card').length, attendus, 'filtre par projet ' + p0);
    // détail au clic
    click($$('#view-sessions .session-card')[0]);
    const txt = $('#sess-detail').textContent;
    assert(txt.includes('Total (MAX)'), 'détail: total MAX');
    assert(txt.includes('Loops'), 'détail: loops');
    assert(txt.includes('Tokens entrée') && txt.includes('Tokens sortie'), 'détail: e/s');
  });
});

// ---------------- F8 onglet projets détaillés ----------------
test('F8 projets : cartes détaillées (branches, tags, remote/synchro, GitHub, livrables, stats)', () => {
  fd.shell.showView('projects');
  return tick().then(() => {
    const cards = $$('#view-projects .proj-card');
    assertEq(cards.length, snapshot.fd_projets.projets.length, 'cartes détaillées = réel');
    const txt = $('#view-projects').textContent;
    assert(txt.includes('branches') || txt.includes('pas de repo local'), 'bloc branches / F19');
    assert(txt.includes('remote'), 'bloc remote');
    const p0 = snapshot.fd_projets.projets.find((p) => p.repo);
    assert(p0, 'au moins un projet avec repo (réel)');
    assert(txt.includes('GitHub') || txt.includes('état local seul'), 'bloc GitHub F20');
    assert(txt.includes('fichiers repo'), 'stats fichiers');
  });
});

// ---------------- F9 onglet fichiers ----------------
test('F9 fichiers : arbo dépliable + aperçu md rendu + bascule Brut + livrables par kind', () => {
  fd.shell.showView('files');
  return tick(60).then(() => {
    assert($('#file-tree'), 'arbo présente');
    const dirs = $$('#file-tree .dir');
    assert(dirs.length > 0, 'dossiers à déplier');
    // déplie le 1er dossier
    click(dirs[0]);
    return tick(60).then(() => {
      const files = $$('#file-tree .file');
      assert(files.length > 0, 'fichiers après dépliage');
      // clique un fichier .md
      const mdFile = files.find((f) => f.dataset.path.toLowerCase().endsWith('.md'));
      assert(mdFile, 'au moins un .md dans le repo réel');
      click(mdFile);
      return tick(60).then(() => {
        const prev = $('#preview');
        assert(prev, 'aperçu présent');
        assert(prev.querySelector('.md') || prev.querySelector('pre'), 'contenu rendu');
        assert(prev.textContent.length > 50, 'contenu non vide');
        const chips = $$('#preview [data-mode]');
        if (chips.length === 2) {
          click(chips[1]); // Brut
          return tick(60).then(() => {
            assert($('#preview pre'), 'mode Brut = <pre>');
            click(chips[0]); // Rendu — chips re-rendus, on re-clique
          });
        }
        // livrables
        const liv = $$('#view-files .liv-item');
        assert(liv.length > 0, 'livrables vault listés');
        assert($$('#view-files .kind').length === liv.length, 'kind par livrable');
        const kinds = new Set($$('#view-files .kind').map((k) => k.textContent));
        assert([...kinds].some((k) => ['cadrage', 'maquette', 'preuve', 'retour', 'autre'].includes(k)), 'kinds valides: ' + [...kinds].join(','));
      });
    });
  });
});

// ---------------- F10 onglet git : graphe horizontal ----------------
test('F10 git : graphe horizontal (lignes = branches), commits, sélection persistante, diff coloré', () => {
  fd.shell.showView('git');
  return tick(80).then(() => {
    const g = snapshot.fd_git[fd.state.projetGit];
    assert($('#branch-tree svg'), 'SVG graphe présent');
    const lines = $$('#branch-tree svg line');
    assertEq(lines.length, g.branches.length, 'une ligne horizontale par branche');
    for (const l of lines) assertEq(l.getAttribute('y1'), l.getAttribute('y2'), 'ligne HORIZONTALE (y1==y2)');
    const dots = $$('#branch-tree svg circle.commit-dot');
    assertEq(dots.length, g.commits.length, 'un point par commit');
    const rows = $$('#commit-list .commit-row');
    assertEq(rows.length, g.commits.length, 'liste commits');
    // retour goût n°2 : lignes de commit accessibles/testables (role=button comme .dir/.file)
    for (const r of rows) {
      assertEq(r.getAttribute('role'), 'button', 'commit-row role=button (retour goût n°2)');
      assertEq(r.getAttribute('tabindex'), '0', 'commit-row tabindex=0 (retour goût n°2)');
    }
    assert($('#branch-tree').className.includes('branch-tree'), 'conteneur scroll horizontal (classe branch-tree, CSS overflow-x:auto)');
    // branche courante ★
    assert($('#branch-tree svg').textContent.includes('★'), 'branche courante ★');
    // sélection d'un commit -> détail avec diff coloré
    click(rows[0]);
    return tick(60).then(() => {
      assert($('#commit-detail .diff'), 'diff affiché');
      const detailTxt = $('#commit-detail').textContent;
      assert(detailTxt.includes('Fichiers modifiés'), 'fichiers A/M/D');
      const adds = $$('#commit-detail .diff .add').length;
      const dels = $$('#commit-detail .diff .del').length;
      const c = snapshot.fd_commit[`${fd.state.projetGit}:${g.commits[0].court}`];
      if (c && (c.diff.includes('\n+') || c.diff.startsWith('+'))) assert(adds > 0, 'ajouts verts');
      // sélection persistante au refresh (US3-5)
      fd.shell.refreshView(false);
      return tick(80).then(() => {
        assertEq(fd.state.commitSel, g.commits[0].hash, 'sélection conservée par hash au refresh');
        assert($(`#commit-list .commit-row[data-hash="${g.commits[0].hash}"]`).classList.contains('sel'), 'ligne resélectionnée');
      });
    });
  });
});

// ---------------- F10 retour goût n°2 : commit-row au clavier (Enter/Espace = clic) ----------------
test('F10 retour goût n°2 : keydown Enter/Espace sur .commit-row déclenche le détail', () => {
  fd.shell.showView('git');
  return tick(80).then(() => {
    const g = snapshot.fd_git[fd.state.projetGit];
    const rows = $$('#commit-list .commit-row');
    assert(rows.length >= 2, 'au moins 2 commits dans le snapshot réel');
    rows[1].dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    return tick(60).then(() => {
      assertEq(fd.state.commitSel, g.commits[1].hash, 'Enter sur .commit-row sélectionne le commit');
      assert($(`#commit-list .commit-row[data-hash="${g.commits[1].hash}"]`).classList.contains('sel'), 'ligne Enter resélectionnée');
      rows[0].dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: ' ', bubbles: true }));
      return tick(60).then(() => {
        assertEq(fd.state.commitSel, g.commits[0].hash, 'Espace sur .commit-row sélectionne le commit');
      });
    });
  });
});

// ---------------- F10 graphe : unité computeGraphe (merge -> courbe) ----------------
test('F10 computeGraphe : merge = courbe violette vers lane différente, lanes horizontales', () => {
  const branches = [
    { nom: 'dev', courante: true },
    { nom: 'main', courante: false },
    { nom: 'feature/x', courante: false },
  ];
  const commits = [
    { hash: 'a1', court: 'a1', parents: [], branches: ['dev'], tags: [], merge: false, sujet: 'init', auteur: 'M', date: '2026-12-01T00:00:00+01:00' },
    { hash: 'b2', court: 'b2', parents: ['a1'], branches: ['feature/x'], tags: [], merge: false, sujet: 'feat', auteur: 'M', date: '2026-12-02T00:00:00+01:00' },
    { hash: 'c3', court: 'c3', parents: ['a1', 'b2'], branches: ['dev'], tags: ['v1.0'], merge: true, sujet: 'merge', auteur: 'M', date: '2026-12-03T00:00:00+01:00' },
  ];
  const gr = fd.graphe.computeGraphe(branches, commits);
  assertEq(gr.lanes.length, 3, '3 lanes');
  assertEq(gr.lanes[0].nom, 'dev', 'courante en lane 0');
  assertEq(gr.merges.length, 1, '1 courbe de merge (b2 lane 2 -> c3 lane 0)');
  const svg = fd.graphe.renderGrapheSVG(gr);
  assert(svg.includes('stroke-dasharray="6 4"'), 'courbe pointillée');
  assert(svg.includes('◆ v1.0'), 'tag ◆ violet');
  assert(svg.includes('★'), 'courante ★');
  // retour de goût n°1 (R2) : la ligne de lane ne traverse plus le texte du nom de branche
  // (x1 >= padL-6) et chaque label de lane a un halo opaque paint-order="stroke"
  const x1s = [...svg.matchAll(/<line x1="(\d+)"/g)].map((m) => Number(m[1]));
  assert(x1s.length >= gr.lanes.length, 'une ligne par lane');
  for (const x of x1s) assert(x >= gr.padL - 6, `ligne de lane x1=${x} >= padL-6=${gr.padL - 6}`);
  const halos = svg.match(/paint-order="stroke" stroke="var\(--bg\)" stroke-width="6"/g) || [];
  assertEq(halos.length, gr.lanes.length, 'chaque <text> de lane a paint-order="stroke" (halo opaque)');
  // perf SC-005 : 500 commits -> calcul < 300 ms
  const gros = Array.from({ length: 500 }, (_, i) => ({
    hash: 'h' + i, court: 'h' + i, parents: i > 0 ? ['h' + (i - 1)] : [], branches: ['dev'], tags: [], merge: false, sujet: 'c' + i, auteur: 'M', date: '2026-12-01T00:00:00+01:00',
  }));
  const t0 = Date.now();
  fd.graphe.computeGraphe(branches, gros);
  const ms = Date.now() - t0;
  assert(ms < 300, `500 commits rendus en ${ms} ms < 300 ms (SC-005)`);
});

// ---------------- retour de goût n°1 : anti-flash (R1/R4) ----------------
test('R1/R4 anti-flash : renderOverview et renderGit ne re-rendent PAS si les données sont identiques', () => {
  fd.shell.showView('overview');
  return tick(60).then(() => {
    const grid = $('#view-overview .kpi-grid');
    assert(grid, 'KPI rendus (overview)');
    grid.setAttribute('data-marqueur', 'conservé');
    fd.shell.refreshView(false); // refresh 5 s simulé, mock = snapshot réel (identique)
    return tick(60).then(() => {
      assert(
        $('#view-overview .kpi-grid') && $('#view-overview .kpi-grid').getAttribute('data-marqueur') === 'conservé',
        'overview : aucun re-render si JSON identique (le scroll de #content est donc conservé)',
      );
      fd.shell.showView('git');
      return tick(100).then(() => {
        const tree = $('#view-git #branch-tree');
        assert(tree, 'graphe rendu (git)');
        tree.setAttribute('data-marqueur', 'conservé');
        fd.shell.refreshView(false);
        return tick(100).then(() => {
          assert(
            $('#view-git #branch-tree') && $('#view-git #branch-tree').getAttribute('data-marqueur') === 'conservé',
            'git : aucun re-render si JSON identique (plus de flash noir au refresh 5 s)',
          );
          // et un changement de données re-render bien (marqueur parti)
          fd.api.setMock({ ...snapshot, fd_git: { ...snapshot.fd_git, [fd.state.projetGit]: { ...snapshot.fd_git[fd.state.projetGit], branche_courante: 'branche-changee-pour-test' } } });
          fd.shell.refreshView(false);
          return tick(100).then(() => {
            assert(!$('#view-git #branch-tree') || $('#view-git #branch-tree').getAttribute('data-marqueur') !== 'conservé', 'git : re-render bien si les données changent');
            fd.api.setMock(snapshot);
          });
        });
      });
    });
  });
});

// ---------------- R4 preserveScroll : scrolls conservés au re-render ----------------
test('R4 preserveScroll : scrollTop de #content + descendants scrollables conservés quand innerHTML est remplacé', async () => {
  const proto = dom.window.HTMLElement.prototype;
  Object.defineProperty(proto, 'scrollHeight', {
    configurable: true,
    get() { return this.id === 'sc' ? 500 : this.id === 'content' ? 900 : 0; },
  });
  Object.defineProperty(proto, 'clientHeight', {
    configurable: true,
    get() { return this.id === 'sc' ? 50 : this.id === 'content' ? 600 : 0; },
  });
  try {
    fd.shell.showView('overview');
    await tick(60);
    const root = $('#view-overview');
    root.innerHTML = '<div id="sc"><div>contenu haut</div></div>';
    const content = $('#content');
    content.scrollTop = 321;
    const sc = $('#sc');
    sc.scrollTop = 123;
    sc.scrollLeft = 7;
    let renders = 0;
    fd.shell.preserveScroll(root, () => {
      renders++;
      root.innerHTML = '<div id="sc"><div>contenu rechargé</div></div>'; // re-render complet
    });
    assertEq(renders, 1, 'le render a bien été exécuté');
    const sc2 = $('#sc');
    assertEq(content.scrollTop, 321, 'scrollTop de #content restauré après re-render');
    assert(sc2 && sc2 !== sc, 'le descendant a été remplacé par le re-render');
    assertEq(sc2.scrollTop, 123, 'scrollTop du descendant scrollable restauré (par position)');
    assertEq(sc2.scrollLeft, 7, 'scrollLeft du descendant restauré');
    // sans scrollable : aucun crash
    fd.shell.preserveScroll(root, () => { root.innerHTML = '<div>z</div>'; });
    assertEq($('#view-overview').textContent, 'z', 're-render simple OK');
  } finally {
    delete proto.scrollHeight;
    delete proto.clientHeight;
  }
  // restaure la vue d'ensemble réelle pour les tests suivants (force le re-render via
  // une signature modifiée, puis remet le snapshot réel)
  fd.api.setMock({ ...snapshot, fd_vue_ensemble: { ...snapshot.fd_vue_ensemble, maj_ms: snapshot.fd_vue_ensemble.maj_ms + 1 } });
  fd.shell.refreshView(false);
  await tick(60);
  fd.api.setMock(snapshot);
  fd.shell.refreshView(false);
  await tick(60);
  assertEq($$('#view-overview .kpi').length, 6, 'overview restaurée (6 KPI) après le test preserveScroll');
});

// ---------------- F11 coûts ----------------
test('F11 coûts : 7 barres + tableau par projet (règle MAX, pas d EUR)', () => {
  fd.shell.showView('costs');
  return tick().then(() => {
    assertEq($$('#cost-bars .bar-col').length, 7, '7 barres (7 derniers jours)');
    const rows = $$('#view-costs .tbl tbody tr, #view-costs .tbl tr').filter((r) => r.querySelector('td'));
    assert(rows.length >= 1, 'tableau par projet rempli');
    const txt = $('#view-costs').textContent;
    assert(txt.includes('règle MAX') && !txt.includes('€'), 'règle MAX affichée, pas d' + '€');
    const tot = snapshot.fd_couts.total_7j;
    assert(txt.includes(String(tot).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')) || tot === 0, 'total 7 j réel affiché');
  });
});

// ---------------- F12 détail projet : 6 sous-onglets ----------------
test('F12 détail projet : 6 sous-onglets, historique timeline, métriques', () => {
  fd.shell.showView('overview');
  return tick().then(() => {
    click($$('#view-overview .proj-card')[0]);
    return tick(80).then(() => {
      const subs = $$('#subnav button').map((b) => b.dataset.sub);
      assertEq(subs.length, 6, '6 sous-onglets');
      for (const s of ['d-overview', 'd-sessions', 'd-files', 'd-git', 'd-history', 'd-metrics']) assert(subs.includes(s), 'sous-onglet ' + s);
      // KPI projet + etat.md rendu
      assertEq($$('#sub-d-overview .kpi').length, 6, '6 KPI projet');
      assert($('#sub-d-overview .md') || $('#sub-d-overview .panel').textContent.length > 0, 'etat.md rendu');
      // historique
      click($("#subnav button[data-sub='d-history']"));
      assert($('#sub-d-history').classList.contains('active'), 'sous-vue historique active');
      const tl = $$('#sub-d-history .tl-item');
      const det = snapshot.fd_detail[fd.state.detailProjet];
      assertEq(tl.length, det.historique.length, 'timeline = historique réel (' + det.historique.length + ')');
      assert($$('#sub-d-history .tl-item.git').length + $$('#sub-d-history .tl-item.liv').length > 0, 'types git/liv');
      // métriques
      click($("#subnav button[data-sub='d-metrics']"));
      assertEq($$('#sub-d-metrics .kpi').length, 4, '4 cartes métriques');
      // sessions du projet
      click($("#subnav button[data-sub='d-sessions']"));
      assertEq($$('#sub-d-sessions .session-card').length, det.sessions.length, 'sessions du projet');
    });
  });
});

// ---------------- F13 dernier appel gagne PAR COMMANDE ----------------
test('F13 séquencement async PAR COMMANDE : dernier appel gagne par ressource (succès ET erreur)', async () => {
  fd.api.resetSeq();
  let renduA = false, renduB = false, errA = false;
  // (a) MÊME commande, la lente lancée avant : seule la rapide rend (succès)
  fd.api.setMock({
    fd_sessions: new Promise((res) => setTimeout(() => res({ sessions: [] }), 50)),
  });
  fd.api.callSeq('fd_sessions', undefined, () => { renduA = true; }, () => { errA = true; });
  fd.api.callSeq('fd_sessions', undefined, () => { renduB = true; }, () => { errA = true; });
  await tick(120);
  assert(!renduA && renduB, '(a) même commande : la réponse tardive de la lente ne rend pas, la rapide oui');
  assert(!errA, '(a) pas d erreur tardive rendue (même commande)');
  // (b) commandes DIFFÉRENTES : les deux rendent, même si la 1re est lente —
  // un refresh fd_git ne doit plus annuler la réponse d'un clic fd_commit (R3a)
  fd.api.resetSeq();
  let renduCommit = false, renduGit = false;
  fd.api.setMock({
    fd_commit: new Promise((res) => setTimeout(() => res({ commit: {} }), 50)),
    fd_git: { branches: [], commits: [] },
  });
  fd.api.callSeq('fd_commit', undefined, () => { renduCommit = true; });
  fd.api.callSeq('fd_git', undefined, () => { renduGit = true; });
  await tick(120);
  assert(renduCommit && renduGit, '(b) commandes différentes : les deux rendent (pas de compteur global)');
  // (c) erreur tardive ignorée (même commande), erreur rapide rendue
  fd.api.resetSeq();
  let errLent = false, errRapide = false;
  fd.api.setMock({
    fd_sessions: Promise.reject(new Error('boom lent')),
  });
  fd.api.callSeq('fd_sessions', undefined, () => {}, () => { errLent = true; });
  fd.api.callSeq('fd_sessions', undefined, () => {}, () => { errRapide = true; });
  await tick(60);
  assert(!errLent && errRapide, '(c) même commande : erreur tardive ignorée, erreur rapide rendue');
  // (d) deux commandes différentes en erreur : les deux rendent leur erreur
  fd.api.resetSeq();
  let e1 = false, e2 = false;
  fd.api.callSeq('fd_sessions', undefined, () => {}, () => { e1 = true; });
  fd.api.callSeq('fd_couts', undefined, () => {}, () => { e2 = true; });
  await tick(60);
  assert(e1 && e2, '(d) commandes différentes : les deux erreurs rendues');
  // remet le mock réel
  fd.api.setMock(snapshot);
  fd.api.resetSeq();
});

// ---------------- F17/F18 : zéro emoji + anti-débordement (source) ----------------
test('F17 zéro emoji dans les sources UI + F18 règles anti-débordement dans styles.css', () => {
  const fs = ['src/main.ts', 'src/format.ts', 'src/api.ts', 'src/state.ts'];
  for (const f of fs) {
    const src = readFileSync(join(racine, f), 'utf8');
    assert(!/[\u{1F300}-\u{1FAFF}\u{2700}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u.test(src), 'pas d emoji dans ' + f);
  }
  for (const f of ['src/ui/shell.ts', 'src/ui/overview.ts', 'src/ui/sessions.ts', 'src/ui/projects.ts', 'src/ui/files.ts', 'src/ui/git.ts', 'src/ui/costs.ts', 'src/ui/detail.ts', 'src/ui/graphe.ts']) {
    const src = readFileSync(join(racine, f), 'utf8');
    assert(!/[\u{1F300}-\u{1FAFF}\u{2700}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u.test(src), 'pas d emoji dans ' + f);
  }
  const css = readFileSync(join(racine, 'src/styles.css'), 'utf8');
  assert(/#app\{[^}]*overflow:hidden/.test(css), 'conteneur pleine hauteur overflow hidden (F18 : seul #content scrolle)');
  assert(/#content\{[^}]*overflow-y:auto/.test(css), '#content scrolle en vertical (F18)');
  assert(/@media \(max-width:1100px\)\{\.kpi-grid\{grid-template-columns:repeat\(3,1fr\)/.test(css), 'grille KPI 6->3 @1100px (F18)');
  assert(/\.branch-tree\{[^}]*overflow-x:auto/.test(css), 'graphe git scroll horizontal (F18/US3-2)');
  assert(/\.commit-list\{[^}]*overflow-y:auto/.test(css), 'liste commits scroll interne (F18)');
  assert(/text-overflow:ellipsis/.test(css), 'ellipses (F18)');
  // retour goût n°2 : clamp des grids (minmax(0,...)) pour que la colonne détail/aperçu reste visible
  assert(/\.git-wrap\{[^}]*grid-template-columns:minmax\(0,1fr\) 380px/.test(css), 'git-wrap clampé minmax(0,1fr) 380px — panneau détail toujours à l\'écran (retour goût n°2)');
  assert(/\.git-wrap>div:first-child\{min-width:0;\}/.test(css), 'git-wrap 1re colonne min-width:0 (retour goût n°2)');
  assert(/\.split\{[^}]*grid-template-columns:minmax\(0,300px\) minmax\(0,1fr\)/.test(css), 'split clampé minmax(0,300px) minmax(0,1fr) (retour goût n°2)');
  assert(/\.split>\*\{min-width:0;\}/.test(css), 'split enfants min-width:0 (retour goût n°2)');
});

// ---------------- F9/SC-006 : rendu markdown < 100 ms (500 lignes) + XSS ----------------
test('F9 md : 500 lignes < 100 ms (SC-006) et DOMPurify neutralise le XSS', () => {
  const ligne = '# Titre\n\n- item **gras** `code`\n\n> citation\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```ts\nconst x = 1;\n```\n\n';
  const doc = ligne.repeat(70); // ~500 lignes
  const t0 = Date.now();
  const html = fd.renderMarkdown(doc);
  const ms = Date.now() - t0;
  assert(ms < 100, `500 lignes rendues en ${ms} ms < 100 ms`);
  assert(html.includes('<h1>') && html.includes('<table') && html.includes('<blockquote'), 'titres/listes/tableaux/blockquote rendus');
  const xss = fd.renderMarkdown('<img src=x onerror=alert(1)> <script>alert(2)</script> [c](javascript:alert(3))');
  assert(!xss.includes('onerror') && !xss.includes('<script') && !xss.includes('javascript:'), 'XSS neutralisé: ' + xss);
});

// ---------------- US1 : vue ensemble affichée au boot ----------------
test('US1 : au boot, vue ensemble avec KPI + pastille (mock réel)', () => {
  fd.shell.showView('overview');
  assert($('#view-overview').classList.contains('active'), 'vue overview active au boot');
  assertEq($$('#view-overview .kpi').length, 6, '6 KPI au boot');
  assert(/à jour à/.test($('#updated-pill').textContent), 'pastille « à jour à HH:MM:SS »');
});

// ---------------- exécution ----------------
let ok = 0, ko = 0;
const echecs = [];
for (const t of tests) {
  try {
    await t.fn();
    ok++;
    console.log('ok   - ' + t.name);
  } catch (e) {
    ko++;
    echecs.push(t.name + ' :: ' + e.message);
    console.log('FAIL - ' + t.name + ' :: ' + e.message);
  }
}
console.log(`\nRan ${tests.length} tests — ${ok} passed, ${ko} failed`);
if (tests.length === 0) {
  console.error('ECHEC CI : 0 test lancé (« Ran 0 tests » = échec)');
  process.exit(1);
}
if (ko > 0) {
  console.error('ECHEC CI : ' + ko + ' test(s) en échec');
  process.exit(1);
}
console.log('CI front OK');
process.exit(0); // les setInterval du shell (horloge/refresh) gardent la boucle vivante
