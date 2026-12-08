// Lot 11 — page détail projet (F12) : 6 sous-onglets au clic sur une carte projet —
// Vue d'ensemble (KPI projet + état etat.md + progression F), Sessions, Fichiers, Git,
// Historique (timeline verticale : événements vault + commits + livraisons), Métriques.

import { esc, fmtTok, fmtTokCourt, fmtDuree, fmtDateLong } from '../format';
import { state } from '../state';
import { registerView, showView, loadInto, loadIntoEl } from './shell';
import { renderMarkdown } from './md';
import { loadFiles } from './files';
import { loadGit } from './git';

const SUBS: { id: string; label: string }[] = [
  { id: 'd-overview', label: "Vue d'ensemble" },
  { id: 'd-sessions', label: 'Sessions' },
  { id: 'd-files', label: 'Fichiers' },
  { id: 'd-git', label: 'Git' },
  { id: 'd-history', label: 'Historique' },
  { id: 'd-metrics', label: 'Métriques' },
];

function kpi(label: string, value: string, sub: string, cls: string): string {
  return `<div class="kpi"><div class="label" title="${esc(label)}">${esc(label)}</div><div class="value ${cls}" title="${esc(value)}">${esc(value)}</div><div class="sub" title="${esc(sub)}">${esc(sub)}</div></div>`;
}

function subOverview(d: any): string {
  const k = d.kpis ?? {};
  let h = `<div class="kpi-grid">`;
  h += kpi('Tokens 7 j', fmtTokCourt(k.tokens_7j ?? 0), `${fmtTok(k.tokens_7j ?? 0)} tok · ${k.sessions_total ?? 0} session(s)`, 'c-violet');
  h += kpi('Commits 7 j', String(k.commits_7j ?? 0), `branche courante`, 'c-info');
  h += kpi('Branches', String(k.branches ?? 0), 'locales', 'c-indigo');
  h += kpi('Livrables vault', String(k.livrables ?? 0), 'dans raw/projets/', 'c-ok');
  h += kpi('Fichiers repo', String(k.fichiers_repo ?? 0), 'fichiers suivis', 'c-info');
  h += kpi('Progression cadrage', esc(d.progression), esc(d.prog_sub), 'c-warn');
  h += `</div>`;
  h += `<h2 class="sec">État du projet (etat.md)</h2>`;
  const md = d.etat_md && d.etat_md.trim() ? renderMarkdown(d.etat_md) : '<div class="empty">etat.md vide ou absent.</div>';
  h += `<div class="panel md" style="max-height:420px; overflow-y:auto;">${md}</div>`;
  return h;
}

function subSessions(d: any): string {
  const ss: any[] = d.sessions ?? [];
  if (!ss.length) return `<div class="panel"><h3>Sessions du projet</h3><div class="empty">Aucune session factory pour ce projet.</div></div>`;
  let h = `<div class="panel" style="max-height:calc(100vh - 240px); overflow-y:auto;"><h3>Sessions du projet (${ss.length})</h3>`;
  for (const s of ss) {
    h += `<div class="session-card${state.sessionSel === s.sid ? ' sel' : ''}" data-sid="${esc(s.sid)}">
      ${s.active ? '<span class="dot live"></span>' : '<span class="dot" style="background:var(--muted);"></span>'}
      <div style="min-width:0;"><div class="t">${esc(s.titre || '(sans titre)')}</div>
      <div class="m">${esc(s.modele || '?')} · ${esc(fmtDateLong(s.debut_ms))} · ${esc(fmtDuree(s.duree_s))}</div></div>
      <span class="tokens">${esc(fmtTok(s.tok_tot))} tok</span></div>`;
  }
  return h + `</div>`;
}

function subHistory(d: any): string {
  const ev: any[] = d.historique ?? [];
  if (!ev.length) return `<div class="panel"><div class="empty">Aucun événement.</div></div>`;
  let h = `<div class="panel"><h3>Historique — timeline verticale</h3><div class="timeline">`;
  for (const e of ev) {
    h += `<div class="tl-item ${esc(e.type)}"><div class="when">${esc(fmtDateLong(e.ms))}</div><div class="what">${esc(e.texte)}${e.type === 'liv' ? ` <span class="tag">${esc(e.detail)}</span>` : ''}</div></div>`;
  }
  return h + `</div></div>`;
}

