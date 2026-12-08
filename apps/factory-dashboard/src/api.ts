// Pont Tauri v2 — contrat [[tauri-v2-invoke-resolu-a-chaque-appel]] :
// JAMAIS de détection au load. À CHAQUE appel, on résout `__TAURI__.core.invoke` puis
// `__TAURI__.invoke` (l'injection de __TAURI__ arrive APRÈS les <script src>).
// Hors Tauri (navigateur / jsdom) : mock alimenté par le snapshot réel (tests).
//
// Contrat [[ui-async-course-dernier-appel-gagne]] : `callSeq` numérote chaque requête PAR
// COMMANDE (compteur dans une Map cmd -> seq) et ne rend la réponse (succès ET erreur) que
// si c'est toujours la dernière de CETTE commande à l'arrivée. « Dernier appel gagne »
// s'applique par ressource : un refresh fd_git n'annule plus la réponse d'un clic fd_commit,
// et inversement (retour de goût n°1, R3a).

export type InvokeFn = (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;

export function tauriInvoke(): InvokeFn | null {
  const w = window as unknown as Record<string, any>;
  const t = w.__TAURI__;
  if (!t) return null;
  if (t.core && typeof t.core.invoke === 'function') {
    return (cmd, args) => t.core.invoke(cmd, args ?? {});
  }
  if (typeof t.invoke === 'function') {
    return (cmd, args) => t.invoke(cmd, args ?? {});
  }
  return null;
}

export function isInTauri(): boolean {
  return tauriInvoke() !== null;
}

// ---------------- mock (navigateur / tests jsdom) ----------------

let MOCK: Record<string, any> | null = null;

export function setMock(data: Record<string, any> | null): void {
  MOCK = data;
}

function mockCall(cmd: string, args?: Record<string, unknown>): any {
  if (!MOCK) throw new Error('mock non initialisé');
  const base = MOCK[cmd];
  if (base === undefined || base === null) throw new Error('pas de données mock pour ' + cmd);
  if (args && typeof args.projet === 'string' && base && typeof base === 'object' && !Array.isArray(base)) {
    if (base[args.projet] !== undefined) return base[args.projet];
    // sous-clés "projet:hash" / "projet:chemin"
    const prefix = args.projet + ':';
    for (const k of Object.keys(base)) {
      if (k.startsWith(prefix)) {
        if (args.hash && k === prefix + String(args.hash).slice(0, 7)) return base[k];
        if (args.chemin && k === prefix + args.chemin) return base[k];
        if (!args.hash && !args.chemin) return base[k];
      }
    }
    if (args.hash || args.chemin) {
      for (const k of Object.keys(base)) if (k.startsWith(prefix)) return base[k];
    }
    throw new Error(`pas de mock ${cmd} pour projet=${args.projet}`);
  }
  return base;
}

/** Appel brut d'une commande fd_* (résout Tauri à chaque appel, sinon mock). */
export async function call(cmd: string, args?: Record<string, unknown>): Promise<any> {
  const inv = tauriInvoke();
  if (!inv) return mockCall(cmd, args);
  const r = await inv(cmd, args);
  return typeof r === 'string' ? JSON.parse(r) : r;
}

// ---------------- dernier appel gagne (PAR COMMANDE) ----------------

const seqParCmd = new Map<string, number>();

export function resetSeq(): void {
  seqParCmd.clear();
}

/**
 * Appel séquencé : ne rend `data` que si aucune autre requête DE LA MÊME COMMANDE n'a été
 * lancée entre-temps. La réponse tardive d'une ancienne requête de la même commande
 * (succès OU erreur) est ignorée ; une autre commande ne change pas le compteur.
 */
export async function callSeq(
  cmd: string,
  args: Record<string, unknown> | undefined,
  render: (data: any) => void,
  onError?: (e: unknown) => void,
): Promise<void> {
  const seq = (seqParCmd.get(cmd) ?? 0) + 1;
  seqParCmd.set(cmd, seq);
  try {
    const r = await call(cmd, args);
    if (seq === seqParCmd.get(cmd)) render(r);
  } catch (e) {
    if (seq === seqParCmd.get(cmd) && onError) onError(e);
  }
}
