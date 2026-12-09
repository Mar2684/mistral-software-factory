---
name: merge
description: Publication d'une version (factory v2) : release check (tout à jour), merge dev vers main, tag de version, déploiement à la cible du projet.
user-invocable: true
disable-model-invocation: true
---

# /merge — publier une version déployée (CDC v2, section 7)

La session exécute, sur décision explicite de Marius (après son goût) :

1. Vérifie que `dev` est propre et que sa CI passe (joue les tests si du code a changé depuis le dernier PASS).
2. **Release check (obligatoire avant toute publication)** : le projet, ses dépendances et ses fichiers vault doivent être à jour. Si un point est KO : stoppe, liste ce qui manque, corrige (resync depuis le pattern, complète le vault), re-vérifie. Jamais de publication avec un check KO.
   - **Outils** : `git --version` ; pour une app Tauri aussi `node --version`, `npm --version`, `cargo --version`.
   - **Vault** (`vault/`, racine du dépôt factory) : `wiki\index.md`, `wiki\log.md`, `wiki\_gabarits\` (cadrage-spec, fiche-techno, plan), `raw\projets\<logiciel>\` existe ; dans `wiki\projets\<logiciel>\` : hub `<logiciel>.md`, `attentes.md`, `etat.md`, le `plan-v<N>.md` pointé par `active.json` ; hub référencé dans `index.md`.
   - **Synchro projet vs pattern factory** (hash SHA256) : `usine\factory.ps1`, `.vibe\hooks.toml`, `.vibe\mesures-auto.ps1`, chaque `.vibe\skills\<s>\SKILL.md`, chaque `.vibe\agents\*.toml` doivent être identiques au dépôt factory :
     ```powershell
     $ptr = Get-Content "usine/.factory/vault.json" -Raw | ConvertFrom-Json; $pat = Split-Path $ptr.vault -Parent   # racine du dépôt factory, aucun chemin absolu en dur
     Get-ChildItem .vibe\agents\*.toml, .vibe\skills\*\SKILL.md, .vibe\hooks.toml, .vibe\mesures-auto.ps1, usine\factory.ps1 | ForEach-Object {
       $rel = $_.FullName.Substring($PWD.Path.Length + 1)
       if ($rel.StartsWith(".vibe")) { $rel = "usine\" + $rel }
       $src = Join-Path $pat $rel
       if (-not (Test-Path $src)) { Write-Host "ABSENT DU PATTERN: $rel" }
       elseif ((Get-FileHash $_.FullName -Algorithm SHA256).Hash -ne (Get-FileHash $src -Algorithm SHA256).Hash) { Write-Host "DIFFERE DU PATTERN: $rel (recopier depuis $src)" }
     }
     ```
     Toute ligne affichée = resynchroniser depuis le pattern avant de continuer.
   - **Git** : `git status --porcelain` vide (arbre propre), branche courante = branche d'`usine\.factory\active.json`.
3. `git checkout main && git merge --no-ff dev`.
4. Tag de version : lis les tags existants (`git tag`), incrémente le mineur (v1.0 → v1.1) ; premier tag = `v1.0`. Pose le tag.
5. Déploie à la cible déclarée dans la mémoire (`wiki\projets\<logiciel>\attentes.md`, cartouche ; coffre `vault/` (racine du dépôt factory)) :
   - app locale (Tauri) : build de l'app + copie de l'artefact au chemin où Marius lance le logiciel (chemin du cartouche),
   - site web : la procédure écrite au cadrage ; procédure absente : stoppe et demande-la à Marius (elle sera mémorisée).
6. Pousse si un remote existe ; échec de push : mémo « sauvegarde en attente », non bloquant.
7. **Mise à jour de la mémoire** (ingest complet selon `.vibe/skills/ecrire-memoire/SKILL.md`) : `wiki\projets\<logiciel>\etat.md` (version publiée, tag, chemin de déploiement vérifié), `wiki\index.md` (résumé mis à jour), `wiki\log.md` (entrée `## [date] publication | <logiciel> v<x.y>`). Une version publiée que la mémoire ne décrit pas est une dérive.
8. Rends compte : release check OK, version publiée, tag posé, où c'est déployé, comment le lancer.

`main` ne reçoit JAMAIS de travail direct, hors branche `hotfix` (réparer la version déployée au plus vite, puis rapporter la correction vers `dev`).
