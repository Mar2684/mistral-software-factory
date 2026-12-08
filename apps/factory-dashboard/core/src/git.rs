//! Lot 4 — Git en LECTURE seule via CLI externe `git` (PAS de crate git2 — décision cadrage F15).
//!
//! Toutes les commandes spawnes passent par `run_git` qui pose CREATE_NO_WINDOW (0x0800_0000)
//! sous Windows : depuis un exe GUI (subsystem windows), tout spawn console ouvrirait une
//! fenêtre terminal fantôme (fiche [[tauri-win-gui-spawn-git-sans-console-cache-scan]]).
//!
//! Lecture seule absolue (F16) : uniquement log / for-each-ref / rev-list / rev-parse /
//! symbolic-ref / status --porcelain / remote get-url / diff-tree. Aucune écriture.

use std::path::{Path, PathBuf};
use std::process::Command;

#[cfg(windows)]
pub fn hide_window(cmd: &mut Command) -> &mut Command {
    use std::os::windows::process::CommandExt;
    cmd.creation_flags(0x0800_0000) // CREATE_NO_WINDOW
}

#[cfg(not(windows))]
pub fn hide_window(cmd: &mut Command) -> &mut Command {
    cmd
}

/// Spawn `git -C <repo> <args>` sans fenêtre console, sortie stdout en String.
pub fn run_git(repo: &Path, args: &[&str]) -> Result<String, String> {
    let mut cmd = Command::new("git");
    cmd.arg("-C").arg(repo).args(args);
    hide_window(&mut cmd);
    let out = cmd.output().map_err(|e| format!("spawn git impossible: {e}"))?;
    if !out.status.success() {
        let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
        return Err(if err.is_empty() {
            format!("git {:?} a échoué (exit {:?})", args.first(), out.status.code())
        } else {
            err
        });
    }
    Ok(String::from_utf8_lossy(&out.stdout).into_owned())
}

#[derive(Debug, Clone)]
pub struct CommitG {
    pub hash: String,
    pub parents: Vec<String>,
    pub auteur: String,
    pub date: String, // ISO 8601 (%aI)
    pub sujet: String,
    pub branches: Vec<String>, // branches locales pointant sur ce commit (décoration)
    pub tags: Vec<String>,
}

impl CommitG {
    pub fn merge(&self) -> bool {
        self.parents.len() > 1
    }
    pub fn court(&self) -> &str {
        &self.hash[..self.hash.len().min(7)]
    }
}

#[derive(Debug, Clone)]
pub struct Branche {
    pub nom: String,
    pub courante: bool,
}

#[derive(Debug, Clone)]
pub struct Tag {
    pub nom: String,
    pub hash: String,
    pub date: String,
}

#[derive(Debug, Clone)]
pub struct FichierStat {
    pub statut: String, // A / M / D / R...
    pub path: String,
    pub add: u64,
    pub del: u64,
}

const SEP: &str = "\u{1f}";
const END: &str = "\u{1e}";

fn parse_log_line(line: &str) -> Option<CommitG> {
    let line = line.trim_end_matches(END).trim_end_matches(['\n', '\r']);
    let parts: Vec<&str> = line.split(SEP).collect();
    if parts.len() < 6 {
        return None;
    }
    let hash = parts[0].trim().to_string();
    if hash.is_empty() {
        return None;
    }
    let parents: Vec<String> = parts[1]
        .split(' ')
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .collect();
    let mut branches = Vec::new();
    let mut tags = Vec::new();
    let deco = parts[5].trim().trim_start_matches('(').trim_end_matches(')');
    if !deco.is_empty() {
        for d in deco.split(',') {
            let d = d.trim();
            if let Some(rest) = d.strip_prefix("HEAD -> ") {
                branches.push(rest.trim().to_string());
            } else if let Some(t) = d.strip_prefix("tag: ") {
                tags.push(t.trim().to_string());
            } else if d != "HEAD" && !d.is_empty() {
                branches.push(d.to_string());
            }
        }
    }
    Some(CommitG {
        hash,
        parents,
        auteur: parts[2].to_string(),
        date: parts[3].to_string(),
        sujet: parts[4].to_string(),
        branches,
        tags,
    })
}

