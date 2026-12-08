//! Payloads JSON des commandes Tauri (fd_*) — construits avec le mini-JSON std.
//! Tout est lecture seule (F16). Le cache disque et le cache GitHub 60 s sont partagés.

use crate::git::{self, CommitG};
use crate::github::{self, GhCache};
use crate::mini_json::Value;
use crate::scan::{self, Cfg, Projet, ScanCache, Session};
use std::path::Path;

pub struct ScanState {
    pub cfg: Cfg,
    pub cache: ScanCache,
}

impl ScanState {
    pub fn new() -> Self {
        let cfg = scan::cfg_from_env();
        let cache = ScanCache::load(&cfg.cache_file.clone());
        ScanState { cfg, cache }
    }
    pub fn flush(&mut self) {
        let path = self.cfg.cache_file.clone();
        self.cache.save(&path);
    }
}

pub struct GhState {
    pub cache: GhCache,
}

impl GhState {
    pub fn new() -> Self {
        GhState {
            cache: GhCache::new(),
        }
    }
}

const LIMITE_COMMITS: usize = 500;

// ---------------- helpers de sérialisation ----------------

fn v_str(s: impl Into<String>) -> Value {
    Value::Str(s.into())
}
fn v_u64(n: u64) -> Value {
    Value::num_u64(n)
}

fn session_json(s: &Session, now_ms: u64) -> Value {
    Value::obj(vec![
        ("sid", v_str(s.sid.clone())),
        ("sid_court", v_str(s.sid.chars().take(8).collect::<String>())),
        ("titre", v_str(s.titre.clone())),
        ("projet", v_str(s.projet.clone())),
        ("cwd", v_str(s.cwd.clone())),
        ("modele", v_str(s.modele.clone())),
        ("statut", v_str(s.statut.clone())),
        ("active", Value::Bool(s.active())),
        ("debut_ms", v_u64(s.debut_ms)),
        ("fin_ms", match s.fin_ms {
            Some(f) => v_u64(f),
            None => Value::Null,
        }),
        ("update_ms", v_u64(s.update_ms)),
        ("duree_s", v_u64(s.duree_s(now_ms))),
        ("tok_in", v_u64(s.tok_in)),
        ("tok_out", v_u64(s.tok_out)),
        ("tok_tot", v_u64(s.tok_tot)),
        ("loops", v_u64(s.loops)),
        (
            "goal",
            match &s.goal {
                Some(g) => Value::obj(vec![
                    ("objective", v_str(g.objective.clone())),
                    ("status", v_str(g.status.clone())),
                    ("goal_id", v_str(g.goal_id.clone())),
                    (
                        "budget",
                        g.budget.map(v_u64).unwrap_or(Value::Null),
                    ),
                    (
                        "remaining",
                        g.remaining.map(v_u64).unwrap_or(Value::Null),
                    ),
                ]),
                None => Value::Null,
            },
        ),
    ])
}

fn commit_json(c: &CommitG) -> Value {
    Value::obj(vec![
        ("hash", v_str(c.hash.clone())),
        ("court", v_str(c.court().to_string())),
        (
            "parents",
            Value::Arr(c.parents.iter().map(|p| v_str(p.clone())).collect()),
        ),
        ("auteur", v_str(c.auteur.clone())),
        ("date", v_str(c.date.clone())),
        ("sujet", v_str(c.sujet.clone())),
        (
            "branches",
            Value::Arr(c.branches.iter().map(|b| v_str(b.clone())).collect()),
        ),
        (
            "tags",
            Value::Arr(c.tags.iter().map(|t| v_str(t.clone())).collect()),
        ),
        ("merge", Value::Bool(c.merge())),
    ])
}

