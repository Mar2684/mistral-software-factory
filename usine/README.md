# Software Factory v2 — l'usine

Pattern à copier dans chaque nouveau logiciel. Source de vérité : `..\CDC.md` (validé par Marius le 28/11/2026).

## Créer un nouveau logiciel

Depuis la racine du dépôt :

```powershell
powershell -ExecutionPolicy Bypass -File .\nouveau-logiciel.ps1 -Nom "mon-logiciel"
```

Le script crée : le repo git du projet (branches `main` + `dev`), le `.vibe` de l'usine (commandes + agents) + le CLI `usine\factory.ps1`, le pointeur `usine/.factory/vault.json` (connecteur `vault-mcp` + catégorie), et la **demande d'ingest mémoire** dans `usine/.factory/demandes-memoire.md` — exécutée ensuite par la session via le connecteur sur le NAS (v0.9.0 : plus de section dans un `vault/` local, le NAS est la source unique).

## Le cycle d'un logiciel (CDC section 3)

1. **Session dédiée** ouverte sur le dossier du projet → `/cadrage` → conversation + maquettes + éléments numérotés F1, F2... → Marius dit « cadré ».
2. **Session NEUVE** → `/construire` : la session (architecte) découpe le cadrage en lots (`plan-v<N>.md` dans le vault) ; pour chaque lot trop spécial/ambigu elle engendre l'**Éclaireur** (fiche `wiki\technos\` à preuves exécutées) ; puis le Bâtisseur code tout depuis le cadrage + le plan + les fiches technos des lots, s'auto-teste (agent-desktop / agent-browser), joue la CI ; l'Examinateur révise (PASS / CHANGES, 3 tours max) ; remise au goût.
3. **Goût humain** : l'app et les maquettes côte à côte ; puis merge manuel `feature` → `dev` par Marius.
4. **Publier** : `/merge` (dev → main + tag de version + déploiement à la cible du projet). Prérequis : CI verte au commit final (amendement 8/12).

## Les petites modifs (CDC section 4)

