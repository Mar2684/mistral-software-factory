// Lot 10 — onglet Git (F10) : sélecteur de projet, graphe HORIZONTAL pleine largeur (maquette v2),
// liste des commits dessous (sélection persistante par hash), détail commit au clic
// (meta, fichiers A/M/D, diff coloré vert/rouge).

import { esc, fmtDate } from '../format';
import { state } from '../state';
import { callSeq } from '../api';
import { registerView, loadInto, loadIntoEl, preserveScroll } from './shell';
import { computeGraphe, renderGrapheSVG, GrapheCommit, GrapheBranche } from './graphe';

function infoPanel(g: any): string {
  const syn = g.synchro ? `<span class="badge ${g.synchro.ahead === 0 && g.synchro.behind === 0 ? 'ok' : 'warn'}">${esc(g.synchro.label)}</span>` : '<span class="badge info">pas de remote</span>';
  const remote = g.remote ? esc(g.remote) : 'aucun (état local seul — F20)';
  const dernier = g.dernier_commit ? `<span class="mono">${esc(g.dernier_commit.hash)}</span> ${esc(g.dernier_commit.sujet ?? '')}` : '—';
  return `<div class="panel" style="margin-bottom:14px;">
    <div style="display:flex; gap:16px; align-items:center; flex-wrap:wrap; font-size:12px;">
      <span>Branche courante : <b class="mono" style="color:var(--indigo);">${esc(g.branche_courante)}</b></span>
      <span>Synchro origin : ${syn}</span>
      <span>Remote : <span class="mono">${remote}</span></span>
      <span>Fichiers modifiés : <b>${g.fichiers_modifies ?? 0}</b></span>
      <span>Dernier commit : ${dernier}</span>
    </div>
  </div>`;
}

function commitRow(c: GrapheCommit): string {
  const tags = c.tags.length ? ` <span class="tag">${c.tags.map(esc).join(' ')}</span>` : '';
  const merge = c.merge ? ' ⎇' : '';
  return `<div class="commit-row${state.commitSel === c.hash ? ' sel' : ''}" role="button" tabindex="0" data-hash="${esc(c.hash)}" title="${esc(c.sujet)}">
    <span class="mono" style="color:var(--indigo); flex:none;">${esc(c.court)}</span>
    <span class="msg">${esc(c.sujet)}${tags}${merge}</span>
    <span class="meta">${esc(c.auteur ?? '')} · ${esc(fmtDate(c.date ? Date.parse(c.date) : 0))}</span>
  </div>`;
}

function detailHTML(d: any): string {
  const c = d.commit ?? {};
  const tags = (c.tags ?? []).length ? ` <span class="tag">${c.tags.map(esc).join(' ')}</span>` : '';
  const branches = (c.branches ?? []).length ? c.branches.map(esc).join(', ') : '—';
  let add = 0, del = 0;
  let fichiers = '';
  for (const f of d.fichiers ?? []) {
    add += f.add; del += f.del;
    fichiers += `<div class="fichier-line" title="${esc(f.path)}"><span class="st ${esc(f.statut[0])}">${esc(f.statut[0])}</span><span class="p">${esc(f.path)}</span><span class="n">+${f.add} −${f.del}</span></div>`;
  }
  // diff coloré : + vert, - rouge, @@ hunk, diff --git = fichier
  const diffLines = String(d.diff ?? '').split('\n').map((l) => {
    let cls = 'ctx';
    if (l.startsWith('@@')) cls = 'hunk';
    else if (l.startsWith('+++') || l.startsWith('---') || l.startsWith('diff --git') || l.startsWith('index ')) cls = 'file';
    else if (l.startsWith('+')) cls = 'add';
    else if (l.startsWith('-')) cls = 'del';
    return `<div class="dl ${cls}">${esc(l) || ' '}</div>`;
  }).join('');
  return `<h3 style="font-size:13px;">Commit <span class="mono" style="color:var(--indigo);">${esc(c.court)}</span>${tags}</h3>
  <table class="tbl" style="margin-top:8px;">
    <tr><td style="color:var(--muted);">Message</td><td>${esc(c.sujet)}</td></tr>
    <tr><td style="color:var(--muted);">Auteur</td><td>${esc(c.auteur)}</td></tr>
    <tr><td style="color:var(--muted);">Date</td><td>${esc(c.date)}</td></tr>
    <tr><td style="color:var(--muted);">Parents</td><td class="mono">${(c.parents ?? []).map((p: string) => esc(p.slice(0, 7))).join(', ') || '— (racine)'}</td></tr>
    <tr><td style="color:var(--muted);">Branches</td><td class="mono">${branches}</td></tr>
  </table>
  <h2 class="sec">Fichiers modifiés <span class="fstat"><span class="a">+${add}</span> <span class="d">−${del}</span></span></h2>
  <div>${fichiers || '<div class="empty">Aucun fichier.</div>'}</div>
  <h2 class="sec">Diff${d.diff_tronque ? ' (tronqué)' : ''}</h2>
  <div class="diff">${diffLines || '<div class="dl ctx">diff vide</div>'}</div>`;
}

