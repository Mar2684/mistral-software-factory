---
name: merge
description: Publication d'une version (factory v2) : merge dev vers main, tag de version, déploiement à la cible du projet.
user-invocable: true
disable-model-invocation: true
---

# /merge — publier une version déployée (CDC v2, section 7)

La session exécute, sur décision explicite de Marius (après son goût) :

1. Vérifie que `dev` est propre et que sa CI passe (joue les tests si du code a changé depuis le dernier PASS).
2. `git checkout main && git merge --no-ff dev`.
3. Tag de version : lis les tags existants (`git tag`), incrémente le mineur (v1.0 → v1.1) ; premier tag = `v1.0`. Pose le tag.
4. Déploie à la cible déclarée dans la mémoire (`wiki\projets\<logiciel>\attentes.md`, cartouche ; coffre `C:\Users\mariu\Documents\vault`) :
   - app locale (Tauri) : build de l'app + copie de l'artefact au chemin où Marius lance le logiciel (chemin du cartouche),
   - site web : la procédure écrite au cadrage ; procédure absente : stoppe et demande-la à Marius (elle sera mémorisée).
5. Pousse si un remote existe ; échec de push : mémo « sauvegarde en attente », non bloquant.
6. **Mise à jour de la mémoire** (ingest complet selon `.vibe/skills/ecrire-memoire/SKILL.md`) : `wiki\projets\<logiciel>\etat.md` (version publiée, tag, chemin de déploiement vérifié), `wiki\index.md` (résumé mis à jour), `wiki\log.md` (entrée `## [date] publication | <logiciel> v<x.y>`). Une version publiée que la mémoire ne décrit pas est une dérive.
7. Rends compte : version publiée, tag posé, où c'est déployé, comment le lancer.

`main` ne reçoit JAMAIS de travail direct, hors branche `hotfix` (réparer la version déployée au plus vite, puis rapporter la correction vers `dev`).
