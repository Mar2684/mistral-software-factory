---
name: ecrire-memoire
description: Gabarits et règles d'écriture de la mémoire vault de la factory v2 (index, log, attentes, état, mesures, fiches connaissance, liens).
user-invocable: false
---

# Écrire la mémoire (factory v2)

Coffre : `C:\Users\mariu\Documents\vault`. Section du projet : `projets\<logiciel>\`. Transverse : `connaissances\`.
Pages d'entrée du coffre : `index.md` (catalogue) et `log.md` (chronologie append-only).

## Règles strictes (toutes les notes)

- **Max ~80 lignes par note.** Une note qui déborde = deux notes.
- **Faits et hypothèses jamais mélangés** : section « Faits (vérifiés) » puis « Hypothèses » si besoin.
- **Datation + provenance** : chaque note porte qui a écrit, quand, suite à quoi.
- **Liens `[[...]]` systématiques** : toute mention d'un projet, d'une fiche ou d'un concept récurrent pointe vers sa page. Vers un projet : `[[projets\<logiciel>\etat|<logiciel>]]` (dans Obsidian, séparateur `/`). En fin de note, une section `## Liens`.
- **JAMAIS de réécriture en bloc** d'une note existante : append en bas + retouche ciblée des lignes concernées (la réécriture intégrale dégrade la mémoire, effet documenté). La seule exception : l'entrée correspondante dans `index.md`, qui se met à jour en place.
- **Aucun secret dans le coffre** : pas de clés API, tokens, mots de passe, même « temporaires ». On note où la clé vit (ex. chemin du fichier), jamais sa valeur.
- On ne supprime JAMAIS un élément Fx sans décision écrite de Marius.
- `etat.md` = état **VÉRIFIÉ** du code (structure, modules, commandes, décisions + justification). Jamais les intentions, jamais l'état transitoire.
- `attentes.md` = attentes stables de Marius + éléments **F1, F2...** + charte + interdits + cartouche (CI, test humain, cible de déploiement).

## Ingest complet (le cœur de la mémoire)

Toute écriture dans le coffre déclenche TOUJOURS les 3 actions :

1. **La note elle-même** (gabarit ci-dessous).
2. **Le catalogue, au bon niveau** : note d'un PROJET → ligne `[[lien]] : résumé une ligne` dans son hub `projets\<logiciel>\<logiciel>.md` ; fiche transverse, Q&R, page globale → ligne dans `index.md`. Retouche en place si le résumé a changé.
3. **`log.md`** : ajouter en bas une entrée `## [AAAA-MM-JJ] opération | titre` + 2 à 5 puces de faits.

Chaque section projet a son **hub** `projets\<logiciel>\<logiciel>.md` (créé par `nouveau-logiciel.ps1`) : description du projet + une ligne par note du projet + fiches transverses liées. La description est complétée au « cadré » et tenue à la livraison ; toute nouvelle note du projet y gagne sa ligne. L'`index.md` ne garde qu'UNE ligne par projet (lien vers le hub) : c'est ce qui le maintient ≤ 80 lignes quel que soit leur nombre.

Une leçon qui touche d'autres pages (ex. une fiche transverse apprise pendant une modif de bookSearch) mets aussi à jour la section `## Liens` / `## Projets liés` des pages concernées. Une analyse utile faite pendant le travail (benchmark, diagnostic, comparatif) retourne au coffre sous forme de fiche, pas seulement dans la conversation.

## Fiches question/réponse (Q&R)

Une réponse de discussion qui a coûté une vraie recherche et qui se reposera se capture COMME UNE NOTE, pas comme un souvenir de conversation. Éligibilité (les 3, sinon on ne capture rien) :

1. La réponse a coûté une **recherche ou une vérification réelle** (pas une opinion, pas une lecture de note existante).
2. Elle est **réutilisable** : la même question se reposera (Marius ou un autre agent).
3. Elle n'est **pas déjà couverte** par une note existante (sinon : étends la note existante en place, ciblé).

