// Lot 10 — graphe git HORIZONTAL pleine largeur (référence pixel : maquette-v2.html validée,
// décision Marius 2026-12-06 : jamais vertical).
//   - une ligne HORIZONTALE colorée par branche (lane)
//   - un point par commit, hash dessous
//   - branche courante ★, tags ◆ violets
//   - merges = courbe violette pointillée de la branche source vers le commit de merge (cercle épais)
// Le scroll est horizontal (conteneur .branch-tree en overflow-x:auto).

import { esc } from '../format';

export interface GrapheBranche {
  nom: string;
  courante: boolean;
}

export interface GrapheCommit {
  hash: string;
  court: string;
  parents: string[];
  branches: string[];
  tags: string[];
  merge: boolean;
  sujet: string;
  auteur: string;
  date: string;
}

export interface GrapheNode {
  x: number;
  y: number;
  lane: number;
  hash: string;
  court: string;
  tags: string[];
  merge: boolean;
}

export interface GrapheMerge {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

export interface Graphe {
  lanes: { nom: string; color: string; courante: boolean }[];
  nodes: GrapheNode[];
  merges: GrapheMerge[];
  width: number;
  height: number;
  laneH: number;
  colW: number;
  padL: number;
  padT: number;
}

export const LANE_COLORS = ['#6366f1', '#22d3ee', '#f59e0b', '#22c55e', '#ef4444', '#c084fc', '#eab308', '#ec4899', '#14b8a6', '#f97316'];

export const LANE_H = 48;
export const COL_W = 64;
export const PAD_L = 150;
export const PAD_T = 30;
const MAX_LANES = 10;

/**
 * Layout du graphe. `branches` = branches locales (la courante d'abord), `commits` dans l'ordre
 * topo (log --topo-order) : x = position dans la liste, lane = 1re branche de la décoration.
 */
export function computeGraphe(branches: GrapheBranche[], commits: GrapheCommit[]): Graphe {
  // lanes : courante d'abord, puis les autres, max MAX_LANES
  const ordered = [...branches].sort((a, b) => (b.courante ? 1 : 0) - (a.courante ? 1 : 0));
  const laneNames = ordered.slice(0, MAX_LANES).map((b) => b.nom);
  const laneIndex = new Map(laneNames.map((n, i) => [n, i]));
  const lanes = ordered.slice(0, MAX_LANES).map((b, i) => ({
    nom: b.nom,
    color: LANE_COLORS[i % LANE_COLORS.length],
    courante: b.courante,
  }));

  // hash -> index x
  const xOf = new Map<string, number>();
  commits.forEach((c, i) => xOf.set(c.hash, i));

  const nodes: GrapheNode[] = commits.map((c, i) => {
    let lane = 0;
    for (const b of c.branches) {
      if (laneIndex.has(b)) {
        lane = laneIndex.get(b)!;
        break;
      }
    }
    return {
      x: i,
      y: lane,
      lane,
      hash: c.hash,
      court: c.court,
      tags: c.tags,
      merge: c.merge,
    };
  });

  // merges : parent dans une autre lane → courbe
  const merges: GrapheMerge[] = [];
  for (const c of commits) {
    if (!c.merge) continue;
    const to = xOf.get(c.hash);
    if (to === undefined) continue;
    const toLane = nodes[to].lane;
    for (const p of c.parents.slice(1)) {
      const from = xOf.get(p);
      if (from === undefined) continue;
      const fromLane = nodes[from].lane;
      if (fromLane !== toLane) {
        merges.push({ fromX: from, fromY: fromLane, toX: to, toY: toLane });
      }
    }
  }

  const maxX = Math.max(0, commits.length - 1);
  const width = PAD_L + maxX * COL_W + 90;
  const height = PAD_T + lanes.length * LANE_H + 24;
  return { lanes, nodes, merges, width, height, laneH: LANE_H, colW: COL_W, padL: PAD_L, padT: PAD_T };
}

const X = (g: Graphe, x: number) => g.padL + x * g.colW;
const Y = (g: Graphe, lane: number) => g.padT + lane * g.laneH;

/** SVG du graphe horizontal (lignes de lanes pleine largeur, points, courbes de merge). */
export function renderGrapheSVG(g: Graphe): string {
  let s = `<svg width="${g.width}" height="${g.height}" style="display:block;" role="img" aria-label="graphe git">`;
  // lignes horizontales des branches sur toute la largeur
  g.lanes.forEach((l, i) => {
    const y = Y(g, i);
    // retour de goût n°1 (R2) : la ligne colorée démarre à padL-6 (plus sous le texte du
    // nom de branche) et le nom a un halo opaque (paint-order="stroke") lisible sur toute lane.
    s += `<line x1="${g.padL - 6}" y1="${y}" x2="${g.width - 24}" y2="${y}" stroke="${l.color}" stroke-width="3" stroke-linecap="round" opacity="${l.courante ? 1 : 0.45}"/>`;
    s += `<text x="10" y="${y + 4}" fill="${l.color}" font-size="11" font-weight="${l.courante ? 700 : 400}" paint-order="stroke" stroke="var(--bg)" stroke-width="6">${esc(l.nom)}${l.courante ? '  ★' : ''}</text>`;
  });
  // courbes de merge (violet pointillé) AVANT les points
  for (const m of g.merges) {
    const mx = X(g, m.fromX), my = Y(g, m.fromY);
    const x = X(g, m.toX), y = Y(g, m.toY);
    s += `<path class="merge-curve" d="M ${mx} ${my} C ${mx + g.colW * 0.8} ${my}, ${x - g.colW * 0.8} ${y}, ${x - 8} ${y}" stroke="#c084fc" stroke-width="2.2" stroke-dasharray="6 4" fill="none"/>`;
  }
  // commits
  for (const n of g.nodes) {
    const x = X(g, n.x), y = Y(g, n.y);
    const color = g.lanes[n.lane]?.color ?? '#9ca3af';
    s += `<circle class="commit-dot" data-hash="${esc(n.hash)}" cx="${x}" cy="${y}" r="${n.tags.length ? 7.5 : 5.5}" fill="var(--bg)" stroke="${color}" stroke-width="${n.merge ? 3.5 : 2.5}"/>`;
    if (n.tags.length) {
      s += `<text class="tag-diamond" x="${x + 12}" y="${y - 8}" fill="#c084fc" font-size="10" font-weight="700">◆ ${esc(n.tags.join(', '))}</text>`;
    }
    s += `<text x="${x}" y="${y + 19}" fill="var(--muted)" font-size="9" text-anchor="middle" font-family="ui-monospace,monospace">${esc(n.court)}</text>`;
  }
  s += '</svg>';
  return s;
}