fn carte_projet(p: &Projet, sessions: &[Session], commits_7j: u64, now_ms: u64) -> Value {
    let repo = p.repo.as_ref();
    let (branche, dernier) = match repo {
        Some(r) => {
            let b = git::branche_courante(r);
            let d = git::dernier_commit(r).map(|c| {
                Value::obj(vec![
                    ("hash", v_str(c.court().to_string())),
                    ("sujet", v_str(c.sujet.clone())),
                    ("date", v_str(c.date.clone())),
                ])
            });
            (b, d)
        }
        None => (String::new(), None),
    };
    let sess: Vec<&Session> = sessions.iter().filter(|s| s.projet == p.nom).collect();
    let actives = sess.iter().filter(|s| s.active()).count() as u64;
    let sept_j = now_ms.saturating_sub(7 * 86_400_000);
    let tok_7j: u64 = sess
        .iter()
        .filter(|s| s.update_ms >= sept_j)
        .map(|s| s.tok_tot)
        .sum();
    Value::obj(vec![
        ("nom", v_str(p.nom.clone())),
        ("etat", v_str(p.etat.clone())),
        ("etat_cls", v_str(p.etat_cls.clone())),
        ("progression", v_str(p.progression.clone())),
        ("prog_sub", v_str(p.prog_sub.clone())),
        ("repo", Value::Bool(repo.is_some())),
        ("branche", v_str(branche)),
        (
            "dernier_commit",
            dernier.unwrap_or(Value::Null),
        ),
        ("sessions_actives", v_u64(actives)),
        ("tokens_7j", v_u64(tok_7j)),
        ("livrables", v_u64(p.livrables.len() as u64)),
        ("commits_7j", v_u64(commits_7j)),
    ])
}

fn commits_7j_repo(repo: &Path, now_ms: u64) -> u64 {
    let since = scan::ms_to_git_date(now_ms.saturating_sub(7 * 86_400_000));
    git::commits_since_count(repo, &since)
}

// ---------------- commandes ----------------

/// fd_vue_ensemble — F3 (6 KPI), F4 (sessions en cours), F5 (goals actifs), F6 (cartes projets).
pub fn vue_ensemble(st: &mut ScanState, gh: &mut GhState) -> Value {
    let now = st.cfg.now_ms;
    let sessions = scan::scan_sessions(&st.cfg, &mut st.cache);
    let projets = scan::scan_projets(&st.cfg);
    st.flush();

    let avec_repo = projets.iter().filter(|p| p.repo.is_some()).count() as u64;
    let actives: Vec<&Session> = sessions.iter().filter(|s| s.active()).collect();
    let goals: Vec<&Session> = sessions
        .iter()
        .filter(|s| s.goal.as_ref().map(|g| g.status == "active" || g.status == "paused" || g.status == "blocked").unwrap_or(false))
        .collect();
    let sept_j = now.saturating_sub(7 * 86_400_000);
    let commits_7j: u64 = projets
        .iter()
        .filter_map(|p| p.repo.as_ref())
        .map(|r| commits_7j_repo(r, now))
        .sum();
    let tokens_7j: u64 = sessions
        .iter()
        .filter(|s| s.update_ms >= sept_j)
        .map(|s| s.tok_tot)
        .sum();

    // dernière livraison = tag le plus récent des repos locaux
    let mut livraison: Option<(String, String, String)> = None; // (tag, projet, date)
    for p in &projets {
        if let Some(r) = &p.repo {
            if let Some(t) = git::tags(r).into_iter().next() {
                if livraison.as_ref().map(|(_, _, d)| t.date > *d).unwrap_or(true) {
                    livraison = Some((t.nom, p.nom.clone(), t.date));
                }
            }
        }
    }
    let _ = gh;

    let kpis = Value::obj(vec![
        ("projets", v_u64(projets.len() as u64)),
        ("projets_avec_repo", v_u64(avec_repo)),
        ("sessions_actives", v_u64(actives.len() as u64)),
        ("goals_actifs", v_u64(goals.len() as u64)),
        ("commits_7j", v_u64(commits_7j)),
        ("tokens_7j", v_u64(tokens_7j)),
        (
            "derniere_livraison",
            match &livraison {
                Some((tag, projet, date)) => Value::obj(vec![
                    ("tag", v_str(tag.clone())),
                    ("projet", v_str(projet.clone())),
                    ("date", v_str(date.clone())),
                ]),
                None => Value::Null,
            },
        ),
    ]);

    let sessions_json: Vec<Value> = actives.iter().map(|s| session_json(s, now)).collect();
    let goals_json: Vec<Value> = goals
        .iter()
        .map(|s| {
            let g = s.goal.as_ref().unwrap();
            let pct = match (g.budget, g.remaining) {
                (Some(b), Some(r)) if b > 0 => Some(((b - r.min(b)) * 100 / b) as u64),
                _ => None,
            };
            Value::obj(vec![
                ("projet", v_str(s.projet.clone())),
                ("sid", v_str(s.sid.chars().take(8).collect::<String>())),
                ("objectif", v_str(g.objective.clone())),
                ("statut", v_str(g.status.clone())),
                ("tokens", v_u64(s.tok_tot)),
                ("budget", g.budget.map(v_u64).unwrap_or(Value::Null)),
                ("remaining", g.remaining.map(v_u64).unwrap_or(Value::Null)),
                ("pct", pct.map(v_u64).unwrap_or(Value::Null)),
            ])
        })
        .collect();
    let cartes: Vec<Value> = projets
        .iter()
        .map(|p| {
            let c7 = p.repo.as_ref().map(|r| commits_7j_repo(r, now)).unwrap_or(0);
            carte_projet(p, &sessions, c7, now)
        })
        .collect();

    Value::obj(vec![
        ("maj_ms", v_u64(now)),
        ("kpis", kpis),
        ("sessions_actives", Value::Arr(sessions_json)),
        ("goals", Value::Arr(goals_json)),
        ("projets", Value::Arr(cartes)),
    ])
}

