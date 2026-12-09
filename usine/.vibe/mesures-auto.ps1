# mesures-auto.ps1 — télémétrie des sessions factory v2 (pattern usine)
# v4 : mode "passe" à deux temps — SANS -Sid (départ de passe) : identifie la session
#      la plus récente du projet = la session orchestrateur, rend son sid ;
#      AVEC -Sid (fin de passe) : total de LA passe = somme des usages des sessions du
#      projet créées pendant la passe (orchestrateur + sous-agents, usages indépendants,
#      pas de double comptage). Sessions du projet identifiées par cwd dans meta.json
#      UNIQUEMENT (jamais dans le contenu des conversations).
#      Modes hooks : start (horodatage = t0 des durées), turn (usage vivant à chaque
#      tour, ne dépend PAS de session_end), end (trace à la fermeture manuelle).
# Log : .vibe/mesures-auto.log (gitignoré). Aucun secret n'y entre jamais.

param([string]$Event = 'end', [string]$Sid = '')
$ErrorActionPreference = 'SilentlyContinue'

$payload = $null
try {
    # stdin uniquement si redirigé (hook) ; en run manuel console, on ne bloque pas.
    if ([Console]::IsInputRedirected) { $payload = [Console]::In.ReadToEnd() | ConvertFrom-Json }
} catch { }

$sid = $null
if ($payload) { $sid = $payload.session_id }
$stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
$log = Join-Path $PSScriptRoot 'mesures-auto.log'
# Repli : le payload d'un hook peut omettre transcript_path ; on le derive du sid (stockage unified).
$tpx = $null
if ($payload) { $tpx = $payload.transcript_path }
if (-not $tpx -and $sid) { $tpx = Join-Path $env:USERPROFILE ".vibe\logs\session\unified\$sid" }

$script:usageNames = @('tokenUsage', 'usage', 'token_usage')
$script:inNames    = @('inputTokens', 'input_tokens', 'promptTokens', 'prompt_tokens', 'cachedInputTokens', 'cache_read_input_tokens')
$script:outNames   = @('outputTokens', 'output_tokens', 'completionTokens', 'completion_tokens')
$script:diagNames  = @('inputTokens', 'input_tokens', 'promptTokens', 'prompt_tokens', 'cachedInputTokens', 'cache_read_input_tokens',
                       'outputTokens', 'output_tokens', 'completionTokens', 'completion_tokens',
                       'totalTokens', 'total_tokens', 'tokenUsage', 'usage', 'token_usage',
                       'session_cost', 'cost', 'totalCost', 'cache_creation_input_tokens')

function Test-Num($v) {
    return ($v -is [int] -or $v -is [long] -or $v -is [double])
}

function Walk-Node($node, [string]$name, [string]$path, [int]$depth, $acc, $hits) {
    if ($null -eq $node -or $depth -gt 16) { return }
    if ($node -is [System.Management.Automation.PSCustomObject]) {
        # Diagnostic : chemin + valeur de chaque compteur (dedup par gabarit, max garde).
        if ($hits) {
            foreach ($p in $node.PSObject.Properties) {
                if ((Test-Num $p.Value) -and ($script:diagNames -contains $p.Name)) {
                    $tpl = "$path.$($p.Name)" -replace '\[\d+\]', '[*]'
                    $v = [long]$p.Value
                    if (-not $hits.ContainsKey($tpl) -or $v -gt $hits[$tpl]) { $hits[$tpl] = $v }
                }
            }
        }
        # Jamais compter l'usage nested dans action_result : usage par appel, double comptage documente.
        if ($path -match 'action_result') { return }
        # Noeud d'usage : max des noms d'entree d'un cote, de sortie de l'autre (pas de somme entre synonymes).
        if ($script:usageNames -contains $name) {
            $i = 0; $o = 0
            foreach ($p in $node.PSObject.Properties) {
                if (Test-Num $p.Value) {
                    if (($script:inNames -contains $p.Name) -and ([long]$p.Value -gt $i)) { $i = [long]$p.Value }
                    if (($script:outNames -contains $p.Name) -and ([long]$p.Value -gt $o)) { $o = [long]$p.Value }
                }
            }
            if (($i -gt 0) -or ($o -gt 0)) { [void]$acc.Add(@{in = $i; out = $o; path = $path; obj = $node}) }
        }
        foreach ($p in $node.PSObject.Properties) {
            Walk-Node $p.Value $p.Name "$path.$($p.Name)" ($depth + 1) $acc $hits
        }
    } elseif ($node -is [System.Collections.IEnumerable] -and $node -isnot [string]) {
        $idx = 0
        foreach ($item in $node) {
            Walk-Node $item $name "$path[$idx]" ($depth + 1) $acc $hits
            $idx++
        }
    }
}

