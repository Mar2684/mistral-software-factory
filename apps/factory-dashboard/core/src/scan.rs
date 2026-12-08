//! Lot 3 — Scan des sources : vault `projets/*`, logs Vibe `~/.vibe/logs/session/unified/`,
//! cache disque `%LOCALAPPDATA%\com.factory-dashboard.app\` (revalidé mtime+len, écriture
//! uniquement si dirty — F14), règle tokens MAX jamais somme + `action_result` exclu
//! ([[compter-tokens-sessions-vibe]]), goals Vibe (create_goal / remaining_tokens).
//!
//! Lecture seule absolue (F16) : aucune écriture hors du dossier cache de l'app.

use crate::mini_json::{parse, Value};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

// ---------------- config ----------------

pub struct Cfg {
    pub home: PathBuf,
    pub vault: PathBuf,        // <dépôt factory>/vault (détecté sous Documents/Projets ; surcharge FACTORY_VAULT)
    pub projets_root: PathBuf, // <home>/Documents/Projets
    pub unified: PathBuf,      // <home>/.vibe/logs/session/unified
    pub cache_file: PathBuf,   // %LOCALAPPDATA%/com.factory-dashboard.app/vibe-file-cache.json
    pub now_ms: u64,
}

pub fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn cfg_from_env() -> Cfg {
    let home = PathBuf::from(std::env::var("USERPROFILE").unwrap_or_else(|_| ".".to_string()));
    let projets_root = home.join("Documents").join("Projets");
    // Le vault vit dans le dépôt factory : premier dossier de Projets qui porte vault/wiki. Surcharge : FACTORY_VAULT.
    let vault = std::env::var("FACTORY_VAULT").ok().filter(|s| !s.is_empty()).map(PathBuf::from)
        .or_else(|| std::fs::read_dir(&projets_root).ok().and_then(|rd| rd.flatten().map(|e| e.path()).find(|p| p.join("vault").join("wiki").is_dir()).map(|p| p.join("vault"))))
        .unwrap_or_else(|| home.join("Documents").join("vault"));
    let unified = home.join(".vibe").join("logs").join("session").join("unified");
    let cache_file = match std::env::var("FACTORY_CACHE_FILE") {
        Ok(f) if !f.is_empty() => PathBuf::from(f),
        _ => {
            let local = std::env::var("LOCALAPPDATA")
                .unwrap_or_else(|_| home.join("AppData").join("Local").to_string_lossy().into_owned());
            PathBuf::from(local)
                .join("com.factory-dashboard.app")
                .join("vibe-file-cache.json")
        }
    };
    Cfg {
        home,
        vault,
        projets_root,
        unified,
        cache_file,
        now_ms: now_ms(),
    }
}

// ---------------- helpers temps (std only) ----------------

/// Algorithme de Howard Hinnant — jours depuis l'epoch civil.
fn days_from_civil(y: i64, m: u32, d: u32) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = y - era * 400;
    let mp = ((m + 9) % 12) as i64;
    let doy = (153 * mp + 2) / 5 + (d - 1) as i64;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146097 + doe - 719468
}

fn civil_from_days(z: i64) -> (i64, u32, u32) {
    let z = z + 719468;
    let era = if z >= 0 { z } else { z - 146096 } / 146097;
    let doe = z - era * 146097;
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
    (if m <= 2 { y + 1 } else { y }, m, d)
}

/// Parse une date ISO 8601 (`2026-11-26T13:29:48.537000+00:00`, `...Z`) en epoch ms.
pub fn iso8601_to_ms(s: &str) -> Option<u64> {
    let s = s.trim();
    if s.len() < 19 {
        return None;
    }
    let b = s.as_bytes();
    let num = |from: usize, to: usize| -> Option<i64> {
        s.get(from..to)?.parse::<i64>().ok()
    };
    if b.get(4) != Some(&b'-') || b.get(7) != Some(&b'-') || b.get(10) != Some(&b'T') {
        return None;
    }
    let y = num(0, 4)?;
    let mo = num(5, 7)? as u32;
    let d = num(8, 10)? as u32;
    let h = num(11, 13)?;
    let mi = num(14, 16)?;
    let sec = num(17, 19)?;
    if !(1..=12).contains(&mo) || !(1..=31).contains(&d) {
        return None;
    }
    let days = days_from_civil(y, mo, d);
    let mut ms = (days * 86400 + h * 3600 + mi * 60 + sec) * 1000;
    // fraction .fff...
    let mut i = 19;
    if b.get(i) == Some(&b'.') {
        i += 1;
        let start = i;
        while i < b.len() && b[i].is_ascii_digit() {
            i += 1;
        }
        let frac = &s[start..i];
        let millis = if frac.len() >= 3 {
            frac[..3].parse::<i64>().ok()?
        } else {
            let mut f = frac.to_string();
            while f.len() < 3 {
                f.push('0');
            }
            f.parse::<i64>().ok()?
        };
        ms += millis;
    }
    // fuseau Z ou ±HH:MM / ±HHMM
    let tz = &s[i..];
    let offset_s: i64 = match tz {
        "" | "Z" | "z" => 0,
        _ => {
            let sign = if tz.starts_with('+') {
                1
            } else if tz.starts_with('-') {
                -1
            } else {
                return None;
            };
            let digits: String = tz[1..].chars().filter(|c| c.is_ascii_digit()).collect();
            if digits.len() != 4 {
                return None;
            }
            let th: i64 = digits[..2].parse().ok()?;
            let tm: i64 = digits[2..].parse().ok()?;
            sign * (th * 3600 + tm * 60)
        }
    };
    Some(((ms - offset_s * 1000) as u64).max(0))
}

