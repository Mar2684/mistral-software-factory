// Lot 9 — rendu markdown sécurisé côté frontend (fiche [[wiki/technos/marked-dompurify]]) :
// marked (GFM) + DOMPurify. < 100 ms pour 500 lignes en régime chaud (SC-006).

import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({ gfm: true, breaks: false });

/** markdown -> HTML assaini (XSS neutralisé : javascript:, onerror, <script> retirés). */
export function renderMarkdown(content: string): string {
  const raw = marked.parse(content, { async: false });
  return DOMPurify.sanitize(raw, { ADD_ATTR: ['class', 'target'] });
}
