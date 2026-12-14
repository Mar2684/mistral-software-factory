# CDC — Software Factory v2

**Statut** : **VALIDÉ par Marius le 28/11/2026** (co-rédigé section par section, chaque décision confirmée par Marius).
**Date de début** : 28/11/2026
**Cadre** : sessions Vibe Desktop. La v1 (pattern v1.3.18) reste en service pour les logiciels existants.

## 1. Objectif et non-objectifs

**Objectif** : une factory neuuve, repartant de zéro, qui produit des **nouveaux logiciels** de bout en bout :

- **Une seule grosse passe par logiciel** : un agent cadre avec Marius (conversation + maquettes validées), puis code le logiciel complet. Les modifs ultérieures ne repassent jamais par la grosse passe.
- **Voie rapide** pour les petites modifs : session dédiée, commande type `/modif`, un agent branché sur la mémoire.
- **Mémoire globale Obsidian** : une section par projet (avec ses attentes propres), une sous-base de connaissances transverses (liens entre projets, apprentissages du type bugs de dépendances), mise à jour par chaque agent qui travaille, sous des règles d'écriture strictes, avec des skills qui expliquent comment lire et écrire dans la base.
- **GitHub en 3 couches** (main déployé / dev intégration / feature travail) pour qu'aucune modif ne casse la version déployée.
- **3 rôles d'agents** : cadrage+code, revue, modifs.

**Non-objectifs** :

