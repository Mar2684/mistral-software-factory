# Mistral Software Factory

Une **factory d'agents IA** (sessions [Vibe](https://mistral.ai)) qui produit des logiciels complets en une grosse passe, branchée sur une **mémoire wiki globale** (le vault), avec une doctrine GitHub en couches.

> En une phrase : tu cadres le besoin, la factory le découpe en lots, des agents spécialisés codent / relisent / testent l'UI, et toi tu goûtes puis tu publies.

## Sommaire

- [Applications prêtes à l'emploi](#applications-prêtes-à-lemploi)
1. [Prérequis](#1-prérequis)
2. [Installation from scratch](#2-installation-from-scratch)
3. [Vérifier que tout est à jour avant de publier (release check)](#3-vérifier-que-tout-est-à-jour-avant-de-publier-release-check)
4. [Créer un projet et son cycle de vie](#4-créer-un-projet-et-son-cycle-de-vie)
5. [Toutes les commandes](#5-toutes-les-commandes)
6. [Comment fonctionne la factory](#6-comment-fonctionne-la-factory)
7. [FAQ — problèmes rencontrés et points essentiels](#7-faq--problèmes-rencontrés-et-points-essentiels)
8. [Structure du dépôt](#8-structure-du-dépôt)
9. [Version et doctrine GitHub](#9-version-et-doctrine-github)
10. [Recommandations d'utilisation](#10-recommandations-dutilisation)
11. [factory-dashboard : installer et utiliser](#11-factory-dashboard--installer-et-utiliser)

---

## Applications prêtes à l'emploi

| Application | Version | Installeur (NSIS) | Portable |
|---|---|---|---|
| **factory-dashboard** | 1.1.0 | [factory-dashboard_1.1.0_x64-setup.exe](releases/factory-dashboard/factory-dashboard_1.1.0_x64-setup.exe) | [factory-dashboard_1.1.0_x64.exe](releases/factory-dashboard/factory-dashboard_1.1.0_x64.exe) |

**factory-dashboard** : le tableau de bord de la factory — vue d'ensemble du vault et des logs Vibe (sessions en cours, tokens), projets et repos git (graphe de branches, commits, PR/checks GitHub), coûts. App Tauri v2 Windows, **lecture seule** : elle ne modifie jamais le vault ni les repos git.

**Installation** : télécharge l'installeur NSIS (`*_setup.exe`), double-clic, suis l'assistant. La version portable (`*_x64.exe`) se lance sans installation, directement depuis un dossier ou une clé USB. Prérequis : Windows 11 (runtime WebView2 evergreen, préinstallé). Détails : [releases/factory-dashboard/README.md](releases/factory-dashboard/README.md).

---

## 1. Prérequis

| Outil | Pourquoi | Comment vérifier |
|---|---|---|
| Windows + PowerShell | fait tourner `factory.ps1` et `nouveau-logiciel.ps1` | `$PSVersionTable.PSVersion` |
| `git` | repos, branches, tags des projets | `git --version` |
| Node.js + npm | front vanilla TS/Vite + CLI Tauri | `node --version`, `npm --version` |
| Rust (`cargo`, `rustc`) | backend des apps Tauri v2 | `cargo --version` |
| Un compte Vibe (Mistral) + l'app desktop | les sessions d'agents qui construisent | — |
| Le **vault sur le NAS** + le connecteur **vault-mcp** | mémoire UNIQUE de Marius (3 couches : `raw/` sources immuables, `wiki/` synthèse, `wiki/SCHEMA.md` mode d'emploi ; projets séparés en `perso/` et `factory/`). v0.9.0 (14/12) : plus de copie locale, le NAS est la source unique | `vault_read wiki/index.md` via le connecteur |

`git` et PowerShell sont obligatoires ; Node/Rust ne servent que pour les projets web/Tauri.

## 2. Installation from scratch

```powershell
# 1. Cloner ce dépôt
git clone <url-de-ce-depot> "IA Factory"
cd "IA Factory"

# 2. Le coffre mémoire vit sur le NAS (connecteur vault-mcp), PAS dans ce dépôt
#    v0.9.0 (14/12) : plus de dossier vault/ ici, plus de squelette publié sur GitHub.
#    Le connecteur vault-mcp doit être actif dans la session Vibe (Vibe Work, ou /connectors dans le CLI/Desktop).

# 3. Créer un premier logiciel (sa section mémoire sera créée sur le NAS par la session)
#    -Categorie factory (défaut) ou perso (mémoire de tous les jours)
powershell -ExecutionPolicy Bypass -File .\nouveau-logiciel.ps1 -Nom "mon-logiciel"   # -Categorie factory par défaut ; -Categorie perso pour un logiciel perso
```

`nouveau-logiciel.ps1` crée le repo du logiciel (branches `main` + `dev`), copie le `.vibe` de l'usine (skills + agents + hooks) et le CLI `usine\factory.ps1`, écrit le pointeur `usine/.factory/vault.json` (`connecteur = "vault-mcp"` + catégorie, jamais versionné) et la **demande d'ingest mémoire** dans `usine/.factory/demandes-memoire.md`. La session l'exécute ensuite via le connecteur (création des sections `wiki/projets/<categorie>/<nom>/` et `raw/projets/<categorie>/<nom>/`, ligne index, entrée log sur le NAS).

## 3. Vérifier que tout est à jour avant de publier (release check)

Avant toute publication, le skill `/merge` exécute un **release check** obligatoire (étape 2 du skill, [voir le code](usine/.vibe/skills/merge/SKILL.md)) : si un point est KO, la publication est stoppée jusqu'à correction. Il vérifie :

- **les outils** : `git` (obligatoire), `node`/`npm`/`cargo`/`rustc` pour les apps Tauri ;
- **la mémoire (NAS, via le connecteur vault-mcp, vérifiée par la session)** : `vault_read` de `wiki/index.md`, `wiki/log.md`, `wiki/SCHEMA.md`, les gabarits `wiki/_gabarits/`, `vault_list` de `raw/projets/<categorie>/<logiciel>/` ;
- **la section mémoire du projet sur le NAS** : hub, `attentes.md`, `etat.md`, `plan-v<N>.md` actif, hub référencé dans `index.md` ;
- **la synchro du projet vs le pattern factory** : hash SHA256 de `usine\factory.ps1`, `.vibe\hooks.toml`, `.vibe\mesures-auto.ps1`, chaque skill et chaque TOML d'agent comparés au dépôt factory — toute divergence est resynchronisée avant publication ;
- **git** : arbre de travail propre, branche courante = branche d'`active.json`.

## 4. Créer un projet et son cycle de vie

```powershell
cd "C:\...\Projets\mon-logiciel"
.\usine\factory.ps1 new ma-feature        # branche 001-ma-feature + plan-v1.md + active.json
```

Puis, dans Vibe, en sessions dédiées :

1. `/cadrage` → conversation + maquettes + éléments numérotés F1, F2... jusqu'au mot « cadré » (archivé dans `raw\projets\<categorie>\<logiciel>\cadrage\`) ;
2. session **neuve** → `/construire` : découpage en lots (`plan-v<N>.md`), Éclaireur si techno inconnue, Bâtisseur qui code, auto-tests + CI, Examinateur (PASS/CHANGES), Reviewer-UX sur l'exe ;
3. **goût humain** : l'app et les maquettes côte à côte, retours de goût archivés verbatim dans `raw\` ;
4. merge manuel `feature` → `dev` ;
5. `/merge` : release check, puis publie `dev` → `main` + tag `vX.Y` + déploiement selon la cible du projet.

Les petites modifs passent par `/modif` (voie rapide Retoucheur). `/audit` linte le vault à la demande.

## 5. Toutes les commandes

### CLI `usine\factory.ps1` (depuis la racine d'un projet)

| Commande | Rôle |
|---|---|
| `init -Nom <nom>` | scaffold d'un nouveau logiciel via `nouveau-logiciel.ps1` (depuis la racine du dépôt factory) |
| `new <slug>` | branche `NNN-<slug>`, `active.json` mis à jour, demande de plan dans `usine/.factory/demandes-memoire.md` (le `plan-v<N>.md` est créé par la session via le connecteur) (`-DryRun`, `-Json`) |
| `check [-RequireCadrage] [-RequirePlan]` | **gate des agents** : AGENTS.md, TOML valides, skills, déclaration `connecteur = "vault-mcp"` ; cadrage/plan distants (vérifiés par la session via le connecteur) ; `exit 1` si KO |
| `status` | feature active, branche, plan (chemin NAS, lu par la session via `vault_read`) |
| `template <nom>` | chemin NAS d un gabarit (`wiki/_gabarits/<nom>.md`, lu via le connecteur par la session) |

### Skills (commandes Vibe, depuis un dossier de projet)

| Commande | Rôle |
|---|---|
| `/cadrage` | mener le cadrage jusqu'au « cadré » (US/FR/SC, maquettes, cartouche) |
| `/construire` | la grosse passe : plan en lots → Éclaireur(s) → Bâtisseur → Examinateur → Reviewer-UX → fix → recheck |
| `/modif <desc>` | voie rapide (Retoucheur) pour les petites modifs, escalade si hors grille |
| `/merge` | **release check** + publie `dev` → `main` (CI verte requise, tag, déploiement) |
| `/audit` | lint du coffre (contradictions, orphelins, secrets, archivage raw) |
| `lire-memoire` / `ecrire-memoire` | protocoles mémoire pour les agents (lire le vault avant, tracer après) |

## 6. Comment fonctionne la factory

### La mémoire : le vault unique de Marius (3 couches, rôles stricts)

Le vault est la base de connaissance **unique** de Marius (logiciels, usine, concepts, perso), pas seulement la mémoire de la factory. Structure depuis la réorganisation du 11/12 (pattern Karpathy) :

- `raw\projets\<perso|factory>\<logiciel>\` : **sources immuables** (cadrages validés, maquettes, retours de goût verbatim, preuves d'exécution). Écrit une fois, jamais retouché.
- `wiki\` : **synthèse maintenue par les agents** : `index.md` (catalogue, lu en premier), `SCHEMA.md` (mode d'emploi du coffre = source de vérité des conventions), `log.md` (chronologie append-only, **faits d'opérations exécutées uniquement**, format `## [AAAA-MM-JJ] opération|décision|session | titre`), hubs de projets en `projets\perso\` (logiciels de Marius) et `projets\factory\` (outillage de l'usine), `attentes.md`, `etat.md`, `connaissances\` (leçons **réactives** post-erreur, Q&R), `technos\` (fiches **préventives** de l'Éclaireur), `concepts\`, `personnes\`, `perso\` (zone personnelle, jamais touchée par la factory). Règles : liens `[[...]]`, pages courtes (~80 lignes max), chaque page cite ses sources, aucun secret dans le vault.
- v0.9.0 (14/12) : le coffre vit **uniquement sur le NAS**, plus aucun dossier `vault/` dans les dépôts ni sur GitHub. Seule la session a le connecteur vault-mcp ; les sous-agents reçoivent les extraits dans leurs missions et déposent leurs productions dans `usine/.factory/import/` (importées par la session via `vault_import_file`).

Toute session lit la mémoire **avant** de répondre — l'index (`vault_read`), PUIS une **recherche pleine mémoire** (un mot-clé à la fois, `search_simple` via le connecteur **vault-mcp**, plus de repli local depuis v0.9.0 : les leçons d'un projet servent aux autres). Toute action qui change la réalité se termine par sa trace dans la mémoire (écrite par la session via le connecteur).

### La pipeline d'une passe

```mermaid
flowchart LR
    A["/cadrage/"] --> B[plan-vN.md : lots F1..Fn]
    B --> C{techno inconnue ?}
    C -->|oui| D[Éclaireur : fiche wiki/technos avec preuves]
    C -->|non| E[Bâtisseur : code + auto-test + CI]
    D --> E
    E --> F[Examinateur : PASS / CHANGES, 3 tours max]
    F -->|CHANGES| E
    F -->|PASS| G{GATE 2 : Marius teste l'exe release lui-même}
    G -->|CHANGES| H[Retoucheur : retour verbatim raw/ + cadrage v2, relance Bâtisseur]
    H --> E
    G -->|PASS| I[Finisseur : clôture (build release, releases/, README, vault)]
    I --> J["/merge/ : release check + dev → main + tag"]
```

### Les agents (`.vibe/agents/`, sous-agents de la session)

| Agent | Rôle | Modèle |
|---|---|---|
| `batisseur` | code le logiciel complet depuis cadrage + plan + fiches, s'auto-teste (UI + CI), archive ses preuves | fort, thinking high |
| `examinateur` | unique reviewer de code, verdict PASS/CHANGES, ne code jamais, 3 tours max | fort, thinking high |
| `eclaireur` | documente UNE techno inconnue (preuves exécutées, 10 essais max, jamais de secret) → fiche `wiki/technos` GO / alternative / ABANDON | `ml4-medium` |
| `retoucheur` | voie rapide `/modif` (petits bugs locaux, réversibles) | `ml4-medium` |
| `finisseur` | spawné sur PASS de la gate 2 (amendement 14/12) : clôture le projet SANS toucher au code (build release, exe dans `releases/`, README, plan nettoyé, vault) ; aucun push/tag GitHub sans accord de Marius | fort |

Règles de la gate 2 (amendement 14/12) : CI verte = prérequis de tout merge `dev` → `main` ; Marius teste lui-même l'exe release ; CHANGES (Marius ou examinateur) → **un seul appel de fix** avec le cahier complet (Retoucheur : retour verbatim + cadrage v2, relance Bâtisseur) ; pas de plafond, Marius arbitre tour par tour ; PASS → Finisseur.

### Hooks et mesures

`.vibe/hooks.toml` + `.vibe/mesures-auto.ps1` : mesures automatiques des sessions (durée, usage cumulé à chaque tour) écrites dans `wiki\projets\<categorie>\<logiciel>\mesures.md`. Le compteur en € reste un relevé manuel.

### Gates

- `factory.ps1 check` en début de toute mission agent ;
- `-RequireCadrage` / `-RequirePlan` pour bloquer si le cadrage ou le plan manque ;
- CI verte au commit final avant tout merge `dev` → `main` (« Ran 0 tests » = échec) ;
- **release check** du skill `/merge` avant toute publication (outils, synchro pattern, vault, git propre).

## 7. FAQ — problèmes rencontrés et points essentiels

**Windows / build**

- *Smart App Control / AppLocker bloque les binaires fraîchement compilés* (`os error 4551`) : retries + purge dans les scripts de build, ou crates 100 % std (zéro C embarqué).
- *L'exe Tauri panique au lancement* (WebView2 `0x800700AA`) : profil EBWebView verrouillé par une ancienne instance → plugin `single-instance` en **premier** plugin, et tuer les processus fantômes.
- *Bundle NSIS < 15 Mo* : `webviewInstallMode` = `skip` ou `downloadBootstrapper`, jamais `offlineInstaller` (+127 Mo).

**Tauri / front**

- `withGlobalTauri` se met sous `app`, pas sous `build` ; `beforeDevCommand` tourne depuis la racine du projet, pas `src-tauri`.
- Depuis une app GUI Windows, tout spawn de console ouvre une fenêtre fantôme → `creation_flags = 0x08000000` (CREATE_NO_WINDOW).
- UI async (refresh auto + clic) : « dernier appel gagne » — numéroter chaque requête et ne rendre que la dernière.
- Les logs Vibe `.json` peuvent être du JSONC (commentaires) : ne jamais faire `unwrap()` sur un parse de log.

**La factory elle-même**

- TOML d'agent : backslash non échappé ou `'''` impair → `factory.ps1 check` les signale (les `\` dans les descriptions doivent être doublés, hors blocs `'''`).
- `thinking = "loose"` dans un TOML d'agent ne fait **rien** : il faut un preset `[[models]]` avec `alias` (ex. `ml4-medium`) et `active_model`.
- Coût d'une session (~5 €/tour) : modèles par profil — `ml4-medium` pour Éclaireur / Retoucheur / Reviewer-UX, modèle fort seulement pour Bâtisseur et Examinateur.
- Le git embarqué (crate `git2`/libgit2) embarque du C → AppLocker ; préférer le `git` CLI externe spawné en lecture seule.
- Un projet pas à jour avec le pattern = drift silencieux : le release check de `/merge` (comparaison de hashes) le détecte, recopier les fichiers signalés.

**Règles absolues**

- `raw\` est immuable, jamais de secret dans le vault, pages wiki courtes (~80 lignes) ;
- merge `dev` → `main` uniquement sur décision humaine + CI verte + release check OK ; tag `vX.Y` au moment du merge ;
- gate 2 humaine : c'est Marius qui découvre les défauts UX sur l'exe release (reviewer-ux supprimé, amendement 14/12) ;
- la mémoire contredit le code ? C'est le code qui gagne : on signale la dérive et on corrige la note.

## 8. Structure du dépôt

| Fichier / dossier | Rôle |
|---|---|
| `CDC.md` | cahier des charges validé — source de vérité de l'architecture (amendements numérotés) |
| `README.md` | ce wiki |
| `VERSION` | version courante (`vX.Y` = tag posé au merge `dev` → `main`) |
| `nouveau-logiciel.ps1` | installe un nouveau logiciel depuis le pattern |
| `releases/factory-dashboard/` | **binaires prêts à l'emploi** (installeur NSIS + exe portable) |
| `usine/` | le pattern copié dans chaque projet (voir `usine/README.md`) |
| `usine/factory.ps1` | CLI du projet (`init` / `new` / `check` / `status` / `template`) |
| `usine/AGENTS.md` | consignes permanentes chargées dans toute session ouverte sur un projet |
| `usine/.vibe/skills/` | `/cadrage`, `/construire`, `/modif`, `/merge`, `/audit` + `lire-memoire`, `ecrire-memoire` + `design-ui` (UI, chargé par le cadreur pour les maquettes et par le Bâtisseur pour le code) |
| `usine/.vibe/agents/` | les 5 TOML d'agents (batisseur, eclaireur, examinateur, retoucheur, finisseur) |
| `usine/.vibe/hooks.toml` + `mesures-auto.ps1` | télémétrie automatique des passes |

## 9. Version et doctrine GitHub

| Branche | Rôle |
|---|---|
| `feature/*`, `factory/*`, `hotfix/*` | le travail |
| `dev` | l'intégration : tout ce qui a été goûté |
| `main` | la version déployée |

Règles : jamais de travail direct sur `main` ; `hotfix/*` rejoint `main` puis est rapporté vers `dev` ; chaque merge `dev` → `main` = une version (tag `vX.Y` + `VERSION` mis à jour, release check OK) ; CI verte au commit final, toujours.

## 10. Recommandations d'utilisation

Conseils d'utilisation, enrichis au fur et à mesure :

- **Une idée de fonctionnalité pour une future app ?** Si, pendant un cadrage ou une discussion avec un agent, une idée pourrait servir à une app, la référencer tout de suite dans le vault comme techno (fiche `wiki/technos/<sujet>.md`) via le skill `ecrire-memoire`. Mieux vaut une fiche préventive écrite à chaud qu'une techno improvisée plus tard.
- **Recherche pleine mémoire avant le web** : après l'index, cherche par mots-clés (un à la fois) dans TOUT le coffre — connecteur vault-mcp (`search_simple`), plus de repli local depuis v0.9.0. Une leçon d'un autre projet (piège Tauri, CSS, PowerShell) sert partout : c'est tout l'intérêt du coffre unique.
- **Toujours passer par une branche** : `factory.ps1 new <slug>`, jamais de travail direct sur `main` ou `dev`.
- **Retours de goût en une seule liste complète**, archivée verbatim dans `raw/`, pas éparpillés message par message.
- **`/audit` après chaque livraison** : lint du vault (contradictions, orphelins, secrets, archivage raw).
- **Zéro secret dans le vault** : on note l'emplacement d'une clé, jamais sa valeur.
- **Techno inconnue** : passer par l'Éclaireur (fiche avec preuves exécutées), pas d'improvisation.
- **Modèles** : `ml4-medium` pour Éclaireur, Retoucheur et Reviewer-UX ; le modèle fort reste réservé au Bâtisseur et à l'Examinateur.
- **`/merge` ne se saute pas** : le release check précède toute publication, même pour une petite version.

## 11. factory-dashboard : installer et utiliser

**factory-dashboard** supervise la factory depuis une app de bureau (Tauri v2, Windows, **lecture seule** : elle ne modifie jamais le vault ni les repos git).

**Installer**

- Recommandé : l'installeur NSIS `releases/factory-dashboard/factory-dashboard_1.1.0_x64-setup.exe` (double-clic, puis suis l'assistant).
- Alternative : la version portable `releases/factory-dashboard_1.1.0_x64.exe`, sans installation (depuis un dossier ou une clé USB).
- Prérequis : Windows 11 avec WebView2 evergreen (préinstallé). Détails : [releases/factory-dashboard/README.md](releases/factory-dashboard/README.md).

**Ce que l'app lit** (jamais d'écriture) :

- le vault : **sur le NAS via le connecteur vault-mcp** (v0.9.0 : plus de copie locale `vault/` ; chantier à part pour factory-dashboard : lire le NAS directement, à arbitrer avec Marius)
- les projets : `%USERPROFILE%\Documents\Projets`
- les logs de sessions Vibe : `%USERPROFILE%\.vibe\logs\session\unified`
- son propre cache : `%LOCALAPPDATA%\com.factory-dashboard.app\`

**Utiliser**

- **Vue d'ensemble** : 6 KPI, sessions en cours, goals actifs.
- **Projets** : une carte cliquable par dossier sous `Documents\Projets`.
- **Détail d'un projet** : fichiers, graphe git (branches, commits), PR et checks GitHub, coûts en tokens.
- Une session « factory » est une session Vibe dont le cwd est sous `Documents\Projets`.
