---
name: construire
description: La grosse passe (factory v2) : la session orchestre Bâtisseur puis Examinateur, puis remet le goût à Marius. Production d'un logiciel complet.
user-invocable: true
disable-model-invocation: true
---

# /construire — la grosse passe (CDC v2, section 3 phase 1)

Toi, la session : tu es l'orchestrateur. Tu ne codes pas toi-même, tu délègues à tes agents **par leur nom de profil** (`batisseur`, `examinateur`), jamais d'enfant générique.

## Avant tout

0. **Mesure de départ (automatique, ne demande RIEN à Marius)** : exécute `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe` et garde le `sid` du JSON rendu : c'est TA session, tu le repasseras à l'étape 10 pour mesurer la passe entière (toi + tes sous-agents). Script absent ou JSON vide : continue sans mesure et note juste l'heure de départ.
1. Vérifie que le repo est propre (`git status`). Arbre sale : stoppe, demande à Marius de committer (le travail non-committé meurt à la bascule).
2. Lis la mémoire du projet selon `.vibe/skills/lire-memoire/SKILL.md` (coffre `vault/`, racine du dépôt factory) : le dossier de cadrage dans `raw\projets\<logiciel>\cadrage\` (cadrage de la passe + maquettes validées) + `wiki\projets\<logiciel>\attentes.md` + `wiki\projets\<logiciel>\etat.md`.
3. **Prépare la passe via le CLI** (depuis la racine du projet) : `powershell -NoProfile -ExecutionPolicy Bypass -File .\usine\factory.ps1 new <slug-de-la-passe> -Json` — crée la branche `NNN-<slug>`, le fichier `wiki\projets\<logiciel>\plan-v<N>.md` depuis le gabarit (N = numéro de passe suivant) et met à jour `usine\.factory\active.json`. Fallback sans CLI : branche `factory/<logiciel>-v<N+1>` (v1 à la première passe, puis incrément) et création manuelle du plan.

## L'architecture de la passe (toi, la session = l'architecte, amendement 6/12)

4. **Découpe le cadrage en lots.** Un lot = une feature cohérente, avec SES éléments F (F1, F2...) du cadrage. Écris le découpage dans `wiki\projets\<logiciel>\plan-v<N>.md` : une section par lot (nom du lot, éléments F concernés, fichiers/zones visés, question ouverte s'il y en a), N = numéro de la passe (plan-v1 à la première passe ; projet existant : lis d'abord l'ancien plan au hub). Ingest complet : ligne au hub du projet + entrée dans `wiki\log.md`.
5. **Pour CHAQUE lot, la question : « assez référencé et connu pour que le Bâtisseur y arrive seul ? »** Assez connu = techno courante et bien documentée (ex. React, CSS, API standard) OU fiche existante dans `wiki\technos\` OU `wiki\connaissances\` qui couvre le sujet (repérées depuis `wiki\index.md`). Note la réponse DANS le lot du plan, exactement sous cette forme :
   - `Techno : connue` (rien à documenter), ou
   - `Techno : [[wiki/technos/<sujet>]]` (fiche existante ; si elle est incomplète pour ce lot, l'Éclaireur la complétera).
6. **Lot trop spécial ou ambigu → engendre l'Éclaireur** (profil `eclaireur`) : mission = la section du lot copiée depuis le plan + le cadrage du projet + les questions précises à trancher. L'Éclaireur rend `wiki\technos\<sujet>.md` (gabarit `wiki\_gabarits\fiche-techno.md`, preuves exécutées, recommandation GO / voie alternative / ABANDON) + index + log. Tu reportes ensuite le lien de la fiche dans le lot du plan (`Techno : [[wiki/technos/<sujet>]]`). **Pas de plafond fixe** : un Éclaireur par lot douteux. Les fiches produites restent dans `wiki\technos\` et on n'y revient plus (plus on en spawn au début, moins on en rappelle après). La limite du spawn, oui/non, reste à ton appréciation d'architecte, ajustable au cas par cas. **Un lot noté ABANDON par l'Éclaireur** : ce lot n'est PAS codé, re-scope-le avec Marius avant de continuer.

## La passe

7. Engendre le **Bâtisseur** (profil `batisseur`) : mission = coder la passe sur la branche, depuis le cadrage + `wiki\projets\<logiciel>\plan-v<N>.md` (les lots ; pour chacun sa ligne `Techno :` — le Bâtisseur lit la fiche [[wiki/technos/...]] AVANT de coder le lot, et ne code un lot « connue » que depuis le cadrage), avec auto-test UI + CI ; si la passe comporte une interface graphique, la mission ajoute « charge le skill `.vibe/skills/design-ui/SKILL.md` avant de coder toute UI » (direction, DESIGN.md, tokens, QA réelle). **Projet existant** : la mission inclut `wiki\projets\<logiciel>\etat.md` (la carte VÉRIFIÉE de ce qui existe : structure, modules, commandes, décisions) — le Bâtisseur branche l'add-on sur l'existant, SANS réécrire l'existant sans justification écrite.
8. Au rendu du Bâtisseur, engendre l'**Examinateur** (profil `examinateur`) : revue complète + test UI indépendant.
9. Au verdict **PASS** de l'Examinateur, engendre le **Reviewer UX** (profil `reviewer-ux`, amendement 8/12) : persona d'utilisateur réel critique, il explore l'interface lui-même (agent-desktop sur l'exe release de la branche) et rapporte les défauts qu'il DÉCOUVRE, sans aucune liste préétablie. Son verdict CHANGES s'ajoute à la liste.
10. Verdict **CHANGES** (Examinateur ou Reviewer UX, amendement 9/12) : la session diagnostique la cause racine et écrit le cahier, puis **UN SEUL appel de fix avec la liste complète** — jamais un tour par bug. Routage : 1-2 petits bugs locaux/réversibles → Retoucheur (`ml4-medium`) ; liste longue ou cause structurelle → Bâtisseur, puis re-Examinateur + re-Reviewer UX. **Plafond : 3 tours**, au-delà stoppe et escalade à Marius avec les points restants.
11. Verdict **PASS** (Examinateur + Reviewer UX) : le Bâtisseur met à jour la mémoire selon l'ingest complet (pages wiki + preuves archivées dans `raw\projets\<logiciel>\preuves\`), et tu committe tout ce qui reste sur la branche. **Mesure de fin (automatique)** : exécute `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe -Sid <sid de l'étape 0>` et écris TOI-MÊME la ligne dans `wiki\projets\<logiciel>\mesures.md` : `| date du jour | /construire vN | tokens in | tokens out | durée min | sid + commits en preuve |`. La table a l'en-tête `| date | action | tokens in | tokens out | durée min | preuve |` (retouche l'en-tête en place au premier ajout si le projet a l'ancien format « compteur avant/après »). **Ne demande JAMAIS le compteur Vibe à Marius** : les € restent son relevé occasionnel, à lui seul. Sans script : ligne avec l'heure de départ notée et « sans mesure ».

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
6. Re-vérification **ciblée sur le diff** (Examinateur avec une mission resserrée : les fixes + leurs critères d'acceptation ; plus le Reviewer UX si un retour touchait l'interface, mission resserrée : rejouer uniquement les scénarios des défauts trouvés), pas une revue complète, sauf si un interdit ou un élément F est touché.
7. Le plafond 3 tours reste, mais un tour ne se consomme qu'après diagnostic écrit.

Après les corrections : relance `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe -Sid <sid>`, retouche en place la ligne mesures.md (la mesure est cumulée : la dernière valeur est la vraie), remets le goût (ce qui a changé, liste courte à re-tester, merge manuel inchangé).