- Pas de refonte des logiciels existants (v1 reste en service pour eux).
- Pas de Workflows Studio.
- Pas de chaîne d'agents par feature, plus de boucle de mission complète pour une petite modif.
- Pas de cible chiffrée a priori (mesures au fil de l'eau).

## 2. Diagnostic et chiffres (la mesure fondatrice)

- **Mesure terrain (28/11)** : une petite modif (couleur d'un bouton) via une mission v1 complète coûte ~1 € ; le même changement fait par un agent seul coûte ~2-3 centimes (ratio ~30x).
- **Conclusion** : la cérémonie complète n'est pas justifiée pour le trivial. La v2 route le trivial vers un agent + mémoire, et concentre l'effort sur le cadrage initial (une fois) au lieu de le répéter à chaque modif.
- **La qualité reste payante** : la boucle qualité de la v1 a attrapé de vrais défauts (fidélité maquette du 007, 2 reworks de goût au 012, scroll de 48 px attrapé par la revue UX au 013). La v2 garde donc des garde-fous, concentrés : revue agent + CI + test UI + goût humain, en fin de grosse passe.

## 3. Le cycle de vie v2

### Phase 0 — Cadrage (session dédiée, séparée de la production)

1. Marius ouvre une session dédiée et expose l'idée du logiciel.
2. L'agent **cadrage+code** discute avec Marius jusqu'à comprendre toutes les attentes. Il montre ses directions : maquettes pour le visuel, scénarios pas-à-pas pour le fonctionnel.
3. Chaque élément qui doit survivre jusqu'au livrable est **numéroté** dans le cadrage (checklist de fidélité).
4. Marius valide le cadrage (mot « cadré »). Les maquettes validées deviennent la **référence de fidélité** du logiciel.
5. Le dossier de cadrage et les attentes du projet entrent dans la mémoire (section 5).

**Amendement 14/12 (soir) — GATE 1, après le cadrage** : la session (orchestrateur SPEC) rend à Marius le CDC complet + les maquettes, et crée dans le vault un fichier retour selon le gabarit `wiki\_gabarits\\gate-retour.md` (vide, à compléter par Marius). Retour de Marius : **PASS**, ou **CHANGES + liste numérotée** des points à changer. Boucle tant que CHANGES : le CDC est amendé **en place**, avec amendements datés. Au PASS, le CDC est **figé** (immuable, raw/) ; les boucles ultérieures (gate 2) passent par des cadrages versionnés (v2, v3...). Page vault : [[wiki/projets/factory/ia-factory/gates]].

### Phase 1 — Production (session neuve)

6. L'agent **cadrage+code** relit la mémoire du projet + le dossier de cadrage, puis code le logiciel complet sur une branche **feature**.

**Amendement 6/12 (soir) — l'architecte et l'Éclaireur** : avant d'engendrer le codeur, la session de production découpe le cadrage en **lots** (archivés dans `wiki\projets\<logiciel>\plan-v<N>.md`, ligne au hub + entrée de log) ; pour chaque lot elle se pose la question « assez référencé et connu pour le codeur ? » ; si le lot est trop spécial ou ambigu, elle engendre l'agent **Éclaireur** (profil `.vibe/agents/eclaireur.toml`, pas de plafond fixe : un Éclaireur par lot douteux, les fiches produites dans `technos/` sont réutilisées ensuite) qui rend une fiche `wiki\technos\<sujet>.md` au gabarit (preuves exécutées uniquement, 10 essais max par obstacle, jamais de secret, promesse d'interface, recommandation GO / voie alternative / ABANDON). Le codeur reçoit alors en entrée le cadrage + le plan + le lien de la fiche techno de chaque lot. `connaissances/` reste la couche RÉACTIVE (leçon post-erreur) ; `technos/` est la couche PRÉVENTIVE (doc Éclaireur). Détail dans les skills /construire, lire-memoire, ecrire-memoire.

**Amendement 6/12 (soir, 2) — doctrine test UI agent-desktop (Windows, binaire 2.6)** : les actions par refs sont headless par défaut et ne volent jamais le premier plan (jamais de `focus-window` ni de `--headed` ; `set-value` plutôt que `type`). La fenêtre de l'app testée reste ouverte mais derrière les autres, jamais minimisée (une fenêtre minimisée est invisible pour UIA : éléments `offscreen`, refs invalides ; au besoin `restore` puis re-snapshot) et ramenée à 1280x720. Instance préexistante au lancement : l'agent la ferme proprement (`close-app`, sinon `taskkill /F /T /IM`, cleanup du cache `EBWebView` si panique WebView2 0x800700AA), lance la sienne par chemin absolu et vérifie qu'elle est vivante avant de piloter ; il ferme son instance en fin de test. Cibles : le Bâtisseur s'auto-teste sur son instance dev (`npx tauri dev`) ; l'Examinateur teste la version finale (exe release de la branche, contrôle de version par `VersionInfo.FileVersion` + commit), jamais `tauri dev` ni un navigateur. Canary anti-mock : dans l'exe, le noeud document UIA affiche `http://tauri.localhost/` ; le mock n'est un bug que dans l'exe (navigateur pur = mock par définition). WebView2 se stabilise lentement : `snapshot` avec `--timeout-ms` élevé. Un seul pilote par fenêtre. Détail dans les TOML batisseur/examinateur et la fiche connaissances transverse.

**Amendement 6/12 (soir, 3) — cadrage façon spec + CLI factory (inspiré de github/spec-kit, voir connaissance spec-kit)** : le dossier de cadrage archivé suit le gabarit `wiki\_gabarits\cadrage-spec.md` (objectif + non-goals, user stories priorisées P1..Pn chacune testable indépendamment avec scénarios Given/When/Then, exigences FR-xxx en MUST avec `[NEEDS CLARIFICATION]`, entités clés, critères de succès SC-xxx mesurables, edge cases, cartouche, maquettes liées) ; la numérotation F<N> reste la référence du Bâtisseur et de l'Examinateur. Un CLI `usine\factory.ps1` gère l'état du projet : `init` (scaffold via `nouveau-logiciel.ps1`), `new <slug>` (branche `NNN-<slug>` + `plan-v<N>.md` + `usine\.factory\active.json`), `check -RequireCadrage -RequirePlan -Json` (gate des agents en début de mission, exit 1 si KO), `status`, `template <nom>`. La feature active se lit dans `active.json` (override `$env:FACTORY_FEATURE`), jamais déduite de la branche git.
7. **Auto-test** : l'agent teste son propre travail. Clics réels, aperçus, vérification visuelle que tout est au bon endroit (agent-desktop pour l'app native, agent-browser pour le web) + tests automatisés / CI.
8. **Revue** par l'agent **examinateur** : logique, conformité aux attentes, fidélité aux maquettes élément par élément, CI rejouée, cohérence mémoire. **Plus de test UI sur l'exe release** (amendement 14/12 : c'est le rôle de la gate 2).
9. **GATE 2 (amendement 14/12)** : le livrable fonctionnel (branche propre + exe release buildé, `target\release`) est rendu à Marius, qui le teste lui-même (test UI sur l'exe release = humain ; agent-desktop à sa disposition, fenêtre en arrière-plan). Retour : **PASS** ou **CHANGES** (bugs, améliorations, changements nécessaires). **PASS → agent finisseur** (clôture, rôle 4). **CHANGES** (Marius ou examinateur) → agent **retoucheur** : retour verbatim déposé dans `raw/`, **cadrage v2** versionné, directives mises à jour, puis relance du Bâtisseur. **Pas de plafond de tours** : Marius arbitre tour par tour.

**Amendement 1/12 — protocole de retour de goût (anti-bricolage)** : les retours de goût se traitent en liste complète, diagnostic de cause racine par la session (cahier de correction écrit) avant toute reprise, un seul appel d'agent avec le cahier, fix prouvé (scénario rejoué + CI), re-vérification ciblée sur le diff, jamais de deuxième fix à l'aveugle. Motif : chaque tour de reprise rejoue tout le contexte, c'est le poste de coût dominant. Le détail vit dans les skills /construire et /modif.
10. Si le goût est bon : **Marius fusionne à la main** (le chemin exact vers main est défini en section 7).
11. L'agent met à jour la mémoire du projet (état réel du logiciel, ce qui a été appris).

### Phase 2 — Vie du logiciel

Toutes les évolutions passent par la voie rapide `/modif` (section 4) ou, si la modif est trop lourde, par un nouveau cadrage partiel en session dédiée (critères : section 4).

**Amendement 1/12 : le cadrage partiel est une vraie grosse passe.** Une grosse évolution sur un logiciel existant suit le cycle complet (cadrage → production → revue → goût), avec ses règles propres : numérotation **F continue** (un numéro vivant ne se réutilise jamais, les nouveaux s'ajoutent à la suite), `attentes.md` en **append ciblé** (l'existant reste intact), branche `factory/<logiciel>-v<N+1>`, et le Bâtisseur lit `etat.md` — la carte VÉRIFIÉE de l'existant (structure, commandes, décisions justifiées) — en plus du cadrage : il **branche** sur l'existant au lieu de réécrire. C'est là que la mémoire paie : un agent qui n'a jamais vu le projet comprend où et comment implémenter en lisant `etat.md` + `attentes.md` + le hub, sans relire tout le code.

## 4. La voie rapide /modif

### Déclenchement

Session dédiée ouverte sur le projet, commande `/modif <description>`. L'agent **modifs** lit la mémoire du projet (attentes, état réel, conventions) au lieu de relire tout le code : c'est là que vit l'économie.

### Critères d'éligibilité (écrits) + droit d'escalade

La modif doit être : **locale, réversible, couverte par les tests existants, sans changement de comportement** global. Si l'agent modifs estime la demande trop lourde, hors critères ou ambiguë, il **escalade** : il refuse la voie rapide et propose un cadrage partiel en session dédiée (retour en phase 0).

### Déroulé d'une modif

1. L'agent modifs lit la mémoire du projet (attentes, structure, état réel).
2. Il code la modif sur une branche **feature**.
3. **CI rejouée seulement si du code est touché**.
4. Il met à jour la mémoire : ce qui a changé, ce qui a été appris (section 5).
5. **Goût humain de Marius**, puis Marius **merge à la main** feature → **dev**, comme pour la grosse passe.
6. Marius décide **quand** merger dev → main : c'est le geste qui publie une nouvelle version déployée.

### Interdits de la voie rapide

Réécrire l'existant sans justification, changer un comportement, casser un élément numéroté du cadrage. En cas de doute, escalade.

## 5. La mémoire Obsidian

### Le coffre

- **Vault sur le NAS** (depuis l'amendement 14/12 soir, v0.9.0 : le NAS est la source unique, zéro copie locale). Une section (dossier) par projet + une sous-base **connaissances transverses**. Les attentes vivent dans la section de chaque projet. Le coffre vit sur le NAS, accessible via le connecteur **vault-mcp** ; aucun chemin absolu dans les fichiers versionnés (le dépôt peut être cloné n'importe où). Depuis un projet créé par `nouveau-logiciel.ps1`, le pointeur `usine\.factory\vault.json` déclare `{ connecteur = "vault-mcp", factoryRoot, categorie }` (généré, non versionné). Historique : avant v0.9.0, le coffre vivait dans `vault/` à la racine du dépôt factory (versionné avec lui).
- Des **skills** expliquent comment lire et écrire dans la base : un skill « lire la mémoire » (quelles notes lire pour quel besoin), un skill « écrire la mémoire » (gabarits et règles).
- **Consigne permanente `AGENTS.md`** (amendement 28/11 soir) : chaque projet factory v2 porte un `AGENTS.md` à sa racine, chargé automatiquement dans le prompt système de TOUTE session ouverte sur le dossier (mécanisme natif du moteur Vibe : « the system prompt carries the project's AGENTS.md »). Il impose : mémoire d'abord (index puis notes ciblées, avant toute réponse), écriture conforme au skill (ingest complet), interdits. C'est ce qui rend la mémoire la première source d'information même pour une session nue sans commande, qui autrement repart de zéro. Créé par `nouveau-logiciel.ps1` avec le pattern.

### Structure (amendée le 6/12 — format LLM Wiki de Karpathy, gist llm-wiki.md)

```
<vault>/
  raw/                              — COUCHE SOURCE, immuable : écrite une fois, jamais retouchée
    projets/<logiciel>/
      cadrage/    <AAAA-MM-JJ>-cadrage-v<N>.md + maquettes validées (référence de fidélité)
      retours/    <AAAA-MM-JJ>-retour-gout-<n>.md — retours de goût de Marius, transcription verbatim
      preuves/    <AAAA-MM-JJ>-<sujet>.<ext> — captures, snapshots, logs, sorties CI
  wiki/                             — COUCHE WIKI, écrite et maintenue par les agents uniquement
    index.md            — catalogue : une ligne par page, ≤80 lignes, lu en premier par tout agent
    log.md              — chronologie append-only des opérations (format `## [date] opération | titre`)
    mesures.md          — les mesures globales (tous projets)
    projets/
      <logiciel>/
        <logiciel>.md   — HUB du projet : description + une ligne par note du projet + fiches transverses liées
        attentes.md     — ce que Marius attend de CE logiciel : éléments numérotés du cadrage, charte, interdits
        etat.md         — l'état VÉRIFIÉ du logiciel : structure, modules, décisions, ce qui existe
        mesures.md      — les mesures de CE projet (section 9)
    connaissances/      — fiches transverses RÉACTIVES : leçon d'une erreur rencontrée (problème → preuve → solution), une page atomique par concept
    technos/            — fiches PRÉVENTIVES : doc d'une techno/feature produite par l'Éclaireur avant la construction (preuves exécutées, recommandation GO/alternative/ABANDON)
    _gabarits/          — gabarits de notes
```

Amendement 6/12 : les sources s'archivent dans `raw\` au moment de leur arrivée (cadrage validé au « cadré », retour de goût transcrit verbatim, preuve d'exécution au moment de la produire), puis ne se retouchent jamais ; chaque page wiki cite ses sources (`Sources : [[...]]`) ; une nouvelle écriture qui dément une page ajoute un callout `> [!warning] Contradiction` sous la ligne caduque, rien ne s'efface. Le coffre reste versionné (par le git du dépôt factory, dossier `vault/`).

Le coffre est versionné par le **git du dépôt factory** (`vault/` à la racine) : historique, blame, rollback d'une note sans toucher au code. Un ancien git dédié du vault, s'il existe, est archivé hors de l'arbre du dépôt (ex. `.vault-git-archive/`, ignoré par git).

### Règles d'écriture strictes

- **Cartes courtes** : max ~80 lignes par note, points d'entrée minces (l'agent ne relit jamais tout : c'est l'économie de la voie rapide). `wiki\index.md` est TOUJOURS le premier fichier lu, `wiki\log.md` sert la chronologie récente.
- **Hub par projet** (amendement 28/11 soir) : chaque section projet a son hub `<logiciel>.md` (description 1-3 lignes + une ligne par note du projet + fiches liées) ; l'index ne garde qu'UNE ligne par projet (vers son hub) ; le catalogue d'une note de projet vit dans son hub, celui des fiches transverses dans l'index. Aucune note orpheline : le `/audit` vérifie les deux niveaux.
- **Liens `[[...]]` systématiques** (amendement 28/11) : toute mention d'un projet, d'une fiche ou d'un concept récurrent pointe vers sa page ; chaque note porte une section `## Liens`. Une page atomique par concept dans `connaissances/`.
- **Ingest complet** (amendés 28/11 et 6/12) : toute écriture archive d'abord sa source dans `raw\` (cadrage validé, retour de goût, preuve d'exécution), puis touche la page wiki + sa ligne dans `wiki\index.md` (ou son hub) + une entrée dans `wiki\log.md`, et les pages liées si la leçon les concerne. Une analyse utile faite pendant le travail retourne au coffre sous forme de fiche.
- **Jamais de réécriture en bloc** (amendement 28/11) : append + retouche ciblée uniquement ; la réécriture intégrale d'une note dégrade la mémoire (effet documenté dans la recherche LLM Wiki).
- **Zéro secret dans le coffre** (amendement 28/11) : on note où vit une clé (chemin du fichier), jamais sa valeur.
- **Faits vs hypothèses séparés** : jamais mélangés dans une même note.
- **Datation** : toute affirmation d'état est datée ; toute écriture porte sa provenance (qui, quand, suite à quoi).
- **attentes.md** : uniquement les attentes stables et les éléments numérotés (F1, F2, ...) traçables jusqu'au livrable.
- **etat.md** : l'état VÉRIFIÉ du code, jamais les intentions ni l'état transitoire ; chaque décision avec sa justification.
- **Fiche connaissance à preuve** : problème, preuve, solution, projets liés.
- **Q&R capturées** (amendement 28/11 soir) : une réponse de discussion qui a coûté une vraie recherche et qui se reposera se capture en note — fiche Q&R transverse dans `connaissances/` (question + réponse + preuve + date de vérification), ou décision dans `etat.md` si propre au projet. On capture la conclusion, jamais le dialogue ; une réponse sans preuve est une opinion, pas une note ; l'index et le log suivent (ingest complet) ; le `/audit` traite les Q&R périmées, sans preuve et doublons.

### Qui écrit, quand

- Agent **cadrage+code** : écrit `attentes.md` + `cadrage/` à la validation du cadrage ; met `etat.md` à jour à la livraison.
- Agent **modifs** : met à jour `etat.md` à CHAQUE modif ; écrit une fiche connaissance si apprentissage transverse.
- Agent **revue** : signale les corrections de mémoire nécessaires, n'écrit pas directement (évite les écritures concurrentes).

### Audit de vérité (les deux mécaniques ; /audit enrichi le 28/11)

1. **Vérif ciblée** : à chaque modif, l'agent modifs compare la note décrivant le fichier touché à la réalité avant d'écrire ; dérive détectée = note corrigée.
2. **Commande /audit = lint complet du coffre** : contradictions (notes entre elles et vs code), périmés, orphelins (note absente de l'index, entrée d'index sans note, note jamais liée), concepts récurrents sans page, liens `[[...]]` cassés, **secrets** (suppression prioritaire), doublons à fusionner, entrées de log mal formées ; puis comparaison mémoire vs code du projet. Corrections uniquement après confirmation de Marius. Périodicité conseillée : après chaque livraison ou grosse passe. Exécutée par la session normale, sans agent dédié.

**Amendement 14/12 (soir) — v0.9.0 : le NAS devient la source unique, zéro copie locale (décision Marius)** : le dossier `vault/` local du dépôt factory est supprimé (le NAS était déjà un sur-ensemble strict vérifié : 520 fichiers NAS, 0 fichier mémoire manquant). Toute lecture/écriture du coffre passe par le **connecteur vault-mcp**, et seule la **session** l'a : les sous-agents (Bâtisseur, Éclaireur, Retoucheur, Examinateur, Reviewer-UX) n'ont pas d'outils MCP, donc (a) la session fait la recherche pleine mémoire (`search_simple`) et cite les extraits dans les missions, (b) les sous-agents déposent leurs productions (preuves, rapports, fiches, pages wiki rédigées) dans `usine/.factory/import/` (gitignoré) et la session les importe/compile dans le NAS (`vault_import_file`, `vault_create_note`, `vault_append`, `vault_replace_note` SHA-gardé). Conséquences pattern : `factory.ps1` ne gère plus que le projet local (branches, gate, active.json) et vérifie la déclaration `connecteur = "vault-mcp"` de `vault.json` ; `new` écrit une demande dans `usine/.factory/demandes-memoire.md` exécutée par la session via le connecteur ; `check -RequireCadrage/-RequirePlan` émet un warning « non vérifiable en local, à vérifier par la session via le connecteur » ; `nouveau-logiciel.ps1` ne crée plus de section vault locale, il écrit la demande d'ingest ; les skills lire-memoire/ecrire-memoire sont 100 % connecteur (plus de Select-String local) ; AGENTS.md et les TOMLs disent « mémoire NAS, pas de copie locale". Point ouvert : factory-dashboard lisait `vault/` en local (FACTORY_VAULT) → à recâbler (lecture NAS directe ou via API), chantier à part à arbitrer avec Marius.

**Amendement 14/12 — la mémoire pleine (nouvelle architecture du vault + connecteur vault-mcp)** : le vault est devenu, par la réorganisation du 11/12 (pattern Karpathy), la base de connaissance UNIQUE de Marius et non plus la seule mémoire de la factory. Conséquences, appliquées dans le pattern v0.8.0 : (1) **catégories** : la section d'un logiciel vit dans `wiki\projets\<perso|factory>\<logiciel>\` (idem `raw\`), catégorie `factory` (défaut depuis le 14/12, décision Marius : la factory est le cas général) ou `perso` (mémoire de tous les jours), notée dans `usine\.factory\vault.json` et `active.json`, paramètre `-Categorie` de `nouveau-logiciel.ps1` / `factory.ps1` ; le coffre a 3 couches (`raw/` sources immuables, `wiki/` synthèse, `wiki\SCHEMA.md` mode d'emploi = source de vérité des conventions) et des zones universelles (`concepts/`, `personnes/`, `perso/`, glossaire, overview) que la factory lit mais ne touche jamais hors périmètre projet ; (2) **recherche pleine mémoire** : après l'index, tout agent cherche par mots-clés (UN à la fois) dans TOUT le coffre — les fiches d'AUTRES projets servent (un piège Tauri fiché pour mistral-notch vaut pour tout projet Tauri) — via le connecteur **vault-mcp** si la session en dispose (`search_simple` ; connecteur disponible dans Vibe Work, listé par `/connectors` alias `/mcp` dans le CLI/Desktop ; repli config `[[mcp_servers]]` transport http avec Bearer en `api_key_env`), sinon en local par `Select-String` sur `vault\wiki` ; les sous-agents n'ont pas d'outils MCP : la session cherche et cite les pages dans les missions, les sous-agents relisent les fichiers et peuvent chercher par Select-String ; (3) **log** : `wiki\log.md` suit le format `## [AAAA-MM-JJ] opération|décision|session | titre` et ne reçoit que des FAITS d'opérations exécutées (jamais de réflexion, d'analyse ni de proposition — décision Marius du 13/12) ; (4) les skills lire-memoire / ecrire-memoire / audit et les TOML d'agents reflètent tout cela (digests inline à jour). ⚠️ à vérifier au prochain job : que le connecteur vault-mcp apparaisse bien dans `/connectors` d'une session Desktop (sinon le repli Select-String est la route nominale, aucune perte de fonction).

## 6. Les 4 agents (amendement 14/12 : + finisseur, reviewer-ux supprimé)

**Arbitrage modèles (28/11) : tous les agents tournent en modèle fort.** L'économie de la v2 vient du nombre d'agents (1 au lieu d'une chaîne) et de la mémoire (pas de relecture), pas du niveau de modèle.

**Amendement 7/12 — politique modèles par agent (coût)** : remplace l'arbitrage 28/11 pour deux profils. Le Bâtisseur et l'Examinateur restent en modèle fort (`mistral-large-4`, thinking high par défaut). L'Éclaireur et le Retoucheur tournent en `mistral-large-4` avec `thinking = "medium"`, via un preset `[[models]]` local (alias `ml4-medium`) dans leur TOML de `.vibe/agents/` — l'Éclaireur ne produit qu'une fiche techno (aucun code livré), le Retoucheur ne fait que des petites modifs. `low` est possible dans le TOML pour encore plus d'économie. Le coût en tokens par passe reste mesuré dans `wiki\projets\<logiciel>\mesures.md` (mesures-auto.ps1).

**Amendement 8/12 — triade qualité : CI gate + Examinateur + Reviewer UX (PÉRIMÉ par l'amendement 14/12 soir : reviewer-ux supprimé, remplacé par la gate 2 humaine)** : (1) la CI verte au commit final est un prérequis de tout merge `dev` → `main` (« Ran 0 tests » = échec) ; (2) l'Examinateur reste l'unique reviewer de code (PASS/CHANGES, 3 tours max, ne code jamais) ; (3) nouveau sous-agent `reviewer-ux` (`.vibe/agents/reviewer-ux.toml`, modèle `ml4-medium`), spawné en fin de `/construire` (après le PASS de l'Examinateur) et de toute `/modif` touchant à l'interface : il incarne un **utilisateur réel critique et exigeant**, explore l'interface lui-même avec agent-desktop sur l'exe release de la branche (headless strict, fenêtre 1280x720 derrière les autres, jamais minimisée, un seul pilote, canary `tauri.localhost` + contrôle FileVersion/commit) et rapporte les défauts qu'il découvre **lui-même** — aucune liste de défauts préétablie ne lui est fournie, il ne se limite jamais aux défauts déjà connus ou remontés ; latences et défauts mesurables chiffrés. Verdict bloquant PASS/CHANGES sur ce qu'il a trouvé, preuves archivées dans `raw/projets/<logiciel>/preuves/`. Le goût final reste à Marius, jamais à une station.

**Amendement 14/12 (soir) — gates humaines, finisseur, doctrine agent-desktop 1.4.1 (décision Marius ; remplace les amendements 8/12 et 9/12)** : (1) **deux gates humaines** (page vault [[wiki/projets/factory/ia-factory/gates]], gabarit [[wiki/_gabarits/gate-retour]]) — gate 1 après le cadrage (CDC amendé en place avec amendements datés, figé au PASS), gate 2 après CI + examinateur (livrable = branche propre + exe release, testé par Marius lui-même) ; le **reviewer-ux est supprimé**, le meilleur reviewer UX reste l'humain. (2) **Examinateur simplifié** : fidélité F1..Fn + maquettes, logique, CI, cohérence mémoire ; ne code pas ; plus de test UI exe release. (3) **Retoucheur étendu** (même profil) : sur CHANGES de la gate 2 ou de l'examinateur, dépose le retour verbatim dans `raw/projets/<logiciel>/retours/`, produit un **cadrage v2** versionné dans `raw/projets/<logiciel>/cadrage/`, met à jour les directives (attentes/plan), relance le Bâtisseur ; plus de plafond fixe de 3 tours, Marius arbitre tour par tour. (4) **Finisseur** (nouveau profil `.vibe/agents/finisseur.toml`), spawné sur PASS de la gate 2 : ne touche PAS au code ; `cargo build --release` + exe copié dans `releases/` du projet (+ setup NSIS si la config est prête), README à jour, plan nettoyé, vault mis à jour (etat, log, index, mesures) ; **rien n'est poussé sur GitHub sans l'accord explicite de Marius**. (5) **Bâtisseur garde agent-desktop** pour l'auto-test en dev, doctrine **1.4.1** : policy headless verrouillée par le binaire (POLICY_DENIED sur `focus-window`, `restore` d'une fenêtre minimisée, `launch --activate`, `press` sans cible, `clipboard-set`/`-clear`) ; `launch` sans `--activate` ne vole plus le focus (`focus_returned`) ; nouveau `mouse-click --window-id --window-xy` ; la règle « restore une fenêtre minimisée » est périmée. Fenêtre de test toujours ouverte mais en arrière-plan, jamais au premier plan de Marius, jamais minimisée.

**Amendement 9/12 — boucle reviewer-ux : jamais de tour par bug, seuil de routage du fix (PÉRIMÉ par l'amendement 14/12 soir : reviewer-ux supprimé, remplacé par la gate 2 humaine)** : le reviewer-ux ne corrige JAMAIS (son verdict doit rester indépendant). Quels que soient les défauts trouvés (1 ou 50), la session diagnostique la cause racine, écrit le cahier de correction, puis fait **UN SEUL appel de fix avec la liste complète** — le coût d'un tour vient du contexte rejoué, pas du nombre de bugs (leçon 1/12). Routage selon la taille : **1-2 petits bugs locaux et réversibles → Retoucheur** (voie rapide, `ml4-medium`) ; **liste longue ou cause structurelle → Bâtisseur** (`high`) avec le cahier. Après le fix, re-vérification **ciblée sur le diff** par le reviewer-ux (rejouer uniquement les scénarios des défauts trouvés), pas de revue complète. Plafond global 3 tours.

### Rôle 1 — le bâtisseur (cadrage + code)

- Phase 0 : conversation avec Marius, maquettes / scénarios pas-à-pas, éléments numérotés, écrit `attentes.md` + `cadrage/` au « cadré ».
- Phase 1 : code le logiciel complet sur branche feature, auto-test UI (clics réels, aperçus, via agent-desktop / agent-browser), tests + CI, met à jour `etat.md` à la livraison.
- Outils : code, mémoire, bash, agent-desktop / agent-browser.

### Rôle 2 — l'examinateur (revue)

- Revue du livrable : logique, conformité aux attentes, fidélité aux maquettes élément par élément, CI rejouée, cohérence mémoire. **Sans test UI sur l'exe release** (gate 2 humaine, amendement 14/12).
- Ne code pas. Signale les corrections mémoire nécessaires, n'écrit pas dans le coffre.
- Sortie : verdict (PASS / CHANGES avec liste précise) remis au bâtisseur, qui corrige et re-passe la revue.

### Rôle 3 — le retoucheur (modifs)

- Vit dans la session dédiée `/modif`. Lit la mémoire, code la modif sur branche feature, rejoue la CI si du code est touché, teste l'UI si un élément visible change, met la mémoire à jour, escalade si hors critères (section 4).
- **Mission étendue (amendement 14/12, gate 2)** : sur CHANGES de Marius ou de l'examinateur en fin de passe, il ne code pas seulement : il dépose le retour verbatim dans `raw/projets/<logiciel>/retours/`, produit un **cadrage v2** versionné dans `raw/projets/<logiciel>/cadrage/`, met à jour `attentes.md` et le plan (directives supplémentaires pour guider le Bâtisseur), puis relance ce dernier. Boucle jusqu'au PASS de la gate 2, sans plafond fixe (Marius arbitre).

### Rôle 4 — le finisseur (clôture, amendement 14/12)

- Spawné sur **PASS de la gate 2** par la session. **Ne touche jamais au code.**
- Vérifie que le plan est entièrement traité et nettoyé, que l'app est utilisable directement : `cargo build --release`, exe copié dans `releases/` du projet (+ setup NSIS si la config Tauri est prête).
- Crée/met à jour le README (lancement, prérequis), met le vault à jour (etat.md, log.md, index.md, mesures.md du projet).
- Rend la main à la session avec le paquet livré. **Aucun push GitHub, aucun tag** sans l'accord explicite de Marius.
- Outils : code, mémoire, bash (CI), agent-desktop / agent-browser si UI.

### Invocations (héritage technique v1)

- Agents subagents TOML Vibe avec `instructions` **inline** (le `system_prompt_id` ne se charge pas dans Desktop : leçon v1.3.14).
- Les skills mémoire (lire / écrire) sont des SKILL.md à la disposition des agents.
- Sessions : cadrage = session dédiée ; production = session NEUVE ; modifs = session dédiée.

**Noms validés par Marius (28/11) : Bâtisseur / Examinateur / Retoucheur. Finisseur ajouté le 14/12 (amendement 14/12 soir) ; reviewer-ux supprimé le 14/12.**

## 7. GitHub 3 couches et déploiement

### Les 3 couches

- **feature** : le travail (grosse passe et modifs). Une branche par chantier.
- **dev** : l'intégration. Marius y fusionne **à la main** ce qu'il a goûté.
- **main** : la version **DÉPLOYÉE** du logiciel. Ne bouge que sur décision explicite de Marius.

### Le chemin normal (grosse passe comme modifs)

`feature` → goût humain de Marius → `dev` → décision de publication → `main` + tag de version + déploiement.

### La publication : commande /merge

- Après son goût et sa décision de publier, Marius lance **/merge** : l'agent exécute le merge dev → main, pose le **tag de version** (v1.0, v1.1, ...) et **déploie** la nouvelle version à sa cible. La publication se termine par la mise à jour de la mémoire (amendement 28/11) : version, tag et chemin vérifié dans `etat.md`, entrée `publication` dans `log.md`, résumé dans `index.md` — une version déployée que la mémoire ne décrit pas est une dérive.
- `main` ne reçoit **jamais** de travail direct, hors hotfix.

### La voie hotfix

- Bug sur la version déployée : branche **hotfix** → `main` directement, pour réparer la version publiée au plus vite.
- La correction est ensuite **rapportée vers dev** pour que dev et main ne divergent pas.

### Cible de déploiement par projet

- Définie au cadrage, projet par projet : app locale (Tauri) et/ou site web hébergé.
- La cible exacte (chemin, hébergeur, mode d'emploi de lancement) figure dans la mémoire du projet.

## 8. Héritage v1 (le menu des leçons, à cocher par Marius)

**Déjà intégrées dans le corps du CDC** (repérées pour mémoire) :

- ⑮ la preuve se montre (maquette / scénario pas-à-pas), elle ne se raconte pas → section 3.
- ⑯ le pattern vit dans l'outil de son ouvrier (instructions inline des agents) → section 6.
- ⑰ chaque élément à conserver se numérote à la source (checklist de fidélité) → section 3.
- ㉔ le compteur d'abonnement lu par l'humain est l'étalon-or, pas le journal → section 9.

**Retenues par Marius (28/11, tout sauf la ㉖)** :

- [x] **② Faux PASS** : « Ran 0 tests » = échec même si exit 0. Une CI qui ne teste rien fabrique des faux PASS ; la commande CI est auto-descriptive et sa sortie exacte va dans le compte rendu.
- [x] **④ Taxe d'agent** : un run consomme jusqu'à ~13-19× plus d'input que d'output. Sessions courtes, mémoire mince, ne jamais laisser un run dériver.
- [x] **⑧ Four à tokens** : plafond d'itérations explicite pour la grosse passe, pour qu'un blocage ne boucle jamais sans rendre la main.
- [x] **⑲ Design des éléments neufs** : tout élément VISIBLE nouveau exige une décision de design écrite au cadrage, jamais improvisée par l'agent.
- [x] **⑳ Choix technique vérifié le jour de l'application** : modèle, dépendance, version. Jamais par nom marketing.
- [x] **㉑ La mesure déclare, l'exécution vérifie** : toute affirmation de mesure pointe sa preuve (appliquée aux fichiers mesures, section 9).
- [x] **㉒ Nommer un agent ne l'invoque pas** : chaque commande (/modif, /merge) appelle nommément son agent.
- [x] **㉓ Le thinking bas fabrique des registres faux** : la rigueur des agents (mesures, structure, mémoire) est non négociable.
- [x] **㉕ Cartouche complet** : au cadrage, chaque projet déclare TOUT (CI, test humain, déploiement, cible). « Aucun » est autorisé mais écrit.
- [x] **㉗ Le travail non-committé meurt à la bascule** : on committe (code, mémoire) avant chaque bascule de branche.

**Écartée par Marius (28/11)** :

- ~~㉖ Exigences UI chiffrées~~ : les exigences visuelles s'expriment librement au cadrage (maquettes + éléments numérotés), sans obligation de cibles chiffrées.

*Hors périmètre v2 (leçons propres aux Workflows ou aux FORMES : ①⑤⑥⑨⑩⑪⑫⑬⑭⑱).*

## 9. Mesure au fil de l'eau

- **L'odomètre** (amendement 1/12, évolution de la leçon ㉔) : les tokens et la durée de chaque passe sont mesurés AUTOMATIQUEMENT par `.vibe/mesures-auto.ps1` (hooks + mode passe, fiche compter-tokens-sessions-vibe) et écrits par la session dans `mesures.md` — on ne demande plus rien à Marius. Le compteur Vibe (€) reste le relevé occasionnel de Marius, à lui seul, quand il veut un bilan en euros. Pas de cible chiffrée a priori : on mesure pour comprendre et arbitrer, jamais pour se punir.
- **Où vivent les mesures** : dans la mémoire. Un fichier `mesures.md` par projet + un `mesures.md` global (`wiki\mesures.md`, structure : section 5).
- **Chaque ligne de mesure** (amendement 1/12) : date, action, tokens in, tokens out, durée min, preuve (sid + commits/merge). La mesure déclare, git vérifie (leçon ㉑).
- **Pas de journal séparé** : l'historique git + les fichiers de mesures suffisent.
- **Bilan à la demande** : quand Marius veut relire les coûts et arbitrer, sans rythme imposé.