Session dédiée → `/modif <description>` → le Retoucheur (critères d'éligibilité + escalade) → goût de Marius → merge manuel `feature` → `dev`.

## Au quotidien

- `/audit` : lint du coffre (contradictions, orphelins, sources, secrets, archivage raw), à la demande de Marius.
- Mesures : automatiques via `.vibe/mesures-auto.ps1` (hooks + mode passe), une ligne dans `wiki\projets\<categorie>\<logiciel>\mesures.md` ; le compteur Vibe (€) reste le relevé occasionnel de Marius.

## Les agents (`.vibe/agents/`, subagents, modèles par profil : Bâtisseur/Examinateur en `mistral-large-4` thinking high, Éclaireur/Retoucheur en `ml4-medium` (preset `[[models]]` local, thinking medium, amendement 7/12))

- `batisseur` : construit le logiciel complet, auto-teste, archive ses preuves, met à jour la mémoire.
- `examinateur` : verdict PASS ou CHANGES, ne code jamais, ne compile jamais dans le wiki.
- `retoucheur` : la voie rapide `/modif`.
- `eclaireur` : documente UNE techno/feature inconnue (preuves exécutées uniquement, 10 essais max par obstacle, jamais de secret) et rend une fiche `wiki\technos\` au gabarit avec recommandation GO / voie alternative / ABANDON. Spawné par la session pendant `/construire`, jamais appelé directement.
- `finisseur` : spawné sur PASS de la gate 2 (amendement 14/12) — clôt le projet SANS toucher au code : build release, exe dans `releases/`, README, plan nettoyé, dépôts mémoire. Aucun push/tag GitHub sans accord de Marius.
- **Gates humaines (amendement 14/12)** : gate 1 après le cadrage (CDC + maquettes rendus à Marius, retour PASS/CHANGES via le gabarit `wiki/_gabarits/gate-retour.md`, CDC amendé en place puis figé au PASS) ; gate 2 après CI + examinateur (livrable = branche + exe release testé par Marius lui-même ; PASS → finisseur, CHANGES → retoucheur qui produit retour verbatim + cadrage v2 et relance le batisseur ; pas de plafond, Marius arbitre). Le `reviewer-ux` est supprimé (remplacé par la gate 2).
- Règle commune test UI (agent-desktop / agent-browser, doctrine 6/12 + 1.4.1) : actions headless uniquement (policy 1.4.1 verrouillée par le binaire), fenêtre jamais focalisée ni minimisée (derrière les autres, 1280x720), un seul pilote par fenêtre ; le Bâtisseur s'auto-teste sur son instance `tauri dev` ; le test UI sur l'exe release est fait par **Marius à la gate 2** (amendement 14/12). Canary `http://tauri.localhost/` anti-mock. Détail dans le CDC et les TOML.

## Les commandes (`.vibe/skills/`)

`/cadrage`, `/construire`, `/modif`, `/merge`, `/audit` (commandes de Marius) + `lire-memoire`, `ecrire-memoire` (protocoles mémoire pour les agents).

## La mémoire (format LLM Wiki)

Coffre : le **vault sur le NAS**, accessible UNIQUEMENT via le connecteur **vault-mcp** (v0.9.0, 14/12 : plus aucune copie locale, le dossier `vault/` n'existe plus dans les dépôts ; catégorie du projet notée dans `usine/.factory/vault.json`). Depuis la réorganisation du 11/12, c'est la mémoire UNIQUE de Marius : 3 couches (`raw/` sources immuables, `wiki/` synthèse, `wiki/SCHEMA.md` mode d'emploi = source de vérité des conventions), projets séparés en `perso/` (logiciels de Marius) et `factory/` (outillage de l'usine), zones universelles (`concepts/`, `personnes/`, `perso/` — jamais touchées par la factory). Deux couches aux rôles stricts, d'après le pattern LLM Wiki de Karpathy :

- `raw\projets\<categorie>\<logiciel>\` : les **sources immuables** (cadrages validés, maquettes, retours de goût de Marius, preuves d'exécution). Écrites une fois, jamais retouchées.
- `wiki\` : la **synthèse maintenue par les agents** : `index.md` (catalogue, lu en premier), `log.md` (chronologie), hubs de projets, `attentes.md`, `etat.md`, mesures, fiches `connaissances\` (**réactif** : leçons apprises d'erreurs rencontrées) et `technos\` (**préventif** : doc d'une techno produite par l'Éclaireur avant la construction). Chaque page cite ses sources.

Structure et règles strictes : `.vibe/skills/lire-memoire/SKILL.md` et `.vibe/skills/ecrire-memoire/SKILL.md` (mode d'emploi complet : `wiki/SCHEMA.md`). **Lecture/écriture = connecteur vault-mcp, par la session uniquement** (les sous-agents n'ont pas les outils MCP : la session cherche et cite, ils déposent leurs productions dans `usine/.factory/import/` que la session importe). Après l'index, toute session CHERCHE dans toute la mémoire (un mot-clé à la fois, `search_simple` via le connecteur, plus de repli local depuis v0.9.0) : les leçons d'un projet servent aux autres. Le log `wiki/log.md` ne reçoit que des faits d'opérations exécutées, au format `## [AAAA-MM-JJ] opération|décision|session | titre`.

## Le CLI `usine\factory.ps1` (inspiré de specify-cli / github/spec-kit)

Un seul script PowerShell, aucune dépendance. La feature active se lit dans `usine\.factory\active.json` (override `$env:FACTORY_FEATURE`), jamais déduite de la branche git.
- `active.json` gagne un champ `gates` (amendement 14/12) : `{"gate1":"pending|passed","gate2":"pending|changes|passed"}` — renseigné par la session aux gates humaines, affiché par `status`.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\usine\factory.ps1 init -Nom "mon-logiciel"
powershell -NoProfile -ExecutionPolicy Bypass -File .\usine\factory.ps1 new mon-slug -Json
powershell -NoProfile -ExecutionPolicy Bypass -File .\usine\factory.ps1 check -RequireCadrage -RequirePlan -Json   # gate des agents, exit 1 si KO
powershell -NoProfile -ExecutionPolicy Bypass -File .\usine\factory.ps1 status -Json
powershell -NoProfile -ExecutionPolicy Bypass -File .\usine\factory.ps1 template cadrage-spec -Json
```

- `init` : scaffold via `nouveau-logiciel.ps1` (repo git main/dev, `.vibe`, `usine\factory.ps1`, pointeur `vault.json` connecteur + demande d'ingest) + `active.json` écrit dans le NOUVEAU projet (`usine\.factory\active.json`).
- `new <slug>` : branche `NNN-<slug>`, `active.json` mis à jour, et **demande écrite dans `usine\.factory\demandes-memoire.md`** ; la session crée ensuite `wiki/projets/<categorie>/<logiciel>/plan-v<N>.md` via le connecteur (depuis le gabarit `wiki/_gabarits/plan.md`). `-DryRun` pour prévisualiser.
- `check` : valide AGENTS.md, TOMLs (quotes `'''` équilibrées), skills, et la déclaration `connecteur = "vault-mcp"` de `vault.json`. **Gate des agents en début de mission.** v0.9.0 : cadrage/plan ne sont PAS vérifiables en local (mémoire distante) — la session les vérifie via le connecteur avant de lancer les agents.
- `status` : feature active, branche, plan (chemin NAS, lu par la session via `vault_read`).
- `template <nom>` : chemin NAS du gabarit (`wiki/_gabarits/<nom>.md`), à lire via le connecteur par la session.
