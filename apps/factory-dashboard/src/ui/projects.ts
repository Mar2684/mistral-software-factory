// Lot 8 — onglet Projets (F8) : cartes détaillées (branche, commits récents, tags, remote +
// synchro, PR ouvertes + checks GitHub F20, pastille F, livrables, stats fichiers repo).

import { esc, fmtTokCourt, fmtDate, fmtTaille } from '../format';
import { state } from '../state';
import { registerView, showView, loadInto } from './shell';
import { carteProjetInner } from './overview';

function extraProjet(p: any): string {
  if (!p.repo) return `<div class="extra"><div class="row"><span class="k">repo</span><span class="v">pas de repo local (F19) — carte sans données git</span></div></div>`;
  let h = `<div class="extra">`;
  if (p.branches) h += `<div class="row"><span class="k">branches</span><span class="v">${p.branches.map((b: any) => esc(b.nom) + (b.courante ? ' ★' : '')).join(', ')}</span></div>`;
  if (p.tags && p.tags.length) h += `<div class="row"><span class="k">tags</span><span class="v">${p.tags.map((t: any) => '◆ ' + esc(t.nom)).join(', ')}</span></div>`;
  if (p.remote) {
    const syn = p.synchro ? esc(p.synchro.label) : '—';
    h += `<div class="row"><span class="k">remote</span><span class="v mono">${esc(p.remote)}</span></div>`;
    h += `<div class="row"><span class="k">synchro origin</span><span class="v"><span class="badge ${p.synchro && p.synchro.ahead === 0 && p.synchro.behind === 0 ? 'ok' : 'warn'}">${syn}</span></span></div>`;
  } else {
    h += `<div class="row"><span class="k">remote</span><span class="v">aucun — état local seul (F20), aucune requête réseau</span></div>`;
  }
  if (p.github) {
    const prs: any[] = p.github.prs ?? [];
    const ck = p.github.checks ?? {};
    const ckTxt = ck.total > 0
      ? `${ck.total} checks · ${ck.echec} en échec · ${ck.en_cours} en cours`
      : 'aucun check';
    h += `<div class="row"><span class="k">GitHub</span><span class="v">${prs.length} PR ouverte(s) · ${ckTxt}</span></div>`;
    for (const pr of prs.slice(0, 3)) {
      h += `<div class="row"><span class="k">PR #${pr.number}</span><span class="v" title="${esc(pr.title)}">${esc(pr.title)} — ${esc(pr.user)} (${esc(pr.branche)})</span></div>`;
    }
  }
  if (p.commits_recents && p.commits_recents.length) {
    h += `<div class="row"><span class="k">commits récents</span><span class="v">${p.commits_recents.map((c: any) => `<span class="mono">${esc(c.court)}</span> ${esc(c.sujet)}`).join('<br>')}</span></div>`;
  }
  h += `<div class="row"><span class="k">fichiers modifiés</span><span class="v">${p.fichiers_modifies ?? 0}</span></div>`;
  if (p.stats_fichiers) {
    const ext = Object.entries(p.stats_fichiers.par_ext ?? {}).slice(0, 6).map(([e, n]) => `${n} ${esc(e)}`).join(' · ');
    h += `<div class="row"><span class="k">fichiers repo</span><span class="v">${p.stats_fichiers.total} fichiers — ${ext}</span></div>`;
  }
  if (p.livrables_detail && p.livrables_detail.length) {
    h += `<div class="row"><span class="k">livrables</span><span class="v">${p.livrables_detail.slice(0, 3).map((l: any) => `<span class="kind ${esc(l.kind)}">${esc(l.kind)}</span> ${esc(l.chemin)} (${fmtTaille(l.taille)})`).join('<br>')}</span></div>`;
  }
  h += `</div>`;
  return h;
}

export function renderProjects(data: any): void {
  const root = document.querySelector('#view-projects') as HTMLElement;
  if (!root) return;
  let h = `<div class="proj-grid" id="projects-cards">`;
  for (const p of data.projets ?? []) {
    h += `<div class="proj-card" data-proj="${esc(p.nom)}" title="${esc(p.nom)} — ${esc(p.etat)}">`;
    h += carteProjetInner(p);
    h += extraProjet(p);
    h += `</div>`;
  }
  h += `</div>`;
  root.innerHTML = h;
  root.querySelectorAll('.proj-card').forEach((c) => {
    c.addEventListener('click', () => {
      state.detailProjet = (c as HTMLElement).dataset.proj!;
      state.sub = 'd-overview';
      showView('detail');
    });
  });
}

export function registerProjects(): void {
  registerView('projects', () => loadInto('projects', 'fd_projets', undefined, renderProjects));
}
