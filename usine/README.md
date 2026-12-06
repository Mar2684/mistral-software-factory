# Software Factory v2 — l'usine

Pattern à copier dans chaque nouveau logiciel. Source de vérité : `..\CDC.md` (validé par Marius le 28/11/2026).

## Créer un nouveau logiciel

Depuis le dossier `v2` :

```powershell
powershell -ExecutionPolicy Bypass -File .\nouveau-logiciel.ps1 -Nom "mon-logiciel"
```

Le script crée : le repo git du projet (branches `main` + `dev`), le `.vibe` de l'usine (commandes + agents), et la section mémoire du projet dans le vault Obsidian (`C:\Users\mariu\Documents\vault`).

## Le cycle d'un logiciel (CDC section 3)

1. **Session dédiée** ouverte sur le dossier du projet → `/cadrage` → conversation + maquettes + éléments numérotés F1, F2... → Marius dit « cadré ».
2. **Session NEUVE** → `/construire` : le Bâtisseur code tout, s'auto-teste (agent-desktop / agent-browser), joue la CI ; l'Examinateur révise (PASS / CHANGES, 3 tours max) ; remise au goût.
3. **Goût humain** : l'app et les maquettes côte à côte ; puis merge manuel `feature` → `dev` par Marius.
4. **Publier** : `/merge` (dev → main + tag de version + déploiement à la cible du projet).

## Les petites modifs (CDC section 4)

Session dédiée → `/modif <description>` → le Retoucheur (critères d'éligibilité + escalade) → goût de Marius → merge manuel `feature` → `dev`.

## Au quotidien

- `/audit` : contrôle mémoire vs code, à la demande de Marius.
- Mesures : compteur Vibe lu avant/après, une ligne dans `mesures.md` du projet (étalon-or, pas de journal séparé).

## Les agents (`.vibe/agents/`, subagents, modèle fort mistral-large-4)

- `batisseur` : construit le logiciel complet, auto-teste, met à jour la mémoire.
- `examinateur` : verdict PASS ou CHANGES, ne code jamais.
- `retoucheur` : la voie rapide `/modif`.

## Les commandes (`.vibe/skills/`)

`/cadrage`, `/construire`, `/modif`, `/merge`, `/audit` (commandes de Marius) + `lire-memoire`, `ecrire-memoire` (gabarits pour les agents).

## La mémoire

Coffre Obsidian : `C:\Users\mariu\Documents\vault`. Structure et règles strictes : `.vibe/skills/ecrire-memoire/SKILL.md`. Un projet = une section `projets\<logiciel>\` ; les apprentissages transverses vivent dans `connaissances\`.