/// epoch ms → « YYYY-MM-DD HH:MM:SS +0000 » (pour `git --since`).
pub fn ms_to_git_date(ms: u64) -> String {
    let secs = (ms / 1000) as i64;
    let days = secs.div_euclid(86400);
    let rem = secs.rem_euclid(86400);
    let (y, mo, d) = civil_from_days(days);
    format!(
        "{:04}-{:02}-{:02} {:02}:{:02}:{:02} +0000",
        y,
        mo,
        d,
        rem / 3600,
        (rem % 3600) / 60,
        rem % 60
    )
}

// ---------------- helpers fs ----------------

pub fn norm(p: &str) -> String {
    p.replace('/', "\\").to_lowercase()
}

pub fn basename(p: &str) -> String {
    // conserve la casse (noms de projets = noms de dossiers vault)
    let n = p.replace('/', "\\");
    let n = n.trim_end_matches('\\');
    n.rsplit('\\').next().unwrap_or("").to_string()
}

fn read_lossy_cap(path: &Path, cap: usize) -> Option<String> {
    read_lossy_cap_pub(path, cap)
}

/// Lecture UTF-8 lossy tronquée à `cap` octets (jamais d'unwrap sur un log corrompu).
pub fn read_lossy_cap_pub(path: &Path, cap: usize) -> Option<String> {
    let bytes = std::fs::read(path).ok()?;
    let bytes = if bytes.len() > cap { &bytes[..cap] } else { &bytes[..] };
    Some(String::from_utf8_lossy(bytes).into_owned())
}

fn stat_sig(path: &Path) -> Option<(u64, u64)> {
    let m = std::fs::metadata(path).ok()?;
    let mtime = m
        .modified()
        .ok()?
        .duration_since(UNIX_EPOCH)
        .ok()?
        .as_secs();
    Some((mtime, m.len()))
}

// ---------------- cache disque (F14) ----------------

/// Agrégat par fichier de logs : revalidé par (mtime_secs, len), écriture uniquement si dirty.
#[derive(Debug, Clone)]
pub struct FileAgg {
    pub mtime_s: u64,
    pub len: u64,
    pub tok_in: u64,
    pub tok_out: u64,
    pub tok_tot: u64,
    pub loops: u64,
    pub goal_json: Option<String>, // mini-JSON sérialisé du goal (dernier vu)
    pub budget: Option<u64>,
    pub remaining: Option<u64>,
}

#[derive(Debug, Default)]
pub struct ScanCache {
    pub map: HashMap<String, FileAgg>,
    pub dirty: bool,
}

impl ScanCache {
    pub fn load(path: &Path) -> ScanCache {
        let mut c = ScanCache::default();
        if let Some(txt) = read_lossy_cap(path, 64_000_000) {
            if let Ok(v) = parse(&txt) {
                if let Some(files) = v.get("files").and_then(|f| f.as_array()) {
                    for (path_str, entry) in files.iter().filter_map(|e| {
                        Some((
                            e.as_array()?.first()?.as_str()?.to_string(),
                            e,
                        ))
                    }) {
                        if let Some(arr) = entry.as_array() {
                            if arr.len() >= 7 {
                                c.map.insert(
                                    path_str,
                                    FileAgg {
                                        mtime_s: arr[1].as_u64().unwrap_or(0),
                                        len: arr[2].as_u64().unwrap_or(0),
                                        tok_in: arr[3].as_u64().unwrap_or(0),
                                        tok_out: arr[4].as_u64().unwrap_or(0),
                                        tok_tot: arr[5].as_u64().unwrap_or(0),
                                        loops: arr[6].as_u64().unwrap_or(0),
                                        goal_json: arr
                                            .get(7)
                                            .and_then(|g| g.as_str())
                                            .map(|s| s.to_string()),
                                        budget: arr.get(8).and_then(|b| b.as_u64()),
                                        remaining: arr.get(9).and_then(|r| r.as_u64()),
                                    },
                                );
                            }
                        }
                    }
                }
            }
        }
        c
    }

    pub fn save(&mut self, path: &Path) {
        if !self.dirty {
            return; // F14 : écriture uniquement si dirty
        }
        let mut files = Vec::new();
        let mut keys: Vec<&String> = self.map.keys().collect();
        keys.sort();
        for k in keys {
            let a = &self.map[k];
            files.push(Value::arr(vec![
                Value::str(k.clone()),
                Value::num_u64(a.mtime_s),
                Value::num_u64(a.len),
                Value::num_u64(a.tok_in),
                Value::num_u64(a.tok_out),
                Value::num_u64(a.tok_tot),
                Value::num_u64(a.loops),
                match &a.goal_json {
                    Some(g) => Value::str(g.clone()),
                    None => Value::Null,
                },
                match a.budget {
                    Some(b) => Value::num_u64(b),
                    None => Value::Null,
                },
                match a.remaining {
                    Some(r) => Value::num_u64(r),
                    None => Value::Null,
                },
            ]));
        }
        let v = Value::obj(vec![
            ("version", Value::num_u64(1)),
            ("files", Value::Arr(files)),
        ]);
        if let Some(parent) = path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        if std::fs::write(path, v.to_json()).is_ok() {
            self.dirty = false;
        }
    }

