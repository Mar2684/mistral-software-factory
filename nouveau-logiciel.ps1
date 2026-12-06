# nouveau-logiciel.ps1 - Factory v2 : cree un nouveau logiciel depuis le pattern usine
# Usage : powershell -ExecutionPolicy Bypass -File .\nouveau-logiciel.ps1 -Nom "mon-logiciel"
param(
    [Parameter(Mandatory = $true)][string]$Nom,
    [string]$Chemin = "$env:USERPROFILE\Documents\Projets",
    [string]$Vault = "$env:USERPROFILE\Documents\vault"
)
$ErrorActionPreference = "Stop"

$racine = $PSScriptRoot                             # dossier v2 (le script vit a sa racine)
$usine  = Join-Path $racine "usine"                 # le pattern a copier
$projet = Join-Path $Chemin $Nom
$section = Join-Path $Vault "projets\$Nom"

if (-not (Test-Path $usine)) { throw "Pattern usine introuvable : $usine" }
if (Test-Path $projet) { throw "Le dossier projet existe deja : $projet" }
if (Test-Path $section) { throw "La section memoire existe deja : $section" }
if (-not (Test-Path $Vault)) { throw "Vault introuvable : $Vault (ouvrez Obsidian ou creez le dossier)" }

# 1. Le repo du logiciel : main (deploye) + dev (integration)
New-Item -ItemType Directory -Path $projet | Out-Null
Set-Content -Path (Join-Path $projet ".gitignore") -Value "# $Nom`r`n.vibe/mesures-auto.log" -Encoding UTF8
git -C $projet init | Out-Null
git -C $projet add .gitignore
git -C $projet commit -m "init $Nom" | Out-Null
git -C $projet branch -M main
git -C $projet checkout -b dev | Out-Null

# 2. L'usine : commandes + agents + consigne permanente de session
Copy-Item -Recurse -Path (Join-Path $usine ".vibe") -Destination (Join-Path $projet ".vibe")
Copy-Item -Path (Join-Path $usine "AGENTS.md") -Destination (Join-Path $projet "AGENTS.md")

# 3. La section memoire du projet dans le vault
$date = Get-Date -Format "yyyy-MM-dd"
New-Item -ItemType Directory -Path $section, (Join-Path $section "cadrage") | Out-Null
"# $Nom - etat reel`r`nProvenance : install, $date.`r`n`r`n## Structure`r`n- (rien n existe encore)`r`n`r`n## Commandes`r`n- (aucune)`r`n" | Set-Content -Encoding UTF8 -Path (Join-Path $section "etat.md")
"# $Nom - attentes`r`nProvenance : install, $date. (a completer par /cadrage)`r`n" | Set-Content -Encoding UTF8 -Path (Join-Path $section "attentes.md")
"# $Nom - mesures`r`n`r`n| date | action | tokens in | tokens out | duree min | preuve |`r`n|---|---|---|---|---|---|`r`n" | Set-Content -Encoding UTF8 -Path (Join-Path $section "mesures.md")

"# $Nom`r`nProvenance : install, $date ; description a completer au cadrage.`r`n`r`n## Description`r`n- (a completer par /cadrage)`r`n`r`n## Notes du projet`r`n- [[projets/$Nom/attentes|attentes]] : (a completer au cadrage)`r`n- [[projets/$Nom/etat|etat]] : (aucune livraison encore)`r`n- [[projets/$Nom/mesures|mesures]] : tokens auto par passe (mesures-auto.ps1)`r`n- [[projets/$Nom/cadrage/cadrage|cadrage]] : (a ecrire au cadrage)`r`n`r`n## Liens transverses`r`n- (aucune)`r`n" | Set-Content -Encoding UTF8 -Path (Join-Path $section "$Nom.md")

# 3c. Ingest minimal du coffre : ligne index + entree log (regle ecrire-memoire : aucune note orpheline)
$index = Join-Path $Vault "index.md"
if (-not (Test-Path $index)) { throw "Index introuvable : $index" }
$contenu = @(Get-Content -Encoding UTF8 -Path $index)
$pos = [array]::IndexOf($contenu, "## Projets (un dossier par logiciel)")
if ($pos -lt 0) { throw "Section Projets introuvable dans index.md" }
$insert = $pos + 2
$ligne = "- [[projets/$Nom/$Nom|$Nom]] : (a completer au cadrage) - hub du projet (description + toutes ses notes)"
if ($insert -lt $contenu.Length) {
    $nouveau = $contenu[0..($insert-1)] + @($ligne) + $contenu[$insert..($contenu.Length-1)]
} else {
    $nouveau = $contenu + @($ligne)
}
Set-Content -Encoding UTF8 -Path $index -Value $nouveau
$log = Join-Path $Vault "log.md"
"## [$date] installation | nouveau logiciel $Nom`r`n- Section projets\$Nom creee (attentes, etat, mesures) + ligne index. Prochaine etape : /cadrage.`r`n" | Add-Content -Encoding UTF8 -Path $log

Write-Host ""
Write-Host "Logiciel '$Nom' cree :"
Write-Host "  projet  : $projet"
Write-Host "  memoire : $section"
Write-Host ""
Write-Host "Prochaines etapes :"
Write-Host "  1. Ouvrir une session dediee Vibe Desktop sur le dossier du projet"
Write-Host "  2. Lancer /cadrage et discuter jusqu au mot cadre"
Write-Host "  3. Ouvrir une session NEUVE et lancer /construire"
