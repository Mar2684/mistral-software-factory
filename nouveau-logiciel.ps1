# nouveau-logiciel.ps1 - Factory v2 : cree un nouveau logiciel depuis le pattern usine
# v0.9.0 (14/12) : la memoire vit UNIQUEMENT sur le NAS (connecteur vault-mcp). Ce script ne touche
# PLUS aucun dossier vault local : il cree le projet + le pointeur vault.json {connecteur, factoryRoot, categorie}
# + une DEMANDE d'ingest dans usine/.factory/demandes-memoire.md, que la SESSION execute via le connecteur.
# Usage : powershell -ExecutionPolicy Bypass -File .\nouveau-logiciel.ps1 -Nom "mon-logiciel" [-Categorie perso|factory]
#   categorie = factory (defaut, decision Marius 14/12) ou perso (memoire de tous les jours)
param(
    [Parameter(Mandatory = $true)][string]$Nom,
    [ValidateSet("perso", "factory")][string]$Categorie = "factory",
    [string]$Chemin = "$env:USERPROFILE\Documents\Projets"
)
$ErrorActionPreference = "Stop"

$racine = $PSScriptRoot                             # dossier du depot factory (le script vit a sa racine)
$usine  = Join-Path $racine "usine"                 # le pattern a copier

$projet = Join-Path $Chemin $Nom

if (-not (Test-Path $usine)) { throw "Pattern usine introuvable : $usine" }
if (Test-Path $projet) { throw "Le dossier projet existe deja : $projet" }

# 1. Le repo du logiciel : main (deploye) + dev (integration)
New-Item -ItemType Directory -Path $projet | Out-Null
Set-Content -Path (Join-Path $projet ".gitignore") -Value "# $Nom`r`nusine/.factory/`r`n.vibe/mesures-auto.log" -Encoding UTF8
git -C $projet init | Out-Null
git -C $projet add .gitignore
git -C $projet commit -m "init $Nom" | Out-Null
git -C $projet branch -M main
git -C $projet checkout -b dev | Out-Null

# 2. L'usine : commandes + agents + consigne permanente de session
Copy-Item -Recurse -Path (Join-Path $usine ".vibe") -Destination (Join-Path $projet ".vibe")
Copy-Item -Path (Join-Path $usine "AGENTS.md") -Destination (Join-Path $projet "AGENTS.md")
New-Item -ItemType Directory -Path (Join-Path $projet "usine") -Force | Out-Null
Copy-Item -Path (Join-Path $usine "factory.ps1") -Destination (Join-Path $projet "usine\factory.ps1")

# 2c. Pointeur memoire (JAMAIS versionne : usine/.factory est gitignore) : v0.9.0 = connecteur NAS, plus de chemin de vault local
#     factoryRoot sert au check de synchro projet vs pattern (merge) ; la memoire elle-meme est distante.
New-Item -ItemType Directory -Path (Join-Path $projet "usine/.factory") -Force | Out-Null
[pscustomobject]@{ connecteur = "vault-mcp"; factoryRoot = $racine; categorie = $Categorie } | ConvertTo-Json | Set-Content -Path (Join-Path $projet "usine/.factory/vault.json") -Encoding UTF8

# 3. Demande d'ingest memoire pour la SESSION (a executer via le connecteur vault-mcp, coffre NAS) :
#    sections du projet + hub + etat + attentes + mesures + ligne index + entree log (regle : aucune note orpheline)
$date = Get-Date -Format "yyyy-MM-dd"
$demande = @"
# Demandes memoire en attente (a executer par la SESSION via le connecteur vault-mcp)

## [$date] demande | installation de $Nom (categorie $Categorie)
- Creer la section wiki : `wiki/projets/$Categorie/$Nom/` avec hub `$Nom.md`, `attentes.md`, `etat.md` (install, rien n'existe encore), `mesures.md` (en-tete `| date | action | tokens in | tokens out | duree min | preuve |`) — gabarits dans `wiki/_gabarits/` et dans ecrire-memoire.
- Creer la section raw : `raw/projets/$Categorie/$Nom/` avec sous-dossiers `cadrage/`, `retours/`, `preuves/`.
- Ligne dans `wiki/index.md` (section Projets, deux categories) : `- [[wiki/projets/$Categorie/$Nom/$Nom|$Nom]] : (a completer au cadrage) - hub du projet`.
- Entree dans `wiki/log.md` : `## [$date] installation | nouveau logiciel $Nom (categorie $Categorie)` + puces de faits.
- Verifier `wiki/SCHEMA.md` present (sinon le signaler a Marius).
"@
Set-Content -Path (Join-Path $projet "usine/.factory/demandes-memoire.md") -Value $demande -Encoding UTF8

Write-Host ""
Write-Host "Logiciel '$Nom' cree (categorie $Categorie) :"
Write-Host "  projet  : $projet"
Write-Host "  memoire : NAS via connecteur vault-mcp (AUCUNE copie locale, v0.9.0)"
Write-Host "  demande d'ingest en attente : $projet\usine\.factory\demandes-memoire.md"
Write-Host ""
Write-Host "Prochaines etapes :"
Write-Host "  0. Ouvrir une session Vibe (avec connecteur vault-mcp) et executer la demande d'ingest (vault_create_note / vault_append / ligne index / entree log)"
Write-Host "  1. Ouvrir une session dediee Vibe Desktop sur le dossier du projet"
Write-Host "  2. Lancer /cadrage et discuter jusqu au mot cadre"
Write-Host "  3. Ouvrir une session NEUVE et lancer /construire"