    /// Agrégat d'un fichier, en cache si (mtime, len) inchangés, sinon re-scan.
    pub fn agg_fichier(&mut self, path: &Path) -> Option<FileAgg> {
        let (mtime, len) = stat_sig(path)?;
        let key = path.to_string_lossy().into_owned();
        if let Some(a) = self.map.get(&key) {
            if a.mtime_s == mtime && a.len == len {
                return Some(a.clone()); // chaud : jamais relu
            }
        }
        let txt = read_lossy_cap(path, 64_000_000)?;
        let jsonl = path.extension().and_then(|x| x.to_str()) == Some("jsonl");
        let mut agg = scan_texte(&txt, jsonl);
        agg.mtime_s = mtime;
        agg.len = len;
        self.map.insert(key, agg.clone());
        self.dirty = true;
        Some(agg)
    }
}

// ---------------- règle tokens MAX + goals (compter-tokens-sessions-vibe) ----------------

/// Walk récursif de toute valeur JSON : MAX des compteurs cumulatifs `tokenUsage`/`usage`
/// (camelCase + snake_case), JAMAIS la somme, sous-arbre `action_result` EXCLU.
/// Compte aussi les `turn/start` (loops) et détecte les goals (create_goal / remaining_tokens).
pub fn scan_texte(txt: &str, jsonl: bool) -> FileAgg {
    let mut agg = FileAgg {
        mtime_s: 0,
        len: txt.len() as u64,
        tok_in: 0,
        tok_out: 0,
        tok_tot: 0,
        loops: 0,
        goal_json: None,
        budget: None,
        remaining: None,
    };
    if jsonl {
        // jsonl : 1 JSON/ligne — une ligne tronquée (journal en cours d'écriture) est sautée
        for line in txt.lines() {
            let line = line.trim();
            if line.is_empty() {
                continue;
            }
            if let Ok(v) = parse(line) {
                walk(&v, &mut agg);
            }
        }
    } else if let Ok(v) = parse(txt) {
        walk(&v, &mut agg);
    }
    agg
}

fn get_u64(v: &Value, keys: &[&str]) -> Option<u64> {
    for k in keys {
        if let Some(n) = v.get(k).and_then(|x| x.as_u64()) {
            return Some(n);
        }
    }
    None
}

fn walk(v: &Value, agg: &mut FileAgg) {
    match v {
        Value::Obj(members) => {
            for (k, val) in members {
                if k == "action_result" {
                    continue; // exclusion règle MAX : usage par appel, jamais compté
                }
                match k.as_str() {
                    "tokenUsage" | "usage" => {
                        if matches!(val, Value::Obj(_)) {
                            if let Some(n) = get_u64(val, &["inputTokens", "input_tokens"]) {
                                agg.tok_in = agg.tok_in.max(n);
                            }
                            if let Some(n) = get_u64(val, &["outputTokens", "output_tokens"]) {
                                agg.tok_out = agg.tok_out.max(n);
                            }
                            if let Some(n) = get_u64(val, &["totalTokens", "total_tokens"]) {
                                agg.tok_tot = agg.tok_tot.max(n);
                            }
                        }
                    }
                    "goal" => {
                        if let Some(g) = val.goal_json_if_valid() {
                            agg.goal_json = Some(g);
                        }
                    }
                    "remaining_tokens" => {
                        if let Some(n) = val.as_u64() {
                            agg.remaining = Some(n);
                        }
                    }
                    "token_budget" => {
                        if let Some(n) = val.as_u64() {
                            agg.budget = Some(n);
                        }
                    }
                    "payload" => {
                        if val.get("method").and_then(|m| m.as_str()) == Some("turn/start") {
                            agg.loops += 1;
                        }
                    }
                    _ => {}
                }
                walk(val, agg);
            }
        }
        Value::Arr(items) => {
            for it in items {
                walk(it, agg);
            }
        }
        _ => {}
    }
}

// petit helper : un objet "goal" valide a une clé "objective" (chaîne)
impl Value {
    fn goal_json_if_valid(&self) -> Option<String> {
        if let Value::Obj(_) = self {
            if self.get("objective").and_then(|o| o.as_str()).is_some() {
                return Some(self.to_json());
            }
        }
        None
    }
}

// ---------------- sessions ----------------

#[derive(Debug, Clone)]
pub struct Goal {
    pub objective: String,
    pub status: String,
    pub goal_id: String,
    pub created_ms: u64,
    pub updated_ms: u64,
    pub budget: Option<u64>,
    pub remaining: Option<u64>,
}

#[derive(Debug, Clone)]
pub struct Session {
    pub sid: String,
    pub titre: String,
    pub projet: String,
    pub cwd: String,
    pub modele: String,
    pub statut: String,
    pub debut_ms: u64,
    pub fin_ms: Option<u64>,
    pub update_ms: u64,
    pub tok_in: u64,
    pub tok_out: u64,
    pub tok_tot: u64,
    pub loops: u64,
    pub goal: Option<Goal>,
}

impl Session {
    pub fn active(&self) -> bool {
        self.statut == "running"
    }
    pub fn duree_s(&self, now_ms: u64) -> u64 {
        if self.debut_ms == 0 {
            return 0; // pas de start_time fiable (ex. session child) : durée inconnue, pas une valeur absurde
        }
        let fin = self.fin_ms.unwrap_or(now_ms).max(self.debut_ms);
        (fin - self.debut_ms) / 1000
    }
}