/// fd_sessions — F7 : sessions factory uniquement, triées par update desc.
pub fn sessions(st: &mut ScanState) -> Value {
    let now = st.cfg.now_ms;
    let ss = scan::scan_sessions(&st.cfg, &mut st.cache);
    st.flush();
    let arr: Vec<Value> = ss.iter().map(|s| session_json(s, now)).collect();
    Value::obj(vec![("maj_ms", v_u64(now)), ("sessions", Value::Arr(arr))])
}

/// fd_projets — F8 : cartes détaillées (git + GitHub PR/checks + livrables + stats fichiers).
pub fn projets(st: &mut ScanState, gh: &mut GhState) -> Value {
    let now = st.cfg.now_ms;
    let ss = scan::scan_sessions(&st.cfg, &mut st.cache);
    let ps = scan::scan_projets(&st.cfg);
    st.flush();
    let now_s = github::now_s();
    let mut cartes = Vec::new();
    for p in &ps {
        let mut carte = match p.repo.as_ref() {
            Some(_) => carte_projet(p, &ss, 0, now),
            None => carte_projet(p, &ss, 0, now),
        };
        // enrichissements
        let mut extra: Vec<(&'static str, Value)> = Vec::new();
        if let Some(repo) = &p.repo {
            let branches: Vec<Value> = git::branches(repo)
                .iter()
                .map(|b| {
                    Value::obj(vec![
                        ("nom", v_str(b.nom.clone())),
                        ("courante", Value::Bool(b.courante)),
                    ])
                })
                .collect();
            extra.push(("branches", Value::Arr(branches)));
            let tags: Vec<Value> = git::tags(repo)
                .iter()
                .map(|t| {
                    Value::obj(vec![
                        ("nom", v_str(t.nom.clone())),
                        ("date", v_str(t.date.clone())),
                    ])
                })
                .collect();
            extra.push(("tags", Value::Arr(tags)));
            let recents: Vec<Value> = git::log_all(repo, 3).iter().map(commit_json).collect();
            extra.push(("commits_recents", Value::Arr(recents)));
            extra.push(("fichiers_modifies", v_u64(git::status_count(repo) as u64)));
            let remote = git::remote_url(repo);
            let or_name = remote
                .as_ref()
                .and_then(|r| github::github_owner_repo(r))
                .map(|(o, r)| format!("{o}/{r}"));
            extra.push((
                "remote",
                remote.clone().map(v_str).unwrap_or(Value::Null),
            ));
            // synchro origin
            let br = git::branche_courante(repo);
            let synchro = git::ahead_behind(repo, &br).map(|(a, b)| {
                Value::obj(vec![
                    ("ahead", v_u64(a)),
                    ("behind", v_u64(b)),
                    (
                        "label",
                        v_str(if a == 0 && b == 0 {
                            "à jour".to_string()
                        } else if b == 0 {
                            format!("en avance de {a}")
                        } else if a == 0 {
                            format!("en retard de {b}")
                        } else {
                            format!("+{a} / -{b}")
                        }),
                    ),
                ])
            });
            extra.push(("synchro", synchro.unwrap_or(Value::Null)));
            // GitHub (F20) : uniquement si remote GitHub
            let gh_json = match &or_name {
                Some(or) => {
                    let prs = github::pr_ouvertes(or, &mut gh.cache, now_s).unwrap_or_default();
                    let dernier = git::dernier_commit(repo);
                    let checks = dernier
                        .as_ref()
                        .and_then(|d| github::checks_sha(or, &d.hash, &mut gh.cache, now_s));
                    let (en_cours, echec) = checks
                        .as_ref()
                        .map(|(_, runs)| github::agregat_checks(runs))
                        .unwrap_or((0, 0));
                    Value::obj(vec![
                        (
                            "prs",
                            Value::Arr(
                                prs.iter()
                                    .map(|p| {
                                        Value::obj(vec![
                                            ("number", v_u64(p.number)),
                                            ("title", v_str(p.title.clone())),
                                            ("user", v_str(p.user.clone())),
                                            ("branche", v_str(p.branche.clone())),
                                            ("sha", v_str(p.sha.clone())),
                                        ])
                                    })
                                    .collect(),
                            ),
                        ),
                        (
                            "checks",
                            Value::obj(vec![
                                (
                                    "total",
                                    v_u64(checks.as_ref().map(|c| c.0).unwrap_or(0)),
                                ),
                                ("en_cours", v_u64(en_cours)),
                                ("echec", v_u64(echec)),
                            ]),
                        ),
                    ])
                }
                None => Value::Null, // pas de remote GitHub → état local seul, 0 requête réseau
            };
            extra.push(("github", gh_json));
            // stats fichiers repo
            let arbo = git::arbo_repo(repo);
            let mut counts: std::collections::HashMap<String, u64> = std::collections::HashMap::new();
            for (path, _) in &arbo {
                let ext = Path::new(path)
                    .extension()
                    .and_then(|e| e.to_str())
                    .unwrap_or("(sans)")
                    .to_lowercase();
                *counts.entry(ext).or_insert(0) += 1;
            }
            let mut exts: Vec<(String, u64)> = counts.into_iter().collect();
            exts.sort_by(|a, b| b.1.cmp(&a.1));
            let par_ext: Vec<(String, Value)> = exts
                .into_iter()
                .map(|(e, n)| (e, v_u64(n)))
                .collect();
            extra.push((
                "stats_fichiers",
                Value::obj(vec![
                    ("total", v_u64(arbo.len() as u64)),
                    ("par_ext", Value::Obj(par_ext.into_iter().map(|(k, v)| (k, v)).collect())),
                ]),
            ));
        }
        // livrables détaillés
        let livs: Vec<Value> = p
            .livrables
            .iter()
            .map(|l| {
                Value::obj(vec![
                    ("chemin", v_str(l.chemin.clone())),
                    ("kind", v_str(l.kind.clone())),
                    ("taille", v_u64(l.taille)),
                    ("mtime_s", v_u64(l.mtime_s)),
                ])
            })
            .collect();
        extra.push(("livrables_detail", Value::Arr(livs)));
        // merge extra into carte obj
        if let Value::Obj(ref mut members) = carte {
            for (k, v) in extra {
                members.push((k.to_string(), v));
            }
        }
        cartes.push(carte);
    }
    Value::obj(vec![("maj_ms", v_u64(now)), ("projets", Value::Arr(cartes))])
}

/// fd_fichiers — F9 : arbo repo + livrables vault du projet.
/// Retour de goût n°1 (R5) : UNIQUEMENT livrables_projet + arbo_repo, sans scan_projets
/// complet (scan_projets lit etat.md/cadrages/plans de TOUS les projets à chaque appel).
pub fn fichiers(st: &mut ScanState, projet: &str) -> Result<Value, String> {
    if !scan::projet_existe(&st.cfg, projet) {
        return Err(format!("projet inconnu: {projet}"));
    }
    let repo = scan::repo_projet(&st.cfg, projet)
        .ok_or_else(|| format!("pas de repo local pour {projet} (F19)"))?;
    let arbo: Vec<Value> = git::arbo_repo(&repo)
        .iter()
        .map(|(path, len)| Value::obj(vec![("path", v_str(path.clone())), ("taille", v_u64(*len))]))
        .collect();
    let livs: Vec<Value> = scan::livrables_projet(&st.cfg, projet)
        .iter()
        .map(|l| {
            Value::obj(vec![
                ("chemin", v_str(l.chemin.clone())),
                ("kind", v_str(l.kind.clone())),
                ("taille", v_u64(l.taille)),
                ("mtime_s", v_u64(l.mtime_s)),
            ])
        })
        .collect();
    Ok(Value::obj(vec![
        ("projet", v_str(projet)),
        ("repo", v_str(repo.to_string_lossy().into_owned())),
        ("arbo", Value::Arr(arbo)),
        ("livrables", Value::Arr(livs)),
    ]))
}

/// fd_contenu_fichier — F9 : aperçu (md rendu côté front, autres en brut tronqué).
pub fn contenu_fichier(st: &mut ScanState, projet: &str, chemin: &str) -> Result<Value, String> {
    let p = scan::scan_projets(&st.cfg)
        .into_iter()
        .find(|p| p.nom == projet)
        .ok_or_else(|| format!("projet inconnu: {projet}"))?;
    let repo = p.repo.clone().ok_or_else(|| format!("pas de repo local pour {projet}"))?;
    let (contenu, binaire, tronque) = git::lire_fichier_repo(&repo, chemin)?;
    let taille = contenu.len() as u64;
    Ok(Value::obj(vec![
        ("projet", v_str(projet)),
        ("chemin", v_str(chemin)),
        ("contenu", v_str(contenu)),
        ("binaire", Value::Bool(binaire)),
        ("tronque", Value::Bool(tronque)),
        ("taille", v_u64(taille)),
    ]))
}

/// fd_git — F10 : graphe horizontal (branches = lignes, commits = points, merges = courbes).
pub fn git_vue(st: &mut ScanState, projet: &str) -> Result<Value, String> {
    let p = scan::scan_projets(&st.cfg)
        .into_iter()
        .find(|p| p.nom == projet)
        .ok_or_else(|| format!("projet inconnu: {projet}"))?;
    let repo = p.repo.clone().ok_or_else(|| format!("pas de repo local pour {projet} (F19)"))?;
    let courante = git::branche_courante(&repo);
    let branches: Vec<Value> = git::branches(&repo)
        .iter()
        .map(|b| {
            Value::obj(vec![
                ("nom", v_str(b.nom.clone())),
                ("courante", Value::Bool(b.courante)),
            ])
        })
        .collect();
    let commits: Vec<Value> = git::log_all(&repo, LIMITE_COMMITS).iter().map(commit_json).collect();
    let tags: Vec<Value> = git::tags(&repo)
        .iter()
        .map(|t| {
            Value::obj(vec![
                ("nom", v_str(t.nom.clone())),
                ("hash", v_str(t.hash.clone())),
                ("date", v_str(t.date.clone())),
            ])
        })
        .collect();
    let remote = git::remote_url(&repo);
    let synchro = git::ahead_behind(&repo, &courante).map(|(a, b)| {
        Value::obj(vec![
            ("ahead", v_u64(a)),
            ("behind", v_u64(b)),
            (
                "label",
                v_str(if a == 0 && b == 0 {
                    "à jour".to_string()
                } else if b == 0 {
                    format!("en avance de {a}")
                } else if a == 0 {
                    format!("en retard de {b}")
                } else {
                    format!("+{a} / -{b}")
                }),
            ),
        ])
    });
    let dernier = git::dernier_commit(&repo).map(|c| {
        Value::obj(vec![
            ("hash", v_str(c.court().to_string())),
            ("sujet", v_str(c.sujet.clone())),
            ("date", v_str(c.date.clone())),
        ])
    });
    Ok(Value::obj(vec![
        ("projet", v_str(projet)),
        ("repo", v_str(repo.to_string_lossy().into_owned())),
        ("branche_courante", v_str(courante)),
        ("branches", Value::Arr(branches)),
        ("commits", Value::Arr(commits)),
        ("tags", Value::Arr(tags)),
        ("fichiers_modifies", v_u64(git::status_count(&repo) as u64)),
        ("remote", remote.map(v_str).unwrap_or(Value::Null)),
        ("synchro", synchro.unwrap_or(Value::Null)),
        ("dernier_commit", dernier.unwrap_or(Value::Null)),
    ]))
}

/// fd_commit — F10 : détail commit (meta, fichiers A/M/D, diff).
pub fn commit_detail(st: &mut ScanState, projet: &str, hash: &str) -> Result<Value, String> {
    if !hash.chars().all(|c| c.is_ascii_hexdigit()) || hash.len() < 4 || hash.len() > 64 {
        return Err(format!("hash invalide: {hash}"));
    }
    let p = scan::scan_projets(&st.cfg)
        .into_iter()
        .find(|p| p.nom == projet)
        .ok_or_else(|| format!("projet inconnu: {projet}"))?;
    let repo = p.repo.clone().ok_or_else(|| format!("pas de repo local pour {projet}"))?;
    let log = git::log_all(&repo, LIMITE_COMMITS);
    let c = log
        .iter()
        .find(|c| c.hash.starts_with(hash) || hash.starts_with(&c.hash))
        .ok_or_else(|| format!("commit introuvable: {hash}"))?;
    let fichiers: Vec<Value> = git::fichiers_commit(&repo, &c.hash)
        .iter()
        .map(|f| {
            Value::obj(vec![
                ("statut", v_str(f.statut.clone())),
                ("path", v_str(f.path.clone())),
                ("add", v_u64(f.add)),
                ("del", v_u64(f.del)),
            ])
        })
        .collect();
    let (diff, tronque) = git::diff_commit(&repo, &c.hash);
    Ok(Value::obj(vec![
        ("projet", v_str(projet)),
        ("commit", commit_json(c)),
        ("fichiers", Value::Arr(fichiers)),
        ("diff", v_str(diff)),
        ("diff_tronque", Value::Bool(tronque)),
    ]))
}

/// fd_couts — F11 : barres tokens 7 derniers jours + tableau par projet (règle MAX, pas d'€).
pub fn couts(st: &mut ScanState) -> Value {
    let now = st.cfg.now_ms;
    let ss = scan::scan_sessions(&st.cfg, &mut st.cache);
    st.flush();
    // barres : jour (update_ms) des 7 derniers jours
    let jour_ms = 86_400_000u64;
    let today_start = now - (now % jour_ms);
    let mut bars: Vec<Value> = Vec::new();
    let mut total_7j = 0u64;
    for d in (0..7).rev() {
        let start = today_start - d * jour_ms;
        let end = start + jour_ms;
        let tokens: u64 = ss
            .iter()
            .filter(|s| s.update_ms >= start && s.update_ms < end)
            .map(|s| s.tok_tot)
            .sum();
        total_7j += tokens;
        let (_y, m, day) = {
            let secs = (start / 1000) as i64;
            let days = secs.div_euclid(86400);
            let (y, m, d) = civil_pub(days);
            (y, m, d)
        };
        bars.push(Value::obj(vec![
            ("label", v_str(format!("{day:02}/{m:02}"))),
            ("tokens", v_u64(tokens)),
            ("ms", v_u64(start)),
        ]));
    }
    // tableau par projet
    let mut par_projet: std::collections::HashMap<String, (u64, u64, u64)> = std::collections::HashMap::new();
    let sept_j = now.saturating_sub(7 * jour_ms);
    for s in &ss {
        let e = par_projet.entry(s.projet.clone()).or_insert((0, 0, 0));
        e.1 += s.tok_tot; // total
        if s.update_ms >= sept_j {
            e.0 += s.tok_tot; // 7 j
            e.2 += 1; // sessions 7 j
        }
    }
    let mut rows: Vec<(String, (u64, u64, u64))> = par_projet.into_iter().collect();
    rows.sort_by(|a, b| b.1 .0.cmp(&a.1 .0));
    let table: Vec<Value> = rows
        .iter()
        .map(|(nom, (t7, tt, n7))| {
            let part = if total_7j > 0 {
                (*t7 as f64 * 1000.0 / total_7j as f64).round() / 10.0
            } else {
                0.0
            };
            Value::obj(vec![
                ("projet", v_str(nom.clone())),
                ("tokens_7j", v_u64(*t7)),
                ("tokens_total", v_u64(*tt)),
                ("sessions_7j", v_u64(*n7)),
                ("part", v_str(format!("{part:.1} %"))),
            ])
        })
        .collect();
    Value::obj(vec![
        ("maj_ms", v_u64(now)),
        ("total_7j", v_u64(total_7j)),
        ("bars", Value::Arr(bars)),
        ("table", Value::Arr(table)),
        ("regle", v_str("MAX des compteurs cumulatifs, jamais la somme, action_result exclu — pas d'€")),
    ])
}

fn civil_pub(days: i64) -> (i64, u32, u32) {
    // civil_from_days est privé dans scan ; copie locale (Hinnant)
    let z = days + 719468;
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

/// fd_detail — F12 : page détail projet (6 sous-onglets alimentés ici).
pub fn detail_projet(st: &mut ScanState, gh: &mut GhState, projet: &str) -> Result<Value, String> {
    let now = st.cfg.now_ms;
    let vault = st.cfg.vault.clone();
    let ps = scan::scan_projets(&st.cfg);
    let p = ps.iter().find(|p| p.nom == projet).ok_or_else(|| format!("projet inconnu: {projet}"))?;
    let ss = scan::scan_sessions(&st.cfg, &mut st.cache);
    st.flush();
    let _ = gh;

    let sess_projet: Vec<&Session> = ss.iter().filter(|s| s.projet == projet).collect();
    let sept_j = now.saturating_sub(7 * 86_400_000);
    let tok_7j: u64 = sess_projet.iter().filter(|s| s.update_ms >= sept_j).map(|s| s.tok_tot).sum();
    let tok_total: u64 = sess_projet.iter().map(|s| s.tok_tot).sum();
    let duree: u64 = sess_projet.iter().map(|s| s.duree_s(now)).sum();

    let mut kpis_extra: Vec<(&'static str, Value)> = Vec::new();
    let mut historique: Vec<Value> = Vec::new();
    let mut branches_n = 0u64;
    let mut commits_total = 0u64;
    let mut commits_7j = 0u64;
    let mut fichiers_repo = 0u64;
    if let Some(repo) = &p.repo {
        branches_n = git::branches(repo).len() as u64;
        commits_total = git::count_commits(repo);
        commits_7j = commits_7j_repo(repo, now);
        fichiers_repo = git::arbo_repo(repo).len() as u64;
        // historique : commits récents + livrables
        for c in git::log_all(repo, 30) {
            let ms = scan::iso8601_to_ms(&c.date).unwrap_or(0);
            historique.push(Value::obj(vec![
                ("ms", v_u64(ms)),
                ("type", v_str("git")),
                ("texte", v_str(format!("Commit {} — {}", c.court(), c.sujet))),
                ("detail", v_str(c.hash.clone())),
            ]));
        }
    }
    for l in &p.livrables {
        if l.mtime_s > 0 {
            historique.push(Value::obj(vec![
                ("ms", v_u64(l.mtime_s * 1000)),
                ("type", v_str("liv")),
                (
                    "texte",
                    v_str(format!("Livrable {} — {}", l.kind, l.chemin)),
                ),
                ("detail", v_str(l.kind.clone())),
            ]));
        }
    }
    historique.sort_by(|a, b| {
        let am = a.get("ms").and_then(|m| m.as_u64()).unwrap_or(0);
        let bm = b.get("ms").and_then(|m| m.as_u64()).unwrap_or(0);
        bm.cmp(&am)
    });
    historique.truncate(100);

    let etat_md = scan::read_lossy_cap_pub(&vault.join("wiki/projets").join(projet).join("etat.md"), 200_000)
        .unwrap_or_default();

    kpis_extra.push(("tokens_7j", v_u64(tok_7j)));
    kpis_extra.push(("commits_7j", v_u64(commits_7j)));
    kpis_extra.push(("branches", v_u64(branches_n)));
    kpis_extra.push(("livrables", v_u64(p.livrables.len() as u64)));
    kpis_extra.push(("fichiers_repo", v_u64(fichiers_repo)));
    kpis_extra.push(("sessions_total", v_u64(sess_projet.len() as u64)));
    kpis_extra.push(("tokens_total", v_u64(tok_total)));
    kpis_extra.push(("commits_total", v_u64(commits_total)));
    kpis_extra.push(("duree_cumulee_s", v_u64(duree)));

    let sessions_json: Vec<Value> = sess_projet.iter().map(|s| session_json(s, now)).collect();

    Ok(Value::obj(vec![
        ("projet", v_str(projet)),
        ("etat", v_str(p.etat.clone())),
        ("etat_cls", v_str(p.etat_cls.clone())),
        ("progression", v_str(p.progression.clone())),
        ("prog_sub", v_str(p.prog_sub.clone())),
        ("repo", Value::Bool(p.repo.is_some())),
        ("etat_md", v_str(etat_md)),
        ("kpis", Value::Obj(kpis_extra.into_iter().map(|(k, v)| (k.to_string(), v)).collect())),
        ("historique", Value::Arr(historique)),
        ("sessions", Value::Arr(sessions_json)),
        ("livrables", Value::Arr(p.livrables.iter().map(|l| Value::obj(vec![
            ("chemin", v_str(l.chemin.clone())),
            ("kind", v_str(l.kind.clone())),
            ("taille", v_u64(l.taille)),
            ("mtime_s", v_u64(l.mtime_s)),
        ])).collect())),
    ]))
}
