---
name: ecrire-memoire
description: Écrire la mémoire de la factory v2 (v0.9.0, coffre 100 % NAS via le connecteur vault-mcp) : archiver les sources dans raw/ (immuable, vault_import_file), compiler les pages wiki/ (vault_create_note / vault_append / vault_replace_note SHA-gardé), ingest complet (page + catalogue + log), gabarits et règles strictes. Session uniquement.
user-invocable: false
---

# Écrire la mémoire (factory v2 — v0.9.0, coffre NAS)

**Coffre distant** : le vault vit sur le NAS, accessible UNIQUEMENT via le connecteur **vault-mcp** (plus de copie locale depuis la v0.9.0, 14/12). Catégorie du projet dans `usine/.factory/vault.json`. Le mode d'emploi du coffre vit dans `wiki/SCHEMA.md` (source de vérité des conventions) : ce skill en est le digest opératoire de la factory. **Seule la session a le connecteur** : ce skill s'invoque depuis la session. Les sous-agents déposent leurs productions dans `usine/.factory/import/` (gitignoré) et la session les importe/compile ici.

Deux gestes, dans cet ordre : **ARCHIVER** la source dans `raw/`, **COMPILER** la synthèse dans `wiki/`. Toute action qui change la réalité (cadrage validé, retour de goût, livraison, modif, publication, apprentissage) se termine par son écriture ici : une passe n'est PAS close avant.

## Mécanique connecteur (session)