fn status_type(v: &Value) -> String {
    v.get("status")
        .and_then(|s| s.get("type"))
        .and_then(|t| t.as_str())
        .unwrap_or("idle")
        .to_string()
}

fn merge_goal(agg_goal: &Option<String>, budget: Option<u64>, remaining: Option<u64>) -> Option<Goal> {
    let g = agg_goal.as_ref()?;
    let v = parse(g).ok()?;
    Some(Goal {
        objective: v.get("objective").and_then(|o| o.as_str()).unwrap_or("").to_string(),
        status: v.get("status").and_then(|s| s.as_str()).unwrap_or("active").to_string(),
        goal_id: v.get("goal_id").and_then(|s| s.as_str()).unwrap_or("").to_string(),
        created_ms: v.get("created_at").and_then(|c| c.as_u64()).unwrap_or(0) * 1000,
        updated_ms: v.get("updated_at").and_then(|u| u.as_u64()).unwrap_or(0) * 1000,
        budget,
        remaining,
    })
}

/// Scan des logs unified → sessions FACTORY uniquement (cwd sous <home>/Documents/Projets — F7).
pub fn scan_sessions(cfg: &Cfg, cache: &mut ScanCache) -> Vec<Session> {
    let mut by_sid: HashMap<String, Session> = HashMap::new();
    let root_norm = norm(&cfg.projets_root.to_string_lossy());

    // 1) index global (liste rapide)
    let index_path = cfg.unified.join(".session-index.json");
    if let Some(txt) = read_lossy_cap(&index_path, 8_000_000) {
        if let Ok(v) = parse(&txt) {
            if let Some(entries) = v.get("entries").and_then(|e| e.as_array()) {
                for e in entries {
                    let sid = e
                        .get("session_id")
                        .or_else(|| e.get("identity").and_then(|i| i.get("session_id")))
                        .and_then(|s| s.as_str())
                        .unwrap_or("")
                        .to_string();
                    if sid.is_empty() {
                        continue;
                    }
                    let sess = e.get("session").cloned().unwrap_or(Value::Null);
                    let meta = e.get("metadata").cloned().unwrap_or(Value::Null);
                    let cwd = meta.get("cwd").and_then(|c| c.as_str()).unwrap_or("").to_string();
                    let tu = sess.get("tokenUsage");
                    let s = Session {
                        sid: sid.clone(),
                        titre: sess.get("title").and_then(|t| t.as_str()).unwrap_or("").to_string(),
                        projet: basename(&cwd),
                        cwd: cwd.clone(),
                        modele: meta
                            .get("active_model")
                            .and_then(|m| m.as_str())
                            .unwrap_or("")
                            .to_string(),
                        statut: status_type(&sess),
                        debut_ms: sess.get("createdAt").and_then(|c| c.as_u64()).unwrap_or(0),
                        fin_ms: None,
                        update_ms: sess.get("updatedAt").and_then(|u| u.as_u64()).unwrap_or(0),
                        tok_in: tu.and_then(|t| t.get("inputTokens")).and_then(|n| n.as_u64()).unwrap_or(0),
                        tok_out: tu.and_then(|t| t.get("outputTokens")).and_then(|n| n.as_u64()).unwrap_or(0),
                        tok_tot: tu.and_then(|t| t.get("totalTokens")).and_then(|n| n.as_u64()).unwrap_or(0),
                        loops: 0,
                        goal: None,
                    };
                    if norm(&cwd).starts_with(&format!("{root_norm}\\")) || norm(&cwd) == root_norm {
                        by_sid.insert(sid, s);
                    }
                }
            }
        }
    }

    // 2) répertoires de sessions (la session en cours peut manquer à l'index)
    let rd = match std::fs::read_dir(&cfg.unified) {
        Ok(r) => r,
        Err(_) => return Vec::new(),
    };
    for e in rd.flatten() {
        let ft = match e.file_type() {
            Ok(t) => t,
            Err(_) => continue,
        };
        if !ft.is_dir() {
            continue;
        }
        let dir = e.path();
        let sid = e.file_name().to_string_lossy().into_owned();

        // meta.json : start/end ISO, cwd, modèle, titre, loops
        let mut debut_ms = 0u64;
        let mut fin_ms = None;
        let mut cwd = String::new();
        let mut modele = String::new();
        let mut titre = String::new();
        let mut loops_meta = 0u64;
        if let Some(txt) = read_lossy_cap(&dir.join("meta.json"), 2_000_000) {
            if let Ok(m) = parse(&txt) {
                debut_ms = m.get("start_time").and_then(|t| t.as_str()).and_then(iso8601_to_ms).unwrap_or(0);
                fin_ms = m.get("end_time").and_then(|t| t.as_str()).and_then(iso8601_to_ms);
                cwd = m
                    .get("environment")
                    .and_then(|e| e.get("working_directory"))
                    .and_then(|w| w.as_str())
                    .unwrap_or("")
                    .to_string();
                modele = m
                    .get("config")
                    .and_then(|c| c.get("active_model"))
                    .and_then(|a| a.as_str())
                    .unwrap_or("")
                    .to_string();
                titre = m.get("title").and_then(|t| t.as_str()).unwrap_or("").to_string();
                loops_meta = m
                    .get("loops")
                    .and_then(|l| l.as_array())
                    .map(|a| a.len() as u64)
                    .unwrap_or(0);
            }
        }

        // listing-summary.json : entrée aplatie (status, tokenUsage, createdAt/updatedAt)
        let mut statut = String::new();
        let mut update_ms = 0u64;
        let mut tok = (0u64, 0u64, 0u64);
        if let Some(txt) = read_lossy_cap(&dir.join("listing-summary.json"), 4_000_000) {
            if let Ok(v) = parse(&txt) {
                let sess = v.get("entry").and_then(|e| e.get("session")).cloned().unwrap_or(v.clone());
                statut = status_type(&sess);
                update_ms = sess.get("updatedAt").and_then(|u| u.as_u64()).unwrap_or(0);
                if let Some(tu) = sess.get("tokenUsage") {
                    tok = (
                        tu.get("inputTokens").and_then(|n| n.as_u64()).unwrap_or(0),
                        tu.get("outputTokens").and_then(|n| n.as_u64()).unwrap_or(0),
                        tu.get("totalTokens").and_then(|n| n.as_u64()).unwrap_or(0),
                    );
                }
                if titre.is_empty() {
                    titre = sess.get("title").and_then(|t| t.as_str()).unwrap_or("").to_string();
                }
                if cwd.is_empty() {
                    cwd = v
                        .get("entry")
                        .and_then(|e| e.get("metadata"))
                        .and_then(|m| m.get("cwd"))
                        .and_then(|c| c.as_str())
                        .unwrap_or("")
                        .to_string();
                }
                if modele.is_empty() {
                    modele = v
                        .get("entry")
                        .and_then(|e| e.get("metadata"))
                        .and_then(|m| m.get("active_model"))
                        .and_then(|a| a.as_str())
                        .unwrap_or("")
                        .to_string();
                }
            }
        }

        // journal/*.jsonl via cache disque (mtime+len) : tokens live MAX + loops + goal
        let mut j_in = 0u64;
        let mut j_out = 0u64;
        let mut j_tot = 0u64;
        let mut j_loops = 0u64;
        let mut j_goal: Option<String> = None;
        let mut j_budget = None;
        let mut j_remaining = None;
        if let Ok(jr) = std::fs::read_dir(dir.join("journal")) {
            let mut files: Vec<PathBuf> = jr.flatten().map(|e| e.path()).collect();
            files.sort();
            for f in files {
                if f.extension().and_then(|x| x.to_str()) != Some("jsonl") {
                    continue;
                }
                if let Some(a) = cache.agg_fichier(&f) {
                    j_in = j_in.max(a.tok_in);
                    j_out = j_out.max(a.tok_out);
                    j_tot = j_tot.max(a.tok_tot);
                    j_loops = j_loops.max(a.loops);
                    if a.goal_json.is_some() {
                        j_goal = a.goal_json;
                        j_budget = a.budget;
                        j_remaining = a.remaining;
                    }
                }
            }
        }

        if cwd.is_empty() || !(norm(&cwd).starts_with(&format!("{root_norm}\\")) || norm(&cwd) == root_norm) {
            continue; // session non factory (F7)
        }

        let entry = by_sid.entry(sid.clone()).or_insert_with(|| Session {
            sid: sid.clone(),
            titre: String::new(),
            projet: basename(&cwd),
            cwd: cwd.clone(),
            modele: String::new(),
            statut: String::new(),
            debut_ms: 0,
            fin_ms: None,
            update_ms: 0,
            tok_in: 0,
            tok_out: 0,
            tok_tot: 0,
            loops: 0,
            goal: None,
        });
        if !titre.is_empty() {
            entry.titre = titre;
        }
        entry.cwd = cwd.clone();
        entry.projet = basename(&cwd);
        if !modele.is_empty() {
            entry.modele = modele;
        }
        if !statut.is_empty() {
            entry.statut = statut;
        }
        if entry.statut.is_empty() {
            entry.statut = "idle".to_string();
        }
        if debut_ms > 0 {
            entry.debut_ms = entry.debut_ms.max(debut_ms);
        }
        if fin_ms.is_some() {
            entry.fin_ms = fin_ms;
        }
        entry.update_ms = entry.update_ms.max(update_ms);
        // règle MAX : jamais la somme entre index / listing / journal
        entry.tok_in = entry.tok_in.max(tok.0).max(j_in);
        entry.tok_out = entry.tok_out.max(tok.1).max(j_out);
        entry.tok_tot = entry.tok_tot.max(tok.2).max(j_tot);
        if entry.tok_tot == 0 {
            entry.tok_tot = entry.tok_in + entry.tok_out; // repli 1 enveloppe
        }
        entry.loops = entry.loops.max(loops_meta).max(j_loops);
        entry.goal = merge_goal(&j_goal, j_budget, j_remaining);
    }

    let mut out: Vec<Session> = by_sid.into_values().collect();
    out.sort_by(|a, b| b.update_ms.cmp(&a.update_ms));
    out
}

