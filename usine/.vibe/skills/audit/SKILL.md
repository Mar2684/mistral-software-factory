---
name: audit
description: Lint complet du coffre mémoire (factory v2, format LLM Wiki) : contradictions, périmés, orphelins, sources manquantes, liens cassés, secrets, doublons, archivage raw\.
user-invocable: true
disable-model-invocation: true
---

# /audit — le lint du coffre (CDC v2, section 5)

Aucun agent dédié : c'est la session qui contrôle, à la demande de Marius (périodicité conseillée : après chaque livraison ou grosse passe, sinon une fois par projet).

## Étape 1 — Lint du coffre (`vault/`, racine du dépôt factory)

Parcours `wiki\index.md` puis toutes les pages listées, et rapporte en listes séparées :

1. **Contradictions** : deux pages (ou une page vs le code réel, ou une page vs une source `raw\`) qui affirment des choses incompatibles. Une contradiction connue porte son callout `> [!warning] Contradiction` : une contradiction marquée est saine, une contradiction non marquée est une dérive.
2. **Périmés** : pages démenties par la réalité actuelle du code (la réalité gagne) ou par une source plus récente de `raw\`.
3. **Orphelins** : page utile absente de son catalogue (fiche/Q&R/page globale → `wiki\index.md` ; page de projet → son hub `wiki\projets\<logiciel>\<logiciel>.md`), entrée de catalogue pointant vers une page inexistante, page jamais liée depuis aucune autre.
4. **Sources** : page wiki sans ligne `Sources :` ; fichier de `raw\` jamais cité par aucune page wiki ; fichier raw modifié après sa création (vérifiable dans le git du coffre).
5. **Concepts sans page** : sujet récurrent mentionné dans plusieurs pages mais sans fiche dans `wiki\connaissances\`.
6. **Liens cassés** : tout `[[...]]` d'une page wiki qui ne résout vers aucune page du coffre. Les liens internes des fichiers de `raw\` sont historiques : ils ne se retouchent jamais (immutabilité) et ne comptent pas comme cassés.
7. **Secrets** : clé API, token, mot de passe, chaîne de connexion, où que ce soit (wiki OU raw). Signalement immédiat, suppression prioritaire.
8. **Doublons** : deux pages couvrant le même sujet (proposer la fusion en une page + redirection des liens).
9. **Log** : entrées de `wiki\log.md` mal formées ou opérations majeures absentes du log.
10. **Q&R** : réponses capturées sans preuve ni date de vérification ; Q&R démenties par une réalité plus récente ; Q&R doublonnant une autre page ou une section d'`etat.md`.
11. **Archivage** : cadrage validé, retour de goût ou preuve d'exécution qui n'a pas été archivé dans `raw\` (un retour resté dans la conversation est une perte).

## Étape 2 — Vérité vs code (section du projet)

Compare chaque affirmation d'état au code réel : structure, modules, commandes, tests. Trois listes : pages exactes / pages dérivées (note vs réalité, fichier par fichier) / trous (réalité non couverte par la mémoire).

## Étape 3 — Corrections

Corrige uniquement après confirmation de Marius, en respectant `.vibe/skills/ecrire-memoire/SKILL.md` (archivage raw + ingest complet ; jamais de réécriture en bloc ; zéro secret). Les corrections dans `wiki\` suivent l'ingest complet ; on ne retouche JAMAIS un fichier raw existant (seule exception : secret).
