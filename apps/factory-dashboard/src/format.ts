// Helpers de formatage (UI en français, zéro emoji).

export function esc(s: string): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const NBSP = ' ';

/** "48213" -> "48 213" (espace insécable fine) */
export function fmtTok(n: number | null | undefined): string {
  if (n == null || !isFinite(n)) return '0';
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

/** "48213" -> "48,2 k" ; "1240000" -> "1,24 M" */
export function fmtTokCourt(n: number | null | undefined): string {
  if (n == null || !isFinite(n)) return '0';
  const a = Math.abs(n);
  if (a >= 1_000_000) return (n / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' M';
  if (a >= 1_000) return (n / 1_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' k';
  return String(Math.round(n));
}

export function fmtTaille(octets: number | null | undefined): string {
  if (octets == null) return '';
  if (octets >= 1_048_576) return (octets / 1_048_576).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' Mo';
  if (octets >= 1024) return Math.round(octets / 1024) + ' Ko';
  return octets + ' o';
}

function p2(n: number): string {
  return String(n).padStart(2, '0');
}

export function fmtHeure(d: Date): string {
  return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
}

/** epoch ms -> "06/12 21:36" */
export function fmtDate(ms: number | null | undefined): string {
  if (!ms) return '—';
  const d = new Date(ms);
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

/** epoch ms -> "06/12/2026 21:36:00" */
export function fmtDateLong(ms: number | null | undefined): string {
  if (!ms) return '—';
  const d = new Date(ms);
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
}

/** secondes -> "12 min 04 s" / "2 h 05 min" / "47 s" */
export function fmtDuree(s: number | null | undefined): string {
  if (s == null || s < 0) return '—';
  const sec = Math.round(s);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const r = sec % 60;
  if (h > 0) return `${h} h ${p2(m)} min`;
  if (m > 0) return `${m} min ${p2(r)} s`;
  return `${r} s`;
}

/** epoch ms -> "il y a 12 min" / "hier 18:22" / "06/12 14:02" */
export function fmtRelatif(ms: number | null | undefined, now = Date.now()): string {
  if (!ms) return '—';
  const diff = Math.max(0, now - ms);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = new Date(ms);
  const today = new Date(now);
  const hier = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (d >= hier && d < new Date(today.getFullYear(), today.getMonth(), today.getDate())) return `hier ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  return fmtDate(ms);
}
