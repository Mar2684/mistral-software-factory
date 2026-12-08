// Lot 8 — onglet Sessions (F7) : filtres actives / récentes / toutes / par projet,
// sessions factory uniquement, détail au clic (meta, tokens e/s/total live, loops).

import { esc, fmtTok, fmtDateLong, fmtDuree, fmtRelatif } from '../format';
import { state } from '../state';
import { registerView, loadInto } from './shell';

const now = () => Date.now();
const RECENT_H = 48;

function filtre(s: any): boolean {
  const f = state.filtreSessions;
  if (f === 'actives') return !!s.active;
  if (f === 'recentes') return s.update_ms >= now() - RECENT_H * 3600_000;
  if (f.startsWith('projet:')) return s.projet === f.slice(7);
  return true; // toutes
}

function sessionRow(s: any): string {
  const dot = s.active ? '<span class="dot live"></span>' : '<span class="dot" style="background:var(--muted);"></span>';
  const titre = s.titre || '(sans titre)';
  return `<div class="session-card${state.sessionSel === s.sid ? ' sel' : ''}" data-sid="${esc(s.sid)}" title="${esc(titre)}">
    ${dot}
    <div style="min-width:0;">
      <div class="t">${esc(titre)}</div>
      <div class="m">${esc(s.projet)} · ${esc(fmtRelatif(s.update_ms))} · ${esc(fmtDuree(s.duree_s))} · ${esc(fmtTok(s.tok_tot))} tok</div>
    </div>
  </div>`;
}

function detailHTML(s: any): string {
  const goal = s.goal
    ? `<tr><td style="color:var(--muted);">Goal</td><td>${esc(s.goal.objective)} <span class="badge info">${esc(s.goal.status)}</span></td></tr>`
    : '';
  return `<h3>Détail session</h3>
  <table class="tbl">
    <tr><td style="color:var(--muted);">Projet</td><td>${esc(s.projet)}</td></tr>
    <tr><td style="color:var(--muted);">SID</td><td class="mono">${esc(s.sid)}</td></tr>
    <tr><td style="color:var(--muted);">Titre</td><td>${esc(s.titre || '(sans titre)')}</td></tr>
    <tr><td style="color:var(--muted);">Modèle</td><td class="mono">${esc(s.modele || '?')}</td></tr>
    <tr><td style="color:var(--muted);">Statut</td><td>${s.active ? '<span class="badge ok">en cours</span>' : esc(s.statut)}</td></tr>
    <tr><td style="color:var(--muted);">Début</td><td>${esc(fmtDateLong(s.debut_ms))}</td></tr>
    ${s.fin_ms ? `<tr><td style="color:var(--muted);">Fin</td><td>${esc(fmtDateLong(s.fin_ms))}</td></tr>` : ''}
    <tr><td style="color:var(--muted);">Durée</td><td>${esc(fmtDuree(s.duree_s))}</td></tr>
    <tr><td style="color:var(--muted);">Tokens entrée</td><td class="mono">${esc(fmtTok(s.tok_in))}</td></tr>
    <tr><td style="color:var(--muted);">Tokens sortie</td><td class="mono">${esc(fmtTok(s.tok_out))}</td></tr>
    <tr><td style="color:var(--muted);">Total (MAX)</td><td class="mono" style="color:var(--info); font-weight:700;">${esc(fmtTok(s.tok_tot))}</td></tr>
    <tr><td style="color:var(--muted);">Loops</td><td>${s.loops} tour(s)</td></tr>
    <tr><td style="color:var(--muted);">Dossier</td><td class="mono">${esc(s.cwd)}</td></tr>
    ${goal}
  </table>`;
}

export function renderSessions(data: any): void {
  const root = document.querySelector('#view-sessions') as HTMLElement;
  if (!root) return;
  const all: any[] = data.sessions ?? [];
  const projets = [...new Set(all.map((s) => s.projet))].sort();

  let h = `<div class="filters" id="sess-filters">
    <button class="chip${state.filtreSessions === 'actives' ? ' active' : ''}" data-f="actives">Actives</button>
    <button class="chip${state.filtreSessions === 'recentes' ? ' active' : ''}" data-f="recentes">Récentes</button>
    <button class="chip${state.filtreSessions === 'toutes' ? ' active' : ''}" data-f="toutes">Toutes</button>
    <select class="chip" id="sel-projet" title="Filtrer par projet">
      <option value="">Par projet…</option>
      ${projets.map((p) => `<option value="${esc(p)}"${state.filtreSessions === 'projet:' + p ? ' selected' : ''}>${esc(p)}</option>`).join('')}
    </select>
    <span style="color:var(--muted); font-size:11px; margin-left:auto;">${all.length} session(s) factory</span>
  </div>`;

  const filtres = all.filter(filtre);
  h += `<div class="two-col"><div class="panel" style="max-height:calc(100vh - 190px); overflow-y:auto;"><h3>Sessions factory</h3>`;
  if (filtres.length === 0) h += `<div class="empty">Aucune session pour ce filtre.</div>`;
  for (const s of filtres) h += sessionRow(s);
  h += `</div><div class="panel" id="sess-detail">`;
  const sel = all.find((s) => s.sid === state.sessionSel) ?? filtres[0];
  if (sel) h += detailHTML(sel);
  else h += `<div class="empty">Cliquez une session.</div>`;
  h += `</div></div>`;
  root.innerHTML = h;

  root.querySelectorAll('#sess-filters .chip[data-f]').forEach((b) => {
    b.addEventListener('click', () => {
      state.filtreSessions = (b as HTMLElement).dataset.f!;
      renderSessions(data);
    });
  });
  const selEl = root.querySelector('#sel-projet') as HTMLSelectElement;
  selEl.addEventListener('change', () => {
    state.filtreSessions = selEl.value ? 'projet:' + selEl.value : 'toutes';
    renderSessions(data);
  });
  root.querySelectorAll('.session-card').forEach((c) => {
    c.addEventListener('click', () => {
      state.sessionSel = (c as HTMLElement).dataset.sid!;
      renderSessions(data);
    });
  });
}

export function registerSessions(): void {
  registerView('sessions', () => loadInto('sessions', 'fd_sessions', undefined, renderSessions));
}
