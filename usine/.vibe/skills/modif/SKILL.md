---
name: modif
description: Voie rapide de petite modif (factory v2) : la session vérifie les critères d'éligibilité puis délègue au Retoucheur ; goût et merge restent à Marius.
user-invocable: true
disable-model-invocation: true
---

# /modif <description> — la voie rapide (CDC v2, section 4)

## La grille d'éligibilité (à vérifier AVANT de déléguer)

La modif doit être : **locale, réversible, couverte par les tests existants, sans changement de comportement**. Si toi ou le Retoucheur estimez qu'elle sort de la grille (trop lourde, ambiguë, comportement à changer, attente à interpréter) : refuse la voie rapide et propose un cadrage partiel en session dédiée (`/cadrage`). Au moindre doute : escalade, jamais l'inverse.

## Déroulé

0. **Mesure de départ (automatique, ne demande RIEN à Marius)** : exécute `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe` et garde le `sid` du JSON rendu : c'est TA session. Script absent ou JSON vide : note juste l'heure de départ.
1. Vérifie le repo propre (`git status`) ; lis la mémoire du projet selon `.vibe/skills/lire-memoire/SKILL.md` (coffre `vault/`, racine du dépôt factory ; section `wiki\projets\<logiciel>\`).
2. Crée la branche `feature/<modif>`.
3. Engendre le **Retoucheur** (profil `retoucheur`) avec : la description de la modif, la branche, le nom du logiciel.
4. Si la modif touche l'interface (front, CSS, vues, fenêtres Tauri) : engendre le **Reviewer UX** (profil `reviewer-ux`, amendement 8/12) sur l'exe release de la branche ; verdict CHANGES -> retour au Retoucheur avec la liste (plafond 3 tours).
5. Au rendu, **mesure de fin (automatique)** : exécute `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe -Sid <sid de l'étape 0>` et écris TOI-MÊME la ligne dans `wiki\projets\<logiciel>\mesures.md` : `| date du jour | /modif <modif> | tokens in | tokens out | durée min | sid + commits en preuve |` (en-tête `| date | action | tokens in | tokens out | durée min | preuve |`, retouche l'ancien en-tête en place au premier ajout). **Ne demande JAMAIS le compteur Vibe à Marius.** Puis remets à Marius à l'écrit : ce qui a changé, ce qu'il doit goûter (commande de lancement + élément précis à contrôler), et la commande du merge manuel `feature/<modif>` → `dev`.

## Les retours de goût (protocole anti-bricolage, amendement 1/12)

Dès réception de la liste complète de Marius : **archive-la VERBATIM** dans `raw\projets\<logiciel>\retours\<AAAA-MM-JJ>-retour-gout-<n>.md` (selon ecrire-memoire), puis mêmes règles que `/construire` : diagnostic par TOI (cause racine + cahier de correction écrit) avant toute invocation, UN seul appel Retoucheur avec le cahier complet, fix prouvé (scénario de reproduction rejoué + CI verte), un fix qui rate son critère → retour au diagnostic, jamais un deuxième fix à l'aveugle. Après les corrections : relance `passe -Sid <sid>`, retouche en place la ligne mesures.md, remets le goût avec la liste courte à re-tester.

Le goût et le merge appartiennent à Marius. Tu ne merges JAMAIS.
