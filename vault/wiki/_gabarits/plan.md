# Gabarit — plan de passe (plan-v<N>)

Produit par `usine\factory.ps1 new <slug-de-la-passe>` : la commande copie ce gabarit vers `wiki\projets\<logiciel>\plan-v<N>.md` (N = numéro de passe suivant, branche `NNN-<slug>` créée en même temps), puis la session `/construire` le remplit à l'étape 4 (découpage du cadrage en lots). Fallback si ce gabarit est absent : stub minimal (titre + branche + statut + `## Lots` vide).

Structure attendue par le Bâtisseur et l'Examinateur : une section par lot, avec SES éléments F du cadrage, les fichiers/zones visés, la question à trancher s'il y en a une, et la ligne `Techno :` (fiche `wiki\technos\` produite par l'Éclaireur, ou techno « connue » + éventuellement une fiche Q&R de `wiki\connaissances\`).

---

# plan-v<N> — <logiciel>

Branche : <NNN-slug> (créée par `usine\factory.ps1 new`)
Statut : brouillon → découpé par la session (architecte) → exécuté
Provenance : session /construire, AAAA-MM-JJ, depuis le cadrage validé.
Sources : [[raw/projets/<logiciel>/cadrage/<AAAA-MM-JJ>-cadrage-v<N>|cadrage v<N>]] + [[wiki/projets/<logiciel>/attentes|attentes]] (éléments F1..Fn, maquettes = référence visuelle).

Passe v<N> = <ce que cette passe construit ou change>. <M> lots, ordre de construction = ordre des lots (chaque lot branche sur le précédent).

## Lots

### Lot 1 — <titre du lot>
- Éléments F : F<x>, F<y> (du cadrage).
- Fichiers/zones : `...` (où ça vit dans le projet).
- Contenu : ...
- Question à trancher (si ouverte) : ...
- Techno : [[wiki/technos/<sujet>]] (fiche produite par l'Éclaireur avant codage) ou « connue » + [[wiki/connaissances/<fiche-qr>]] si Q&R connue.

### Lot 2 — <titre du lot>
- ...

## Questions ouvertes
- ... (résolues en cours de passe, ou confiées à l'Éclaireur lot par lot).
