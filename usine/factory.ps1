# factory.ps1 - CLI de la factory v2 (inspire de specify-cli / github/spec-kit)
# Un seul script, aucune dependance. L'etat de la feature active vit dans usine\.factory\active.json
# Le vault vit dans le dépôt factory : vault/ à la racine (dans un projet, chemin absolu lu dans usine/.factory/vault.json ; surcharge facultative : -Vault <chemin>).
# (override : $env:FACTORY_FEATURE), jamais deduit de la branche git courante.
# Usage : "init" depuis la racine du DEPOT factory (la ou vit nouveau-logiciel.ps1) ; "new"/"check"/"status"/"template" depuis la racine du projet :
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\usine\factory.ps1 init -Nom "mon-logiciel"
#   .\usine\factory.ps1 new <slug> [-Logiciel <nom>] [-Description "..."] [-Json] [-DryRun]
#   .\usine\factory.ps1 check [-RequireCadrage] [-RequirePlan] [-Json] [-PathsOnly]
#   .\usine\factory.ps1 status [-Json]
#   .\usine\factory.ps1 template <nom-gabarit> [-Json]
param(
    [Parameter(Position = 0)][string]$Commande,
    [Parameter(Position = 1)][string]$Argument,
    [string]$Nom,
    [string]$Chemin,
    [string]$Vault,
    [string]$Logiciel,
    [string]$Description,
    [switch]$Json,
    [switch]$DryRun,
    [switch]$RequireCadrage,
    [switch]$RequirePlan,
    [switch]$PathsOnly
)
$ErrorActionPreference = "Stop"

$racine   = Split-Path -Parent $PSScriptRoot   # racine du projet (le script vit dans usine\)
$usine    = $PSScriptRoot
# .vibe vit a la racine du projet (layout copie par nouveau-logiciel.ps1) ; repli : usine\.vibe dans ce depot
$vibeDir  = Join-Path $racine ".vibe"
if (-not (Test-Path $vibeDir)) { $vibeDir = Join-Path $usine ".vibe" }
if (-not $Vault) {
    $ptrFile = Join-Path $PSScriptRoot ".factory/vault.json"   # pointeur posé par nouveau-logiciel.ps1, non versionné
    if (Test-Path $ptrFile) { $Vault = (Get-Content $ptrFile -Raw | ConvertFrom-Json).vault }
    else { $Vault = Join-Path $racine "vault" }   # repli : vault/ à la racine du dépôt courant
}
# Bootstrap du squelette : apres un clone frais, seuls les gabarits et .gitkeep sont publies
if (Test-Path (Join-Path $Vault "wiki\_gabarits")) {
    foreach ($d in "wiki", "wiki\projets", "wiki\technos", "wiki\connaissances", "raw", "raw\projets") {
        New-Item -ItemType Directory -Path (Join-Path $Vault $d) -Force | Out-Null
    }
    if (-not (Test-Path (Join-Path $Vault "wiki\index.md"))) { Copy-Item (Join-Path $Vault "wiki\_gabarits\index.md") (Join-Path $Vault "wiki\index.md") -ErrorAction SilentlyContinue }
    if (-not (Test-Path (Join-Path $Vault "wiki\log.md")))   { Copy-Item (Join-Path $Vault "wiki\_gabarits\log.md")   (Join-Path $Vault "wiki\log.md")   -ErrorAction SilentlyContinue }
}
$etatDir  = Join-Path $usine ".factory"
$etatFile = Join-Path $etatDir "active.json"

function Read-Active {
    if (Test-Path $etatFile) { return (Get-Content $etatFile -Raw | ConvertFrom-Json) }
    return $null
}
function Write-Active([string]$log, [string]$branche, [int]$plan) {
    New-Item -ItemType Directory -Path $etatDir -Force | Out-Null
    [pscustomobject]@{
        logiciel    = $log
        branche     = $branche
        planVersion = $plan
        updated     = (Get-Date -Format "yyyy-MM-dd HH:mm:ss")
    } | ConvertTo-Json | Set-Content -Path $etatFile -Encoding UTF8
}
function Out-Result($obj) {
    if ($Json) { $obj | ConvertTo-Json -Depth 6 } else { ($obj | Format-List | Out-String) }
}