// ---------------- projets vault (F19) ----------------

#[derive(Debug, Clone)]
pub struct Livrable {
    pub chemin: String, // relatif à raw/projets/<nom>/
    pub kind: String,   // cadrage | maquette | preuve | retour | autre
    pub taille: u64,
    pub mtime_s: u64,
}

#[derive(Debug, Clone)]
pub struct Projet {
    pub nom: String,
    pub etat: String,
    pub etat_cls: String, // ok | warn | info
    pub progression: String,
    pub prog_sub: String,
    pub repo: Option<PathBuf>,
    pub livrables: Vec<Livrable>,
}

fn kind_livrable(rel: &str) -> String {
    let first = rel.split(['/', '\\']).next().unwrap_or("").to_lowercase();
    let base = rel.rsplit(['/', '\\']).next().unwrap_or("").to_lowercase();
    match first.as_str() {
        "cadrage" | "cadrages" => "cadrage".to_string(),
        "maquette" | "maquettes" => "maquette".to_string(),
        "preuve" | "preuves" => "preuve".to_string(),
        "retour" | "retours" => "retour".to_string(),
        _ => {
            if base.starts_with("maquette") {
                "maquette".to_string()
            } else {
                "autre".to_string()
            }
        }
    }
}

fn walk_livrables(dir: &Path, base: &Path, out: &mut Vec<Livrable>, depth: usize) {
    if depth > 8 || out.len() > 500 {
        return;
    }
    let rd = match std::fs::read_dir(dir) {
        Ok(r) => r,
        Err(_) => return,
    };
    for e in rd.flatten() {
        let name = e.file_name().to_string_lossy().into_owned();
        if name == ".git" {
            continue;
        }
        let p = e.path();
        let ft = match e.file_type() {
            Ok(t) => t,
            Err(_) => continue,
        };
        if ft.is_dir() {
            walk_livrables(&p, base, out, depth + 1);
        } else if ft.is_file() {
            let rel = p
                .strip_prefix(base)
                .unwrap_or(&p)
                .to_string_lossy()
                .replace('\\', "/");
            let meta = e.metadata().ok();
            out.push(Livrable {
                kind: kind_livrable(&rel),
                chemin: rel,
                taille: meta.as_ref().map(|m| m.len()).unwrap_or(0),
                mtime_s: meta
                    .and_then(|m| m.modified().ok())
                    .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                    .map(|d| d.as_secs())
                    .unwrap_or(0),
            });
        }
    }
}