fn log_args(limit: usize, all: bool) -> Vec<String> {
    let mut a = vec!["log".to_string()];
    if all {
        a.push("--all".to_string());
    }
    a.push("--topo-order".to_string());
    a.push("--decorate=short".to_string());
    a.push(format!("-n{limit}"));
    a.push(format!("--pretty=format:%H{SEP}%P{SEP}%an{SEP}%aI{SEP}%s{SEP}%d{END}"));
    a
}

/// `git log --all --topo-order` : commits avec parents (graphe) + décorations (branches/tags).
pub fn log_all(repo: &Path, limit: usize) -> Vec<CommitG> {
    let args = log_args(limit, true);
    let arg_refs: Vec<&str> = args.iter().map(|s| s.as_str()).collect();
    match run_git(repo, &arg_refs) {
        Ok(out) => out
            .split(END)
            .filter_map(|l| parse_log_line(l.trim_end_matches(['\n', '\r'])))
            .collect(),
        Err(_) => Vec::new(),
    }
}

/// Dernier commit de la branche courante.
pub fn dernier_commit(repo: &Path) -> Option<CommitG> {
    let args = log_args(1, false);
    let arg_refs: Vec<&str> = args.iter().map(|s| s.as_str()).collect();
    run_git(repo, &arg_refs)
        .ok()
        .and_then(|out| out.split(END).filter_map(|l| parse_log_line(l.trim_end_matches(['\n', '\r']))).next())
}

pub fn branche_courante(repo: &Path) -> String {
    run_git(repo, &["symbolic-ref", "--short", "HEAD"])
        .or_else(|_| run_git(repo, &["rev-parse", "--abbrev-ref", "HEAD"]))
        .map(|s| s.trim().to_string())
        .unwrap_or_else(|_| "HEAD".to_string())
}

pub fn branches(repo: &Path) -> Vec<Branche> {
    let courante = branche_courante(repo);
    let out = match run_git(
        repo,
        &["for-each-ref", "refs/heads", "--format=%(refname:short)"],
    ) {
        Ok(o) => o,
        Err(_) => return Vec::new(),
    };
    out.lines()
        .map(|l| l.trim())
        .filter(|l| !l.is_empty())
        .map(|nom| Branche {
            nom: nom.to_string(),
            courante: nom == courante,
        })
        .collect()
}

pub fn tags(repo: &Path) -> Vec<Tag> {
    let out = match run_git(
        repo,
        &[
            "for-each-ref",
            "refs/tags",
            "--sort=-creatordate",
            "--format=%(refname:short)\u{1f}%(objectname:short)\u{1f}%(creatordate:iso)",
        ],
    ) {
        Ok(o) => o,
        Err(_) => return Vec::new(),
    };
    out.lines()
        .filter_map(|l| {
            let p: Vec<&str> = l.split('\u{1f}').collect();
            if p.len() >= 3 {
                Some(Tag {
                    nom: p[0].to_string(),
                    hash: p[1].to_string(),
                    date: p[2].to_string(),
                })
            } else {
                None
            }
        })
        .collect()
}

/// Nombre de commits depuis une date (KPI « Commits 7 j »).
pub fn commits_since_count(repo: &Path, since_iso: &str) -> u64 {
    run_git(repo, &["rev-list", "--all", "--count", &format!("--since={since_iso}")])
        .ok()
        .and_then(|o| o.trim().parse::<u64>().ok())
        .unwrap_or(0)
}

pub fn count_commits(repo: &Path) -> u64 {
    run_git(repo, &["rev-list", "--all", "--count"])
        .ok()
        .and_then(|o| o.trim().parse::<u64>().ok())
        .unwrap_or(0)
}

/// Fichiers modifiés non commités (count) — `git status --porcelain`, lecture seule.
pub fn status_count(repo: &Path) -> usize {
    run_git(repo, &["status", "--porcelain"])
        .map(|o| o.lines().filter(|l| !l.trim().is_empty()).count())
        .unwrap_or(0)
}

