# factory.ps1 - CLI de la factory v2 (inspire de specify-cli / github/spec-kit)
# v0.9.0 (14/12) : la memoire vit UNIQUEMENT sur le NAS, via le connecteur vault-mcp.
# Ce script ne gere PLUS aucun dossier vault local : il gere le PROJET (branches, gate, active.json)
# et lit le pointeur usine\.factory\vault.json = { connecteur, factoryRoot, categorie }.
# Toute lecture/ecriture du coffre se fait par la SESSION via le connecteur vault-mcp
# (vault_read / search_simple / vault_create_note / vault_append / vault_replace_note / vault_import_file).
# "new" ecrit une demande dans usine\.factory\demandes-memoire.md que la session execute via le connecteur.
# Depuis la reorganisation du vault du 11/12 (v0.8.0), chaque logiciel a une CATEGORIE : factory (defaut) ou perso (memoire de tous les jours)
# ou factory (outillage de l'usine), notee dans usine\.factory\vault.json et active.json ;
# resolution : -Categorie > vault.json > active.json > factory.
# (override : $env:FACTORY_FEATURE), jamais deduit de la branche git courante.
# Usage : "init" depuis la racine du DEPOT factory (la ou vit nouveau-logiciel.ps1) ; "new"/"check"/"status"/"template" depuis la racine du projet :
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\usine\factory.ps1 init -Nom "mon-logiciel" [-Categorie perso|factory]
#   .\usine\factory.ps1 new <slug> [-Logiciel <nom>] [-Categorie <perso|factory>] [-Description "..."] [-Json] [-DryRun]
#   .\usine\factory.ps1 check [-RequireCadrage] [-RequirePlan] [-Json] [-PathsOnly]
#   .\usine\factory.ps1 status [-Json]
#   .\usine\factory.ps1 template <nom-gabarit> [-Json]
param(
    [Parameter(Position = 0)][string]$Commande,
    [Parameter(Position = 1)][string]$Argument,
    [string]$Nom,
    [string]$Chemin,
    [string]$Categorie,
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
$ptrFile  = Join-Path $PSScriptRoot ".factory/vault.json"   # pointeur pose par nouveau-logiciel.ps1, non versionne
$ptr      = $null
if (Test-Path $ptrFile) { $ptr = Get-Content $ptrFile -Raw | ConvertFrom-Json }
$etatDir  = Join-Path $usine ".factory"
$etatFile = Join-Path $etatDir "active.json"
$demandes = Join-Path $etatDir "demandes-memoire.md"

# Categorie du logiciel (v0.8.0, adapte v0.9.0) : -Categorie > vault.json > active.json > factory
function Resolve-Categorie([string]$log) {
    if ($Categorie) { return $Categorie }
    if ($ptr -and $ptr.categorie) { return $ptr.categorie }
    if (Test-Path $etatFile) {
        $a = Get-Content $etatFile -Raw | ConvertFrom-Json
        if ($a.categorie) { return $a.categorie }
    }
    return "factory"
}
function Read-Active {
    if (Test-Path $etatFile) { return (Get-Content $etatFile -Raw | ConvertFrom-Json) }
    return $null
}
function Write-Active([string]$log, [string]$branche, [int]$plan, [string]$cat) {
    New-Item -ItemType Directory -Path $etatDir -Force | Out-Null
    [pscustomobject]@{
        logiciel    = $log
        branche     = $branche
        planVersion = $plan
        categorie   = $cat
        updated     = (Get-Date -Format "yyyy-MM-dd HH:mm:ss")
    } | ConvertTo-Json | Set-Content -Path $etatFile -Encoding UTF8
}
function Out-Result($obj) {
    if ($Json) { $obj | ConvertTo-Json -Depth 6 } else { ($obj | Format-List | Out-String) }
}
# Chemins memoire RELATIFS (dans le coffre NAS) - la session les lit via le connecteur
function Mem-Paths([string]$log, [string]$cat, [int]$plan) {
    [pscustomobject]@{
        connecteur   = if ($ptr) { $ptr.connecteur } else { $null }
        categorie   = $cat
        hub         = "wiki/projets/$cat/$log/$log.md"
        sectionWiki = "wiki/projets/$cat/$log"
        sectionRaw  = "raw/projets/$cat/$log"
        plan        = if ($plan -gt 0) { "wiki/projets/$cat/$log/plan-v$plan.md" } else { $null }
        index       = "wiki/index.md"
        schema      = "wiki/SCHEMA.md"
        log         = "wiki/log.md"
    }
}

switch ($Commande) {
    "init" {
        if (-not $Nom) { throw "init exige -Nom <nom-du-logiciel>" }
        $argsInit = @("-Nom", $Nom)
        if ($Chemin) { $argsInit += @("-Chemin", $Chemin) }
        $cat = if ($Categorie) { $Categorie } else { "factory" }
        $argsInit += @("-Categorie", $cat)
        & (Join-Path $racine "nouveau-logiciel.ps1") @argsInit
        $projRoot = if ($Chemin) { Join-Path $Chemin $Nom } else { Join-Path $env:USERPROFILE "Documents\Projets\$Nom" }
        $script:etatDir  = Join-Path $projRoot "usine\.factory"
        $script:etatFile = Join-Path $script:etatDir "active.json"
        Write-Active $Nom "dev" 0 $cat
        Out-Result ([pscustomobject]@{ ok = $true; commande = "init"; logiciel = $Nom; categorie = $cat; branche = "dev"; projet = $projRoot; active = $script:etatFile; memoire = "NAS via connecteur vault-mcp (voir demandes-memoire.md dans le projet)" })
    }
    "new" {
        if (-not $Argument) { throw "new exige un <slug>" }
        $slug = ($Argument.ToLower() -replace "[^a-z0-9]+", "-" -replace "^-|-$", "")
        $active = Read-Active
        $log = if ($Logiciel) { $Logiciel } elseif ($active) { $active.logiciel } else { throw "new exige -Logiciel <nom> (ou un active.json existant)" }
        $cat = Resolve-Categorie $log
        # Le plan-v<N>.md n'est PLUS cree en local : la session le creera via le connecteur (demande ecrite ci-dessous)
        $n = 1 + [int]$active.planVersion
        if (-not $active) { $n = 1 }
        $branche = "{0:d3}-{1}" -f $n, $slug
        $planRel = "wiki/projets/$cat/$log/plan-v$n.md"
        if ($DryRun) {
            Out-Result ([pscustomobject]@{ ok = $true; dryRun = $true; commande = "new"; logiciel = $log; categorie = $cat; branche = $branche; plan = $planRel; note = "plan a creer via le connecteur vault-mcp depuis wiki/_gabarits/plan.md" })
        } else {
            git -C $racine checkout -b $branche 2>$null
            Write-Active $log $branche $n $cat
            # Demande d'ingest pour la session (executee via le connecteur vault-mcp)
            New-Item -ItemType Directory -Path $etatDir -Force | Out-Null
            $date = Get-Date -Format "yyyy-MM-dd HH:mm"
            $txt = @"
## [$date] demande | plan-v$n pour $log (categorie $cat, branche $branche)
- A executer par la SESSION via le connecteur vault-mcp : creer `$planRel` depuis le gabarit `wiki/_gabarits/plan.md` (vault_create_note), puis entrée dans `wiki/log.md` (format `## [AAAA-MM-JJ] opération | ...`, faits uniquement).
- Verifier aussi que la section du projet existe : `wiki/projets/$cat/$log/` (hub, attentes.md, etat.md, mesures.md) et `raw/projets/$cat/$log/` (cadrage, retours, preuves).
"@
            Add-Content -Path $demandes -Value $txt -Encoding UTF8
            Out-Result ([pscustomobject]@{ ok = $true; commande = "new"; logiciel = $log; categorie = $cat; branche = $branche; plan = $planRel; demande = $demandes; active = $etatFile })
        }
    }
    "check" {
        $errors = @()
        $warnings = @()
        $active = Read-Active
        $log = if ($Logiciel) { $Logiciel } elseif ($active) { $active.logiciel } else { $null }
        $cat = if ($log) { Resolve-Categorie $log } else { $null }
        if (-not (Test-Path (Join-Path $racine "AGENTS.md"))) { $errors += "AGENTS.md absent a la racine du projet" }
        $agentsDir = Join-Path $vibeDir "agents"
        $agents = $null
        if (Test-Path $agentsDir) { $agents = Get-ChildItem $agentsDir -Filter "*.toml" -ErrorAction SilentlyContinue }
        if (-not $agents) { $errors += ".vibe\agents : aucun TOML d'agent" }
        elseif ($agents.Count -lt 5) { $errors += ".vibe\agents : moins de 5 TOML d'agents (batisseur, eclaireur, examinateur, retoucheur, finisseur)" }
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
        # v0.9.0 : la memoire est distante (NAS). On verifie la declaration du connecteur, pas le contenu du coffre.
        if (-not (Test-Path $ptrFile)) { $errors += "usine/.factory/vault.json absent : lance d'abord 'factory.ps1 init' (nouveau-logiciel.ps1)" }
        elseif (-not $ptr.connecteur -or $ptr.connecteur -ne "vault-mcp") { $errors += "vault.json doit declarer connecteur = \"vault-mcp\" (v0.9.0 : memoire 100% NAS, plus de copie locale)" }
        elseif ($ptr.categorie -and $ptr.categorie -notin @("perso", "factory")) { $errors += "vault.json : categorie invalide ($($ptr.categorie))" }
        if ($log) {
            if ($RequireCadrage) { $warnings += "-RequireCadrage non verifiable en local (memoire distante) : la SESSION doit verifier via vault-mcp que raw/projets/$cat/$log/cadrage/ est non vide" }
            if ($RequirePlan) { $warnings += "-RequirePlan non verifiable en local (memoire distante) : la SESSION doit verifier via vault-mcp que wiki/projets/$cat/$log/plan-v*.md existe" }
        }
        $paths = [pscustomobject]@{
            racine = $racine; usine = $usine; active = $etatFile
            logiciel = $log
            categorie = $cat
            branche = if ($active) { $active.branche } else { $null }
            memoire = Mem-Paths $log $cat $(if ($active) { [int]$active.planVersion } else { 0 })
        }
        if ($PathsOnly) {
            Out-Result $paths
        } else {
            Out-Result ([pscustomobject]@{ ok = ($errors.Count -eq 0); errors = $errors; warnings = $warnings; paths = $paths; note = "v0.9.0 : la memoire (NAS, connecteur vault-mcp) est verifiee par la SESSION avant toute mission, pas par ce script" })
            if ($errors.Count -gt 0) { exit 1 }
        }
    }
    "status" {
        $active = Read-Active
        if (-not $active) { throw "Aucun active.json : lance d'abord 'factory.ps1 new <slug>' ou 'factory.ps1 init -Nom ...'" }
        $cat = Resolve-Categorie $active.logiciel
        $planRel = "wiki/projets/$cat/$($active.logiciel)/plan-v$($active.planVersion).md"
        # v0.9.0 : le plan vit sur le NAS ; on ne peut pas compter ses cases ici, la session le lit via le connecteur
        Out-Result ([pscustomobject]@{
            ok = $true; logiciel = $active.logiciel; categorie = $cat; branche = $active.branche
            planVersion = $active.planVersion; plan = $planRel
            memoire = "NAS via connecteur vault-mcp (lecture du plan par la session : vault_read $planRel)"
            gates = if ($active.gates) { $active.gates } else { "non renseigne (gate1/gate2 : pending|passed|changes, amendement 14/12)" }
            active = $etatFile
        })
    }
    "template" {
        if (-not $Argument) { throw "template exige un <nom-de-gabarit>" }
        # v0.9.0 : les gabarits vivent sur le NAS (wiki/_gabarits/) ; a lire via le connecteur par la session
        $rel = "wiki/_gabarits/$Argument.md"
        Out-Result ([pscustomobject]@{ ok = $true; gabarit = $Argument; chemin = $rel; note = "chemin dans le coffre NAS : a lire via le connecteur vault-mcp (vault_read) par la session" })
    }
    default {
        throw "Commande inconnue : '$Commande'. Commandes : init | new | check | status | template"
    }
}
