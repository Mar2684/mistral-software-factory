---
name: lire-memoire
description: Lire la mémoire vault de la factory v2 : index d'abord, puis notes ciblées seulement, jamais tout relire.
user-invocable: false
---

# Lire la mémoire (factory v2)

La mémoire est le coffre Obsidian `C:\Users\mariu\Documents\vault`. Le projet courant = `projets\<logiciel>\` (le nom du dossier du projet).

## Protocole de lecture (toujours le même)

1. **`index.md` d'abord, toujours** : c'est la carte du coffre. Il dit quelle note existe, où, et pourquoi elle t'intéresse. Tu ne lis ensuite QUE les notes ciblées. Un projet = une ligne dans l'index → son hub `projets\<logiciel>\<logiciel>.md` porte la description du projet et la liste de ses notes.
2. Besoin de chronologie (« qu'est-ce qui s'est passé récemment sur ce projet ? ») : **`log.md`**, en partant du bas (le plus récent).
3. Puis, selon le besoin (et RIEN de plus) :
   - **Nouveau projet / avant de coder** : après l'index, lis TOUTE fiche de `connaissances\` pertinente à ta stack ou à tes dépendances (repérée depuis l'index). La mémoire est la première source d'information : un piège déjà fiché ne se paie jamais deux fois ; on ne cherche ailleurs (web, essais) qu'après elle.
   - **Petite modif** : `attentes.md` (attentes + interdits) puis `etat.md` (structure réelle). C'est tout ; ne lis le code que ciblé.
   - **Grosse passe / reprise complète** : `cadrage\cadrage.md` + `attentes.md` + `etat.md`.
   - **Question de fidélité visuelle** : la maquette concernée dans `cadrage\`.
   - **Problème rencontré** (bug, dépendance, piège) : la fiche correspondante dans `connaissances\` (repérée depuis l'index ou la section `## Liens` d'une note).
   - **Une question se pose** (discussion, investigation) : cherche dans l'index une fiche, y compris **(Q&R)**, couvrant le sujet AVANT de rechercher : la réponse a peut-être déjà été prouvée et fichée, et sa preuve vaut mieux qu'une re-recherche.
   - **Mesures** : `mesures.md` du projet ; le `mesures.md` global ne se lit que pour un bilan demandé.

## Règles

- Ne JAMAIS lire tout le coffre ni toute la section d'un projet : chaque note fait ~80 lignes max et se lit pour un besoin précis.
- Les liens `[[...]]` dans une note sont le chemin de lecture naturel : suis-les au lieu de deviner.
- Une note contredit le code ? La réalité (le code) gagne : signale la dérive, et corrige la note (selon ecrire-memoire, ingest complet : note + index + log) si tu es le Retoucheur sur le fichier touché.
