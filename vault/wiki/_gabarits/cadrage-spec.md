# Gabarit — dossier de cadrage (style spec, inspiré de github/spec-kit)

Provenance : `templates/spec-template.md` de github/spec-kit (lu le 2026-12-06, branche main be0c8d65), adapté à la factory v2. La numérotation F<N> reste la référence du Bâtisseur et de l'Examinateur ; ce gabarit ajoute la testabilité (US/FR/SC, scénarios Given/When/Then).
Sources : `templates/spec-template.md` de github/spec-kit (branche main `be0c8d65`), lu 2026-12-06.

À archiver dans `raw\projets\<logiciel>\cadrage\<AAAA-MM-JJ>-cadrage-v<N>.md` (source immuable, jamais écrasé ; v1 à la première passe, N incrémenté ensuite).

---

# Cadrage v<N> — <logiciel>

**Branche** : `<NNN-slug>` (créée par `usine\factory.ps1 new`) | **Date** : AAAA-MM-JJ | **Statut** : brouillon → validé par Marius (« cadré »)

## Objectif (quoi et pourquoi)

- ...

## Non-goals (hors périmètre)

- ...

## User stories (priorisées, chacune testable INDÉPENDAMMENT)

### US1 — <titre> (P1)

- Pourquoi cette priorité : ...
- Test indépendant : ...
- Scénarios d'acceptation :
  1. **Given** <état initial>, **When** <action>, **Then** <résultat attendu>
  2. ...

### US2 — <titre> (P2)

- ...

## Exigences fonctionnelles

- **FR-001** : le système DOIT ... (correspond à l'élément F<N>)
- **FR-002** : [NEEDS CLARIFICATION: ...]

## Entités clés

- <entité> : ce que c'est, attributs clés (sans implémentation)

## Critères de succès (mesurables, indépendants de la techno)

- **SC-001** : ...

## Edge cases

- <condition limite> → <comportement attendu>

## Hypothèses

- ...

## Cartouche (décidé avec Marius AVANT le « cadré »)

- CI : commande exacte (« Ran 0 tests » = échec)
- Test humain : comment Marius lance et goûte
- Cible de déploiement : app locale (Tauri) / site web, et comment
- Test UI outillé : agent-desktop (natif) / agent-browser (web)

## Maquettes validées

- `raw\projets\<logiciel>\cadrage\<fichier>.html` (à côté de ce fichier)