export function renderGit(g: any, detail: any, rootEl?: HTMLElement): void {
  const root = rootEl ?? (document.querySelector('#view-git') as HTMLElement);
  if (!root) return;
  const projet = state.projetGit!;

  let h = `<div class="filters" id="git-projets">`;

  for (const p of state.projetsAvecRepo) {
    h += `<button class="chip${state.projetGit === p ? ' active' : ''}" data-proj="${esc(p)}">${esc(p)}</button>`;
  }
  h += `</div>`;

  if (!g.repo) {
    h += `<div class="panel"><div class="empty">Pas de repo local pour « ${esc(projet)} » (F19).</div></div>`;
    preserveScroll(root, () => {
      root.innerHTML = h;
    });
    bindSelecteurs(root);
    return;
  }

  h += infoPanel(g);

  // graphe horizontal
  const branches: GrapheBranche[] = (g.branches ?? []).map((b: any) => ({ nom: b.nom, courante: !!b.courante }));
  const commits: GrapheCommit[] = g.commits ?? [];
  const gr = computeGraphe(branches, commits);
  h += `<div class="git-wrap"><div>
    <div class="branch-tree" id="branch-tree">${renderGrapheSVG(gr)}</div>
    <div class="legend">
      ${gr.lanes.map((l) => `<span><i style="background:${l.color};"></i>${esc(l.nom)}${l.courante ? ' (courante ★)' : ''}</span>`).join('')}
      <span>chaque ligne horizontale = une branche · ● = commit (hash dessous) · courbe violette pointillée = merge entrant · cercle épais = commit de merge · ◆ violet = tag</span>
    </div>
    <h2 class="sec">Commits (${commits.length})</h2>
    <div class="commit-list" id="commit-list">${commits.map(commitRow).join('') || '<div class="empty">Aucun commit.</div>'}</div>
  </div>
  <div class="commit-detail" id="commit-detail">${detail ? detailHTML(detail) : '<div class="empty">Cliquez un commit.</div>'}</div>
  </div>`;
  preserveScroll(root, () => {
    root.innerHTML = h;
  });

  bindSelecteurs(root);
  root.querySelectorAll('#commit-list .commit-row').forEach((r) => {
    const el = r as HTMLElement;
    el.addEventListener('click', () => onCommitClick(el, root));
    // accessibilité/testabilité (retour goût n°2) : Enter/Space activent la ligne comme un bouton
    el.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        onCommitClick(el, root);
      }
    });
  });
}

/**
 * Clic sur un commit (retour de goût n°1, R3) : pose la sélection, met à jour la classe
 * .sel des lignes, puis appelle UNIQUEMENT fd_commit et ne re-render QUE #commit-detail —
 * pas tout le graphe (anti-flash). onError -> erreur affichée dans #commit-detail.
 */