switch ($Commande) {
    "init" {
        if (-not $Nom) { throw "init exige -Nom <nom-du-logiciel>" }
        $argsInit = @("-Nom", $Nom)
        if ($Chemin) { $argsInit += @("-Chemin", $Chemin) }
        & (Join-Path $racine "nouveau-logiciel.ps1") @argsInit
        $projRoot = if ($Chemin) { Join-Path $Chemin $Nom } else { Join-Path $env:USERPROFILE "Documents\Projets\$Nom" }
        $script:etatDir  = Join-Path $projRoot "usine\.factory"
        $script:etatFile = Join-Path $script:etatDir "active.json"
        Write-Active $Nom "dev" 0
        Out-Result ([pscustomobject]@{ ok = $true; commande = "init"; logiciel = $Nom; branche = "dev"; projet = $projRoot; active = $etatFile })
    }
    "new" {
        if (-not $Argument) { throw "new exige un <slug>" }
        $slug = ($Argument.ToLower() -replace "[^a-z0-9]+", "-" -replace "^-|-$", "")
        $active = Read-Active
        $log = if ($Logiciel) { $Logiciel } elseif ($active) { $active.logiciel } else { throw "new exige -Logiciel <nom> (ou un active.json existant)" }
        $projWiki = Join-Path $Vault "wiki\projets\$log"
        $n = 1
        if (Test-Path $projWiki) {
            $plans = Get-ChildItem $projWiki -Filter "plan-v*.md" -ErrorAction SilentlyContinue
            foreach ($p in $plans) {
                if ($p.BaseName -match "plan-v(\d+)") { $v = [int]$Matches[1]; if ($v -ge $n) { $n = $v + 1 } }
            }
        }
        $branche = "{0:d3}-{1}" -f $n, $slug
        $planRel = "wiki\projets\$log\plan-v$n.md"
        $planAbs = Join-Path $Vault $planRel
        if ($DryRun) {
            Out-Result ([pscustomobject]@{ ok = $true; dryRun = $true; commande = "new"; logiciel = $log; branche = $branche; plan = $planRel })
        } else {
            New-Item -ItemType Directory -Path $projWiki -Force | Out-Null
            if (-not (Test-Path $planAbs)) {
                $gabarit = Join-Path $Vault "wiki\_gabarits\plan.md"
                if (Test-Path $gabarit) { Copy-Item $gabarit $planAbs }
                else { Set-Content -Path $planAbs -Value "# plan-v$n - $log`r`n`r`nBranche : $branche`r`nStatut : brouillon`r`n`r`n## Lots`r`n" -Encoding UTF8 }
            }
            git -C $racine checkout -b $branche 2>$null
            Write-Active $log $branche $n
            Out-Result ([pscustomobject]@{ ok = $true; commande = "new"; logiciel = $log; branche = $branche; plan = $planRel; active = $etatFile })
        }
    }
    "check" {
        $errors = @()
        $active = Read-Active
        $log = if ($Logiciel) { $Logiciel } elseif ($active) { $active.logiciel } else { $null }
        if (-not (Test-Path (Join-Path $racine "AGENTS.md"))) { $errors += "AGENTS.md absent a la racine du projet" }
        $agentsDir = Join-Path $vibeDir "agents"
        $agents = $null
        if (Test-Path $agentsDir) { $agents = Get-ChildItem $agentsDir -Filter "*.toml" -ErrorAction SilentlyContinue }
        if (-not $agents) { $errors += ".vibe\agents : aucun TOML d'agent" }
        elseif ($agents.Count -lt 3) { $errors += ".vibe\agents : moins de 3 TOML d'agents" }
        if ($agents) {
            foreach ($a in $agents) {
                $c = Get-Content $a.FullName -Raw
                if (([regex]::Matches($c, "'''")).Count % 2 -ne 0) { $errors += "TOML desequilibre (''' impaire) : $($a.Name)" }
                $body = [regex]::Replace($c, "'''.*?'''", "", "Singleline")
                if ($body -match '\\(?!\"[\\bfnrtu])') { $errors += "TOML: backslash non echappe dans une chaine basic (hors bloc ''') : $($a.Name)" }
            }
        }
        $skillsDir = Join-Path $vibeDir "skills"
        $skills = $null
        if (Test-Path $skillsDir) { $skills = Get-ChildItem $skillsDir -Directory -ErrorAction SilentlyContinue }
        foreach ($s in @("cadrage", "construire", "modif", "lire-memoire", "ecrire-memoire")) {
            $found = $false
            if ($skills) { foreach ($d in $skills) { if ($d.Name -eq $s) { $found = $true } } }
            if (-not $found) { $errors += "skill absent : .vibe\skills\$s" }
        }
        if (-not (Test-Path (Join-Path $Vault "wiki\index.md"))) { $errors += "vault non initialise : $Vault\wiki\index.md absent" }
        if ($log) {
            if ($RequireCadrage) {
                $cad = Join-Path $Vault "raw\projets\$log\cadrage"
                $files = $null
                if (Test-Path $cad) { $files = Get-ChildItem $cad -ErrorAction SilentlyContinue }
                if (-not $files) { $errors += "cadrage absent ou vide : raw\projets\$log\cadrage\" }
            }
            if ($RequirePlan) {
                $pw = Join-Path $Vault "wiki\projets\$log"
                $plans = $null
                if (Test-Path $pw) { $plans = Get-ChildItem $pw -Filter "plan-v*.md" -ErrorAction SilentlyContinue }
                if (-not $plans) { $errors += "plan absent : wiki\projets\$log\plan-v<N>.md" }
            }
        }
        $paths = [pscustomobject]@{
            racine = $racine; usine = $usine; vault = $Vault; active = $etatFile
            logiciel = $log
            branche = if ($active) { $active.branche } else { $null }
        }
        if ($PathsOnly) {
            Out-Result $paths
        } else {
            Out-Result ([pscustomobject]@{ ok = ($errors.Count -eq 0); errors = $errors; paths = $paths })
            if ($errors.Count -gt 0) { exit 1 }
        }
    }
    "status" {
        $active = Read-Active
        if (-not $active) { throw "Aucun active.json : lance d'abord 'factory.ps1 new <slug>' ou 'factory.ps1 init -Nom ...'" }
        $planRel = "wiki\projets\$($active.logiciel)\plan-v$($active.planVersion).md"
        $planAbs = Join-Path $Vault $planRel
        $cochees = 0; $total = 0
        if (Test-Path $planAbs) {
            $c = Get-Content $planAbs -Raw
            $total   = ([regex]::Matches($c, "\- \[ \]")).Count
            $cochees = ([regex]::Matches($c, "\- \[x\]")).Count
        }
        Out-Result ([pscustomobject]@{
            ok = $true; logiciel = $active.logiciel; branche = $active.branche
            planVersion = $active.planVersion; plan = $planRel
            tachesCochees = $cochees; tachesTotal = $total; active = $etatFile
        })
    }
    "template" {
        if (-not $Argument) { throw "template exige un <nom-de-gabarit>" }
        $g = Join-Path $Vault ("wiki\_gabarits\" + $Argument + ".md")
        if (-not (Test-Path $g)) { throw "Gabarit introuvable : $g" }
        Out-Result ([pscustomobject]@{ ok = $true; gabarit = $Argument; chemin = $g })
    }
    default {
        throw "Commande inconnue : '$Commande'. Commandes : init | new | check | status | template"
    }
}
