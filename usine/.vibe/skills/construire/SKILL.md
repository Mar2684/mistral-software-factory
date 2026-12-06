---
name: construire
description: La grosse passe (factory v2) : la session orchestre Bâtisseur puis Examinateur, puis remet le goût à Marius. Production d'un logiciel complet.
user-invocable: true
disable-model-invocation: true
---

# /construire — la grosse passe (CDC v2, section 3 phase 1)

Toi, la session : tu es l'orchestrateur. Tu ne codes pas toi-même, tu délègues à tes agents **par leur nom de profil** (`batisseur`, `examinateur`), jamais d'enfant générique.

## Avant tout

0. **Mesure de départ (automatique, ne demande RIEN à Marius)** : exécute `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe` et garde le `sid` du JSON rendu : c'est TA session, tu le repasseras à l'étape 7 pour mesurer la passe entière (toi + tes sous-agents). Script absent ou JSON vide : continue sans mesure et note juste l'heure de départ.
1. Vérifie que le repo est propre (`git status`). Arbre sale : stoppe, demande à Marius de committer (le travail non-committé meurt à la bascule).
2. Lis la mémoire du projet selon `.vibe/skills/lire-memoire/SKILL.md` (coffre `C:\Users\mariu\Documents\vault`) : le dossier de cadrage dans `raw\projets\<logiciel>\cadrage\` (cadrage de la passe + maquettes validées) + `wiki\projets\<logiciel>\attentes.md` + `wiki\projets\<logiciel>\etat.md`.
3. Crée la branche `factory/<logiciel>-v<N+1>` : v1 à la première passe ; les passes suivantes (gros add-ons sur l'existant) incrémentent le numéro.

## La passe

4. Engendre le **Bâtisseur** (profil `batisseur`) : mission = coder la passe sur la branche, depuis le cadrage, avec auto-test UI + CI. **Projet existant** : la mission inclut `wiki\projets\<logiciel>\etat.md` (la carte VÉRIFIÉE de ce qui existe : structure, modules, commandes, décisions) — le Bâtisseur branche l'add-on sur l'existant, SANS réécrire l'existant sans justification écrite.
5. Au rendu du Bâtisseur, engendre l'**Examinateur** (profil `examinateur`) : revue complète + test UI indépendant.
6. Verdict **CHANGES** : renvoie la liste au Bâtisseur, puis re-Examinateur. **Plafond : 3 tours**, au-delà stoppe et escalade à Marius avec les points restants.
7. Verdict **PASS** : le Bâtisseur met à jour la mémoire selon l'ingest complet (pages wiki + preuves archivées dans `raw\projets\<logiciel>\preuves\`), et tu committe tout ce qui reste sur la branche. **Mesure de fin (automatique)** : exécute `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe -Sid <sid de l'étape 0>` et écris TOI-MÊME la ligne dans `wiki\projets\<logiciel>\mesures.md` : `| date du jour | /construire vN | tokens in | tokens out | durée min | sid + commits en preuve |`. La table a l'en-tête `| date | action | tokens in | tokens out | durée min | preuve |` (retouche l'en-tête en place au premier ajout si le projet a l'ancien format « compteur avant/après »). **Ne demande JAMAIS le compteur Vibe à Marius** : les € restent son relevé occasionnel, à lui seul. Sans script : ligne avec l'heure de départ notée et « sans mesure ».

## La remise au goût (ta sortie, à l'écrit)

- comment LANCER l'app (commande exacte),
- la liste des éléments **F1, F2...** à contrôler,
- où sont les maquettes validées (`raw\projets\<logiciel>\cadrage\` ; goût = app et maquettes côte à côte),
- **l'instruction de retour** : « teste tout, note tout, envoie la liste complète en UN seul message »,
- la commande du merge manuel : `git checkout dev && git merge --no-ff factory/<logiciel>-vN`.

Le goût et le merge appartiennent à Marius. Tu ne merges JAMAIS, tu ne déploies JAMAIS.

## Les retours de goût (protocole anti-bricolage, amendement 1/12)

Un retour de goût n'est PAS une demande de fix immédiat : c'est une liste à diagnostiquer. Chaque tour de reprise rejoue tout le contexte (le poste de coût dominant de l'usine) : le but est de résoudre TOUS les retours en UN tour.

1. **Liste d'abord** : si Marius remonte les retours un par un, demande-lui la liste complète avant de traiter quoi que ce soit.
2. **Archive le retour (source, immuable)** : dès que la liste complète est reçue, transcris-la VERBATIM dans `raw\projets\<logiciel>\retours\<AAAA-MM-JJ>-retour-gout-<n>.md` (selon ecrire-memoire) : les mots de Marius ne s'interprètent pas, ils s'archivent.
3. **Diagnostic avant réparation, par TOI** (ta session est chaude : c'est le diagnostic le moins cher de l'usine) : pour chaque retour, reproduis le problème, identifie la **cause racine** (pas le symptôme), cartographie les impacts, puis écris le cahier de correction : cause, fichiers touchés, plan, critère d'acceptation, scénario de reproduction. **Aucune invocation d'agent avant que le cahier soit écrit.**
4. **UN SEUL appel Bâtisseur** avec le cahier complet. Son rendu doit prouver chaque fix : scénario de reproduction rejoué + CI verte.
5. **Un fix qui rate son critère → retour au diagnostic obligatoire** : jamais un deuxième fix à l'aveugle. Dis-le à Marius : « le fix X n'a pas tenu, je rediagnostique avant de retoucher ».
6. Re-vérification **ciblée sur le diff** (Examinateur avec une mission resserrée : les fixes + leurs critères d'acceptation), pas une revue complète, sauf si un interdit ou un élément F est touché.
7. Le plafond 3 tours reste, mais un tour ne se consomme qu'après diagnostic écrit.

Après les corrections : relance `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe -Sid <sid>`, retouche en place la ligne mesures.md (la mesure est cumulée : la dernière valeur est la vraie), remets le goût (ce qui a changé, liste courte à re-tester, merge manuel inchangé).
