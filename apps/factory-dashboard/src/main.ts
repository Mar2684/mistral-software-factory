// factory-dashboard — point d'entrée frontend (Vite vanilla TS).
// Zéro emoji, UI en français, thème sombre par défaut (F17).

import './styles.css';
import { buildShell, showView, refreshView, preserveScroll } from './ui/shell';
import { registerOverview } from './ui/overview';
import { registerSessions } from './ui/sessions';
import { registerProjects } from './ui/projects';
import { registerFiles } from './ui/files';
import { registerGit } from './ui/git';
import { registerCosts } from './ui/costs';
import { registerDetail } from './ui/detail';
import * as api from './api';
import { state } from './state';
import * as graphe from './ui/graphe';
import { renderMarkdown } from './ui/md';
import snapshotReal from '../tests/snapshot-real.json';

function boot(): void {
  // En navigateur / jsdom (tests) : le mock sert le SNAPSHOT RÉEL de la machine
  // (généré par `npm run snapshot` = core dump). Dans l'exe Tauri, inTauri = true et
  // aucun mock n'est utilisé (contrat tauri-v2-invoke-resolu-a-chaque-appel).
  if (!api.isInTauri()) {
    api.setMock(snapshotReal as Record<string, unknown>);
  }
  registerOverview();
  registerSessions();
  registerProjects();
  registerFiles();
  registerGit();
  registerCosts();
  registerDetail();
  buildShell(document.getElementById('app')!);
}

// hooks de test (jsdom) — sans effet dans l'exe
(window as any).__fd = { state, boot, api, graphe, renderMarkdown, shell: { showView, refreshView, preserveScroll } };

boot();
