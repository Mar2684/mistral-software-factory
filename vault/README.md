# Le vault (mémoire de la factory)

Le vault vit dans ce dépôt : `vault/`, à la racine. Il est référencé en relatif partout (le dépôt est clonable n'importe où, aucun chemin absolu en dur ; dans un projet, le chemin absolu est noté dans `usine/.factory/vault.json`, non versionné).

## Publié sur GitHub : l'architecture de base uniquement

- `wiki/_gabarits/` : gabarits `index.md`, `log.md`, `cadrage-spec.md`, `fiche-techno.md`, `plan.md`
- `wiki/projets/`, `wiki/technos/`, `wiki/connaissances/` et `raw/projets/` : dossiers vides (`.gitkeep`)
- `wiki/index.md` et `wiki/log.md` sont créés automatiquement au premier `nouveau-logiciel.ps1` (ou au premier `factory.ps1 check`) depuis les gabarits.

## Ce qui reste local

Tout le contenu réel du vault (notes de projets, technos, connaissances, logs, raw, `.obsidian/`) est ignoré par git (voir le `.gitignore` de ce dossier) : il reste sur la machine et n'est jamais poussé.
