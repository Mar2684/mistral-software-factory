# Gabarit — fiche techno (wiki\technos\)

Provenance : usine factory v2, 2026-12-06, amendement 6/12. Ce gabarit est imposé à toute fiche de `wiki/technos/`.

Rôle du dossier : `technos/` = **préventif**. Une fiche y est produite par l'**Éclaireur** AVANT la construction, quand un lot du plan est jugé trop spécial/ambigu pour le Bâtisseur seul. (Ne pas confondre avec `connaissances/` = **réactif**, leçons apprises APRÈS une erreur.)

Règles : une fiche par techno (slug = nom de la techno, ex. `vite.md`, `tauri-v2.md`) ; si une fiche existe déjà sur le sujet, extension ciblée en place, jamais de doublon ; preuves exécutées uniquement (10 essais max par obstacle, puis recommandation) ; jamais de secret ; ≤ ~80 lignes (sinon scinder) ; ingest complet (ligne `wiki/index.md` section Technos + entrée `wiki/log.md`) ; le Bâtisseur lit la fiche de son lot AVANT de coder ce lot.

## Gabarit imposé

```
# <Techno> (<version>) — <ce que ça apporte au lot>
Date: AAAA-MM-JJ | Type: fiche techno | Projet: <logiciel>
Provenance : eclaireur, <date>, lot <nom du lot> de [[wiki/projets/<logiciel>/plan-v<N>|plan-v<N>]]
Sources : URLs (doc officielle d'abord) + versions + date de consultation

## Problème
Ce que le lot doit obtenir (contexte du projet).

## Preuve
Commandes EXÉCUTÉES + sorties RÉELLES collées + versions + plateforme. Jamais « devrait permettre ».

## Solution
Setup / contrat reproductible, étape par étape.
Promesse d'interface niveau machine (ex. `choisir_coup(etat: dict) -> str`).
Commande « revie canari » à rejouer plus tard pour vérifier que la fiche n'a pas pourri.

## Pièges
Avec preuves (versions testées, comportements réels constatés).

## Recommandation
GO / voie alternative / ABANDON — une phrase : ce qui marche, ce qui bloque.

## Voir aussi
- [[wiki/projets/<logiciel>/<logiciel>|<logiciel>]] (hub du projet)
- [[fiches liées]]
```