function Get-UsageMax([string]$tp) {
    # Total cumule de la session : MAX des compteurs cumules trouves (snapshot + envelopes de journal).
    # On ne somme JAMAIS les usages par appel (double comptage documente du format unified).
    $bestIn = 0; $bestOut = 0; $bestRaw = ''
    if ($tp -and (Test-Path -LiteralPath $tp)) {
        $acc = New-Object System.Collections.ArrayList
        Get-ChildItem -LiteralPath $tp -Recurse -File | ForEach-Object {
            $f = $_.FullName
            if ($f -like '*.json') {
                try {
                    $j = Get-Content -LiteralPath $f -Raw | ConvertFrom-Json
                    Walk-Node $j '' (Split-Path $f -Leaf) 0 $acc $null
                } catch { }
            } elseif ($f -like '*.jsonl') {
                Get-Content -LiteralPath $f | ForEach-Object {
                    if ($_.Length -gt 0) {
                        try {
                            $e = $_ | ConvertFrom-Json
                            Walk-Node $e '' (Split-Path $f -Leaf) 0 $acc $null
                        } catch { }
                    }
                }
            }
        }
        foreach ($n in $acc) {
            if ($n.in -ge $bestIn) {
                $bestIn = $n.in; $bestOut = $n.out
                try { $bestRaw = ($n.obj | ConvertTo-Json -Compress -Depth 6) } catch { $bestRaw = $n.path }
            }
        }
    }
    @{in = $bestIn; out = $bestOut; raw = $bestRaw}
}

function Get-Diag([string]$tp) {
    # Diagnostic structurel : par fichier, cles racines + lignes ; puis gabarits chemin=max valeur.
    if (-not $tp -or -not (Test-Path -LiteralPath $tp)) { return 'DIAG2: transcript introuvable' }
    $hits = @{}
    $acc = New-Object System.Collections.ArrayList
    Get-ChildItem -LiteralPath $tp -Recurse -File | ForEach-Object {
        $f = $_.FullName; $fn = $_.Name
        if ($f -like '*.json') {
            try {
                $j = Get-Content -LiteralPath $f -Raw | ConvertFrom-Json
                $rk = ($j.PSObject.Properties | ForEach-Object { $_.Name }) -join '/'
                Walk-Node $j '' $fn 0 $acc $hits
                Add-Content -Path $log -Value "$stamp   D2 $fn root=[$rk]"
            } catch { Add-Content -Path $log -Value "$stamp   D2 $fn parse-err" }
        } elseif ($f -like '*.jsonl') {
            $n = 0
            Get-Content -LiteralPath $f | ForEach-Object {
                if ($_.Length -gt 0) {
                    try { $e = $_ | ConvertFrom-Json; Walk-Node $e '' $fn 0 $acc $hits; $n++ } catch { }
                }
            }
            Add-Content -Path $log -Value "$stamp   D2 $fn lines=$n"
        }
    }
    $hx = $hits.GetEnumerator() | Sort-Object Name | ForEach-Object { "$($_.Name)=$($_.Value)" }
    return "DIAG2 hits=[$($hx -join ', ')]"
}

function Get-Debut([string]$sidX, [string]$tpX) {
    # Debut de session : ligne START du log (hooks) sinon date de creation du dossier.
    $startLine = Select-String -Path $log -Pattern "START sid=$sidX" | Select-Object -First 1
    if ($startLine) {
        $p = $startLine.Line -split ' '
        try { return [datetime]::ParseExact(($p[0] + ' ' + $p[1]), 'yyyy-MM-dd HH:mm:ss', $null) } catch { }
    }
    if ($tpX -and (Test-Path -LiteralPath $tpX)) {
        try { return (Get-Item -LiteralPath $tpX).CreationTime } catch { }
    }
    return $null
}