fn extrait_etat(etat_md: &str) -> (String, &'static str) {
    let low = etat_md.to_lowercase();
    if low.contains("vérifié pass") || low.contains("verifie pass") {
        ("vérifié PASS".to_string(), "ok")
    } else if let Some(i) = low.find("publication v") {
        let rest = &etat_md[i + "publication v".len()..];
        let v: String = rest
            .chars()
            .take_while(|c| c.is_ascii_digit() || *c == '.')
            .collect();
        if !v.is_empty() {
            return (format!("v{v} publiée"), "ok");
        }
        ("publié".to_string(), "ok")
    } else if low.contains("cadré") || low.contains("cadrage validé") {
        ("cadré".to_string(), "info")
    } else if low.contains("en construction") {
        ("en construction".to_string(), "warn")
    } else {
        ("en cours".to_string(), "info")
    }
}

fn extrait_progression(cadrage_txt: &str, plan_txt: &str) -> (String, String) {
    // "F1..F20" explicite (scan sur les octets, jamais de découpe unsafe sur str)
    let bytes = cadrage_txt.as_bytes();
    let mut best: Option<(usize, usize)> = None;
    let mut i = 0;
    while i + 1 < bytes.len() {
        if bytes[i] == b'F' && bytes[i + 1].is_ascii_digit() {
            let mut j = i + 1;
            while j < bytes.len() && bytes[j].is_ascii_digit() {
                j += 1;
            }
            let n1: usize = String::from_utf8_lossy(&bytes[i + 1..j]).parse().unwrap_or(0);
            if bytes.get(j..j + 2) == Some(b"..".as_slice()) {
                let mut k = j + 2;
                if bytes.get(k) == Some(&b'F') {
                    k += 1;
                    let s = k;
                    while k < bytes.len() && bytes[k].is_ascii_digit() {
                        k += 1;
                    }
                    let n2: usize = String::from_utf8_lossy(&bytes[s..k]).parse().unwrap_or(0);
                    if n1 >= 1 && n2 >= n1 {
                        best = Some((n1, n2));
                    }
                }
            }
            i = j;
        } else {
            i += 1;
        }
    }
    let prog = match best {
        Some((a, b)) => format!("F{a}..F{b}"),
        None => {
            // repli : plus grand F<N> mentionné (cadrage au format « FR-001 (F1) »)
            let mut max_f = 0usize;
            let mut i = 0;
            while i + 1 < bytes.len() {
                if bytes[i] == b'F' && bytes[i + 1].is_ascii_digit() {
                    let mut j = i + 1;
                    while j < bytes.len() && bytes[j].is_ascii_digit() {
                        j += 1;
                    }
                    let n: usize = String::from_utf8_lossy(&bytes[i + 1..j]).parse().unwrap_or(0);
                    max_f = max_f.max(n);
                    i = j;
                } else {
                    i += 1;
                }
            }
            if max_f > 0 {
                format!("F1..F{max_f}")
            } else {
                "—".to_string()
            }
        }
    };
    // sous-info : étape x/y du plan si présente
    let sub = if let Some(cap) = scan_etape(plan_txt) {
        format!("étape {cap}")
    } else if !plan_txt.is_empty() {
        "plan v1".to_string()
    } else {
        "cadrage seul".to_string()
    };
    (prog, sub)
}

