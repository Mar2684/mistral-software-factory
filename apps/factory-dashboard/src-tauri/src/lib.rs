//! factory-dashboard — backend Tauri v2.
//!
//! F16 (lecture seule absolue) : les seules commandes exposées lisent des données
//! (vault, logs Vibe, repos git en lecture seule, API GitHub publique). Aucune commande
//! d'écriture n'existe. Le seul dossier écrit est le cache app
//! `%LOCALAPPDATA%\com.factory-dashboard.app\` (F14).
//!
//! Chaque commande rend une chaîne JSON construite par le mini-JSON std du crate core
//! (F15 : aucune dépendance serde dans notre code).

use fdcore::api::{self, GhState, ScanState};
use std::sync::{Mutex, OnceLock};

fn scan_state() -> &'static Mutex<ScanState> {
    static S: OnceLock<Mutex<ScanState>> = OnceLock::new();
    S.get_or_init(|| Mutex::new(ScanState::new()))
}

fn gh_state() -> &'static Mutex<GhState> {
    static G: OnceLock<Mutex<GhState>> = OnceLock::new();
    G.get_or_init(|| Mutex::new(GhState::new()))
}

#[tauri::command]
fn fd_vue_ensemble() -> Result<String, String> {
    let mut st = scan_state().lock().map_err(|e| e.to_string())?;
    let mut gh = gh_state().lock().map_err(|e| e.to_string())?;
    Ok(api::vue_ensemble(&mut st, &mut gh).to_json())
}

#[tauri::command]
fn fd_sessions() -> Result<String, String> {
    let mut st = scan_state().lock().map_err(|e| e.to_string())?;
    Ok(api::sessions(&mut st).to_json())
}

#[tauri::command]
fn fd_projets() -> Result<String, String> {
    let mut st = scan_state().lock().map_err(|e| e.to_string())?;
    let mut gh = gh_state().lock().map_err(|e| e.to_string())?;
    Ok(api::projets(&mut st, &mut gh).to_json())
}

// Retour de goût n°1 (R3b/R5) : les commandes git/fichiers ne prennent PLUS le
// Mutex<ScanState> global (tenu jusqu'à ~3 s par fd_vue_ensemble quand les logs ont
// changé -> latence en cascade). Chacune construit un ScanState LOCAL jetable par appel :
// charge le cache disque en ~ms, aucun flush donc aucun effet de bord (F14/F16 intacts).
#[tauri::command]
fn fd_fichiers(projet: String) -> Result<String, String> {
    let mut st = ScanState::new();
    api::fichiers(&mut st, &projet).map(|v| v.to_json())
}

#[tauri::command]
fn fd_contenu_fichier(projet: String, chemin: String) -> Result<String, String> {
    let mut st = ScanState::new();
    api::contenu_fichier(&mut st, &projet, &chemin).map(|v| v.to_json())
}

#[tauri::command]
fn fd_git(projet: String) -> Result<String, String> {
    let mut st = ScanState::new();
    api::git_vue(&mut st, &projet).map(|v| v.to_json())
}

#[tauri::command]
fn fd_commit(projet: String, hash: String) -> Result<String, String> {
    let mut st = ScanState::new();
    api::commit_detail(&mut st, &projet, &hash).map(|v| v.to_json())
}

#[tauri::command]
fn fd_couts() -> Result<String, String> {
    let mut st = scan_state().lock().map_err(|e| e.to_string())?;
    Ok(api::couts(&mut st).to_json())
}

#[tauri::command]
fn fd_detail(projet: String) -> Result<String, String> {
    let mut st = scan_state().lock().map_err(|e| e.to_string())?;
    let mut gh = gh_state().lock().map_err(|e| e.to_string())?;
    api::detail_projet(&mut st, &mut gh, &projet).map(|v| v.to_json())
}

pub fn run() {
    tauri::Builder::default()
        // single-instance en PREMIER plugin : une 2e instance focus la fenêtre et sort (exit 0)
        // AVANT la création de la webview → plus de panique WebView2 0x800700AA (SC-001).
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            use tauri::Manager;
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.set_focus();
            }
        }))
        .invoke_handler(tauri::generate_handler![
            fd_vue_ensemble,
            fd_sessions,
            fd_projets,
            fd_fichiers,
            fd_contenu_fichier,
            fd_git,
            fd_commit,
            fd_couts,
            fd_detail
        ])
        .run(tauri::generate_context!())
        .expect("erreur au lancement de factory-dashboard");
}