Où (jamais de troisième endroit) :
- **Transverse** (stack, dépendance, pratique, piège) → fiche Q&R `connaissances\<sujet>.md`, ligne d'index mentionnant **(Q&R)**.
- **Propre au projet** (décision, rationale, comportement) → ligne ciblée dans `projets\<logiciel>\etat.md` (section Décisions) ; attente stable → `attentes.md`.

Gabarit fiche Q&R :

```
# <sujet> (Q&R)
Provenance : session de discussion, <date>, question de Marius.
Question : <la question, dans les mots du demandeur>
Réponse (vérifiée le <date>, preuve : <fichier, commit, mesure, doc>) : <la conclusion propre et utile>
Liens : [[pages liées]]
```

INTERDITS sur les Q&R : capturer le dialogue ou le raisonnement intermédiaire (seule la conclusion entre) ; une réponse sans preuve ni date (c'est une opinion, pas une note) ; une Q&R qui double une note existante (fusionner) ; dépasser ~80 lignes (un sujet qui déborde = une fiche de fond séparée).

## Qui écrit quoi

- **Bâtisseur** : `attentes.md` + `cadrage\` au « cadré » ; hub (Description + lignes des notes) au « cadré » puis tenu à la livraison ; `etat.md` à la livraison.
- **Retoucheur** : `etat.md` à CHAQUE modif ; `attentes.md` aussi si la modif touche une attente, un interdit ou un élément F ; fiche `connaissances\` si apprentissage transverse.
- **Session `/merge`** : à chaque publication — `etat.md` (version, tag, chemin de déploiement) + `log.md` + `index.md`.
- **Examinateur** : n'écrit jamais ; il signale les corrections nécessaires.
- Interdit d'écrire hors de la section du projet et de `connaissances\` (sauf `index.md`/`log.md`, toujours mis à jour).

## Gabarits

### projets\<logiciel>\<logiciel>.md (hub du projet)

```
# <logiciel>
Provenance : install, <date> ; description tenue au cadrage et à la livraison.
## Description (1-3 lignes : ce que c'est, stack, statut)
## Notes du projet
- [[projets\<logiciel>\attentes|attentes]] : résumé
- [[projets\<logiciel>\etat|état réel]] : résumé
- [[projets\<logiciel>\mesures|mesures]] : résumé
- [[projets\<logiciel>\cadrage\cadrage|cadrage]] : résumé (+ maquettes)
## Liens transverses
- [[fiches liées]]
```

### projets\<logiciel>\attentes.md

```
# <logiciel> — attentes
Provenance : <agent>, <date>, <raison>.
## Faits (vérifiés)
## Éléments de fidélité (F1, F2, ... validés par Marius)
## Charte / interdits
## Cartouche : CI | test humain | cible de déploiement | test UI
## Hypothèses
## Liens
```

### projets\<logiciel>\etat.md

```
# <logiciel> — état réel
Provenance : <agent>, <date>, <raison>.
## Structure (dossiers, modules, où vit quoi)
## Commandes (installer, lancer, tester)
## Décisions prises (et pourquoi)
## Liens
```

### projets\<logiciel>\mesures.md (et vault\mesures.md global)

```
| date | action | tokens in | tokens out | durée min | preuve (sid + commits/merge) |
```

Amendement 1/12 : la ligne est écrite par la session depuis `mesures-auto.ps1` (tokens + durée AUTOMATIQUES, « passe » au départ puis « passe -Sid » en fin) ; on ne demande PLUS le compteur Vibe à Marius (les € restent son relevé occasionnel). Les anciennes lignes « compteur avant/après » restent telles quelles (historique) ; l'en-tête se retouche en place au premier ajout au nouveau format.

### connaissances\<sujet>.md

```
# <sujet>
Provenance : <agent>, <date>.
Problème : ...
Preuve : <sortie exécutée réelle, jamais une opinion>
Solution : ...
Projets liés : [[projets\<logiciel>\etat|<logiciel>]] + 1 ligne de contexte
```