fn scan_etape(plan: &str) -> Option<String> {
    let low = plan.to_lowercase();
    let (i, motif_len) = if let Some(i) = low.find("étape ") {
        (i, "étape ".len())
    } else if let Some(i) = low.find("etape ") {
        (i, "etape ".len())
    } else {
        return None;
    };
    let rest = &low[i + motif_len..]; // indices en octets, "étape " fait 7 octets en UTF-8
    let num: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
    if num.is_empty() {
        return None;
    }
    let rest2 = &rest[num.len()..];
    let den: String = rest2
        .trim_start_matches(|c: char| c == '/' || c == ' ' || c == 'd' || c == 'e')
        .chars()
        .take_while(|c| c.is_ascii_digit())
        .collect();
    if !den.is_empty() {
        Some(format!("{num}/{den}"))
    } else {
        None
    }
}

/// Vrai si le projet existe dans le vault (union wiki/projets/<nom> et raw/projets/<nom>),
/// exactement comme le collecte scan_projets — F19.
pub fn projet_existe(cfg: &Cfg, nom: &str) -> bool {
    cfg.vault.join("wiki/projets").join(nom).is_dir() || cfg.vault.join("raw/projets").join(nom).is_dir()
}

/// Repo local d'un projet : <home>/Documents/Projets/<nom> s'il existe (même règle que
/// scan_projets — F19).
pub fn repo_projet(cfg: &Cfg, nom: &str) -> Option<PathBuf> {
    let p = cfg.projets_root.join(nom);
    if p.is_dir() {
        Some(p)
    } else {
        None
    }
}

/// Livrables vault d'UN projet (extrait de scan_projets — retour de goût n°1) :
/// walk_livrables sur raw/projets/<nom>, tri mtime desc, truncate 200.
pub fn livrables_projet(cfg: &Cfg, nom: &str) -> Vec<Livrable> {
    let mut livrables = Vec::new();
    let ldir = cfg.vault.join("raw/projets").join(nom);
    walk_livrables(&ldir, &ldir, &mut livrables, 0);
    livrables.sort_by(|a, b| b.mtime_s.cmp(&a.mtime_s));
    livrables.truncate(200);
    livrables
}

