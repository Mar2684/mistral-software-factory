// Lot 8 — onglet Coûts (F11) : barres tokens des 7 derniers jours + tableau par projet.
// Règle MAX (jamais la somme, action_result exclu), pas d'€.

import { esc, fmtTok, fmtTokCourt } from '../format';
import { registerView, loadInto } from './shell';

export function renderCosts(data: any): void {
  const root = document.querySelector('#view-costs') as HTMLElement;
  if (!root) return;
  const bars: any[] = data.bars ?? [];
  const max = Math.max(1, ...bars.map((b) => b.tokens));
  let h = `<h2 class="sec">Tokens — 7 derniers jours (règle MAX, jamais la somme, action_result exclu — tokens uniquement, aucun montant en devise)</h2>`;
  h += `<div class="bars" id="cost-bars">`;
  for (const b of bars) {
    const pct = Math.round((b.tokens / max) * 100);
    h += `<div class="bar-col" title="${esc(b.label)} : ${esc(fmtTok(b.tokens))} tok">
      <div class="v">${esc(fmtTokCourt(b.tokens))}</div>
      <div class="bar" style="height:${Math.max(2, pct)}%"></div>
      <div class="d">${esc(b.label)}</div>
    </div>`;
  }
  h += `</div>`;
  h += `<h2 class="sec">Par projet — total 7 j : ${esc(fmtTok(data.total_7j))} tok</h2>
  <div class="panel" style="padding:0; overflow-x:auto;"><div class="tbl-wrap"><table class="tbl">
    <tr><th>Projet</th><th>Tokens 7 j</th><th>Tokens total</th><th>Sessions 7 j</th><th>Part</th></tr>`;
  for (const r of data.table ?? []) {
    h += `<tr title="${esc(r.projet)}">
      <td><b>${esc(r.projet)}</b></td>
      <td class="mono">${esc(fmtTok(r.tokens_7j))}</td>
      <td class="mono">${esc(fmtTok(r.tokens_total))}</td>
      <td>${r.sessions_7j}</td>
      <td>${esc(r.part)}</td>
    </tr>`;
  }
  if (!(data.table ?? []).length) h += `<tr><td colspan="5"><div class="empty">Aucune session factory.</div></td></tr>`;
  h += `</table></div></div>`;
  root.innerHTML = h;
}

export function registerCosts(): void {
  registerView('costs', () => loadInto('costs', 'fd_couts', undefined, renderCosts));
}
