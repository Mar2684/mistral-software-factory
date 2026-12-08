// Lot 7 — vue d'ensemble : 6 KPI (F3), panneau sessions en cours (F4), goals actifs (F5),
// cartes projets cliquables (F6 → page détail F12).

import { esc, fmtTok, fmtTokCourt, fmtDate, fmtDuree, fmtRelatif } from '../format';
import { state } from '../state';
import { registerView, showView, loadInto, preserveScroll } from './shell';

function kpi(label: string, value: string, sub: string, cls: string): string {
  return `<div class="kpi"><div class="label" title="${esc(label)}">${esc(label)}</div><div class="value ${cls}" title="${esc(value)}">${esc(value)}</div><div class="sub" title="${esc(sub)}">${esc(sub)}</div></div>`;
}

function sessionCard(s: any, now: number): string {
  const titre = s.titre || '(sans titre)';
  return `<div class="session-card" data-sid="${esc(s.sid)}" title="${esc(titre)}">
    <span class="dot live"></span>
    <div style="min-width:0;">
      <div class="t">${esc(titre)}</div>
      <div class="m">${esc(s.projet)} · ${esc(s.modele || '?')} · démarrée ${esc(fmtRelatif(s.debut_ms, now))} · ${esc(fmtDuree(s.duree_s))}</div>
    </div>
    <span class="tokens">${esc(fmtTok(s.tok_tot))} tok</span>
  </div>`;
}

function goalCard(g: any): string {
  const pct = g.pct != null ? `${g.pct}%` : '—';
  const width = g.pct != null ? Math.max(2, Math.min(100, g.pct)) : 2;
  const budget = g.budget != null ? `${esc(fmtTok(g.tokens))} / ${esc(fmtTok(g.budget))} tok` : `${esc(fmtTok(g.tokens))} tok (sans budget)`;
  return `<div class="goal" title="${esc(g.objectif)}">
    <div class="t">${esc(g.objectif)}</div>
    <div class="bar"><i style="width:${width}%"></i></div>
    <div class="meta"><span>${esc(g.statut)} · ${esc(g.projet)}</span><span>${budget} · ${pct} utilisé</span></div>
  </div>`;
}

export function carteProjetInner(p: any): string {
  const branche = p.repo ? `⑂ ${p.branche || '—'}` : 'pas de repo local';
  const commit = p.dernier_commit ? `${p.dernier_commit.hash} — ${p.dernier_commit.sujet} (${fmtDate(p.dernier_commit.date ? Date.parse(p.dernier_commit.date) : 0)})` : '—';
  return `
    <div class="head"><span class="name">${esc(p.nom)}</span><span class="badge ${esc(p.etat_cls)}">${esc(p.etat)}</span></div>
    <div class="branch">${esc(branche)}</div>
    <div class="last-commit" title="${esc(commit)}">${esc(commit)}</div>
    <div class="stats">
      <span><b>${p.sessions_actives}</b> session(s) active(s)</span>
      <span><b>${esc(fmtTokCourt(p.tokens_7j))}</b> tok 7 j</span>
      <span><b>${p.livrables}</b> livrables</span>
      <span><b>${p.commits_7j}</b> commits 7 j</span>
    </div>
    <div class="prog" title="${esc(p.progression)} ${esc(p.prog_sub)}">${esc(p.progression)} · ${esc(p.prog_sub)}</div>`;
}

export function carteProjetHTML(p: any): string {
  return `<div class="proj-card" data-proj="${esc(p.nom)}" title="${esc(p.nom)} — ${esc(p.etat)}">${carteProjetInner(p)}
  </div>`;
}

let dernierOverviewJSON = '';

export function renderOverview(data: any): void {
  const root = document.querySelector('#view-overview') as HTMLElement;
  if (!root) return;
  // mémorise les projets pour les sélecteurs des autres vues (F9/F10) — effet de bord
  // idempotent, posé avant le skip
  state.tousProjets = (data.projets ?? []).map((p: any) => p.nom);
  state.projetsAvecRepo = (data.projets ?? []).filter((p: any) => p.repo).map((p: any) => p.nom);
  if (!state.projetFiles && state.projetsAvecRepo.length) state.projetFiles = state.projetsAvecRepo[0];
  if (!state.projetGit && state.projetsAvecRepo.length) state.projetGit = state.projetsAvecRepo[0];
  // retour de goût n°1 (R4) : JSON identique au dernier rendu -> AUCUN re-render, le
  // scrollTop de #content est donc conservé au refresh 5 s.
  const sig = JSON.stringify(data);
  if (sig === dernierOverviewJSON) return;
  dernierOverviewJSON = sig;
  const k = data.kpis ?? {};
  const now = data.maj_ms ?? Date.now();
  const livraison = k.derniere_livraison;
  const livTxt = livraison ? `${livraison.tag}` : '—';
  const livSub = livraison ? `${livraison.projet} · ${livraison.date.slice(0, 10)}` : 'aucun tag local';

  let h = `<div class="kpi-grid">`;
  h += kpi('Projets factory', String(k.projets ?? 0), `${k.projets_avec_repo ?? 0} avec repo local`, 'c-indigo');
  h += kpi('Sessions actives', String(k.sessions_actives ?? 0), 'en cours maintenant', 'c-ok');
  h += kpi('Goals actifs', String(k.goals_actifs ?? 0), 'objectifs Vibe en cours', 'c-warn');
  h += kpi('Commits 7 j', String(k.commits_7j ?? 0), 'tous projets', 'c-info');
  h += kpi('Tokens 7 j', fmtTokCourt(k.tokens_7j ?? 0), `${fmtTok(k.tokens_7j ?? 0)} tok · règle MAX`, 'c-violet');
  h += `<div class="kpi"><div class="label" title="Dernière livraison">Dernière livraison</div><div class="value c-ok" style="font-size:18px;" title="${esc(livTxt)}">${esc(livTxt)}</div><div class="sub" title="${esc(livSub)}">${esc(livSub)}</div></div>`;
  h += `</div>`;

  h += `<h2 class="sec">Sessions Vibe en cours</h2><div class="two-col"><div class="panel"><h3>En cours maintenant</h3>`;
  if (!data.sessions_actives || data.sessions_actives.length === 0) {
    h += `<div class="empty">Aucune session en cours.</div>`;
  } else {
    for (const s of data.sessions_actives) h += sessionCard(s, now);
  }
  h += `</div><div class="panel"><h3>Goals actifs</h3>`;
  if (!data.goals || data.goals.length === 0) {
    h += `<div class="empty">Aucun goal actif.</div>`;
  } else {
    for (const g of data.goals) h += goalCard(g);
  }
  h += `</div></div>`;

  h += `<h2 class="sec">Projets factory — cliquez pour le détail</h2><div class="proj-grid" id="overview-cards">`;
  for (const p of data.projets ?? []) h += carteProjetHTML(p);
  h += `</div>`;
  // preserveScroll (retour de goût n°1, R4) : le scroll de #content survit au re-render
  preserveScroll(root, () => {
    root.innerHTML = h;
  });

  root.querySelectorAll('.proj-card').forEach((c) => {
    c.addEventListener('click', () => {
      state.detailProjet = (c as HTMLElement).dataset.proj!;
      state.sub = 'd-overview';
      showView('detail');
    });
  });
  root.querySelectorAll('.session-card').forEach((c) => {
    c.addEventListener('click', () => {
      state.sessionSel = (c as HTMLElement).dataset.sid!;
      showView('sessions');
    });
  });
}

export function registerOverview(): void {
  registerView('overview', () => loadInto('overview', 'fd_vue_ensemble', undefined, renderOverview));
}
