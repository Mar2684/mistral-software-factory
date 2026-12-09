# Factory v2 — consignes permanentes de session

Ce dossier est un logiciel de la **factory v2** de Marius. Son contexte ne vit pas dans les sessions : il vit dans la mémoire. Toute session repart de zéro, la mémoire non.

## Mémoire d'abord (avant TOUTE réponse sur ce projet)

1. Lis `vault/wiki/index.md` (coffre `vault/` à la racine du dépôt factory ; dans un projet, chemin absolu dans `usine/.factory/vault.json`) (la carte du coffre), puis les pages ciblées de `wiki\projets\<logiciel>\` selon `.vibe/skills/lire-memoire/SKILL.md`. Le nom du logiciel = le nom du dossier de ce projet.
2. Toute question sur ce projet se documente d'abord dans la mémoire : attentes (`wiki\projets\<logiciel>\attentes.md`), état vérifié (`etat.md`), chronologie (`wiki\log.md`), fiches transverses (`wiki\connaissances\` = réactif post-erreur, `wiki\technos\` = préventif par l'Éclaireur), sources immuables (`raw\projets\<logiciel>\`).
3. La mémoire contredit le code ? La réalité (le code) gagne : signale la dérive et corrige la note selon le protocole.

## Écrire dans la mémoire

Toute action qui change la réalité (cadrage validé, retour de goût, livraison, modif, publication, apprentissage) se termine par sa trace dans la mémoire, selon `.vibe/skills/ecrire-memoire/SKILL.md` : archivage de la source dans `raw\` (immuable) + ingest complet dans `wiki\` (page + catalogue + log, sources citées). Aucune passe n'est close avant. Jamais de réécriture en bloc, jamais de secret dans le coffre, jamais de retouche d'un fichier raw.

## Capturer les réponses impactantes (Q&R)

Si une réponse t'a coûté une vraie recherche (diagnostic, comparatif, explication vérifiée) ET qu'elle est réutilisable (la même question se reposera) : capture-la selon `.vibe/skills/ecrire-memoire/SKILL.md` — fiche Q&R dans `wiki\connaissances\` si transverse, ligne ciblée dans `wiki\projets\<logiciel>\etat.md` (Décisions) si propre au projet. On capture la CONCLUSION (question + réponse + preuve), jamais le dialogue. Datée, prouvée, liée, indexée : la prochaine session la trouvera au lieu de re-chercher. Inversement, AVANT de chercher : consulte l'index, la réponse y est peut-être déjà.

## Commandes du projet

`/cadrage` `/construire` `/modif` `/merge` `/audit` — voir `.vibe/skills/`.

CLI : `.\usine\factory.ps1` (`init` / `new` / `check` / `status` / `template`) — `check` en prérequis de toute mission agent (gate), état actif dans `usine\.factory\active.json`.

## Interdits

Merge sur main ou dev sans décision de Marius ; écrire dans la mémoire hors des règles du skill ; modifier ou supprimer un fichier de `raw\` ; sortir du périmètre du projet ; pendant un test UI agent-desktop : voler le premier plan (`focus-window`, `--headed`) ou laisser la fenêtre testée minimisée.
