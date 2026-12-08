// Lot 9 — onglet Fichiers (F9) : sélecteur de projet, split-view (arbo repo dépliable à gauche,
// aperçu à droite), .md en rendu markdown avec bascule Rendu/Brut (marked+DOMPurify),
// autres fichiers en brut tronqué, panneau livrables vault raw/projets/<projet>/ par kind.

import { esc, fmtTaille, fmtDate } from '../format';
import { state } from '../state';
import { callSeq } from '../api';
import { registerView, loadInto, loadIntoEl, preserveScroll } from './shell';
import { renderMarkdown } from './md';

interface TreeNode {
  name: string;
  path: string;
  isDir: boolean;
  taille?: number;
  children: TreeNode[];
}

function buildTree(arbo: { path: string; taille: number }[]): TreeNode {
  const root: TreeNode = { name: '', path: '', isDir: true, children: [] };
  for (const f of arbo) {
    const parts = f.path.split('/');
    let cur = root;
    for (let i = 0; i < parts.length; i++) {
      const name = parts[i];
      const path = parts.slice(0, i + 1).join('/');
      const isDir = i < parts.length - 1;
      let next = cur.children.find((c) => c.name === name && c.isDir === isDir);
      if (!next) {
        next = { name, path, isDir, children: [], taille: isDir ? undefined : f.taille };
        cur.children.push(next);
      }
      cur = next;
    }
  }
  const sortRec = (n: TreeNode) => {
    n.children.sort((a, b) => (a.isDir === b.isDir ? a.name.localeCompare(b.name) : a.isDir ? -1 : 1));
    n.children.forEach(sortRec);
  };
  sortRec(root);
  return root;
}

const openDirs = new Set<string>();

function treeHTML(node: TreeNode, depth: number): string {
  let h = '';
  for (const c of node.children) {
    if (c.isDir) {
      const open = openDirs.has(c.path);
      h += `<div class="dir" role="button" tabindex="0" data-path="${esc(c.path)}" style="padding-left:${6 + depth * 14}px;">${open ? '▾' : '▸'} ${esc(c.name)}</div>`;
      if (open) h += `<div class="children">${treeHTML(c, depth + 1)}</div>`;
    } else {
      h += `<div class="file${state.fichierSel === c.path ? ' sel' : ''}" role="button" tabindex="0" data-path="${esc(c.path)}" title="${esc(c.path)} (${fmtTaille(c.taille)})" style="padding-left:${22 + depth * 14}px;">${esc(c.name)}</div>`;
    }
  }
  return h;
}

function livrablesHTML(livrables: any[]): string {
  if (!livrables || livrables.length === 0) return `<div class="empty">Aucun livrable vault.</div>`;
  let h = '';
  for (const l of livrables) {
    h += `<div class="liv-item" title="${esc(l.chemin)}">
      <span class="kind ${esc(l.kind)}">${esc(l.kind)}</span>
      <span class="path mono">${esc(l.chemin)}</span>
      <span class="meta">${fmtTaille(l.taille)} · ${esc(fmtDate(l.mtime_s * 1000))}</span>
    </div>`;
  }
  return h;
}

function previewHTML(f: any): string {
  if (!f) return `<div class="empty">Cliquez un fichier dans l'arbo.</div>`;
  const isMd = f.chemin.toLowerCase().endsWith('.md');
  const brut = f.binaire || !isMd || state.modeRendu === 'brut';
  let body: string;
  if (f.binaire) {
    body = `<div class="empty">Fichier binaire — aperçu brut tronqué, jamais de rendu markdown.</div><pre>${esc(f.contenu)}</pre>`;
  } else if (brut) {
    body = `<pre>${esc(f.contenu)}</pre>`;
  } else {
    body = `<div class="md">${renderMarkdown(f.contenu)}</div>`;
  }
  const toggle = isMd && !f.binaire
    ? `<span style="margin-left:auto; display:flex; gap:6px;">
        <button class="chip${state.modeRendu === 'rendu' ? ' active' : ''}" data-mode="rendu" style="font-size:11px; padding:3px 10px;">Rendu</button>
        <button class="chip${state.modeRendu === 'brut' ? ' active' : ''}" data-mode="brut" style="font-size:11px; padding:3px 10px;">Brut</button>
      </span>`
    : `<span class="meta" style="margin-left:auto;">${f.binaire ? 'binaire' : 'texte brut'}${f.tronque ? ' · tronqué' : ''}</span>`;
  return `<div class="phead"><span class="fname">${esc(f.chemin)}</span>${toggle}</div>
    <div class="pbody" id="preview-body">${body}</div>`;
}

