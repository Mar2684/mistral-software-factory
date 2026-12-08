// Lot 6 — shell frontend : sidebar fixe (F1), topbar (F2), routeur, refresh auto 5 s + manuel
// (F13), thème sombre par défaut persisté localStorage (F17), anti-débordement (F18 :
// body overflow hidden, seul #content scrolle en vertical — posé dans styles.css).

import { fmtHeure } from '../format';
import { callSeq } from '../api';
import { state } from '../state';

export const TITLES: Record<string, string> = {
  overview: "Vue d'ensemble",
  sessions: 'Sessions Vibe',
  projects: 'Projets factory',
  files: 'Fichiers créés',
  git: 'Git — branches & commits',
  costs: 'Coûts (tokens)',
  detail: 'Détail projet',
};

const NAV: { id: string; label: string; svg: string }[] = [
  {
    id: 'overview',
    label: "Vue d'ensemble",
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
  },
  {
    id: 'sessions',
    label: 'Sessions',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>',
  },
  {
    id: 'projects',
    label: 'Projets',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  },
  {
    id: 'files',
    label: 'Fichiers',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>',
  },
  {
    id: 'git',
    label: 'Git',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="8" r="2.5"/><path d="M6 8.5v7M18 10.5c0 4-6 3-9.5 5"/></svg>',
  },
  {
    id: 'costs',
    label: 'Coûts',
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20M17 6H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6"/></svg>',
  },
];

/** Chargeurs par vue — enregistrés par les modules de vues (main.ts les importe). */
export const viewLoaders: Record<string, () => void> = {};

export function registerView(name: string, loader: () => void): void {
  viewLoaders[name] = loader;
}

let els: {
  nav: HTMLElement;
  clock: HTMLElement;
  viewTitle: HTMLElement;
  updated: HTMLElement;
  content: HTMLElement;
  themeBtn: HTMLButtonElement;
} | null = null;

export function buildShell(root: HTMLElement): void {
  root.innerHTML = `
<div id="sidebar">
  <div id="logo">factory<span>-dashboard</span><small>aperçu temps réel des projets</small></div>
  <nav id="nav">${NAV.map((n) => `<button data-view="${n.id}">${n.svg}${n.label}</button>`).join('')}</nav>
  <div id="clock">--:--:--</div>
</div>
<div id="main">
  <div id="topbar">
    <span id="view-title">${TITLES.overview}</span>
    <span id="updated-pill">à jour à <b id="updated">--:--:--</b></span>
    <button class="btn" id="btn-refresh" title="Rafraîchir maintenant">Rafraîchir</button>
    <button class="btn" id="btn-theme">Thème clair</button>
  </div>
  <div id="content">
    <section class="view" id="view-overview"></section>
    <section class="view" id="view-sessions"></section>
    <section class="view" id="view-projects"></section>
    <section class="view" id="view-files"></section>
    <section class="view" id="view-git"></section>
    <section class="view" id="view-costs"></section>
    <section class="view" id="view-detail"></section>
  </div>
</div>`;

  const $ = (s: string) => root.querySelector(s) as HTMLElement;
  els = {
    nav: $('#nav')!,
    clock: $('#clock')!,
    viewTitle: $('#view-title')!,
    updated: $('#updated')!,
    content: $('#content')!,
    themeBtn: $('#btn-theme') as HTMLButtonElement,
  };

  // navigation
  els.nav.querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => showView((b as HTMLButtonElement).dataset.view!));
  });

  // horloge sidebar (1 s)
  const tick = () => {
    els!.clock.textContent = fmtHeure(new Date());
  };
  tick();
  setInterval(tick, 1000);

  // thème (F17) : sombre par défaut, persisté localStorage
  const saved = localStorage.getItem('fd-theme');
  if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
  else document.documentElement.dataset.theme = 'dark';
  syncThemeBtn();
  els.themeBtn.addEventListener('click', () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    localStorage.setItem('fd-theme', t);
    syncThemeBtn();
  });

  // refresh manuel (F13)
  $('#btn-refresh')!.addEventListener('click', () => refreshView(true));

  // refresh auto 5 s (F13 / SC-002)
  setInterval(() => refreshView(false), 5000);

  showView('overview');
}

