//! Lot 5 — GitHub API publique SANS clé depuis le crate 100 % std (F20).
//!
//! Contrat (fiche [[wiki/technos/http-std-windows-curl]], GO) :
//! - TLS impossible en Rust std → `C:\Windows\System32\curl.exe` (inbox Windows 10 1803+,
//!   Schannel) spawné en CREATE_NO_WINDOW (0x0800_0000), `.output()` (pipes)
//! - parsing des réponses par le mini-JSON std (lot 2)
//! - cache 60 s par URL en mémoire + plafond global 50 req/h (les 60 req/h/IP sans clé
//!   sont partagés entre tous les repos)
//! - UNIQUEMENT pour les repos avec remote GitHub (sinon aucune requête réseau)
//! - toute erreur (exit != 0, HTTP != 200, 404, 403 rate-limit) → `None` = fallback
//!   « état local seul », jamais de crash

use crate::mini_json::{parse, Value};
use std::collections::HashMap;
use std::path::Path;
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};

pub const CURL: &str = "C:\\Windows\\System32\\curl.exe";
const UA: &str = "factory-dashboard/1.0";
const CACHE_S: u64 = 60;
const PLAFOND_REQ_H: u64 = 50;

#[cfg(windows)]
fn hide_window(cmd: &mut Command) -> &mut Command {
    use std::os::windows::process::CommandExt;
    cmd.creation_flags(0x0800_0000) // CREATE_NO_WINDOW
}

#[cfg(not(windows))]
fn hide_window(cmd: &mut Command) -> &mut Command {
    cmd
}

pub fn curl_existe() -> bool {
    Path::new(CURL).is_file()
}

pub fn now_s() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// Cache 60 s + fenêtre glissante 50 req/h.
pub struct GhCache {
    pub map: HashMap<String, (u64, String)>,
    pub hits: Vec<u64>,
}

impl GhCache {
    pub fn new() -> Self {
        GhCache {
            map: HashMap::new(),
            hits: Vec::new(),
        }
    }
    fn get_cache(&self, url: &str, now: u64) -> Option<String> {
        self.map
            .get(url)
            .and_then(|(t, body)| if now.saturating_sub(*t) < CACHE_S { Some(body.clone()) } else { None })
    }
    fn plafond_ok(&self, now: u64) -> bool {
        let recents = self.hits.iter().filter(|&&t| now.saturating_sub(t) < 3600).count() as u64;
        recents < PLAFOND_REQ_H
    }
    fn put(&mut self, url: &str, now: u64, body: String) {
        self.map.insert(url.to_string(), (now, body));
        self.hits.push(now);
    }
}

/// Parse un remote git en (owner, repo) si c'est GitHub.
/// Formes : `https://github.com/o/r(.git)` , `git@github.com:o/r.git` , `ssh://git@github.com/o/r`.
pub fn github_owner_repo(remote: &str) -> Option<(String, String)> {
    let r = remote.trim().trim_end_matches(".git");
    let path = if let Some(i) = r.find("github.com") {
        let rest = &r[i + "github.com".len()..];
        rest.trim_start_matches(['/', ':'])
    } else {
        return None;
    };
    let mut parts = path.split('/');
    let owner = parts.next()?;
    let repo = parts.next()?;
    if owner.is_empty() || repo.is_empty() {
        return None;
    }
    Some((owner.to_string(), repo.to_string()))
}

/// GET HTTP(S) via curl.exe inbox, CREATE_NO_WINDOW. `None` sur toute erreur (fallback local).
fn http_get(url: &str, cache: &mut GhCache, now: u64) -> Option<String> {
    if let Some(body) = cache.get_cache(url, now) {
        return Some(body);
    }
    if !curl_existe() || !cache.plafond_ok(now) {
        return None;
    }
    let mut cmd = Command::new(CURL);
    cmd.args([
        "-sS",
        "--max-time",
        "20",
        "-H",
        &format!("User-Agent: {UA}"),
        "-H",
        "Accept: application/vnd.github+json",
        "-w",
        "\n__CODE__=%{http_code}",
        url,
    ]);
    hide_window(&mut cmd);
    let out = cmd.output().ok()?;
    cache.hits.push(now);
    if !out.status.success() {
        return None; // exit 6 DNS, 7 connexion, 28 timeout, 35 SSL...
    }
    let stdout = String::from_utf8_lossy(&out.stdout).into_owned();
    let marker = "\n__CODE__=";
    let (body, code) = stdout.rsplit_once(marker)?;
    let code = code.trim();
    if code != "200" {
        return None; // 404 repo inexistant/privé, 403 rate limit → fallback silencieux
    }
    let body = body.to_string();
    cache.put(url, now, body.clone());
    Some(body)
}

#[derive(Debug, Clone)]
pub struct PrInfo {
    pub number: u64,
    pub title: String,
    pub user: String,
    pub branche: String,
    pub sha: String,
}

#[derive(Debug, Clone)]
pub struct CheckInfo {
    pub name: String,
    pub status: String,
    pub conclusion: String,
}

/// PR ouvertes d'un repo `owner/repo`.
pub fn pr_ouvertes(owner_repo: &str, cache: &mut GhCache, now: u64) -> Option<Vec<PrInfo>> {
    let url = format!("https://api.github.com/repos/{owner_repo}/pulls?state=open&per_page=30");
    let body = http_get(&url, cache, now)?;
    let v = parse(&body).ok()?;
    let arr = v.as_array()?;
    let mut prs = Vec::new();
    for item in arr {
        let num = item.get("number").and_then(|n| n.as_u64()).unwrap_or(0);
        let title = item.get("title").and_then(|t| t.as_str()).unwrap_or("").to_string();
        let user = item
            .get("user")
            .and_then(|u| u.get("login"))
            .and_then(|l| l.as_str())
            .unwrap_or("")
            .to_string();
        let head = item.get("head");
        let branche = head
            .and_then(|h| h.get("ref"))
            .and_then(|r| r.as_str())
            .unwrap_or("")
            .to_string();
        let sha = head
            .and_then(|h| h.get("sha"))
            .and_then(|s| s.as_str())
            .unwrap_or("")
            .to_string();
        prs.push(PrInfo {
            number: num,
            title,
            user,
            branche,
            sha,
        });
    }
    Some(prs)
}

