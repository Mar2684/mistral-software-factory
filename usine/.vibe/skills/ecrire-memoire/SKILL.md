---
name: ecrire-memoire
description: Écrire la mémoire de la factory v2 (format LLM Wiki) : archiver les sources dans raw\ (immuable), compiler les pages wiki\ avec citations, ingest complet (page + catalogue + log), gabarits et règles strictes.
user-invocable: false
---

# Écrire la mémoire (factory v2 — format LLM Wiki)

Coffre : `vault/`, à la racine du dépôt factory (chemin absolu dans un projet : `usine/.factory/vault.json`). Deux gestes, dans cet ordre : **ARCHIVER** la source dans `raw\`, **COMPILER** la synthèse dans `wiki\`. Toute action qui change la réalité (cadrage validé, retour de goût, livraison, modif, publication, apprentissage) se termine par son écriture ici : une passe n'est PAS close avant.

## 1. ARCHIVER dans raw\ (couche source, immuable)

`raw\projets\<logiciel>\`, trois sous-dossiers (crée le sous-dossier s'il n'existe pas) :

| Sous-dossier | Contenu | Qui l'écrit, quand | Nommage |
|---|---|---|---|
| `cadrage\` | dossier de cadrage validé + maquettes de la passe | le Bâtisseur, au « cadré » | `<AAAA-MM-JJ>-cadrage-v<N>.md` ; maquettes `<nom>.html` |
| `retours\` | retours de goût de Marius, transcription VERBATIM de sa liste (une liste = un fichier ; rien ajouté, rien interprété) | la session, immédiatement à réception | `<AAAA-MM-JJ>-retour-gout-<n>.md` |
| `preuves\` | preuves d'exécution : captures, snapshots, logs, sorties CI | l'agent qui produit la preuve (Bâtisseur, Examinateur, session), au moment de la produire | `<AAAA-MM-JJ>-<sujet>.<ext>` |

Règles raw\ :

- Un fichier raw s'écrit UNE FOIS, à son arrivée, puis n'est JAMAIS modifié ni supprimé. Unique exception : un secret y est repéré → suppression immédiate, priorité absolue.
- Une passe suivante n'écrase rien : `<date>-cadrage-v2.md` s'ajoute à côté de `<date>-cadrage-v1.md`.
- raw\ ne contient JAMAIS d'analyse ou de synthèse d'agent (elles vivent dans wiki\), de brouillon, ni de secret.

## 2. COMPILER dans wiki\ (couche synthèse, agents uniquement)

Pages d'entrée : `wiki\index.md` (catalogue : une ligne par page, ≤ 80 lignes, entretenu par retouches en place) et `wiki\log.md` (chronologie append-only).

### Règles strictes (toutes les pages wiki)

- **Max ~80 lignes par page.** Une page qui déborde = deux pages.
- **Faits et hypothèses jamais mélangés** : section « Faits (vérifiés) », puis « Hypothèses » si besoin.
- **Provenance + Sources** : chaque page commence par `Provenance : <agent>, <date>, <raison>.` puis `Sources : [[liens vers les fichiers raw ou wiki d'origine]]` (séparateur `/` dans les liens). Page compilée sans fichier source : `Sources : observation directe du code, <date>.`
- **Liens [[...]] systématiques** : toute mention d'un projet, d'une fiche ou d'un concept récurrent pointe vers sa page ; vers un projet : `[[wiki/projets/<logiciel>/etat|<logiciel>]]`. Section `## Liens` en fin de page.
- **JAMAIS de réécriture en bloc** d'une page existante : append en bas + retouche ciblée des lignes concernées (la réécriture intégrale dégrade la mémoire, effet documenté). Exceptions : les lignes du catalogue (`wiki\index.md`, hub) se retouchent en place.
- **Contradiction** : une nouvelle écriture dément une page existante ? On n'efface rien : sous la ligne caduque, ajoute `> [!warning] Contradiction (<date>) : [[<fichier raw ou wiki>]] établit <le fait nouveau>. Ligne ci-dessus caduque.` La nouvelle source gagne ; l'historique reste visible.
- **Aucun secret** : pas de clé API, token, mot de passe, même « temporaire ». On note où la clé vit (chemin du fichier), jamais sa valeur.
- On ne supprime JAMAIS un élément Fx sans décision écrite de Marius.
- `etat.md` = état **VÉRIFIÉ** du code (structure, modules, commandes, décisions + justification). Jamais les intentions, jamais l'état transitoire.
- `attentes.md` = attentes stables de Marius + éléments **F1, F2...** + charte + interdits + cartouche (CI, test humain, cible de déploiement, test UI).

### L'ingest complet (toute écriture déclenche TOUJOURS ces 4 actions)

1. **La ou les pages** concernées (gabarits ci-dessous), avec leur ligne `Sources :`.
2. **Le catalogue au bon niveau** : page d'un PROJET → ligne `[[lien]] : résumé une ligne` dans son hub `wiki\projets\<logiciel>\<logiciel>.md` ; fiche transverse, Q&R, page globale → ligne dans `wiki\index.md`. Retouche en place si le résumé a changé.
3. **`wiki\log.md`** : entrée en bas, `## [AAAA-MM-JJ] opération | titre` + 2 à 5 puces de faits.
4. **Les pages liées** si la leçon les concerne (sections `## Liens`, `## Projets liés`, `## Liens transverses` du hub).

Une analyse utile faite pendant le travail (benchmark, diagnostic, comparatif) retourne au coffre sous forme de page, pas seulement dans la conversation.

### Les Q&R (fiches question/réponse)

Une réponse de discussion qui a coûté une vraie recherche et qui se reposera se capture COMME UNE NOTE. Éligibilité (les 3, sinon on ne capture rien) :

1. La réponse a coûté une **recherche ou une vérification réelle** (pas une opinion, pas une lecture de page existante).
2. Elle est **réutilisable** : la même question se reposera (Marius ou un autre agent).
3. Elle n'est **pas déjà couverte** par une page existante (sinon : étends la page existante en place, ciblé).

Où (jamais de troisième endroit) : **transverse** (stack, dépendance, pratique, piège) → fiche Q&R `wiki\connaissances\<sujet>.md`, ligne d'index mentionnant **(Q&R)**. `technos\` n'est PAS un troisième endroit pour les Q&R : il est réservé aux fiches de l'Éclaireur (doc préventive d'une techno) ; une leçon d'erreur ou une Q&R va dans `connaissances\`. **propre au projet** (décision, rationale, comportement) → ligne ciblée dans `wiki\projets\<logiciel>\etat.md` (section Décisions) ; attente stable → `attentes.md`.

INTERDITS sur les Q&R : capturer le dialogue ou le raisonnement intermédiaire (seule la conclusion entre) ; une réponse sans preuve ni date (c'est une opinion, pas une note) ; une Q&R doublonnant une page existante (fusionner) ; dépasser ~80 lignes.

### Qui écrit quoi

- **Bâtisseur** : `raw\...\cadrage\` au « cadré » ; `wiki\` : `attentes.md` + hub (description + lignes des notes) au « cadré », `etat.md` à la livraison, fiche si apprentissage transverse.
- **Retoucheur** : `wiki\` : `etat.md` à CHAQUE modif ; `attentes.md` aussi si la modif touche une attente, un interdit ou un élément F ; fiche `connaissances\` si apprentissage transverse ; ses preuves de fix dans `raw\...\preuves\`.
- **Session /merge** : `wiki\` : `etat.md` (version, tag, chemin de déploiement) + `index.md` + `log.md`.
- **Éclaireur** (spawné par la session pendant `/construire`, amendement 6/12) : `wiki\technos\<sujet>.md` UNIQUEMENT (fiche techno PRÉVENTIVE, gabarit ci-dessous) + ligne `wiki\index.md` (section Technos) + entrée `wiki\log.md`. Jamais dans le repo du projet, jamais dans `raw\`.
- **Examinateur** : ne compile JAMAIS dans `wiki\` ; il dépose ses preuves de test dans `raw\...\preuves\` et signale les corrections nécessaires.
- Interdit d'écrire hors de la section du projet et de `connaissances\` (RÉACTIF, post-erreur) / `technos\` (PRÉVENTIF, par l'Éclaireur uniquement) (sauf `wiki\index.md` / `wiki\log.md`, toujours mis à jour).

## Gabarits

### wiki\projets\<logiciel>\<logiciel>.md (hub du projet)

```
# <logiciel>
Provenance : install, <date> ; description tenue au cadrage et à la livraison.
Sources : [[raw/projets/<logiciel>/cadrage/<fichier>|cadrage vN]].
## Description (1-3 lignes : ce que c'est, stack, statut)
## Notes du projet
- [[wiki/projets/<logiciel>/attentes|attentes]] : résumé
- [[wiki/projets/<logiciel>/etat|état réel]] : résumé
- [[wiki/projets/<logiciel>/mesures|mesures]] : résumé
- [[raw/projets/<logiciel>/cadrage/<date>-cadrage-v1|cadrage v1]] : résumé (+ maquettes)
## Liens transverses
- [[fiches liées]]
```

### wiki\projets\<logiciel>\attentes.md

```
# <logiciel> — attentes
Provenance : <agent>, <date>, <raison>.
Sources : [[raw/projets/<logiciel>/cadrage/<fichier>|cadrage vN]].
## Faits (vérifiés)
## Éléments de fidélité (F1, F2, ... validés par Marius)
## Charte / interdits
## Cartouche : CI | test humain | cible de déploiement | test UI
## Hypothèses
## Liens
```

### wiki\projets\<logiciel>\etat.md

```
# <logiciel> — état réel
Provenance : <agent>, <date>, <raison>.
Sources : observation directe du code, <date>.
## Structure (dossiers, modules, où vit quoi)
## Commandes (installer, lancer, tester)
## Décisions prises (et pourquoi)
## Liens
```

### wiki\projets\<logiciel>\mesures.md (et wiki\mesures.md global)

```
| date | action | tokens in | tokens out | durée min | preuve (sid + commits/merge) |
```

Amendement 1/12 : la ligne est écrite par la session depuis `mesures-auto.ps1` (tokens + durée AUTOMATIQUES, « passe » au départ puis « passe -Sid » en fin) ; on ne demande PLUS le compteur Vibe à Marius (les € restent son relevé occasionnel). Les anciennes lignes « compteur avant/après » restent telles quelles (historique) ; l'en-tête se retouche en place au premier ajout au nouveau format.

### wiki\connaissances\<sujet>.md (fiche ou Q&R)

```
# <sujet> (Q&R si c'est une réponse capturée)
Provenance : <agent>, <date>. (Q&R : session de discussion, question de Marius.)
Sources : [[raw/projets/<logiciel>/preuves/<fichier>|preuve]] ou : preuve exécutée <description>, <date>.
Problème / Question : ...
Preuve : <sortie exécutée réelle, jamais une opinion>
Solution / Réponse (vérifiée le <date>) : ...
Projets liés : [[wiki/projets/<logiciel>/etat|<logiciel>]] + 1 ligne de contexte
## Liens
```

### wiki\technos\<sujet>.md (fiche techno, PRÉVENTIVE — produite par l'Éclaireur uniquement)

Une fiche par techno (slug = nom de la techno : `vite.md`, `tauri-v2.md`...). Si une fiche existe déjà sur le sujet : extension ciblée en place, jamais de doublon. Le Bâtisseur lit la fiche de son lot AVANT de coder ce lot. Gabarit canonique : `wiki\_gabarits\fiche-techno.md` dans le coffre.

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
Setup / contrat reproductible, étape par étape. Promesse d'interface niveau machine (ex. `choisir_coup(etat: dict) -> str`). Commande « revie canari » à rejouer plus tard pour vérifier que la fiche n'a pas pourri.

## Pièges
Avec preuves (versions testées, comportements réels constatés).

## Recommandation
GO / voie alternative / ABANDON — une phrase : ce qui marche, ce qui bloque.

## Voir aussi
- [[wiki/projets/<logiciel>/<logiciel>|<logiciel>]] (hub du projet)
- [[fiches liées]]
```

Règles : preuves exécutées uniquement (10 essais max par obstacle, puis recommandation) ; jamais de secret ; ≤ ~80 lignes (sinon scinder la fiche) ; ingest complet (ligne `wiki\index.md` section Technos + entrée `wiki\log.md`).
