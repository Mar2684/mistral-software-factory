//! factory-dashboard — crate core 100 % std (F15 / AppLocker : [dependencies] vide).
//!
//! - `mini_json` : parser + sérialiseur JSON (contrat fiche mini-json-rust-std)
//! - `scan` : vault + logs Vibe unified + cache disque + règle tokens MAX + goals
//! - `git` : git CLI externe en lecture seule, spawns en CREATE_NO_WINDOW
//! - `github` : API GitHub publique sans clé via curl.exe inbox, cache 60 s
//! - `api` : payloads JSON des commandes Tauri (fd_*)

pub mod api;
pub mod git;
pub mod github;
pub mod mini_json;
pub mod scan;
