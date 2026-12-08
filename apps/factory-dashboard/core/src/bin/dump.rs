//! Binaire `dump` — émet le SNAPSHOT RÉEL de la machine (toutes les commandes fd_*)
//! sur stdout, pour rejouer les tests front jsdom sur données réelles (cartouche CI).
//!
//! Usage : `cargo run --release -p fdcore --bin dump > tests/snapshot-real.json`
//! Cache disque de test isolé via FACTORY_CACHE_FILE (jamais d'écriture dans ~/.vibe).

use fdcore::api::{self, GhState, ScanState};
use fdcore::mini_json::Value;
use fdcore::scan;

fn main() {
    // cache de scan isolé (env FACTORY_CACHE_FILE ou target/) pour ne pas polluer le cache app
    let mut st = ScanState::new();
    let cache_test = std::env::var("FACTORY_CACHE_FILE").map(std::path::PathBuf::from).unwrap_or_else(|_| {
        std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .join("target")
            .join("dump-cache.json")
    });
    st.cfg.cache_file = cache_test;
    st.cache = scan::ScanCache::load(&st.cfg.cache_file);
    let mut gh = GhState::new();

    let mut snap: Vec<(String, Value)> = Vec::new();
    snap.push(("fd_vue_ensemble".to_string(), api::vue_ensemble(&mut st, &mut gh)));
    snap.push(("fd_sessions".to_string(), api::sessions(&mut st)));
    snap.push(("fd_projets".to_string(), api::projets(&mut st, &mut gh)));
    snap.push(("fd_couts".to_string(), api::couts(&mut st)));
    st.flush();

    // par projet : fichiers / git / détail + 1 commit + 1 contenu de fichier
    let projets = scan::scan_projets(&st.cfg);
    let mut fichiers_map: Vec<(String, Value)> = Vec::new();
    let mut git_map: Vec<(String, Value)> = Vec::new();
    let mut detail_map: Vec<(String, Value)> = Vec::new();
    let mut commit_map: Vec<(String, Value)> = Vec::new();
    let mut contenu_map: Vec<(String, Value)> = Vec::new();
    for p in &projets {
        if p.repo.is_some() {
            if let Ok(v) = api::fichiers(&mut st, &p.nom) {
                fichiers_map.push((p.nom.clone(), v));
            }
            if let Ok(v) = api::git_vue(&mut st, &p.nom) {
                // 1er commit pour le détail
                if let Some(c) = v.get("commits").and_then(|a| a.as_array()).and_then(|a| a.first()) {
                    let h = c.get("hash").and_then(|h| h.as_str()).unwrap_or("").to_string();
                    if let Ok(cv) = api::commit_detail(&mut st, &p.nom, &h) {
                        commit_map.push((format!("{}:{}", p.nom, &h[..h.len().min(7)]), cv));
                    }
                }
                // 1er fichier .md pour l'aperçu
                if let Some(arbo) = v.get("arbo") {
                    let _ = arbo;
                }
                if let Ok(f) = api::fichiers(&mut st, &p.nom) {
                    if let Some(premier_md) = f.get("arbo").and_then(|a| a.as_array()).and_then(|a| {
                        a.iter()
                            .find(|e| {
                                e.get("path")
                                    .and_then(|p| p.as_str())
                                    .map(|p| p.to_lowercase().ends_with(".md"))
                                    .unwrap_or(false)
                            })
                            .and_then(|e| e.get("path"))
                            .and_then(|p| p.as_str())
                            .map(|s| s.to_string())
                    }) {
                        if let Ok(cv) = api::contenu_fichier(&mut st, &p.nom, &premier_md) {
                            contenu_map.push((format!("{}:{}", p.nom, premier_md), cv));
                        }
                    }
                }
                git_map.push((p.nom.clone(), v));
            }
            if let Ok(v) = api::detail_projet(&mut st, &mut gh, &p.nom) {
                detail_map.push((p.nom.clone(), v));
            }
        }
    }
    snap.push(("fd_fichiers".to_string(), Value::Obj(fichiers_map)));
    snap.push(("fd_git".to_string(), Value::Obj(git_map)));
    snap.push(("fd_detail".to_string(), Value::Obj(detail_map)));
    snap.push(("fd_commit".to_string(), Value::Obj(commit_map)));
    snap.push(("fd_contenu_fichier".to_string(), Value::Obj(contenu_map)));

    let v = Value::Obj(snap);
    println!("{}", v.to_json());
}
