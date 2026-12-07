# Mistral Software Factory

L'usine v2 de Marius : une factory d'agents IA (sessions Vibe) qui produit des logiciels complets en une seule grosse passe, branchée sur une mémoire Obsidian globale, avec une doctrine GitHub en couches.

## Contenu du dépôt

- `CDC.md` : le cahier des charges validé (source de vérité de l'architecture).
- `nouveau-logiciel.ps1` : installe un nouveau logiciel depuis le pattern usine (repo git `main` + `dev`, `.vibe`, section mémoire dans le vault).
- `usine/` : le pattern à copier dans chaque projet :
  - `.vibe/skills/` : les commandes `/cadrage`, `/construire`, `/modif`, `/merge`, `/audit` + les gabarits mémoire `lire-memoire`, `ecrire-memoire`.
  - `.vibe/agents/` : les 3 agents (`batisseur`, `examinateur`, `retoucheur`), instructions inline, modèle fort.
  - `.vibe/hooks.toml` + `.vibe/mesures-auto.ps1` : télémétrie automatique des passes (tokens, durée).
  - `AGENTS.md` : consignes permanentes chargées dans toute session ouverte sur un projet.
  - `factory.ps1` : CLI du projet (`init` / `new` / `check` / `status` / `template`), état dans `usine\.factory\active.json`.

## Le cycle d'un logiciel

1. `/cadrage` (session dédiée) : conversation, maquettes, éléments numérotés F1, F2... jusqu'au mot « cadré ».
2. `/construire` (session NEUVE) : le Bâtisseur code tout, s'auto-teste (UI + CI), l'Examinateur révise (PASS / CHANGES, 3 tours max).
3. Goût humain : l'app et les maquettes côte à côte.
4. Merge manuel `feature` → `dev` par Marius.
5. `/merge` : publie `dev` → `main` (tag de version + déploiement à la cible du projet).

Les petites modifs passent par `/modif` (voie rapide : Retoucheur branché sur la mémoire, escalade si hors grille). La mémoire vit dans un coffre Obsidian hors des repos git des projets.

## Doctrine GitHub (ce dépôt comme les projets)

| Branche | Rôle |
|---|---|
| `feature/*`, `factory/*`, `hotfix/*` | le travail (grosse passe, modif, réparation) |
| `dev` | l'intégration : tout ce que Marius a goûté |
| `main` | la version déployée |

Règles :

- On modifie tout sur `dev` (ou sur une branche de travail qu'on y fusionne après goût) : jamais de travail direct sur `main`.
- Exception : une branche `hotfix/*` rejoint `main` directement pour réparer la version déployée, puis la correction est rapportée vers `dev`.
- Chaque merge `dev` → `main` = une version : un tag `vX.Y` posé au moment du merge, et le fichier `VERSION` à la racine mis à jour.
- CI verte au commit final avant tout merge `dev` → `main` (« Ran 0 tests » = échec, amendement 8/12).

## Créer un nouveau logiciel

Depuis la racine de ce dépôt :

```powershell
powershell -ExecutionPolicy Bypass -File .\nouveau-logiciel.ps1 -Nom "mon-logiciel"
```

Le script crée le repo du logiciel (branches `main` + `dev`), copie le `.vibe` et le CLI `usine\factory.ps1` de l'usine, et crée la section mémoire du projet dans le vault Obsidian. Ensuite : session dédiée → `/cadrage` → « cadré » → session NEUVE → `/construire`.

## Version

La version courante vit dans le fichier `VERSION`. État initial : `v0.1.0`. Chaque publication sur `main` incrémente le numéro mineur (`v0.1.0` → `v0.2.0` → ...).