/// Check-runs du head sha d'une PR / d'un commit : (total, liste).
pub fn checks_sha(owner_repo: &str, sha: &str, cache: &mut GhCache, now: u64) -> Option<(u64, Vec<CheckInfo>)> {
    let url = format!("https://api.github.com/repos/{owner_repo}/commits/{sha}/check-runs?per_page=100");
    let body = http_get(&url, cache, now)?;
    let v = parse(&body).ok()?;
    let total = v.get("total_count").and_then(|n| n.as_u64()).unwrap_or(0);
    let mut runs = Vec::new();
    if let Some(arr) = v.get("check_runs").and_then(|c| c.as_array()) {
        for r in arr {
            runs.push(CheckInfo {
                name: r.get("name").and_then(|n| n.as_str()).unwrap_or("").to_string(),
                status: r.get("status").and_then(|s| s.as_str()).unwrap_or("").to_string(),
                conclusion: r
                    .get("conclusion")
                    .and_then(|c| c.as_str())
                    .unwrap_or("")
                    .to_string(),
            });
        }
    }
    Some((total, runs))
}

/// Agrégat checks : (en cours, en échec).
pub fn agregat_checks(runs: &[CheckInfo]) -> (u64, u64) {
    let mut en_cours = 0u64;
    let mut echec = 0u64;
    for r in runs {
        if r.status != "completed" {
            en_cours += 1;
        }
        if matches!(r.conclusion.as_str(), "failure" | "cancelled" | "timed_out") {
            echec += 1;
        }
    }
    (en_cours, echec)
}

/// Extrait owner/repo d'un repo local (remote origin) — None si pas de remote GitHub.
pub fn owner_repo_local(repo: &Path) -> Option<String> {
    let remote = crate::git::remote_url(repo)?;
    github_owner_repo(&remote).map(|(o, r)| format!("{o}/{r}"))
}

#[allow(dead_code)]
fn v_str(v: &Value, k: &str) -> String {
    v.get(k).and_then(|x| x.as_str()).unwrap_or("").to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_remote_github() {
        assert_eq!(
            github_owner_repo("https://github.com/tauri-apps/tauri.git"),
            Some(("tauri-apps".to_string(), "tauri".to_string()))
        );
        assert_eq!(
            github_owner_repo("git@github.com:Marius31/factory.git"),
            Some(("Marius31".to_string(), "factory".to_string()))
        );
        assert_eq!(
            github_owner_repo("ssh://git@github.com/o/r"),
            Some(("o".to_string(), "r".to_string()))
        );
        assert_eq!(github_owner_repo("https://gitlab.com/o/r.git"), None);
        assert_eq!(github_owner_repo(""), None);
    }

    #[test]
    fn parse_reponse_prs() {
        // fixture : 2 PR réelles (champs retenus prouvés sur vraie réponse tauri-apps/tauri)
        let body = r#"[
            {"number":16739,"title":"chore(deps): update rust crate tray-icon to 0.28","user":{"login":"renovate[bot]"},"head":{"ref":"renovate/tray-icon-0.x","sha":"08b5d5c2"}},
            {"number":100,"title":"fix: \u00e9chec \"quotes\"","user":{"login":"mariu"},"head":{"ref":"fix/x","sha":"abc1234"}}
        ]"#;
        let v = parse(body).unwrap();
        let arr = v.as_array().unwrap();
        assert_eq!(arr.len(), 2);
        assert_eq!(arr[0].get("number").unwrap().as_u64(), Some(16739));
        assert_eq!(arr[1].get("title").unwrap().as_str().unwrap(), "fix: échec \"quotes\"");
    }

    #[test]
    fn parse_check_runs() {
        let body = r#"{"total_count":35,"check_runs":[
            {"name":"CodeQL","status":"completed","conclusion":"success"},
            {"name":"build","status":"completed","conclusion":"failure"},
            {"name":"test","status":"in_progress","conclusion":null}
        ]}"#;
        let v = parse(body).unwrap();
        assert_eq!(v.get("total_count").unwrap().as_u64(), Some(35));
        let runs = v.get("check_runs").unwrap().as_array().unwrap();
        let infos: Vec<CheckInfo> = runs
            .iter()
            .map(|r| CheckInfo {
                name: r.get("name").and_then(|n| n.as_str()).unwrap_or("").to_string(),
                status: r.get("status").and_then(|s| s.as_str()).unwrap_or("").to_string(),
                conclusion: r.get("conclusion").and_then(|c| c.as_str()).unwrap_or("").to_string(),
            })
            .collect();
        assert_eq!(agregat_checks(&infos), (1, 1));
    }

    #[test]
    fn cache_60s_et_plafond() {
        let mut c = GhCache::new();
        c.put("u", 1000, "body".to_string());
        assert_eq!(c.get_cache("u", 1059), Some("body".to_string()));
        assert_eq!(c.get_cache("u", 1061), None);
        let mut c2 = GhCache::new();
        for i in 0..50 {
            c2.hits.push(1000 + i);
        }
        assert!(!c2.plafond_ok(1049));
        assert!(c2.plafond_ok(1000 + 3601));
    }
}