function subMetrics(d: any): string {
  const k = d.kpis ?? {};
  let h = `<div class="kpi-grid">`;
  h += kpi('Sessions totales', String(k.sessions_total ?? 0), 'factory uniquement', 'c-indigo');
  h += kpi('Tokens total', fmtTokCourt(k.tokens_total ?? 0), `${fmtTok(k.tokens_total ?? 0)} tok — règle MAX`, 'c-violet');
  h += kpi('Commits total', String(k.commits_total ?? 0), 'toutes branches', 'c-info');
  h += kpi('Durée cumulée', fmtDuree(k.duree_cumulee_s ?? 0), 'sessions du projet', 'c-ok');
  h += `</div>`;
  return h;
}

export function renderDetail(d: any): void {
  const root = document.querySelector('#view-detail') as HTMLElement;
  if (!root) return;
  const p = state.detailProjet!;

  let h = `<div class="crumb">
    <a id="crumb-back">← Vue d'ensemble</a><span>/</span>
    <span id="crumb-proj" style="color:var(--text); font-weight:700;">${esc(p)}</span>
    <span class="badge ${esc(d.etat_cls)}" id="crumb-state">${esc(d.etat)}</span>
    <span class="prog">${esc(d.progression)} · ${esc(d.prog_sub)}</span>
  </div>
  <div class="subnav" id="subnav">`;
  for (const s of SUBS) {
    h += `<button data-sub="${s.id}" class="${state.sub === s.id ? 'active' : ''}">${esc(s.label)}</button>`;
  }
  h += `</div>`;
  h += `<div class="subview${state.sub === 'd-overview' ? ' active' : ''}" id="sub-d-overview">${subOverview(d)}</div>`;
  h += `<div class="subview${state.sub === 'd-sessions' ? ' active' : ''}" id="sub-d-sessions">${subSessions(d)}</div>`;
  h += `<div class="subview${state.sub === 'd-files' ? ' active' : ''}" id="sub-d-files"><div class="empty">Chargement…</div></div>`;
  h += `<div class="subview${state.sub === 'd-git' ? ' active' : ''}" id="sub-d-git"><div class="empty">Chargement…</div></div>`;
  h += `<div class="subview${state.sub === 'd-history' ? ' active' : ''}" id="sub-d-history">${subHistory(d)}</div>`;
  h += `<div class="subview${state.sub === 'd-metrics' ? ' active' : ''}" id="sub-d-metrics">${subMetrics(d)}</div>`;
  root.innerHTML = h;

  root.querySelector('#crumb-back')!.addEventListener('click', () => showView('overview'));
  root.querySelectorAll('#subnav button').forEach((b) => {
    b.addEventListener('click', () => {
      state.sub = (b as HTMLElement).dataset.sub!;
      root.querySelectorAll('#subnav button').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      root.querySelectorAll('.subview').forEach((v) => v.classList.remove('active'));
      const target = root.querySelector('#sub-' + state.sub) as HTMLElement;
      if (target) {
        target.classList.add('active');
        if (state.sub === 'd-files') {
          state.projetFiles = p;
          loadFiles(target);
        }
        if (state.sub === 'd-git') {
          state.projetGit = p;
          loadGit(target);
        }
      }
    });
  });
  // charge immédiatement la sous-vue active si c'est Fichiers ou Git
  if (state.sub === 'd-files') {
    state.projetFiles = p;
    loadFiles(root.querySelector('#sub-d-files') as HTMLElement);
  }
  if (state.sub === 'd-git') {
    state.projetGit = p;
    loadGit(root.querySelector('#sub-d-git') as HTMLElement);
  }
  root.querySelectorAll('#sub-d-sessions .session-card').forEach((c) => {
    c.addEventListener('click', () => {
      state.sessionSel = (c as HTMLElement).dataset.sid!;
      showView('sessions');
    });
  });
}

export function registerDetail(): void {
  registerView('detail', () => {
    if (!state.detailProjet) {
      showView('overview');
      return;
    }
    loadInto('detail', 'fd_detail', { projet: state.detailProjet }, renderDetail);
  });
}
