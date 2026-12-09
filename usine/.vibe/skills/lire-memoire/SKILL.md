---
name: lire-memoire
description: Lire la mémoire de la factory v2 (format LLM Wiki) : wiki\index.md d'abord, puis les pages ciblées seulement ; les sources immuables vivent dans raw\. Jamais tout relire.
user-invocable: false
---

# Lire la mémoire (factory v2 — format LLM Wiki)

Coffre : `vault/`, à la racine du dépôt factory (chemin absolu dans un projet : `usine/.factory/vault.json`). Deux couches, deux rôles, jamais mélangés :

- **`wiki\` = la synthèse**, écrite et maintenue par les agents : c'est ta lecture de travail au quotidien.
- **`raw\` = les sources**, immuables : cadrages validés, maquettes, retours de goût de Marius, preuves d'exécution. On n'y va que pour vérifier un détail exact ; on ne modifie jamais un fichier raw.

Le projet courant = `wiki\projets\<logiciel>\` (le nom du logiciel = le nom du dossier du projet).

## Le protocole de lecture (toujours le même, dans cet ordre)

1. **`wiki\index.md` d'abord, TOUJOURS** : le catalogue du coffre, une ligne par page (lien + résumé). Un projet = une ligne, qui pointe vers son hub `wiki\projets\<logiciel>\<logiciel>.md` (description du projet + une ligne par note du projet + fiches liées).
2. Chronologie (« qu'est-ce qui s'est passé récemment sur ce projet ? ») : **`wiki\log.md`**, en partant du bas (le plus récent est en dernier).
3. Puis, selon ton besoin, RIEN de plus :

| Ton besoin | Ce que tu lis ensuite |
|---|---|
| Nouveau projet, avant de coder | le hub + `attentes.md` + `etat.md` + TOUTE fiche de `wiki\connaissances\` ou `wiki\technos\` pertinente pour ta stack ou tes dépendances (repérée depuis l'index). |
| Passe `/construire` (toi = architecte) | le dossier de cadrage dans `raw\projets\<logiciel>\cadrage\` + le hub + `attentes.md` + `etat.md` + le plan de la passe `plan-v<N>.md` + pour chaque lot sa fiche `wiki\technos\` citée + les fiches `wiki\connaissances\` pertinentes. |
| Tu es le Bâtisseur, avant de coder un lot | la fiche `wiki\technos\` citée dans la ligne `Techno :` du lot (lue AVANT de coder ce lot), puis le cadrage pour les éléments F du lot. |
| Petite modif | `attentes.md` (attentes + interdits), puis `etat.md` (structure réelle). Le code, ciblé seulement. |
| Grosse passe ou reprise | le dossier de cadrage dans `raw\projets\<logiciel>\cadrage\` (cadrage de la passe + maquettes validées), puis `attentes.md` + `etat.md`. |
| Fidélité visuelle | la maquette concernée dans `raw\projets\<logiciel>\cadrage\` (l'app et la maquette se goûtent côte à côte). |
| Bug, dépendance, piège | la fiche correspondante dans `wiki\connaissances\` (repérée depuis l'index ou la section `## Liens` d'une note). |
| Question ouverte, discussion | cherche dans l'index une page couvrant le sujet, y compris **(Q&R)**, AVANT toute recherche : la réponse est peut-être déjà prouvée et fichée. |
| Coûts | `wiki\projets\<logiciel>\mesures.md` ; `wiki\mesures.md` (global) uniquement pour un bilan demandé. |

## Deux dossiers transverses, deux rôles (ne jamais mélanger)

- **`wiki\connaissances\` = RÉACTIF** : une leçon apprise APRÈS une erreur rencontrée (problème → preuve exécutée → solution), écrite par l'agent qui a vécu l'erreur. On la lit quand on retombe sur le sujet.
- **`wiki\technos\` = PRÉVENTIF** : la doc d'une techno/feature AVANT la construction, produite par l'**Éclaireur** quand un lot du plan est jugé trop spécial ou ambigu pour le Bâtisseur. Le Bâtisseur lit la fiche techno de son lot AVANT de coder ce lot.

## wiki\ ou raw\ : la règle de détour

- Comprendre, implémenter, discuter : les pages **wiki** (synthèse vérifiée, datée, sources citées).
- Vérifier un détail exact (le mot de Marius, un pixel d'une maquette, une sortie d'exécution) : le fichier **raw** cité dans la ligne `Sources :` de la page wiki.
- Une page wiki contredit le code ? **La réalité (le code) gagne** : signale la dérive et corrige la note (selon ecrire-memoire, ingest complet) si tu es le Retoucheur sur le fichier touché.

## Règles

- La mémoire est TOUJOURS la première source d'information : on ne cherche ailleurs (web, essais) qu'après elle. Un piège déjà fiché ne se paie jamais deux fois.
- Ne JAMAIS lire tout le coffre ni toute la section d'un projet : chaque page fait ~80 lignes max et se lit pour un besoin précis.
- Les liens `[[...]]` d'une page sont le chemin de lecture naturel : suis-les au lieu de deviner.
- `raw\` ne se lit JAMAIS en entier : on ouvre le fichier précis cité, rien d'autre.
- Une information utile semble absente ? Cherche-la dans le hub, puis dans l'index ; si elle n'existe nulle part, c'est un trou : établis-la, puis écris-la (ecrire-memoire).