export function renderFiles(data: any, contenu: any, rootEl?: HTMLElement): void {
  const root = rootEl ?? (document.querySelector('#view-files') as HTMLElement);
  if (!root) return;
  const projet = state.projetFiles!;
  const arbo = data.arbo ?? [];
  const tree = buildTree(arbo);

  let h = `<div class="filters" id="files-projets">`;
  for (const p of state.projetsAvecRepo) {
    h += `<button class="chip${state.projetFiles === p ? ' active' : ''}" data-proj="${esc(p)}">${esc(p)}</button>`;
  }
  for (const p of state.tousProjets) {
    if (!state.projetsAvecRepo.includes(p)) {
      h += `<button class="chip" data-proj="${esc(p)}" title="pas de repo local">${esc(p)} (sans repo)</button>`;
    }
  }
  h += `</div>`;

  if (!data.repo) {
    h += `<div class="panel"><div class="empty">Pas de repo local pour « ${esc(projet)} » (F19) — aucun fichier à parcourir. Livrables vault :</div></div>`;
  } else {
    h += `<div class="split">
      <div class="tree" id="file-tree">${treeHTML(tree, 0)}</div>
      <div class="preview" id="preview">${previewHTML(contenu)}</div>
    </div>`;
  }
  h += `<div class="livrables panel"><h3>Livrables du vault — raw/projets/${esc(projet)}/</h3>${livrablesHTML(data.livrables)}</div>`;
  preserveScroll(root, () => {
    root.innerHTML = h;
  });

  // sélecteur de projet
  root.querySelectorAll('#files-projets .chip').forEach((b) => {
    b.addEventListener('click', () => {
      state.projetFiles = (b as HTMLElement).dataset.proj!;
      state.fichierSel = null;
      dernierData = null;
      dernierDataJSON = '';
      dernierContenu = null;
      dernierContenuJSON = '';
      loadFiles();
    });
  });

  if (data.repo) {
    // dépliage des dossiers (retour de goût n°1, R5) : re-render depuis les données EN
    // MÉMOIRE, AUCUN appel fd_fichiers — le clic est instantané.
    root.querySelectorAll('#file-tree .dir').forEach((d) => {
      d.addEventListener('click', () => {
        const path = (d as HTMLElement).dataset.path!;
        if (openDirs.has(path)) openDirs.delete(path);
        else openDirs.add(path);
        renderFiles(dernierData, dernierContenu, rootEl);
      });
    });
    // sélection fichier (R5) : pose la sélection, met à jour .sel, appelle UNIQUEMENT
    // fd_contenu_fichier et ne re-render QUE #preview — pas d'appel fd_fichiers.
    root.querySelectorAll('#file-tree .file').forEach((f) => {
      f.addEventListener('click', () => onFileClick(f as HTMLElement, root));
    });
    bindPreviewMode(root);
  }
}

/** Bascule Rendu/Brut rebinding après un re-render partiel de #preview. */
function bindPreviewMode(root: HTMLElement): void {
  root.querySelectorAll('#preview [data-mode]').forEach((b) => {
    b.addEventListener('click', () => {
      state.modeRendu = (b as HTMLElement).dataset.mode as 'rendu' | 'brut';
      // re-render de l'aperçu seul depuis le contenu EN MÉMOIRE — aucun backend
      const prev = root.querySelector('#preview') as HTMLElement | null;
      if (prev && prev.isConnected && dernierContenu) {
        prev.innerHTML = previewHTML(dernierContenu);
        bindPreviewMode(root);
      }
    });
  });
}

/**
 * Clic sur un fichier (retour de goût n°1, R5) : pose state.fichierSel, met à jour la classe
 * .sel dans l'arbre, appelle UNIQUEMENT fd_contenu_fichier puis met à jour seulement
 * #preview.innerHTML. onError -> .err dans #preview.
 */
function onFileClick(f: HTMLElement, root: HTMLElement): void {
  const path = f.dataset.path!;
  state.fichierSel = path;
  root.querySelectorAll('#file-tree .file').forEach((x) => {
    x.classList.toggle('sel', (x as HTMLElement).dataset.path === path);
  });
  callSeq(
    'fd_contenu_fichier',
    { projet: state.projetFiles, chemin: path },
    (c) => {
      dernierContenu = c;
      dernierContenuJSON = JSON.stringify(c);
      const prev = root.querySelector('#preview') as HTMLElement | null;
      if (prev && prev.isConnected) {
        prev.innerHTML = previewHTML(c);
        bindPreviewMode(root);
      }
    },
    (e) => {
      const prev = root.querySelector('#preview') as HTMLElement | null;
      if (prev && prev.isConnected) {
        prev.innerHTML = `<div class="err">Erreur fd_contenu_fichier : ${esc(String(e))}</div>`;
      }
    },
  );
}

let dernierData: any = null;
let dernierDataJSON = '';
let dernierContenu: any = null;
let dernierContenuJSON = '';
let dernierSel: string | null = null;

export function loadFiles(rootEl?: HTMLElement): void {
  if (!state.projetFiles) return;
  const cible = rootEl ?? (document.querySelector('#view-files') as HTMLElement);
  const loader = rootEl
    ? (cb: (d: any) => void) => loadIntoEl(cible, 'fd_fichiers', { projet: state.projetFiles }, cb)
    : (cb: (d: any) => void) => loadInto('files', 'fd_fichiers', { projet: state.projetFiles }, cb);
  loader((data) => {
    const sig = JSON.stringify(data);
    const selChange = state.fichierSel !== dernierSel;
    // skip (retour de goût n°1) : données identiques pour CE root + fichierSel inchangé
    // -> aucun re-render (signature posée sur le root, comme pour git).
    const root = cible;
    const dataChange = root.dataset.fdFilesSig !== sig;
    dernierData = data;
    dernierDataJSON = sig;
    dernierSel = state.fichierSel;
    if (dataChange || selChange) {
      root.dataset.fdFilesSig = sig;
      if (cible.isConnected) renderFiles(data, selChange ? null : dernierContenu, rootEl);
    }
    if (state.fichierSel && data.repo) {
      callSeq('fd_contenu_fichier', { projet: state.projetFiles, chemin: state.fichierSel }, (c) => {
        const csig = JSON.stringify(c);
        if (csig === dernierContenuJSON) return; // contenu identique -> aucun re-render
        dernierContenuJSON = csig;
        dernierContenu = c;
        if (cible.isConnected) renderFiles(dernierData, c, rootEl);
      });
    }
  });
}

export function registerFiles(): void {
  registerView('files', () => loadFiles());
}