function syncThemeBtn(): void {
  if (!els) return;
  els.themeBtn.textContent = document.documentElement.dataset.theme === 'dark' ? 'Thème clair' : 'Thème sombre';
}

export function showView(name: string): void {
  state.view = name;
  if (!els) return;
  els.content.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  const target = els.content.querySelector('#view-' + name);
  if (target) target.classList.add('active');
  els.nav.querySelectorAll('button').forEach((b) =>
    b.classList.toggle('active', (b as HTMLButtonElement).dataset.view === name),
  );
  els.viewTitle.textContent = TITLES[name] || name;
  refreshView(false);
}

/** Recharge la vue courante (dernier appel gagne) et met à jour la pastille HH:MM:SS. */
export function refreshView(manual: boolean): void {
  if (!els) return;
  const loader = viewLoaders[state.view];
  if (loader) loader();
  els.updated.textContent = fmtHeure(new Date());
  if (manual) {
    /* le bouton a aussi un feedback visuel via la pastille */
  }
}

/**
 * Exécute `render()` (typiquement `root.innerHTML = h`) en préservant les positions de
 * scroll : avant render, on sauve le scrollTop de #content (seul conteneur scrollable
 * global, F18) et le scrollTop/scrollLeft de chaque descendant scrollable de `root`
 * (scrollHeight > clientHeight + 4 ou scrollWidth > clientWidth + 4), indexés par position
 * dans la liste ; après render, on les réapplique dans le même ordre (retour de goût n°1 :
 * plus de remontée en haut / plus de perte de scroll au refresh 5 s).
 */
export function preserveScroll(root: HTMLElement, render: () => void): void {
  const content = document.querySelector('#content') as HTMLElement | null;
  const contentTop = content ? content.scrollTop : 0;
  const estScrollable = (e: HTMLElement): boolean =>
    e.scrollHeight > e.clientHeight + 4 || e.scrollWidth > e.clientWidth + 4;
  const avant: { top: number; left: number }[] = [];
  root.querySelectorAll('*').forEach((el) => {
    const e = el as HTMLElement;
    if (estScrollable(e)) avant.push({ top: e.scrollTop, left: e.scrollLeft });
  });
  render();
  if (content) content.scrollTop = contentTop;
  // après render : on recollecte les descendants scrollables (même prédicat, même ordre
  // de parcours) et on réapplique les positions dans le même ordre
  const apres: HTMLElement[] = [];
  root.querySelectorAll('*').forEach((el) => {
    const e = el as HTMLElement;
    if (estScrollable(e)) apres.push(e);
  });
  avant.forEach((s, i) => {
    const e = apres[i];
    if (e) {
      e.scrollTop = s.top;
      e.scrollLeft = s.left;
    }
  });
}

/** Loader vers un élément arbitraire (sous-vues du détail projet F12) — garde isConnected. */
export function loadIntoEl(
  el: HTMLElement | null,
  cmd: string,
  args: Record<string, unknown> | undefined,
  render: (data: any) => void,
): void {
  if (!el || !el.isConnected) return;
  callSeq(
    cmd,
    args,
    (data) => {
      if (el.isConnected) render(data);
    },
    (e) => {
      if (el.isConnected) el.insertAdjacentHTML('afterbegin', `<div class="err">Erreur ${cmd} : ${String(e)}</div>`);
    },
  );
}

/** Helper : loader avec callSeq + pastille + rendu d'erreur dans la section courante. */
export function loadInto(
  view: string,
  cmd: string,
  args: Record<string, unknown> | undefined,
  render: (data: any) => void,
): void {
  const section = () => document.querySelector('#view-' + view) as HTMLElement | null;
  callSeq(
    cmd,
    args,
    (data) => {
      if (state.view === view && section()) render(data);
    },
    (e) => {
      if (state.view === view && section()) {
        section()!.insertAdjacentHTML('afterbegin', `<div class="err">Erreur ${cmd} : ${String(e)}</div>`);
      }
    },
  );
}
