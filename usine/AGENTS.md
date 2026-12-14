# Factory v2 — consignes permanentes de session (v0.9.0 : mémoire 100 % NAS)

Ce dossier est un logiciel de la **factory v2** de Marius. Son contexte ne vit pas dans les sessions : il vit dans la mémoire. Toute session repart de zéro, la mémoire non.

## Mémoire d'abord (avant TOUTE réponse sur ce projet)

La mémoire de Marius = le **vault sur le NAS**, accessible UNIQUEMENT via le connecteur **vault-mcp** (serveur MCP du NAS). Depuis la v0.9.0 (14/12, décision de Marius), il n'y a **plus aucune copie locale** du vault sur le PC : ne cherche aucun dossier `vault/` en local, il n'existe plus. Seule la session principale dispose du connecteur ; les sous-agents n'ont pas d'outils MCP, la session leur cite les pages pertinentes dans leurs missions.

Chemins dans le coffre (relatifs, lus et écrits via le connecteur) : `wiki/index.md` (catalogue maître, lu EN PREMIER), `wiki/SCHEMA.md` (mode d'emploi complet, source de vérité des conventions), `wiki/log.md` (chronique append-only), section de ce projet = `wiki/projets/<perso|factory>/<logiciel>/` (le nom du logiciel = le nom du dossier de ce projet ; catégorie notée dans `usine/.factory/vault.json` et `active.json`), sources immuables = `raw/projets/<categorie>/<logiciel>/`.

1. Lis `wiki/index.md` via le connecteur (`vault_read`), PUIS **cherche dans TOUTE la mémoire**, pas seulement ce projet : un mot-clé à la fois (stack, techno, dépendance, sujet, piège) via `search_simple` (sous-chaîne littérale, UN mot-clé par requête). Une leçon gagnée sur un AUTRE projet sert ici : un piège Tauri fiché pour mistral-notch vaut pour tout projet Tauri. Les fiches `wiki/technos/` (préventif), `wiki/connaissances/` (réactif, Q&R) et `wiki/concepts/` sont transverses par nature.
2. Toute question sur ce projet se documente d'abord dans la mémoire : attentes (`wiki/projets/<categorie>/<logiciel>/attentes.md`), état vérifié (`etat.md`), chronologie (`wiki/log.md`), fiches transverses, sources immuables (`raw/projets/<categorie>/<logiciel>/`). Ordre des sources : contexte de la session courante d'abord, puis la mémoire, puis web/essais en dernier.
3. La mémoire contredit le code ? La réalité (le code) gagne : signale la dérive et corrige la note selon le protocole.

## Écrire dans la mémoire

Toute action qui change la réalité (cadrage validé, retour de goût, livraison, modif, publication, apprentissage) se termine par sa trace dans la mémoire, selon `.vibe/skills/ecrire-memoire/SKILL.md` : archivage de la source dans `raw/` (immuable) + ingest complet dans `wiki/` (page + catalogue + log, sources citées). **Toutes les écritures passent par le connecteur vault-mcp, et seule la session l'a** : les sous-agents déposent leurs productions à importer (preuves, rapports, fiches, pages) dans `usine/.factory/import/` (gitignoré, à la racine du projet), et la session les importe/compile dans le NAS (`vault_import_file`, `vault_create_note`, `vault_append`, `vault_replace_note`). `wiki/log.md` ne reçoit que des FAITS d'opérations exécutées (jamais de réflexion, d'analyse ni de proposition), au format `## [AAAA-MM-JJ] opération|décision|session | titre`. Aucune passe n'est close avant. Jamais de réécriture en bloc, jamais de secret dans le coffre, jamais de retouche d'un fichier raw.

## Capturer les réponses impactantes (Q&R)

Si une réponse t'a coûté une vraie recherche (diagnostic, comparatif, explication vérifiée) ET qu'elle est réutilisable (la même question se reposera) : capture-la selon `.vibe/skills/ecrire-memoire/SKILL.md` — fiche Q&R dans `wiki/connaissances/` si transverse, ligne ciblée dans `wiki/projets/<categorie>/<logiciel>/etat.md` (Décisions) si propre au projet. On capture la CONCLUSION (question + réponse + preuve), jamais le dialogue. Datée, prouvée, liée, indexée : la prochaine session la trouvera au lieu de re-chercher. Inversement, AVANT de chercher : consulte l'index ET lance une recherche pleine mémoire, la réponse y est peut-être déjà.

## Commandes du projet

`/cadrage` `/construire` `/modif` `/merge` `/audit` — voir `.vibe/skills/`.

CLI : `.\usine\factory.ps1` (`init` / `new` / `check` / `status` / `template`) — gère le PROJET local (branches, gate, active.json). La mémoire étant distante, `check` ne la vérifie pas en local : c'est la session qui vérifie le coffre via le connecteur (`vault_read wiki/index.md`, `search_simple`) en prérequis de toute mission. `new` écrit une demande dans `usine/.factory/demandes-memoire.md` que la session exécute via le connecteur.

## Gates humaines (amendement 14/12)

Deux paliers où les agents rendent à Marius dans un format fixé (page vault `wiki/projets/factory/ia-factory/gates`, gabarit `wiki/_gabarits/gate-retour.md`) :
- **Gate 1** après le cadrage : CDC complet + maquettes rendus, fichier retour créé vide dans le vault ; Marius répond PASS ou CHANGES + liste ; le CDC est amendé en place (amendements datés) puis **figé au PASS**.
- **Gate 2** après CI + examinateur : livrable = branche propre + exe release buildé, **testé par Marius lui-même** ; PASS → **finisseur** (clôture sans toucher au code, aucun push GitHub sans accord) ; CHANGES → **retoucheur** (retour verbatim `raw/.../retours/` + cadrage v2 + directives) qui fait relancer le batisseur. Pas de plafond de tours : Marius arbitre.
Le test UI sur l'exe release est humain (gate 2) ; le Bâtisseur garde agent-desktop pour l'auto-test en dev (doctrine 1.4.1 : headless natif verrouillé par le binaire).

## Interdits

Merge sur main ou dev sans décision de Marius ; écrire dans la mémoire hors des règles du skill ; modifier ou supprimer un fichier de `raw/` ; écrire dans `wiki/perso/` (zone personnelle de Marius) depuis un projet logiciel ; recréer une copie locale du vault (interdit depuis v0.9.0 : le NAS est la source unique) ; sortir du périmètre du projet ; pendant un test UI agent-desktop : voler le premier plan (`focus-window`, `--headed`) ou laisser la fenêtre testée minimisée.