function onCommitClick(row: HTMLElement, root: HTMLElement): void {
  const hash = row.dataset.hash!;
  state.commitSel = hash;
  root.querySelectorAll('#commit-list .commit-row').forEach((r) => {
    r.classList.toggle('sel', (r as HTMLElement).dataset.hash === hash);
  });
  callSeq(
    'fd_commit',
    { projet: state.projetGit, hash },
    (d) => {
      dernierDetail = d;
      dernierDetailJSON = JSON.stringify(d);
      const cible = root.querySelector('#commit-detail') as HTMLElement | null;
      if (cible && cible.isConnected) cible.innerHTML = detailHTML(d);
    },
    (e) => {
      const cible = root.querySelector('#commit-detail') as HTMLElement | null;
      if (cible && cible.isConnected) {
        cible.innerHTML = `<div class="err">Erreur fd_commit : ${esc(String(e))}</div>`;
      }
    },
  );
}

function bindSelecteurs(root: HTMLElement): void {
  root.querySelectorAll('#git-projets .chip').forEach((b) => {
    b.addEventListener('click', () => {
      state.projetGit = (b as HTMLElement).dataset.proj!;
      loadGit();
    });
  });
}

let dernierGit: any = null;
let dernierGitJSON = '';
let dernierDetail: any = null;
let dernierDetailJSON = '';

/**
 * Charge le détail du commit sélectionné (refresh 5 s) — retour de goût n°1 : si la
 * signature JSON est identique au dernier rendu, on ne re-render RIEN (garde DOM, sélection,
 * scrolls) ; sinon re-render complet via preserveScroll. Une erreur fd_commit n'est plus
 * silencieuse : elle s'affiche dans #commit-detail.
 */
function loadGitDetail(rootEl?: HTMLElement): void {
  if (!state.projetGit || !state.commitSel) {
    if (dernierGit) renderGit(dernierGit, null, rootEl);
    return;
  }
  callSeq(
    'fd_commit',
    { projet: state.projetGit, hash: state.commitSel },
    (d) => {
      const sig = JSON.stringify(d);
      if (sig === dernierDetailJSON && dernierGit) return; // identique -> aucun re-render
      dernierDetailJSON = sig;
      dernierDetail = d;
      if (dernierGit) renderGit(dernierGit, d, rootEl);
    },
    (e) => {
      const root = rootEl ?? (document.querySelector('#view-git') as HTMLElement | null);
      const cible = root?.querySelector('#commit-detail') as HTMLElement | null;
      if (cible && cible.isConnected) {
        cible.innerHTML = `<div class="err">Erreur fd_commit : ${esc(String(e))}</div>`;
      }
    },
  );
}

export function loadGit(rootEl?: HTMLElement): void {
  if (!state.projetGit) return;
  const cible = rootEl ?? (document.querySelector('#view-git') as HTMLElement);
  const loader = rootEl
    ? (cb: (d: any) => void) => loadIntoEl(cible, 'fd_git', { projet: state.projetGit }, cb)
    : (cb: (d: any) => void) => loadInto('git', 'fd_git', { projet: state.projetGit }, cb);
  loader((g) => {
    const sig = JSON.stringify(g);
    const root = cible;
    const selAvant = state.commitSel;
    // sélection persistante par hash (F13 / US3 scénario 5) : si le hash sélectionné n'est plus
    // dans la liste, on resélectionne le 1er commit
    if (state.commitSel && !(g.commits ?? []).some((c: any) => c.hash === state.commitSel)) {
      state.commitSel = (g.commits ?? [])[0]?.hash ?? null;
    }
    if (!state.commitSel && (g.commits ?? []).length) state.commitSel = g.commits[0].hash;
    const selChange = state.commitSel !== selAvant;
    dernierGit = g;
    dernierGitJSON = sig;
    // anti-flash (retour de goût n°1, R1) : données identiques pour CE root + sélection
    // inchangée -> AUCUN re-render (le gros SVG du graphe n'est plus re-parsé au refresh 5 s).
    // La signature est posée sur le root lui-même : la sous-vue d-git du détail projet (F12)
    // a son propre root et n'est jamais skippée à tort.
    if (root.dataset.fdGitSig === sig && !selChange) return;
    root.dataset.fdGitSig = sig;
    if (selChange) {
      dernierDetail = null;
      dernierDetailJSON = '';
    }
    renderGit(g, dernierDetail, rootEl);
    if (state.commitSel) loadGitDetail(rootEl);
  });
}

export function registerGit(): void {
  registerView('git', () => loadGit());
}
