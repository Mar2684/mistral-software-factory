// État UI persistant en mémoire : les sélections survivent au refresh 5 s (F13) et à la
// navigation (US2 : retour à la vue d'ensemble, sélection conservée).

export const state = {
  view: 'overview' as string,
  detailProjet: null as string | null,
  sub: 'd-overview' as string,
  filtreSessions: 'actives' as string, // actives | recentes | toutes | projet:<nom>
  projetFiles: null as string | null,
  projetGit: null as string | null,
  commitSel: null as string | null,
  fichierSel: null as string | null,
  sessionSel: null as string | null,
  modeRendu: 'rendu' as 'rendu' | 'brut',
  projetsAvecRepo: [] as string[],
  tousProjets: [] as string[],
};
