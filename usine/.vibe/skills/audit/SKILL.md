---
name: audit
description: Lint complet du coffre mémoire (factory v2) : contradictions, périmés, orphelins, liens cassés, secrets, doublons, concepts sans page.
user-invocable: true
disable-model-invocation: true
---

# /audit — le lint du coffre (CDC v2, section 5)

Aucun agent dédié : c'est la session qui contrôle, à la demande de Marius (périodicité conseillée : après chaque livraison ou grosse passe, sinon une fois par projet).

## Étape 1 — Lint du coffre (`C:\Users\mariu\Documents\vault`)

Parcours `index.md` puis toutes les notes listées, et rapporte en listes séparées :

1. **Contradictions** : deux notes (ou une note vs le code réel) qui affirment des choses incompatibles.
2. **Périmés** : notes démenties par la réalité actuelle du code (la réalité gagne).
3. **Orphelins** : note utile absente de son catalogue (fiche/Q&R/page globale → `index.md` ; note de projet → son hub `projets\<logiciel>\<logiciel>.md`), entrée de catalogue pointant vers une note inexistante ; notes jamais liées depuis aucune autre page.
4. **Concepts sans page** : sujet récurrent mentionné dans plusieurs notes mais sans fiche dans `connaissances\`.
5. **Liens cassés** : tout `[[...]]` qui ne résout vers aucune note du coffre.
6. **Secrets** : clé API, token, mot de passe, chaîne de connexion, où que ce soit. Signalement immédiat, suppression prioritaire.
7. **Doublons** : deux notes couvrant le même sujet (proposer la fusion en une page + redirection des liens).
8. **Log** : entrées de `log.md` mal formées ou opérations majeures absentes du log.
9. **Q&R** : réponses capturées sans preuve ni date de vérification ; Q&R démenties par une réalité plus récente ; Q&R doublonnant une autre note ou une section d'`etat.md`.

## Étape 2 — Vérité vs code (section du projet)

Compare chaque affirmation d'état au code réel : structure, modules, commandes, tests. Trois listes : notes exactes / notes dérivées (note vs réalité, fichier par fichier) / trous (réalité non couverte par la mémoire).

## Étape 3 — Corrections

Corrige uniquement après confirmation de Marius, en respectant `.vibe/skills/ecrire-memoire/SKILL.md` (ingest complet : note + index + log ; jamais de réécriture en bloc ; zéro secret).