- Lire avant d'écrire : `vault_read("<chemin>")` rend le contenu + `revision.sha256` (SHA-256 des octets bruts).
- Créer une note : `vault_create_note(path, content)` (le dossier parent doit exister sur le NAS).
- Ajouter en fin de note (log, etat...) : `vault_append(path, content, expectedSha256)` — passe le sha256 lu juste avant pour un append sûr.
- Remplacer/retoucher une note : `vault_replace_note(path, content, expectedSha256)` — retouche ciblée, JAMAIS de réécriture en bloc.
- Archiver un fichier produit EN LOCAL (preuve d'un sous-agent, maquette, capture) : le sous-agent l'a déposé dans `usine/.factory/import/` ; la session fait `vault_import_file(<chemin local>, "raw/projets/<categorie>/<logiciel>/<sous-dossier>/<nom>")`.
- Lister un dossier : `vault_list("wiki/projets/<categorie>/<logiciel>/cadrage/")`.

## 1. ARCHIVER dans raw/ (couche source, immuable)

`raw/projets/<categorie>/<logiciel>/`, trois sous-dossiers (créés via le connecteur s'ils manquent) :

| Sous-dossier | Contenu | Qui produit, quand | Nommage |
|---|---|---|---|
| `cadrage/` | dossier de cadrage validé + maquettes de la passe | le Bâtisseur au « cadré » (déposé en local, importé par la session) | `<AAAA-MM-JJ>-cadrage-v<N>.md` ; maquettes `<nom>.html` |
| `retours/` | retours de goût de Marius, transcription VERBATIM de sa liste (une liste = un fichier ; rien ajouté, rien interprété) | la session, immédiatement à réception | `<AAAA-MM-JJ>-retour-gout-<n>.md` |
| `preuves/` | preuves d'exécution : captures, snapshots, logs, sorties CI, rapports d'agents | l'agent qui produit la preuve (déposé dans `usine/.factory/import/preuves/`, importé par la session), au moment de la produire | `<AAAA-MM-JJ>-<sujet>.<ext>` |

Règles raw/ :

- Un fichier raw s'écrit UNE FOIS, à son arrivée, puis n'est JAMAIS modifié ni supprimé. Unique exception : un secret y est repéré → suppression immédiate (`vault_delete`), priorité absolue.
- Une passe suivante n'écrase rien : `<date>-cadrage-v2.md` s'ajoute à côté de `<date>-cadrage-v1.md`.
- raw/ ne contient JAMAIS d'analyse ou de synthèse d'agent (elles vivent dans wiki/), de brouillon, ni de secret.

## 2. COMPILER dans wiki/ (couche synthèse, session via connecteur)

Pages d'entrée : `wiki/index.md` (catalogue : une ligne par page, ≤ 80 lignes, retouches en place via `vault_replace_note` SHA-gardé) et `wiki/log.md` (chronique append-only via `vault_append`). Le log ne reçoit que des FAITS d'opérations exécutées — jamais de réflexion, d'analyse ni de proposition (décision Marius du 13/12 : une analyse durable = page dédiée indexée, pas une entrée de log) — au format `## [AAAA-MM-JJ] opération|décision|session | titre`.

### Règles strictes (toutes les pages wiki)

- **Max ~80 lignes par page.** Une page qui déborde = deux pages.
- **Faits et hypothèses jamais mélangés** : section « Faits (vérifiés) », puis « Hypothèses » si besoin.
- **Provenance + Sources** : chaque page commence par `Provenance : <agent>, <date>, <raison>.` puis `Sources : [[liens vers les fichiers raw ou wiki d'origine]]` (séparateur `/` dans les liens). Page compilée sans fichier source : `Sources : observation directe du code, <date>.`
- **Liens [[...]] systématiques** : toute mention d'un projet, d'une fiche ou d'un concept récurrent pointe vers sa page ; vers un projet : `[[wiki/projets/<categorie>/<logiciel>/etat|<logiciel>]]`. Section `## Liens` en fin de page.
- **JAMAIS de réécriture en bloc** d'une page existante : append en bas (`vault_append`) + retouche ciblée des lignes concernées (`vault_replace_note` SHA-gardé, contenu complet neuf mais identique sauf les lignes visées). Exceptions : les lignes du catalogue (`wiki/index.md`, hub) se retouchent en place.
- **Contradiction** : une nouvelle écriture dément une page existante ? On n'efface rien : sous la ligne caduque, ajoute `> [!warning] Contradiction (<date>) : [[<fichier raw ou wiki>]] établit <le fait nouveau>. Ligne ci-dessus caduque.` La nouvelle source gagne ; l'historique reste visible.
- **Aucun secret** : pas de clé API, token, mot de passe, même « temporaire ». On note où la clé vit (chemin du fichier), jamais sa valeur.
- On ne supprime JAMAIS un élément Fx sans décision écrite de Marius.
- `etat.md` = état **VÉRIFIÉ** du code (structure, modules, commandes, décisions + justification). Jamais les intentions, jamais l'état transitoire.
- `attentes.md` = attentes stables de Marius + éléments **F1, F2...** + charte + interdits + cartouche (CI, test humain, cible de déploiement, test UI).

### L'ingest complet (toute écriture déclenche TOUJOURS ces 4 actions)

1. **La ou les pages** concernées (gabarits ci-dessous), avec leur ligne `Sources :`.
2. **Le catalogue au bon niveau** : page d'un PROJET → ligne `[[lien]] : résumé une ligne` dans son hub `wiki/projets/<categorie>/<logiciel>/<logiciel>.md` ; fiche transverse, Q&R, page globale → ligne dans `wiki/index.md`. Retouche en place si le résumé a changé.
3. **`wiki/log.md`** : entrée en bas (`vault_append`), `## [AAAA-MM-JJ] opération|décision|session | titre` + 2 à 5 puces de FAITS (opérations exécutées uniquement).
4. **Les pages liées** si la leçon les concerne (sections `## Liens`, `## Projets liés`, `## Liens transverses` du hub).

Une analyse utile faite pendant le travail (benchmark, diagnostic, comparatif) retourne au coffre sous forme de page, pas seulement dans la conversation.

### Les Q&R (fiches question/réponse)

Une réponse de discussion qui a coûté une vraie recherche et qui se reposera se capture COMME UNE NOTE. Éligibilité (les 3, sinon on ne capture rien) :

1. La réponse a coûté une **recherche ou une vérification réelle** (pas une opinion, pas une lecture de page existante).
2. Elle est **réutilisable** : la même question se reposera (Marius ou un autre agent).
3. Elle n'est **pas déjà couverte** par une page existante (sinon : étends la page existante en place, ciblé).

Où (jamais de troisième endroit) : **transverse** (stack, dépendance, pratique, piège) → fiche Q&R `wiki/connaissances/<sujet>.md`, ligne d'index mentionnant **(Q&R)**. `technos/` n'est PAS un troisième endroit pour les Q&R : il est réservé aux fiches de l'Éclaireur (doc préventive d'une techno) ; une leçon d'erreur ou une Q&R va dans `connaissances/`. **propre au projet** (décision, rationale, comportement) → ligne ciblée dans `wiki/projets/<categorie>/<logiciel>/etat.md` (section Décisions) ; attente stable → `attentes.md`.

INTERDITS sur les Q&R : capturer le dialogue ou le raisonnement intermédiaire (seule la conclusion entre) ; une réponse sans preuve ni date (c'est une opinion, pas une note) ; une Q&R doublonnant une page existante (fusionner) ; dépasser ~80 lignes.

### Qui écrit quoi (v0.9.0 : les sous-agents déposent en local, la SESSION écrit le coffre)

- **Bâtisseur** : cadrage au « cadré » → dépose `usine/.factory/import/cadrage/<AAAA-MM-JJ>-cadrage-v<N>.md` + maquettes ; la session importe dans `raw/.../cadrage/`. `attentes.md` + hub au « cadré », `etat.md` à la livraison : il dépose ses rédactions dans `usine/.factory/import/wiki/...`, la session compile via le connecteur (ingest complet). Fiche transverse idem.
- **Retoucheur** : `etat.md` à CHAQUE modif (append) ; `attentes.md` si la modif touche une attente/interdit/F ; fiche `connaissances/` si apprentissage transverse ; preuves de fix déposées dans `usine/.factory/import/preuves/` → importées par la session dans `raw/.../preuves/`. Même circuit local → session → connecteur.
- **Session /merge** : `etat.md` (version, tag, chemin de déploiement) + `index.md` + `log.md`, directement via le connecteur.
- **Éclaireur** (spawné par la session pendant `/construire`) : fiche `wiki/technos/<sujet>.md` déposée dans `usine/.factory/import/technos/<sujet>.md`, puis la session fait l'ingest complet via le connecteur (création de la fiche dans `wiki/technos/`, ligne `wiki/index.md` section Technos, entrée `wiki/log.md`). Jamais dans le repo du projet hors `usine/.factory/import/`, jamais dans `raw/`.
- **Examinateur** : ne compile JAMAIS dans `wiki/` ; il dépose ses preuves de test dans `usine/.factory/import/preuves/` (importées par la session dans `raw/.../preuves/`) et signale les corrections nécessaires.
- **Finisseur** (amendement 14/12, PASS gate 2) : preuves du build (sortie, tailles des exe de `releases/`) déposées dans `usine/.factory/import/preuves/` ; rédactions (etat.md, mesures.md) dans `usine/.factory/import/wiki/` ; entrée log par la session. **Reviewer UX supprimé** (remplacé par la gate 2 humaine) ; les retours de gate (fichiers `gate-*-retour.md` remplis par Marius) s'archivent VERBATIM dans `raw/projets/<categorie>/<logiciel>/cadrage/` (gate 1) ou `raw/projets/<categorie>/<logiciel>/retours/` (gate 2).
- Interdit d'écrire hors de la section du projet et de `connaissances/` (RÉACTIF, post-erreur) / `technos/` (PRÉVENTIF, par l'Éclaireur uniquement) (sauf `wiki/index.md` / `wiki/log.md`, toujours mis à jour).

## Gabarits

### wiki/projets/<categorie>/<logiciel>/<logiciel>.md (hub du projet)

```
# <logiciel>
Provenance : install, <date> ; description tenue au cadrage et à la livraison.
Sources : [[raw/projets/<categorie>/<logiciel>/cadrage/<fichier>|cadrage vN]].
## Description (1-3 lignes : ce que c'est, stack, statut)
## Notes du projet
- [[wiki/projets/<categorie>/<logiciel>/attentes|attentes]] : résumé
- [[wiki/projets/<categorie>/<logiciel>/etat|état réel]] : résumé
- [[wiki/projets/<categorie>/<logiciel>/mesures|mesures]] : résumé
- [[raw/projets/<categorie>/<logiciel>/cadrage/<date>-cadrage-v1|cadrage v1]] : résumé (+ maquettes)
## Liens transverses
- [[fiches liées]]
```

### wiki/projets/<categorie>/<logiciel>/attentes.md

```
# <logiciel> — attentes
Provenance : <agent>, <date>, <raison>.
Sources : [[raw/projets/<categorie>/<logiciel>/cadrage/<fichier>|cadrage vN]].
## Faits (vérifiés)
## Éléments de fidélité (F1, F2, ... validés par Marius)
## Charte / interdits
## Cartouche : CI | test humain | cible de déploiement | test UI
## Hypothèses
## Liens
```

### wiki/projets/<categorie>/<logiciel>/etat.md

```
# <logiciel> — état réel
Provenance : <agent>, <date>, <raison>.
Sources : observation directe du code, <date>.
## Structure (dossiers, modules, où vit quoi)
## Commandes (installer, lancer, tester)
## Décisions prises (et pourquoi)
## Liens
```

### wiki/projets/<categorie>/<logiciel>/mesures.md (et wiki/mesures.md global)

```
| date | action | tokens in | tokens out | durée min | preuve (sid + commits/merge) |
```

Amendement 1/12 : la ligne est écrite par la session depuis `mesures-auto.ps1` (tokens + durée AUTOMATIQUES, « passe » au départ puis « passe -Sid » en fin), via le connecteur (`vault_append` / `vault_replace_note` sur `wiki/projets/<categorie>/<logiciel>/mesures.md`) ; on ne demande PLUS le compteur Vibe à Marius (les € restent son relevé occasionnel). Les anciennes lignes « compteur avant/après » restent telles quelles (historique) ; l'en-tête se retouche en place au premier ajout au nouveau format.

### wiki/connaissances/<sujet>.md (fiche ou Q&R)

```
# <sujet> (Q&R si c'est une réponse capturée)
Provenance : <agent>, <date>. (Q&R : session de discussion, question de Marius.)
Sources : [[raw/projets/<categorie>/<logiciel>/preuves/<fichier>|preuve]] ou : preuve exécutée <description>, <date>.
Problème / Question : ...
Preuve : <sortie exécutée réelle, jamais une opinion>
Solution / Réponse (vérifiée le <date>) : ...
Projets liés : [[wiki/projets/<categorie>/<logiciel>/etat|<logiciel>]] + 1 ligne de contexte
## Liens
```

### wiki/technos/<sujet>.md (fiche techno, PRÉVENTIVE — produite par l'Éclaireur uniquement)

Une fiche par techno (slug = nom de la techno : `vite.md`, `tauri-v2.md`...). Si une fiche existe déjà sur le sujet : extension ciblée en place, jamais de doublon. Le Bâtisseur lit la fiche de son lot AVANT de coder ce lot. Gabarit canonique : `wiki/_gabarits/fiche-techno.md` dans le coffre.

```
# <Techno> (<version>) — <ce que ça apporte au lot>
Date: AAAA-MM-JJ | Type: fiche techno | Projet: <logiciel>
Provenance : eclaireur, <date>, lot <nom du lot> de [[wiki/projets/<categorie>/<logiciel>/plan-v<N>|plan-v<N>]]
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
- [[wiki/projets/<categorie>/<logiciel>/<logiciel>|<logiciel>]] (hub du projet)
- [[fiches liées]]
```

Règles : preuves exécutées uniquement (10 essais max par obstacle, puis recommandation) ; jamais de secret ; ≤ ~80 lignes (sinon scinder la fiche) ; ingest complet (ligne `wiki/index.md` section Technos + entrée `wiki/log.md`).