function Get-DureeMin([string]$sidX, [string]$tpX) {
    $t0 = Get-Debut $sidX $tpX
    if ($t0) { return [math]::Round(((Get-Date) - $t0).TotalMinutes, 1) }
    return '?'
}

function Get-ProjectSessions([string]$root, [string]$cwd) {
    # Sessions du projet = dossiers dont meta.json mentionne le cwd (jamais le contenu des conversations).
    $out = @()
    if (-not (Test-Path -LiteralPath $root)) { return $out }
    $dirs = Get-ChildItem -LiteralPath $root -Directory | Sort-Object LastWriteTime -Descending
    foreach ($d in $dirs) {
        $meta = Join-Path $d.FullName 'meta.json'
        if (Test-Path -LiteralPath $meta) {
            $hit = Select-String -Path $meta -SimpleMatch $cwd -List | Select-Object -First 1
            if ($hit) { $out += $d }
        }
    }
    return $out
}

function Cut([string]$s, [int]$n) {
    if ($s -and $s.Length -gt $n) { return $s.Substring(0, $n) }
    return $s
}

if ($Event -eq 'start') {
    Add-Content -Path $log -Value "$stamp START sid=$sid model=$($payload.model) tp=$($payload.transcript_path)"
    exit 0
}

if ($Event -eq 'turn') {
    # post_agent : usage cumule vivant, a chaque tour. Pas besoin de fermer la session.
    $u = Get-UsageMax $tpx
    Add-Content -Path $log -Value "$stamp TURN sid=$sid in=$($u.in) out=$($u.out)"
    if ($u.in -eq 0) { Add-Content -Path $log -Value "$stamp $(Get-Diag $tpx)" }
    exit 0
}

if ($Event -eq 'end') {
    # session_end : ne survient qu'a la fermeture manuelle. Garde pour la trace.
    $u = Get-UsageMax $tpx
    Add-Content -Path $log -Value "$stamp END sid=$sid duree_min=$(Get-DureeMin $sid $tpx) in=$($u.in) out=$($u.out) raw=$(Cut $u.raw 300)"
    exit 0
}

if ($Event -eq 'passe') {
    # Appele par la SESSION : au DEPART de passe (sans -Sid) puis en FIN de passe (avec le sid rendu au depart).
    $root = Join-Path $env:USERPROFILE '.vibe\logs\session\unified'
    $cwd = $null
    if ($payload) { $cwd = $payload.cwd }
    if (-not $cwd) { $cwd = (Get-Location).Path }
    $sessions = @(Get-ProjectSessions $root $cwd)
    if ($Sid) {
        # FIN de passe : somme des usages des sessions du projet creees pendant la passe
        # (l orchestrateur + ses sous-agents : usages independants, la somme est legitime).
        $tpS = Join-Path $root $Sid
        $t0 = Get-Debut $Sid $tpS
        $totIn = [long]0; $totOut = [long]0; $n = 0
        if ($t0) {
            $seuil = $t0.AddSeconds(-5)
            foreach ($d in $sessions) {
                if ($d.CreationTime -lt $seuil) { continue }
                $u = Get-UsageMax $d.FullName
                $totIn += [long]$u.in
                $totOut += [long]$u.out
                $n++
            }
        } else {
            $u = Get-UsageMax $tpS
            $totIn = [long]$u.in; $totOut = [long]$u.out; $n = 1
        }
        $duree = Get-DureeMin $Sid $tpS
        Add-Content -Path $log -Value "$stamp PASSE sid=$Sid sessions=$n duree_min=$duree in=$totIn out=$totOut"
        @{sid = $Sid; sessions = $n; duree_min = $duree; inputTokens = $totIn; outputTokens = $totOut} | ConvertTo-Json -Compress
        exit 0
    }
    # DEPART de passe : la session la plus recente du projet = la session orchestrateur.
    $tp0 = $null; $sid0 = $null
    if ($sessions.Count -gt 0) { $tp0 = $sessions[0].FullName; $sid0 = $sessions[0].Name }
    $u = Get-UsageMax $tp0
    $duree = Get-DureeMin $sid0 $tp0
    Add-Content -Path $log -Value "$stamp DEPART sid=$sid0 duree_min=$duree in=$($u.in) out=$($u.out)"
    @{sid = $sid0; duree_min = $duree; inputTokens = $u.in; outputTokens = $u.out} | ConvertTo-Json -Compress
    exit 0
}

exit 0