pub fn remote_url(repo: &Path) -> Option<String> {
    run_git(repo, &["remote", "get-url", "origin"])
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

/// (ahead, behind) vs origin/<branche> — None si pas de remote.
pub fn ahead_behind(repo: &Path, branche: &str) -> Option<(u64, u64)> {
    let spec = format!("origin/{branche}...{branche}");
    let out = run_git(repo, &["rev-list", "--left-right", "--count", &spec]).ok()?;
    let mut it = out.split_whitespace();
    let a = it.next()?.parse::<u64>().ok()?;
    let b = it.next()?.parse::<u64>().ok()?;
    Some((a, b))
}

/// Fichiers A/M/D d'un commit (merge → diff contre le 1er parent).
pub fn fichiers_commit(repo: &Path, hash: &str) -> Vec<FichierStat> {
    let ns = run_git(
        repo,
        &[
            "diff-tree",
            "--root",
            "--no-commit-id",
            "-r",
            "-m",
            "--first-parent",
            "--name-status",
            hash,
        ],
    )
    .unwrap_or_default();
    let num = run_git(
        repo,
        &[
            "diff-tree",
            "--root",
            "--no-commit-id",
            "-r",
            "-m",
            "--first-parent",
            "--numstat",
            hash,
        ],
    )
    .unwrap_or_default();
    let mut stats: Vec<FichierStat> = Vec::new();
    for line in ns.lines() {
        let p: Vec<&str> = line.split('\t').collect();
        if p.len() < 2 {
            continue;
        }
        let statut = p[0].chars().next().unwrap_or('M').to_string();
        let path = p[p.len() - 1].to_string();
        stats.push(FichierStat {
            statut,
            path,
            add: 0,
            del: 0,
        });
    }
    for line in num.lines() {
        let p: Vec<&str> = line.split('\t').collect();
        if p.len() < 3 {
            continue;
        }
        let add = if p[0] == "-" { 0 } else { p[0].parse::<u64>().unwrap_or(0) };
        let del = if p[1] == "-" { 0 } else { p[1].parse::<u64>().unwrap_or(0) };
        let path = p[2].to_string();
        if let Some(f) = stats.iter_mut().find(|f| f.path == path) {
            f.add = add;
            f.del = del;
        } else {
            stats.push(FichierStat {
                statut: "M".to_string(),
                path,
                add,
                del,
            });
        }
    }
    stats
}

/// Diff patch d'un commit, tronqué à 400 Ko (merge → 1er parent).
pub fn diff_commit(repo: &Path, hash: &str) -> (String, bool) {
    match run_git(
        repo,
        &[
            "diff-tree",
            "--root",
            "--no-commit-id",
            "-r",
            "-p",
            "-m",
            "--first-parent",
            hash,
        ],
    ) {
        Ok(mut s) => {
            let tronque = s.len() > 400_000;
            if tronque {
                s.truncate(400_000);
                s.push_str("\n… [diff tronqué à 400 Ko]");
            }
            (s, tronque)
        }
        Err(_) => (String::new(), false),
    }
}

/// Arborescence des fichiers du repo (exclusions : .git, target, node_modules, dist), aplatie.
pub fn arbo_repo(repo: &Path) -> Vec<(String, u64)> {
    let mut out = Vec::new();
    walk(repo, repo, &mut out, 0);
    out.sort();
    out
}

fn walk(root: &Path, dir: &Path, out: &mut Vec<(String, u64)>, depth: usize) {
    if depth > 12 || out.len() > 4000 {
        return;
    }
    let rd = match std::fs::read_dir(dir) {
        Ok(r) => r,
        Err(_) => return,
    };
    for e in rd.flatten() {
        let name = e.file_name().to_string_lossy().into_owned();
        if name == ".git" || name == "target" || name == "node_modules" || name == "dist" {
            continue;
        }
        let p = e.path();
        let ft = match e.file_type() {
            Ok(t) => t,
            Err(_) => continue,
        };
        if ft.is_dir() {
            walk(root, &p, out, depth + 1);
        } else if ft.is_file() {
            let rel = pathdiff(root, &p);
            let len = e.metadata().map(|m| m.len()).unwrap_or(0);
            out.push((rel, len));
        }
    }
}

fn pathdiff(root: &Path, p: &Path) -> String {
    p.strip_prefix(root)
        .unwrap_or(p)
        .to_string_lossy()
        .replace('\\', "/")
}

/// Lit un fichier du repo (aperçu F9) — jamais d'écriture. Retourne (contenu, binaire, tronque).
pub fn lire_fichier_repo(repo: &Path, chemin: &str) -> Result<(String, bool, bool), String> {
    // garde-fou : pas de sortie du repo
    if chemin.contains("..") || chemin.starts_with('/') || chemin.starts_with('\\') {
        return Err("chemin hors du repo refusé".to_string());
    }
    let p: PathBuf = repo.join(chemin.replace('/', "\\"));
    let meta = std::fs::metadata(&p).map_err(|e| format!("lecture {chemin}: {e}"))?;
    if !meta.is_file() {
        return Err(format!("{chemin} n'est pas un fichier"));
    }
    let mut bytes = std::fs::read(&p).map_err(|e| format!("lecture {chemin}: {e}"))?;
    let tronque = bytes.len() > 2_000_000;
    if tronque {
        bytes.truncate(2_000_000);
    }
    let binaire = bytes.iter().take(8192).any(|&b| b == 0);
    let contenu = String::from_utf8_lossy(&bytes).into_owned();
    let contenu = if binaire {
        contenu.chars().take(200_000).collect::<String>()
    } else {
        contenu
    };
    Ok((contenu, binaire, tronque))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_decoration() {
        let c = parse_log_line("abc123\u{1f}def456 789\u{1f}Marius\u{1f}2026-12-06T21:36:00+01:00\u{1f}init x\u{1f} (HEAD -> dev, tag: v1.0, origin/main)\u{1e}").unwrap();
        assert_eq!(c.hash, "abc123");
        assert_eq!(c.parents, vec!["def456".to_string(), "789".to_string()]);
        assert!(c.merge());
        assert_eq!(c.branches, vec!["dev".to_string(), "origin/main".to_string()]);
        assert_eq!(c.tags, vec!["v1.0".to_string()]);
        assert_eq!(c.sujet, "init x");
    }

    #[test]
    fn parse_sans_deco() {
        let c = parse_log_line("abc\u{1f}\u{1f}A\u{1f}2026-01-01T00:00:00+00:00\u{1f}s\u{1f}\u{1e}").unwrap();
        assert!(!c.merge());
        assert!(c.branches.is_empty());
    }

    #[test]
    fn git_lecture_sur_ce_repo() {
        // le test tourne depuis le repo factory-dashboard lui-même
        let repo = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..");
        let repo = repo.canonicalize().unwrap();
        let br = branche_courante(&repo);
        assert!(!br.is_empty());
        let log = log_all(&repo, 50);
        assert!(!log.is_empty(), "le repo a des commits");
        let d = dernier_commit(&repo).unwrap();
        assert!(d.hash.len() >= 7);
        let _ = commits_since_count(&repo, "2026-01-01T00:00:00+00:00");
        let _ = status_count(&repo);
        // commit RACINE (pas de parent) : tous ses fichiers sont en A — ciblé explicitement,
        // sinon l'assertion dépend du contenu du HEAD (ex. un M casserait le test, cf. revue 2026-12-07)
        let racine = run_git(&repo, &["rev-list", "--max-parents=0", "HEAD"])
            .unwrap()
            .trim()
            .to_string();
        assert!(!racine.is_empty(), "un commit racine existe");
        let f = fichiers_commit(&repo, &racine);
        assert!(!f.is_empty(), "le commit racine a des fichiers en A");
        assert!(
            f.iter().all(|x| x.statut == "A"),
            "commit racine = que des A (obtenu: {:?})",
            f.iter().map(|x| x.statut.clone()).collect::<Vec<_>>()
        );
        let (diff, _) = diff_commit(&repo, &racine);
        assert!(diff.contains("@@") || diff.contains("diff --git"));
        let arbo = arbo_repo(&repo);
        assert!(arbo.iter().any(|(p, _)| p == "AGENTS.md"));
        let (contenu, bin, _) = lire_fichier_repo(&repo, "AGENTS.md").unwrap();
        assert!(!bin && contenu.contains("factory"));
        assert!(lire_fichier_repo(&repo, "../vault/x").is_err());
    }
}
