# Software Factory v2 — l'usine

Pattern à copier dans chaque nouveau logiciel. Source de vérité : `..\CDC.md` (validé par Marius le 28/11/2026).

## Créer un nouveau logiciel

Depuis la racine du dépôt :

```powershell
powershell -ExecutionPolicy Bypass -File .\nouveau-logiciel.ps1 -Nom "mon-logiciel"
```

Le script crée : le repo git du projet (branches `main` + `dev`), le `.vibe` de l'usine (commandes + agents) + le CLI `usine\factory.ps1`, et la section mémoire du projet dans le vault du dépôt factory (`vault/` à la racine).

## Le cycle d'un logiciel (CDC section 3)

1. **Session dédiée** ouverte sur le dossier du projet → `/cadrage` → conversation + maquettes + éléments numérotés F1, F2... → Marius dit « cadré ».
2. **Session NEUVE** → `/construire` : la session (architecte) découpe le cadrage en lots (`plan-v<N>.md` dans le vault) ; pour chaque lot trop spécial/ambigu elle engendre l'**Éclaireur** (fiche `wiki\technos\` à preuves exécutées) ; puis le Bâtisseur code tout depuis le cadrage + le plan + les fiches technos des lots, s'auto-teste (agent-desktop / agent-browser), joue la CI ; l'Examinateur révise (PASS / CHANGES, 3 tours max) ; remise au goût.
3. **Goût humain** : l'app et les maquettes côte à côte ; puis merge manuel `feature` → `dev` par Marius.
4. **Publier** : `/merge` (dev → main + tag de version + déploiement à la cible du projet). Prérequis : CI verte au commit final (amendement 8/12).

## Les petites modifs (CDC section 4)

Session dédiée → `/modif <description>` → le Retoucheur (critères d'éligibilité + escalade) → goût de Marius → merge manuel `feature` → `dev`.

## Au quotidien

- `/audit` : lint du coffre (contradictions, orphelins, sources, secrets, archivage raw), à la demande de Marius.
- Mesures : automatiques via `.vibe/mesures-auto.ps1` (hooks + mode passe), une ligne dans `wiki\projets\<logiciel>\mesures.md` ; le compteur Vibe (€) reste le relevé occasionnel de Marius.

## Les agents (`.vibe/agents/`, subagents, modèles par profil : Bâtisseur/Examinateur en `mistral-large-4` thinking high, Éclaireur/Retoucheur en `ml4-medium` (preset `[[models]]` local, thinking medium, amendement 7/12))

- `batisseur` : construit le logiciel complet, auto-teste, archive ses preuves, met à jour la mémoire.
- `examinateur` : verdict PASS ou CHANGES, ne code jamais, ne compile jamais dans le wiki.
- `retoucheur` : la voie rapide `/modif`.
- `eclaireur` : documente UNE techno/feature inconnue (preuves exécutées uniquement, 10 essais max par obstacle, jamais de secret) et rend une fiche `wiki\technos\` au gabarit avec recommandation GO / voie alternative / ABANDON. Spawné par la session pendant `/construire`, jamais appelé directement.
- `reviewer-ux` : station UX (amendement 8/12) — persona d'utilisateur réel critique, découvre les défauts lui-même via agent-desktop sur l'exe release (aucune liste préétablie), verdict PASS/CHANGES bloquant sur le mesurable, preuves dans `raw/projets/<logiciel>/preuves/`. Spawné en fin de `/construire` (après PASS Examinateur) et des `/modif` touchant l'interface. Modèle `ml4-medium`. Boucle (amendement 9/12) : jamais de tour par bug, UN seul appel de fix avec la liste complète (Retoucheur si 1-2 petits bugs locaux, Bâtisseur sinon), re-vérification ciblée sur le diff.
- Règle commune test UI (agent-desktop / agent-browser, doctrine 6/12) : actions headless uniquement, fenêtre jamais focalisée ni minimisée (derrière les autres, 1280x720), un seul pilote par fenêtre ; le codeur s'auto-teste sur son instance `tauri dev`, l'Examinateur teste l'exe release de la branche (contrôle de version + canary `http://tauri.localhost/` anti-mock). Détail dans le CDC et les TOML.

## Les commandes (`.vibe/skills/`)

`/cadrage`, `/construire`, `/modif`, `/merge`, `/audit` (commandes de Marius) + `lire-memoire`, `ecrire-memoire` (protocoles mémoire pour les agents).

## La mémoire (format LLM Wiki)

Coffre : `vault/`, à la racine du dépôt factory (le dépôt peut être cloné où que ce soit, aucun chemin absolu). Deux couches aux rôles stricts, d'après le pattern LLM Wiki de Karpathy :

- `raw\projets\<logiciel>\` : les **sources immuables** (cadrages validés, maquettes, retours de goût de Marius, preuves d'exécution). Écrites une fois, jamais retouchées.
- `wiki\` : la **synthèse maintenue par les agents** : `index.md` (catalogue, lu en premier), `log.md` (chronologie), hubs de projets, `attentes.md`, `etat.md`, mesures, fiches `connaissances\` (**réactif** : leçons apprises d'erreurs rencontrées) et `technos\` (**préventif** : doc d'une techno produite par l'Éclaireur avant la construction). Chaque page cite ses sources.

Structure et règles strictes : `.vibe/skills/lire-memoire/SKILL.md` et `.vibe/skills/ecrire-memoire/SKILL.md`.

## Le CLI `usine\factory.ps1` (inspiré de specify-cli / github/spec-kit)

Un seul script PowerShell, aucune dépendance. La feature active se lit dans `usine\.factory\active.json` (override `$env:FACTORY_FEATURE`), jamais déduite de la branche git.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\usine\factory.ps1 init -Nom "mon-logiciel"
powershell -NoProfile -ExecutionPolicy Bypass -File .\usine\factory.ps1 new mon-slug -Json
powershell -NoProfile -ExecutionPolicy Bypass -File .\usine\factory.ps1 check -RequireCadrage -RequirePlan -Json   # gate des agents, exit 1 si KO
powershell -NoProfile -ExecutionPolicy Bypass -File .\usine\factory.ps1 status -Json
powershell -NoProfile -ExecutionPolicy Bypass -File .\usine\factory.ps1 template cadrage-spec -Json
```

- `init` : scaffold via `nouveau-logiciel.ps1` (repo git main/dev, `.vibe`, `usine\factory.ps1`, section vault) + `active.json` écrit dans le NOUVEAU projet (`usine\.factory\active.json`).
- `new <slug>` : branche `NNN-<slug>`, `wiki\projets\<logiciel>\plan-v<N>.md` depuis le gabarit, `active.json` mis à jour. `-DryRun` pour prévisualiser.
- `check` : valide AGENTS.md, TOMLs (quotes `'''` équilibrées), skills, vault, cadrage/plan si requis. **Gate des agents en début de mission.**
- `status` : feature active, branche, plan, tâches cochées.
- `template <nom>` : chemin d'un gabarit du vault (`wiki\_gabarits\`).