/// Projets factory = dossiers du vault (union wiki/projets/* et raw/projets/*) — F19.
/// Repo local résolu si <home>/Documents/Projets/<nom> existe, sinon carte sans git.
pub fn scan_projets(cfg: &Cfg) -> Vec<Projet> {
    let mut noms: Vec<String> = Vec::new();
    for sous in ["wiki/projets", "raw/projets"] {
        let dir = cfg.vault.join(sous);
        if let Ok(rd) = std::fs::read_dir(&dir) {
            for e in rd.flatten() {
                if e.file_type().map(|t| t.is_dir()).unwrap_or(false) {
                    let n = e.file_name().to_string_lossy().into_owned();
                    if !noms.contains(&n) {
                        noms.push(n);
                    }
                }
            }
        }
    }
    noms.sort();
    let mut out = Vec::new();
    for nom in noms {
        let etat_md = read_lossy_cap(&cfg.vault.join("wiki/projets").join(&nom).join("etat.md"), 200_000)
            .unwrap_or_default();
        let (etat, etat_cls) = extrait_etat(&etat_md);
        // progression F depuis le cadrage raw
        let mut cadrage_txt = String::new();
        let cdir = cfg.vault.join("raw/projets").join(&nom).join("cadrage");
        if let Ok(rd) = std::fs::read_dir(&cdir) {
            let mut fs: Vec<PathBuf> = rd.flatten().map(|e| e.path()).collect();
            fs.sort();
            for f in fs {
                if f.extension().and_then(|x| x.to_str()) == Some("md") {
                    if let Some(t) = read_lossy_cap(&f, 500_000) {
                        cadrage_txt.push_str(&t);
                        cadrage_txt.push('\n');
                    }
                }
            }
        }
        // plan le plus récent
        let mut plan_txt = String::new();
        let pdir = cfg.vault.join("wiki/projets").join(&nom);
        if let Ok(rd) = std::fs::read_dir(&pdir) {
            let mut plans: Vec<PathBuf> = rd
                .flatten()
                .map(|e| e.path())
                .filter(|p| {
                    p.file_name()
                        .and_then(|n| n.to_str())
                        .map(|n| n.starts_with("plan-v") && n.ends_with(".md"))
                        .unwrap_or(false)
                })
                .collect();
            plans.sort();
            if let Some(p) = plans.last() {
                plan_txt = read_lossy_cap(p, 200_000).unwrap_or_default();
            }
        }
        let (progression, prog_sub) = extrait_progression(&cadrage_txt, &plan_txt);
        let repo = {
            let p = cfg.projets_root.join(&nom);
            if p.is_dir() {
                Some(p)
            } else {
                None
            }
        };
        let mut livrables = Vec::new();
        let ldir = cfg.vault.join("raw/projets").join(&nom);
        walk_livrables(&ldir, &ldir, &mut livrables, 0);
        livrables.sort_by(|a, b| b.mtime_s.cmp(&a.mtime_s));
        livrables.truncate(200);
        out.push(Projet {
            nom,
            etat,
            etat_cls: etat_cls.to_string(),
            progression,
            prog_sub,
            repo,
            livrables,
        });
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn livrables_projet_tri_tronque_et_repo_projet() {
        // retour de goût n°1 : helpers extraits de scan_projets, utilisés par fd_fichiers
        // sans scan_projets complet et sans mutex global.
        let cfg = cfg_from_env();
        assert!(!projet_existe(&cfg, "projet-qui-nexiste-pas-xyz-123"));
        assert!(repo_projet(&cfg, "projet-qui-nexiste-pas-xyz-123").is_none());
        if cfg.vault.join("raw/projets/factory-dashboard").is_dir() {
            assert!(projet_existe(&cfg, "factory-dashboard"));
            let livs = livrables_projet(&cfg, "factory-dashboard");
            assert!(!livs.is_empty(), "livrables du projet courant (raw/projets/factory-dashboard)");
            assert!(livs.len() <= 200, "tronqué à 200");
            for w in livs.windows(2) {
                assert!(w[0].mtime_s >= w[1].mtime_s, "tri mtime desc");
            }
        }
        if cfg.projets_root.join("factory-dashboard").is_dir() {
            let repo = repo_projet(&cfg, "factory-dashboard").expect("repo résolu");
            assert!(repo.is_dir());
        }
    }

    #[test]
    fn iso_8601() {
        assert_eq!(
            iso8601_to_ms("2026-11-26T13:29:48.537000+00:00"),
            Some(1795699788537)
        );
        assert_eq!(iso8601_to_ms("1970-01-01T00:00:00Z"), Some(0));
        assert_eq!(iso8601_to_ms("2026-12-06T21:36:00+01:00"), Some(iso8601_to_ms("2026-12-06T20:36:00Z").unwrap()));
        assert_eq!(iso8601_to_ms("pas une date"), None);
        assert_eq!(iso8601_to_ms("2026-13-01T00:00:00Z"), None);
    }

    #[test]
    fn git_date_roundtrip() {
        let ms = iso8601_to_ms("2026-12-06T20:36:00Z").unwrap();
        assert_eq!(ms_to_git_date(ms), "2026-12-06 20:36:00 +0000");
        assert_eq!(ms_to_git_date(0), "1970-01-01 00:00:00 +0000");
    }

    #[test]
    fn regle_max_action_result_exclu() {
        let txt = r#"{"payload":{"method":"turn/start","usage":{"inputTokens":100,"outputTokens":10,"totalTokens":110}}}
{"payload":{"method":"turn/end","result":{"action_result":{"usage":{"inputTokens":999999,"outputTokens":9,"totalTokens":999999}},"usage":{"inputTokens":200,"outputTokens":20,"totalTokens":220}}}}
{"payload":{"method":"turn/start","usage":{"input_tokens":50,"output_tokens":5,"total_tokens":55}}}"#;
        let agg = scan_texte(txt, true);
        assert_eq!(agg.tok_in, 200); // MAX, jamais la somme (100+200+50 ni 999999)
        assert_eq!(agg.tok_out, 20);
        assert_eq!(agg.tok_tot, 220); // action_result exclu
        assert_eq!(agg.loops, 2); // 2 turn/start
    }

    #[test]
    fn goal_detecte() {
        let txt = r#"{"type":"tool_result","name":"create_goal","input":{"objective":"Publier v1.1","token_budget":100000},"result":{"goal":{"goal_id":"g1","objective":"Publier v1.1","status":"active","created_at":1796500000,"updated_at":1796500001},"remaining_tokens":58000}}"#;
        let agg = scan_texte(txt, false);
        assert!(agg.goal_json.is_some());
        assert_eq!(agg.budget, Some(100000));
        assert_eq!(agg.remaining, Some(58000));
        let g = parse(agg.goal_json.as_ref().unwrap()).unwrap();
        assert_eq!(g.get("objective").unwrap().as_str().unwrap(), "Publier v1.1");
    }

    #[test]
    fn extrait_etat_progression() {
        let (e, cls) = extrait_etat("## Livraison v1 — **vérifié PASS** le 2026-12-01");
        assert_eq!(e, "vérifié PASS");
        assert_eq!(cls, "ok");
        let (e2, _) = extrait_etat("## Publication v1.0 — 2026-12-01");
        assert_eq!(e2, "v1.0 publiée");
        let (p, s) = extrait_progression("Éléments F1..F20 validés", "plan-v1 — étape 3/9");
        assert_eq!(p, "F1..F20");
        assert_eq!(s, "étape 3/9");
    }

    #[test]
    fn scan_reel_si_present() {
        // canari : si la machine a ~/.vibe, le scan tourne et reste < 8 s (SC-003)
        let cfg = cfg_from_env();
        if !cfg.unified.is_dir() {
            return; // hors machine Vibe : skip
        }
        let t0 = std::time::Instant::now();
        let mut cache = ScanCache::load(&cfg.cache_file);
        let sessions = scan_sessions(&cfg, &mut cache);
        let projets = scan_projets(&cfg);
        let dur = t0.elapsed();
        assert!(dur.as_secs() < 8, "scan froid trop lent: {dur:?}");
        assert!(!projets.is_empty(), "au moins factory-dashboard dans le vault");
        let fd = projets.iter().find(|p| p.nom == "factory-dashboard").unwrap();
        assert!(fd.repo.is_some(), "repo local résolu pour factory-dashboard");
        assert!(sessions.iter().all(|s| s.projet.len() <= 120));
        println!(
            "scan: {} sessions factory, {} projets en {:?}",
            sessions.len(),
            projets.len(),
            dur
        );
        // re-scan chaud via cache : rapide
        let t1 = std::time::Instant::now();
        let mut cache2 = ScanCache::load(&cfg.cache_file);
        let _ = scan_sessions(&cfg, &mut cache2);
        println!("rescan cache: {:?}", t1.elapsed());
    }
}
