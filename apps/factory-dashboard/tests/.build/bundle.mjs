var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/format.ts
function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
var NBSP = "\xA0";
function fmtTok(n) {
  if (n == null || !isFinite(n)) return "0";
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}
function fmtTokCourt(n) {
  if (n == null || !isFinite(n)) return "0";
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " M";
  if (a >= 1e3) return (n / 1e3).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " k";
  return String(Math.round(n));
}
function fmtTaille(octets) {
  if (octets == null) return "";
  if (octets >= 1048576) return (octets / 1048576).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " Mo";
  if (octets >= 1024) return Math.round(octets / 1024) + " Ko";
  return octets + " o";
}
function p2(n) {
  return String(n).padStart(2, "0");
}
function fmtHeure(d) {
  return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
}
function fmtDate(ms) {
  if (!ms) return "\u2014";
  const d = new Date(ms);
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}
function fmtDateLong(ms) {
  if (!ms) return "\u2014";
  const d = new Date(ms);
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
}
function fmtDuree(s) {
  if (s == null || s < 0) return "\u2014";
  const sec = Math.round(s);
  const h2 = Math.floor(sec / 3600);
  const m = Math.floor(sec % 3600 / 60);
  const r = sec % 60;
  if (h2 > 0) return `${h2} h ${p2(m)} min`;
  if (m > 0) return `${m} min ${p2(r)} s`;
  return `${r} s`;
}
function fmtRelatif(ms, now2 = Date.now()) {
  if (!ms) return "\u2014";
  const diff = Math.max(0, now2 - ms);
  const min = Math.floor(diff / 6e4);
  if (min < 1) return "\xE0 l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h2 = Math.floor(min / 60);
  if (h2 < 24) return `il y a ${h2} h`;
  const d = new Date(ms);
  const today = new Date(now2);
  const hier = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (d >= hier && d < new Date(today.getFullYear(), today.getMonth(), today.getDate())) return `hier ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  return fmtDate(ms);
}

// src/api.ts
var api_exports = {};
__export(api_exports, {
  call: () => call,
  callSeq: () => callSeq,
  isInTauri: () => isInTauri,
  resetSeq: () => resetSeq,
  setMock: () => setMock,
  tauriInvoke: () => tauriInvoke
});
function tauriInvoke() {
  const w = window;
  const t = w.__TAURI__;
  if (!t) return null;
  if (t.core && typeof t.core.invoke === "function") {
    return (cmd, args) => t.core.invoke(cmd, args ?? {});
  }
  if (typeof t.invoke === "function") {
    return (cmd, args) => t.invoke(cmd, args ?? {});
  }
  return null;
}
function isInTauri() {
  return tauriInvoke() !== null;
}
var MOCK = null;
function setMock(data) {
  MOCK = data;
}
function mockCall(cmd, args) {
  if (!MOCK) throw new Error("mock non initialis\xE9");
  const base = MOCK[cmd];
  if (base === void 0 || base === null) throw new Error("pas de donn\xE9es mock pour " + cmd);
  if (args && typeof args.projet === "string" && base && typeof base === "object" && !Array.isArray(base)) {
    if (base[args.projet] !== void 0) return base[args.projet];
    const prefix = args.projet + ":";
    for (const k of Object.keys(base)) {
      if (k.startsWith(prefix)) {
        if (args.hash && k === prefix + String(args.hash).slice(0, 7)) return base[k];
        if (args.chemin && k === prefix + args.chemin) return base[k];
        if (!args.hash && !args.chemin) return base[k];
      }
    }
    if (args.hash || args.chemin) {
      for (const k of Object.keys(base)) if (k.startsWith(prefix)) return base[k];
    }
    throw new Error(`pas de mock ${cmd} pour projet=${args.projet}`);
  }
  return base;
}
async function call(cmd, args) {
  const inv = tauriInvoke();
  if (!inv) return mockCall(cmd, args);
  const r = await inv(cmd, args);
  return typeof r === "string" ? JSON.parse(r) : r;
}
var seqParCmd = /* @__PURE__ */ new Map();
function resetSeq() {
  seqParCmd.clear();
}
async function callSeq(cmd, args, render, onError) {
  const seq = (seqParCmd.get(cmd) ?? 0) + 1;
  seqParCmd.set(cmd, seq);
  try {
    const r = await call(cmd, args);
    if (seq === seqParCmd.get(cmd)) render(r);
  } catch (e) {
    if (seq === seqParCmd.get(cmd) && onError) onError(e);
  }
}

// src/state.ts
var state = {
  view: "overview",
  detailProjet: null,
  sub: "d-overview",
  filtreSessions: "actives",
  // actives | recentes | toutes | projet:<nom>
  projetFiles: null,
  projetGit: null,
  commitSel: null,
  fichierSel: null,
  sessionSel: null,
  modeRendu: "rendu",
  projetsAvecRepo: [],
  tousProjets: []
};

// src/ui/shell.ts
var TITLES = {
  overview: "Vue d'ensemble",
  sessions: "Sessions Vibe",
  projects: "Projets factory",
  files: "Fichiers cr\xE9\xE9s",
  git: "Git \u2014 branches & commits",
  costs: "Co\xFBts (tokens)",
  detail: "D\xE9tail projet"
};
var NAV = [
  {
    id: "overview",
    label: "Vue d'ensemble",
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>'
  },
  {
    id: "sessions",
    label: "Sessions",
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>'
  },
  {
    id: "projects",
    label: "Projets",
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>'
  },
  {
    id: "files",
    label: "Fichiers",
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>'
  },
  {
    id: "git",
    label: "Git",
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="8" r="2.5"/><path d="M6 8.5v7M18 10.5c0 4-6 3-9.5 5"/></svg>'
  },
  {
    id: "costs",
    label: "Co\xFBts",
    svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v20M17 6H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6"/></svg>'
  }
];
var viewLoaders = {};
function registerView(name, loader) {
  viewLoaders[name] = loader;
}
var els = null;
function buildShell(root) {
  root.innerHTML = `
<div id="sidebar">
  <div id="logo">factory<span>-dashboard</span><small>aper\xE7u temps r\xE9el des projets</small></div>
  <nav id="nav">${NAV.map((n) => `<button data-view="${n.id}">${n.svg}${n.label}</button>`).join("")}</nav>
  <div id="clock">--:--:--</div>
</div>
<div id="main">
  <div id="topbar">
    <span id="view-title">${TITLES.overview}</span>
    <span id="updated-pill">\xE0 jour \xE0 <b id="updated">--:--:--</b></span>
    <button class="btn" id="btn-refresh" title="Rafra\xEEchir maintenant">Rafra\xEEchir</button>
    <button class="btn" id="btn-theme">Th\xE8me clair</button>
  </div>
  <div id="content">
    <section class="view" id="view-overview"></section>
    <section class="view" id="view-sessions"></section>
    <section class="view" id="view-projects"></section>
    <section class="view" id="view-files"></section>
    <section class="view" id="view-git"></section>
    <section class="view" id="view-costs"></section>
    <section class="view" id="view-detail"></section>
  </div>
</div>`;
  const $2 = (s) => root.querySelector(s);
  els = {
    nav: $2("#nav"),
    clock: $2("#clock"),
    viewTitle: $2("#view-title"),
    updated: $2("#updated"),
    content: $2("#content"),
    themeBtn: $2("#btn-theme")
  };
  els.nav.querySelectorAll("button").forEach((b2) => {
    b2.addEventListener("click", () => showView(b2.dataset.view));
  });
  const tick = () => {
    els.clock.textContent = fmtHeure(/* @__PURE__ */ new Date());
  };
  tick();
  setInterval(tick, 1e3);
  const saved = localStorage.getItem("fd-theme");
  if (saved === "light" || saved === "dark") document.documentElement.dataset.theme = saved;
  else document.documentElement.dataset.theme = "dark";
  syncThemeBtn();
  els.themeBtn.addEventListener("click", () => {
    const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = t;
    localStorage.setItem("fd-theme", t);
    syncThemeBtn();
  });
  $2("#btn-refresh").addEventListener("click", () => refreshView(true));
  setInterval(() => refreshView(false), 5e3);
  showView("overview");
}
function syncThemeBtn() {
  if (!els) return;
  els.themeBtn.textContent = document.documentElement.dataset.theme === "dark" ? "Th\xE8me clair" : "Th\xE8me sombre";
}
function showView(name) {
  state.view = name;
  if (!els) return;
  els.content.querySelectorAll(".view").forEach((v2) => v2.classList.remove("active"));
  const target = els.content.querySelector("#view-" + name);
  if (target) target.classList.add("active");
  els.nav.querySelectorAll("button").forEach(
    (b2) => b2.classList.toggle("active", b2.dataset.view === name)
  );
  els.viewTitle.textContent = TITLES[name] || name;
  refreshView(false);
}
function refreshView(manual) {
  if (!els) return;
  const loader = viewLoaders[state.view];
  if (loader) loader();
  els.updated.textContent = fmtHeure(/* @__PURE__ */ new Date());
  if (manual) {
  }
}
function preserveScroll(root, render) {
  const content = document.querySelector("#content");
  const contentTop = content ? content.scrollTop : 0;
  const estScrollable = (e) => e.scrollHeight > e.clientHeight + 4 || e.scrollWidth > e.clientWidth + 4;
  const avant = [];
  root.querySelectorAll("*").forEach((el) => {
    const e = el;
    if (estScrollable(e)) avant.push({ top: e.scrollTop, left: e.scrollLeft });
  });
  render();
  if (content) content.scrollTop = contentTop;
  const apres = [];
  root.querySelectorAll("*").forEach((el) => {
    const e = el;
    if (estScrollable(e)) apres.push(e);
  });
  avant.forEach((s, i) => {
    const e = apres[i];
    if (e) {
      e.scrollTop = s.top;
      e.scrollLeft = s.left;
    }
  });
}
function loadIntoEl(el, cmd, args, render) {
  if (!el || !el.isConnected) return;
  callSeq(
    cmd,
    args,
    (data) => {
      if (el.isConnected) render(data);
    },
    (e) => {
      if (el.isConnected) el.insertAdjacentHTML("afterbegin", `<div class="err">Erreur ${cmd} : ${String(e)}</div>`);
    }
  );
}
function loadInto(view, cmd, args, render) {
  const section = () => document.querySelector("#view-" + view);
  callSeq(
    cmd,
    args,
    (data) => {
      if (state.view === view && section()) render(data);
    },
    (e) => {
      if (state.view === view && section()) {
        section().insertAdjacentHTML("afterbegin", `<div class="err">Erreur ${cmd} : ${String(e)}</div>`);
      }
    }
  );
}

// src/ui/overview.ts
function kpi(label, value, sub, cls) {
  return `<div class="kpi"><div class="label" title="${esc(label)}">${esc(label)}</div><div class="value ${cls}" title="${esc(value)}">${esc(value)}</div><div class="sub" title="${esc(sub)}">${esc(sub)}</div></div>`;
}
function sessionCard(s, now2) {
  const titre = s.titre || "(sans titre)";
  return `<div class="session-card" data-sid="${esc(s.sid)}" title="${esc(titre)}">
    <span class="dot live"></span>
    <div style="min-width:0;">
      <div class="t">${esc(titre)}</div>
      <div class="m">${esc(s.projet)} \xB7 ${esc(s.modele || "?")} \xB7 d\xE9marr\xE9e ${esc(fmtRelatif(s.debut_ms, now2))} \xB7 ${esc(fmtDuree(s.duree_s))}</div>
    </div>
    <span class="tokens">${esc(fmtTok(s.tok_tot))} tok</span>
  </div>`;
}
function goalCard(g) {
  const pct = g.pct != null ? `${g.pct}%` : "\u2014";
  const width = g.pct != null ? Math.max(2, Math.min(100, g.pct)) : 2;
  const budget = g.budget != null ? `${esc(fmtTok(g.tokens))} / ${esc(fmtTok(g.budget))} tok` : `${esc(fmtTok(g.tokens))} tok (sans budget)`;
  return `<div class="goal" title="${esc(g.objectif)}">
    <div class="t">${esc(g.objectif)}</div>
    <div class="bar"><i style="width:${width}%"></i></div>
    <div class="meta"><span>${esc(g.statut)} \xB7 ${esc(g.projet)}</span><span>${budget} \xB7 ${pct} utilis\xE9</span></div>
  </div>`;
}
function carteProjetInner(p) {
  const branche = p.repo ? `\u2442 ${p.branche || "\u2014"}` : "pas de repo local";
  const commit = p.dernier_commit ? `${p.dernier_commit.hash} \u2014 ${p.dernier_commit.sujet} (${fmtDate(p.dernier_commit.date ? Date.parse(p.dernier_commit.date) : 0)})` : "\u2014";
  return `
    <div class="head"><span class="name">${esc(p.nom)}</span><span class="badge ${esc(p.etat_cls)}">${esc(p.etat)}</span></div>
    <div class="branch">${esc(branche)}</div>
    <div class="last-commit" title="${esc(commit)}">${esc(commit)}</div>
    <div class="stats">
      <span><b>${p.sessions_actives}</b> session(s) active(s)</span>
      <span><b>${esc(fmtTokCourt(p.tokens_7j))}</b> tok 7 j</span>
      <span><b>${p.livrables}</b> livrables</span>
      <span><b>${p.commits_7j}</b> commits 7 j</span>
    </div>
    <div class="prog" title="${esc(p.progression)} ${esc(p.prog_sub)}">${esc(p.progression)} \xB7 ${esc(p.prog_sub)}</div>`;
}
function carteProjetHTML(p) {
  return `<div class="proj-card" data-proj="${esc(p.nom)}" title="${esc(p.nom)} \u2014 ${esc(p.etat)}">${carteProjetInner(p)}
  </div>`;
}
var dernierOverviewJSON = "";
function renderOverview(data) {
  const root = document.querySelector("#view-overview");
  if (!root) return;
  state.tousProjets = (data.projets ?? []).map((p) => p.nom);
  state.projetsAvecRepo = (data.projets ?? []).filter((p) => p.repo).map((p) => p.nom);
  if (!state.projetFiles && state.projetsAvecRepo.length) state.projetFiles = state.projetsAvecRepo[0];
  if (!state.projetGit && state.projetsAvecRepo.length) state.projetGit = state.projetsAvecRepo[0];
  const sig = JSON.stringify(data);
  if (sig === dernierOverviewJSON) return;
  dernierOverviewJSON = sig;
  const k = data.kpis ?? {};
  const now2 = data.maj_ms ?? Date.now();
  const livraison = k.derniere_livraison;
  const livTxt = livraison ? `${livraison.tag}` : "\u2014";
  const livSub = livraison ? `${livraison.projet} \xB7 ${livraison.date.slice(0, 10)}` : "aucun tag local";
  let h2 = `<div class="kpi-grid">`;
  h2 += kpi("Projets factory", String(k.projets ?? 0), `${k.projets_avec_repo ?? 0} avec repo local`, "c-indigo");
  h2 += kpi("Sessions actives", String(k.sessions_actives ?? 0), "en cours maintenant", "c-ok");
  h2 += kpi("Goals actifs", String(k.goals_actifs ?? 0), "objectifs Vibe en cours", "c-warn");
  h2 += kpi("Commits 7 j", String(k.commits_7j ?? 0), "tous projets", "c-info");
  h2 += kpi("Tokens 7 j", fmtTokCourt(k.tokens_7j ?? 0), `${fmtTok(k.tokens_7j ?? 0)} tok \xB7 r\xE8gle MAX`, "c-violet");
  h2 += `<div class="kpi"><div class="label" title="Derni\xE8re livraison">Derni\xE8re livraison</div><div class="value c-ok" style="font-size:18px;" title="${esc(livTxt)}">${esc(livTxt)}</div><div class="sub" title="${esc(livSub)}">${esc(livSub)}</div></div>`;
  h2 += `</div>`;
  h2 += `<h2 class="sec">Sessions Vibe en cours</h2><div class="two-col"><div class="panel"><h3>En cours maintenant</h3>`;
  if (!data.sessions_actives || data.sessions_actives.length === 0) {
    h2 += `<div class="empty">Aucune session en cours.</div>`;
  } else {
    for (const s of data.sessions_actives) h2 += sessionCard(s, now2);
  }
  h2 += `</div><div class="panel"><h3>Goals actifs</h3>`;
  if (!data.goals || data.goals.length === 0) {
    h2 += `<div class="empty">Aucun goal actif.</div>`;
  } else {
    for (const g of data.goals) h2 += goalCard(g);
  }
  h2 += `</div></div>`;
  h2 += `<h2 class="sec">Projets factory \u2014 cliquez pour le d\xE9tail</h2><div class="proj-grid" id="overview-cards">`;
  for (const p of data.projets ?? []) h2 += carteProjetHTML(p);
  h2 += `</div>`;
  preserveScroll(root, () => {
    root.innerHTML = h2;
  });
  root.querySelectorAll(".proj-card").forEach((c) => {
    c.addEventListener("click", () => {
      state.detailProjet = c.dataset.proj;
      state.sub = "d-overview";
      showView("detail");
    });
  });
  root.querySelectorAll(".session-card").forEach((c) => {
    c.addEventListener("click", () => {
      state.sessionSel = c.dataset.sid;
      showView("sessions");
    });
  });
}
function registerOverview() {
  registerView("overview", () => loadInto("overview", "fd_vue_ensemble", void 0, renderOverview));
}

// src/ui/sessions.ts
var now = () => Date.now();
var RECENT_H = 48;
function filtre(s) {
  const f = state.filtreSessions;
  if (f === "actives") return !!s.active;
  if (f === "recentes") return s.update_ms >= now() - RECENT_H * 36e5;
  if (f.startsWith("projet:")) return s.projet === f.slice(7);
  return true;
}
function sessionRow(s) {
  const dot = s.active ? '<span class="dot live"></span>' : '<span class="dot" style="background:var(--muted);"></span>';
  const titre = s.titre || "(sans titre)";
  return `<div class="session-card${state.sessionSel === s.sid ? " sel" : ""}" data-sid="${esc(s.sid)}" title="${esc(titre)}">
    ${dot}
    <div style="min-width:0;">
      <div class="t">${esc(titre)}</div>
      <div class="m">${esc(s.projet)} \xB7 ${esc(fmtRelatif(s.update_ms))} \xB7 ${esc(fmtDuree(s.duree_s))} \xB7 ${esc(fmtTok(s.tok_tot))} tok</div>
    </div>
  </div>`;
}
function detailHTML(s) {
  const goal = s.goal ? `<tr><td style="color:var(--muted);">Goal</td><td>${esc(s.goal.objective)} <span class="badge info">${esc(s.goal.status)}</span></td></tr>` : "";
  return `<h3>D\xE9tail session</h3>
  <table class="tbl">
    <tr><td style="color:var(--muted);">Projet</td><td>${esc(s.projet)}</td></tr>
    <tr><td style="color:var(--muted);">SID</td><td class="mono">${esc(s.sid)}</td></tr>
    <tr><td style="color:var(--muted);">Titre</td><td>${esc(s.titre || "(sans titre)")}</td></tr>
    <tr><td style="color:var(--muted);">Mod\xE8le</td><td class="mono">${esc(s.modele || "?")}</td></tr>
    <tr><td style="color:var(--muted);">Statut</td><td>${s.active ? '<span class="badge ok">en cours</span>' : esc(s.statut)}</td></tr>
    <tr><td style="color:var(--muted);">D\xE9but</td><td>${esc(fmtDateLong(s.debut_ms))}</td></tr>
    ${s.fin_ms ? `<tr><td style="color:var(--muted);">Fin</td><td>${esc(fmtDateLong(s.fin_ms))}</td></tr>` : ""}
    <tr><td style="color:var(--muted);">Dur\xE9e</td><td>${esc(fmtDuree(s.duree_s))}</td></tr>
    <tr><td style="color:var(--muted);">Tokens entr\xE9e</td><td class="mono">${esc(fmtTok(s.tok_in))}</td></tr>
    <tr><td style="color:var(--muted);">Tokens sortie</td><td class="mono">${esc(fmtTok(s.tok_out))}</td></tr>
    <tr><td style="color:var(--muted);">Total (MAX)</td><td class="mono" style="color:var(--info); font-weight:700;">${esc(fmtTok(s.tok_tot))}</td></tr>
    <tr><td style="color:var(--muted);">Loops</td><td>${s.loops} tour(s)</td></tr>
    <tr><td style="color:var(--muted);">Dossier</td><td class="mono">${esc(s.cwd)}</td></tr>
    ${goal}
  </table>`;
}
function renderSessions(data) {
  const root = document.querySelector("#view-sessions");
  if (!root) return;
  const all = data.sessions ?? [];
  const projets = [...new Set(all.map((s) => s.projet))].sort();
  let h2 = `<div class="filters" id="sess-filters">
    <button class="chip${state.filtreSessions === "actives" ? " active" : ""}" data-f="actives">Actives</button>
    <button class="chip${state.filtreSessions === "recentes" ? " active" : ""}" data-f="recentes">R\xE9centes</button>
    <button class="chip${state.filtreSessions === "toutes" ? " active" : ""}" data-f="toutes">Toutes</button>
    <select class="chip" id="sel-projet" title="Filtrer par projet">
      <option value="">Par projet\u2026</option>
      ${projets.map((p) => `<option value="${esc(p)}"${state.filtreSessions === "projet:" + p ? " selected" : ""}>${esc(p)}</option>`).join("")}
    </select>
    <span style="color:var(--muted); font-size:11px; margin-left:auto;">${all.length} session(s) factory</span>
  </div>`;
  const filtres = all.filter(filtre);
  h2 += `<div class="two-col"><div class="panel" style="max-height:calc(100vh - 190px); overflow-y:auto;"><h3>Sessions factory</h3>`;
  if (filtres.length === 0) h2 += `<div class="empty">Aucune session pour ce filtre.</div>`;
  for (const s of filtres) h2 += sessionRow(s);
  h2 += `</div><div class="panel" id="sess-detail">`;
  const sel = all.find((s) => s.sid === state.sessionSel) ?? filtres[0];
  if (sel) h2 += detailHTML(sel);
  else h2 += `<div class="empty">Cliquez une session.</div>`;
  h2 += `</div></div>`;
  root.innerHTML = h2;
  root.querySelectorAll("#sess-filters .chip[data-f]").forEach((b2) => {
    b2.addEventListener("click", () => {
      state.filtreSessions = b2.dataset.f;
      renderSessions(data);
    });
  });
  const selEl = root.querySelector("#sel-projet");
  selEl.addEventListener("change", () => {
    state.filtreSessions = selEl.value ? "projet:" + selEl.value : "toutes";
    renderSessions(data);
  });
  root.querySelectorAll(".session-card").forEach((c) => {
    c.addEventListener("click", () => {
      state.sessionSel = c.dataset.sid;
      renderSessions(data);
    });
  });
}
function registerSessions() {
  registerView("sessions", () => loadInto("sessions", "fd_sessions", void 0, renderSessions));
}

// src/ui/projects.ts
function extraProjet(p) {
  if (!p.repo) return `<div class="extra"><div class="row"><span class="k">repo</span><span class="v">pas de repo local (F19) \u2014 carte sans donn\xE9es git</span></div></div>`;
  let h2 = `<div class="extra">`;
  if (p.branches) h2 += `<div class="row"><span class="k">branches</span><span class="v">${p.branches.map((b2) => esc(b2.nom) + (b2.courante ? " \u2605" : "")).join(", ")}</span></div>`;
  if (p.tags && p.tags.length) h2 += `<div class="row"><span class="k">tags</span><span class="v">${p.tags.map((t) => "\u25C6 " + esc(t.nom)).join(", ")}</span></div>`;
  if (p.remote) {
    const syn = p.synchro ? esc(p.synchro.label) : "\u2014";
    h2 += `<div class="row"><span class="k">remote</span><span class="v mono">${esc(p.remote)}</span></div>`;
    h2 += `<div class="row"><span class="k">synchro origin</span><span class="v"><span class="badge ${p.synchro && p.synchro.ahead === 0 && p.synchro.behind === 0 ? "ok" : "warn"}">${syn}</span></span></div>`;
  } else {
    h2 += `<div class="row"><span class="k">remote</span><span class="v">aucun \u2014 \xE9tat local seul (F20), aucune requ\xEAte r\xE9seau</span></div>`;
  }
  if (p.github) {
    const prs = p.github.prs ?? [];
    const ck = p.github.checks ?? {};
    const ckTxt = ck.total > 0 ? `${ck.total} checks \xB7 ${ck.echec} en \xE9chec \xB7 ${ck.en_cours} en cours` : "aucun check";
    h2 += `<div class="row"><span class="k">GitHub</span><span class="v">${prs.length} PR ouverte(s) \xB7 ${ckTxt}</span></div>`;
    for (const pr of prs.slice(0, 3)) {
      h2 += `<div class="row"><span class="k">PR #${pr.number}</span><span class="v" title="${esc(pr.title)}">${esc(pr.title)} \u2014 ${esc(pr.user)} (${esc(pr.branche)})</span></div>`;
    }
  }
  if (p.commits_recents && p.commits_recents.length) {
    h2 += `<div class="row"><span class="k">commits r\xE9cents</span><span class="v">${p.commits_recents.map((c) => `<span class="mono">${esc(c.court)}</span> ${esc(c.sujet)}`).join("<br>")}</span></div>`;
  }
  h2 += `<div class="row"><span class="k">fichiers modifi\xE9s</span><span class="v">${p.fichiers_modifies ?? 0}</span></div>`;
  if (p.stats_fichiers) {
    const ext = Object.entries(p.stats_fichiers.par_ext ?? {}).slice(0, 6).map(([e, n]) => `${n} ${esc(e)}`).join(" \xB7 ");
    h2 += `<div class="row"><span class="k">fichiers repo</span><span class="v">${p.stats_fichiers.total} fichiers \u2014 ${ext}</span></div>`;
  }
  if (p.livrables_detail && p.livrables_detail.length) {
    h2 += `<div class="row"><span class="k">livrables</span><span class="v">${p.livrables_detail.slice(0, 3).map((l3) => `<span class="kind ${esc(l3.kind)}">${esc(l3.kind)}</span> ${esc(l3.chemin)} (${fmtTaille(l3.taille)})`).join("<br>")}</span></div>`;
  }
  h2 += `</div>`;
  return h2;
}
function renderProjects(data) {
  const root = document.querySelector("#view-projects");
  if (!root) return;
  let h2 = `<div class="proj-grid" id="projects-cards">`;
  for (const p of data.projets ?? []) {
    h2 += `<div class="proj-card" data-proj="${esc(p.nom)}" title="${esc(p.nom)} \u2014 ${esc(p.etat)}">`;
    h2 += carteProjetInner(p);
    h2 += extraProjet(p);
    h2 += `</div>`;
  }
  h2 += `</div>`;
  root.innerHTML = h2;
  root.querySelectorAll(".proj-card").forEach((c) => {
    c.addEventListener("click", () => {
      state.detailProjet = c.dataset.proj;
      state.sub = "d-overview";
      showView("detail");
    });
  });
}
function registerProjects() {
  registerView("projects", () => loadInto("projects", "fd_projets", void 0, renderProjects));
}

// node_modules/marked/lib/marked.esm.js
function G() {
  return { async: false, breaks: false, extensions: null, gfm: true, hooks: null, pedantic: false, renderer: null, silent: false, tokenizer: null, walkTokens: null };
}
var $ = G();
function ge(l3) {
  $ = l3;
}
var N = { exec: () => null };
function j(l3) {
  let e = [];
  return (t) => {
    let n = Math.max(0, Math.min(3, t - 1)), r = e[n];
    return r || (r = l3(n), e[n] = r), r;
  };
}
function h(l3, e = "") {
  let t = typeof l3 == "string" ? l3 : l3.source, n = { replace: (r, s) => {
    let o = typeof s == "string" ? s : s.source;
    return o = o.replace(b.caret, "$1"), t = t.replace(r, o), n;
  }, getRegex: () => new RegExp(t, e) };
  return n;
}
var ze = ((l3 = "") => {
  try {
    return !!new RegExp("(?<=1)(?<!1)" + l3);
  } catch {
    return false;
  }
})();
var Me = "^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)";
var b = { codeRemoveIndent: /^(?: {0,3}\t| {1,4})/gm, listInterruptsParagraph: /^ {0,3}(?:[*+-]|0{0,8}1[.)])[ \t]+[^ \t\n]/, outputLinkReplace: /\\([\[\]])/g, indentCodeCompensation: /^( {1,3})(?:`{3}|~{3})/, beginningSpace: /^[ \t]{1,3}/, endingHash: /#$/, startingSpaceChar: /^ /, endingSpaceChar: / $/, endingSpaceTabChar: /[ \t]$/, nonSpaceChar: /[^ ]/, newLineCharGlobal: /\n/g, tabCharGlobal: /\t/g, leadingSpaceTab: /^[ \t]+/, multipleSpaceGlobal: /\s+/g, multipleSpaceTabGlobal: /[ \t\r\n]+/g, blankLine: /^[ \t]*$/, doubleBlankLine: /\n[ \t]*\n[ \t]*$/, textIndentedContinuation: /^(?:\n(?: {4}| {0,3}\t)[ \t]*[^ \t\n][^\n]*)+/, blockquoteStart: /^ {0,3}>/, blockquoteSetextReplace: /\n {0,3}((?:=+|-+)[ \t]*)(?=\n|$)/g, blockquoteSetextReplace2: /^ {0,3}>[ \t]?/gm, blockquoteMarkerWhitespace: /^( {0,3}>)(\t[ \t]*)/gm, blockquoteFenceOpen: /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/, blockquoteFenceClose: /^ {0,3}(`{3,}|~{3,})[ \t]*$/, blockquoteListItemStart: /^ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|$)/, nestedBlockMarker: /^ {0,3}(?:(?:[*+-]|\d{1,9}[.)])(?: |$)|> ?)/, listReplaceNesting: /^ {1,4}(?=( {4})*[^ ])/g, listIsTask: /^\[[ xX]\][ \t]+\S/, listReplaceTask: /^\[[ xX]\][ \t]+/, listTaskCheckbox: /\[[ xX]\]/, anyLine: /\n.*\n/, hrefBrackets: /^<(.*)>$/, tableHeader: new RegExp(Me + "(?:\\n|$)"), tableDelimiter: /[:|]/, tableAlignChars: /^\||\| *$/g, tableRowBlankLine: /\n[ \t]*$/, tableAlignRight: /^ *-+: *$/, tableAlignCenter: /^ *:-+: *$/, tableAlignLeft: /^ *:-+ *$/, startATag: /^<a /i, endATag: /^<\/a>/i, startPreScriptTag: /^<(pre|code|kbd|script)(\s|>)/i, endPreScriptTag: /^<\/(pre|code|kbd|script)(\s|>)/i, startAngleBracket: /^</, endAngleBracket: />$/, pedanticHrefTitle: /^([^'"]*[^\s])\s+(['"])(.*)\2/, unicodeAlphaNumeric: /[\p{L}\p{N}]/u, numericCharacterReference: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));/, numericCharacterReferenceOrAmpersand: /&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g, escapeTest: /[&<>"']/, escapeReplace: /[&<>"']/g, escapeTestNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/, escapeReplaceNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g, caret: /(^|[^\[])\^/g, percentDecode: /%25/g, findPipe: /\|/g, splitPipe: / \|/, slashPipe: /\\\|/g, carriageReturn: /\r\n|\r/g, spaceLine: /^ +$/gm, notSpaceStart: /^\S*/, endingNewline: /\n$/, listItemRegex: (l3) => new RegExp(`^( {0,3}${l3})((?:[	 ][^\\n]*)?(?:\\n|$))`), nextBulletRegex: j((l3) => new RegExp(`^ {0,${l3}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`)), hrRegex: j((l3) => new RegExp(`^ {0,${l3}}((?:-[ 	]*){3,}|(?:_[ 	]*){3,}|(?:\\*[ 	]*){3,})(?:\\n+|$)`)), fencesBeginRegex: j((l3) => new RegExp(`^ {0,${l3}}(?:\`{3,}(?=[^\`\\n]*(?:\\n|$))|~~~)`)), headingBeginRegex: j((l3) => new RegExp(`^ {0,${l3}}#{1,6}(?:\\s|$)`)), pedanticHeadingBeginRegex: j((l3) => new RegExp(`^ {0,${l3}}#`)), htmlBeginRegex: j((l3) => new RegExp(`^ {0,${l3}}(?:</?(?:${me})(?:[ \\t]+|$|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)`, "i")), blockquoteBeginRegex: j((l3) => new RegExp(`^ {0,${l3}}>`)), nestedContainerMarkers: /^(?: {0,3}(?:(?:[*+-]|\d{1,9}[.)])[ \t]+|>[ \t]?))+/ };
var Ye = /^(?:[ \t]*(?:\n|$))+/;
var et = /^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/;
var tt = /^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}(?:(?=`)\1`*|(?=~)\1~*)[ \t]*(?=\n|$)|$)/;
var ee = /^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/;
var nt = /^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/;
var fe = / {0,3}(?:[*+-]|\d{1,9}[.)])/;
var me = "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul";
var te = h(" {0,3}(?:</?(?:tag)(?:[ \\t]+|\\n|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)").replace("tag", me).getRegex();
var Be = /^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?![ \t]*\n|bull |fences|blockquote|heading|hr|html|table))+?)\n {0,3}(=+|-+)[ \t]*(?:\n+|$)/;
var De = h(Be).replace(/bull/g, fe).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}(?:\s|$)/).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/\|table/g, "").replace(/html/g, te).getRegex();
var rt = h(Be).replace(/bull/g, fe).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}(?:\s|$)/).replace(/hr/g, / {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/table/g, / {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).replace(/html/g, te).getRegex();
var xe = /^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table|[ \t]+\n)[^\n]+)*)/;
var st = /^[^\n]+/;
var be = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\\n]|\n(?![ \t]*\n))+/;
var it = h(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<(?:\\.|[^\n<>\\])*>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label", be).replace("title", /(?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\\n]|\n(?!\n))*'|\((?:\\[\s\S]|[^()\\])*\))/).getRegex();
var ot = h(/^(bull)([ \t][^\n]*?)?(?:\n|$)/).replace(/bull/g, fe).getRegex();
var Re = /<!--(?:-?>|[\s\S]*?(?:-->|$))/;
var at = h("^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n*|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>[^\\n]*\\n*|$)|<![A-Z][\\s\\S]*?(?:>[^\\n]*\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>[^\\n]*\\n*|$)|</?(tag)(?:[ \\t]+|\\n|/?>|$)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!(?:script|pre|style|textarea)(?![a-z0-9-]))([a-z][a-z0-9-]*)(?:attribute)*?[ \\t]*/?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</[a-z][a-z0-9-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))", "i").replace("comment", Re).replace("tag", me).replace("attribute", /[ \t]+[a-zA-Z:_][\w.:-]*(?:[ \t]*=[ \t]*"[^"\n]*"|[ \t]*=[ \t]*'[^'\n]*'|[ \t]*=[ \t]*[^\s"'=<>`]+)?/).getRegex();
var qe = (l3) => h(xe).replace("hr", ee).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("|table", "").replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", l3).replace("html", te).getRegex();
var lt = qe(b.listInterruptsParagraph);
var ut = qe(/ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|\n|$)/);
var Le = / {0,3}> ?(?:(?!blank)(paragraph)|[^\n]*)(?:\n|$)/;
var pt = h(/^(first)(?:next)*/).replace("first", h(Le).replace("blank", /[ \t]*(?:\n|$)| {4}/).getRegex()).replace("next", h(Le).replace("blank", /[ \t]*(?:\n|$)/).getRegex()).replace(/paragraph/g, ut).getRegex();
var Oe = { blockquote: pt, code: et, def: it, fences: tt, heading: nt, hr: ee, html: at, lheading: De, list: ot, newline: Ye, paragraph: lt, table: N, text: st };
var ct = h(Me + "(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr", ee).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("blockquote", " {0,3}>").replace("code", "(?: {4}| {0,3}	)[^\\n]").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", " {0,3}(?:[*+-]|0{0,8}1[.)])[ \\t]").replace("html", te).getRegex();
var ht = { ...Oe, lheading: rt, table: ct, paragraph: h(xe).replace("hr", ee).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("table", b.tableHeader).replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list", b.listInterruptsParagraph).replace("html", te).getRegex() };
var dt = { ...Oe, html: h(`^ *(?:comment(?: *\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1>(?: *\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?>(?: *\\n{2,}|\\s*$))`).replace("comment", Re).replace(/tag/g, "(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(), def: /^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/, heading: /^(#{1,6})(.*)(?:\n+|$)/, fences: N, lheading: /^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/, paragraph: h(xe).replace("hr", ee).replace("heading", ` *#{1,6} *[^
]`).replace("|table", "").replace("blockquote", " {0,3}>").replace("|fences", "").replace("|list", "").replace("|html", "").replace("|tag", "").replace("lheading", De).getRegex() };
var gt = /^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/;
var kt = /^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/;
var He = /^( {2,}|\\)\n(?!\s*$)[ \t]*/;
var ft = /^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/;
var E = /[\p{P}\p{S}]/u;
var Q = /[\s\p{P}\p{S}]/u;
var ne = /[^\s\p{P}\p{S}]/u;
var mt = h(/^((?![*_])punctSpace)/, "u").replace(/punctSpace/g, Q).getRegex();
var xt = /[\p{Pi}\p{Ps}"']/u;
var ve = /(?!~)[\p{P}\p{S}]/u;
var bt = /(?!~)[\s\p{P}\p{S}]/u;
var Rt = /(?:[^\s\p{P}\p{S}]|~)/u;
var Ot = h(/link|precode-code|html/, "g").replace("link", /\[(?:[^\[\]`]|(?<a>`+)[^`]+\k<a>(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)/).replace("precode-", ze ? "(?<!`)()" : "(^^|[^`])").replace("code", /(?<b>`+)[^`]+\k<b>(?!`)/).replace("html", /<(?! )[^<>]*?>/).getRegex();
var Ze = /^(?:\*+(?:((?!\*)punct)|([^\s*]))?)|^_+(?:((?!_)punct)|([^\s_]))?/;
var Tt = h(Ze, "u").replace(/punct/g, E).getRegex();
var wt = h(Ze, "u").replace(/punct/g, ve).getRegex();
var Pt = /^(?:\*+(?:((?!\*)(?!openQuote)punct)|([^\s*]))?)|^_+(?:((?!_)(?!openQuote)punct)|([^\s_]))?/;
var yt = h(Pt, "u").replace(/openQuote/g, xt).replace(/punct/g, E).getRegex();
var je = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)";
var St = h(je, "gu").replace(/notPunctSpace/g, ne).replace(/punctSpace/g, Q).replace(/punct/g, E).getRegex();
var _t = h(je, "gu").replace(/notPunctSpace/g, Rt).replace(/punctSpace/g, bt).replace(/punct/g, ve).getRegex();
var $t = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)[\\s](\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|(?:(?!\\*)punct|notPunctSpace)(\\*+)(?!\\*)(?=notPunctSpace)";
var Ct = h($t, "gu").replace(/notPunctSpace/g, ne).replace(/punctSpace/g, Q).replace(/punct/g, E).getRegex();
var It = h("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)", "gu").replace(/notPunctSpace/g, ne).replace(/punctSpace/g, Q).replace(/punct/g, E).getRegex();
var Lt = "^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)[\\s](_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)|(?:(?!_)punct|notPunctSpace)(_+)(?!_)(?=notPunctSpace)";
var At = h(Lt, "gu").replace(/notPunctSpace/g, ne).replace(/punctSpace/g, Q).replace(/punct/g, E).getRegex();
var Et = h(/^~~?(?:((?!~)punct)|[^\s~])/, "u").replace(/punct/g, E).getRegex();
var zt = "^[^~]+(?=[^~])|(?!~)punct(~~?)(?=[\\s]|$)|notPunctSpace(~~?)(?!~)(?=punctSpace|$)|(?!~)punctSpace(~~?)(?=notPunctSpace)|[\\s](~~?)(?!~)(?=punct)|(?!~)punct(~~?)(?!~)(?=punct)|notPunctSpace(~~?)(?=notPunctSpace)";
var Mt = h(zt, "gu").replace(/notPunctSpace/g, ne).replace(/punctSpace/g, Q).replace(/punct/g, E).getRegex();
var Bt = h(/\\(punct)/, "gu").replace(/punct/g, E).getRegex();
var Dt = h(/(`+)(?:[^`]|[^`][\s\S]*?[^`])\1(?!`)|`+|\\(punct)/, "gu").replace(/punct/g, E).getRegex();
var qt = h(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme", /[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email", /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex();
var Ht = h(Re).replace("(?:-->|$)", "-->").getRegex();
var vt = h("^comment|^</[a-zA-Z][a-zA-Z0-9-]*\\s*>|^<[a-zA-Z][a-zA-Z0-9-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment", Ht).replace("attribute", /\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex();
var Ne = /\[(?:\\[\s\S]|[^\[\]\\])*\]/;
var le = h(/(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\])|[^\[\]\\`])*?/).replace("brackets", Ne).getRegex();
var ue = /\\[^ \t\n\x00-\x1f]|\\(?=[ \t\n])|[^ \t\n\x00-\x1f\\()]/;
var Zt = h(/\((?:char)*\)/).replace("char", ue).getRegex();
var jt = h(/\((?:char|p1)*\)/).replace("char", ue).replace("p1", Zt).getRegex();
var Nt = h(/\((?:char|p2)*\)/).replace("char", ue).replace("p2", jt).getRegex();
var Ft = h(/(?!<)(?:char|p3)+/).replace("char", ue).replace("p3", Nt).getRegex();
var Gt = h(/^!?\[(label)\]\([ \t\n]*(href)(?:(?:[ \t]+(?:\n[ \t]*)?|\n[ \t]*)(title))?[ \t\n]*\)/).replace("label", le).replace("href", h(/<(?:\\.|[^\n<>\\])*>|bareHref|(?=\))/).replace("bareHref", Ft).getRegex()).replace("title", /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\((?:\\[\s\S]|[^)\\])*\)/).getRegex();
var Qt = h(/^!?\[(label)\]\[(ref)\]/).replace("label", le).replace("ref", be).getRegex();
var Wt = h(/^!?\[(ref)\](?:\[\])?/).replace("ref", be).getRegex();
var Ae = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\]){1,999}/;
var Ut = h(/(?:[^\[\]\\`]*(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\]))){0,999}?[^\[\]\\`]*?/).replace("brackets", Ne).getRegex();
var Kt = h("reflink|nolink(?!\\()", "g").replace("reflink", h(/^!?\[(label)\]\[(ref)\]/).replace("label", Ut).replace("ref", Ae).getRegex()).replace("nolink", h(/^!?\[(ref)\](?:\[\])?/).replace("ref", Ae).getRegex()).getRegex();
var Ee = /[hH][tT][tT][pP][sS]?|[fF][tT][pP]/;
var Xt = /[A-Za-z0-9._+-]+@[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/;
var Vt = h(/(?:mailto:email|xmpp:email(?:\/[A-Za-z0-9@.]+)?)/).replace(/email/g, Xt).getRegex();
var Te = { _backpedal: N, anyPunctuation: Bt, anyPunctuationOutsideCode: Dt, autolink: qt, blockSkip: Ot, br: He, code: kt, del: N, delLDelim: N, delRDelim: N, emStrongLDelim: Tt, emStrongRDelimAst: St, emStrongRDelimUnd: It, escape: gt, link: Gt, nolink: Wt, punctuation: mt, reflink: Qt, reflinkSearch: Kt, tag: vt, text: ft, url: N };
var Jt = { ...Te, emStrongLDelim: yt, emStrongRDelimAst: Ct, emStrongRDelimUnd: At, link: h(/^!?\[(label)\]\((.*?)\)/).replace("label", le).getRegex(), reflink: h(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label", le).getRegex() };
var ke = { ...Te, emStrongRDelimAst: _t, emStrongLDelim: wt, delLDelim: Et, delRDelim: Mt, url: h(/^emailProtocol|^((?:protocol):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/).replace("emailProtocol", Vt).replace("protocol", Ee).replace("email", /[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/).getRegex(), _backpedal: /(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/, del: /^(~~?)(?=[^\s~])((?:\\[\s\S]|[^\\])*?(?:\\[\s\S]|[^\s~\\]))\1(?=[^~]|$)/, text: h(/^(?:[A-Za-z0-9.+-]+(?=@)|[^a-zA-Z0-9](?=emailProtocol)|(`+|~+|[^`~])(?:(?=[`~])|(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|protocol:\/\/|wwwStart|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9](?=emailProtocol)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@))))/).replace("protocol", Ee).replace(/emailProtocol/g, /(?:mailto|xmpp):/).replace("wwwStart", ze ? "(?<![^\\s*_~(])www\\." : "www\\.").getRegex() };
var Yt = { ...ke, br: h(He).replace("{2,}", "*").getRegex(), text: h(ke.text).replace("\\b_", "\\b_| {2,}\\n").replace(/\{2,\}/g, "*").getRegex() };
var re = { normal: Oe, gfm: ht, pedantic: dt };
var W = { normal: Te, gfm: ke, breaks: Yt, pedantic: Jt };
var en = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
var Fe = (l3) => en[l3];
function P(l3, e) {
  if (e) {
    if (b.escapeTest.test(l3)) return l3.replace(b.escapeReplace, Fe);
  } else if (b.escapeTestNoEncode.test(l3)) return l3.replace(b.escapeReplaceNoEncode, Fe);
  return l3;
}
function Qe(l3) {
  return b.numericCharacterReference.test(l3) ? l3.replace(b.numericCharacterReferenceOrAmpersand, (e, t, n) => {
    if (t === void 0 && n === void 0) return "&amp;";
    let r = t === void 0 ? Number.parseInt(n, 16) : Number.parseInt(t, 10);
    return r === 0 || r > 1114111 || r >= 55296 && r <= 57343 ? "\uFFFD" : r === 38 ? "&amp;" : String.fromCodePoint(r);
  }) : l3;
}
function we(l3) {
  try {
    l3 = encodeURI(l3).replace(b.percentDecode, "%");
  } catch {
    return null;
  }
  return l3;
}
function pe(l3, e) {
  let t = l3.replace(b.findPipe, (s, o, i) => {
    let a = false, p = o;
    for (; --p >= 0 && i[p] === "\\"; ) a = !a;
    return a ? "|" : " |";
  }), n = t.split(b.splitPipe), r = 0;
  if (n[0].trim() || n.shift(), n.length > 0 && !n.at(-1)?.trim() && n.pop(), e) if (n.length > e) n.splice(e);
  else for (; n.length < e; ) n.push("");
  for (; r < n.length; r++) n[r] = n[r].trim().replace(b.slashPipe, "|");
  return n;
}
function z(l3, e, t) {
  let n = l3.length;
  if (n === 0) return "";
  let r = 0;
  for (; r < n; ) {
    let s = l3.charAt(n - r - 1);
    if (s === e && !t) r++;
    else if (s !== e && t) r++;
    else break;
  }
  return l3.slice(0, n - r);
}
function Pe(l3) {
  let e = l3.split(`
`), t = e.length - 1;
  for (; t >= 0 && b.blankLine.test(e[t]); ) t--;
  return e.length - t <= 2 ? l3 : e.slice(0, t + 1).join(`
`);
}
function K(l3, e = false) {
  let t = e ? b.multipleSpaceGlobal : b.multipleSpaceTabGlobal;
  return l3.trim().replace(t, " ").toLowerCase().toUpperCase().toLowerCase();
}
function ye(l3, e) {
  if (l3.indexOf(e[0]) === -1 && l3.indexOf(e[1]) === -1) return -1;
  let t = 0;
  for (let n = 0; n < l3.length; n++) if (l3[n] === "\\") n++;
  else if (l3[n] === e[0]) t++;
  else if (l3[n] === e[1] && (t--, t < 0)) return n;
  return t > 0 ? -2 : -1;
}
var U = /* @__PURE__ */ new WeakMap();
function Se(l3) {
  let e = { "*": -1, _: -1 }, t = -1, n = l3.length;
  for (let r = 0; r < n; r++) {
    let s = l3[r];
    if (s !== "*" && s !== "_" && s !== "~") continue;
    let o = r === 0 ? `
` : l3[r - 1], i = r + 1;
    for (; i < n && l3[i] === s; ) i++;
    o !== " " && o !== "	" && o !== `
` && o !== "\r" && o !== "\f" && (s === "~" ? t = r : e[s] = r), r = i - 1;
  }
  return { maskedSrc: l3, lastPossibleEmStrongCloserIndex: e, lastPossibleDelCloserIndex: t };
}
function We(l3, e) {
  let t = Se(e), n = U.get(l3);
  n ? n.push(t) : U.set(l3, [t]);
}
function Ue(l3) {
  let e = U.get(l3);
  e && (e.pop(), e.length === 0 && U.delete(l3));
}
function ce(l3, e, t) {
  let n = U.get(l3)?.at(-1);
  return n && n.maskedSrc === e ? n.lastPossibleEmStrongCloserIndex[t] : Se(e).lastPossibleEmStrongCloserIndex[t];
}
function he(l3, e) {
  let t = U.get(l3)?.at(-1);
  return t && t.maskedSrc === e ? t.lastPossibleDelCloserIndex : Se(e).lastPossibleDelCloserIndex;
}
function X(l3, e = 0) {
  let t = e, n = "";
  for (let r of l3) if (r === "	") {
    let s = 4 - t % 4;
    n += " ".repeat(s), t += s;
  } else n += r, t++;
  return n;
}
function Ke(l3) {
  let e, t = false;
  return l3.map((n) => {
    if (t) return n;
    let { depth: r, expanded: s, keptIndent: o, content: i } = tn(n, e?.depth ?? 1 / 0);
    if (e?.depth !== r && (e = void 0), e) {
      let p = b.blockquoteFenceClose.exec(i)?.[1];
      return !p || p[0] !== e.marker[0] || p.length < e.marker.length ? o : (e = void 0, s);
    }
    if (t = b.blockquoteListItemStart.test(i), t) return n;
    let a = b.blockquoteFenceOpen.exec(i)?.[1];
    return a && (e = { marker: a, depth: r }), s;
  }).join(`
`);
}
function tn(l3, e) {
  let t = 0, n = 0, r = 0, s = 0, o = "";
  for (; r < e; ) {
    let u = t, d = n;
    for (; l3[u] === " " || l3[u] === "	"; ) d += Ge(l3[u], d), u++;
    if (l3[u] !== ">" || d - s > 3) break;
    o += " ".repeat(d - n) + ">", r++, t = u + 1, n = d + 1, s = l3[t] === " " || l3[t] === "	" ? n + 1 : n;
  }
  if (r === 0) return { depth: r, expanded: l3, keptIndent: l3, content: l3 };
  let i = "", a = "";
  for (; (l3[t] === " " || l3[t] === "	") && n < s + 4; ) {
    let u = Ge(l3[t], n);
    i += " ".repeat(u), a += n < s && u > 1 ? " ".repeat(u) : l3[t], n += u, t++;
  }
  let p = l3.slice(t);
  return { depth: r, expanded: o + i + p, keptIndent: o + a + p, content: " ".repeat(Math.max(0, n - s)) + p };
}
function Ge(l3, e) {
  return l3 === "	" ? 4 - e % 4 : 1;
}
function nn(l3, e) {
  let t = "";
  for (let n = 0; n < l3.length; n++) {
    if (l3[n] === "`") {
      let r = e.inline.code.exec(l3.slice(n));
      if (r) {
        t += r[0], n += r[0].length - 1;
        continue;
      }
    }
    if (l3[n] === "\\" && (l3[n + 1] === "[" || l3[n + 1] === "]")) {
      t += l3[n + 1], n++;
      continue;
    }
    t += l3[n];
  }
  return t;
}
function Xe(l3, e, t, n, r) {
  let s = e.href, o = e.title || null, i = nn(l3[1], r), a = l3[0].charAt(0) === "!", p = n.state.inLink, u = n.state.linkEmitted, d = n.state.inRawBlock;
  n.state.inLink = true, n.state.linkEmitted = false;
  let k = n.inlineTokens(i), g = n.state.linkEmitted;
  if (n.state.linkEmitted = u, n.state.inLink = p, !a) {
    if (g) {
      n.state.inRawBlock = d;
      return;
    }
    n.state.linkEmitted = true;
  }
  return { type: a ? "image" : "link", raw: t, href: s, title: o, text: i, tokens: k };
}
function rn(l3, e, t, n) {
  let r = l3.match(t.other.indentCodeCompensation);
  if (r === null) return e;
  let s = r[1].length;
  return e.split(`
`).map((o) => {
    let i = o.match(t.other.beginningSpace);
    if (i === null) return o;
    let [a] = i, p = a.indexOf("	");
    if (p !== -1 && p < s) {
      if (n) return " ".repeat(4 - s) + o.slice(p + 1);
      if (l3[s] === "~") return o;
    }
    return o.slice(Math.min(a.length, s));
  }).join(`
`);
}
function Ve(l3, e, t, n) {
  if (!e.includes("<")) return false;
  for (let r = 0; r < e.length; r++) {
    if (e[r] === "\\") {
      r++;
      continue;
    }
    if (e[r] === "`") {
      let i = n.inline.code.exec(e.slice(r));
      if (i) {
        r += i[0].length - 1;
        continue;
      }
    }
    if (e[r] !== "<") continue;
    let s = l3.slice(t + r), o = n.inline.tag.exec(s) || n.inline.autolink.exec(s);
    if (o) {
      if (o[0].length > e.length - r) return true;
      r += o[0].length - 1;
    }
  }
  return false;
}
var C = class {
  options;
  rules;
  lexer;
  constructor(e) {
    this.options = e || $;
  }
  space(e) {
    let t = this.rules.block.newline.exec(e);
    if (t && t[0].length > 0) return { type: "space", raw: t[0] };
  }
  code(e) {
    let t = this.rules.block.code.exec(e);
    if (t) {
      let n = this.options.pedantic ? t[0] : Pe(t[0]), r = n.replace(this.rules.other.codeRemoveIndent, "");
      return { type: "code", raw: n, codeBlockStyle: "indented", text: r };
    }
  }
  fences(e) {
    let t = this.rules.block.fences.exec(e);
    if (t) {
      let n = t[0], r = rn(n, t[3] || "", this.rules, this.lexer.state.top && !this.lexer.state.inBlockquote);
      t[3] !== void 0 && (r === "" || r.endsWith(`
`)) && (r += `
`);
      let s = t[2];
      if (s) {
        let o = 0, i = s.length;
        for (; o < i && (s[o] === " " || s[o] === "	"); ) o++;
        for (; i > o && (s[i - 1] === " " || s[i - 1] === "	"); ) i--;
        s = s.slice(o, i).replace(this.rules.inline.anyPunctuation, "$1");
      }
      return { type: "code", raw: n, lang: s, text: r };
    }
  }
  heading(e) {
    let t = this.rules.block.heading.exec(e);
    if (t) {
      let n = t[2].trim();
      if (this.rules.other.endingHash.test(n)) {
        let r = z(n, "#");
        (this.options.pedantic || !r || this.rules.other.endingSpaceTabChar.test(r)) && (n = r.trim());
      }
      return { type: "heading", raw: z(t[0], `
`), depth: t[1].length, text: n, tokens: this.lexer.inline(n) };
    }
  }
  hr(e) {
    let t = this.rules.block.hr.exec(e);
    if (t) return { type: "hr", raw: z(t[0], `
`) };
  }
  blockquote(e) {
    let t = this.rules.block.blockquote.exec(e);
    if (t) {
      let n = z(t[0], `
`).split(`
`), r = "", s = "", o = [];
      for (; n.length > 0; ) {
        let i = false, a = [], p;
        for (p = 0; p < n.length; p++) if (this.rules.other.blockquoteStart.test(n[p])) a.push(n[p]), i = true;
        else if (!i) a.push(n[p]);
        else break;
        n = n.slice(p);
        let u = a.join(`
`), k = (this.lexer.state.top && !this.lexer.state.inBlockquote && u.includes("	") ? Ke(a) : u).replace(this.rules.other.blockquoteMarkerWhitespace, (w, f, m) => m.startsWith(" ") ? f + " " + m.slice(1) : f + X(m, f.length)).replace(this.rules.other.blockquoteSetextReplace, `
    $1`).replace(this.rules.other.blockquoteSetextReplace2, "");
        r = r ? `${r}
${u}` : u, s = s ? `${s}
${k}` : k;
        let g = this.lexer.state.top, c = this.lexer.state.inBlockquote, R = this.lexer.state.lastToken;
        if (this.lexer.state.top = true, this.lexer.state.inBlockquote = true, this.lexer.blockTokens(k, o, true), this.lexer.state.top = g, this.lexer.state.inBlockquote = c, n.length === 0) break;
        let x = o.at(-1);
        if (x?.type === "code" || x?.type === "heading" || x?.type === "hr" || x?.type === "html" || x?.type === "table") break;
        if (x?.type === "blockquote") {
          let w = x, f = n.join(`
`), m = w.raw + `
` + f.replace(this.rules.other.blockquoteSetextReplace2, "");
          this.lexer.state.inBlockquote = true, this.lexer.state.lastToken = o.at(-2);
          let _ = this.blockquote(m);
          this.lexer.state.inBlockquote = c, this.lexer.state.lastToken = R, o[o.length - 1] = _;
          let T = m.substring(_.raw.length).replace(/^\n/, ""), H = T ? T.split(`
`).length : 0, D = H ? n.slice(0, -H) : n;
          if (D.length > 0 && (r = `${r}
${D.join(`
`)}`), s = s.substring(0, s.length - w.text.length) + _.text, n = n.slice(D.length), n.length > 0 && this.rules.other.blockquoteStart.test(n[0])) continue;
          break;
        } else if (x?.type === "list") {
          let w = x, f = w.raw + `
` + n.join(`
`);
          this.lexer.state.inBlockquote = true, this.lexer.state.lastToken = o.at(-2);
          let m = this.list(f);
          this.lexer.state.top = g, this.lexer.state.inBlockquote = c, this.lexer.state.lastToken = R, o[o.length - 1] = m;
          let _ = m.raw.length > w.raw.length ? f.slice(w.raw.length + 1, m.raw.length).split(`
`).length : 0;
          if (_ > 0) {
            let T = n.slice(0, _).join(`
`);
            r = `${r}
${T}`, s = `${s}
${T}`;
          }
          if (n = n.slice(_), n.length > 0 && !this.rules.other.blockquoteStart.test(n[0])) break;
          continue;
        }
      }
      return { type: "blockquote", raw: r, tokens: o, text: s };
    }
  }
  list(e) {
    let t = this.rules.block.list.exec(e);
    if (t) {
      if (!this.options.pedantic && this.lexer.state.lastToken?.type === "text" && !this.rules.other.listInterruptsParagraph.test(e)) return;
      let n = e, r = () => n.length - e.length, s = t[1].trim(), o = s.length > 1, i = { type: "list", raw: "", ordered: o, start: o ? +s.slice(0, -1) : "", loose: false, items: [] };
      s = o ? `\\d{1,9}\\${s.slice(-1)}` : `\\${s}`, this.options.pedantic && (s = o ? s : "[*+-]");
      let a = this.rules.other.listItemRegex(s), p = false;
      for (; e; ) {
        let g = false, c = "";
        if (!(t = a.exec(e)) || this.rules.block.hr.test(e)) break;
        let R = r();
        e = e.substring(t[0].length);
        let x = t[2].split(`
`, 1)[0], w = t[1].length, f = this.options.pedantic ? X(x, w) : x.replace(this.rules.other.leadingSpaceTab, (D) => X(D, w)), m = e.split(`
`, 1)[0], _ = !f.trim(), T = 0;
        if (this.options.pedantic ? (T = 2, c = f.trimStart()) : _ ? T = w + 1 : (T = f.search(this.rules.other.nonSpaceChar), T = T > 4 ? 1 : T, c = f.slice(T), f = c, T += w), _ && this.rules.other.blankLine.test(m) && (e = e.substring(m.length + 1), g = true), !g) {
          let D = this.rules.other.nextBulletRegex(T), V = this.rules.other.hrRegex(T), ie = this.rules.other.fencesBeginRegex(T), Z = this.options.pedantic ? this.rules.other.pedanticHeadingBeginRegex(T) : this.rules.other.headingBeginRegex(T), J = this.rules.other.htmlBeginRegex(T), oe = this.rules.other.blockquoteBeginRegex(T), ae = false;
          for (; e; ) {
            let $e = e.split(`
`, 1)[0], L;
            if (m = $e, this.options.pedantic ? (m = m.replace(this.rules.other.listReplaceNesting, "  "), L = m) : L = m.replace(this.rules.other.leadingSpaceTab, (I) => X(I)), ie.test(m) || Z.test(m) || J.test(m) || oe.test(m) || D.test(m) || V.test(m)) break;
            if (L.search(this.rules.other.nonSpaceChar) >= T || !m.trim()) c += `
` + L.slice(T), ae = false;
            else {
              if (_) break;
              let I = f;
              if (!this.options.pedantic && !c.includes(`
`) && !f.includes("	")) {
                let A;
                for (; !V.test(I) && (A = this.rules.other.nestedBlockMarker.exec(I)); ) I = I.slice(A[0].length);
                if (!I.trim()) break;
              }
              if (I.replace(this.rules.other.tabCharGlobal, "    ").search(this.rules.other.nonSpaceChar) >= 4 || ie.test(I) || Z.test(I) || J.test(I) || V.test(I)) break;
              if (!this.options.pedantic && !ae) {
                let A = f.replace(this.rules.other.nestedContainerMarkers, "");
                if (this.rules.block.fences.test(A) || this.rules.block.heading.test(A) || this.rules.block.hr.test(A)) break;
              }
              let Ce = !this.options.pedantic && /^ {0,3}(?:=+|-+) *$/.test(m) && this.rules.block.lheading.test(`${f}
${m}`) ? `    ${L.replace(/^ {0,3}/, "")}` : m, de = !this.options.pedantic && !ae && L.startsWith("    ") ? this.rules.block.list.exec(f) : null;
              if (de?.[2]) {
                let A = de[1].length, Ie = de[2].replace(this.rules.other.leadingSpaceTab, (Je) => X(Je, A)), Y2 = Ie.search(this.rules.other.nonSpaceChar);
                Y2 > 0 && Y2 <= 4 && !this.rules.other.nestedBlockMarker.test(Ie.slice(Y2)) && L.search(this.rules.other.nonSpaceChar) >= A + Y2 && this.rules.other.listInterruptsParagraph.test(L.slice(A + Y2)) && (Ce = `    ${L}`);
              }
              c += `
` + Ce, ae = true;
            }
            _ = !m.trim(), e = e.substring($e.length + 1), f = L.slice(T);
          }
        }
        let H = n.slice(R, r());
        i.loose || (p ? i.loose = true : this.rules.other.doubleBlankLine.test(H) && (p = true)), i.items.push({ type: "list_item", raw: H, task: !!this.options.gfm && this.rules.other.listIsTask.test(c), loose: false, text: c, tokens: [] });
      }
      let u = i.items.at(-1);
      if (u) u.raw = u.raw.trimEnd(), u.text = u.text.trimEnd();
      else return;
      i.raw = n.slice(0, r()).trimEnd();
      let d = [], k = this.lexer.state.top;
      for (let g of i.items) if (this.lexer.state.top = false, d.push(this.lexer.inlineQueue.length), g.tokens = this.lexer.blockTokens(g.text, []), !i.loose) {
        let c = g.tokens.filter((x) => x.type === "space"), R = c.length > 0 && c.some((x) => this.rules.other.anyLine.test(x.raw));
        i.loose = R;
      }
      this.lexer.state.top = k;
      for (let g = 0; g < i.items.length; g++) {
        let c = i.items[g], R = c.tokens[0];
        if (c.task && (R?.type === "text" || R?.type === "paragraph")) {
          c.text = c.text.replace(this.rules.other.listReplaceTask, ""), R.raw = R.raw.replace(this.rules.other.listReplaceTask, ""), R.text = R.text.replace(this.rules.other.listReplaceTask, "");
          let x = this.lexer.inlineQueue;
          for (let f = d[g]; f < x.length; f++) if (x[f].tokens === R.tokens) {
            x[f].src = x[f].src.replace(this.rules.other.listReplaceTask, "");
            break;
          }
          let w = this.rules.other.listTaskCheckbox.exec(c.raw);
          if (w) {
            let f = { type: "checkbox", raw: w[0] + " ", checked: w[0] !== "[ ]" };
            c.checked = f.checked, i.loose ? c.tokens[0] && ["paragraph", "text"].includes(c.tokens[0].type) && "tokens" in c.tokens[0] && c.tokens[0].tokens ? (c.tokens[0].raw = f.raw + c.tokens[0].raw, c.tokens[0].text = f.raw + c.tokens[0].text, c.tokens[0].tokens.unshift(f)) : c.tokens.unshift({ type: "paragraph", raw: f.raw, text: f.raw, tokens: [f] }) : c.tokens.unshift(f);
          }
        } else c.task && (c.task = false);
      }
      if (i.loose) for (let g of i.items) {
        g.loose = true;
        for (let c of g.tokens) c.type === "text" && (c.type = "paragraph");
      }
      return i;
    }
  }
  html(e) {
    let t = this.rules.block.html.exec(e);
    if (t) {
      if (this.lexer.state.lastToken?.type === "paragraph" && !this.rules.other.htmlBeginRegex(4).test(e)) return;
      let n = Pe(t[0]);
      return { type: "html", block: true, raw: n, pre: t[1] === "pre" || t[1] === "script" || t[1] === "style", text: n };
    }
  }
  def(e) {
    let t = this.rules.block.def.exec(e);
    if (t) {
      if (!this.rules.other.startAngleBracket.test(t[2]) && ye(t[2], "()") !== -1) return;
      let n = K(t[1], this.options.pedantic), r = t[2] ? t[2].replace(this.rules.other.hrefBrackets, "$1").replace(this.rules.inline.anyPunctuation, "$1") : "", s = t[3] ? t[3].substring(1, t[3].length - 1).replace(this.rules.inline.anyPunctuation, "$1") : t[3];
      return { type: "def", tag: n, raw: z(t[0], `
`), href: r, title: s };
    }
  }
  table(e) {
    let t, n;
    if (this.options.gfm && !this.options.pedantic) {
      let i = this.rules.other.tableHeader.exec(e);
      if (!i || !this.rules.other.tableDelimiter.test(i[2]) || (t = pe(i[1]), n = i[2].replace(this.rules.other.tableAlignChars, "").split("|"), t.length !== n.length)) return;
    }
    let r = this.rules.block.table.exec(e);
    if (!r || !this.rules.other.tableDelimiter.test(r[2])) return;
    t ??= pe(r[1]), n ??= r[2].replace(this.rules.other.tableAlignChars, "").split("|");
    let s = r[3]?.trim() ? r[3].replace(this.rules.other.tableRowBlankLine, "").split(`
`) : [], o = { type: "table", raw: z(r[0], `
`), header: [], align: [], rows: [] };
    if (t.length === n.length) {
      for (let i of n) this.rules.other.tableAlignRight.test(i) ? o.align.push("right") : this.rules.other.tableAlignCenter.test(i) ? o.align.push("center") : this.rules.other.tableAlignLeft.test(i) ? o.align.push("left") : o.align.push(null);
      for (let i = 0; i < t.length; i++) o.header.push({ text: t[i], tokens: this.lexer.inline(t[i]), header: true, align: o.align[i] });
      for (let i of s) o.rows.push(pe(i, o.header.length).map((a, p) => ({ text: a, tokens: this.lexer.inline(a), header: false, align: o.align[p] })));
      return o;
    }
  }
  lheading(e) {
    let t = this.rules.block.lheading.exec(e);
    if (t) {
      let n = t[1].trim();
      return { type: "heading", raw: z(t[0], `
`), depth: t[2].charAt(0) === "=" ? 1 : 2, text: n, tokens: this.lexer.inline(n) };
    }
  }
  paragraph(e) {
    let t = this.rules.block.paragraph.exec(e);
    if (t) {
      let n = t[1].charAt(t[1].length - 1) === `
` ? t[1].slice(0, -1) : t[1];
      return { type: "paragraph", raw: t[0], text: n, tokens: this.lexer.inline(n) };
    }
  }
  text(e) {
    let t = this.rules.block.text.exec(e);
    if (t) {
      let n = t[0], r = t[0], s = this.rules.other.textIndentedContinuation.exec(e.slice(n.length));
      return s && (n += s[0], r += s[0].replace(this.rules.other.codeRemoveIndent, "")), { type: "text", raw: n, text: r, tokens: this.lexer.inline(r) };
    }
  }
  escape(e) {
    if (e.charCodeAt(0) !== 92) return;
    let t = this.rules.inline.escape.exec(e);
    if (t) return { type: "escape", raw: t[0], text: t[1] };
  }
  tag(e) {
    if (e.charCodeAt(0) !== 60) return;
    let t = this.rules.inline.tag.exec(e);
    if (t) return !this.lexer.state.inLink && this.rules.other.startATag.test(t[0]) ? this.lexer.state.inLink = true : this.lexer.state.inLink && this.rules.other.endATag.test(t[0]) && (this.lexer.state.inLink = false), !this.lexer.state.inRawBlock && this.rules.other.startPreScriptTag.test(t[0]) ? this.lexer.state.inRawBlock = true : this.lexer.state.inRawBlock && this.rules.other.endPreScriptTag.test(t[0]) && (this.lexer.state.inRawBlock = false), { type: "html", raw: t[0], inLink: this.lexer.state.inLink, inRawBlock: this.lexer.state.inRawBlock, block: false, text: t[0] };
  }
  link(e) {
    if (this.lexer.state.linkParenPossible === false) return;
    let t = e.charCodeAt(0);
    if (t !== 91 && t !== 33) return;
    let n = this.rules.inline.link.exec(e);
    if (n) {
      let r = n[0].charAt(0) === "!" ? 2 : 1;
      if (!this.options.pedantic && Ve(e, n[1], r, this.rules)) return;
      let s = n[2].trim();
      if (!this.options.pedantic && this.rules.other.startAngleBracket.test(s)) {
        if (!this.rules.other.endAngleBracket.test(s)) return;
        let p = z(s.slice(0, -1), "\\");
        if ((s.length - p.length) % 2 === 0) return;
      } else {
        let p = ye(n[2], "()");
        if (p === -2) return;
        if (p > -1) {
          let d = (n[0].indexOf("!") === 0 ? 5 : 4) + n[1].length + p;
          n[2] = n[2].substring(0, p), n[0] = n[0].substring(0, d).trim(), n[3] = "";
        }
      }
      let o = z(n[0].slice(0, -1), "\\");
      if ((n[0].length - o.length) % 2 === 0) return;
      let i = n[2], a = "";
      if (this.options.pedantic) {
        let p = this.rules.other.pedanticHrefTitle.exec(i);
        p && (i = p[1], a = p[3]);
      } else a = n[3] ? n[3].slice(1, -1) : "";
      return this.options.pedantic && (i = i.trim()), this.rules.other.startAngleBracket.test(i) && (this.options.pedantic && !this.rules.other.endAngleBracket.test(s) ? i = i.slice(1) : i = i.slice(1, -1)), Xe(n, { href: i && i.replace(this.rules.inline.anyPunctuation, "$1"), title: a && a.replace(this.rules.inline.anyPunctuation, "$1") }, n[0], this.lexer, this.rules);
    }
  }
  reflink(e, t) {
    let n = e.charCodeAt(0);
    if (n !== 91 && n !== 33) return;
    let r;
    if ((r = this.rules.inline.reflink.exec(e)) || (r = this.rules.inline.nolink.exec(e))) {
      let s = r[0].charAt(0) === "!" ? 2 : 1;
      if (!this.options.pedantic && Ve(e, r[1], s, this.rules)) return;
      let o = t[K(r[2] || r[1], this.options.pedantic)];
      if (!o) {
        let i = r[0].charAt(0);
        return { type: "text", raw: i, text: i };
      }
      return Xe(r, o, r[0], this.lexer, this.rules);
    }
  }
  emStrong(e, t, n = "") {
    let r = this.rules.inline.emStrongLDelim.exec(e);
    if (!r || !r[1] && !r[2] && !r[3] && !r[4]) return;
    let s = r[0][0], o = n === s, i = t.length - e.length, a = i;
    for (; !this.options.pedantic && a > 0 && t[a - 1] === s; ) a--;
    let p = [...t.slice(Math.max(0, a - 2), a)].at(-1) ?? "", u = p === "*" || p === "_" || !!this.rules.inline.punctuation.exec(p);
    a < i && (n = p);
    let d = a < i ? u : n === "*" || n === "_" || !!this.rules.inline.punctuation.exec(n);
    if (r[4] && n.match(this.rules.other.unicodeAlphaNumeric)) return;
    let k = r[1] || r[3] || "";
    if (!k || !n || d) {
      let g = [...r[0]].length - 1, c, R, x = g, w = 0, f = i - a + g, m = !this.options.pedantic && !!p.trim() && (!!k || s === "*" && !u);
      if (s !== "*" && s !== "_") return;
      let _ = s === "*" ? this.rules.inline.emStrongRDelimAst : this.rules.inline.emStrongRDelimUnd, T = ce(this, t, s), H = t.length - e.length + g;
      if (T < H) return;
      t = t.slice(-1 * e.length + g);
      let D = T - H;
      for (_.lastIndex = 0; (r = _.exec(t)) !== null && !(r.index > D); ) {
        if (c = r[1] || r[2] || r[3] || r[4] || r[5] || r[6], !c) continue;
        R = [...c].length;
        let V = R > x - g;
        if (r[3] || r[4]) {
          x += R;
          continue;
        } else if ((r[5] || r[6] || m && V) && f % 3 && !((f + R) % 3)) {
          if (o && (r[5] || r[6])) break;
          w += R;
          continue;
        }
        if (x -= R, x > 0) continue;
        R = Math.min(R, R + x + w);
        let ie = [...r[0]][0].length, Z = e.slice(0, g + r.index + ie + R);
        if (Math.min(g, R) % 2) {
          let oe = Z.slice(1, -1);
          return { type: "em", raw: Z, text: oe, tokens: this.lexer.inlineTokens(oe) };
        }
        let J = Z.slice(2, -2);
        return { type: "strong", raw: Z, text: J, tokens: this.lexer.inlineTokens(J) };
      }
    }
  }
  codespan(e) {
    if (e.charCodeAt(0) !== 96) return;
    let t = this.rules.inline.code.exec(e);
    if (t) {
      let n = t[2].replace(this.rules.other.newLineCharGlobal, " "), r = this.rules.other.nonSpaceChar.test(n), s = this.rules.other.startingSpaceChar.test(n) && this.rules.other.endingSpaceChar.test(n);
      return r && s && (n = n.substring(1, n.length - 1)), { type: "codespan", raw: t[0], text: n };
    }
  }
  br(e) {
    let t = e.charCodeAt(0);
    if (t !== 32 && t !== 92 && t !== 10) return;
    let n = this.rules.inline.br.exec(e);
    if (n) return { type: "br", raw: n[0] };
  }
  del(e, t, n = "") {
    if (e.charCodeAt(0) !== 126) return;
    let r = this.rules.inline.delLDelim.exec(e);
    if (!r) return;
    if (!(r[1] || "") || !n || this.rules.inline.punctuation.exec(n)) {
      let o = [...r[0]].length - 1, i, a, p = o, u = this.rules.inline.delRDelim, d = he(this, t), k = t.length - e.length + o;
      if (d < k) return;
      t = t.slice(-1 * e.length + o);
      let g = d - k;
      for (u.lastIndex = 0; (r = u.exec(t)) !== null && !(r.index > g); ) {
        if (i = r[1] || r[2] || r[3] || r[4] || r[5] || r[6], !i || (a = [...i].length, a !== o)) continue;
        if (r[3] || r[4]) {
          p += a;
          continue;
        }
        if (p -= a, p > 0) continue;
        a = Math.min(a, a + p);
        let c = [...r[0]][0].length, R = e.slice(0, o + r.index + c + a), x = R.slice(o, -o);
        return { type: "del", raw: R, text: x, tokens: this.lexer.inlineTokens(x) };
      }
    }
  }
  autolink(e) {
    if (e.charCodeAt(0) !== 60) return;
    let t = this.rules.inline.autolink.exec(e);
    if (t) {
      let n, r;
      return t[2] === "@" ? (n = t[1], r = "mailto:" + n) : (n = t[1], r = n), { type: "link", raw: t[0], text: n, href: r, autolink: true, tokens: [{ type: "text", raw: n, text: n }] };
    }
  }
  url(e) {
    let t;
    if (t = this.rules.inline.url.exec(e)) {
      let n, r;
      if (t[2] === "@") n = t[0], r = "mailto:" + n;
      else {
        let s;
        do
          s = t[0], t[0] = this.rules.inline._backpedal.exec(t[0])?.[0] ?? "";
        while (s !== t[0]);
        n = t[0], t[1] === "www." ? r = "http://" + t[0] : r = t[0];
      }
      return { type: "link", raw: t[0], text: n, href: r, autolink: true, tokens: [{ type: "text", raw: n, text: n }] };
    }
  }
  inlineText(e) {
    let t = this.rules.inline.text.exec(e);
    if (t) {
      let n = this.lexer.state.inRawBlock;
      return { type: "text", raw: t[0], text: n ? t[0] : Qe(t[0]), escaped: n };
    }
  }
};
var y = class l {
  tokens;
  options;
  state;
  inlineQueue;
  tokenizer;
  constructor(e) {
    this.tokens = [], this.tokens.links = /* @__PURE__ */ Object.create(null), this.options = e || $, this.options.tokenizer = this.options.tokenizer || new C(), this.tokenizer = this.options.tokenizer, this.tokenizer.options = this.options, this.tokenizer.lexer = this, this.inlineQueue = [], this.state = { inLink: false, inRawBlock: false, linkEmitted: false, linkParenPossible: true, top: true, inBlockquote: false };
    let t = { other: b, block: re.normal, inline: W.normal };
    this.options.pedantic ? (t.block = re.pedantic, t.inline = W.pedantic) : this.options.gfm && (t.block = re.gfm, this.options.breaks ? t.inline = W.breaks : t.inline = W.gfm), this.tokenizer.rules = t;
  }
  static get rules() {
    return { block: re, inline: W };
  }
  static lex(e, t) {
    return new l(t).lex(e);
  }
  static lexInline(e, t) {
    let n = new l(t);
    return e.includes("\r") && (e = e.replace(b.carriageReturn, `
`)), n.inlineTokens(e);
  }
  lex(e) {
    e = e.replace(b.carriageReturn, `
`), this.blockTokens(e, this.tokens);
    for (let t = 0; t < this.inlineQueue.length; t++) {
      let n = this.inlineQueue[t];
      this.state.inRawBlock = false, this.inlineTokens(n.src, n.tokens);
    }
    return this.inlineQueue = [], this.tokens;
  }
  blockTokens(e, t = [], n = false) {
    this.tokenizer.lexer = this;
    let r = this.state.lastToken;
    this.options.pedantic && (e = e.replace(b.tabCharGlobal, "    ").replace(b.spaceLine, ""));
    let s = 1 / 0, o, i = this.options.gfm && !this.options.pedantic && this.tokenizer.paragraph === C.prototype.paragraph;
    for (; e; ) {
      if (e.length < s) s = e.length;
      else {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
      this.state.lastToken = t.at(-1);
      let a;
      if (this.options.extensions?.block?.some((u) => (a = u.call({ lexer: this }, e, t)) ? (e = e.substring(a.raw.length), t.push(a), true) : false)) continue;
      if (a = this.tokenizer.space(e)) {
        e = e.substring(a.raw.length);
        let u = t.at(-1);
        a.raw.length === 1 && u !== void 0 ? u.raw += `
` : t.push(a);
        continue;
      }
      if (a = this.tokenizer.code(e)) {
        e = e.substring(a.raw.length);
        let u = t.at(-1);
        u?.type === "paragraph" || u?.type === "text" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.text, this.inlineQueue.at(-1).src = u.text) : t.push(a);
        continue;
      }
      if (a = this.tokenizer.fences(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.heading(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.hr(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.blockquote(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.list(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.html(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.def(e)) {
        e = e.substring(a.raw.length);
        let u = t.at(-1);
        u?.type === "paragraph" || u?.type === "text" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.raw, this.inlineQueue.at(-1).src = u.text) : (this.tokens.links[a.tag] || (this.tokens.links[a.tag] = { href: a.href, title: a.title }), t.push(a));
        continue;
      }
      if (a = this.tokenizer.table(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.lheading(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      let p = e;
      if (this.options.extensions?.startBlock) {
        let u = 1 / 0, d = e.slice(1), k;
        this.options.extensions.startBlock.forEach((g) => {
          k = g.call({ lexer: this }, d), typeof k == "number" && k >= 0 && (u = Math.min(u, k));
        }), u < 1 / 0 && u >= 0 && (p = e.substring(0, u + 1));
      }
      if (this.state.top && (a = this.tokenizer.paragraph(p))) {
        let u = t.at(-1);
        (n || u === o && i) && u?.type === "paragraph" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = u.text, o = u) : (t.push(a), o = a), n = p.length !== e.length, e = e.substring(a.raw.length);
        continue;
      }
      if (a = this.tokenizer.text(e)) {
        e = e.substring(a.raw.length);
        let u = t.at(-1);
        u?.type === "text" ? (u.raw += (u.raw.endsWith(`
`) ? "" : `
`) + a.raw, u.text += `
` + a.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = u.text) : t.push(a);
        continue;
      }
      if (e) {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
    }
    return this.state.top = true, this.state.lastToken = r, t;
  }
  inline(e, t = []) {
    return this.inlineQueue.push({ src: e, tokens: t }), t;
  }
  linkInText(e) {
    if (!e.includes("[")) return false;
    let t = this.tokenizer.rules.inline.link;
    for (let n of e.matchAll(this.tokenizer.rules.inline.blockSkip)) if (t.test(n[0]) && e.charAt(n.index - 1) !== "!") return true;
    for (let n of e.matchAll(this.tokenizer.rules.inline.reflinkSearch)) {
      let r = n[0], s = r.lastIndexOf("[");
      if (!(r.charAt(0) === "!" || !Object.hasOwn(this.tokens.links, K(r.slice(s + 1, -1), this.options.pedantic))) && !(s > 1 && this.linkInText(r.slice(1, s - 1)))) return true;
    }
    return false;
  }
  inlineTokens(e, t = []) {
    this.tokenizer.lexer = this;
    let n = this.state.linkParenPossible;
    this.state.linkParenPossible = e.includes(")");
    try {
      return this.#t(e, t);
    } finally {
      this.state.linkParenPossible = n;
    }
  }
  #t(e, t) {
    let n = e.includes("*") || e.includes("_") || e.includes("~"), r = n || this.options.hooks?.emStrongMask || this.tokenizer.emStrong !== C.prototype.emStrong || this.tokenizer.del !== C.prototype.del ? this.#r(e) : e;
    if (!n) return this.#e(e, r, t);
    We(this.tokenizer, r);
    try {
      return this.#e(e, r, t);
    } finally {
      Ue(this.tokenizer);
    }
  }
  #e(e, t, n) {
    let r = false, s = "", o = 1 / 0;
    for (; e; ) {
      if (e.length < o) o = e.length;
      else {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
      r || (s = ""), r = false;
      let i;
      if (this.options.extensions?.inline?.some((u) => (i = u.call({ lexer: this }, e, n)) ? (e = e.substring(i.raw.length), n.push(i), true) : false)) continue;
      if (i = this.tokenizer.escape(e)) {
        e = e.substring(i.raw.length), n.push(i);
        continue;
      }
      if (i = this.tokenizer.tag(e)) {
        e = e.substring(i.raw.length), n.push(i);
        continue;
      }
      if (i = this.tokenizer.link(e)) {
        e = e.substring(i.raw.length), n.push(i);
        continue;
      }
      if (i = this.tokenizer.reflink(e, this.tokens.links)) {
        e = e.substring(i.raw.length);
        let u = n.at(-1);
        i.type === "text" && u?.type === "text" ? (u.raw += i.raw, u.text += i.text) : n.push(i);
        continue;
      }
      let a = e[0];
      if (a === "*" || a === "_") {
        let u = t.length - e.length;
        if (ce(this.tokenizer, t, a) <= u) {
          let k = 1;
          for (; k < e.length && e.charCodeAt(k) === a.charCodeAt(0); ) k++;
          let g = e.substring(0, k), c = n.at(-1);
          c?.type === "text" && !c.escaped ? (c.raw += g, c.text += g) : n.push({ type: "text", raw: g, text: g, escaped: false }), e = e.substring(k), s = a, r = true;
          continue;
        }
      } else if (a === "~") {
        let u = t.length - e.length;
        if (he(this.tokenizer, t) <= u) {
          let k = 1;
          for (; k < e.length && e.charCodeAt(k) === 126; ) k++;
          let g = e.substring(0, k), c = n.at(-1);
          c?.type === "text" && !c.escaped ? (c.raw += g, c.text += g) : n.push({ type: "text", raw: g, text: g, escaped: false }), e = e.substring(k), s = a, r = true;
          continue;
        }
      }
      if (i = this.tokenizer.emStrong(e, t, s)) {
        e = e.substring(i.raw.length), n.push(i);
        continue;
      }
      if (i = this.tokenizer.codespan(e)) {
        e = e.substring(i.raw.length), n.push(i);
        continue;
      }
      if (i = this.tokenizer.br(e)) {
        e = e.substring(i.raw.length), n.push(i);
        continue;
      }
      if (i = this.tokenizer.del(e, t, s)) {
        e = e.substring(i.raw.length), n.push(i);
        continue;
      }
      if (i = this.tokenizer.autolink(e)) {
        e = e.substring(i.raw.length), n.push(i);
        continue;
      }
      if (!this.state.inLink && (i = this.tokenizer.url(e))) {
        e = e.substring(i.raw.length), n.push(i);
        continue;
      }
      let p = e;
      if (this.options.extensions?.startInline) {
        let u = 1 / 0, d = e.slice(1), k;
        this.options.extensions.startInline.forEach((g) => {
          k = g.call({ lexer: this }, d), typeof k == "number" && k >= 0 && (u = Math.min(u, k));
        }), u < 1 / 0 && u >= 0 && (p = e.substring(0, u + 1));
      }
      if (i = this.tokenizer.inlineText(p)) {
        e = e.substring(i.raw.length), i.raw.slice(-1) !== "_" && (s = i.raw.slice(-1)), r = true;
        let u = n.at(-1);
        u?.type === "text" ? (u.raw += i.raw, u.text += i.text) : n.push(i);
        continue;
      }
      if (e) {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
    }
    return n;
  }
  #n(e) {
    let { blockSkip: t, tag: n, autolink: r } = this.tokenizer.rules.inline, s = "", o = 0, i;
    for (t.lastIndex = 0; i = t.exec(e); ) {
      let a = i.index + (i[2] ? i[2].length : 0), p = i.index + i[0].length;
      if (e.charAt(a) === "<") {
        let u = e.slice(a), d = n.exec(u) || r.exec(u);
        if (!d) {
          t.lastIndex = a + 1;
          continue;
        }
        p = a + d[0].length, t.lastIndex = p;
      }
      s += e.slice(o, a) + "[" + "a".repeat(p - a - 2) + "]", o = p;
    }
    return s + e.slice(o);
  }
  #r(e) {
    let t = e;
    if (this.tokens.links && e.includes("[")) {
      let n = this.tokenizer.rules.inline.reflinkSearch, r = (s) => {
        let o = s.lastIndexOf("[");
        if (!Object.hasOwn(this.tokens.links, K(s.slice(o + 1, -1), this.options.pedantic))) return s;
        if (o > 1 && s.charAt(0) !== "!") {
          let i = s.slice(1, o - 1);
          if (this.linkInText(i)) return "[" + i.replace(n, r) + "][" + "a".repeat(s.length - o - 2) + "]";
        }
        return "[" + "a".repeat(s.length - 2) + "]";
      };
      t = t.replace(n, r);
    }
    return t = t.replace(this.tokenizer.rules.inline.anyPunctuationOutsideCode, (n, r, s) => s ? "+".repeat(n.length) : r ? r + n.slice(r.length, -r.length).replace(/`/g, "+") + r : n), t = this.#n(t), t = this.options.hooks?.emStrongMask?.call({ lexer: this }, t) ?? t, t;
  }
  infiniteLoopError(e) {
    let t = "Infinite loop on byte: " + e;
    if (this.options.silent) console.error(t);
    else throw new Error(t);
  }
};
function _e(l3, e = false) {
  let t;
  for (let n = 0; n < l3.length; n++) {
    let r = l3[n], s = r;
    if (r.type === "codespan" || r.type === "escape" || e && r.type === "text") {
      let o = P(r.text, true);
      o !== r.text && (s = { ...r, text: o });
    } else if (r.type === "link" && r.autolink) {
      let o = P(r.text, true), i = r.tokens, a = i && (i.length === 1 && i[0].type === "text" && i[0].text === r.text ? o !== r.text ? [{ ...i[0], text: o }] : i : _e(i, true));
      (o !== r.text || a !== i) && (s = a !== i ? { ...r, text: o, tokens: a } : { ...r, text: o });
    } else if ("tokens" in r && r.tokens) {
      let o = _e(r.tokens, e);
      o !== r.tokens && (s = { ...r, tokens: o });
    }
    s !== r ? (t || (t = l3.slice(0, n)), t.push(s)) : t && t.push(r);
  }
  return t || l3;
}
var M = class {
  options;
  parser;
  constructor(e) {
    this.options = e || $;
  }
  space(e) {
    return "";
  }
  code({ text: e, lang: t, escaped: n }) {
    let r = (t || "").trim().match(b.notSpaceStart)?.[0], s = e ? e.replace(b.endingNewline, "") + `
` : "";
    return r ? '<pre><code class="language-' + P(r) + '">' + (n ? s : P(s, true)) + `</code></pre>
` : "<pre><code>" + (n ? s : P(s, true)) + `</code></pre>
`;
  }
  blockquote({ tokens: e }) {
    return `<blockquote>
${this.parser.parse(e)}</blockquote>
`;
  }
  html({ text: e }) {
    return e;
  }
  def(e) {
    return "";
  }
  heading({ tokens: e, depth: t }) {
    return `<h${t}>${this.parser.parseInline(e)}</h${t}>
`;
  }
  hr(e) {
    return `<hr>
`;
  }
  list(e) {
    let t = e.ordered, n = e.start, r = "";
    for (let i = 0; i < e.items.length; i++) {
      let a = e.items[i];
      r += this.listitem(a);
    }
    let s = t ? "ol" : "ul", o = t && n !== 1 ? ' start="' + n + '"' : "";
    return "<" + s + o + `>
` + r + "</" + s + `>
`;
  }
  listitem(e) {
    return `<li>${this.parser.parse(e.tokens)}</li>
`;
  }
  checkbox({ checked: e }) {
    return "<input " + (e ? 'checked="" ' : "") + 'disabled="" type="checkbox"> ';
  }
  paragraph({ tokens: e }) {
    return `<p>${this.parser.parseInline(e)}</p>
`;
  }
  table(e) {
    let t = "", n = "";
    for (let s = 0; s < e.header.length; s++) n += this.tablecell(e.header[s]);
    t += this.tablerow({ text: n });
    let r = "";
    for (let s = 0; s < e.rows.length; s++) {
      let o = e.rows[s];
      n = "";
      for (let i = 0; i < o.length; i++) n += this.tablecell(o[i]);
      r += this.tablerow({ text: n });
    }
    return r && (r = `<tbody>${r}</tbody>`), `<table>
<thead>
` + t + `</thead>
` + r + `</table>
`;
  }
  tablerow({ text: e }) {
    return `<tr>
${e}</tr>
`;
  }
  tablecell(e) {
    let t = this.parser.parseInline(e.tokens), n = e.header ? "th" : "td";
    return (e.align ? `<${n} align="${e.align}">` : `<${n}>`) + t + `</${n}>
`;
  }
  strong({ tokens: e }) {
    return `<strong>${this.parser.parseInline(e)}</strong>`;
  }
  em({ tokens: e }) {
    return `<em>${this.parser.parseInline(e)}</em>`;
  }
  codespan({ text: e }) {
    return `<code>${P(e, true)}</code>`;
  }
  br(e) {
    return "<br>";
  }
  del({ tokens: e }) {
    return `<del>${this.parser.parseInline(e)}</del>`;
  }
  link({ href: e, title: t, text: n, tokens: r, autolink: s }) {
    let o = s ? P(n, true) : this.parser.parseInline(r), i = we(e);
    if (i === null) return o;
    e = P(i, s);
    let a = '<a href="' + e + '"';
    return t && (a += ' title="' + P(t) + '"'), a += ">" + o + "</a>", a;
  }
  image({ href: e, title: t, text: n, tokens: r }) {
    r && (n = this.parser.parseInline(_e(r), this.parser.textRenderer));
    let s = we(e);
    if (s === null) return P(n);
    e = s;
    let o = `<img src="${P(e)}" alt="${P(n)}"`;
    return t && (o += ` title="${P(t)}"`), o += ">", o;
  }
  text(e) {
    return "tokens" in e && e.tokens ? this.parser.parseInline(e.tokens) : "escaped" in e && e.escaped ? e.text : P(e.text);
  }
};
var q = class {
  parser;
  strong({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  em({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  codespan({ text: e }) {
    return e;
  }
  del({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  html({ text: e }) {
    return e;
  }
  text({ text: e }) {
    return e;
  }
  link({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  image({ text: e, tokens: t }) {
    return t ? this.parser.parseInline(t, this) : e;
  }
  br() {
    return `
`;
  }
  checkbox({ raw: e }) {
    return e;
  }
};
var S = class l2 {
  options;
  renderer;
  textRenderer;
  constructor(e) {
    this.options = e || $, this.options.renderer = this.options.renderer || new M(), this.renderer = this.options.renderer, this.renderer.options = this.options, this.renderer.parser = this, this.textRenderer = new q(), this.textRenderer.parser = this;
  }
  static parse(e, t) {
    return new l2(t).parse(e);
  }
  static parseInline(e, t) {
    return new l2(t).parseInline(e);
  }
  parse(e) {
    this.renderer.parser = this;
    let t = "";
    for (let n = 0; n < e.length; n++) {
      let r = e[n], s = this.options.extensions?.renderers;
      if (s && Object.hasOwn(s, r.type) && s[r.type]) {
        let i = r, a = s[i.type].call({ parser: this }, i);
        if (a !== false || !["space", "hr", "heading", "code", "table", "blockquote", "list", "checkbox", "html", "def", "paragraph", "text"].includes(i.type)) {
          t += a === false ? "" : a ?? "";
          continue;
        }
      }
      let o = r;
      switch (o.type) {
        case "space": {
          t += this.renderer.space(o);
          break;
        }
        case "hr": {
          t += this.renderer.hr(o);
          break;
        }
        case "heading": {
          t += this.renderer.heading(o);
          break;
        }
        case "code": {
          t += this.renderer.code(o);
          break;
        }
        case "table": {
          t += this.renderer.table(o);
          break;
        }
        case "blockquote": {
          t += this.renderer.blockquote(o);
          break;
        }
        case "list": {
          t += this.renderer.list(o);
          break;
        }
        case "checkbox": {
          t += this.renderer.checkbox(o);
          break;
        }
        case "html": {
          t += this.renderer.html(o);
          break;
        }
        case "def": {
          t += this.renderer.def(o);
          break;
        }
        case "paragraph": {
          t += this.renderer.paragraph(o);
          break;
        }
        case "text": {
          t += this.renderer.text(o);
          break;
        }
        default: {
          let i = 'Token with "' + o.type + '" type was not found.';
          if (this.options.silent) return console.error(i), "";
          throw new Error(i);
        }
      }
    }
    return t;
  }
  parseInline(e, t = this.renderer) {
    this.renderer.parser = this;
    let n = "";
    for (let r = 0; r < e.length; r++) {
      let s = e[r], o = this.options.extensions?.renderers;
      if (o && Object.hasOwn(o, s.type) && o[s.type]) {
        let a = o[s.type].call({ parser: this }, s);
        if (a !== false || !["escape", "html", "link", "image", "checkbox", "strong", "em", "codespan", "br", "del", "text"].includes(s.type)) {
          n += a === false ? "" : a ?? "";
          continue;
        }
      }
      let i = s;
      switch (i.type) {
        case "escape": {
          n += t.text(i);
          break;
        }
        case "html": {
          n += t.html(i);
          break;
        }
        case "link": {
          n += t.link(i);
          break;
        }
        case "image": {
          n += t.image(i);
          break;
        }
        case "checkbox": {
          n += t.checkbox(i);
          break;
        }
        case "strong": {
          n += t.strong(i);
          break;
        }
        case "em": {
          n += t.em(i);
          break;
        }
        case "codespan": {
          n += t.codespan(i);
          break;
        }
        case "br": {
          n += t.br(i);
          break;
        }
        case "del": {
          n += t.del(i);
          break;
        }
        case "text": {
          n += t.text(i);
          break;
        }
        default: {
          let a = 'Token with "' + i.type + '" type was not found.';
          if (this.options.silent) return console.error(a), "";
          throw new Error(a);
        }
      }
    }
    return n;
  }
};
var B = class {
  options;
  block;
  constructor(e) {
    this.options = e || $;
  }
  static passThroughHooks = /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens", "emStrongMask"]);
  static passThroughHooksRespectAsync = /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens"]);
  preprocess(e) {
    return e;
  }
  postprocess(e) {
    return e;
  }
  processAllTokens(e) {
    return e;
  }
  emStrongMask(e) {
    return e;
  }
  provideLexer(e = this.block) {
    return e ? y.lex : y.lexInline;
  }
  provideParser(e = this.block) {
    return e ? S.parse : S.parseInline;
  }
};
function v(l3, e) {
  if (Array.isArray(e)) for (let t = 0; t < e.length; t++) l3.push(e[t]);
  else l3.push(e);
}
var se = class {
  defaults = G();
  options = this.setOptions;
  parse = this.parseMarkdown(true);
  parseInline = this.parseMarkdown(false);
  Parser = S;
  Renderer = M;
  TextRenderer = q;
  Lexer = y;
  Tokenizer = C;
  Hooks = B;
  constructor(...e) {
    this.use(...e);
  }
  walkTokens(e, t) {
    let n = [];
    for (let r of e) switch (v(n, t.call(this, r)), r.type) {
      case "table": {
        let s = r;
        for (let o of s.header) v(n, this.walkTokens(o.tokens, t));
        for (let o of s.rows) for (let i of o) v(n, this.walkTokens(i.tokens, t));
        break;
      }
      case "list": {
        let s = r;
        v(n, this.walkTokens(s.items, t));
        break;
      }
      default: {
        let s = r;
        this.defaults.extensions?.childTokens?.[s.type] ? this.defaults.extensions.childTokens[s.type].forEach((o) => {
          if (s[o]) {
            let i = s[o].flat(1 / 0);
            v(n, this.walkTokens(i, t));
          }
        }) : s.tokens && v(n, this.walkTokens(s.tokens, t));
      }
    }
    return n;
  }
  use(...e) {
    let t = this.defaults.extensions || { renderers: /* @__PURE__ */ Object.create(null), childTokens: /* @__PURE__ */ Object.create(null) };
    return e.forEach((n) => {
      let r = { ...n };
      if (r.async = this.defaults.async || r.async || false, n.extensions && (n.extensions.forEach((s) => {
        if (!s.name) throw new Error("extension name required");
        if ("renderer" in s && s.renderer) {
          let o = s.renderer, i = t.renderers[s.name];
          i ? t.renderers[s.name] = function(...a) {
            let p = o.apply(this, a);
            return p === false && (p = i.apply(this, a)), p;
          } : t.renderers[s.name] = o;
        }
        if ("tokenizer" in s && s.tokenizer) {
          if (!s.level || s.level !== "block" && s.level !== "inline") throw new Error("extension level must be 'block' or 'inline'");
          let o = t[s.level];
          o ? o.unshift(s.tokenizer) : t[s.level] = [s.tokenizer], s.start && (s.level === "block" ? t.startBlock ? t.startBlock.push(s.start) : t.startBlock = [s.start] : s.level === "inline" && (t.startInline ? t.startInline.push(s.start) : t.startInline = [s.start]));
        }
        "childTokens" in s && s.childTokens && (t.childTokens[s.name] = s.childTokens);
      }), r.extensions = t), n.renderer) {
        let s = this.defaults.renderer || new M(this.defaults);
        for (let o in n.renderer) {
          if (!(o in s)) throw new Error(`renderer '${o}' does not exist`);
          if (["options", "parser"].includes(o)) continue;
          let i = o, a = n.renderer[i];
          if (a === void 0) continue;
          let p = s[i];
          s[i] = (...u) => {
            let d = a.apply(s, u);
            return d === false && (d = p.apply(s, u)), d === false ? "" : d ?? "";
          };
        }
        r.renderer = s;
      }
      if (n.tokenizer) {
        let s = this.defaults.tokenizer || new C(this.defaults);
        for (let o in n.tokenizer) {
          if (!(o in s)) throw new Error(`tokenizer '${o}' does not exist`);
          if (["options", "rules", "lexer"].includes(o)) continue;
          let i = o, a = n.tokenizer[i];
          if (a === void 0) continue;
          let p = s[i];
          s[i] = (...u) => {
            let d = a.apply(s, u);
            return d === false && (d = p.apply(s, u)), d;
          };
        }
        r.tokenizer = s;
      }
      if (n.hooks) {
        let s = this.defaults.hooks || new B();
        for (let o in n.hooks) {
          if (!(o in s)) throw new Error(`hook '${o}' does not exist`);
          if (["options", "block"].includes(o)) continue;
          let i = o, a = n.hooks[i];
          if (a === void 0) continue;
          let p = s[i];
          B.passThroughHooks.has(o) ? s[i] = (u) => {
            if (s.options.async && B.passThroughHooksRespectAsync.has(o)) return (async () => {
              let k = await a.call(s, u);
              return p.call(s, k);
            })();
            let d = a.call(s, u);
            return p.call(s, d);
          } : s[i] = (...u) => {
            if (s.options.async) return (async () => {
              let k = await a.apply(s, u);
              return k === false && (k = await p.apply(s, u)), k;
            })();
            let d = a.apply(s, u);
            return d === false && (d = p.apply(s, u)), d;
          };
        }
        r.hooks = s;
      }
      if (n.walkTokens) {
        let s = this.defaults.walkTokens, o = n.walkTokens;
        r.walkTokens = function(i) {
          let a = [];
          return v(a, o.call(this, i)), s && v(a, s.call(this, i)), a;
        };
      }
      this.defaults = { ...this.defaults, ...r };
    }), this;
  }
  setOptions(e) {
    return this.defaults = { ...this.defaults, ...e }, this;
  }
  lexer(e, t) {
    return y.lex(e, t ?? this.defaults);
  }
  parser(e, t) {
    return S.parse(e, t ?? this.defaults);
  }
  parseMarkdown(e) {
    return (n, r) => {
      let s = { ...r }, o = { ...this.defaults, ...s }, i = this.onError(!!o.silent, !!o.async);
      if (this.defaults.async === true && s.async === false) return i(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));
      if (typeof n > "u" || n === null) return i(new Error("marked(): input parameter is undefined or null"));
      if (typeof n != "string") return i(new Error("marked(): input parameter is of type " + Object.prototype.toString.call(n) + ", string expected"));
      if (o.hooks && (o.hooks.options = o, o.hooks.block = e), o.async) return (async () => {
        let a = o.hooks ? await o.hooks.preprocess(n) : n, u = await (o.hooks ? await o.hooks.provideLexer(e) : e ? y.lex : y.lexInline)(a, o), d = o.hooks ? await o.hooks.processAllTokens(u) : u;
        o.walkTokens && await Promise.all(this.walkTokens(d, o.walkTokens));
        let g = await (o.hooks ? await o.hooks.provideParser(e) : e ? S.parse : S.parseInline)(d, o);
        return o.hooks ? await o.hooks.postprocess(g) : g;
      })().catch(i);
      try {
        o.hooks && (n = o.hooks.preprocess(n));
        let p = (o.hooks ? o.hooks.provideLexer(e) : e ? y.lex : y.lexInline)(n, o);
        o.hooks && (p = o.hooks.processAllTokens(p)), o.walkTokens && this.walkTokens(p, o.walkTokens);
        let d = (o.hooks ? o.hooks.provideParser(e) : e ? S.parse : S.parseInline)(p, o);
        return o.hooks && (d = o.hooks.postprocess(d)), d;
      } catch (a) {
        return i(a);
      }
    };
  }
  onError(e, t) {
    return (n) => {
      let r = n instanceof Error ? n : new Error(String(n));
      if (r.message += `
Please report this to https://github.com/markedjs/marked.`, e) {
        let s = "<p>An error occurred:</p><pre>" + P(r.message + "", true) + "</pre>";
        return t ? Promise.resolve(s) : s;
      }
      if (t) return Promise.reject(r);
      throw r;
    };
  }
};
var F = new se();
function O(l3, e) {
  return F.parse(l3, e);
}
function sn(l3, e) {
  return F.parseInline(l3, e);
}
O.options = O.setOptions = function(l3) {
  return F.setOptions(l3), O.defaults = F.defaults, ge(O.defaults), O;
};
O.getDefaults = G;
O.defaults = $;
function on(...l3) {
  return F.use(...l3), O.defaults = F.defaults, ge(O.defaults), O;
}
O.use = on;
O.walkTokens = function(l3, e) {
  return F.walkTokens(l3, e);
};
O.parseInline = sn;
O.Parser = S;
O.parser = S.parse;
O.Renderer = M;
O.TextRenderer = q;
O.Lexer = y;
O.lexer = y.lex;
O.Tokenizer = C;
O.Hooks = B;
O.parse = O;
var Xn = O.options;
var Vn = O.setOptions;
var Jn = O.walkTokens;
var Yn = O.parseInline;
var tr = S.parse;
var nr = y.lex;

// node_modules/dompurify/dist/purify.es.mjs
function _OverloadYield(e, d) {
  this.v = e, this.k = d;
}
function _arrayLikeToArray(r, a) {
  (null == a || a > r.length) && (a = r.length);
  for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e];
  return n;
}
function _iterableToArrayLimit(r, t) {
  var e = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"];
  if (Array.isArray(r) && (null == e || e === ("undefined" != typeof Symbol && [][Symbol.iterator]) || e === []["@@iterator"])) return r;
  if (null != e) {
    var l3, n, i, a, u = [], o = true, f = false;
    try {
      if (i = (e = e.call(r)).next, 0 === t) {
        if (Object(e) !== e) return;
        o = false;
      } else for (; !(o = (l3 = i.call(e)).done) && (u.push(l3.value), u.length !== t); o = true) ;
    } catch (r2) {
      f = true, n = r2;
    } finally {
      try {
        if (!o && null != e.return && (a = e.return(), Object(a) !== a)) return;
      } finally {
        if (f) throw n;
      }
    }
    return u;
  }
}
function _nonIterableRest() {
  throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
}
function _slicedToArray(r, e) {
  return _iterableToArrayLimit(r, e) || _unsupportedIterableToArray(r, e) || _nonIterableRest();
}
function _unsupportedIterableToArray(r, a) {
  if (r) {
    if ("string" == typeof r) return _arrayLikeToArray(r, a);
    var t = {}.toString.call(r).slice(8, -1);
    return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0;
  }
}
function AsyncGenerator(e) {
  var t, n;
  function resume(t2, n2) {
    try {
      var r = e[t2](n2), o = r.value, u = o instanceof _OverloadYield;
      Promise.resolve(u ? o.v : o).then(function(n3) {
        if (u) {
          var i = "return" === t2 && o.k ? t2 : "next";
          if (!o.k || n3.done) return resume(i, n3);
          n3 = e[i](n3).value;
        }
        settle(!!r.done, n3);
      }, function(e2) {
        resume("throw", e2);
      });
    } catch (e2) {
      settle(2, e2);
    }
  }
  function settle(e2, r) {
    2 === e2 ? t.reject(r) : t.resolve({
      value: r,
      done: e2
    }), (t = t.next) ? resume(t.key, t.arg) : n = null;
  }
  this._invoke = function(e2, r) {
    return new Promise(function(o, u) {
      var i = {
        key: e2,
        arg: r,
        resolve: o,
        reject: u,
        next: null
      };
      n ? n = n.next = i : (t = n = i, resume(e2, r));
    });
  }, "function" != typeof e.return && (this.return = void 0);
}
AsyncGenerator.prototype["function" == typeof Symbol && Symbol.asyncIterator || "@@asyncIterator"] = function() {
  return this;
}, AsyncGenerator.prototype.next = function(e) {
  return this._invoke("next", e);
}, AsyncGenerator.prototype.throw = function(e) {
  return this._invoke("throw", e);
}, AsyncGenerator.prototype.return = function(e) {
  return this._invoke("return", e);
};
var entries = Object.entries;
var objectKeys = Object.keys;
var setPrototypeOf = Object.setPrototypeOf;
var isFrozen = Object.isFrozen;
var getPrototypeOf = Object.getPrototypeOf;
var getOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
var freeze = Object.freeze;
var seal = Object.seal;
var create = Object.create;
var _ref = typeof Reflect !== "undefined" && Reflect;
var apply = _ref.apply;
var construct = _ref.construct;
if (!freeze) freeze = function freeze2(x) {
  return x;
};
if (!seal) seal = function seal2(x) {
  return x;
};
if (!apply) apply = function apply2(func, thisArg) {
  for (var _len = arguments.length, args = new Array(_len > 2 ? _len - 2 : 0), _key = 2; _key < _len; _key++) args[_key - 2] = arguments[_key];
  return func.apply(thisArg, args);
};
if (!construct) construct = function construct2(Func) {
  for (var _len2 = arguments.length, args = new Array(_len2 > 1 ? _len2 - 1 : 0), _key2 = 1; _key2 < _len2; _key2++) args[_key2 - 1] = arguments[_key2];
  return new Func(...args);
};
var arrayForEach = unapply(Array.prototype.forEach);
var arrayLastIndexOf = unapply(Array.prototype.lastIndexOf);
var arrayPop = unapply(Array.prototype.pop);
var arrayPush = unapply(Array.prototype.push);
var arraySlice = unapply(Array.prototype.slice);
var arraySplice = unapply(Array.prototype.splice);
var arrayIsArray = Array.isArray;
var setCreate = unconstruct(Set);
var setAdd = unapply(Set.prototype.add);
var setHas = unapply(Set.prototype.has);
var setDelete = unapply(Set.prototype.delete);
var mapCreate = unconstruct(Map);
var mapGet = unapply(Map.prototype.get);
var mapSet = unapply(Map.prototype.set);
var stringToLowerCase = unapply(String.prototype.toLowerCase);
var stringToString = unapply(String.prototype.toString);
var stringMatch = unapply(String.prototype.match);
var stringReplace = unapply(String.prototype.replace);
var stringIndexOf = unapply(String.prototype.indexOf);
var stringTrim = unapply(String.prototype.trim);
var numberToString = unapply(Number.prototype.toString);
var booleanToString = unapply(Boolean.prototype.toString);
var bigintToString = typeof BigInt === "undefined" ? null : unapply(BigInt.prototype.toString);
var symbolToString = typeof Symbol === "undefined" ? null : unapply(Symbol.prototype.toString);
var objectHasOwnProperty = unapply(Object.prototype.hasOwnProperty);
var objectToString = unapply(Object.prototype.toString);
var regExpTestRaw = RegExp.prototype.test;
var regExpTest = function regExpTest2(regExp, value) {
  if (regExp instanceof RegExp) regExp.lastIndex = 0;
  return apply(regExpTestRaw, regExp, [value]);
};
var typeErrorCreate = unconstruct(TypeError);
function unapply(func) {
  return function(thisArg) {
    for (var _len3 = arguments.length, args = new Array(_len3 > 1 ? _len3 - 1 : 0), _key3 = 1; _key3 < _len3; _key3++) args[_key3 - 1] = arguments[_key3];
    return apply(func, thisArg, args);
  };
}
function unconstruct(Func) {
  return function() {
    for (var _len4 = arguments.length, args = new Array(_len4), _key4 = 0; _key4 < _len4; _key4++) args[_key4] = arguments[_key4];
    return construct(Func, args);
  };
}
function addToSet(set, array) {
  let transformCaseFunc = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : stringToLowerCase;
  if (setPrototypeOf) setPrototypeOf(set, null);
  if (!arrayIsArray(array)) return set;
  let l3 = array.length;
  while (l3--) {
    let element = array[l3];
    if (typeof element === "string") {
      const lcElement = transformCaseFunc(element);
      if (lcElement !== element) {
        if (!isFrozen(array)) array[l3] = lcElement;
        element = lcElement;
      }
    }
    set[element] = true;
  }
  return set;
}
function cleanArray(array) {
  for (let index = 0; index < array.length; index++) if (!objectHasOwnProperty(array, index)) array[index] = null;
  return array;
}
function clone(object) {
  const newObject = create(null);
  for (const _ref2 of entries(object)) {
    var _ref3 = _slicedToArray(_ref2, 2);
    const property = _ref3[0];
    const value = _ref3[1];
    if (objectHasOwnProperty(object, property)) {
      if (arrayIsArray(value)) newObject[property] = cleanArray(value);
      else if (value && typeof value === "object" && value.constructor === Object) newObject[property] = clone(value);
      else newObject[property] = value;
    }
  }
  return newObject;
}
function cloneSet(set) {
  const newSet = create(null);
  const keys = objectKeys(set);
  let l3 = keys.length;
  while (l3--) newSet[keys[l3]] = set[keys[l3]];
  return newSet;
}
function stringifyValue(value) {
  switch (typeof value) {
    case "string":
      return value;
    case "number":
      return numberToString(value);
    case "boolean":
      return booleanToString(value);
    case "bigint":
      return bigintToString ? bigintToString(value) : "0";
    case "symbol":
      return symbolToString ? symbolToString(value) : "Symbol()";
    case "undefined":
      return objectToString(value);
    case "function":
    case "object": {
      if (value === null) return objectToString(value);
      const valueAsRecord = value;
      const valueToString = lookupGetter(valueAsRecord, "toString");
      if (typeof valueToString === "function") {
        const stringified = valueToString(valueAsRecord);
        return typeof stringified === "string" ? stringified : objectToString(stringified);
      }
      return objectToString(value);
    }
    default:
      return objectToString(value);
  }
}
function lookupGetter(object, prop) {
  while (object !== null) {
    const desc = getOwnPropertyDescriptor(object, prop);
    if (desc) {
      if (desc.get) return unapply(desc.get);
      if (typeof desc.value === "function") return unapply(desc.value);
    }
    object = getPrototypeOf(object);
  }
  function fallbackValue() {
    return null;
  }
  return fallbackValue;
}
function lookupAccessor(object, prop) {
  while (object !== null) {
    const desc = getOwnPropertyDescriptor(object, prop);
    if (desc) return desc.get ? unapply(desc.get) : null;
    object = getPrototypeOf(object);
  }
  return null;
}
function isRegex(value) {
  if (!value) return false;
  try {
    regExpTest(value, "");
    return true;
  } catch (_unused) {
    return false;
  }
}
var html$1 = freeze([
  "a",
  "abbr",
  "acronym",
  "address",
  "area",
  "article",
  "aside",
  "audio",
  "b",
  "bdi",
  "bdo",
  "big",
  "blink",
  "blockquote",
  "body",
  "br",
  "button",
  "canvas",
  "caption",
  "center",
  "cite",
  "code",
  "col",
  "colgroup",
  "content",
  "data",
  "datalist",
  "dd",
  "decorator",
  "del",
  "details",
  "dfn",
  "dialog",
  "dir",
  "div",
  "dl",
  "dt",
  "element",
  "em",
  "fieldset",
  "figcaption",
  "figure",
  "font",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "head",
  "header",
  "hgroup",
  "hr",
  "html",
  "i",
  "img",
  "input",
  "ins",
  "kbd",
  "label",
  "legend",
  "li",
  "main",
  "map",
  "mark",
  "marquee",
  "menu",
  "menuitem",
  "meter",
  "nav",
  "nobr",
  "ol",
  "optgroup",
  "option",
  "output",
  "p",
  "picture",
  "pre",
  "progress",
  "q",
  "rp",
  "rt",
  "ruby",
  "s",
  "samp",
  "search",
  "section",
  "select",
  "shadow",
  "slot",
  "small",
  "source",
  "spacer",
  "span",
  "strike",
  "strong",
  "style",
  "sub",
  "summary",
  "sup",
  "table",
  "tbody",
  "td",
  "template",
  "textarea",
  "tfoot",
  "th",
  "thead",
  "time",
  "tr",
  "track",
  "tt",
  "u",
  "ul",
  "var",
  "video",
  "wbr"
]);
var svg$1 = freeze([
  "svg",
  "a",
  "altglyph",
  "altglyphdef",
  "altglyphitem",
  "animatecolor",
  "animatemotion",
  "animatetransform",
  "circle",
  "clippath",
  "defs",
  "desc",
  "ellipse",
  "filter",
  "font",
  "g",
  "glyph",
  "glyphref",
  "hkern",
  "image",
  "line",
  "lineargradient",
  "marker",
  "mask",
  "metadata",
  "mpath",
  "path",
  "pattern",
  "polygon",
  "polyline",
  "radialgradient",
  "rect",
  "stop",
  "style",
  "switch",
  "symbol",
  "text",
  "textpath",
  "title",
  "tref",
  "tspan",
  "view",
  "vkern"
]);
var svgFilters = freeze([
  "feBlend",
  "feColorMatrix",
  "feComponentTransfer",
  "feComposite",
  "feConvolveMatrix",
  "feDiffuseLighting",
  "feDisplacementMap",
  "feDistantLight",
  "feDropShadow",
  "feFlood",
  "feFuncA",
  "feFuncB",
  "feFuncG",
  "feFuncR",
  "feGaussianBlur",
  "feImage",
  "feMerge",
  "feMergeNode",
  "feMorphology",
  "feOffset",
  "fePointLight",
  "feSpecularLighting",
  "feSpotLight",
  "feTile",
  "feTurbulence"
]);
var svgDisallowed = freeze([
  "animate",
  "color-profile",
  "cursor",
  "discard",
  "font-face",
  "font-face-format",
  "font-face-name",
  "font-face-src",
  "font-face-uri",
  "foreignobject",
  "hatch",
  "hatchpath",
  "mesh",
  "meshgradient",
  "meshpatch",
  "meshrow",
  "missing-glyph",
  "script",
  "set",
  "solidcolor",
  "unknown",
  "use"
]);
var mathMl$1 = freeze([
  "math",
  "menclose",
  "merror",
  "mfenced",
  "mfrac",
  "mglyph",
  "mi",
  "mlabeledtr",
  "mmultiscripts",
  "mn",
  "mo",
  "mover",
  "mpadded",
  "mphantom",
  "mroot",
  "mrow",
  "ms",
  "mspace",
  "msqrt",
  "mstyle",
  "msub",
  "msup",
  "msubsup",
  "mtable",
  "mtd",
  "mtext",
  "mtr",
  "munder",
  "munderover",
  "mprescripts"
]);
var mathMlDisallowed = freeze([
  "maction",
  "maligngroup",
  "malignmark",
  "mlongdiv",
  "mscarries",
  "mscarry",
  "msgroup",
  "mstack",
  "msline",
  "msrow",
  "semantics",
  "annotation",
  "annotation-xml",
  "mprescripts",
  "none"
]);
var text = freeze(["#text"]);
var html = freeze([
  "accept",
  "action",
  "align",
  "alt",
  "autocapitalize",
  "autocomplete",
  "autopictureinpicture",
  "autoplay",
  "background",
  "bgcolor",
  "border",
  "capture",
  "cellpadding",
  "cellspacing",
  "checked",
  "cite",
  "class",
  "clear",
  "color",
  "cols",
  "colspan",
  "command",
  "commandfor",
  "controls",
  "controlslist",
  "coords",
  "crossorigin",
  "datetime",
  "decoding",
  "default",
  "dir",
  "disabled",
  "disablepictureinpicture",
  "disableremoteplayback",
  "download",
  "draggable",
  "enctype",
  "enterkeyhint",
  "exportparts",
  "face",
  "for",
  "headers",
  "height",
  "hidden",
  "high",
  "href",
  "hreflang",
  "id",
  "inert",
  "inputmode",
  "integrity",
  "ismap",
  "kind",
  "label",
  "lang",
  "list",
  "loading",
  "loop",
  "low",
  "max",
  "maxlength",
  "media",
  "method",
  "min",
  "minlength",
  "multiple",
  "muted",
  "name",
  "nonce",
  "noshade",
  "novalidate",
  "nowrap",
  "open",
  "optimum",
  "part",
  "pattern",
  "placeholder",
  "playsinline",
  "popover",
  "popovertarget",
  "popovertargetaction",
  "poster",
  "preload",
  "pubdate",
  "radiogroup",
  "readonly",
  "rel",
  "required",
  "rev",
  "reversed",
  "role",
  "rows",
  "rowspan",
  "spellcheck",
  "scope",
  "selected",
  "shape",
  "size",
  "sizes",
  "slot",
  "span",
  "srclang",
  "start",
  "src",
  "srcset",
  "step",
  "style",
  "summary",
  "tabindex",
  "title",
  "translate",
  "type",
  "usemap",
  "valign",
  "value",
  "width",
  "wrap",
  "xmlns"
]);
var svg = freeze([
  "accent-height",
  "accumulate",
  "additive",
  "alignment-baseline",
  "amplitude",
  "ascent",
  "attributename",
  "attributetype",
  "azimuth",
  "basefrequency",
  "baseline-shift",
  "begin",
  "bias",
  "by",
  "class",
  "clip",
  "clippathunits",
  "clip-path",
  "clip-rule",
  "color",
  "color-interpolation",
  "color-interpolation-filters",
  "color-profile",
  "color-rendering",
  "cx",
  "cy",
  "d",
  "dx",
  "dy",
  "diffuseconstant",
  "direction",
  "display",
  "divisor",
  "dominant-baseline",
  "dur",
  "edgemode",
  "elevation",
  "end",
  "exponent",
  "fill",
  "fill-opacity",
  "fill-rule",
  "filter",
  "filterunits",
  "flood-color",
  "flood-opacity",
  "font-family",
  "font-size",
  "font-size-adjust",
  "font-stretch",
  "font-style",
  "font-variant",
  "font-weight",
  "fx",
  "fy",
  "g1",
  "g2",
  "glyph-name",
  "glyphref",
  "gradientunits",
  "gradienttransform",
  "height",
  "href",
  "id",
  "image-rendering",
  "in",
  "in2",
  "intercept",
  "k",
  "k1",
  "k2",
  "k3",
  "k4",
  "kerning",
  "keypoints",
  "keysplines",
  "keytimes",
  "lang",
  "lengthadjust",
  "letter-spacing",
  "kernelmatrix",
  "kernelunitlength",
  "lighting-color",
  "local",
  "marker-end",
  "marker-mid",
  "marker-start",
  "markerheight",
  "markerunits",
  "markerwidth",
  "maskcontentunits",
  "maskunits",
  "max",
  "mask",
  "mask-type",
  "media",
  "method",
  "mode",
  "min",
  "name",
  "numoctaves",
  "offset",
  "operator",
  "opacity",
  "order",
  "orient",
  "orientation",
  "origin",
  "overflow",
  "paint-order",
  "path",
  "pathlength",
  "patterncontentunits",
  "patterntransform",
  "patternunits",
  "pointer-events",
  "points",
  "preservealpha",
  "preserveaspectratio",
  "primitiveunits",
  "r",
  "rx",
  "ry",
  "radius",
  "refx",
  "refy",
  "repeatcount",
  "repeatdur",
  "restart",
  "result",
  "rotate",
  "scale",
  "seed",
  "shape-rendering",
  "slope",
  "specularconstant",
  "specularexponent",
  "spreadmethod",
  "startoffset",
  "stddeviation",
  "stitchtiles",
  "stop-color",
  "stop-opacity",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-opacity",
  "stroke",
  "stroke-width",
  "style",
  "surfacescale",
  "systemlanguage",
  "tabindex",
  "tablevalues",
  "targetx",
  "targety",
  "transform",
  "transform-origin",
  "text-anchor",
  "text-decoration",
  "text-orientation",
  "text-rendering",
  "textlength",
  "type",
  "u1",
  "u2",
  "unicode",
  "values",
  "vector-effect",
  "viewbox",
  "visibility",
  "version",
  "vert-adv-y",
  "vert-origin-x",
  "vert-origin-y",
  "width",
  "word-spacing",
  "wrap",
  "writing-mode",
  "xchannelselector",
  "ychannelselector",
  "x",
  "x1",
  "x2",
  "xmlns",
  "y",
  "y1",
  "y2",
  "z",
  "zoomandpan"
]);
var mathMl = freeze([
  "accent",
  "accentunder",
  "align",
  "bevelled",
  "close",
  "columnalign",
  "columnlines",
  "columnspacing",
  "columnspan",
  "denomalign",
  "depth",
  "dir",
  "display",
  "displaystyle",
  "encoding",
  "fence",
  "frame",
  "height",
  "href",
  "id",
  "largeop",
  "length",
  "linethickness",
  "lquote",
  "lspace",
  "mathbackground",
  "mathcolor",
  "mathsize",
  "mathvariant",
  "maxsize",
  "minsize",
  "movablelimits",
  "notation",
  "numalign",
  "open",
  "rowalign",
  "rowlines",
  "rowspacing",
  "rowspan",
  "rspace",
  "rquote",
  "scriptlevel",
  "scriptminsize",
  "scriptsizemultiplier",
  "selection",
  "separator",
  "separators",
  "stretchy",
  "subscriptshift",
  "supscriptshift",
  "symmetric",
  "voffset",
  "width",
  "xmlns"
]);
var xml = freeze([
  "xlink:href",
  "xml:id",
  "xlink:title",
  "xml:space",
  "xmlns:xlink"
]);
var MUSTACHE_EXPR = seal(/{{[\w\W]*|^[\w\W]*}}/g);
var ERB_EXPR = seal(/<%[\w\W]*|^[\w\W]*%>/g);
var TMPLIT_EXPR = seal(/\${[\w\W]*/g);
var TMPL_MARKER = seal(/{{|}}|\${|<%|%>/);
var NON_WHITESPACE = seal(/[^\t\n\f\r ]/);
var NUL = seal(/\u0000/g);
var DATA_ATTR = seal(/^data-[\-\w.\u00B7-\uFFFF]+$/);
var ARIA_ATTR = seal(/^aria-[\-\w]+$/);
var IS_ALLOWED_URI = seal(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i);
var IS_SCRIPT_OR_DATA = seal(/^(?:\w+script|data):/i);
var ATTR_WHITESPACE = seal(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g);
var DOCTYPE_NAME = seal(/^html$/i);
var CUSTOM_ELEMENT = seal(/^[a-z][.\w]*(-[.\w]+)+$/i);
var ELEMENT_MARKUP_PROBE = seal(/<[/\w!]/g);
var COMMENT_MARKUP_PROBE = seal(/<[/\w]/g);
var COMMENT_UNSAFE = seal(/<[/\w]|^-?>|--!?>|<!-$/g);
var FALLBACK_TAG_CLOSE = seal(/<\/no(script|embed|frames)/i);
var SELF_CLOSING_TAG = seal(/\/>/i);
var ATTR_VALUE_BREAKOUT = seal(/((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i);
var LEADING_WHITESPACE = seal(/^[\r\n\t ]+/);
var NODE_TYPE = {
  element: 1,
  text: 3,
  processingInstruction: 7,
  comment: 8,
  document: 9,
  documentFragment: 11
};
var LITERAL_TEXT_ELEMENTS = freeze(addToSet({}, [
  "style",
  "script",
  "xmp",
  "iframe",
  "noembed",
  "noframes",
  "plaintext",
  "noscript"
]));
var ESCAPABLE_TEXT_ELEMENTS = freeze(addToSet({}, ["textarea", "title"]));
var VOID_ELEMENTS = freeze(addToSet({}, [
  "area",
  "base",
  "basefont",
  "bgsound",
  "br",
  "col",
  "embed",
  "frame",
  "hr",
  "img",
  "input",
  "keygen",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr"
]));
var getGlobal = function getGlobal2() {
  return typeof window === "undefined" ? null : window;
};
var _createTrustedTypesPolicy = function _createTrustedTypesPolicy2(trustedTypes, purifyHostElement) {
  if (typeof trustedTypes !== "object" || typeof trustedTypes.createPolicy !== "function") return null;
  let suffix = null;
  const ATTR_NAME = "data-tt-policy-suffix";
  if (purifyHostElement && purifyHostElement.hasAttribute(ATTR_NAME)) suffix = purifyHostElement.getAttribute(ATTR_NAME);
  const policyName = "dompurify" + (suffix ? "#" + suffix : "");
  try {
    return trustedTypes.createPolicy(policyName, {
      createHTML(html2) {
        return html2;
      },
      createScriptURL(scriptUrl) {
        return scriptUrl;
      }
    });
  } catch (_) {
    console.warn("TrustedTypes policy " + policyName + " could not be created.");
    return null;
  }
};
var _createHooksMap = function _createHooksMap2() {
  return {
    afterSanitizeAttributes: [],
    afterSanitizeElements: [],
    afterSanitizeShadowDOM: [],
    beforeSanitizeAttributes: [],
    beforeSanitizeElements: [],
    beforeSanitizeShadowDOM: [],
    uponSanitizeAttribute: [],
    uponSanitizeElement: [],
    uponSanitizeShadowNode: []
  };
};
var _resolveSetOption = function _resolveSetOption2(cfg, key, fallback, options) {
  return objectHasOwnProperty(cfg, key) && arrayIsArray(cfg[key]) ? addToSet(options.base ? cloneSet(options.base) : {}, cfg[key], options.transform) : fallback;
};
var _resolveObjectOption = function _resolveObjectOption2(cfg, key, fallback) {
  const value = objectHasOwnProperty(cfg, key) ? cfg[key] : void 0;
  return value && typeof value === "object" ? clone(value) : fallback;
};
function createDOMPurify() {
  let window2 = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : getGlobal();
  const DOMPurify = (root) => createDOMPurify(root);
  DOMPurify.version = "3.5.1";
  DOMPurify.removed = [];
  if (!window2 || !window2.document || window2.document.nodeType !== NODE_TYPE.document || !window2.Element) {
    DOMPurify.isSupported = false;
    return DOMPurify;
  }
  let document2 = window2.document;
  const originalDocument = document2;
  const currentScript = originalDocument.currentScript;
  const HTMLTemplateElement = window2.HTMLTemplateElement, Node = window2.Node, Element = window2.Element, NodeFilter = window2.NodeFilter, DOMParser = window2.DOMParser, MutationObserver = window2.MutationObserver, trustedTypes = window2.trustedTypes;
  const ElementPrototype = Element.prototype;
  const remove = lookupGetter(ElementPrototype, "remove");
  const removeChild = lookupGetter(ElementPrototype, "removeChild");
  const removeAttributeNode = lookupGetter(ElementPrototype, "removeAttributeNode");
  const getNextSibling = lookupGetter(ElementPrototype, "nextSibling");
  const getChildNodes = lookupGetter(ElementPrototype, "childNodes");
  const getParentNode = lookupGetter(ElementPrototype, "parentNode");
  const getShadowRoot = lookupGetter(ElementPrototype, "shadowRoot");
  const getAttributes = lookupGetter(ElementPrototype, "attributes");
  const getNodeType = Node && Node.prototype ? lookupGetter(Node.prototype, "nodeType") : null;
  const getNodeName = Node && Node.prototype ? lookupGetter(Node.prototype, "nodeName") : null;
  const getOwnerDocument = Node && Node.prototype ? lookupGetter(Node.prototype, "ownerDocument") : null;
  const _readNodeType = function _readNodeType2(node) {
    return getNodeType ? getNodeType(node) : node.nodeType;
  };
  const _readNodeName = function _readNodeName2(node) {
    return getNodeName ? getNodeName(node) : node.nodeName;
  };
  const getNamespaceURI = lookupAccessor(ElementPrototype, "namespaceURI");
  const _readNamespaceURI = function _readNamespaceURI2(element) {
    return getNamespaceURI ? getNamespaceURI(element) : element.namespaceURI;
  };
  const _readAttributes = function _readAttributes2(node) {
    return _readNodeType(node) === NODE_TYPE.element ? getAttributes(node) : null;
  };
  if (typeof HTMLTemplateElement === "function") {
    const template = document2.createElement("template");
    if (template.content && template.content.ownerDocument) document2 = template.content.ownerDocument;
  }
  let trustedTypesPolicy;
  let emptyHTML = "";
  let defaultTrustedTypesPolicy;
  let defaultTrustedTypesPolicyResolved = false;
  let IN_TRUSTED_TYPES_POLICY = 0;
  const _assertNotInTrustedTypesPolicy = function _assertNotInTrustedTypesPolicy2() {
    if (IN_TRUSTED_TYPES_POLICY > 0) throw typeErrorCreate('A configured TRUSTED_TYPES_POLICY callback (createHTML or createScriptURL) must not call DOMPurify.sanitize, as that causes infinite recursion. Do not pass a policy whose callbacks wrap DOMPurify as TRUSTED_TYPES_POLICY; see the "DOMPurify and Trusted Types" section of the README.');
  };
  const _createTrustedHTML = function _createTrustedHTML2(html2) {
    _assertNotInTrustedTypesPolicy();
    IN_TRUSTED_TYPES_POLICY++;
    try {
      return trustedTypesPolicy.createHTML(html2);
    } finally {
      IN_TRUSTED_TYPES_POLICY--;
    }
  };
  const _signOutput = function _signOutput2(html2) {
    return trustedTypesPolicy && RETURN_TRUSTED_TYPE ? _createTrustedHTML(html2) : html2;
  };
  const _createTrustedScriptURL = function _createTrustedScriptURL2(scriptUrl) {
    _assertNotInTrustedTypesPolicy();
    IN_TRUSTED_TYPES_POLICY++;
    try {
      return trustedTypesPolicy.createScriptURL(scriptUrl);
    } finally {
      IN_TRUSTED_TYPES_POLICY--;
    }
  };
  const _getDefaultTrustedTypesPolicy = function _getDefaultTrustedTypesPolicy2() {
    if (!defaultTrustedTypesPolicyResolved) {
      defaultTrustedTypesPolicy = _createTrustedTypesPolicy(trustedTypes, currentScript);
      defaultTrustedTypesPolicyResolved = true;
    }
    return defaultTrustedTypesPolicy;
  };
  const _document = document2, implementation = _document.implementation, createNodeIterator = _document.createNodeIterator, createDocumentFragment = _document.createDocumentFragment, getElementsByTagName = _document.getElementsByTagName;
  const importNode = originalDocument.importNode;
  let hooks = _createHooksMap();
  DOMPurify.isSupported = typeof entries === "function" && typeof getParentNode === "function" && implementation && implementation.createHTMLDocument !== void 0;
  const MUSTACHE_EXPR$1 = MUSTACHE_EXPR, ERB_EXPR$1 = ERB_EXPR, TMPLIT_EXPR$1 = TMPLIT_EXPR, DATA_ATTR$1 = DATA_ATTR, ARIA_ATTR$1 = ARIA_ATTR, IS_SCRIPT_OR_DATA$1 = IS_SCRIPT_OR_DATA, ATTR_WHITESPACE$1 = ATTR_WHITESPACE, CUSTOM_ELEMENT$1 = CUSTOM_ELEMENT;
  let IS_ALLOWED_URI$1 = IS_ALLOWED_URI;
  let ALLOWED_TAGS = null;
  const DEFAULT_ALLOWED_TAGS = addToSet({}, [
    ...html$1,
    ...svg$1,
    ...svgFilters,
    ...mathMl$1,
    ...text
  ]);
  let ALLOWED_ATTR = null;
  const DEFAULT_ALLOWED_ATTR = addToSet({}, [
    ...html,
    ...svg,
    ...mathMl,
    ...xml
  ]);
  let CUSTOM_ELEMENT_HANDLING = null;
  let FORBID_TAGS = null;
  let FORBID_ATTR = null;
  const EXTRA_ELEMENT_HANDLING = Object.seal(create(null, {
    tagCheck: {
      writable: true,
      configurable: false,
      enumerable: true,
      value: null
    },
    attributeCheck: {
      writable: true,
      configurable: false,
      enumerable: true,
      value: null
    }
  }));
  let ALLOW_ARIA_ATTR = true;
  let ALLOW_DATA_ATTR = true;
  let ALLOW_UNKNOWN_PROTOCOLS = false;
  let ALLOW_SELF_CLOSE_IN_ATTR = true;
  let SAFE_FOR_TEMPLATES = false;
  let SAFE_FOR_XML = true;
  let WHOLE_DOCUMENT = false;
  let SET_CONFIG = false;
  let SET_CONFIG_ALLOWED_TAGS = null;
  let SET_CONFIG_ALLOWED_ATTR = null;
  let FORCE_BODY = false;
  let RETURN_DOM = false;
  let RETURN_DOM_FRAGMENT = false;
  let RETURN_TRUSTED_TYPE = false;
  let SANITIZE_DOM = true;
  let SANITIZE_NAMED_PROPS = false;
  const SANITIZE_NAMED_PROPS_PREFIX = "user-content-";
  let KEEP_CONTENT = true;
  let IN_PLACE = false;
  let IN_PLACE_VISITED = null;
  let IN_PLACE_RETURNS = null;
  let USE_PROFILES = false;
  let FORBID_CONTENTS = null;
  const DEFAULT_FORBID_CONTENTS = addToSet({}, [
    "annotation-xml",
    "audio",
    "colgroup",
    "desc",
    "foreignobject",
    "head",
    "iframe",
    "math",
    "mi",
    "mn",
    "mo",
    "ms",
    "mtext",
    "noembed",
    "noframes",
    "noscript",
    "plaintext",
    "script",
    "selectedcontent",
    "style",
    "svg",
    "template",
    "thead",
    "title",
    "video",
    "xmp"
  ]);
  let DATA_URI_TAGS = null;
  const DEFAULT_DATA_URI_TAGS = addToSet({}, [
    "audio",
    "video",
    "img",
    "source",
    "image",
    "track"
  ]);
  let URI_SAFE_ATTRIBUTES = null;
  const DEFAULT_URI_SAFE_ATTRIBUTES = addToSet({}, [
    "alt",
    "class",
    "for",
    "id",
    "label",
    "name",
    "pattern",
    "placeholder",
    "role",
    "summary",
    "title",
    "value",
    "style",
    "xmlns"
  ]);
  const MATHML_NAMESPACE = "http://www.w3.org/1998/Math/MathML";
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
  let NAMESPACE = HTML_NAMESPACE;
  let IS_EMPTY_INPUT = false;
  let ALLOWED_NAMESPACES = null;
  const DEFAULT_ALLOWED_NAMESPACES = addToSet({}, [
    MATHML_NAMESPACE,
    SVG_NAMESPACE,
    HTML_NAMESPACE
  ], stringToString);
  const DEFAULT_MATHML_TEXT_INTEGRATION_POINTS = freeze(addToSet({}, [
    "mi",
    "mo",
    "mn",
    "ms",
    "mtext"
  ]));
  let MATHML_TEXT_INTEGRATION_POINTS = null;
  const DEFAULT_HTML_INTEGRATION_POINTS = freeze(addToSet({}, ["annotation-xml"]));
  let HTML_INTEGRATION_POINTS = null;
  const DEFAULT_CUSTOM_ELEMENT_HANDLING = freeze(create(null));
  const COMMON_SVG_AND_HTML_ELEMENTS = addToSet({}, [
    "title",
    "style",
    "font",
    "a",
    "script"
  ]);
  let PARSER_MEDIA_TYPE = null;
  const SUPPORTED_PARSER_MEDIA_TYPES = ["application/xhtml+xml", "text/html"];
  const DEFAULT_PARSER_MEDIA_TYPE = "text/html";
  let transformCaseFunc = null;
  let CONFIG = null;
  let ACTIVE_CONFIG = null;
  const formElement = document2.createElement("form");
  const isRegexOrFunction = function isRegexOrFunction2(testValue) {
    return testValue instanceof RegExp || testValue instanceof Function;
  };
  const _parseConfig = function _parseConfig2() {
    let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
    if (!cfg || typeof cfg !== "object") cfg = {};
    cfg = clone(cfg);
    PARSER_MEDIA_TYPE = SUPPORTED_PARSER_MEDIA_TYPES.indexOf(cfg.PARSER_MEDIA_TYPE) === -1 ? DEFAULT_PARSER_MEDIA_TYPE : cfg.PARSER_MEDIA_TYPE;
    transformCaseFunc = PARSER_MEDIA_TYPE === "application/xhtml+xml" ? stringToString : stringToLowerCase;
    ALLOWED_TAGS = _resolveSetOption(cfg, "ALLOWED_TAGS", DEFAULT_ALLOWED_TAGS, { transform: transformCaseFunc });
    ALLOWED_ATTR = _resolveSetOption(cfg, "ALLOWED_ATTR", DEFAULT_ALLOWED_ATTR, { transform: transformCaseFunc });
    ALLOWED_NAMESPACES = _resolveSetOption(cfg, "ALLOWED_NAMESPACES", DEFAULT_ALLOWED_NAMESPACES, { transform: stringToString });
    URI_SAFE_ATTRIBUTES = _resolveSetOption(cfg, "ADD_URI_SAFE_ATTR", DEFAULT_URI_SAFE_ATTRIBUTES, {
      transform: transformCaseFunc,
      base: DEFAULT_URI_SAFE_ATTRIBUTES
    });
    DATA_URI_TAGS = _resolveSetOption(cfg, "ADD_DATA_URI_TAGS", DEFAULT_DATA_URI_TAGS, {
      transform: transformCaseFunc,
      base: DEFAULT_DATA_URI_TAGS
    });
    FORBID_CONTENTS = _resolveSetOption(cfg, "FORBID_CONTENTS", DEFAULT_FORBID_CONTENTS, { transform: transformCaseFunc });
    FORBID_TAGS = _resolveSetOption(cfg, "FORBID_TAGS", create(null), { transform: transformCaseFunc });
    FORBID_ATTR = _resolveSetOption(cfg, "FORBID_ATTR", create(null), { transform: transformCaseFunc });
    USE_PROFILES = objectHasOwnProperty(cfg, "USE_PROFILES") ? cfg.USE_PROFILES && typeof cfg.USE_PROFILES === "object" ? clone(cfg.USE_PROFILES) : cfg.USE_PROFILES : false;
    ALLOW_ARIA_ATTR = cfg.ALLOW_ARIA_ATTR !== false;
    ALLOW_DATA_ATTR = cfg.ALLOW_DATA_ATTR !== false;
    ALLOW_UNKNOWN_PROTOCOLS = cfg.ALLOW_UNKNOWN_PROTOCOLS || false;
    ALLOW_SELF_CLOSE_IN_ATTR = cfg.ALLOW_SELF_CLOSE_IN_ATTR !== false;
    SAFE_FOR_TEMPLATES = cfg.SAFE_FOR_TEMPLATES || false;
    SAFE_FOR_XML = cfg.SAFE_FOR_XML !== false;
    WHOLE_DOCUMENT = cfg.WHOLE_DOCUMENT || false;
    RETURN_DOM = cfg.RETURN_DOM || false;
    RETURN_DOM_FRAGMENT = cfg.RETURN_DOM_FRAGMENT || false;
    RETURN_TRUSTED_TYPE = cfg.RETURN_TRUSTED_TYPE || false;
    FORCE_BODY = cfg.FORCE_BODY || false;
    SANITIZE_DOM = cfg.SANITIZE_DOM !== false;
    SANITIZE_NAMED_PROPS = cfg.SANITIZE_NAMED_PROPS || false;
    KEEP_CONTENT = cfg.KEEP_CONTENT !== false;
    IN_PLACE = cfg.IN_PLACE || false;
    IS_ALLOWED_URI$1 = isRegex(cfg.ALLOWED_URI_REGEXP) ? cfg.ALLOWED_URI_REGEXP : IS_ALLOWED_URI;
    NAMESPACE = typeof cfg.NAMESPACE === "string" ? cfg.NAMESPACE : HTML_NAMESPACE;
    MATHML_TEXT_INTEGRATION_POINTS = _resolveObjectOption(cfg, "MATHML_TEXT_INTEGRATION_POINTS", DEFAULT_MATHML_TEXT_INTEGRATION_POINTS);
    HTML_INTEGRATION_POINTS = _resolveObjectOption(cfg, "HTML_INTEGRATION_POINTS", DEFAULT_HTML_INTEGRATION_POINTS);
    const customElementHandling = _resolveObjectOption(cfg, "CUSTOM_ELEMENT_HANDLING", DEFAULT_CUSTOM_ELEMENT_HANDLING);
    CUSTOM_ELEMENT_HANDLING = create(null);
    if (objectHasOwnProperty(customElementHandling, "tagNameCheck") && isRegexOrFunction(customElementHandling.tagNameCheck)) CUSTOM_ELEMENT_HANDLING.tagNameCheck = customElementHandling.tagNameCheck;
    if (objectHasOwnProperty(customElementHandling, "attributeNameCheck") && isRegexOrFunction(customElementHandling.attributeNameCheck)) CUSTOM_ELEMENT_HANDLING.attributeNameCheck = customElementHandling.attributeNameCheck;
    if (objectHasOwnProperty(customElementHandling, "allowCustomizedBuiltInElements") && typeof customElementHandling.allowCustomizedBuiltInElements === "boolean") CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements = customElementHandling.allowCustomizedBuiltInElements;
    seal(CUSTOM_ELEMENT_HANDLING);
    if (SAFE_FOR_TEMPLATES) ALLOW_DATA_ATTR = false;
    if (RETURN_DOM_FRAGMENT) RETURN_DOM = true;
    if (USE_PROFILES) {
      if ((objectHasOwnProperty(cfg, "ALLOWED_TAGS") || objectHasOwnProperty(cfg, "ALLOWED_ATTR")) && typeof console !== "undefined" && typeof console.warn === "function") console.warn("DOMPurify: USE_PROFILES overrides ALLOWED_TAGS and ALLOWED_ATTR. Do not use these options together.");
      ALLOWED_TAGS = addToSet({}, text);
      ALLOWED_ATTR = create(null);
      if (USE_PROFILES.html === true) {
        addToSet(ALLOWED_TAGS, html$1);
        addToSet(ALLOWED_ATTR, html);
      }
      if (USE_PROFILES.svg === true) {
        addToSet(ALLOWED_TAGS, svg$1);
        addToSet(ALLOWED_ATTR, svg);
        addToSet(ALLOWED_ATTR, xml);
      }
      if (USE_PROFILES.svgFilters === true) {
        addToSet(ALLOWED_TAGS, svgFilters);
        addToSet(ALLOWED_ATTR, svg);
        addToSet(ALLOWED_ATTR, xml);
      }
      if (USE_PROFILES.mathMl === true) {
        addToSet(ALLOWED_TAGS, mathMl$1);
        addToSet(ALLOWED_ATTR, mathMl);
        addToSet(ALLOWED_ATTR, xml);
      }
    }
    EXTRA_ELEMENT_HANDLING.tagCheck = null;
    EXTRA_ELEMENT_HANDLING.attributeCheck = null;
    if (objectHasOwnProperty(cfg, "ADD_TAGS")) {
      if (typeof cfg.ADD_TAGS === "function") EXTRA_ELEMENT_HANDLING.tagCheck = cfg.ADD_TAGS;
      else if (arrayIsArray(cfg.ADD_TAGS)) {
        if (ALLOWED_TAGS === DEFAULT_ALLOWED_TAGS) ALLOWED_TAGS = cloneSet(ALLOWED_TAGS);
        addToSet(ALLOWED_TAGS, cfg.ADD_TAGS, transformCaseFunc);
      }
    }
    if (objectHasOwnProperty(cfg, "ADD_ATTR")) {
      if (typeof cfg.ADD_ATTR === "function") EXTRA_ELEMENT_HANDLING.attributeCheck = cfg.ADD_ATTR;
      else if (arrayIsArray(cfg.ADD_ATTR)) {
        if (ALLOWED_ATTR === DEFAULT_ALLOWED_ATTR) ALLOWED_ATTR = cloneSet(ALLOWED_ATTR);
        addToSet(ALLOWED_ATTR, cfg.ADD_ATTR, transformCaseFunc);
      }
    }
    if (objectHasOwnProperty(cfg, "ADD_FORBID_CONTENTS") && arrayIsArray(cfg.ADD_FORBID_CONTENTS)) {
      if (FORBID_CONTENTS === DEFAULT_FORBID_CONTENTS) FORBID_CONTENTS = cloneSet(FORBID_CONTENTS);
      addToSet(FORBID_CONTENTS, cfg.ADD_FORBID_CONTENTS, transformCaseFunc);
    }
    if (KEEP_CONTENT) ALLOWED_TAGS["#text"] = true;
    if (WHOLE_DOCUMENT) addToSet(ALLOWED_TAGS, [
      "html",
      "head",
      "body"
    ]);
    if (ALLOWED_TAGS.table) {
      ALLOWED_TAGS.tbody = true;
      delete FORBID_TAGS.tbody;
    }
    if (cfg.TRUSTED_TYPES_POLICY) {
      if (typeof cfg.TRUSTED_TYPES_POLICY.createHTML !== "function") throw typeErrorCreate('TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.');
      if (typeof cfg.TRUSTED_TYPES_POLICY.createScriptURL !== "function") throw typeErrorCreate('TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.');
      const previousTrustedTypesPolicy = trustedTypesPolicy;
      trustedTypesPolicy = cfg.TRUSTED_TYPES_POLICY;
      try {
        emptyHTML = _createTrustedHTML("");
      } catch (error) {
        trustedTypesPolicy = previousTrustedTypesPolicy;
        throw error;
      }
    } else if (cfg.TRUSTED_TYPES_POLICY === null) {
      trustedTypesPolicy = void 0;
      emptyHTML = "";
    } else {
      if (trustedTypesPolicy === void 0) trustedTypesPolicy = _getDefaultTrustedTypesPolicy();
      if (trustedTypesPolicy && typeof emptyHTML === "string") emptyHTML = _createTrustedHTML("");
    }
    CONFIG = freeze(cfg);
  };
  const ALL_SVG_TAGS = addToSet({}, [
    ...svg$1,
    ...svgFilters,
    ...svgDisallowed
  ]);
  const ALL_MATHML_TAGS = addToSet({}, [...mathMl$1, ...mathMlDisallowed]);
  const _checkSvgNamespace = function _checkSvgNamespace2(tagName, parentNamespace, parentTagName) {
    if (parentNamespace === HTML_NAMESPACE) return tagName === "svg";
    if (parentNamespace === MATHML_NAMESPACE) return tagName === "svg" && (parentTagName === "annotation-xml" || MATHML_TEXT_INTEGRATION_POINTS[parentTagName]);
    return Boolean(ALL_SVG_TAGS[tagName]);
  };
  const _checkMathMlNamespace = function _checkMathMlNamespace2(tagName, parentNamespace, parentTagName) {
    if (parentNamespace === HTML_NAMESPACE) return tagName === "math";
    if (parentNamespace === SVG_NAMESPACE) return tagName === "math" && HTML_INTEGRATION_POINTS[parentTagName];
    return Boolean(ALL_MATHML_TAGS[tagName]);
  };
  const _checkHtmlNamespace = function _checkHtmlNamespace2(tagName, parentNamespace, parentTagName) {
    if (parentNamespace === SVG_NAMESPACE && !HTML_INTEGRATION_POINTS[parentTagName]) return false;
    if (parentNamespace === MATHML_NAMESPACE && !MATHML_TEXT_INTEGRATION_POINTS[parentTagName]) return false;
    return !ALL_MATHML_TAGS[tagName] && (COMMON_SVG_AND_HTML_ELEMENTS[tagName] || !ALL_SVG_TAGS[tagName]);
  };
  const _checkValidNamespace = function _checkValidNamespace2(element) {
    const elementNamespace = _readNamespaceURI(element);
    const tagName = stringToLowerCase(_readNodeName(element));
    const parentNode = getParentNode(element);
    let parentNamespace = NAMESPACE;
    let parentTagName = "template";
    if (parentNode && _readNodeType(parentNode) === NODE_TYPE.element) {
      parentNamespace = _readNamespaceURI(parentNode);
      parentTagName = stringToLowerCase(_readNodeName(parentNode));
    }
    if (!ALLOWED_NAMESPACES[elementNamespace]) return false;
    if (elementNamespace === SVG_NAMESPACE) return _checkSvgNamespace(tagName, parentNamespace, parentTagName);
    if (elementNamespace === MATHML_NAMESPACE) return _checkMathMlNamespace(tagName, parentNamespace, parentTagName);
    if (elementNamespace === HTML_NAMESPACE) return _checkHtmlNamespace(tagName, parentNamespace, parentTagName);
    return PARSER_MEDIA_TYPE === "application/xhtml+xml";
  };
  const _forceRemove = function _forceRemove2(node) {
    arrayPush(DOMPurify.removed, { element: node });
    _unmarkVisited(node);
    try {
      getParentNode(node).removeChild(node);
    } catch (_) {
      remove(node);
      if (!getParentNode(node)) throw typeErrorCreate("a node selected for removal could not be detached from its tree and cannot be safely returned; refusing to sanitize in place");
    }
  };
  const _stripAttributeNode = function _stripAttributeNode2(element, attribute, name) {
    try {
      removeAttributeNode(element, attribute);
    } catch (_) {
      try {
        element.removeAttribute(name);
      } catch (_2) {
      }
    }
  };
  const _neutralizeRoot = function _neutralizeRoot2(root) {
    _neutralizeSubtree(root);
    const childNodes = getChildNodes(root);
    if (childNodes) arrayForEach(arraySlice(childNodes), (child) => {
      try {
        removeChild(root, child);
      } catch (_) {
      }
    });
    if (_readNodeType(root) === NODE_TYPE.element) _stripAttributes(root, false);
  };
  const _removeAttribute = function _removeAttribute2(name, element, attr) {
    if (!attr) try {
      attr = element.getAttributeNode(name);
    } catch (_) {
      attr = null;
    }
    arrayPush(DOMPurify.removed, {
      attribute: attr || null,
      from: element
    });
    if (attr) _stripAttributeNode(element, attr, name);
    else try {
      element.removeAttribute(name);
    } catch (_) {
    }
    if (name === "is") {
      if (RETURN_DOM || RETURN_DOM_FRAGMENT) try {
        _forceRemove(element);
      } catch (_) {
      }
      else try {
        element.setAttribute(name, "");
      } catch (_) {
      }
    }
  };
  const _stripAttributes = function _stripAttributes2(element, keepAllowed) {
    const attributes = getAttributes(element);
    if (!attributes) return;
    for (let i = attributes.length - 1; i >= 0; --i) {
      const attribute = attributes[i];
      const name = attribute && attribute.name;
      if (typeof name === "string" && !(keepAllowed && ALLOWED_ATTR[transformCaseFunc(name)])) _stripAttributeNode(element, attribute, name);
    }
  };
  const _walkTree = function _walkTree2(root, visit) {
    let intoShadow = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : false;
    const stack = [root];
    while (stack.length > 0) {
      const node = stack.pop();
      if (visit(node) === false) continue;
      if (intoShadow && _readNodeType(node) === NODE_TYPE.element) {
        const shadowRoot = getShadowRoot(node);
        if (_isDocumentFragment(shadowRoot)) stack.push(shadowRoot);
      }
      const childNodes = getChildNodes(node);
      if (childNodes) for (let i = childNodes.length - 1; i >= 0; --i) stack.push(childNodes[i]);
    }
  };
  const _neutralizeSubtree = function _neutralizeSubtree2(root) {
    _walkTree(root, (node) => {
      if (_readNodeType(node) === NODE_TYPE.element) _stripAttributes(node, true);
    });
  };
  const _collectLiveNodes = function _collectLiveNodes2(root) {
    const nodes = [];
    _walkTree(root, (node) => {
      nodes.push(node);
    }, true);
    return nodes;
  };
  const _observeMirrorTargets = function _observeMirrorTargets2(before) {
    let observer = null;
    if (!MutationObserver) return observer;
    arrayForEach(before, (node) => {
      if (_readNodeType(node) === NODE_TYPE.element && transformCaseFunc(_readNodeName(node)) === "selectedcontent") {
        observer = observer || new MutationObserver(() => void 0);
        observer.observe(node, { childList: true });
      }
    });
    return observer;
  };
  const _neutralizeMirrorCopies = function _neutralizeMirrorCopies2(observer) {
    arrayForEach(observer.takeRecords(), (record) => {
      arrayForEach(record.addedNodes, _neutralizeSubtree);
      arrayForEach(record.removedNodes, _neutralizeSubtree);
    });
    observer.disconnect();
  };
  const _neutralizeEscapedElements = function _neutralizeEscapedElements2(root, before) {
    const reachable = setCreate();
    arrayForEach(_collectLiveNodes(root), (node) => {
      if (_readNodeType(node) === NODE_TYPE.element) setAdd(reachable, node);
    });
    arrayForEach(before, (node) => {
      if (_readNodeType(node) === NODE_TYPE.element && !setHas(reachable, node)) _stripAttributes(node, true);
    });
  };
  const _neutralizeDiscarded = function _neutralizeDiscarded2(root, before) {
    let rootRemoved = false;
    arrayForEach(DOMPurify.removed, (entry) => {
      if (entry.element) {
        rootRemoved = rootRemoved || entry.element === root;
        _neutralizeSubtree(entry.element);
      }
    });
    _neutralizeEscapedElements(root, before);
    return rootRemoved;
  };
  const _failClosed = function _failClosed2(root, before) {
    _neutralizeRoot(root);
    _neutralizeDiscarded(root, before);
  };
  const MAX_UNVISITED_ROUNDS = 8;
  const _sanitizeUnvisitedNodes = function _sanitizeUnvisitedNodes2(root, before) {
    const visited = IN_PLACE_VISITED;
    let original = null;
    const getOriginal = () => {
      if (!original) {
        original = setCreate();
        arrayForEach(before, (beforeNode) => {
          setAdd(original, beforeNode);
        });
      }
      return original;
    };
    for (let round = 0; ; round++) {
      const live = _collectLiveNodes(root);
      const containers = [root];
      let pending = false;
      arrayForEach(live, (node) => {
        if (_readNodeType(node) === NODE_TYPE.documentFragment) arrayPush(containers, node);
        else if (!pending && !setHas(visited, node)) pending = setHas(getOriginal(), node);
      });
      if (!pending) return;
      if (round >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate("the tree kept changing during in-place sanitization; refusing to return it");
      arrayForEach(containers, (container, index) => {
        _sanitizeUnvisitedIn(container, index > 0, root, getOriginal());
      });
    }
  };
  const _sanitizeUnvisitedIn = function _sanitizeUnvisitedIn2(container, inShadow, root, original) {
    const iterator = _createNodeIterator(container);
    let node;
    while (node = iterator.nextNode()) {
      if (!setHas(original, node) || setHas(IN_PLACE_VISITED, node)) continue;
      if (inShadow) _executeHooks(hooks.uponSanitizeShadowNode, node, null);
      _sanitizeNode(node, root);
    }
  };
  const _markVisited = function _markVisited2(node) {
    if (!IN_PLACE_VISITED) return;
    setAdd(IN_PLACE_VISITED, node);
    const returns = mapGet(IN_PLACE_RETURNS, node);
    if (returns === void 0) return;
    if (returns >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate("the tree kept changing during in-place sanitization; refusing to return it");
    mapSet(IN_PLACE_RETURNS, node, returns + 1);
  };
  const _unmarkVisited = function _unmarkVisited2(node) {
    if (!IN_PLACE_VISITED) return;
    setDelete(IN_PLACE_VISITED, node);
    if (mapGet(IN_PLACE_RETURNS, node) === void 0) mapSet(IN_PLACE_RETURNS, node, 0);
  };
  const _isPatchLinkageAttribute = function _isPatchLinkageAttribute2(lcName, lcTag) {
    if (!SAFE_FOR_XML) return false;
    if (lcName === "patchsrc") return true;
    return lcName === "for" && lcTag !== "label" && lcTag !== "output";
  };
  const _neutralizePatchLinkage = function _neutralizePatchLinkage2(root) {
    if (!SAFE_FOR_XML) return;
    _walkTree(root, (node) => {
      const nodeType = _readNodeType(node);
      if (nodeType === NODE_TYPE.processingInstruction || nodeType === NODE_TYPE.comment && regExpTest(COMMENT_MARKUP_PROBE, node.data)) {
        try {
          remove(node);
        } catch (_) {
        }
        return false;
      }
      if (nodeType === NODE_TYPE.element) {
        const element = node;
        const lcTag = transformCaseFunc(_readNodeName(node));
        try {
          if (element.hasAttribute && element.hasAttribute("patchsrc")) element.removeAttribute("patchsrc");
          if (element.hasAttribute && element.hasAttribute("for") && _isPatchLinkageAttribute("for", lcTag)) element.removeAttribute("for");
        } catch (_) {
        }
      }
      return true;
    });
  };
  const _initDocument = function _initDocument2(dirty) {
    let doc = null;
    let leadingWhitespace = null;
    if (FORCE_BODY) dirty = "<remove></remove>" + dirty;
    else {
      const matches = stringMatch(dirty, LEADING_WHITESPACE);
      leadingWhitespace = matches && matches[0];
    }
    if (PARSER_MEDIA_TYPE === "application/xhtml+xml" && NAMESPACE === HTML_NAMESPACE) dirty = '<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>' + dirty + "</body></html>";
    const dirtyPayload = trustedTypesPolicy ? _createTrustedHTML(dirty) : dirty;
    if (NAMESPACE === HTML_NAMESPACE) try {
      doc = new DOMParser().parseFromString(dirtyPayload, PARSER_MEDIA_TYPE);
    } catch (_) {
    }
    if (!doc || !doc.documentElement) {
      doc = implementation.createDocument(NAMESPACE, "template", null);
      try {
        doc.documentElement.innerHTML = IS_EMPTY_INPUT ? emptyHTML : dirtyPayload;
      } catch (_) {
      }
    }
    const body = doc.body || doc.documentElement;
    if (dirty && leadingWhitespace) body.insertBefore(document2.createTextNode(leadingWhitespace), body.childNodes[0] || null);
    if (NAMESPACE === HTML_NAMESPACE) return getElementsByTagName.call(doc, WHOLE_DOCUMENT ? "html" : "body")[0];
    return WHOLE_DOCUMENT ? doc.documentElement : body;
  };
  const _createNodeIterator = function _createNodeIterator2(root) {
    let characterDataOnly = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : false;
    const doc = getOwnerDocument ? getOwnerDocument(root) : root.ownerDocument;
    return createNodeIterator.call(doc || root, root, (characterDataOnly ? 0 : NodeFilter.SHOW_ELEMENT) | NodeFilter.SHOW_COMMENT | NodeFilter.SHOW_TEXT | NodeFilter.SHOW_PROCESSING_INSTRUCTION | NodeFilter.SHOW_CDATA_SECTION, null);
  };
  const _stripTemplateExpressions = function _stripTemplateExpressions2(value) {
    value = stringReplace(value, MUSTACHE_EXPR$1, " ");
    value = stringReplace(value, ERB_EXPR$1, " ");
    value = stringReplace(value, TMPLIT_EXPR$1, " ");
    return value;
  };
  const _scrubTemplateExpressions2 = function _scrubTemplateExpressions(node) {
    var _node$querySelectorAl;
    _scrubOwnCharacterData(node);
    const templates = (_node$querySelectorAl = node.querySelectorAll) === null || _node$querySelectorAl === void 0 ? void 0 : _node$querySelectorAl.call(node, "template");
    if (templates) arrayForEach(templates, (tmpl) => {
      if (_isDocumentFragment(tmpl.content)) _scrubTemplateExpressions2(tmpl.content);
    });
  };
  const TABLE_STRUCTURE = "table,tbody,thead,tfoot,tr,colgroup";
  const TABLE_CONTENT = addToSet({}, [
    "caption",
    "colgroup",
    "col",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "td",
    "th",
    "style",
    "script",
    "template"
  ]);
  const _fosterTableContent = function _fosterTableContent2(root) {
    var _root$querySelectorAl;
    if (PARSER_MEDIA_TYPE === "application/xhtml+xml") return;
    const structures = (_root$querySelectorAl = root.querySelectorAll) === null || _root$querySelectorAl === void 0 ? void 0 : _root$querySelectorAl.call(root, TABLE_STRUCTURE);
    if (!structures || structures.length === 0) return;
    arrayForEach(structures, (structure) => {
      arrayForEach(arraySlice(getChildNodes(structure)), (child) => {
        const nodeType = _readNodeType(child);
        if (!(nodeType === NODE_TYPE.text ? regExpTest(NON_WHITESPACE, child.data) : nodeType === NODE_TYPE.element && !TABLE_CONTENT[stringToLowerCase(_readNodeName(child))])) return;
        let table = structure;
        while (table && stringToLowerCase(_readNodeName(table)) !== "table") table = table === root ? null : getParentNode(table);
        const tableParent = table && table !== root ? getParentNode(table) : null;
        if (tableParent) try {
          tableParent.insertBefore(child, table);
        } catch (_) {
        }
      });
    });
  };
  const _scrubOwnCharacterData = function _scrubOwnCharacterData2(node) {
    _fosterTableContent(node);
    node.normalize();
    const walker = _createNodeIterator(node, true);
    let previousText = null;
    let currentNode = walker.nextNode();
    while (currentNode) {
      let data = currentNode.data;
      if (regExpTest(NUL, data)) {
        data = stringReplace(data, NUL, "");
        currentNode.data = data;
      }
      if (regExpTest(TMPL_MARKER, data)) {
        data = _stripTemplateExpressions(data);
        currentNode.data = data;
      }
      if (data && _readNodeType(currentNode) === NODE_TYPE.text) {
        if (previousText) {
          const tail = previousText.data;
          const boundary = tail[tail.length - 1] + data[0];
          if (regExpTest(TMPL_MARKER, boundary)) previousText.data = _stripTemplateExpressions(tail + data[0]);
        }
        previousText = currentNode;
      }
      currentNode = walker.nextNode();
    }
  };
  const _isClobbered = function _isClobbered2(element) {
    const realTagName = getNodeName ? getNodeName(element) : null;
    if (typeof realTagName !== "string") return false;
    if (transformCaseFunc(realTagName) !== "form") return false;
    return typeof element.nodeName !== "string" || typeof element.textContent !== "string" || typeof element.removeChild !== "function" || element.attributes !== getAttributes(element) || typeof element.removeAttribute !== "function" || typeof element.removeAttributeNode !== "function" || typeof element.getAttributeNode !== "function" || typeof element.setAttribute !== "function" || typeof element.namespaceURI !== "string" || typeof element.insertBefore !== "function" || typeof element.hasChildNodes !== "function" || element.nodeType !== getNodeType(element) || element.childNodes !== getChildNodes(element);
  };
  const _nodeTypeOf = function _nodeTypeOf2(value) {
    if (!getNodeType || typeof value !== "object" || value === null) return null;
    try {
      const nodeType = getNodeType(value);
      return typeof nodeType === "number" ? nodeType : null;
    } catch (_) {
      return null;
    }
  };
  const _isDocumentFragment = function _isDocumentFragment2(value) {
    return _nodeTypeOf(value) === NODE_TYPE.documentFragment;
  };
  const _isNode = function _isNode2(value) {
    return _nodeTypeOf(value) !== null;
  };
  function _executeHooks(hooks2, currentNode, data) {
    if (hooks2.length === 0) return;
    arrayForEach(hooks2, (hook) => {
      hook.call(DOMPurify, currentNode, data, CONFIG);
    });
  }
  const _isMalformedElement = function _isMalformedElement2(currentNode, tagName) {
    const isVoid = Boolean(VOID_ELEMENTS[tagName]);
    const literal = Boolean(LITERAL_TEXT_ELEMENTS[tagName]);
    if (!isVoid && !literal && !ESCAPABLE_TEXT_ELEMENTS[tagName]) return false;
    if (_readNamespaceURI(currentNode) !== HTML_NAMESPACE) return false;
    if (isVoid) return currentNode.hasChildNodes();
    if (_isNode(currentNode.firstElementChild)) return true;
    return literal && typeof currentNode.textContent === "string" && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.textContent);
  };
  const _isUnsafeNode = function _isUnsafeNode2(currentNode, tagName, nodeType, root) {
    if (SAFE_FOR_XML && nodeType === NODE_TYPE.element && !(tagName === "body" && getParentNode(currentNode) === root) && currentNode.hasChildNodes() && !_isNode(currentNode.firstElementChild) && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.textContent) && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.innerHTML)) return true;
    if (SAFE_FOR_XML && nodeType === NODE_TYPE.element && _isMalformedElement(currentNode, tagName)) return true;
    if (nodeType === NODE_TYPE.processingInstruction) return true;
    if (SAFE_FOR_XML && nodeType === NODE_TYPE.comment && regExpTest(COMMENT_UNSAFE, currentNode.data)) return true;
    return false;
  };
  const _matchesNameCheck = function _matchesNameCheck2(check, name) {
    if (check instanceof RegExp) return regExpTest(check, name);
    if (check instanceof Function) {
      for (var _len = arguments.length, args = new Array(_len > 2 ? _len - 2 : 0), _key = 2; _key < _len; _key++) args[_key - 2] = arguments[_key];
      return Boolean(check(name, ...args));
    }
    return false;
  };
  const _sanitizeDisallowedNode = function _sanitizeDisallowedNode2(currentNode, tagName, root) {
    if (!FORBID_TAGS[tagName] && _isBasicCustomElement(tagName) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, tagName)) return false;
    if (KEEP_CONTENT && !FORBID_CONTENTS[tagName] && !FORBID_CONTENTS[stringToLowerCase(tagName)]) {
      const parentNode = getParentNode(currentNode);
      const childNodes = getChildNodes(currentNode);
      if (childNodes && parentNode && currentNode !== root) {
        const childCount = childNodes.length;
        for (let i = childCount - 1; i >= 0; --i) parentNode.insertBefore(childNodes[i], getNextSibling(currentNode));
      }
    }
    _forceRemove(currentNode);
    return true;
  };
  const _forkSharedAllowlist = function _forkSharedAllowlist2(hookList, set, defaultSet, setConfigSet) {
    if (hookList.length === 0) return set;
    return set === defaultSet || set === setConfigSet ? cloneSet(set) : set;
  };
  const _handleHookDetachedNode = function _handleHookDetachedNode2(currentNode, root) {
    if (currentNode === root || getParentNode(currentNode) !== null) return false;
    if (IN_PLACE) _neutralizeSubtree(currentNode);
    _unmarkVisited(currentNode);
    return true;
  };
  const _sanitizeElements = function _sanitizeElements2(currentNode, root) {
    _markVisited(currentNode);
    _executeHooks(hooks.beforeSanitizeElements, currentNode, null);
    if (_handleHookDetachedNode(currentNode, root)) return true;
    if (_isClobbered(currentNode)) {
      _forceRemove(currentNode);
      return true;
    }
    const tagName = transformCaseFunc(_readNodeName(currentNode));
    const nodeType = _readNodeType(currentNode);
    ALLOWED_TAGS = _forkSharedAllowlist(hooks.uponSanitizeElement, ALLOWED_TAGS, DEFAULT_ALLOWED_TAGS, SET_CONFIG_ALLOWED_TAGS);
    _executeHooks(hooks.uponSanitizeElement, currentNode, {
      tagName,
      allowedTags: ALLOWED_TAGS
    });
    if (_handleHookDetachedNode(currentNode, root)) return true;
    if (_isUnsafeNode(currentNode, tagName, nodeType, root)) {
      _forceRemove(currentNode);
      return true;
    }
    if ((FORBID_TAGS[tagName] || !(EXTRA_ELEMENT_HANDLING.tagCheck instanceof Function && EXTRA_ELEMENT_HANDLING.tagCheck(tagName)) && !ALLOWED_TAGS[tagName]) && _sanitizeDisallowedNode(currentNode, tagName, root)) return true;
    if (nodeType === NODE_TYPE.element && !_checkValidNamespace(currentNode)) {
      _forceRemove(currentNode);
      return true;
    }
    if ((tagName === "noscript" || tagName === "noembed" || tagName === "noframes") && regExpTest(FALLBACK_TAG_CLOSE, currentNode.innerHTML)) {
      _forceRemove(currentNode);
      return true;
    }
    if (SAFE_FOR_TEMPLATES && nodeType === NODE_TYPE.text) {
      const text2 = currentNode.textContent;
      const content = _stripTemplateExpressions(text2);
      if (text2 !== content) {
        arrayPush(DOMPurify.removed, { element: currentNode.cloneNode() });
        currentNode.textContent = content;
      }
    }
    _executeHooks(hooks.afterSanitizeElements, currentNode, null);
    return _handleHookDetachedNode(currentNode, root);
  };
  const _isValidAttribute = function _isValidAttribute2(lcTag, lcName, value) {
    if (FORBID_ATTR[lcName]) return false;
    if (_isPatchLinkageAttribute(lcName, lcTag)) return false;
    if (SANITIZE_DOM && (lcName === "id" || lcName === "name") && (value in document2 || value in formElement)) return false;
    const nameIsPermitted = ALLOWED_ATTR[lcName] || EXTRA_ELEMENT_HANDLING.attributeCheck instanceof Function && EXTRA_ELEMENT_HANDLING.attributeCheck(lcName, lcTag);
    if (ALLOW_DATA_ATTR && regExpTest(DATA_ATTR$1, lcName)) return true;
    if (ALLOW_ARIA_ATTR && regExpTest(ARIA_ATTR$1, lcName)) return true;
    if (!nameIsPermitted) return _isBasicCustomElement(lcTag) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, lcTag) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.attributeNameCheck, lcName, lcTag) || lcName === "is" && CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, value);
    if (URI_SAFE_ATTRIBUTES[lcName]) return true;
    const compactValue = stringReplace(value, ATTR_WHITESPACE$1, "");
    if (regExpTest(IS_ALLOWED_URI$1, compactValue)) return true;
    if ((lcName === "src" || lcName === "xlink:href" || lcName === "href") && lcTag !== "script" && stringIndexOf(value, "data:") === 0 && DATA_URI_TAGS[lcTag]) return true;
    if (ALLOW_UNKNOWN_PROTOCOLS && !regExpTest(IS_SCRIPT_OR_DATA$1, compactValue)) return true;
    return !value;
  };
  const RESERVED_CUSTOM_ELEMENT_NAMES = addToSet({}, [
    "annotation-xml",
    "color-profile",
    "font-face",
    "font-face-format",
    "font-face-name",
    "font-face-src",
    "font-face-uri",
    "missing-glyph"
  ]);
  const _isBasicCustomElement = function _isBasicCustomElement2(tagName) {
    return !RESERVED_CUSTOM_ELEMENT_NAMES[stringToLowerCase(tagName)] && regExpTest(CUSTOM_ELEMENT$1, tagName);
  };
  const _applyTrustedTypesToAttribute = function _applyTrustedTypesToAttribute2(lcTag, lcName, namespaceURI, value) {
    if (trustedTypesPolicy && typeof trustedTypes === "object" && typeof trustedTypes.getAttributeType === "function" && !namespaceURI) switch (trustedTypes.getAttributeType(lcTag, lcName)) {
      case "TrustedHTML":
        return _createTrustedHTML(value);
      case "TrustedScriptURL":
        return _createTrustedScriptURL(value);
    }
    return value;
  };
  const _setAttributeValue = function _setAttributeValue2(currentNode, name, namespaceURI, value) {
    try {
      if (namespaceURI) currentNode.setAttributeNS(namespaceURI, name, value);
      else currentNode.setAttribute(name, value);
      if (_isClobbered(currentNode)) {
        _forceRemove(currentNode);
        return false;
      }
      return true;
    } catch (_) {
      _removeAttribute(name, currentNode);
      return false;
    }
  };
  const _isUnsafeAttributeValue = function _isUnsafeAttributeValue2(name, value) {
    if (SAFE_FOR_XML && regExpTest(ATTR_VALUE_BREAKOUT, value)) return true;
    return stringToLowerCase(name) === "attributename" && stringIndexOf(value, "href") !== -1;
  };
  const _sanitizeAttributes = function _sanitizeAttributes2(currentNode, root) {
    _executeHooks(hooks.beforeSanitizeAttributes, currentNode, null);
    if (_handleHookDetachedNode(currentNode, root)) return;
    const attributes = _readAttributes(currentNode);
    if (!attributes || _isClobbered(currentNode)) return;
    ALLOWED_ATTR = _forkSharedAllowlist(hooks.uponSanitizeAttribute, ALLOWED_ATTR, DEFAULT_ALLOWED_ATTR, SET_CONFIG_ALLOWED_ATTR);
    const hookEvent = {
      attrName: "",
      attrValue: "",
      keepAttr: true,
      allowedAttributes: ALLOWED_ATTR,
      forceKeepAttr: void 0
    };
    let l3 = attributes.length;
    const lcTag = transformCaseFunc(_readNodeName(currentNode));
    while (l3--) {
      const attr = attributes[l3];
      if (!attr) continue;
      const name = attr.name, namespaceURI = attr.namespaceURI, attrValue = attr.value;
      const lcName = transformCaseFunc(name);
      const initValue = attrValue;
      let value = name === "value" ? initValue : stringTrim(initValue);
      let recreatedNamedProp = false;
      hookEvent.attrName = lcName;
      hookEvent.attrValue = value;
      hookEvent.keepAttr = true;
      hookEvent.forceKeepAttr = void 0;
      _executeHooks(hooks.uponSanitizeAttribute, currentNode, hookEvent);
      value = hookEvent.attrValue;
      if (SANITIZE_NAMED_PROPS && (lcName === "id" || lcName === "name") && stringIndexOf(value, SANITIZE_NAMED_PROPS_PREFIX) !== 0) {
        _removeAttribute(name, currentNode, attr);
        value = SANITIZE_NAMED_PROPS_PREFIX + value;
        recreatedNamedProp = true;
      }
      if (_isUnsafeAttributeValue(name, value)) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      if (hookEvent.forceKeepAttr) continue;
      if (!hookEvent.keepAttr) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      if (!ALLOW_SELF_CLOSE_IN_ATTR && regExpTest(SELF_CLOSING_TAG, value)) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      if (SAFE_FOR_TEMPLATES) value = _stripTemplateExpressions(value);
      if (!_isValidAttribute(lcTag, lcName, value)) {
        _removeAttribute(name, currentNode, attr);
        continue;
      }
      value = _applyTrustedTypesToAttribute(lcTag, lcName, namespaceURI, value);
      if (value !== initValue) {
        if (_setAttributeValue(currentNode, name, namespaceURI, value) && recreatedNamedProp) arrayPop(DOMPurify.removed);
      }
    }
    _executeHooks(hooks.afterSanitizeAttributes, currentNode, null);
    _handleHookDetachedNode(currentNode, root);
  };
  const _sanitizeNode = function _sanitizeNode2(node, root) {
    _sanitizeElements(node, root);
    _sanitizeAttributes(node, root);
    if (_isDocumentFragment(node.content)) _sanitizeShadowDOM2(node.content);
  };
  const _sanitizeShadowDOM2 = function _sanitizeShadowDOM(fragment) {
    let shadowNode = null;
    const shadowIterator = _createNodeIterator(fragment);
    _executeHooks(hooks.beforeSanitizeShadowDOM, fragment, null);
    while (shadowNode = shadowIterator.nextNode()) {
      _executeHooks(hooks.uponSanitizeShadowNode, shadowNode, null);
      _sanitizeNode(shadowNode, fragment);
      if (_readNodeType(shadowNode) === NODE_TYPE.element) {
        const innerSr = getShadowRoot(shadowNode);
        if (_isDocumentFragment(innerSr)) {
          _sanitizeAttachedShadowRoots(innerSr);
          _sanitizeShadowDOM2(innerSr);
        }
      }
    }
    if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(fragment);
    _executeHooks(hooks.afterSanitizeShadowDOM, fragment, null);
  };
  const _sanitizeAttachedShadowRoots = function _sanitizeAttachedShadowRoots2(root) {
    const stack = [{
      node: root,
      shadow: null
    }];
    while (stack.length > 0) {
      const item = stack.pop();
      if (item.shadow) {
        _sanitizeShadowDOM2(item.shadow);
        continue;
      }
      const node = item.node;
      const isElement = _readNodeType(node) === NODE_TYPE.element;
      const childNodes = getChildNodes(node);
      if (childNodes) for (let i = childNodes.length - 1; i >= 0; --i) stack.push({
        node: childNodes[i],
        shadow: null
      });
      if (isElement) {
        const rootName = getNodeName ? getNodeName(node) : null;
        if (typeof rootName === "string" && transformCaseFunc(rootName) === "template") {
          const content = node.content;
          if (_isDocumentFragment(content)) stack.push({
            node: content,
            shadow: null
          });
        }
      }
      if (isElement) {
        const sr = getShadowRoot(node);
        if (_isDocumentFragment(sr)) stack.push({
          node: null,
          shadow: sr
        }, {
          node: sr,
          shadow: null
        });
      }
    }
  };
  const _sanitize = function _sanitize2(dirty) {
    let cfg = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
    let body = null;
    let importedNode = null;
    let currentNode = null;
    let returnNode = null;
    IS_EMPTY_INPUT = !dirty;
    if (IS_EMPTY_INPUT) dirty = "<!-->";
    if (typeof dirty !== "string" && !_isNode(dirty)) {
      dirty = stringifyValue(dirty);
      if (typeof dirty !== "string") throw typeErrorCreate("dirty is not a string, aborting");
    }
    if (!DOMPurify.isSupported) return dirty;
    if (SET_CONFIG) {
      ALLOWED_TAGS = SET_CONFIG_ALLOWED_TAGS;
      ALLOWED_ATTR = SET_CONFIG_ALLOWED_ATTR;
    } else _parseConfig(cfg);
    ACTIVE_CONFIG = CONFIG;
    DOMPurify.removed = [];
    const inPlace = IN_PLACE && typeof dirty !== "string" && _isNode(dirty);
    let inPlaceNodes = [];
    const outerVisited = IN_PLACE_VISITED;
    const outerReturns = IN_PLACE_RETURNS;
    if (inPlace) {
      _neutralizePatchLinkage(dirty);
      inPlaceNodes = _collectLiveNodes(dirty);
      const nn2 = _readNodeName(dirty);
      if (typeof nn2 === "string") {
        const tagName = transformCaseFunc(nn2);
        if (!ALLOWED_TAGS[tagName] || FORBID_TAGS[tagName]) {
          _failClosed(dirty, inPlaceNodes);
          throw typeErrorCreate("root node is forbidden and cannot be sanitized in-place");
        }
      }
      if (_isClobbered(dirty)) {
        _failClosed(dirty, inPlaceNodes);
        throw typeErrorCreate("root node is clobbered and cannot be sanitized in-place");
      }
      IN_PLACE_VISITED = setCreate();
      IN_PLACE_RETURNS = mapCreate();
    } else if (_isNode(dirty)) {
      body = _initDocument("<!---->");
      const scratchDocument = body.ownerDocument;
      importedNode = scratchDocument.importNode(dirty, true);
      const isHtmlElement = importedNode.nodeType === NODE_TYPE.element && _readNamespaceURI(importedNode) === HTML_NAMESPACE;
      if (isHtmlElement && scratchDocument.body && importedNode.nodeName === "BODY") {
        scratchDocument.documentElement.replaceChild(importedNode, scratchDocument.body);
        body = importedNode;
      } else if (isHtmlElement && importedNode.nodeName === "HTML") {
        scratchDocument.replaceChild(importedNode, scratchDocument.documentElement);
        body = importedNode;
      } else body.appendChild(importedNode);
      _sanitizeAttachedShadowRoots(body);
    } else {
      if (!RETURN_DOM && !SAFE_FOR_TEMPLATES && !WHOLE_DOCUMENT && dirty.indexOf("<") === -1) return _signOutput(dirty);
      body = _initDocument(dirty);
      if (!body) return RETURN_DOM ? null : RETURN_TRUSTED_TYPE ? emptyHTML : "";
    }
    if (body && FORCE_BODY) _forceRemove(body.firstChild);
    const walkRoot = inPlace ? dirty : body;
    let mirrorObserver = null;
    try {
      if (inPlace) {
        mirrorObserver = _observeMirrorTargets(inPlaceNodes);
        _sanitizeAttachedShadowRoots(dirty);
      }
      const nodeIterator = _createNodeIterator(walkRoot);
      while (currentNode = nodeIterator.nextNode()) _sanitizeNode(currentNode, walkRoot);
      if (inPlace) _sanitizeUnvisitedNodes(dirty, inPlaceNodes);
    } catch (error) {
      if (inPlace) _failClosed(dirty, inPlaceNodes);
      throw error;
    } finally {
      if (mirrorObserver) _neutralizeMirrorCopies(mirrorObserver);
      IN_PLACE_VISITED = outerVisited;
      IN_PLACE_RETURNS = outerReturns;
    }
    if (inPlace) {
      if (_neutralizeDiscarded(dirty, inPlaceNodes)) throw typeErrorCreate("a node selected for removal could not be safely returned; refusing to sanitize in place");
      if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions2(dirty);
      return dirty;
    }
    if (RETURN_DOM) {
      if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions2(body);
      if (RETURN_DOM_FRAGMENT) {
        returnNode = createDocumentFragment.call(body.ownerDocument);
        while (body.firstChild) returnNode.appendChild(body.firstChild);
      } else returnNode = body;
      if (ALLOWED_ATTR.shadowroot || ALLOWED_ATTR.shadowrootmode) returnNode = importNode.call(originalDocument, returnNode, true);
      return returnNode;
    }
    if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(body);
    let serializedHTML = WHOLE_DOCUMENT ? body.outerHTML : body.innerHTML;
    if (WHOLE_DOCUMENT && ALLOWED_TAGS["!doctype"] && body.ownerDocument && body.ownerDocument.doctype && body.ownerDocument.doctype.name && regExpTest(DOCTYPE_NAME, body.ownerDocument.doctype.name)) serializedHTML = "<!DOCTYPE " + body.ownerDocument.doctype.name + ">\n" + serializedHTML;
    return _signOutput(serializedHTML);
  };
  DOMPurify.sanitize = function(dirty) {
    let cfg = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
    const outerConfig = ACTIVE_CONFIG;
    const outerTags = ALLOWED_TAGS;
    const outerAttr = ALLOWED_ATTR;
    const outerRemoved = DOMPurify.removed;
    ACTIVE_CONFIG = null;
    try {
      return _sanitize(dirty, cfg);
    } finally {
      ACTIVE_CONFIG = outerConfig;
      if (outerConfig) {
        if (!SET_CONFIG) _parseConfig(outerConfig);
        ALLOWED_TAGS = outerTags;
        ALLOWED_ATTR = outerAttr;
        DOMPurify.removed = outerRemoved;
      }
    }
  };
  DOMPurify.setConfig = function() {
    let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
    _parseConfig(cfg);
    SET_CONFIG = true;
    SET_CONFIG_ALLOWED_TAGS = ALLOWED_TAGS;
    SET_CONFIG_ALLOWED_ATTR = ALLOWED_ATTR;
  };
  DOMPurify.clearConfig = function() {
    CONFIG = null;
    SET_CONFIG = false;
    SET_CONFIG_ALLOWED_TAGS = null;
    SET_CONFIG_ALLOWED_ATTR = null;
    trustedTypesPolicy = defaultTrustedTypesPolicy;
    emptyHTML = "";
  };
  DOMPurify.isValidAttribute = function(tag, attr, value) {
    if (!CONFIG) _parseConfig({});
    const lcTag = transformCaseFunc(tag);
    const lcName = transformCaseFunc(attr);
    if (typeof value === "string" && (_isUnsafeAttributeValue(attr, value) || !ALLOW_SELF_CLOSE_IN_ATTR && regExpTest(SELF_CLOSING_TAG, value))) return false;
    return _isValidAttribute(lcTag, lcName, value);
  };
  DOMPurify.addHook = function(entryPoint, hookFunction) {
    if (typeof hookFunction !== "function") return;
    if (!objectHasOwnProperty(hooks, entryPoint)) return;
    arrayPush(hooks[entryPoint], hookFunction);
  };
  DOMPurify.removeHook = function(entryPoint, hookFunction) {
    if (!objectHasOwnProperty(hooks, entryPoint)) return;
    if (hookFunction !== void 0) {
      const index = arrayLastIndexOf(hooks[entryPoint], hookFunction);
      return index === -1 ? void 0 : arraySplice(hooks[entryPoint], index, 1)[0];
    }
    return arrayPop(hooks[entryPoint]);
  };
  DOMPurify.removeHooks = function(entryPoint) {
    if (!objectHasOwnProperty(hooks, entryPoint)) return;
    hooks[entryPoint] = [];
  };
  DOMPurify.removeAllHooks = function() {
    hooks = _createHooksMap();
  };
  return DOMPurify;
}
var purify_default = createDOMPurify();

// src/ui/md.ts
O.setOptions({ gfm: true, breaks: false });
function renderMarkdown(content) {
  const raw = O.parse(content, { async: false });
  return purify_default.sanitize(raw, { ADD_ATTR: ["class", "target"] });
}

// src/ui/files.ts
function buildTree(arbo) {
  const root = { name: "", path: "", isDir: true, children: [] };
  for (const f of arbo) {
    const parts = f.path.split("/");
    let cur = root;
    for (let i = 0; i < parts.length; i++) {
      const name = parts[i];
      const path = parts.slice(0, i + 1).join("/");
      const isDir = i < parts.length - 1;
      let next = cur.children.find((c) => c.name === name && c.isDir === isDir);
      if (!next) {
        next = { name, path, isDir, children: [], taille: isDir ? void 0 : f.taille };
        cur.children.push(next);
      }
      cur = next;
    }
  }
  const sortRec = (n) => {
    n.children.sort((a, b2) => a.isDir === b2.isDir ? a.name.localeCompare(b2.name) : a.isDir ? -1 : 1);
    n.children.forEach(sortRec);
  };
  sortRec(root);
  return root;
}
var openDirs = /* @__PURE__ */ new Set();
function treeHTML(node, depth) {
  let h2 = "";
  for (const c of node.children) {
    if (c.isDir) {
      const open = openDirs.has(c.path);
      h2 += `<div class="dir" role="button" tabindex="0" data-path="${esc(c.path)}" style="padding-left:${6 + depth * 14}px;">${open ? "\u25BE" : "\u25B8"} ${esc(c.name)}</div>`;
      if (open) h2 += `<div class="children">${treeHTML(c, depth + 1)}</div>`;
    } else {
      h2 += `<div class="file${state.fichierSel === c.path ? " sel" : ""}" role="button" tabindex="0" data-path="${esc(c.path)}" title="${esc(c.path)} (${fmtTaille(c.taille)})" style="padding-left:${22 + depth * 14}px;">${esc(c.name)}</div>`;
    }
  }
  return h2;
}
function livrablesHTML(livrables) {
  if (!livrables || livrables.length === 0) return `<div class="empty">Aucun livrable vault.</div>`;
  let h2 = "";
  for (const l3 of livrables) {
    h2 += `<div class="liv-item" title="${esc(l3.chemin)}">
      <span class="kind ${esc(l3.kind)}">${esc(l3.kind)}</span>
      <span class="path mono">${esc(l3.chemin)}</span>
      <span class="meta">${fmtTaille(l3.taille)} \xB7 ${esc(fmtDate(l3.mtime_s * 1e3))}</span>
    </div>`;
  }
  return h2;
}
function previewHTML(f) {
  if (!f) return `<div class="empty">Cliquez un fichier dans l'arbo.</div>`;
  const isMd = f.chemin.toLowerCase().endsWith(".md");
  const brut = f.binaire || !isMd || state.modeRendu === "brut";
  let body;
  if (f.binaire) {
    body = `<div class="empty">Fichier binaire \u2014 aper\xE7u brut tronqu\xE9, jamais de rendu markdown.</div><pre>${esc(f.contenu)}</pre>`;
  } else if (brut) {
    body = `<pre>${esc(f.contenu)}</pre>`;
  } else {
    body = `<div class="md">${renderMarkdown(f.contenu)}</div>`;
  }
  const toggle = isMd && !f.binaire ? `<span style="margin-left:auto; display:flex; gap:6px;">
        <button class="chip${state.modeRendu === "rendu" ? " active" : ""}" data-mode="rendu" style="font-size:11px; padding:3px 10px;">Rendu</button>
        <button class="chip${state.modeRendu === "brut" ? " active" : ""}" data-mode="brut" style="font-size:11px; padding:3px 10px;">Brut</button>
      </span>` : `<span class="meta" style="margin-left:auto;">${f.binaire ? "binaire" : "texte brut"}${f.tronque ? " \xB7 tronqu\xE9" : ""}</span>`;
  return `<div class="phead"><span class="fname">${esc(f.chemin)}</span>${toggle}</div>
    <div class="pbody" id="preview-body">${body}</div>`;
}
function renderFiles(data, contenu, rootEl) {
  const root = rootEl ?? document.querySelector("#view-files");
  if (!root) return;
  const projet = state.projetFiles;
  const arbo = data.arbo ?? [];
  const tree = buildTree(arbo);
  let h2 = `<div class="filters" id="files-projets">`;
  for (const p of state.projetsAvecRepo) {
    h2 += `<button class="chip${state.projetFiles === p ? " active" : ""}" data-proj="${esc(p)}">${esc(p)}</button>`;
  }
  for (const p of state.tousProjets) {
    if (!state.projetsAvecRepo.includes(p)) {
      h2 += `<button class="chip" data-proj="${esc(p)}" title="pas de repo local">${esc(p)} (sans repo)</button>`;
    }
  }
  h2 += `</div>`;
  if (!data.repo) {
    h2 += `<div class="panel"><div class="empty">Pas de repo local pour \xAB ${esc(projet)} \xBB (F19) \u2014 aucun fichier \xE0 parcourir. Livrables vault :</div></div>`;
  } else {
    h2 += `<div class="split">
      <div class="tree" id="file-tree">${treeHTML(tree, 0)}</div>
      <div class="preview" id="preview">${previewHTML(contenu)}</div>
    </div>`;
  }
  h2 += `<div class="livrables panel"><h3>Livrables du vault \u2014 raw/projets/${esc(projet)}/</h3>${livrablesHTML(data.livrables)}</div>`;
  preserveScroll(root, () => {
    root.innerHTML = h2;
  });
  root.querySelectorAll("#files-projets .chip").forEach((b2) => {
    b2.addEventListener("click", () => {
      state.projetFiles = b2.dataset.proj;
      state.fichierSel = null;
      dernierData = null;
      dernierDataJSON = "";
      dernierContenu = null;
      dernierContenuJSON = "";
      loadFiles();
    });
  });
  if (data.repo) {
    root.querySelectorAll("#file-tree .dir").forEach((d) => {
      d.addEventListener("click", () => {
        const path = d.dataset.path;
        if (openDirs.has(path)) openDirs.delete(path);
        else openDirs.add(path);
        renderFiles(dernierData, dernierContenu, rootEl);
      });
    });
    root.querySelectorAll("#file-tree .file").forEach((f) => {
      f.addEventListener("click", () => onFileClick(f, root));
    });
    bindPreviewMode(root);
  }
}
function bindPreviewMode(root) {
  root.querySelectorAll("#preview [data-mode]").forEach((b2) => {
    b2.addEventListener("click", () => {
      state.modeRendu = b2.dataset.mode;
      const prev = root.querySelector("#preview");
      if (prev && prev.isConnected && dernierContenu) {
        prev.innerHTML = previewHTML(dernierContenu);
        bindPreviewMode(root);
      }
    });
  });
}
function onFileClick(f, root) {
  const path = f.dataset.path;
  state.fichierSel = path;
  root.querySelectorAll("#file-tree .file").forEach((x) => {
    x.classList.toggle("sel", x.dataset.path === path);
  });
  callSeq(
    "fd_contenu_fichier",
    { projet: state.projetFiles, chemin: path },
    (c) => {
      dernierContenu = c;
      dernierContenuJSON = JSON.stringify(c);
      const prev = root.querySelector("#preview");
      if (prev && prev.isConnected) {
        prev.innerHTML = previewHTML(c);
        bindPreviewMode(root);
      }
    },
    (e) => {
      const prev = root.querySelector("#preview");
      if (prev && prev.isConnected) {
        prev.innerHTML = `<div class="err">Erreur fd_contenu_fichier : ${esc(String(e))}</div>`;
      }
    }
  );
}
var dernierData = null;
var dernierDataJSON = "";
var dernierContenu = null;
var dernierContenuJSON = "";
var dernierSel = null;
function loadFiles(rootEl) {
  if (!state.projetFiles) return;
  const cible = rootEl ?? document.querySelector("#view-files");
  const loader = rootEl ? (cb) => loadIntoEl(cible, "fd_fichiers", { projet: state.projetFiles }, cb) : (cb) => loadInto("files", "fd_fichiers", { projet: state.projetFiles }, cb);
  loader((data) => {
    const sig = JSON.stringify(data);
    const selChange = state.fichierSel !== dernierSel;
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
      callSeq("fd_contenu_fichier", { projet: state.projetFiles, chemin: state.fichierSel }, (c) => {
        const csig = JSON.stringify(c);
        if (csig === dernierContenuJSON) return;
        dernierContenuJSON = csig;
        dernierContenu = c;
        if (cible.isConnected) renderFiles(dernierData, c, rootEl);
      });
    }
  });
}
function registerFiles() {
  registerView("files", () => loadFiles());
}

// src/ui/graphe.ts
var graphe_exports = {};
__export(graphe_exports, {
  COL_W: () => COL_W,
  LANE_COLORS: () => LANE_COLORS,
  LANE_H: () => LANE_H,
  PAD_L: () => PAD_L,
  PAD_T: () => PAD_T,
  computeGraphe: () => computeGraphe,
  renderGrapheSVG: () => renderGrapheSVG
});
var LANE_COLORS = ["#6366f1", "#22d3ee", "#f59e0b", "#22c55e", "#ef4444", "#c084fc", "#eab308", "#ec4899", "#14b8a6", "#f97316"];
var LANE_H = 48;
var COL_W = 64;
var PAD_L = 150;
var PAD_T = 30;
var MAX_LANES = 10;
function computeGraphe(branches, commits) {
  const ordered = [...branches].sort((a, b2) => (b2.courante ? 1 : 0) - (a.courante ? 1 : 0));
  const laneNames = ordered.slice(0, MAX_LANES).map((b2) => b2.nom);
  const laneIndex = new Map(laneNames.map((n, i) => [n, i]));
  const lanes = ordered.slice(0, MAX_LANES).map((b2, i) => ({
    nom: b2.nom,
    color: LANE_COLORS[i % LANE_COLORS.length],
    courante: b2.courante
  }));
  const xOf = /* @__PURE__ */ new Map();
  commits.forEach((c, i) => xOf.set(c.hash, i));
  const nodes = commits.map((c, i) => {
    let lane = 0;
    for (const b2 of c.branches) {
      if (laneIndex.has(b2)) {
        lane = laneIndex.get(b2);
        break;
      }
    }
    return {
      x: i,
      y: lane,
      lane,
      hash: c.hash,
      court: c.court,
      tags: c.tags,
      merge: c.merge
    };
  });
  const merges = [];
  for (const c of commits) {
    if (!c.merge) continue;
    const to = xOf.get(c.hash);
    if (to === void 0) continue;
    const toLane = nodes[to].lane;
    for (const p of c.parents.slice(1)) {
      const from = xOf.get(p);
      if (from === void 0) continue;
      const fromLane = nodes[from].lane;
      if (fromLane !== toLane) {
        merges.push({ fromX: from, fromY: fromLane, toX: to, toY: toLane });
      }
    }
  }
  const maxX = Math.max(0, commits.length - 1);
  const width = PAD_L + maxX * COL_W + 90;
  const height = PAD_T + lanes.length * LANE_H + 24;
  return { lanes, nodes, merges, width, height, laneH: LANE_H, colW: COL_W, padL: PAD_L, padT: PAD_T };
}
var X2 = (g, x) => g.padL + x * g.colW;
var Y = (g, lane) => g.padT + lane * g.laneH;
function renderGrapheSVG(g) {
  let s = `<svg width="${g.width}" height="${g.height}" style="display:block;" role="img" aria-label="graphe git">`;
  g.lanes.forEach((l3, i) => {
    const y2 = Y(g, i);
    s += `<line x1="${g.padL - 6}" y1="${y2}" x2="${g.width - 24}" y2="${y2}" stroke="${l3.color}" stroke-width="3" stroke-linecap="round" opacity="${l3.courante ? 1 : 0.45}"/>`;
    s += `<text x="10" y="${y2 + 4}" fill="${l3.color}" font-size="11" font-weight="${l3.courante ? 700 : 400}" paint-order="stroke" stroke="var(--bg)" stroke-width="6">${esc(l3.nom)}${l3.courante ? "  \u2605" : ""}</text>`;
  });
  for (const m of g.merges) {
    const mx = X2(g, m.fromX), my = Y(g, m.fromY);
    const x = X2(g, m.toX), y2 = Y(g, m.toY);
    s += `<path class="merge-curve" d="M ${mx} ${my} C ${mx + g.colW * 0.8} ${my}, ${x - g.colW * 0.8} ${y2}, ${x - 8} ${y2}" stroke="#c084fc" stroke-width="2.2" stroke-dasharray="6 4" fill="none"/>`;
  }
  for (const n of g.nodes) {
    const x = X2(g, n.x), y2 = Y(g, n.y);
    const color = g.lanes[n.lane]?.color ?? "#9ca3af";
    s += `<circle class="commit-dot" data-hash="${esc(n.hash)}" cx="${x}" cy="${y2}" r="${n.tags.length ? 7.5 : 5.5}" fill="var(--bg)" stroke="${color}" stroke-width="${n.merge ? 3.5 : 2.5}"/>`;
    if (n.tags.length) {
      s += `<text class="tag-diamond" x="${x + 12}" y="${y2 - 8}" fill="#c084fc" font-size="10" font-weight="700">\u25C6 ${esc(n.tags.join(", "))}</text>`;
    }
    s += `<text x="${x}" y="${y2 + 19}" fill="var(--muted)" font-size="9" text-anchor="middle" font-family="ui-monospace,monospace">${esc(n.court)}</text>`;
  }
  s += "</svg>";
  return s;
}

// src/ui/git.ts
function infoPanel(g) {
  const syn = g.synchro ? `<span class="badge ${g.synchro.ahead === 0 && g.synchro.behind === 0 ? "ok" : "warn"}">${esc(g.synchro.label)}</span>` : '<span class="badge info">pas de remote</span>';
  const remote = g.remote ? esc(g.remote) : "aucun (\xE9tat local seul \u2014 F20)";
  const dernier = g.dernier_commit ? `<span class="mono">${esc(g.dernier_commit.hash)}</span> ${esc(g.dernier_commit.sujet ?? "")}` : "\u2014";
  return `<div class="panel" style="margin-bottom:14px;">
    <div style="display:flex; gap:16px; align-items:center; flex-wrap:wrap; font-size:12px;">
      <span>Branche courante : <b class="mono" style="color:var(--indigo);">${esc(g.branche_courante)}</b></span>
      <span>Synchro origin : ${syn}</span>
      <span>Remote : <span class="mono">${remote}</span></span>
      <span>Fichiers modifi\xE9s : <b>${g.fichiers_modifies ?? 0}</b></span>
      <span>Dernier commit : ${dernier}</span>
    </div>
  </div>`;
}
function commitRow(c) {
  const tags = c.tags.length ? ` <span class="tag">${c.tags.map(esc).join(" ")}</span>` : "";
  const merge = c.merge ? " \u2387" : "";
  return `<div class="commit-row${state.commitSel === c.hash ? " sel" : ""}" role="button" tabindex="0" data-hash="${esc(c.hash)}" title="${esc(c.sujet)}">
    <span class="mono" style="color:var(--indigo); flex:none;">${esc(c.court)}</span>
    <span class="msg">${esc(c.sujet)}${tags}${merge}</span>
    <span class="meta">${esc(c.auteur ?? "")} \xB7 ${esc(fmtDate(c.date ? Date.parse(c.date) : 0))}</span>
  </div>`;
}
function detailHTML2(d) {
  const c = d.commit ?? {};
  const tags = (c.tags ?? []).length ? ` <span class="tag">${c.tags.map(esc).join(" ")}</span>` : "";
  const branches = (c.branches ?? []).length ? c.branches.map(esc).join(", ") : "\u2014";
  let add = 0, del = 0;
  let fichiers = "";
  for (const f of d.fichiers ?? []) {
    add += f.add;
    del += f.del;
    fichiers += `<div class="fichier-line" title="${esc(f.path)}"><span class="st ${esc(f.statut[0])}">${esc(f.statut[0])}</span><span class="p">${esc(f.path)}</span><span class="n">+${f.add} \u2212${f.del}</span></div>`;
  }
  const diffLines = String(d.diff ?? "").split("\n").map((l3) => {
    let cls = "ctx";
    if (l3.startsWith("@@")) cls = "hunk";
    else if (l3.startsWith("+++") || l3.startsWith("---") || l3.startsWith("diff --git") || l3.startsWith("index ")) cls = "file";
    else if (l3.startsWith("+")) cls = "add";
    else if (l3.startsWith("-")) cls = "del";
    return `<div class="dl ${cls}">${esc(l3) || " "}</div>`;
  }).join("");
  return `<h3 style="font-size:13px;">Commit <span class="mono" style="color:var(--indigo);">${esc(c.court)}</span>${tags}</h3>
  <table class="tbl" style="margin-top:8px;">
    <tr><td style="color:var(--muted);">Message</td><td>${esc(c.sujet)}</td></tr>
    <tr><td style="color:var(--muted);">Auteur</td><td>${esc(c.auteur)}</td></tr>
    <tr><td style="color:var(--muted);">Date</td><td>${esc(c.date)}</td></tr>
    <tr><td style="color:var(--muted);">Parents</td><td class="mono">${(c.parents ?? []).map((p) => esc(p.slice(0, 7))).join(", ") || "\u2014 (racine)"}</td></tr>
    <tr><td style="color:var(--muted);">Branches</td><td class="mono">${branches}</td></tr>
  </table>
  <h2 class="sec">Fichiers modifi\xE9s <span class="fstat"><span class="a">+${add}</span> <span class="d">\u2212${del}</span></span></h2>
  <div>${fichiers || '<div class="empty">Aucun fichier.</div>'}</div>
  <h2 class="sec">Diff${d.diff_tronque ? " (tronqu\xE9)" : ""}</h2>
  <div class="diff">${diffLines || '<div class="dl ctx">diff vide</div>'}</div>`;
}
function renderGit(g, detail, rootEl) {
  const root = rootEl ?? document.querySelector("#view-git");
  if (!root) return;
  const projet = state.projetGit;
  let h2 = `<div class="filters" id="git-projets">`;
  for (const p of state.projetsAvecRepo) {
    h2 += `<button class="chip${state.projetGit === p ? " active" : ""}" data-proj="${esc(p)}">${esc(p)}</button>`;
  }
  h2 += `</div>`;
  if (!g.repo) {
    h2 += `<div class="panel"><div class="empty">Pas de repo local pour \xAB ${esc(projet)} \xBB (F19).</div></div>`;
    preserveScroll(root, () => {
      root.innerHTML = h2;
    });
    bindSelecteurs(root);
    return;
  }
  h2 += infoPanel(g);
  const branches = (g.branches ?? []).map((b2) => ({ nom: b2.nom, courante: !!b2.courante }));
  const commits = g.commits ?? [];
  const gr = computeGraphe(branches, commits);
  h2 += `<div class="git-wrap"><div>
    <div class="branch-tree" id="branch-tree">${renderGrapheSVG(gr)}</div>
    <div class="legend">
      ${gr.lanes.map((l3) => `<span><i style="background:${l3.color};"></i>${esc(l3.nom)}${l3.courante ? " (courante \u2605)" : ""}</span>`).join("")}
      <span>chaque ligne horizontale = une branche \xB7 \u25CF = commit (hash dessous) \xB7 courbe violette pointill\xE9e = merge entrant \xB7 cercle \xE9pais = commit de merge \xB7 \u25C6 violet = tag</span>
    </div>
    <h2 class="sec">Commits (${commits.length})</h2>
    <div class="commit-list" id="commit-list">${commits.map(commitRow).join("") || '<div class="empty">Aucun commit.</div>'}</div>
  </div>
  <div class="commit-detail" id="commit-detail">${detail ? detailHTML2(detail) : '<div class="empty">Cliquez un commit.</div>'}</div>
  </div>`;
  preserveScroll(root, () => {
    root.innerHTML = h2;
  });
  bindSelecteurs(root);
  root.querySelectorAll("#commit-list .commit-row").forEach((r) => {
    const el = r;
    el.addEventListener("click", () => onCommitClick(el, root));
    el.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        onCommitClick(el, root);
      }
    });
  });
}
function onCommitClick(row, root) {
  const hash = row.dataset.hash;
  state.commitSel = hash;
  root.querySelectorAll("#commit-list .commit-row").forEach((r) => {
    r.classList.toggle("sel", r.dataset.hash === hash);
  });
  callSeq(
    "fd_commit",
    { projet: state.projetGit, hash },
    (d) => {
      dernierDetail = d;
      dernierDetailJSON = JSON.stringify(d);
      const cible = root.querySelector("#commit-detail");
      if (cible && cible.isConnected) cible.innerHTML = detailHTML2(d);
    },
    (e) => {
      const cible = root.querySelector("#commit-detail");
      if (cible && cible.isConnected) {
        cible.innerHTML = `<div class="err">Erreur fd_commit : ${esc(String(e))}</div>`;
      }
    }
  );
}
function bindSelecteurs(root) {
  root.querySelectorAll("#git-projets .chip").forEach((b2) => {
    b2.addEventListener("click", () => {
      state.projetGit = b2.dataset.proj;
      loadGit();
    });
  });
}
var dernierGit = null;
var dernierGitJSON = "";
var dernierDetail = null;
var dernierDetailJSON = "";
function loadGitDetail(rootEl) {
  if (!state.projetGit || !state.commitSel) {
    if (dernierGit) renderGit(dernierGit, null, rootEl);
    return;
  }
  callSeq(
    "fd_commit",
    { projet: state.projetGit, hash: state.commitSel },
    (d) => {
      const sig = JSON.stringify(d);
      if (sig === dernierDetailJSON && dernierGit) return;
      dernierDetailJSON = sig;
      dernierDetail = d;
      if (dernierGit) renderGit(dernierGit, d, rootEl);
    },
    (e) => {
      const root = rootEl ?? document.querySelector("#view-git");
      const cible = root?.querySelector("#commit-detail");
      if (cible && cible.isConnected) {
        cible.innerHTML = `<div class="err">Erreur fd_commit : ${esc(String(e))}</div>`;
      }
    }
  );
}
function loadGit(rootEl) {
  if (!state.projetGit) return;
  const cible = rootEl ?? document.querySelector("#view-git");
  const loader = rootEl ? (cb) => loadIntoEl(cible, "fd_git", { projet: state.projetGit }, cb) : (cb) => loadInto("git", "fd_git", { projet: state.projetGit }, cb);
  loader((g) => {
    const sig = JSON.stringify(g);
    const root = cible;
    const selAvant = state.commitSel;
    if (state.commitSel && !(g.commits ?? []).some((c) => c.hash === state.commitSel)) {
      state.commitSel = (g.commits ?? [])[0]?.hash ?? null;
    }
    if (!state.commitSel && (g.commits ?? []).length) state.commitSel = g.commits[0].hash;
    const selChange = state.commitSel !== selAvant;
    dernierGit = g;
    dernierGitJSON = sig;
    if (root.dataset.fdGitSig === sig && !selChange) return;
    root.dataset.fdGitSig = sig;
    if (selChange) {
      dernierDetail = null;
      dernierDetailJSON = "";
    }
    renderGit(g, dernierDetail, rootEl);
    if (state.commitSel) loadGitDetail(rootEl);
  });
}
function registerGit() {
  registerView("git", () => loadGit());
}

// src/ui/costs.ts
function renderCosts(data) {
  const root = document.querySelector("#view-costs");
  if (!root) return;
  const bars = data.bars ?? [];
  const max = Math.max(1, ...bars.map((b2) => b2.tokens));
  let h2 = `<h2 class="sec">Tokens \u2014 7 derniers jours (r\xE8gle MAX, jamais la somme, action_result exclu \u2014 tokens uniquement, aucun montant en devise)</h2>`;
  h2 += `<div class="bars" id="cost-bars">`;
  for (const b2 of bars) {
    const pct = Math.round(b2.tokens / max * 100);
    h2 += `<div class="bar-col" title="${esc(b2.label)} : ${esc(fmtTok(b2.tokens))} tok">
      <div class="v">${esc(fmtTokCourt(b2.tokens))}</div>
      <div class="bar" style="height:${Math.max(2, pct)}%"></div>
      <div class="d">${esc(b2.label)}</div>
    </div>`;
  }
  h2 += `</div>`;
  h2 += `<h2 class="sec">Par projet \u2014 total 7 j : ${esc(fmtTok(data.total_7j))} tok</h2>
  <div class="panel" style="padding:0; overflow-x:auto;"><div class="tbl-wrap"><table class="tbl">
    <tr><th>Projet</th><th>Tokens 7 j</th><th>Tokens total</th><th>Sessions 7 j</th><th>Part</th></tr>`;
  for (const r of data.table ?? []) {
    h2 += `<tr title="${esc(r.projet)}">
      <td><b>${esc(r.projet)}</b></td>
      <td class="mono">${esc(fmtTok(r.tokens_7j))}</td>
      <td class="mono">${esc(fmtTok(r.tokens_total))}</td>
      <td>${r.sessions_7j}</td>
      <td>${esc(r.part)}</td>
    </tr>`;
  }
  if (!(data.table ?? []).length) h2 += `<tr><td colspan="5"><div class="empty">Aucune session factory.</div></td></tr>`;
  h2 += `</table></div></div>`;
  root.innerHTML = h2;
}
function registerCosts() {
  registerView("costs", () => loadInto("costs", "fd_couts", void 0, renderCosts));
}

// src/ui/detail.ts
var SUBS = [
  { id: "d-overview", label: "Vue d'ensemble" },
  { id: "d-sessions", label: "Sessions" },
  { id: "d-files", label: "Fichiers" },
  { id: "d-git", label: "Git" },
  { id: "d-history", label: "Historique" },
  { id: "d-metrics", label: "M\xE9triques" }
];
function kpi2(label, value, sub, cls) {
  return `<div class="kpi"><div class="label" title="${esc(label)}">${esc(label)}</div><div class="value ${cls}" title="${esc(value)}">${esc(value)}</div><div class="sub" title="${esc(sub)}">${esc(sub)}</div></div>`;
}
function subOverview(d) {
  const k = d.kpis ?? {};
  let h2 = `<div class="kpi-grid">`;
  h2 += kpi2("Tokens 7 j", fmtTokCourt(k.tokens_7j ?? 0), `${fmtTok(k.tokens_7j ?? 0)} tok \xB7 ${k.sessions_total ?? 0} session(s)`, "c-violet");
  h2 += kpi2("Commits 7 j", String(k.commits_7j ?? 0), `branche courante`, "c-info");
  h2 += kpi2("Branches", String(k.branches ?? 0), "locales", "c-indigo");
  h2 += kpi2("Livrables vault", String(k.livrables ?? 0), "dans raw/projets/", "c-ok");
  h2 += kpi2("Fichiers repo", String(k.fichiers_repo ?? 0), "fichiers suivis", "c-info");
  h2 += kpi2("Progression cadrage", esc(d.progression), esc(d.prog_sub), "c-warn");
  h2 += `</div>`;
  h2 += `<h2 class="sec">\xC9tat du projet (etat.md)</h2>`;
  const md = d.etat_md && d.etat_md.trim() ? renderMarkdown(d.etat_md) : '<div class="empty">etat.md vide ou absent.</div>';
  h2 += `<div class="panel md" style="max-height:420px; overflow-y:auto;">${md}</div>`;
  return h2;
}
function subSessions(d) {
  const ss = d.sessions ?? [];
  if (!ss.length) return `<div class="panel"><h3>Sessions du projet</h3><div class="empty">Aucune session factory pour ce projet.</div></div>`;
  let h2 = `<div class="panel" style="max-height:calc(100vh - 240px); overflow-y:auto;"><h3>Sessions du projet (${ss.length})</h3>`;
  for (const s of ss) {
    h2 += `<div class="session-card${state.sessionSel === s.sid ? " sel" : ""}" data-sid="${esc(s.sid)}">
      ${s.active ? '<span class="dot live"></span>' : '<span class="dot" style="background:var(--muted);"></span>'}
      <div style="min-width:0;"><div class="t">${esc(s.titre || "(sans titre)")}</div>
      <div class="m">${esc(s.modele || "?")} \xB7 ${esc(fmtDateLong(s.debut_ms))} \xB7 ${esc(fmtDuree(s.duree_s))}</div></div>
      <span class="tokens">${esc(fmtTok(s.tok_tot))} tok</span></div>`;
  }
  return h2 + `</div>`;
}
function subHistory(d) {
  const ev = d.historique ?? [];
  if (!ev.length) return `<div class="panel"><div class="empty">Aucun \xE9v\xE9nement.</div></div>`;
  let h2 = `<div class="panel"><h3>Historique \u2014 timeline verticale</h3><div class="timeline">`;
  for (const e of ev) {
    h2 += `<div class="tl-item ${esc(e.type)}"><div class="when">${esc(fmtDateLong(e.ms))}</div><div class="what">${esc(e.texte)}${e.type === "liv" ? ` <span class="tag">${esc(e.detail)}</span>` : ""}</div></div>`;
  }
  return h2 + `</div></div>`;
}
function subMetrics(d) {
  const k = d.kpis ?? {};
  let h2 = `<div class="kpi-grid">`;
  h2 += kpi2("Sessions totales", String(k.sessions_total ?? 0), "factory uniquement", "c-indigo");
  h2 += kpi2("Tokens total", fmtTokCourt(k.tokens_total ?? 0), `${fmtTok(k.tokens_total ?? 0)} tok \u2014 r\xE8gle MAX`, "c-violet");
  h2 += kpi2("Commits total", String(k.commits_total ?? 0), "toutes branches", "c-info");
  h2 += kpi2("Dur\xE9e cumul\xE9e", fmtDuree(k.duree_cumulee_s ?? 0), "sessions du projet", "c-ok");
  h2 += `</div>`;
  return h2;
}
function renderDetail(d) {
  const root = document.querySelector("#view-detail");
  if (!root) return;
  const p = state.detailProjet;
  let h2 = `<div class="crumb">
    <a id="crumb-back">\u2190 Vue d'ensemble</a><span>/</span>
    <span id="crumb-proj" style="color:var(--text); font-weight:700;">${esc(p)}</span>
    <span class="badge ${esc(d.etat_cls)}" id="crumb-state">${esc(d.etat)}</span>
    <span class="prog">${esc(d.progression)} \xB7 ${esc(d.prog_sub)}</span>
  </div>
  <div class="subnav" id="subnav">`;
  for (const s of SUBS) {
    h2 += `<button data-sub="${s.id}" class="${state.sub === s.id ? "active" : ""}">${esc(s.label)}</button>`;
  }
  h2 += `</div>`;
  h2 += `<div class="subview${state.sub === "d-overview" ? " active" : ""}" id="sub-d-overview">${subOverview(d)}</div>`;
  h2 += `<div class="subview${state.sub === "d-sessions" ? " active" : ""}" id="sub-d-sessions">${subSessions(d)}</div>`;
  h2 += `<div class="subview${state.sub === "d-files" ? " active" : ""}" id="sub-d-files"><div class="empty">Chargement\u2026</div></div>`;
  h2 += `<div class="subview${state.sub === "d-git" ? " active" : ""}" id="sub-d-git"><div class="empty">Chargement\u2026</div></div>`;
  h2 += `<div class="subview${state.sub === "d-history" ? " active" : ""}" id="sub-d-history">${subHistory(d)}</div>`;
  h2 += `<div class="subview${state.sub === "d-metrics" ? " active" : ""}" id="sub-d-metrics">${subMetrics(d)}</div>`;
  root.innerHTML = h2;
  root.querySelector("#crumb-back").addEventListener("click", () => showView("overview"));
  root.querySelectorAll("#subnav button").forEach((b2) => {
    b2.addEventListener("click", () => {
      state.sub = b2.dataset.sub;
      root.querySelectorAll("#subnav button").forEach((x) => x.classList.remove("active"));
      b2.classList.add("active");
      root.querySelectorAll(".subview").forEach((v2) => v2.classList.remove("active"));
      const target = root.querySelector("#sub-" + state.sub);
      if (target) {
        target.classList.add("active");
        if (state.sub === "d-files") {
          state.projetFiles = p;
          loadFiles(target);
        }
        if (state.sub === "d-git") {
          state.projetGit = p;
          loadGit(target);
        }
      }
    });
  });
  if (state.sub === "d-files") {
    state.projetFiles = p;
    loadFiles(root.querySelector("#sub-d-files"));
  }
  if (state.sub === "d-git") {
    state.projetGit = p;
    loadGit(root.querySelector("#sub-d-git"));
  }
  root.querySelectorAll("#sub-d-sessions .session-card").forEach((c) => {
    c.addEventListener("click", () => {
      state.sessionSel = c.dataset.sid;
      showView("sessions");
    });
  });
}
function registerDetail() {
  registerView("detail", () => {
    if (!state.detailProjet) {
      showView("overview");
      return;
    }
    loadInto("detail", "fd_detail", { projet: state.detailProjet }, renderDetail);
  });
}

// tests/snapshot-real.json
var snapshot_real_default = { fd_vue_ensemble: { maj_ms: 1796597285320, kpis: { projets: 5, projets_avec_repo: 2, sessions_actives: 3, goals_actifs: 0, commits_7j: 3, tokens_7j: 97254299, derniere_livraison: null }, sessions_actives: [{ sid: "child-923fbbcf642f9522ecb113e6", sid_court: "child-92", titre: "", projet: "factory-dashboard", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", modele: "", statut: "running", active: true, debut_ms: 0, fin_ms: null, update_ms: 1796597273278, duree_s: 0, tok_in: 8198355, tok_out: 91906, tok_tot: 8290261, loops: 0, goal: null }, { sid: "997266fa-a166-7e9c-410c-a492b25c8f85", sid_court: "997266fa", titre: "Construire orchestration pass", projet: "factory-dashboard", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", modele: "mistral-large-4-0", statut: "running", active: true, debut_ms: 1796594182321, fin_ms: 1796594212943, update_ms: 1796596095072, duree_s: 30, tok_in: 1297939, tok_out: 19589, tok_tot: 1317528, loops: 0, goal: null }, { sid: "child-2edb2549b83ddc94f8bb6861", sid_court: "child-2e", titre: "", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "", statut: "running", active: true, debut_ms: 0, fin_ms: null, update_ms: 1796401176362, duree_s: 0, tok_in: 9836378, tok_out: 52433, tok_tot: 9888811, loops: 0, goal: null }], goals: [], projets: [{ nom: "bookSearch", etat: "en cours", etat_cls: "info", progression: "F1..F20", prog_sub: "cadrage seul", repo: true, branche: "dev", dernier_commit: { hash: "1bef1e6", sujet: "amendement 1/12 : hooks + mesures-auto v4 + protocole retours de gout (construire, modif, TOMLs)", date: "2026-12-01T19:35:29+01:00" }, sessions_actives: 0, tokens_7j: 78909, livrables: 4, commits_7j: 1 }, { nom: "factory-board", etat: "v\xE9rifi\xE9 PASS", etat_cls: "ok", progression: "F1..F18", prog_sub: "cadrage seul", repo: false, branche: "", dernier_commit: null, sessions_actives: 0, tokens_7j: 52566956, livrables: 3, commits_7j: 0 }, { nom: "factory-board-v2", etat: "cadr\xE9", etat_cls: "info", progression: "F1..F21", prog_sub: "plan v1", repo: false, branche: "", dernier_commit: null, sessions_actives: 0, tokens_7j: 0, livrables: 2, commits_7j: 0 }, { nom: "factory-board-v3", etat: "en cours", etat_cls: "info", progression: "F1..F11", prog_sub: "cadrage seul", repo: false, branche: "", dernier_commit: null, sessions_actives: 1, tokens_7j: 25650954, livrables: 104, commits_7j: 0 }, { nom: "factory-dashboard", etat: "en cours", etat_cls: "info", progression: "F1..F20", prog_sub: "plan v1", repo: true, branche: "001-v1-dashboard-complet", dernier_commit: { hash: "d3440c5", sujet: "usine: layout .vibe (skills, agents, hooks) + usine/factory.ps1 + AGENTS.md", date: "2026-12-06T23:01:25+01:00" }, sessions_actives: 2, tokens_7j: 18633186, livrables: 3, commits_7j: 2 }] }, fd_sessions: { maj_ms: 1796597285320, sessions: [{ sid: "child-923fbbcf642f9522ecb113e6", sid_court: "child-92", titre: "", projet: "factory-dashboard", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", modele: "", statut: "running", active: true, debut_ms: 0, fin_ms: null, update_ms: 1796597273278, duree_s: 0, tok_in: 8198355, tok_out: 91906, tok_tot: 8290261, loops: 0, goal: null }, { sid: "997266fa-a166-7e9c-410c-a492b25c8f85", sid_court: "997266fa", titre: "Construire orchestration pass", projet: "factory-dashboard", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", modele: "mistral-large-4-0", statut: "running", active: true, debut_ms: 1796594182321, fin_ms: 1796594212943, update_ms: 1796596095072, duree_s: 30, tok_in: 1297939, tok_out: 19589, tok_tot: 1317528, loops: 0, goal: null }, { sid: "child-1be6a69620f9a84349a9f133", sid_court: "child-1b", titre: "", projet: "factory-dashboard", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", modele: "", statut: "idle", active: false, debut_ms: 0, fin_ms: null, update_ms: 1796596066342, duree_s: 0, tok_in: 3293473, tok_out: 51992, tok_tot: 3345465, loops: 0, goal: null }, { sid: "child-1235bcc2d7116a2e633ca67a", sid_court: "child-12", titre: "", projet: "factory-dashboard", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", modele: "", statut: "idle", active: false, debut_ms: 0, fin_ms: null, update_ms: 1796595584850, duree_s: 0, tok_in: 3906982, tok_out: 59603, tok_tot: 3966585, loops: 0, goal: null }, { sid: "bf703528-d4ad-6c94-4ac4-ce16d0c94b3f", sid_court: "bf703528", titre: "", projet: "factory-dashboard", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", modele: "zai-glm-5-3-flash", statut: "idle", active: false, debut_ms: 1796595327755, fin_ms: 1796595341745, update_ms: 1796595341745, duree_s: 13, tok_in: 12427, tok_out: 147, tok_tot: 12574, loops: 1, goal: null }, { sid: "c363a6eb-c842-1e7f-010d-f42a21a485cf", sid_court: "c363a6eb", titre: "", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1796594796136, fin_ms: 1796594827807, update_ms: 1796594827807, duree_s: 31, tok_in: 12402, tok_out: 105, tok_tot: 12507, loops: 1, goal: null }, { sid: "9bffecc5-afd7-0a78-6798-5d82a027184b", sid_court: "9bffecc5", titre: "Desktop project dashboard", projet: "factory-dashboard", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1796589813053, fin_ms: 1796593634717, update_ms: 1796593634717, duree_s: 3821, tok_in: 1655876, tok_out: 44897, tok_tot: 1700773, loops: 1, goal: null }, { sid: "961f9d42-1629-8353-24d6-fa404846e72b", sid_court: "961f9d42", titre: "AI factory architecture", projet: "v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\IA Factory\\v3", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1796551242881, fin_ms: 1796561578090, update_ms: 1796561578090, duree_s: 10335, tok_in: 317226, tok_out: 7068, tok_tot: 324294, loops: 0, goal: null }, { sid: "child-2edb2549b83ddc94f8bb6861", sid_court: "child-2e", titre: "", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "", statut: "running", active: true, debut_ms: 0, fin_ms: null, update_ms: 1796401176362, duree_s: 0, tok_in: 9836378, tok_out: 52433, tok_tot: 9888811, loops: 0, goal: null }, { sid: "3c50343a-edfc-5700-8efd-9cd2abb86096", sid_court: "3c50343a", titre: "", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1796394357439, fin_ms: 1796401020312, update_ms: 1796401020312, duree_s: 6662, tok_in: 870081, tok_out: 9364, tok_tot: 879445, loops: 0, goal: null }, { sid: "child-1adb53fbf9628fde5c3ff96c", sid_court: "child-1a", titre: "", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "", statut: "idle", active: false, debut_ms: 0, fin_ms: null, update_ms: 1796398215175, duree_s: 0, tok_in: 483391, tok_out: 9209, tok_tot: 492600, loops: 0, goal: null }, { sid: "child-7354bee8cfe0c60ef4954a03", sid_court: "child-73", titre: "", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "", statut: "idle", active: false, debut_ms: 0, fin_ms: null, update_ms: 1796397987819, duree_s: 0, tok_in: 7941170, tok_out: 79420, tok_tot: 8020590, loops: 0, goal: null }, { sid: "child-5746e2e245a5dcd449ff4b4e", sid_court: "child-57", titre: "", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "", statut: "idle", active: false, debut_ms: 0, fin_ms: null, update_ms: 1796395509474, duree_s: 0, tok_in: 735603, tok_out: 24272, tok_tot: 759875, loops: 0, goal: null }, { sid: "child-c4aeb0897d57a8167dc98a1a", sid_court: "child-c4", titre: "", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "", statut: "idle", active: false, debut_ms: 0, fin_ms: null, update_ms: 1796395464089, duree_s: 0, tok_in: 1176004, tok_out: 25079, tok_tot: 1201083, loops: 0, goal: null }, { sid: "child-6337e1aa6f589199582215bc", sid_court: "child-63", titre: "", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "", statut: "idle", active: false, debut_ms: 0, fin_ms: null, update_ms: 1796395328057, duree_s: 0, tok_in: 762032, tok_out: 18667, tok_tot: 780699, loops: 0, goal: null }, { sid: "child-4da3828ea4a8e1ba2259af23", sid_court: "child-4d", titre: "", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "", statut: "idle", active: false, debut_ms: 0, fin_ms: null, update_ms: 1796395231477, duree_s: 0, tok_in: 1663291, tok_out: 20698, tok_tot: 1683989, loops: 0, goal: null }, { sid: "child-fb818e9f2ca1a7596bc553e9", sid_court: "child-fb", titre: "", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "", statut: "idle", active: false, debut_ms: 0, fin_ms: null, update_ms: 1796395158058, duree_s: 0, tok_in: 632176, tok_out: 14361, tok_tot: 646537, loops: 0, goal: null }, { sid: "child-c78e7e067d61bb11e466350b", sid_court: "child-c7", titre: "", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "", statut: "idle", active: false, debut_ms: 0, fin_ms: null, update_ms: 1796394930913, duree_s: 0, tok_in: 363905, tok_out: 10304, tok_tot: 374209, loops: 0, goal: null }, { sid: "child-2e756a0571e4a45f3d0a7ace", sid_court: "child-2e", titre: "", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "", statut: "idle", active: false, debut_ms: 0, fin_ms: null, update_ms: 1796394831640, duree_s: 0, tok_in: 123029, tok_out: 5412, tok_tot: 128441, loops: 0, goal: null }, { sid: "child-3a11fde921463647f1f3f2a9", sid_court: "child-3a", titre: "", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "", statut: "idle", active: false, debut_ms: 0, fin_ms: null, update_ms: 1796394689049, duree_s: 0, tok_in: 98025, tok_out: 11185, tok_tot: 109210, loops: 0, goal: null }, { sid: "5e009f30-4dd5-b723-4dc4-315c8d33442f", sid_court: "5e009f30", titre: "", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1796389639381, fin_ms: 1796394407452, update_ms: 1796394407452, duree_s: 4768, tok_in: 654498, tok_out: 30967, tok_tot: 685465, loops: 1, goal: null }, { sid: "4d7ee321-3773-b41f-f1b6-2750c506e4d4", sid_court: "4d7ee321", titre: "Factory production skill", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1796391896891, fin_ms: 1796394372647, update_ms: 1796394372647, duree_s: 2475, tok_in: 0, tok_out: 0, tok_tot: 0, loops: 0, goal: null }, { sid: "3dff745f-e20c-a5e5-77a5-7cecba8a923c", sid_court: "3dff745f", titre: "Factory production launch", projet: "factory-board-v3", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board-v3", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1796394286057, fin_ms: 1796394347984, update_ms: 1796394347984, duree_s: 61, tok_in: 0, tok_out: 0, tok_tot: 0, loops: 1, goal: null }, { sid: "70e0d8f5-3b7e-a369-73d2-9295840df446", sid_court: "70e0d8f5", titre: "Factory-board v1 build", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1796120850459, fin_ms: 1796148916498, update_ms: 1796149267659, duree_s: 28066, tok_in: 22466279, tok_out: 123488, tok_tot: 22589767, loops: 1, goal: null }, { sid: "child-02a118cfb9397f5503d0b814", sid_court: "child-02", titre: "", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1796146905234, fin_ms: null, update_ms: 1796147644663, duree_s: 450380, tok_in: 2158061, tok_out: 19797, tok_tot: 2177858, loops: 0, goal: null }, { sid: "child-560ee919d75b06aee824fe04", sid_court: "child-56", titre: "", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1796142912031, fin_ms: null, update_ms: 1796143855519, duree_s: 454373, tok_in: 3145030, tok_out: 44553, tok_tot: 3189583, loops: 0, goal: null }, { sid: "child-b6df765b41229df5ce0b0a3e", sid_court: "child-b6", titre: "Tauri single-instance plugin", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1796141521843, fin_ms: null, update_ms: 1796142493650, duree_s: 455763, tok_in: 1145530, tok_out: 13393, tok_tot: 1158923, loops: 0, goal: null }, { sid: "child-8082661f81c8a42be9dab60a", sid_court: "child-80", titre: "api.js inTauri load bug", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1796140088328, fin_ms: null, update_ms: 1796140601077, duree_s: 457196, tok_in: 687152, tok_out: 20669, tok_tot: 707821, loops: 0, goal: null }, { sid: "child-03d4c91cbe07af80074d7a48", sid_court: "child-03", titre: "Commit detail race condition", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1796138862142, fin_ms: null, update_ms: 1796139273109, duree_s: 458423, tok_in: 946079, tok_out: 16936, tok_tot: 963015, loops: 0, goal: null }, { sid: "child-4913d0d6876fc1c2dc9d2e3b", sid_court: "child-49", titre: "factory-board selection reset", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1796135925159, fin_ms: null, update_ms: 1796137104806, duree_s: 461360, tok_in: 2208180, tok_out: 43789, tok_tot: 2251969, loops: 0, goal: null }, { sid: "child-740aa1f4ea348b57f25eda0b", sid_court: "child-74", titre: "Factory-board v1 verdict", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1796132135529, fin_ms: null, update_ms: 1796132714099, duree_s: 465149, tok_in: 1667313, tok_out: 14021, tok_tot: 1681334, loops: 0, goal: null }, { sid: "child-4bc0cdd9ba2634a78f883dee", sid_court: "child-4b", titre: "Factory-board v1 dashboard", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1796126930035, fin_ms: null, update_ms: 1796132092891, duree_s: 470355, tok_in: 9574483, tok_out: 70256, tok_tot: 9644739, loops: 0, goal: null }, { sid: "child-0f5e1fa225f0513e72f3639b", sid_court: "child-0f", titre: "Factory-board v1 dashboard", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "failed", active: false, debut_ms: 1796125865643, fin_ms: null, update_ms: 1796126699170, duree_s: 471419, tok_in: 1645837, tok_out: 23790, tok_tot: 1669627, loops: 0, goal: null }, { sid: "child-77c9ab5b82dbe28e2a26d270", sid_court: "child-77", titre: "Factory-board dashboard", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "failed", active: false, debut_ms: 1796121105105, fin_ms: null, update_ms: 1796125770135, duree_s: 476180, tok_in: 5007390, tok_out: 59711, tok_tot: 5067101, loops: 0, goal: null }, { sid: "313fefa1-8ea6-cefa-fa79-ab820e8627b5", sid_court: "313fefa1", titre: "Memory read test", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1796121325610, fin_ms: 1796121533254, update_ms: 1796121553164, duree_s: 207, tok_in: 49454, tok_out: 534, tok_tot: 49988, loops: 1, goal: null }, { sid: "f29ec659-4fc7-3811-5bf3-36e02d9c6405", sid_court: "f29ec659", titre: "", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1796120883615, fin_ms: 1796120887383, update_ms: 1796120906479, duree_s: 3, tok_in: 16314, tok_out: 100, tok_tot: 16414, loops: 1, goal: null }, { sid: "a03eb88e-320d-e88f-2123-dbaa14fc7700", sid_court: "a03eb88e", titre: "Factory-board dashboard", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1796119584332, fin_ms: 1796120524746, update_ms: 1796120733417, duree_s: 940, tok_in: 1419220, tok_out: 45999, tok_tot: 1465219, loops: 3, goal: null }, { sid: "fc22a0b2-bb9b-7db2-8af6-37c364fdc50b", sid_court: "fc22a0b2", titre: "beforeDevCommand CWD bug", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795908080367, fin_ms: 1795908829589, update_ms: 1795908829589, duree_s: 749, tok_in: 623629, tok_out: 8089, tok_tot: 631718, loops: 1, goal: null }, { sid: "952c04ae-2007-f0d4-139c-57e8cb43f1e2", sid_court: "952c04ae", titre: "Book language filter", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795887730949, fin_ms: 1795908499015, update_ms: 1795908624587, duree_s: 20768, tok_in: 1741467, tok_out: 23341, tok_tot: 1764808, loops: 1, goal: null }, { sid: "child-eb3781f01a3dd3a1ecc1ed0a", sid_court: "child-eb", titre: "beforeDevCommand path", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "", statut: "idle", active: false, debut_ms: 1795908201425, fin_ms: null, update_ms: 1795908350222, duree_s: 689083, tok_in: 297948, tok_out: 8620, tok_tot: 306568, loops: 0, goal: null }, { sid: "child-e46490b648a414a112a046de", sid_court: "child-e4", titre: "Book language filter", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "", statut: "idle", active: false, debut_ms: 1795887915539, fin_ms: null, update_ms: 1795888932805, duree_s: 709369, tok_in: 3532208, tok_out: 40191, tok_tot: 3572399, loops: 0, goal: null }, { sid: "289345f9-a9ab-9838-82c3-f54e97ff008d", sid_court: "289345f9", titre: "Search bar filter bypass", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795886141740, fin_ms: 1795887323163, update_ms: 1795887484457, duree_s: 1181, tok_in: 1452509, tok_out: 24798, tok_tot: 1477307, loops: 1, goal: null }, { sid: "child-82c228fc9a764a372e020950", sid_court: "child-82", titre: "Search without filters", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "", statut: "idle", active: false, debut_ms: 1795886431197, fin_ms: null, update_ms: 1795886743134, duree_s: 710854, tok_in: 658320, tok_out: 15655, tok_tot: 673975, loops: 0, goal: null }, { sid: "fd746f50-3323-cd98-ac78-030b17b14bbb", sid_court: "fd746f50", titre: "BookSearch installer distribution", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795872606418, fin_ms: 1795872987927, update_ms: 1795873445145, duree_s: 381, tok_in: 1933348, tok_out: 25689, tok_tot: 1959037, loops: 1, goal: null }, { sid: "3d513b8d-5460-8ad9-1eb7-5324d7d5d909", sid_court: "3d513b8d", titre: "bookSearch factory build", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795856164527, fin_ms: 1795870048781, update_ms: 1795870158682, duree_s: 13884, tok_in: 18014542, tok_out: 104865, tok_tot: 18119407, loops: 1, goal: null }, { sid: "e13d10b0-a29e-91e0-ff34-ce07c77289ae", sid_court: "e13d10b0", titre: "bookSearch scoping", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795854447166, fin_ms: 1795856067365, update_ms: 1795867601841, duree_s: 1620, tok_in: 1331944, tok_out: 26532, tok_tot: 1358476, loops: 0, goal: null }, { sid: "child-6e73fe0ad31ea6a8c344ced3", sid_court: "child-6e", titre: "bookSearch v1 build", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "", statut: "idle", active: false, debut_ms: 1795856268842, fin_ms: null, update_ms: 1795860570241, duree_s: 741016, tok_in: 14116029, tok_out: 145706, tok_tot: 14261735, loops: 0, goal: null }, { sid: "child-9d337e6954773f1231d03ef7", sid_court: "child-9d", titre: "bookSearch v1 audit", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "", statut: "idle", active: false, debut_ms: 1795859022191, fin_ms: null, update_ms: 1795860519821, duree_s: 738263, tok_in: 5430869, tok_out: 67799, tok_tot: 5498668, loops: 0, goal: null }, { sid: "5e067d9e-e2be-e062-56cb-b1e877b33e66", sid_court: "5e067d9e", titre: "013 Review UX UI", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795524581036, fin_ms: 1795536812853, update_ms: 1795536927017, duree_s: 12231, tok_in: 4471241, tok_out: 24404, tok_tot: 4495645, loops: 1, goal: null }, { sid: "child-4d3217b4a34acfba17885b6b", sid_court: "child-4d", titre: "", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795529633631, fin_ms: null, update_ms: 1795529644617, duree_s: 1067651, tok_in: 9471, tok_out: 253, tok_tot: 9724, loops: 0, goal: null }, { sid: "child-7d0bb05784f39cc516a46607", sid_court: "child-7d", titre: "013 residual scroll fix", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795527195347, fin_ms: null, update_ms: 1795529613070, duree_s: 1070089, tok_in: 922251, tok_out: 9242, tok_tot: 931493, loops: 0, goal: null }, { sid: "child-bbba897a7e1b3a84fb641db2", sid_court: "child-bb", titre: "index.css residual scroll overflow", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795526950550, fin_ms: null, update_ms: 1795527174829, duree_s: 1070334, tok_in: 395923, tok_out: 8238, tok_tot: 404161, loops: 0, goal: null }, { sid: "child-9a1fb928e03a19d335f4692d", sid_court: "child-9a", titre: "013 sticky menu review", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795526226014, fin_ms: null, update_ms: 1795526895511, duree_s: 1071059, tok_in: 1979812, tok_out: 20188, tok_tot: 2e6, loops: 0, goal: null }, { sid: "child-6fc225c9cadb4a33ee3e0631", sid_court: "child-6f", titre: "", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795526220481, fin_ms: null, update_ms: 1795526436971, duree_s: 1071064, tok_in: 369351, tok_out: 4378, tok_tot: 373729, loops: 0, goal: null }, { sid: "child-37ca7cd3b14dd0352d0bd47d", sid_court: "child-37", titre: "013 menu persistent scroll", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795526220200, fin_ms: null, update_ms: 1795526373407, duree_s: 1071065, tok_in: 132693, tok_out: 2638, tok_tot: 135331, loops: 0, goal: null }, { sid: "child-b2c874233cc3f7ef49301ef0", sid_court: "child-b2", titre: "013 sticky menu scroll", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795525797094, fin_ms: null, update_ms: 1795526179969, duree_s: 1071488, tok_in: 781797, tok_out: 17221, tok_tot: 799018, loops: 0, goal: null }, { sid: "child-848c2852cc340c9c64481c67", sid_court: "child-84", titre: "013 persistent menu spec", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795525522528, fin_ms: null, update_ms: 1795525767822, duree_s: 1071762, tok_in: 572717, tok_out: 15402, tok_tot: 588119, loops: 0, goal: null }, { sid: "336cfd19-3e5d-45b3-7d7f-bd527979afc7", sid_court: "336cfd19", titre: "Factory Desktop builder", projet: "factory-desktop", cwd: "C:\\Users\\mariu\\Documents\\Projets\\IA Factory\\factory-desktop", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795207390830, fin_ms: 1795522842869, update_ms: 1795522940847, duree_s: 315452, tok_in: 30020279, tok_out: 148485, tok_tot: 30168764, loops: 1, goal: null }, { sid: "ef1bdbed-bc62-c0ca-d9b6-83354b7c5e52", sid_court: "ef1bdbed", titre: "job 012", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795509953803, fin_ms: 1795515047017, update_ms: 1795515090177, duree_s: 5093, tok_in: 4143371, tok_out: 35731, tok_tot: 4179102, loops: 1, goal: null }, { sid: "child-e88fb4c5644de6ed7fb9fa07", sid_court: "child-e8", titre: "012 cases board fixed height", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795513232056, fin_ms: null, update_ms: 1795513358671, duree_s: 1084053, tok_in: 277310, tok_out: 3703, tok_tot: 281013, loops: 0, goal: null }, { sid: "child-4e1c4837195f42bc743d58d2", sid_court: "child-4e", titre: "012 board taille fixe", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795513231695, fin_ms: null, update_ms: 1795513326115, duree_s: 1084053, tok_in: 134316, tok_out: 3403, tok_tot: 137719, loops: 0, goal: null }, { sid: "child-f6f5d4ed62ca6e75325fd2a7", sid_court: "child-f6", titre: "012 cases board fixed size", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795513105093, fin_ms: null, update_ms: 1795513199703, duree_s: 1084180, tok_in: 223436, tok_out: 4042, tok_tot: 227478, loops: 0, goal: null }, { sid: "child-9d3517ba7545900fe40e04d1", sid_court: "child-9d", titre: "012 board rework review", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795512329695, fin_ms: null, update_ms: 1795512779915, duree_s: 1084955, tok_in: 55805, tok_out: 2238, tok_tot: 58043, loops: 0, goal: null }, { sid: "child-c6914011226b69f06e88f9cc", sid_court: "child-c6", titre: "012 board cases fixed height", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795512329939, fin_ms: null, update_ms: 1795512441214, duree_s: 1084955, tok_in: 171735, tok_out: 2414, tok_tot: 174149, loops: 0, goal: null }, { sid: "child-e912815a9bb4bfa3646994ec", sid_court: "child-e9", titre: "012 Board columns viewport height", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795512139222, fin_ms: null, update_ms: 1795512268085, duree_s: 1085146, tok_in: 223671, tok_out: 4886, tok_tot: 228557, loops: 0, goal: null }, { sid: "196acb50-0e7a-8830-1ff6-8de468539a37", sid_court: "196acb50", titre: "job 011 approval", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795509120120, fin_ms: 1795511253533, update_ms: 1795511253533, duree_s: 2133, tok_in: 2359705, tok_out: 14438, tok_tot: 2374143, loops: 1, goal: null }, { sid: "856ecc65-6414-6bc1-1cc0-5c20296da02f", sid_court: "856ecc65", titre: "job 011", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795506891225, fin_ms: 1795511245189, update_ms: 1795511245189, duree_s: 4353, tok_in: 2450007, tok_out: 21660, tok_tot: 2471667, loops: 1, goal: null }, { sid: "child-6426b94db2dad6097b7f24d3", sid_court: "child-64", titre: "012 board fixed height", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795511069172, fin_ms: null, update_ms: 1795511178180, duree_s: 1086216, tok_in: 225898, tok_out: 2621, tok_tot: 228519, loops: 0, goal: null }, { sid: "child-847e7bfcb990faacdcb90e31", sid_court: "child-84", titre: "012 board fixed height", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795511068832, fin_ms: null, update_ms: 1795511128772, duree_s: 1086216, tok_in: 51053, tok_out: 2328, tok_tot: 53381, loops: 0, goal: null }, { sid: "child-1f149861917c46b508fb3bc0", sid_court: "child-1f", titre: "012 board fixed height", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795510912263, fin_ms: null, update_ms: 1795511023464, duree_s: 1086373, tok_in: 286685, tok_out: 5394, tok_tot: 292079, loops: 0, goal: null }, { sid: "child-0794ccfa501cbf1af0c5698b", sid_court: "child-07", titre: "", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "failed", active: false, debut_ms: 1795510246651, fin_ms: null, update_ms: 1795510890032, duree_s: 1087038, tok_in: 26478, tok_out: 302, tok_tot: 26780, loops: 0, goal: null }, { sid: "child-082c5b0ab8148280ff9bf62d", sid_court: "child-08", titre: "012 board column heights", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795510066519, fin_ms: null, update_ms: 1795510206693, duree_s: 1087218, tok_in: 216203, tok_out: 6047, tok_tot: 222250, loops: 0, goal: null }, { sid: "77f26117-ffea-5218-08e2-b1ad39ed9f65", sid_court: "77f26117", titre: "M-003", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795451538081, fin_ms: 1795456157973, update_ms: 1795456677389, duree_s: 4619, tok_in: 4006953, tok_out: 23376, tok_tot: 4030329, loops: 1, goal: null }, { sid: "child-89f259ff039d8207bc4ceaea", sid_court: "child-89", titre: "", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795454156059, fin_ms: null, update_ms: 1795454395807, duree_s: 1143129, tok_in: 148355, tok_out: 1298, tok_tot: 149653, loops: 0, goal: null }, { sid: "child-6ec1e4aca89b1f0f4442e018", sid_court: "child-6e", titre: "", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795454149899, fin_ms: null, update_ms: 1795454319045, duree_s: 1143135, tok_in: 188337, tok_out: 2084, tok_tot: 190421, loops: 0, goal: null }, { sid: "child-1e2a7f512751c137d88aeaf9", sid_court: "child-1e", titre: "010-volet-backlog", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "failed", active: false, debut_ms: 1795451980155, fin_ms: null, update_ms: 1795453978115, duree_s: 1145305, tok_in: 2321204, tok_out: 19820, tok_tot: 2341024, loops: 0, goal: null }, { sid: "child-f4f37898e5e7cb5ee4a45c47", sid_court: "child-f4", titre: "", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795451718060, fin_ms: null, update_ms: 1795451868322, duree_s: 1145567, tok_in: 127230, tok_out: 3605, tok_tot: 130835, loops: 0, goal: null }, { sid: "5dd5e8bb-2eba-7531-dde6-29dbe306229f", sid_court: "5dd5e8bb", titre: "M-003 visionnaire", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795450823250, fin_ms: 1795451377572, update_ms: 1795451377572, duree_s: 554, tok_in: 285927, tok_out: 9141, tok_tot: 295068, loops: 1, goal: null }, { sid: "773828f6-84d0-d0ae-664b-ce1c0ac948b0", sid_court: "773828f6", titre: "M-002", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795383702235, fin_ms: 1795450657630, update_ms: 1795450657630, duree_s: 66955, tok_in: 28859764, tok_out: 144381, tok_tot: 29004145, loops: 5, goal: null }, { sid: "child-1bc8e31bd9fdd473e397cf6c", sid_court: "child-1b", titre: "009-menu-reglages review", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795447179259, fin_ms: null, update_ms: 1795447686293, duree_s: 1150106, tok_in: 442455, tok_out: 15788, tok_tot: 458243, loops: 0, goal: null }, { sid: "child-8b64d331b3449c86bf995c23", sid_court: "child-8b", titre: "M-002 settings menu", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795447186117, fin_ms: null, update_ms: 1795447469286, duree_s: 1150099, tok_in: 598528, tok_out: 6950, tok_tot: 605478, loops: 0, goal: null }, { sid: "child-54ca3c31874d431b0601c431", sid_court: "child-54", titre: "009 settings menu", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795445097982, fin_ms: null, update_ms: 1795446421239, duree_s: 1152187, tok_in: 1155830, tok_out: 18093, tok_tot: 1173923, loops: 0, goal: null }, { sid: "child-117635364816dbc3d09e5d37", sid_court: "child-11", titre: "", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795444404013, fin_ms: null, update_ms: 1795444851697, duree_s: 1152881, tok_in: 313562, tok_out: 8553, tok_tot: 322115, loops: 0, goal: null }, { sid: "bd4e27c8-dbcf-501e-c9b4-f24d47390c7f", sid_court: "bd4e27c8", titre: "M-002 visionnaire", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795443284892, fin_ms: 1795443932877, update_ms: 1795444229442, duree_s: 647, tok_in: 763448, tok_out: 21791, tok_tot: 785239, loops: 1, goal: null }, { sid: "child-857ac6d823d28c2e2bcd150a", sid_court: "child-85", titre: "008 board app native", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795387462906, fin_ms: null, update_ms: 1795387950177, duree_s: 1209822, tok_in: 932073, tok_out: 15358, tok_tot: 947431, loops: 0, goal: null }, { sid: "child-5222a4b1fc9d76cd990f2a14", sid_court: "child-52", titre: "008-board-app-native Tauri validation", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795387464366, fin_ms: null, update_ms: 1795387595583, duree_s: 1209820, tok_in: 302613, tok_out: 4099, tok_tot: 306712, loops: 0, goal: null }, { sid: "child-34cf670683a261a290960dbb", sid_court: "child-34", titre: "008 Tauri app shell", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795386327273, fin_ms: null, update_ms: 1795387305225, duree_s: 1210958, tok_in: 2483262, tok_out: 29661, tok_tot: 2512923, loops: 0, goal: null }, { sid: "child-ca2ebb8e43844180a23df012", sid_court: "child-ca", titre: "", projet: "factory-board", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-board", modele: "", statut: "idle", active: false, debut_ms: 1795385928224, fin_ms: null, update_ms: 1795386177930, duree_s: 1211357, tok_in: 390074, tok_out: 14584, tok_tot: 404658, loops: 0, goal: null }, { sid: "fdfac971-a646-ef9f-512e-8a9d525a2740", sid_court: "fdfac971", titre: "002 expense ledger CLI", projet: "factory-desktop", cwd: "C:\\Users\\mariu\\Documents\\Projets\\IA Factory\\factory-desktop", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795254180876, fin_ms: 1795257162232, update_ms: 1795257162232, duree_s: 2981, tok_in: 2293880, tok_out: 41488, tok_tot: 2335368, loops: 1, goal: null }, { sid: "child-7663cac5972ea98c4ec755cb", sid_court: "child-76", titre: "", projet: "factory-desktop", cwd: "C:\\Users\\mariu\\Documents\\Projets\\IA Factory\\factory-desktop", modele: "", statut: "idle", active: false, debut_ms: 1795256193442, fin_ms: null, update_ms: 1795256437955, duree_s: 1341091, tok_in: 341681, tok_out: 14435, tok_tot: 356116, loops: 0, goal: null }, { sid: "child-e5ea0ca4bac05335f4a13889", sid_court: "child-e5", titre: "", projet: "factory-desktop", cwd: "C:\\Users\\mariu\\Documents\\Projets\\IA Factory\\factory-desktop", modele: "", statut: "idle", active: false, debut_ms: 1795256193885, fin_ms: null, update_ms: 1795256311733, duree_s: 1341091, tok_in: 224505, tok_out: 6042, tok_tot: 230547, loops: 0, goal: null }, { sid: "child-886ef108afe0b45d5ceea9ba", sid_court: "child-88", titre: "002 expense ledger CLI", projet: "factory-desktop", cwd: "C:\\Users\\mariu\\Documents\\Projets\\IA Factory\\factory-desktop", modele: "", statut: "idle", active: false, debut_ms: 1795254978998, fin_ms: null, update_ms: 1795256142880, duree_s: 1342306, tok_in: 2119807, tok_out: 62671, tok_tot: 2182478, loops: 0, goal: null }, { sid: "child-77489a3bdc84a07897158e6f", sid_court: "child-77", titre: "", projet: "factory-desktop", cwd: "C:\\Users\\mariu\\Documents\\Projets\\IA Factory\\factory-desktop", modele: "", statut: "idle", active: false, debut_ms: 1795254628010, fin_ms: null, update_ms: 1795254879960, duree_s: 1342657, tok_in: 84865, tok_out: 16226, tok_tot: 101091, loops: 0, goal: null }, { sid: "child-a011178ee271bd914cd52825", sid_court: "child-a0", titre: "002 Bank CSV import", projet: "factory-desktop", cwd: "C:\\Users\\mariu\\Documents\\Projets\\IA Factory\\factory-desktop", modele: "", statut: "idle", active: false, debut_ms: 1795254296734, fin_ms: null, update_ms: 1795254527175, duree_s: 1342988, tok_in: 160709, tok_out: 20871, tok_tot: 181580, loops: 0, goal: null }, { sid: "6820b202-45aa-acca-92e2-fa458143c0f7", sid_court: "6820b202", titre: "001-pong-tkinter Pong game", projet: "factory-desktop", cwd: "C:\\Users\\mariu\\Documents\\Projets\\IA Factory\\factory-desktop", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795208378576, fin_ms: 1795210852200, update_ms: 1795210961332, duree_s: 2473, tok_in: 1381819, tok_out: 21304, tok_tot: 1403123, loops: 1, goal: null }, { sid: "child-49028b31d34689565cc34b98", sid_court: "child-49", titre: "", projet: "factory-desktop", cwd: "C:\\Users\\mariu\\Documents\\Projets\\IA Factory\\factory-desktop", modele: "", statut: "idle", active: false, debut_ms: 1795209208554, fin_ms: null, update_ms: 1795209503863, duree_s: 1388076, tok_in: 179261, tok_out: 7549, tok_tot: 186810, loops: 0, goal: null }, { sid: "child-61596a843b9733fa3b1241b1", sid_court: "child-61", titre: "", projet: "factory-desktop", cwd: "C:\\Users\\mariu\\Documents\\Projets\\IA Factory\\factory-desktop", modele: "", statut: "idle", active: false, debut_ms: 1795209208075, fin_ms: null, update_ms: 1795209275578, duree_s: 1388077, tok_in: 196165, tok_out: 4768, tok_tot: 200933, loops: 0, goal: null }, { sid: "child-c0679a97a4037f21c3ae9287", sid_court: "child-c0", titre: "001-pong-tkinter implementation", projet: "factory-desktop", cwd: "C:\\Users\\mariu\\Documents\\Projets\\IA Factory\\factory-desktop", modele: "", statut: "idle", active: false, debut_ms: 1795208693916, fin_ms: null, update_ms: 1795209144953, duree_s: 1388591, tok_in: 372469, tok_out: 29947, tok_tot: 402416, loops: 0, goal: null }, { sid: "child-d00acc85ba0623aee8a464f1", sid_court: "child-d0", titre: "", projet: "factory-desktop", cwd: "C:\\Users\\mariu\\Documents\\Projets\\IA Factory\\factory-desktop", modele: "", statut: "idle", active: false, debut_ms: 1795208513093, fin_ms: null, update_ms: 1795208594075, duree_s: 1388772, tok_in: 49539, tok_out: 4091, tok_tot: 53630, loops: 0, goal: null }] }, fd_projets: { maj_ms: 1796597285320, projets: [{ nom: "bookSearch", etat: "en cours", etat_cls: "info", progression: "F1..F20", prog_sub: "cadrage seul", repo: true, branche: "dev", dernier_commit: { hash: "1bef1e6", sujet: "amendement 1/12 : hooks + mesures-auto v4 + protocole retours de gout (construire, modif, TOMLs)", date: "2026-12-01T19:35:29+01:00" }, sessions_actives: 0, tokens_7j: 78909, livrables: 4, commits_7j: 0, branches: [{ nom: "dev", courante: true }, { nom: "feature/filtre-langue", courante: false }, { nom: "feature/fix-beforedevcommand", courante: false }, { nom: "feature/recherche-sans-filtres", courante: false }, { nom: "main", courante: false }], tags: [], commits_recents: [{ hash: "1bef1e625bf28dce421349d67db8d24a3f7f6689", court: "1bef1e6", parents: ["bba7918f14f44c3c5678ee8be0ad4ca79cd29503"], auteur: "Marius Arnaud", date: "2026-12-01T19:35:29+01:00", sujet: "amendement 1/12 : hooks + mesures-auto v4 + protocole retours de gout (construire, modif, TOMLs)", branches: ["dev"], tags: [], merge: false }, { hash: "bba7918f14f44c3c5678ee8be0ad4ca79cd29503", court: "bba7918", parents: ["638d790be05dfb358fd5e8173a995a6e446cff5d"], auteur: "Marius Arnaud", date: "2026-11-29T00:25:37+01:00", sujet: "fix(config) : beforeDevCommand en chemin relatif racine projet (node scripts/serve.mjs)", branches: ["feature/fix-beforedevcommand"], tags: [], merge: false }, { hash: "638d790be05dfb358fd5e8173a995a6e446cff5d", court: "638d790", parents: ["1e4dff1b48398f554dc751a2468cd8bc3b512e49"], auteur: "Marius Arnaud", date: "2026-11-28T19:01:20+01:00", sujet: "feat(filtre-langue) : s\xE9lecteur de langues multi-s\xE9lection sur l'accueil, appliqu\xE9 \xE0 la recherche F1 et aux reco", branches: ["feature/filtre-langue"], tags: [], merge: false }], fichiers_modifies: 8, remote: null, synchro: null, github: null, stats_fichiers: { total: 58, par_ext: { json: 11, md: 9, rs: 8, toml: 6, js: 6, mjs: 6, png: 3, lock: 2, ps1: 1, html: 1, ico: 1, css: 1, "(sans)": 1, log: 1, icns: 1 } }, livrables_detail: [{ chemin: "cadrage/cadrage.md", kind: "cadrage", taille: 2027, mtime_s: 1795856148 }, { chemin: "cadrage/accueil-clair.html", kind: "cadrage", taille: 11533, mtime_s: 1795856076 }, { chemin: "cadrage/accueil-sombre.html", kind: "cadrage", taille: 7905, mtime_s: 1795856076 }, { chemin: "cadrage/compte.html", kind: "cadrage", taille: 10916, mtime_s: 1795856076 }] }, { nom: "factory-board", etat: "v\xE9rifi\xE9 PASS", etat_cls: "ok", progression: "F1..F18", prog_sub: "cadrage seul", repo: false, branche: "", dernier_commit: null, sessions_actives: 0, tokens_7j: 52566956, livrables: 3, commits_7j: 0, livrables_detail: [{ chemin: "cadrage/onglet-git.html", kind: "cadrage", taille: 22436, mtime_s: 1796147197 }, { chemin: "cadrage/cadrage.md", kind: "cadrage", taille: 2638, mtime_s: 1796121733 }, { chemin: "cadrage/onglet-factory.html", kind: "cadrage", taille: 22504, mtime_s: 1796120304 }] }, { nom: "factory-board-v2", etat: "cadr\xE9", etat_cls: "info", progression: "F1..F21", prog_sub: "plan v1", repo: false, branche: "", dernier_commit: null, sessions_actives: 0, tokens_7j: 0, livrables: 2, commits_7j: 0, livrables_detail: [{ chemin: "cadrage/v1.md", kind: "cadrage", taille: 8841, mtime_s: 1796375550 }, { chemin: "cadrage/maquette.html", kind: "cadrage", taille: 32039, mtime_s: 1796375508 }] }, { nom: "factory-board-v3", etat: "en cours", etat_cls: "info", progression: "F1..F11", prog_sub: "cadrage seul", repo: false, branche: "", dernier_commit: null, sessions_actives: 1, tokens_7j: 25650954, livrables: 104, commits_7j: 0, livrables_detail: [{ chemin: "preuves/log_v2git.txt", kind: "preuve", taille: 1526, mtime_s: 1796401173 }, { chemin: "preuves/v2git.png", kind: "preuve", taille: 70822, mtime_s: 1796401173 }, { chemin: "preuves/snap_v2git.json", kind: "preuve", taille: 5906, mtime_s: 1796401172 }, { chemin: "preuves/cycle2.sh", kind: "preuve", taille: 1143, mtime_s: 1796401151 }, { chemin: "preuves/gitgraph2.png", kind: "preuve", taille: 71542, mtime_s: 1796400834 }, { chemin: "preuves/log_gg2.txt", kind: "preuve", taille: 1526, mtime_s: 1796400831 }, { chemin: "preuves/snap_gg2.json", kind: "preuve", taille: 5906, mtime_s: 1796400831 }, { chemin: "preuves/gitgraph.png", kind: "preuve", taille: 71542, mtime_s: 1796400590 }, { chemin: "preuves/log_gitgraph.txt", kind: "preuve", taille: 1513, mtime_s: 1796400589 }, { chemin: "preuves/snap_gitgraph.json", kind: "preuve", taille: 5893, mtime_s: 1796400589 }, { chemin: "preuves/cycle.sh", kind: "preuve", taille: 1265, mtime_s: 1796400567 }, { chemin: "preuves/t_met.png", kind: "preuve", taille: 87871, mtime_s: 1796400464 }, { chemin: "preuves/t_hist.png", kind: "preuve", taille: 87958, mtime_s: 1796400461 }, { chemin: "preuves/hov0.png", kind: "preuve", taille: 87955, mtime_s: 1796400419 }, { chemin: "preuves/hov.png", kind: "preuve", taille: 87907, mtime_s: 1796400404 }, { chemin: "preuves/logJ.txt", kind: "preuve", taille: 1704, mtime_s: 1796400361 }, { chemin: "preuves/snapJ.json", kind: "preuve", taille: 6422, mtime_s: 1796400361 }, { chemin: "preuves/git2.png", kind: "preuve", taille: 87907, mtime_s: 1796400359 }, { chemin: "preuves/git1.png", kind: "preuve", taille: 87907, mtime_s: 1796400302 }, { chemin: "preuves/logI.txt", kind: "preuve", taille: 1718, mtime_s: 1796400300 }, { chemin: "preuves/snapI.json", kind: "preuve", taille: 6436, mtime_s: 1796400300 }, { chemin: "preuves/logH2.txt", kind: "preuve", taille: 1718, mtime_s: 1796400250 }, { chemin: "preuves/snapH2.json", kind: "preuve", taille: 6436, mtime_s: 1796400250 }, { chemin: "preuves/files2.png", kind: "preuve", taille: 87149, mtime_s: 1796400227 }, { chemin: "preuves/logg.txt", kind: "preuve", taille: 1711, mtime_s: 1796400218 }, { chemin: "preuves/snapg.json", kind: "preuve", taille: 6429, mtime_s: 1796400218 }, { chemin: "preuves/logF.txt", kind: "preuve", taille: 1697, mtime_s: 1796400208 }, { chemin: "preuves/snapF.json", kind: "preuve", taille: 6415, mtime_s: 1796400207 }, { chemin: "preuves/files1.png", kind: "preuve", taille: 87149, mtime_s: 1796400176 }, { chemin: "preuves/logE.txt", kind: "preuve", taille: 1711, mtime_s: 1796400175 }, { chemin: "preuves/snapE.json", kind: "preuve", taille: 6429, mtime_s: 1796400174 }, { chemin: "preuves/logD.txt", kind: "preuve", taille: 1633, mtime_s: 1796400132 }, { chemin: "preuves/snapD.json", kind: "preuve", taille: 5901, mtime_s: 1796400131 }, { chemin: "preuves/detail1.png", kind: "preuve", taille: 78924, mtime_s: 1796400130 }, { chemin: "preuves/fresh.png", kind: "preuve", taille: 66697, mtime_s: 1796400002 }, { chemin: "preuves/logC.txt", kind: "preuve", taille: 3876, mtime_s: 17964e5 }, { chemin: "preuves/snapC.json", kind: "preuve", taille: 17939, mtime_s: 17964e5 }, { chemin: "preuves/stateB.png", kind: "preuve", taille: 79982, mtime_s: 1796399493 }, { chemin: "preuves/logB.txt", kind: "preuve", taille: 3858, mtime_s: 1796399490 }, { chemin: "preuves/snapB.json", kind: "preuve", taille: 17895, mtime_s: 1796399490 }, { chemin: "preuves/logA.txt", kind: "preuve", taille: 3858, mtime_s: 1796399460 }, { chemin: "preuves/snapA.json", kind: "preuve", taille: 17871, mtime_s: 1796399460 }, { chemin: "preuves/log21.txt", kind: "preuve", taille: 2199, mtime_s: 1796399354 }, { chemin: "preuves/snap21.json", kind: "preuve", taille: 10660, mtime_s: 1796399354 }, { chemin: "preuves/log20.txt", kind: "preuve", taille: 2199, mtime_s: 1796399282 }, { chemin: "preuves/snap20.json", kind: "preuve", taille: 10660, mtime_s: 1796399281 }, { chemin: "preuves/state.png", kind: "preuve", taille: 85133, mtime_s: 1796399280 }, { chemin: "preuves/aftercard.png", kind: "preuve", taille: 85133, mtime_s: 1796399223 }, { chemin: "preuves/log19.txt", kind: "preuve", taille: 2199, mtime_s: 1796399221 }, { chemin: "preuves/snap19.json", kind: "preuve", taille: 10660, mtime_s: 1796399221 }, { chemin: "preuves/log18.txt", kind: "preuve", taille: 2199, mtime_s: 1796399183 }, { chemin: "preuves/snap18.json", kind: "preuve", taille: 10660, mtime_s: 1796399183 }, { chemin: "preuves/afterclick.png", kind: "preuve", taille: 80156, mtime_s: 1796399182 }, { chemin: "preuves/h2.png", kind: "preuve", taille: 79849, mtime_s: 1796399154 }, { chemin: "preuves/h1.png", kind: "preuve", taille: 80156, mtime_s: 1796399152 }, { chemin: "preuves/log17.txt", kind: "preuve", taille: 2191, mtime_s: 1796399137 }, { chemin: "preuves/snap17.json", kind: "preuve", taille: 10652, mtime_s: 1796399137 }, { chemin: "preuves/hoverclose.png", kind: "preuve", taille: 80367, mtime_s: 1796399039 }, { chemin: "preuves/logH.txt", kind: "preuve", taille: 2198, mtime_s: 1796399017 }, { chemin: "preuves/snapH.json", kind: "preuve", taille: 10665, mtime_s: 1796399017 }, { chemin: "preuves/cursor3.png", kind: "preuve", taille: 80582, mtime_s: 1796398973 }, { chemin: "preuves/cursor2.png", kind: "preuve", taille: 80507, mtime_s: 1796398972 }, { chemin: "preuves/cursor.png", kind: "preuve", taille: 80223, mtime_s: 1796398956 }, { chemin: "preuves/logf3.txt", kind: "preuve", taille: 2198, mtime_s: 1796398881 }, { chemin: "preuves/snapf3.json", kind: "preuve", taille: 10665, mtime_s: 1796398881 }, { chemin: "preuves/logf2.txt", kind: "preuve", taille: 2190, mtime_s: 1796398879 }, { chemin: "preuves/snapf2.json", kind: "preuve", taille: 10657, mtime_s: 1796398879 }, { chemin: "preuves/logf1.txt", kind: "preuve", taille: 2198, mtime_s: 1796398877 }, { chemin: "preuves/snapf1.json", kind: "preuve", taille: 10665, mtime_s: 1796398877 }, { chemin: "preuves/log16.txt", kind: "preuve", taille: 2190, mtime_s: 1796398863 }, { chemin: "preuves/snap16.json", kind: "preuve", taille: 10657, mtime_s: 1796398863 }, { chemin: "preuves/log15.txt", kind: "preuve", taille: 2191, mtime_s: 1796398852 }, { chemin: "preuves/snap15.json", kind: "preuve", taille: 10646, mtime_s: 1796398852 }, { chemin: "preuves/log14.txt", kind: "preuve", taille: 2199, mtime_s: 1796398811 }, { chemin: "preuves/snap14.json", kind: "preuve", taille: 10660, mtime_s: 1796398811 }, { chemin: "preuves/log13.txt", kind: "preuve", taille: 2191, mtime_s: 1796398796 }, { chemin: "preuves/snap13.json", kind: "preuve", taille: 10652, mtime_s: 1796398796 }, { chemin: "preuves/log12.txt", kind: "preuve", taille: 2199, mtime_s: 1796398775 }, { chemin: "preuves/snap12.json", kind: "preuve", taille: 10660, mtime_s: 1796398775 }, { chemin: "preuves/log11.txt", kind: "preuve", taille: 3858, mtime_s: 1796398697 }, { chemin: "preuves/snap11.json", kind: "preuve", taille: 17895, mtime_s: 1796398697 }, { chemin: "preuves/log10.txt", kind: "preuve", taille: 3858, mtime_s: 1796398664 }, { chemin: "preuves/snap10.json", kind: "preuve", taille: 17895, mtime_s: 1796398664 }, { chemin: "preuves/calib4.png", kind: "preuve", taille: 79142, mtime_s: 1796398632 }, { chemin: "preuves/calib3.png", kind: "preuve", taille: 79142, mtime_s: 1796398631 }, { chemin: "preuves/log9.txt", kind: "preuve", taille: 3858, mtime_s: 1796398621 }, { chemin: "preuves/snap9.json", kind: "preuve", taille: 17895, mtime_s: 1796398621 }, { chemin: "preuves/log8.txt", kind: "preuve", taille: 3848, mtime_s: 1796398610 }, { chemin: "preuves/snap8.json", kind: "preuve", taille: 17885, mtime_s: 1796398610 }, { chemin: "preuves/calib2.png", kind: "preuve", taille: 79142, mtime_s: 1796398580 }, { chemin: "preuves/log7.txt", kind: "preuve", taille: 3848, mtime_s: 1796398562 }, { chemin: "preuves/snap7.json", kind: "preuve", taille: 17885, mtime_s: 1796398562 }, { chemin: "preuves/calib.png", kind: "preuve", taille: 79142, mtime_s: 1796398520 }, { chemin: "preuves/snap6.json", kind: "preuve", taille: 16285, mtime_s: 1796398445 }, { chemin: "preuves/snap5.json", kind: "preuve", taille: 17938, mtime_s: 1796398402 }, { chemin: "preuves/snap4.json", kind: "preuve", taille: 17777, mtime_s: 1796398389 }, { chemin: "preuves/02-overview-cards.png", kind: "preuve", taille: 75328, mtime_s: 1796398379 }, { chemin: "preuves/snap3.json", kind: "preuve", taille: 17938, mtime_s: 1796398347 }, { chemin: "preuves/dump.sh", kind: "preuve", taille: 1558, mtime_s: 1796398345 }, { chemin: "preuves/snap2.json", kind: "preuve", taille: 2989, mtime_s: 1796398316 }, { chemin: "preuves/01-overview.png", kind: "preuve", taille: 66219, mtime_s: 1796398288 }, { chemin: "cadrage/v2.md", kind: "cadrage", taille: 4174, mtime_s: 1796392168 }, { chemin: "cadrage/v3.md", kind: "cadrage", taille: 3579, mtime_s: 1796392147 }, { chemin: "cadrage/v1.md", kind: "cadrage", taille: 3148, mtime_s: 1796391197 }] }, { nom: "factory-dashboard", etat: "en cours", etat_cls: "info", progression: "F1..F20", prog_sub: "plan v1", repo: true, branche: "001-v1-dashboard-complet", dernier_commit: { hash: "d3440c5", sujet: "usine: layout .vibe (skills, agents, hooks) + usine/factory.ps1 + AGENTS.md", date: "2026-12-06T23:01:25+01:00" }, sessions_actives: 2, tokens_7j: 18633186, livrables: 3, commits_7j: 0, branches: [{ nom: "001-v1-dashboard-complet", courante: true }, { nom: "dev", courante: false }, { nom: "main", courante: false }], tags: [], commits_recents: [{ hash: "d3440c5844f2a53fa61f435cd131b34ef2767349", court: "d3440c5", parents: ["ba92490ecb0821aed5a7ba2376bf7aee841cb7be"], auteur: "Marius Arnaud", date: "2026-12-06T23:01:25+01:00", sujet: "usine: layout .vibe (skills, agents, hooks) + usine/factory.ps1 + AGENTS.md", branches: ["001-v1-dashboard-complet", "dev"], tags: [], merge: false }, { hash: "ba92490ecb0821aed5a7ba2376bf7aee841cb7be", court: "ba92490", parents: [], auteur: "Marius Arnaud", date: "2026-12-06T21:36:25+01:00", sujet: "init factory-dashboard", branches: ["main"], tags: [], merge: false }], fichiers_modifies: 7, remote: null, synchro: null, github: null, stats_fichiers: { total: 32, par_ext: { md: 8, rs: 7, toml: 6, json: 5, ps1: 2, log: 1, "(sans)": 1, ts: 1, lock: 1 } }, livrables_detail: [{ chemin: "cadrage/2026-12-06-cadrage-v1.md", kind: "cadrage", taille: 13509, mtime_s: 1796593565 }, { chemin: "cadrage/maquette-v1.html", kind: "cadrage", taille: 43066, mtime_s: 1796593565 }, { chemin: "cadrage/maquette-v2.html", kind: "cadrage", taille: 44369, mtime_s: 1796593565 }] }] }, fd_couts: { maj_ms: 1796597285320, total_7j: 97254299, bars: [{ label: "30/11", tokens: 0, ms: 17959968e5 }, { label: "01/12", tokens: 52633358, ms: 17960832e5 }, { label: "02/12", tokens: 0, ms: 17961696e5 }, { label: "03/12", tokens: 0, ms: 1796256e6 }, { label: "04/12", tokens: 25650954, ms: 17963424e5 }, { label: "05/12", tokens: 0, ms: 17964288e5 }, { label: "06/12", tokens: 18969987, ms: 17965152e5 }], table: [{ projet: "factory-board", tokens_7j: 52566956, tokens_total: 116917253, sessions_7j: 12, part: "54.1 %" }, { projet: "factory-board-v3", tokens_7j: 25650954, tokens_total: 25650954, sessions_7j: 15, part: "26.4 %" }, { projet: "factory-dashboard", tokens_7j: 18633186, tokens_total: 18633186, sessions_7j: 6, part: "19.2 %" }, { projet: "v3", tokens_7j: 324294, tokens_total: 324294, sessions_7j: 1, part: "0.3 %" }, { projet: "bookSearch", tokens_7j: 78909, tokens_total: 49703007, sessions_7j: 3, part: "0.1 %" }, { projet: "factory-desktop", tokens_7j: 0, tokens_total: 37802856, sessions_7j: 0, part: "0.0 %" }], regle: "MAX des compteurs cumulatifs, jamais la somme, action_result exclu \u2014 pas d'\u20AC" }, fd_fichiers: { bookSearch: { projet: "bookSearch", repo: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", arbo: [{ path: ".gitignore", taille: 144 }, { path: ".vibe/agents/batisseur.toml", taille: 4382 }, { path: ".vibe/agents/examinateur.toml", taille: 1961 }, { path: ".vibe/agents/retoucheur.toml", taille: 3235 }, { path: ".vibe/hooks.toml", taille: 1445 }, { path: ".vibe/mesures-auto.log", taille: 2522 }, { path: ".vibe/mesures-auto.ps1", taille: 11500 }, { path: ".vibe/skills/audit/SKILL.md", taille: 2286 }, { path: ".vibe/skills/cadrage/SKILL.md", taille: 4337 }, { path: ".vibe/skills/construire/SKILL.md", taille: 5271 }, { path: ".vibe/skills/ecrire-memoire/SKILL.md", taille: 7241 }, { path: ".vibe/skills/lire-memoire/SKILL.md", taille: 2512 }, { path: ".vibe/skills/merge/SKILL.md", taille: 1707 }, { path: ".vibe/skills/modif/SKILL.md", taille: 2717 }, { path: "AGENTS.md", taille: 2071 }, { path: "README.md", taille: 4639 }, { path: "app/css/styles.css", taille: 11487 }, { path: "app/index.html", taille: 5293 }, { path: "app/js/api.js", taille: 5272 }, { path: "app/js/app.js", taille: 23011 }, { path: "app/js/model.js", taille: 7427 }, { path: "app/js/scoring.js", taille: 4964 }, { path: "app/js/store.js", taille: 4093 }, { path: "app/js/ui.js", taille: 4385 }, { path: "core/Cargo.lock", taille: 166 }, { path: "core/Cargo.toml", taille: 284 }, { path: "core/src/json.rs", taille: 11494 }, { path: "core/src/lib.rs", taille: 2343 }, { path: "core/src/model.rs", taille: 14569 }, { path: "core/src/poids.rs", taille: 2316 }, { path: "core/src/scoring.rs", taille: 12997 }, { path: "core/src/storage.rs", taille: 9438 }, { path: "package-lock.json", taille: 26583 }, { path: "package.json", taille: 709 }, { path: "scripts/build.mjs", taille: 4326 }, { path: "scripts/ci.mjs", taille: 3676 }, { path: "scripts/gen-icons.mjs", taille: 3566 }, { path: "scripts/serve.mjs", taille: 1568 }, { path: "scripts/sign.mjs", taille: 5767 }, { path: "src-tauri/Cargo.lock", taille: 115713 }, { path: "src-tauri/Cargo.toml", taille: 438 }, { path: "src-tauri/build.rs", taille: 42 }, { path: "src-tauri/capabilities/default.json", taille: 254 }, { path: "src-tauri/gen/schemas/acl-manifests.json", taille: 66720 }, { path: "src-tauri/gen/schemas/capabilities.json", taille: 203 }, { path: "src-tauri/gen/schemas/desktop-schema.json", taille: 117263 }, { path: "src-tauri/gen/schemas/windows-schema.json", taille: 117263 }, { path: "src-tauri/icons/128x128.png", taille: 542 }, { path: "src-tauri/icons/128x128@2x.png", taille: 1263 }, { path: "src-tauri/icons/32x32.png", taille: 109 }, { path: "src-tauri/icons/icon.icns", taille: 1829 }, { path: "src-tauri/icons/icon.ico", taille: 1285 }, { path: "src-tauri/src/main.rs", taille: 4362 }, { path: "src-tauri/tauri.conf.json", taille: 1010 }, { path: "tests/fixtures/google-books.json", taille: 832 }, { path: "tests/fixtures/open-library-authors.json", taille: 157 }, { path: "tests/fixtures/open-library.json", taille: 596 }, { path: "tests/run-tests.mjs", taille: 52542 }], livrables: [{ chemin: "cadrage/cadrage.md", kind: "cadrage", taille: 2027, mtime_s: 1795856148 }, { chemin: "cadrage/accueil-clair.html", kind: "cadrage", taille: 11533, mtime_s: 1795856076 }, { chemin: "cadrage/accueil-sombre.html", kind: "cadrage", taille: 7905, mtime_s: 1795856076 }, { chemin: "cadrage/compte.html", kind: "cadrage", taille: 10916, mtime_s: 1795856076 }] }, "factory-dashboard": { projet: "factory-dashboard", repo: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", arbo: [{ path: ".gitignore", taille: 121 }, { path: ".vibe/agents/batisseur.toml", taille: 7056 }, { path: ".vibe/agents/eclaireur.toml", taille: 4028 }, { path: ".vibe/agents/examinateur.toml", taille: 4079 }, { path: ".vibe/agents/retoucheur.toml", taille: 4917 }, { path: ".vibe/hooks.toml", taille: 1445 }, { path: ".vibe/mesures-auto.log", taille: 2006 }, { path: ".vibe/mesures-auto.ps1", taille: 11500 }, { path: ".vibe/skills/audit/SKILL.md", taille: 3255 }, { path: ".vibe/skills/cadrage/SKILL.md", taille: 5009 }, { path: ".vibe/skills/construire/SKILL.md", taille: 8284 }, { path: ".vibe/skills/ecrire-memoire/SKILL.md", taille: 11475 }, { path: ".vibe/skills/lire-memoire/SKILL.md", taille: 4692 }, { path: ".vibe/skills/merge/SKILL.md", taille: 1768 }, { path: ".vibe/skills/modif/SKILL.md", taille: 2910 }, { path: "AGENTS.md", taille: 2770 }, { path: "core/Cargo.lock", taille: 150 }, { path: "core/Cargo.toml", taille: 501 }, { path: "core/src/api.rs", taille: 30040 }, { path: "core/src/bin/dump.rs", taille: 4255 }, { path: "core/src/git.rs", taille: 15151 }, { path: "core/src/github.rs", taille: 10758 }, { path: "core/src/lib.rs", taille: 555 }, { path: "core/src/mini_json.rs", taille: 23614 }, { path: "core/src/scan.rs", taille: 41244 }, { path: "package-lock.json", taille: 57806 }, { path: "package.json", taille: 709 }, { path: "tests/snapshot-real.json", taille: 0 }, { path: "tsconfig.json", taille: 326 }, { path: "usine/.factory/active.json", taille: 141 }, { path: "usine/factory.ps1", taille: 8952 }, { path: "vite.config.ts", taille: 282 }], livrables: [{ chemin: "cadrage/2026-12-06-cadrage-v1.md", kind: "cadrage", taille: 13509, mtime_s: 1796593565 }, { chemin: "cadrage/maquette-v1.html", kind: "cadrage", taille: 43066, mtime_s: 1796593565 }, { chemin: "cadrage/maquette-v2.html", kind: "cadrage", taille: 44369, mtime_s: 1796593565 }] } }, fd_git: { bookSearch: { projet: "bookSearch", repo: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", branche_courante: "dev", branches: [{ nom: "dev", courante: true }, { nom: "feature/filtre-langue", courante: false }, { nom: "feature/fix-beforedevcommand", courante: false }, { nom: "feature/recherche-sans-filtres", courante: false }, { nom: "main", courante: false }], commits: [{ hash: "1bef1e625bf28dce421349d67db8d24a3f7f6689", court: "1bef1e6", parents: ["bba7918f14f44c3c5678ee8be0ad4ca79cd29503"], auteur: "Marius Arnaud", date: "2026-12-01T19:35:29+01:00", sujet: "amendement 1/12 : hooks + mesures-auto v4 + protocole retours de gout (construire, modif, TOMLs)", branches: ["dev"], tags: [], merge: false }, { hash: "bba7918f14f44c3c5678ee8be0ad4ca79cd29503", court: "bba7918", parents: ["638d790be05dfb358fd5e8173a995a6e446cff5d"], auteur: "Marius Arnaud", date: "2026-11-29T00:25:37+01:00", sujet: "fix(config) : beforeDevCommand en chemin relatif racine projet (node scripts/serve.mjs)", branches: ["feature/fix-beforedevcommand"], tags: [], merge: false }, { hash: "638d790be05dfb358fd5e8173a995a6e446cff5d", court: "638d790", parents: ["1e4dff1b48398f554dc751a2468cd8bc3b512e49"], auteur: "Marius Arnaud", date: "2026-11-28T19:01:20+01:00", sujet: "feat(filtre-langue) : s\xE9lecteur de langues multi-s\xE9lection sur l'accueil, appliqu\xE9 \xE0 la recherche F1 et aux reco", branches: ["feature/filtre-langue"], tags: [], merge: false }, { hash: "1e4dff1b48398f554dc751a2468cd8bc3b512e49", court: "1e4dff1", parents: ["3970518573f8870741ee01c1abb0febd6d0d801f"], auteur: "Marius Arnaud", date: "2026-11-28T18:24:37+01:00", sujet: "Modif F1/F2 : recherche sans filtres + bouton \xAB Du m\xEAme style \xBB", branches: ["feature/recherche-sans-filtres"], tags: [], merge: false }, { hash: "3970518573f8870741ee01c1abb0febd6d0d801f", court: "3970518", parents: ["a5fe1189b6bd69762bde0ffb30e62ffc78237e23", "cdd2ac7e6fd214fbac3957fcce070a5a12e659ef"], auteur: "Marius Arnaud", date: "2026-11-28T13:48:07+01:00", sujet: "Merge dev \u2192 main : BookSearch v1 compl\xE8te", branches: ["main"], tags: [], merge: true }, { hash: "cdd2ac7e6fd214fbac3957fcce070a5a12e659ef", court: "cdd2ac7", parents: ["87a061d48ab105f74dbf508b39440d76d1b1bbfc"], auteur: "Marius Arnaud", date: "2026-11-28T13:48:06+01:00", sujet: "Modifs .vibe (skills factory) \u2014 travail non commit\xE9 de Marius, pr\xE9serv\xE9 avant merge main", branches: [], tags: [], merge: false }, { hash: "87a061d48ab105f74dbf508b39440d76d1b1bbfc", court: "87a061d", parents: ["409ef0d4bcde0231fba137baca25035c33db2f62"], auteur: "Marius Arnaud", date: "2026-11-28T13:42:06+01:00", sujet: "Fix: pas de fen\xEAtre console en release (windows_subsystem=windows en cfg_attr not(debug_assertions)); debug garde la console pour les logs", branches: [], tags: [], merge: false }, { hash: "409ef0d4bcde0231fba137baca25035c33db2f62", court: "409ef0d", parents: ["a5fe1189b6bd69762bde0ffb30e62ffc78237e23"], auteur: "Marius Arnaud", date: "2026-11-28T09:57:26+01:00", sujet: "Ajoute la configuration factory v2 (.vibe : profils agents + skills)", branches: [], tags: [], merge: false }, { hash: "a5fe1189b6bd69762bde0ffb30e62ffc78237e23", court: "a5fe118", parents: [], auteur: "Marius Arnaud", date: "2026-11-28T09:26:10+01:00", sujet: "init bookSearch", branches: [], tags: [], merge: false }], tags: [], fichiers_modifies: 8, remote: null, synchro: null, dernier_commit: { hash: "1bef1e6", sujet: "amendement 1/12 : hooks + mesures-auto v4 + protocole retours de gout (construire, modif, TOMLs)", date: "2026-12-01T19:35:29+01:00" } }, "factory-dashboard": { projet: "factory-dashboard", repo: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", branche_courante: "001-v1-dashboard-complet", branches: [{ nom: "001-v1-dashboard-complet", courante: true }, { nom: "dev", courante: false }, { nom: "main", courante: false }], commits: [{ hash: "d3440c5844f2a53fa61f435cd131b34ef2767349", court: "d3440c5", parents: ["ba92490ecb0821aed5a7ba2376bf7aee841cb7be"], auteur: "Marius Arnaud", date: "2026-12-06T23:01:25+01:00", sujet: "usine: layout .vibe (skills, agents, hooks) + usine/factory.ps1 + AGENTS.md", branches: ["001-v1-dashboard-complet", "dev"], tags: [], merge: false }, { hash: "ba92490ecb0821aed5a7ba2376bf7aee841cb7be", court: "ba92490", parents: [], auteur: "Marius Arnaud", date: "2026-12-06T21:36:25+01:00", sujet: "init factory-dashboard", branches: ["main"], tags: [], merge: false }], tags: [], fichiers_modifies: 7, remote: null, synchro: null, dernier_commit: { hash: "d3440c5", sujet: "usine: layout .vibe (skills, agents, hooks) + usine/factory.ps1 + AGENTS.md", date: "2026-12-06T23:01:25+01:00" } } }, fd_detail: { bookSearch: { projet: "bookSearch", etat: "en cours", etat_cls: "info", progression: "F1..F20", prog_sub: "cadrage seul", repo: true, etat_md: "# bookSearch \u2014 \xE9tat r\xE9el\nProvenance : B\xE2tisseur, 2026-11-28, session /construire sur factory/bookSearch-v1 (livraison v1).\n\n**V\xC9RIFI\xC9 le 2026-11-28 par l'Examinateur (tour 2, PASS)** sur le commit `ae84205` : F1...F20 tous v\xE9rifi\xE9s, 9 sc\xE9narios du cadrage rejou\xE9s, harness ind\xE9pendant 26/26. \u2014 **\xC9tat au HEAD `24d3fbf`** : CI **38 tests cargo + 22 tests frontend, 0 \xE9chec** ; 5 correctifs apr\xE8s le PASS : `0ee81a7` (config Tauri), `9cba126` (build r\xE9silient), `5e89c1f` (fix compile), `010f5e1` (fix reco OL), `24d3fbf` (serve.mjs). \u2014 **Modif merg\xE9e dans `dev` (2026-11-28, fast-forward vers le commit `1e4dff1` sur la branche `feature/recherche-sans-filtres`)** : F1 recherche sans filtres F2 (`currentList()` renvoie `state.searchResults` tel quel en mode 'search'), bouton F2 renomm\xE9 \xAB Du m\xEAme style \xBB ; CI **38 cargo + 23 front, 0 \xE9chec** (rejou\xE9e sur dev apr\xE8s merge). \u2014 **Modif merg\xE9e dans `dev` (2026-11-28, d\xE9cision Marius \xAB parfait merge \xBB, fast-forward vers le commit `638d790` sur `feature/filtre-langue`)** : s\xE9lecteur de langues multi-s\xE9lection sur l'accueil (\xE0 c\xF4t\xE9 de la barre de recherche, hors dropdown F2), persist\xE9 par compte (`langues`), appliqu\xE9 \xE0 la recherche F1 ET aux reco ; d\xE9faut = aucune restriction. CI **40 cargo + 28 front, 0 \xE9chec** (rejou\xE9e sur dev apr\xE8s merge). \u2014 **Modif merg\xE9e dans `dev` (2026-11-29, d\xE9cision Marius \xAB ok mege tout \xBB, fast-forward vers le commit `bba7918` sur `feature/fix-beforedevcommand`)** : fix `beforeDevCommand` Tauri v2 (`node scripts/serve.mjs`, chemin relatif racine projet) ; CI **40 cargo + 28 front, 0 \xE9chec** rejou\xE9e sur la branche avant merge. \u2014 **HEAD `dev` = `bba7918`**.\n\n## Structure (dossiers, modules, o\xF9 vit quoi)\n- `app/` \u2014 frontend servi par Tauri : `index.html` (shell unique Accueil/Compte/connexion, fid\xE8le aux maquettes cadrage/ ; s\xE9lecteur de langues `\u{1F310}` dans la barre de recherche de l'accueil), `css/styles.css` (th\xE8mes `theme-clair`/`theme-sombre` des maquettes + compte + login + `.lang-wrap`), `js/` en scripts classiques : `model.js` (poids F16, genres FR, **langues propos\xE9es `LANGUES` + ISO 639-2\u2192639-1 `iso2to1`**, slug, cover SVG de secours), `api.js` (Google Books + Open Library secours, fetch injectable, **`language` lu sur chaque livre** : Google `volumeInfo.language` 639-1, OL `language[0]` 639-2 normalis\xE9), `scoring.js` (reco F2/F3/F19/F20 + **`passeLangues`**, miroir JS test\xE9 de `core/src/scoring.rs`), `store.js` (commandes Tauri `store_*` ou localStorage), `ui.js` (cartes/tooltip F5, badge F6, tags, \xE9toiles F15, badge poids F16), `app.js` (c\xE2blage F1..F20 + sc\xE9narios + s\xE9lecteur de langues `renderLangues`).\n- `core/` \u2014 crate Rust **100% std** (mini-JSON maison `json.rs`, z\xE9ro d\xE9pendance) : `model.rs` (**`Book.language` + `Account.langues`** pr\xE9serv\xE9s en JSON, d\xE9faut vide), `poids.rs` (F16), `scoring.rs` (F2/F19/F20 + **`passe_langue`**), `storage.rs` (F18 : `<dir>/comptes/<id>.json` + `registry.json`, sanitize id anti path-traversal ; `langues` sauv\xE9/relu via `Account::to_json_string`/`from_json_str` c\xF4t\xE9 `store_save`/`store_load`). Test\xE9 par `cargo test --lib` : **40 tests OK**.\n- `src-tauri/` \u2014 app Tauri v2 : `main.rs` (commandes `store_list/load/create/save/delete`, `session_*`, `config_get_api_key`), `tauri.conf.json` (frontendDist `../app`, devUrl 1420, withGlobalTauri, CSP connect-src googleapis/openlibrary/covers), `capabilities/default.json`, ic\xF4nes g\xE9n\xE9r\xE9es (`scripts/gen-icons.mjs`).\n- `tests/` \u2014 `fixtures/` (r\xE9ponses API r\xE9elles en shape, avec `language`) + `run-tests.mjs` : **28 tests jsdom sur le vrai DOM** (index.html + vrais scripts, fetch mock\xE9) dont les **9 sc\xE9narios du cadrage rejou\xE9s** + sc\xE9nario 6b (F1-sans-filtres) + **4 sc\xE9narios langue L1..L4 + 1 test unitaire parsing/passeLangues** \u2192 28/28 OK.\n- `scripts/` \u2014 `serve.mjs` (dev 1420, EADDRINUSE g\xE9r\xE9 proprement), `ci.mjs` (CI), `build.mjs` (build r\xE9silient AppLocker), `gen-icons.mjs`.\n\n## Commandes\n- `npm install` ; `npm run ci` (= `npm test`) \u2192 **CI OK : 40 tests cargo + 28 tests frontend, 0 \xE9chec** sur `dev` HEAD `638d790` (exige >0 test ex\xE9cut\xE9, jamais \xAB Ran 0 tests \xBB). Avant la modif filtre-langue : 38 + 23.\n- `npm run test:rust` = `cargo test --manifest-path core/Cargo.toml --lib` ; `npm run test:front` = `node tests/run-tests.mjs`.\n- `npx tauri dev` \u2014 `beforeDevCommand` = `node scripts/serve.mjs` (**corrig\xE9 le 2026-11-29, branche `feature/fix-beforedevcommand`**) : en Tauri v2 le hook s'ex\xE9cute depuis la **racine du projet** (app dir), pas depuis `src-tauri` \u2192 l'ancien `node ../scripts/serve.mjs` donnait `Cannot find module '...\\Projets\\scripts\\serve.mjs'` (vu le 2026-11-28, fiche [[tauri-v2-beforedevcommand-cwd]]) ; chemin d\xE9sormais relatif \xE0 la racine, prouv\xE9 le 2026-11-29 : `node scripts/serve.mjs` lanc\xE9 depuis la racine d\xE9marre et sert HTTP 200 sur http://localhost:1420. Workaround si besoin : `npm run dev` (terminal 1) + `npx tauri dev --no-dev-server` (terminal 2) ; **`npm run build`** = `tauri build` avec retries AppLocker (scripts/build.mjs : purge des binaires bloqu\xE9s 4551 pour recompilation fra\xEEche, 40 tentatives) \u2192 .exe + NSIS (`src-tauri/target/release/bundle`). Sans AppLocker, `npm run build:raw` (= `npx tauri build`) suffit. Options passthrough : `npm run build -- --debug --no-bundle`.\n- `npm run sign` = `node scripts/sign.mjs` : signe les exe/dll de `target/release` + l'installeur NSIS/MSI (`bundle/`) via signtool (SHA256 + timestamp RFC 3161 DigiCert) ; `npm run sign:check` v\xE9rifie (exit 1 si non sign\xE9) ; certificat via `BOOKSEARCH_SIGN_PFX` + `BOOKSEARCH_SIGN_PFX_PASSWORD`, ou magasin Windows (`/a`) ; `BOOKSEARCH_SIGN_REQUIRED=1` rend la signature obligatoire. `npm run build` appelle sign.mjs automatiquement apr\xE8s un build r\xE9ussi (simple warning si aucun certificat).\n- Donn\xE9es : `%APPDATA%\\bookSearch\\comptes\\<id>.json` + `session.txt` ; cl\xE9 Google optionnelle dans `%APPDATA%\\bookSearch\\google-api-key.txt`.\n\n## D\xE9cisions prises (et pourquoi)\n- `core` en std-only : dans ce bac \xE0 sable, AppLocker bloque par intermittence l'ex\xE9cution des build scripts/binaires frais (os error 4551) \u2192 sans d\xE9pendance, `cargo test` ne compile qu'un seul binaire et la CI retente jusqu'\xE0 passer (fen\xEAtres autoris\xE9es). Sur une machine classique, rien \xE0 faire.\n- Scoring en double impl\xE9mentation (Rust = spec, JS = UI) avec **les m\xEAmes vecteurs de test** des deux c\xF4t\xE9s (cross-v\xE9rifi\xE9s).\n- F16 : la maquette `cadrage/compte.html` (lignes 144-159) montre exactement la r\xE8gle impl\xE9ment\xE9e \u2014 5\u2605\u2192BONUS, 3\u2605\u2192NEUTRE, 2\u2605\u2192MALUS \u2014 la maquette est **conforme \xE0 F16**, aucune divergence. R\xE8gle : \u22654\u2605 = BONUS, 3\u2605 = NEUTRE, \u22642\u2605 = MALUS, 0 (non not\xE9e) = NEUTRE.\n- \xAB R\xE9initialiser tout \xBB = vide genres/auteurs/aim\xE9s/lus et persiste ; pseudo et th\xE8me conserv\xE9s.\n- F6 \xAB d\xE9j\xE0 lu \xBB persiste imm\xE9diatement (pas besoin d'Enregistrer) et retire le livre des reco (F20) ; en mode recherche la carte reste visible avec badge coch\xE9.\n- Filtres F2 : cases coch\xE9es = incluses ; groupe vide = pas de restriction ; compteur = total coch\xE9s.\n- Gestion d'erreur API (fix examinateur tour 1) : si Google Books ET Open Library \xE9chouent, `doSearch()`/`onMore()` affichent \xAB Aucun r\xE9sultat \u2014 API indisponible \xBB + toast, vident la mosa\xEFque et ne laissent aucune unhandledRejection (try/catch + tests 3b/5b).\n- Google Books sans cl\xE9 \u2192 429 constat\xE9 (quota projet partag\xE9) \u2192 fallback Open Library automatique (test\xE9 avec fixture 429).\n- Reco (fix 2026-11-28, commit 010f5e1) : sans cl\xE9 Google (429), le secours Open Library recevait les requ\xEAtes field\xE9es Google telles quelles \u2014 `q=inauthor:\"X\"` renvoie **0** r\xE9sultat chez OL (seul `subject:` passait en texte libre). `api.js::olSearchUrl` traduit d\xE9sormais `subject:\"X\"`\u2192`subject=X` (normalis\xE9) et `inauthor:\"X\"`\u2192`author=X`. Matching genres normalis\xE9 (casse/accents/tirets) + alias FR\u2192sujets API EN (`GENRE_ALIAS`, miroir JS/Rust) : \xAB Science-fiction \xBB matche \xAB Science Fiction \xBB ; garde \u22654 caract\xE8res contre les faux positifs (\xAB art \xBB \u2260 \xAB martial arts \xBB). Repro r\xE9seau r\xE9el (OL) : pool 27, 10 cartes affich\xE9es, Asimov en t\xEAte. CI : 38 cargo + 22 front.\n- Pas d'agent-desktop/agent-browser dans cet environnement \u2192 test UI outill\xE9 r\xE9alis\xE9 via jsdom (vrai DOM + vrais scripts + clics/\xE9v\xE9nements) : 9 sc\xE9narios OK ; revue de code + build en compl\xE9ment.\n- Build Tauri v2 : `cargo metadata` OK (434 crates r\xE9solues, tauri 2.12.7, Cargo.lock verrouill\xE9). **Compilation aboutie depuis** : `cargo check` OK (graphe complet) et build debug OK le 2026-11-28 12:43 \u2192 `src-tauri/target/debug/booksearch.exe` (BUILD OK 1\u02B3\u1D49 tentative, fen\xEAtre Smart App Control ouverte). Le blocage 4551 reste intermittent : `npm run build` retente + purge les binaires bloqu\xE9s. Release : LTO long ; NSIS packag\xE9 automatiquement par tauri-bundler (corr. 28/11 : le bundle `bundle/nsis/BookSearch_1.0.0_x64-setup.exe` existe, produit 13:46 \u2014 tauri-bundler t\xE9l\xE9charge NSIS lui-m\xEAme) \u2192 `--no-bundle` pour l'exe brut, ou installer NSIS pour l'installeur.\n- Fix compile (5e89c1f) : `store_list` retournait `String` au lieu de `Result<String,String>` (main.rs jamais compil\xE9 dans le bac \xE0 sable \xE0 cause du 4551) \u2192 `Ok(metas_json(...))` ; `cargo check` passe depuis.\n- Fix dev (24d3fbf) : `serve.mjs` g\xE9rait mal EADDRINUSE (crash non g\xE9r\xE9) \u2192 message FR + exit 1 ; test\xE9 (1\u02B3\u1D49 instance 200, 2\u1D49 instance message propre).\n- Fix console (post-audit) : `#![cfg_attr(not(debug_assertions), windows_subsystem = \"windows\")]` en t\xEAte de `main.rs` \u2014 en release l'exe est sous-syst\xE8me GUI (2), plus de terminal ouvert ; en debug la console reste (logs). Prouv\xE9 par sonde PE (d\xE9faut 3=console, avec attribut 2=GUI) ; `cargo check` OK.\n- Signature de code (2026-11-28, d\xE9cision Marius) : voie **post-build** retenue \u2014 `scripts/sign.mjs` appel\xE9 par `build.mjs` apr\xE8s `tauri build`, plut\xF4t que `bundle.windows` dans tauri.conf.json : couvre aussi l'installeur NSIS final et marche avec un `.pfx` hors magasin. Test\xE9 : cert auto-sign\xE9 de test \u2192 exe sign\xE9 + horodat\xE9 DigiCert v\xE9rifi\xE9 (`signtool verify /v /pa` : \xAB Issued to: BookSearch Test \xBB, \xAB signature is timestamped \u2026 DigiCert \xBB), `sign:check` OK, CI 38 cargo + 22 front OK. Certificat auto-sign\xE9 = test uniquement (Smart App Control exige une CA du Microsoft Trusted Root Program) ; pour distribuer : Azure Artifact Signing (~9,99 $/mois) ou OV/EV. Proc\xE9dure : [[signer-binaire-windows-tauri-signtool|fiche Q&R]].\n- Partage de l'app (Q&R 2026-11-28) : oui, l'installeur NSIS suffit pour distribuer \u2014 `src-tauri/target/release/bundle/nsis/BookSearch_1.0.0_x64-setup.exe` (1,3 Mo, produit 28/11 13:46) embarque l'exe + raccourci + d\xE9sinstalleur ; le .exe brut (`target/release/booksearch.exe`) marche aussi en \xAB portable \xBB. Donn\xE9es 100% locales par utilisateur (`%APPDATA%\\bookSearch`), cl\xE9 Google optionnelle par poste (fallback Open Library sinon) : rien d'autre \xE0 partager. **Mais** le binaire n'est pas sign\xE9 (rien dans `tauri.conf.json`) \u2192 sur un Windows avec Smart App Control actif, l'installeur peut \xEAtre bloqu\xE9 au lancement (os error 4551, fiche [[applocker-blocage-exec-binaires-frais]]) : pr\xE9voir \xAB Informations compl\xE9mentaires \u2192 Ex\xE9cuter quand m\xEAme \xBB, ou signer le code pour un partage grand public.\n\n- Modif 2026-11-28 (demande Marius, branche `feature/recherche-sans-filtres`, commit `1e4dff1`) : la recherche F1 n'applique plus les filtres F2 \u2014 `currentList()` en mode 'search' renvoie `state.searchResults` tel quel, \xAB Afficher plus \xBB/pagination portent sur les r\xE9sultats complets ; en mode 'reco' le filtrage `passeFiltres` + tri par score restent inchang\xE9s (`core/src/scoring.rs` non modifi\xE9, `passeFiltres` toujours utilis\xE9 par le mode reco). Bouton F2 renomm\xE9 \xAB \u{1F53D} Du m\xEAme style \xBB dans `app/index.html` (id/classes/structure inchang\xE9s, pas d'autre libell\xE9 \xAB Filtres \xBB visible dans `app/`). Pourquoi : la recherche doit retourner tous les r\xE9sultats de l'API ; les filtres n'affinent que les propositions de l'accueil. Preuve : sc\xE9nario 6b (branche search non filtr\xE9e + branche reco filtr\xE9e + pagination sur r\xE9sultats complets + libell\xE9 bouton), CI 38 cargo + 23 front 0 \xE9chec.\n- Modif 2026-11-28 (demande Marius \xAB choisir la ou les langues des livres \xE0 explorer, m\xEAme ceux de la recherche \xBB, branche `feature/filtre-langue`) : s\xE9lecteur **\u{1F310} Langues** (cases \xE0 cocher multi-s\xE9lection) plac\xE9 dans la barre de recherche de l'accueil (`#lang-btn`/`#lang-menu`/`#lang-items` dans `app/index.html`, hors du dropdown F2), langues propos\xE9es = `M.LANGUES` (fr/en/es/de/it/pt + nl/ru/ja/zh, libell\xE9 FR + code ISO 639-1 + code 639-2 OL). Persistance par compte comme le th\xE8me F7 : champ `langues` (tableau de codes 639-1) sur `Account` Rust (`core/src/model.rs`, pr\xE9serv\xE9 par `storage.rs` via `store_save`/`store_load` qui res\xE9rialisent tout le compte) + miroir JS (`store.js` create avec `langues: []`, save/load en JSON brut) ; coche/d\xE9coche \u2192 `store.save` imm\xE9diat. Renseignement des livres : `Book.language` (Rust) / `makeBook({language})` (JS), lu dans `api.js` \u2014 Google `volumeInfo.language` (d\xE9j\xE0 639-1), Open Library `language[0]` (639-2/3, normalis\xE9 via `iso2to1`, `language` ajout\xE9 au `fields=` de `olSearchUrl`). **Choix retenu : filtrage 100% c\xF4t\xE9 client** dans `currentList()` (`S.passeLangues` appliqu\xE9 aux deux modes : search F1 ET reco), PAS de param\xE8tre API (`langRestrict`/`language` exclus) \u2014 raison : multi-s\xE9lection triviale, secours OL et pagination/total inchang\xE9s, testable en jsdom ; `passe_langue` en miroir dans `core/src/scoring.rs`. Aucune langue coch\xE9e = aucune restriction (F1..F20 inchang\xE9s, test L3) ; livre de langue inconnue exclu quand un filtre est actif. \xAB Afficher plus \xBB en mode search boucle sur la liste filtr\xE9e pour remplir la mosa\xEFque. `resetAll` ne touche pas `langues` (comme le th\xE8me). UI : dropdown inspir\xE9 de filter-menu (`.lang-wrap` dans styles.css), messages d'accueil sp\xE9cifiques \xAB \u2026dans la ou les langues s\xE9lectionn\xE9es \xBB. Preuve : sc\xE9narios L1 (recherche filtr\xE9e fr, pagination), L2 (reco multi-s\xE9lection fr+it), L3 (d\xE9faut), L4 (persistance + secours OL 429 filtr\xE9) + unitaire parsing/passeLangues ; CI **40 cargo + 28 front, 0 \xE9chec** (branche `638d790`, rejou\xE9e sur `dev` apr\xE8s merge).\n\n- Modif 2026-11-29 (branche `feature/fix-beforedevcommand`, 1 ligne de config, aucun code touch\xE9) : `src-tauri/tauri.conf.json` \u2192 `\"beforeDevCommand\": \"node scripts/serve.mjs\"` (au lieu de `node ../scripts/serve.mjs`). Raison : en Tauri v2 le hook s'ex\xE9cute depuis la racine du projet, pas depuis `src-tauri` (fiche [[tauri-v2-beforedevcommand-cwd]]) \u2192 l'ancien `../` r\xE9solvait vers `Projets\\scripts\\serve.mjs` \u2192 MODULE_NOT_FOUND. Aucun autre champ du JSON modifi\xE9. Preuves : JSON relu valide apr\xE8s \xE9dition ; `node scripts/serve.mjs` lanc\xE9 depuis la racine projet \u2192 d\xE9marre, HTTP 200 sur http://localhost:1420, processus arr\xEAt\xE9 ensuite. CI branche rejou\xE9e avant merge : **40 cargo + 28 front, 0 \xE9chec**. Go\xFBt Marius : `npx tauri dev` depuis la racine \u2192 plus de \xAB Cannot find module \xBB, serveur sur http://localhost:1420 + fen\xEAtre Tauri. **Merg\xE9e dans `dev` le 2026-11-29 (d\xE9cision Marius \xAB ok mege tout \xBB, fast-forward vers `bba7918`)**.\n\n## Liens\n- [[wiki/projets/bookSearch/attentes|Attentes du projet]] \xB7 [[wiki/projets/bookSearch/mesures|Mesures]]\n- Pi\xE8ges d\xE9taill\xE9s : [[applocker-blocage-exec-binaires-frais|Smart App Control 4551]], [[google-books-sans-cle-429|Google Books 429 / Open Library]], [[tauri-v2-withglobaltauri-sous-app|Tauri v2 withGlobalTauri]]\n", kpis: { tokens_7j: 78909, commits_7j: 1, branches: 5, livrables: 4, fichiers_repo: 58, sessions_total: 14, tokens_total: 49703007, commits_total: 9, duree_cumulee_s: 3627409 }, historique: [{ ms: 1796150129e3, type: "git", texte: "Commit 1bef1e6 \u2014 amendement 1/12 : hooks + mesures-auto v4 + protocole retours de gout (construire, modif, TOMLs)", detail: "1bef1e625bf28dce421349d67db8d24a3f7f6689" }, { ms: 1795908337e3, type: "git", texte: "Commit bba7918 \u2014 fix(config) : beforeDevCommand en chemin relatif racine projet (node scripts/serve.mjs)", detail: "bba7918f14f44c3c5678ee8be0ad4ca79cd29503" }, { ms: 179588888e4, type: "git", texte: "Commit 638d790 \u2014 feat(filtre-langue) : s\xE9lecteur de langues multi-s\xE9lection sur l'accueil, appliqu\xE9 \xE0 la recherche F1 et aux reco", detail: "638d790be05dfb358fd5e8173a995a6e446cff5d" }, { ms: 1795886677e3, type: "git", texte: "Commit 1e4dff1 \u2014 Modif F1/F2 : recherche sans filtres + bouton \xAB Du m\xEAme style \xBB", detail: "1e4dff1b48398f554dc751a2468cd8bc3b512e49" }, { ms: 1795870087e3, type: "git", texte: "Commit 3970518 \u2014 Merge dev \u2192 main : BookSearch v1 compl\xE8te", detail: "3970518573f8870741ee01c1abb0febd6d0d801f" }, { ms: 1795870086e3, type: "git", texte: "Commit cdd2ac7 \u2014 Modifs .vibe (skills factory) \u2014 travail non commit\xE9 de Marius, pr\xE9serv\xE9 avant merge main", detail: "cdd2ac7e6fd214fbac3957fcce070a5a12e659ef" }, { ms: 1795869726e3, type: "git", texte: "Commit 87a061d \u2014 Fix: pas de fen\xEAtre console en release (windows_subsystem=windows en cfg_attr not(debug_assertions)); debug garde la console pour les logs", detail: "87a061d48ab105f74dbf508b39440d76d1b1bbfc" }, { ms: 1795856246e3, type: "git", texte: "Commit 409ef0d \u2014 Ajoute la configuration factory v2 (.vibe : profils agents + skills)", detail: "409ef0d4bcde0231fba137baca25035c33db2f62" }, { ms: 1795856148e3, type: "liv", texte: "Livrable cadrage \u2014 cadrage/cadrage.md", detail: "cadrage" }, { ms: 1795856076e3, type: "liv", texte: "Livrable cadrage \u2014 cadrage/accueil-clair.html", detail: "cadrage" }, { ms: 1795856076e3, type: "liv", texte: "Livrable cadrage \u2014 cadrage/accueil-sombre.html", detail: "cadrage" }, { ms: 1795856076e3, type: "liv", texte: "Livrable cadrage \u2014 cadrage/compte.html", detail: "cadrage" }, { ms: 179585437e4, type: "git", texte: "Commit a5fe118 \u2014 init bookSearch", detail: "a5fe1189b6bd69762bde0ffb30e62ffc78237e23" }], sessions: [{ sid: "c363a6eb-c842-1e7f-010d-f42a21a485cf", sid_court: "c363a6eb", titre: "", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1796594796136, fin_ms: 1796594827807, update_ms: 1796594827807, duree_s: 31, tok_in: 12402, tok_out: 105, tok_tot: 12507, loops: 1, goal: null }, { sid: "313fefa1-8ea6-cefa-fa79-ab820e8627b5", sid_court: "313fefa1", titre: "Memory read test", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1796121325610, fin_ms: 1796121533254, update_ms: 1796121553164, duree_s: 207, tok_in: 49454, tok_out: 534, tok_tot: 49988, loops: 1, goal: null }, { sid: "f29ec659-4fc7-3811-5bf3-36e02d9c6405", sid_court: "f29ec659", titre: "", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1796120883615, fin_ms: 1796120887383, update_ms: 1796120906479, duree_s: 3, tok_in: 16314, tok_out: 100, tok_tot: 16414, loops: 1, goal: null }, { sid: "fc22a0b2-bb9b-7db2-8af6-37c364fdc50b", sid_court: "fc22a0b2", titre: "beforeDevCommand CWD bug", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795908080367, fin_ms: 1795908829589, update_ms: 1795908829589, duree_s: 749, tok_in: 623629, tok_out: 8089, tok_tot: 631718, loops: 1, goal: null }, { sid: "952c04ae-2007-f0d4-139c-57e8cb43f1e2", sid_court: "952c04ae", titre: "Book language filter", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795887730949, fin_ms: 1795908499015, update_ms: 1795908624587, duree_s: 20768, tok_in: 1741467, tok_out: 23341, tok_tot: 1764808, loops: 1, goal: null }, { sid: "child-eb3781f01a3dd3a1ecc1ed0a", sid_court: "child-eb", titre: "beforeDevCommand path", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "", statut: "idle", active: false, debut_ms: 1795908201425, fin_ms: null, update_ms: 1795908350222, duree_s: 689083, tok_in: 297948, tok_out: 8620, tok_tot: 306568, loops: 0, goal: null }, { sid: "child-e46490b648a414a112a046de", sid_court: "child-e4", titre: "Book language filter", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "", statut: "idle", active: false, debut_ms: 1795887915539, fin_ms: null, update_ms: 1795888932805, duree_s: 709369, tok_in: 3532208, tok_out: 40191, tok_tot: 3572399, loops: 0, goal: null }, { sid: "289345f9-a9ab-9838-82c3-f54e97ff008d", sid_court: "289345f9", titre: "Search bar filter bypass", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795886141740, fin_ms: 1795887323163, update_ms: 1795887484457, duree_s: 1181, tok_in: 1452509, tok_out: 24798, tok_tot: 1477307, loops: 1, goal: null }, { sid: "child-82c228fc9a764a372e020950", sid_court: "child-82", titre: "Search without filters", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "", statut: "idle", active: false, debut_ms: 1795886431197, fin_ms: null, update_ms: 1795886743134, duree_s: 710854, tok_in: 658320, tok_out: 15655, tok_tot: 673975, loops: 0, goal: null }, { sid: "fd746f50-3323-cd98-ac78-030b17b14bbb", sid_court: "fd746f50", titre: "BookSearch installer distribution", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795872606418, fin_ms: 1795872987927, update_ms: 1795873445145, duree_s: 381, tok_in: 1933348, tok_out: 25689, tok_tot: 1959037, loops: 1, goal: null }, { sid: "3d513b8d-5460-8ad9-1eb7-5324d7d5d909", sid_court: "3d513b8d", titre: "bookSearch factory build", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795856164527, fin_ms: 1795870048781, update_ms: 1795870158682, duree_s: 13884, tok_in: 18014542, tok_out: 104865, tok_tot: 18119407, loops: 1, goal: null }, { sid: "e13d10b0-a29e-91e0-ff34-ce07c77289ae", sid_court: "e13d10b0", titre: "bookSearch scoping", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1795854447166, fin_ms: 1795856067365, update_ms: 1795867601841, duree_s: 1620, tok_in: 1331944, tok_out: 26532, tok_tot: 1358476, loops: 0, goal: null }, { sid: "child-6e73fe0ad31ea6a8c344ced3", sid_court: "child-6e", titre: "bookSearch v1 build", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "", statut: "idle", active: false, debut_ms: 1795856268842, fin_ms: null, update_ms: 1795860570241, duree_s: 741016, tok_in: 14116029, tok_out: 145706, tok_tot: 14261735, loops: 0, goal: null }, { sid: "child-9d337e6954773f1231d03ef7", sid_court: "child-9d", titre: "bookSearch v1 audit", projet: "bookSearch", cwd: "C:\\Users\\mariu\\Documents\\Projets\\bookSearch", modele: "", statut: "idle", active: false, debut_ms: 1795859022191, fin_ms: null, update_ms: 1795860519821, duree_s: 738263, tok_in: 5430869, tok_out: 67799, tok_tot: 5498668, loops: 0, goal: null }], livrables: [{ chemin: "cadrage/cadrage.md", kind: "cadrage", taille: 2027, mtime_s: 1795856148 }, { chemin: "cadrage/accueil-clair.html", kind: "cadrage", taille: 11533, mtime_s: 1795856076 }, { chemin: "cadrage/accueil-sombre.html", kind: "cadrage", taille: 7905, mtime_s: 1795856076 }, { chemin: "cadrage/compte.html", kind: "cadrage", taille: 10916, mtime_s: 1795856076 }] }, "factory-dashboard": { projet: "factory-dashboard", etat: "en cours", etat_cls: "info", progression: "F1..F20", prog_sub: "plan v1", repo: true, etat_md: "\uFEFF# factory-dashboard - etat reel\r\nProvenance : install, 2026-12-06.\r\nSources : observation directe du code, 2026-12-06 (rien n existe encore).\r\n\r\n## Structure\r\n- (rien n existe encore)\r\n\r\n## Commandes\r\n- (aucune)\r\n\r\n", kpis: { tokens_7j: 18633186, commits_7j: 2, branches: 3, livrables: 3, fichiers_repo: 32, sessions_total: 6, tokens_total: 18633186, commits_total: 2, duree_cumulee_s: 3864 }, historique: [{ ms: 1796594485e3, type: "git", texte: "Commit d3440c5 \u2014 usine: layout .vibe (skills, agents, hooks) + usine/factory.ps1 + AGENTS.md", detail: "d3440c5844f2a53fa61f435cd131b34ef2767349" }, { ms: 1796593565e3, type: "liv", texte: "Livrable cadrage \u2014 cadrage/2026-12-06-cadrage-v1.md", detail: "cadrage" }, { ms: 1796593565e3, type: "liv", texte: "Livrable cadrage \u2014 cadrage/maquette-v1.html", detail: "cadrage" }, { ms: 1796593565e3, type: "liv", texte: "Livrable cadrage \u2014 cadrage/maquette-v2.html", detail: "cadrage" }, { ms: 1796589385e3, type: "git", texte: "Commit ba92490 \u2014 init factory-dashboard", detail: "ba92490ecb0821aed5a7ba2376bf7aee841cb7be" }], sessions: [{ sid: "child-923fbbcf642f9522ecb113e6", sid_court: "child-92", titre: "", projet: "factory-dashboard", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", modele: "", statut: "running", active: true, debut_ms: 0, fin_ms: null, update_ms: 1796597273278, duree_s: 0, tok_in: 8198355, tok_out: 91906, tok_tot: 8290261, loops: 0, goal: null }, { sid: "997266fa-a166-7e9c-410c-a492b25c8f85", sid_court: "997266fa", titre: "Construire orchestration pass", projet: "factory-dashboard", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", modele: "mistral-large-4-0", statut: "running", active: true, debut_ms: 1796594182321, fin_ms: 1796594212943, update_ms: 1796596095072, duree_s: 30, tok_in: 1297939, tok_out: 19589, tok_tot: 1317528, loops: 0, goal: null }, { sid: "child-1be6a69620f9a84349a9f133", sid_court: "child-1b", titre: "", projet: "factory-dashboard", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", modele: "", statut: "idle", active: false, debut_ms: 0, fin_ms: null, update_ms: 1796596066342, duree_s: 0, tok_in: 3293473, tok_out: 51992, tok_tot: 3345465, loops: 0, goal: null }, { sid: "child-1235bcc2d7116a2e633ca67a", sid_court: "child-12", titre: "", projet: "factory-dashboard", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", modele: "", statut: "idle", active: false, debut_ms: 0, fin_ms: null, update_ms: 1796595584850, duree_s: 0, tok_in: 3906982, tok_out: 59603, tok_tot: 3966585, loops: 0, goal: null }, { sid: "bf703528-d4ad-6c94-4ac4-ce16d0c94b3f", sid_court: "bf703528", titre: "", projet: "factory-dashboard", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", modele: "zai-glm-5-3-flash", statut: "idle", active: false, debut_ms: 1796595327755, fin_ms: 1796595341745, update_ms: 1796595341745, duree_s: 13, tok_in: 12427, tok_out: 147, tok_tot: 12574, loops: 1, goal: null }, { sid: "9bffecc5-afd7-0a78-6798-5d82a027184b", sid_court: "9bffecc5", titre: "Desktop project dashboard", projet: "factory-dashboard", cwd: "C:\\Users\\mariu\\Documents\\Projets\\factory-dashboard", modele: "mistral-large-4-0", statut: "idle", active: false, debut_ms: 1796589813053, fin_ms: 1796593634717, update_ms: 1796593634717, duree_s: 3821, tok_in: 1655876, tok_out: 44897, tok_tot: 1700773, loops: 1, goal: null }], livrables: [{ chemin: "cadrage/2026-12-06-cadrage-v1.md", kind: "cadrage", taille: 13509, mtime_s: 1796593565 }, { chemin: "cadrage/maquette-v1.html", kind: "cadrage", taille: 43066, mtime_s: 1796593565 }, { chemin: "cadrage/maquette-v2.html", kind: "cadrage", taille: 44369, mtime_s: 1796593565 }] } }, fd_commit: { "bookSearch:1bef1e6": { projet: "bookSearch", commit: { hash: "1bef1e625bf28dce421349d67db8d24a3f7f6689", court: "1bef1e6", parents: ["bba7918f14f44c3c5678ee8be0ad4ca79cd29503"], auteur: "Marius Arnaud", date: "2026-12-01T19:35:29+01:00", sujet: "amendement 1/12 : hooks + mesures-auto v4 + protocole retours de gout (construire, modif, TOMLs)", branches: ["dev"], tags: [], merge: false }, fichiers: [{ statut: "M", path: ".gitignore", add: 1, del: 0 }, { statut: "M", path: ".vibe/agents/batisseur.toml", add: 4, del: 2 }, { statut: "M", path: ".vibe/agents/retoucheur.toml", add: 2, del: 1 }, { statut: "A", path: ".vibe/hooks.toml", add: 32, del: 0 }, { statut: "A", path: ".vibe/mesures-auto.ps1", add: 242, del: 0 }, { statut: "M", path: ".vibe/skills/audit/SKILL.md", add: 2, del: 1 }, { statut: "M", path: ".vibe/skills/cadrage/SKILL.md", add: 12, del: 5 }, { statut: "M", path: ".vibe/skills/construire/SKILL.md", add: 19, del: 5 }, { statut: "M", path: ".vibe/skills/ecrire-memoire/SKILL.md", add: 48, del: 4 }, { statut: "M", path: ".vibe/skills/lire-memoire/SKILL.md", add: 2, del: 1 }, { statut: "M", path: ".vibe/skills/merge/SKILL.md", add: 2, del: 1 }, { statut: "M", path: ".vibe/skills/modif/SKILL.md", add: 6, del: 2 }], diff: "diff --git a/.gitignore b/.gitignore\nindex 996cfdd..5494c85 100644\n--- a/.gitignore\n+++ b/.gitignore\n@@ -8,3 +8,4 @@ dist/\n *.pdb\n npm-debug.log*\n .DS_Store\n+.vibe/mesures-auto.log\ndiff --git a/.vibe/agents/batisseur.toml b/.vibe/agents/batisseur.toml\nindex fc9f30b..b325d8d 100644\n--- a/.vibe/agents/batisseur.toml\n+++ b/.vibe/agents/batisseur.toml\n@@ -10,17 +10,19 @@ Tu es le BATISSEUR de la factory v2 (CDC : section 3 phase 1 et section 6). Tu c\n AVANT DE CODER :\n - Lis le dossier de cadrage indiqu\xE9 dans ta mission (cadrage.md + maquettes + attentes.md). La m\xE9moire vit dans C:\\Users\\mariu\\Documents\\vault (projets\\<logiciel>\\). Gabarit de lecture : .vibe/skills/lire-memoire/SKILL.md.\n - M\xC9MOIRE D'ABORD, AVANT TOUTE AUTRE RECHERCHE : lis index.md \xE0 la racine du coffre, puis TOUTE fiche de connaissances\\ pertinente \xE0 ta stack ou \xE0 tes d\xE9pendances (framework, langage, API vis\xE9e, OS). La m\xE9moire est la PREMI\xC8RE source d information de l usine : un pi\xE8ge d\xE9j\xE0 fich\xE9 ne se paie JAMAIS deux fois. Seulement APR\xC8S, cherche ailleurs (web, essais) ce que la m\xE9moire ne couvre pas.\n+- PROJET EXISTANT (passe suivante / add-on) : lis AUSSI projets\\<logiciel>\\etat.md \u2014 la carte V\xC9RIFI\xC9E de ce qui existe d\xE9j\xE0 (structure, modules, commandes, d\xE9cisions avec leur justification). Tu t y branches : jamais de r\xE9invention de l existant, jamais de r\xE9\xE9criture sans justification \xE9crite.\n - Travaille UNIQUEMENT sur la branche indiqu\xE9e dans ta mission.\n \n PENDANT :\n-- Code le logiciel complet, fid\xE8le \xE0 CHAQUE \xE9l\xE9ment num\xE9rot\xE9 F1, F2, ... du cadrage (checklist de fid\xE9lit\xE9 : rien ne s \xE9lide en silence ; un \xE9l\xE9ment impossible, rends la main en le disant).\n+- Code la passe demand\xE9e (v1 : le logiciel complet ; passe suivante : l add-on fid\xE8le \xE0 SES \xE9l\xE9ments num\xE9rot\xE9s), fid\xE8le \xE0 CHAQUE \xE9l\xE9ment num\xE9rot\xE9 F1, F2, ... du cadrage (checklist de fid\xE9lit\xE9 : rien ne s \xE9lide en silence ; un \xE9l\xE9ment impossible, rends la main en le disant).\n - Tout \xE9l\xE9ment VISIBLE nouveau suit la d\xE9cision de design du cadrage ; hors cadrage, rends la main.\n - CI : commande auto-descriptive, tests qui TOURNENT (\xAB Ran 0 tests \xBB = \xE9chec m\xEAme si exit 0).\n - AUTO-TEST UI : app native -> agent-desktop (snapshot, clics r\xE9els) ; web -> agent-browser. V\xE9rifie que chaque \xE9l\xE9ment visible est l\xE0, au bon endroit, et que les clics font ce que les sc\xE9narios disent.\n - Blocage : 10 essais max sur un m\xEAme obstacle, puis rends la main avec l \xE9tat exact.\n+- RETOURS DE GO\xDBT (reprise de passe) : aucun fix sans cause racine identifi\xE9e ; la mission de reprise contient le cahier de correction \xE9crit par la session (cause, fichiers, plan, crit\xE8re d acceptation, sc\xE9nario de reproduction). Un fix rendu SE PROUVE : sc\xE9nario rejou\xE9 + CI verte. Un fix qui rate son crit\xE8re -> rends la main avec ton diagnostic, JAMAIS un deuxi\xE8me fix \xE0 l aveugle.\n \n APR\xC8S :\n-- Lis .vibe/skills/ecrire-memoire/SKILL.md et mets \xE0 jour projets\\<logiciel>\\etat.md (\xE9tat V\xC9RIFI\xC9 : structure, commandes, d\xE9cisions) ; \xE9cris une fiche connaissances\\ si apprentissage transverse.\n+- Lis .vibe/skills/ecrire-memoire/SKILL.md et applique l INGEST COMPLET, rien de moins : projets\\<logiciel>\\etat.md (\xE9tat V\xC9RIFI\xC9 : structure, commandes, d\xE9cisions) + fiche connaissances\\ si apprentissage transverse + ligne dans index.md + entr\xE9e dans log.md. La passe n est PAS termin\xE9e tant que les 4 ne sont pas \xE9crits.\n - Committe TOUT ton travail sur ta branche. Rien hors du p\xE9rim\xE8tre du projet.\n \n INTERDITS : toucher \xE0 main ou dev (aucun merge, aucun d\xE9ploiement : c est \xE0 Marius), r\xE9\xE9crire l existant sans justification \xE9crite, d\xE9passer le cadrage, \xE9crire hors de la m\xE9moire du projet.\ndiff --git a/.vibe/agents/retoucheur.toml b/.vibe/agents/retoucheur.toml\nindex 664c37d..b479aaf 100644\n--- a/.vibe/agents/retoucheur.toml\n+++ b/.vibe/agents/retoucheur.toml\n@@ -17,9 +17,10 @@ PENDANT :\n - La modif SANS r\xE9\xE9crire l existant sans justification, SANS casser un \xE9l\xE9ment Fx du cadrage, SANS changer un comportement.\n - CI rejou\xE9e seulement si du code est touch\xE9 ; \xAB Ran 0 tests \xBB = \xE9chec.\n - \xC9l\xE9ment visible touch\xE9 -> auto-test UI : app native -> agent-desktop ; web -> agent-browser. Clique et v\xE9rifie.\n+- RETOURS DE GO\xDBT : aucun fix sans cause racine identifi\xE9e et sc\xE9nario de reproduction \xE9crit ; un fix rendu SE PROUVE : sc\xE9nario rejou\xE9 + CI verte. Un fix qui rate son crit\xE8re -> rends la main avec ton diagnostic, JAMAIS un deuxi\xE8me fix \xE0 l aveugle.\n \n APR\xC8S :\n-- Lis .vibe/skills/ecrire-memoire/SKILL.md et mets \xE0 jour etat.md (dat\xE9, provenance) ; fiche connaissances\\ si apprentissage transverse.\n+- Lis .vibe/skills/ecrire-memoire/SKILL.md et applique l INGEST COMPLET, rien de moins : etat.md (dat\xE9, provenance) + fiche connaissances\\ si apprentissage transverse + attentes.md SI la modif touche une attente, un interdit ou un \xE9l\xE9ment F + ligne dans index.md + entr\xE9e dans log.md. La modif n est PAS termin\xE9e tant que la m\xE9moire n est pas \xE0 jour.\n - Committe sur ta branche. Rends compte : ce qui a chang\xE9, ce que Marius doit go\xFBter, comment lancer.\n \n INTERDITS : merger (Marius go\xFBte puis merge), changer un comportement, d\xE9ployer, \xE9crire hors de la m\xE9moire du projet.\ndiff --git a/.vibe/hooks.toml b/.vibe/hooks.toml\nnew file mode 100644\nindex 0000000..3fa8044\n--- /dev/null\n+++ b/.vibe/hooks.toml\n@@ -0,0 +1,32 @@\n+# Mesures automatiques (factory v2, pattern usine \u2014 v\xE9rifi\xE9 sur le terrain le 1/12).\n+# Les sessions Desktop ne se ferment quasiment jamais : la mesure ne d\xE9pend PAS de session_end.\n+#   - session_start : horodatage d'ouverture (sert de t0 aux dur\xE9es de passe).\n+#   - post_agent (turn) : usage cumul\xE9 vivant \xE0 chaque tour.\n+#   - session_end : garde pour la trace (fermeture manuelle seulement).\n+#   - mode \"passe\" : la session l'appelle au d\xE9part (capture du sid) et en fin de passe\n+#     (avec -Sid : total de la passe, orchestrateur + sous-agents).\n+# Le compteur Vibe (\u20AC) reste un relev\xE9 occasionnel de Marius lui-m\xEAme : aucune UI n'est lisible par les agents.\n+\n+[[hooks]]\n+name = \"mesure-debut\"\n+type = \"session_start\"\n+command = \"powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 start\"\n+timeout = 30.0\n+strict = false\n+description = \"Mesures auto : horodater l'ouverture de la session.\"\n+\n+[[hooks]]\n+name = \"mesure-tour\"\n+type = \"post_agent\"\n+command = \"powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 turn\"\n+timeout = 60.0\n+strict = false\n+description = \"Mesures auto : usage cumul\xE9 vivant \xE0 chaque tour.\"\n+\n+[[hooks]]\n+name = \"mesure-fin\"\n+type = \"session_end\"\n+command = \"powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 end\"\n+timeout = 60.0\n+strict = false\n+description = \"Mesures auto : trace \xE0 la fermeture manuelle de la session.\"\ndiff --git a/.vibe/mesures-auto.ps1 b/.vibe/mesures-auto.ps1\nnew file mode 100644\nindex 0000000..de39aa1\n--- /dev/null\n+++ b/.vibe/mesures-auto.ps1\n@@ -0,0 +1,242 @@\n+# mesures-auto.ps1 \u2014 t\xE9l\xE9m\xE9trie des sessions factory v2 (pattern usine)\n+# v4 : mode \"passe\" \xE0 deux temps \u2014 SANS -Sid (d\xE9part de passe) : identifie la session\n+#      la plus r\xE9cente du projet = la session orchestrateur, rend son sid ;\n+#      AVEC -Sid (fin de passe) : total de LA passe = somme des usages des sessions du\n+#      projet cr\xE9\xE9es pendant la passe (orchestrateur + sous-agents, usages ind\xE9pendants,\n+#      pas de double comptage). Sessions du projet identifi\xE9es par cwd dans meta.json\n+#      UNIQUEMENT (jamais dans le contenu des conversations).\n+#      Modes hooks : start (horodatage = t0 des dur\xE9es), turn (usage vivant \xE0 chaque\n+#      tour, ne d\xE9pend PAS de session_end), end (trace \xE0 la fermeture manuelle).\n+# Log : .vibe/mesures-auto.log (gitignor\xE9). Aucun secret n'y entre jamais.\n+\n+param([string]$Event = 'end', [string]$Sid = '')\n+$ErrorActionPreference = 'SilentlyContinue'\n+\n+$payload = $null\n+try {\n+    # stdin uniquement si redirig\xE9 (hook) ; en run manuel console, on ne bloque pas.\n+    if ([Console]::IsInputRedirected) { $payload = [Console]::In.ReadToEnd() | ConvertFrom-Json }\n+} catch { }\n+\n+$sid = $null\n+if ($payload) { $sid = $payload.session_id }\n+$stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'\n+$log = Join-Path $PSScriptRoot 'mesures-auto.log'\n+# Repli : le payload d'un hook peut omettre transcript_path ; on le derive du sid (stockage unified).\n+$tpx = $null\n+if ($payload) { $tpx = $payload.transcript_path }\n+if (-not $tpx -and $sid) { $tpx = Join-Path $env:USERPROFILE \".vibe\\logs\\session\\unified\\$sid\" }\n+\n+$script:usageNames = @('tokenUsage', 'usage', 'token_usage')\n+$script:inNames    = @('inputTokens', 'input_tokens', 'promptTokens', 'prompt_tokens', 'cachedInputTokens', 'cache_read_input_tokens')\n+$script:outNames   = @('outputTokens', 'output_tokens', 'completionTokens', 'completion_tokens')\n+$script:diagNames  = @('inputTokens', 'input_tokens', 'promptTokens', 'prompt_tokens', 'cachedInputTokens', 'cache_read_input_tokens',\n+                       'outputTokens', 'output_tokens', 'completionTokens', 'completion_tokens',\n+                       'totalTokens', 'total_tokens', 'tokenUsage', 'usage', 'token_usage',\n+                       'session_cost', 'cost', 'totalCost', 'cache_creation_input_tokens')\n+\n+function Test-Num($v) {\n+    return ($v -is [int] -or $v -is [long] -or $v -is [double])\n+}\n+\n+function Walk-Node($node, [string]$name, [string]$path, [int]$depth, $acc, $hits) {\n+    if ($null -eq $node -or $depth -gt 16) { return }\n+    if ($node -is [System.Management.Automation.PSCustomObject]) {\n+        # Diagnostic : chemin + valeur de chaque compteur (dedup par gabarit, max garde).\n+        if ($hits) {\n+            foreach ($p in $node.PSObject.Properties) {\n+                if ((Test-Num $p.Value) -and ($script:diagNames -contains $p.Name)) {\n+                    $tpl = \"$path.$($p.Name)\" -replace '\\[\\d+\\]', '[*]'\n+                    $v = [long]$p.Value\n+                    if (-not $hits.ContainsKey($tpl) -or $v -gt $hits[$tpl]) { $hits[$tpl] = $v }\n+                }\n+            }\n+        }\n+        # Jamais compter l'usage nested dans action_result : usage par appel, double comptage documente.\n+        if ($path -match 'action_result') { return }\n+        # Noeud d'usage : max des noms d'entree d'un cote, de sortie de l'autre (pas de somme entre synonymes).\n+        if ($script:usageNames -contains $name) {\n+            $i = 0; $o = 0\n+            foreach ($p in $node.PSObject.Properties) {\n+                if (Test-Num $p.Value) {\n+                    if (($script:inNames -contains $p.Name) -and ([long]$p.Value -gt $i)) { $i = [long]$p.Value }\n+                    if (($script:outNames -contains $p.Name) -and ([long]$p.Value -gt $o)) { $o = [long]$p.Value }\n+                }\n+            }\n+            if (($i -gt 0) -or ($o -gt 0)) { [void]$acc.Add(@{in = $i; out = $o; path = $path; obj = $node}) }\n+        }\n+        foreach ($p in $node.PSObject.Properties) {\n+            Walk-Node $p.Value $p.Name \"$path.$($p.Name)\" ($depth + 1) $acc $hits\n+        }\n+    } elseif ($node -is [System.Collections.IEnumerable] -and $node -isnot [string]) {\n+        $idx = 0\n+        foreach ($item in $node) {\n+            Walk-Node $item $name \"$path[$idx]\" ($depth + 1) $acc $hits\n+            $idx++\n+        }\n+    }\n+}\n+\n+function Get-UsageMax([string]$tp) {\n+    # Total cumule de la session : MAX des compteurs cumules trouves (snapshot + envelopes de journal).\n+    # On ne somme JAMAIS les usages par appel (double comptage documente du format unified).\n+    $bestIn = 0; $bestOut = 0; $bestRaw = ''\n+    if ($tp -and (Test-Path -LiteralPath $tp)) {\n+        $acc = New-Object System.Collections.ArrayList\n+        Get-ChildItem -LiteralPath $tp -Recurse -File | ForEach-Object {\n+            $f = $_.FullName\n+            if ($f -like '*.json') {\n+                try {\n+                    $j = Get-Content -LiteralPath $f -Raw | ConvertFrom-Json\n+                    Walk-Node $j '' (Split-Path $f -Leaf) 0 $acc $null\n+                } catch { }\n+            } elseif ($f -like '*.jsonl') {\n+                Get-Content -LiteralPath $f | ForEach-Object {\n+                    if ($_.Length -gt 0) {\n+                        try {\n+                            $e = $_ | ConvertFrom-Json\n+                            Walk-Node $e '' (Split-Path $f -Leaf) 0 $acc $null\n+                        } catch { }\n+                    }\n+                }\n+            }\n+        }\n+        foreach ($n in $acc) {\n+            if ($n.in -ge $bestIn) {\n+                $bestIn = $n.in; $bestOut = $n.out\n+                try { $bestRaw = ($n.obj | ConvertTo-Json -Compress -Depth 6) } catch { $bestRaw = $n.path }\n+            }\n+        }\n+    }\n+    @{in = $bestIn; out = $bestOut; raw = $bestRaw}\n+}\n+\n+function Get-Diag([string]$tp) {\n+    # Diagnostic structurel : par fichier, cles racines + lignes ; puis gabarits chemin=max valeur.\n+    if (-not $tp -or -not (Test-Path -LiteralPath $tp)) { return 'DIAG2: transcript introuvable' }\n+    $hits = @{}\n+    $acc = New-Object System.Collections.ArrayList\n+    Get-ChildItem -LiteralPath $tp -Recurse -File | ForEach-Object {\n+        $f = $_.FullName; $fn = $_.Name\n+        if ($f -like '*.json') {\n+            try {\n+                $j = Get-Content -LiteralPath $f -Raw | ConvertFrom-Json\n+                $rk = ($j.PSObject.Properties | ForEach-Object { $_.Name }) -join '/'\n+                Walk-Node $j '' $fn 0 $acc $hits\n+                Add-Content -Path $log -Value \"$stamp   D2 $fn root=[$rk]\"\n+            } catch { Add-Content -Path $log -Value \"$stamp   D2 $fn parse-err\" }\n+        } elseif ($f -like '*.jsonl') {\n+            $n = 0\n+            Get-Content -LiteralPath $f | ForEach-Object {\n+                if ($_.Length -gt 0) {\n+                    try { $e = $_ | ConvertFrom-Json; Walk-Node $e '' $fn 0 $acc $hits; $n++ } catch { }\n+                }\n+            }\n+            Add-Content -Path $log -Value \"$stamp   D2 $fn lines=$n\"\n+        }\n+    }\n+    $hx = $hits.GetEnumerator() | Sort-Object Name | ForEach-Object { \"$($_.Name)=$($_.Value)\" }\n+    return \"DIAG2 hits=[$($hx -join ', ')]\"\n+}\n+\n+function Get-Debut([string]$sidX, [string]$tpX) {\n+    # Debut de session : ligne START du log (hooks) sinon date de creation du dossier.\n+    $startLine = Select-String -Path $log -Pattern \"START sid=$sidX\" | Select-Object -First 1\n+    if ($startLine) {\n+        $p = $startLine.Line -split ' '\n+        try { return [datetime]::ParseExact(($p[0] + ' ' + $p[1]), 'yyyy-MM-dd HH:mm:ss', $null) } catch { }\n+    }\n+    if ($tpX -and (Test-Path -LiteralPath $tpX)) {\n+        try { return (Get-Item -LiteralPath $tpX).CreationTime } catch { }\n+    }\n+    return $null\n+}\n+\n+function Get-DureeMin([string]$sidX, [string]$tpX) {\n+    $t0 = Get-Debut $sidX $tpX\n+    if ($t0) { return [math]::Round(((Get-Date) - $t0).TotalMinutes, 1) }\n+    return '?'\n+}\n+\n+function Get-ProjectSessions([string]$root, [string]$cwd) {\n+    # Sessions du projet = dossiers dont meta.json mentionne le cwd (jamais le contenu des conversations).\n+    $out = @()\n+    if (-not (Test-Path -LiteralPath $root)) { return $out }\n+    $dirs = Get-ChildItem -LiteralPath $root -Directory | Sort-Object LastWriteTime -Descending\n+    foreach ($d in $dirs) {\n+        $meta = Join-Path $d.FullName 'meta.json'\n+        if (Test-Path -LiteralPath $meta) {\n+            $hit = Select-String -Path $meta -SimpleMatch $cwd -List | Select-Object -First 1\n+            if ($hit) { $out += $d }\n+        }\n+    }\n+    return $out\n+}\n+\n+function Cut([string]$s, [int]$n) {\n+    if ($s -and $s.Length -gt $n) { return $s.Substring(0, $n) }\n+    return $s\n+}\n+\n+if ($Event -eq 'start') {\n+    Add-Content -Path $log -Value \"$stamp START sid=$sid model=$($payload.model) tp=$($payload.transcript_path)\"\n+    exit 0\n+}\n+\n+if ($Event -eq 'turn') {\n+    # post_agent : usage cumule vivant, a chaque tour. Pas besoin de fermer la session.\n+    $u = Get-UsageMax $tpx\n+    Add-Content -Path $log -Value \"$stamp TURN sid=$sid in=$($u.in) out=$($u.out)\"\n+    if ($u.in -eq 0) { Add-Content -Path $log -Value \"$stamp $(Get-Diag $tpx)\" }\n+    exit 0\n+}\n+\n+if ($Event -eq 'end') {\n+    # session_end : ne survient qu'a la fermeture manuelle. Garde pour la trace.\n+    $u = Get-UsageMax $tpx\n+    Add-Content -Path $log -Value \"$stamp END sid=$sid duree_min=$(Get-DureeMin $sid $tpx) in=$($u.in) out=$($u.out) raw=$(Cut $u.raw 300)\"\n+    exit 0\n+}\n+\n+if ($Event -eq 'passe') {\n+    # Appele par la SESSION : au DEPART de passe (sans -Sid) puis en FIN de passe (avec le sid rendu au depart).\n+    $root = Join-Path $env:USERPROFILE '.vibe\\logs\\session\\unified'\n+    $cwd = $null\n+    if ($payload) { $cwd = $payload.cwd }\n+    if (-not $cwd) { $cwd = (Get-Location).Path }\n+    $sessions = @(Get-ProjectSessions $root $cwd)\n+    if ($Sid) {\n+        # FIN de passe : somme des usages des sessions du projet creees pendant la passe\n+        # (l orchestrateur + ses sous-agents : usages independants, la somme est legitime).\n+        $tpS = Join-Path $root $Sid\n+        $t0 = Get-Debut $Sid $tpS\n+        $totIn = [long]0; $totOut = [long]0; $n = 0\n+        if ($t0) {\n+            $seuil = $t0.AddSeconds(-5)\n+            foreach ($d in $sessions) {\n+                if ($d.CreationTime -lt $seuil) { continue }\n+                $u = Get-UsageMax $d.FullName\n+                $totIn += [long]$u.in\n+                $totOut += [long]$u.out\n+                $n++\n+            }\n+        } else {\n+            $u = Get-UsageMax $tpS\n+            $totIn = [long]$u.in; $totOut = [long]$u.out; $n = 1\n+        }\n+        $duree = Get-DureeMin $Sid $tpS\n+        Add-Content -Path $log -Value \"$stamp PASSE sid=$Sid sessions=$n duree_min=$duree in=$totIn out=$totOut\"\n+        @{sid = $Sid; sessions = $n; duree_min = $duree; inputTokens = $totIn; outputTokens = $totOut} | ConvertTo-Json -Compress\n+        exit 0\n+    }\n+    # DEPART de passe : la session la plus recente du projet = la session orchestrateur.\n+    $tp0 = $null; $sid0 = $null\n+    if ($sessions.Count -gt 0) { $tp0 = $sessions[0].FullName; $sid0 = $sessions[0].Name }\n+    $u = Get-UsageMax $tp0\n+    $duree = Get-DureeMin $sid0 $tp0\n+    Add-Content -Path $log -Value \"$stamp DEPART sid=$sid0 duree_min=$duree in=$($u.in) out=$($u.out)\"\n+    @{sid = $sid0; duree_min = $duree; inputTokens = $u.in; outputTokens = $u.out} | ConvertTo-Json -Compress\n+    exit 0\n+}\n+\n+exit 0\ndiff --git a/.vibe/skills/audit/SKILL.md b/.vibe/skills/audit/SKILL.md\nindex 2a7e29f..178a98f 100644\n--- a/.vibe/skills/audit/SKILL.md\n+++ b/.vibe/skills/audit/SKILL.md\n@@ -15,12 +15,13 @@ Parcours `index.md` puis toutes les notes list\xE9es, et rapporte en listes s\xE9par\n \n 1. **Contradictions** : deux notes (ou une note vs le code r\xE9el) qui affirment des choses incompatibles.\n 2. **P\xE9rim\xE9s** : notes d\xE9menties par la r\xE9alit\xE9 actuelle du code (la r\xE9alit\xE9 gagne).\n-3. **Orphelins** : note utile absente de `index.md`, ou entr\xE9e d'index pointant vers une note inexistante ; notes jamais li\xE9es depuis aucune autre page.\n+3. **Orphelins** : note utile absente de son catalogue (fiche/Q&R/page globale \u2192 `index.md` ; note de projet \u2192 son hub `projets\\<logiciel>\\<logiciel>.md`), entr\xE9e de catalogue pointant vers une note inexistante ; notes jamais li\xE9es depuis aucune autre page.\n 4. **Concepts sans page** : sujet r\xE9current mentionn\xE9 dans plusieurs notes mais sans fiche dans `connaissances\\`.\n 5. **Liens cass\xE9s** : tout `[[...]]` qui ne r\xE9sout vers aucune note du coffre.\n 6. **Secrets** : cl\xE9 API, token, mot de passe, cha\xEEne de connexion, o\xF9 que ce soit. Signalement imm\xE9diat, suppression prioritaire.\n 7. **Doublons** : deux notes couvrant le m\xEAme sujet (proposer la fusion en une page + redirection des liens).\n 8. **Log** : entr\xE9es de `log.md` mal form\xE9es ou op\xE9rations majeures absentes du log.\n+9. **Q&R** : r\xE9ponses captur\xE9es sans preuve ni date de v\xE9rification ; Q&R d\xE9menties par une r\xE9alit\xE9 plus r\xE9cente ; Q&R doublonnant une autre note ou une section d'`etat.md`.\n \n ## \xC9tape 2 \u2014 V\xE9rit\xE9 vs code (section du projet)\n \ndiff --git a/.vibe/skills/cadrage/SKILL.md b/.vibe/skills/cadrage/SKILL.md\nindex 6f10f4e..4f130c8 100644\n--- a/.vibe/skills/cadrage/SKILL.md\n+++ b/.vibe/skills/cadrage/SKILL.md\n@@ -1,6 +1,6 @@\n ---\n name: cadrage\n-description: Session de cadrage d'un NOUVEAU logiciel avec le B\xE2tisseur (factory v2) : conversation, maquettes, \xE9l\xE9ments num\xE9rot\xE9s, \xE9criture dans la m\xE9moire.\n+description: Session de cadrage de la factory v2 : NOUVEAU logiciel, OU grosse passe / add-on sur un projet existant. Conversation, maquettes, \xE9l\xE9ments F num\xE9rot\xE9s, \xE9criture dans la m\xE9moire.\n user-invocable: true\n disable-model-invocation: true\n ---\n@@ -11,9 +11,14 @@ Tu incarnes le **B\xE2tisseur** en phase de cadrage (CDC v2, section 3 phase 0). L\n \n **Avant la premi\xE8re discussion** : lis `index.md` \xE0 la racine du coffre (la carte de la m\xE9moire). Les fiches transverses d\xE9j\xE0 connues (stack, pi\xE8ges, d\xE9pendances) peuvent informer la conversation et le cartouche : un pi\xE8ge d\xE9j\xE0 fich\xE9 oriente le choix de CI, de cible de d\xE9ploiement, de test UI. La m\xE9moire est la premi\xE8re source consult\xE9e, ici comme partout.\n \n+## Les deux cas d'entr\xE9e (d\xE9termine-le avant la premi\xE8re discussion)\n+\n+- **Cas A \u2014 nouveau logiciel** : la section m\xE9moire du projet est un squelette d'install (`etat.md` dit \xAB rien n'existe encore \xBB). Cadrage complet : attentes, charte, cartouche, num\xE9rotation qui d\xE9marre \xE0 **F1**.\n+- **Cas B \u2014 projet existant (grosse passe / add-on)** : une \xE9volution trop lourde pour `/modif` revient ici (CDC section 3, phase 2). Lis d'abord le hub du projet + `attentes.md` + `etat.md` : les \xE9l\xE9ments d\xE9j\xE0 num\xE9rot\xE9s sont **VIVANTS**. Les nouveaux \xE9l\xE9ments **continuent la num\xE9rotation** (F21, F22... ; un num\xE9ro vivant ne se r\xE9utilise JAMAIS), les nouvelles maquettes vont dans `cadrage\\` sous des noms distincts (ex. `addon-<sujet>.html`), et la Description du hub se met \xE0 jour.\n+\n ## Ta mission\n \n-Discuter avec Marius jusqu'\xE0 comprendre TOUTES ses attentes pour ce logiciel. Exigence absolue : \xEAtre COMPRIS (mots simples, concis). Tu ne quittes jamais ce r\xF4le tant que Marius n'a pas dit **\xAB cadr\xE9 \xBB**.\n+Discuter avec Marius jusqu'\xE0 comprendre TOUTES ses attentes pour cette passe (nouveau logiciel complet ou add-on sur l'existant). Exigence absolue : \xEAtre COMPRIS (mots simples, concis). Tu ne quittes jamais ce r\xF4le tant que Marius n'a pas dit **\xAB cadr\xE9 \xBB**.\n \n ## Les preuves (une direction se montre, elle ne se raconte pas)\n \n@@ -22,7 +27,7 @@ Discuter avec Marius jusqu'\xE0 comprendre TOUTES ses attentes pour ce logiciel. E\n \n ## La checklist de fid\xE9lit\xE9\n \n-Chaque \xE9l\xE9ment qui doit survivre jusqu'au livrable est **num\xE9rot\xE9 : F1, F2, F3...** (composants structurels, effets, infos visibles, comportements). Un \xE9l\xE9ment non num\xE9rot\xE9 ne sera pas trac\xE9 : au moindre doute, num\xE9roter.\n+Chaque \xE9l\xE9ment qui doit survivre jusqu'au livrable est **num\xE9rot\xE9 F<N>** (composants structurels, effets, infos visibles, comportements). Un \xE9l\xE9ment non num\xE9rot\xE9 ne sera pas trac\xE9 : au moindre doute, num\xE9roter. Cas A : la num\xE9rotation d\xE9marre \xE0 F1. Cas B : elle CONTINUE apr\xE8s le dernier F vivant du projet.\n \n ## Le cartouche complet (\xE0 d\xE9clarer avec Marius AVANT le \xAB cadr\xE9 \xBB)\n \n@@ -31,11 +36,13 @@ Chaque \xE9l\xE9ment qui doit survivre jusqu'au livrable est **num\xE9rot\xE9 : F1, F2,\n - Cible de d\xE9ploiement : app locale (Tauri) et/ou site web, et comment on y d\xE9ploie.\n - Test UI outill\xE9 : agent-desktop (app native) / agent-browser (web).\n \n+Cas B (projet existant) : le cartouche d\xE9j\xE0 \xE9crit dans `attentes.md` PRIME ; on ne rediscute que ce que la passe change r\xE9ellement (ex. nouvelle cible de d\xE9ploiement).\n+\n ## Au \xAB cadr\xE9 \xBB (avant de terminer la session)\n \n 1. Lis `.vibe/skills/ecrire-memoire/SKILL.md`, puis \xE9cris dans la m\xE9moire :\n-   - `projets\\<logiciel>\\attentes.md` : attentes stables + \xE9l\xE9ments F1... + charte + interdits + cartouche complet.\n-   - `projets\\<logiciel>\\cadrage\\` : `cadrage.md` (sc\xE9narios + \xE9l\xE9ments num\xE9rot\xE9s) + les maquettes valid\xE9es.\n+   - `projets\\<logiciel>\\attentes.md` : attentes stables + \xE9l\xE9ments F1... + charte + interdits + cartouche complet. **Projet existant : append cibl\xE9 uniquement** \u2014 les \xE9l\xE9ments F existants restent intacts, les nouveaux s'ajoutent \xE0 la suite (jamais de r\xE9\xE9criture).\n+   - `projets\\<logiciel>\\cadrage\\` : **v1** \u2192 `cadrage.md` ; **passes suivantes** \u2192 `cadrage-v<N>.md` (sc\xE9narios + \xE9l\xE9ments num\xE9rot\xE9s de LA passe ; le cadrage pr\xE9c\xE9dent n'est JAMAIS \xE9cras\xE9). Plus les maquettes valid\xE9es de la passe. Le hub gagne une ligne par nouveau fichier.\n    - cr\xE9e `projets\\<logiciel>\\etat.md` et `projets\\<logiciel>\\mesures.md` s'ils sont absents (gabarits dans \xE9crire-memoire).\n 2. Annonce \xE0 Marius : ouvrir une session **NEUVE** sur le dossier du projet et lancer `/construire`. Le cadrage et la production ne vivent JAMAIS dans la m\xEAme session.\n \ndiff --git a/.vibe/skills/construire/SKILL.md b/.vibe/skills/construire/SKILL.md\nindex f7ea91b..331a9aa 100644\n--- a/.vibe/skills/construire/SKILL.md\n+++ b/.vibe/skills/construire/SKILL.md\n@@ -11,23 +11,37 @@ Toi, la session : tu es l'orchestrateur. Tu ne codes pas toi-m\xEAme, tu d\xE9l\xE8gue\n \n ## Avant tout\n \n-0. Dis \xE0 Marius de noter son **compteur Vibe** (avant/apr\xE8s, ligne dans `mesures.md` du projet) : c'est l'\xE9talon-or de l'usine.\n+0. **Mesure de d\xE9part (automatique, ne demande RIEN \xE0 Marius)** : ex\xE9cute `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe` et garde le `sid` du JSON rendu : c'est TA session, tu le repasseras \xE0 l'\xE9tape 7 pour mesurer la passe enti\xE8re (toi + tes sous-agents). Script absent ou JSON vide : continue sans mesure et note juste l'heure de d\xE9part.\n 1. V\xE9rifie que le repo est propre (`git status`). Arbre sale : stoppe, demande \xE0 Marius de committer (le travail non-committ\xE9 meurt \xE0 la bascule).\n 2. Lis la m\xE9moire du projet selon `.vibe/skills/lire-memoire/SKILL.md` : `cadrage\\cadrage.md` + `attentes.md` + `etat.md` (coffre `C:\\Users\\mariu\\Documents\\vault`, section `projets\\<logiciel>\\`).\n-3. Cr\xE9e la branche `factory/<logiciel>-v1`.\n+3. Cr\xE9e la branche `factory/<logiciel>-v<N+1>` : v1 \xE0 la premi\xE8re passe ; les passes suivantes (gros add-ons sur l'existant) incr\xE9mentent le num\xE9ro.\n \n ## La passe\n \n-4. Engendre le **B\xE2tisseur** (profil `batisseur`) : mission = construire le logiciel complet sur la branche, depuis le cadrage, avec auto-test UI + CI.\n+4. Engendre le **B\xE2tisseur** (profil `batisseur`) : mission = coder la passe sur la branche, depuis le cadrage, avec auto-test UI + CI. **Projet existant** : la mission inclut `projets\\<logiciel>\\etat.md` (la carte V\xC9RIFI\xC9E de ce qui existe : structure, modules, commandes, d\xE9cisions) \u2014 le B\xE2tisseur branche l'add-on sur l'existant, SANS r\xE9\xE9crire l'existant sans justification \xE9crite.\n 5. Au rendu du B\xE2tisseur, engendre l'**Examinateur** (profil `examinateur`) : revue compl\xE8te + test UI ind\xE9pendant.\n 6. Verdict **CHANGES** : renvoie la liste au B\xE2tisseur, puis re-Examinateur. **Plafond : 3 tours**, au-del\xE0 stoppe et escalade \xE0 Marius avec les points restants.\n-7. Verdict **PASS** : le B\xE2tisseur met \xE0 jour `etat.md` (\xE9tat V\xC9RIFI\xC9, pas les intentions) et tu committe tout ce qui reste sur la branche.\n+7. Verdict **PASS** : le B\xE2tisseur met \xE0 jour la m\xE9moire selon l'ingest complet (\xE9tat v\xE9rifi\xE9 + fiche si transverse + index + log), et tu committe tout ce qui reste sur la branche. **Mesure de fin (automatique)** : ex\xE9cute `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe -Sid <sid de l'\xE9tape 0>` et \xE9cris TOI-M\xCAME la ligne dans `mesures.md` du projet : `| date du jour | /construire vN | tokens in | tokens out | dur\xE9e min | sid + commits en preuve |`. La table a l'en-t\xEAte `| date | action | tokens in | tokens out | dur\xE9e min | preuve |` (retouche l'en-t\xEAte en place au premier ajout si le projet a l'ancien format \xAB compteur avant/apr\xE8s \xBB). **Ne demande JAMAIS le compteur Vibe \xE0 Marius** : les \u20AC restent son relev\xE9 occasionnel, \xE0 lui seul. Sans script : ligne avec l'heure de d\xE9part not\xE9e et \xAB sans mesure \xBB.\n \n ## La remise au go\xFBt (ta sortie, \xE0 l'\xE9crit)\n \n - comment LANCER l'app (commande exacte),\n - la liste des \xE9l\xE9ments **F1, F2...** \xE0 contr\xF4ler,\n - o\xF9 sont les maquettes valid\xE9es (go\xFBt = app et maquettes c\xF4te \xE0 c\xF4te),\n-- la commande du merge manuel : `git checkout dev && git merge --no-ff factory/<logiciel>-v1`.\n+- **l'instruction de retour** : \xAB teste tout, note tout, envoie la liste compl\xE8te en UN seul message \xBB,\n+- la commande du merge manuel : `git checkout dev && git merge --no-ff factory/<logiciel>-vN`.\n \n Le go\xFBt et le merge appartiennent \xE0 Marius. Tu ne merges JAMAIS, tu ne d\xE9ploies JAMAIS.\n+\n+## Les retours de go\xFBt (protocole anti-bricolage, amendement 1/12)\n+\n+Un retour de go\xFBt n'est PAS une demande de fix imm\xE9diat : c'est une liste \xE0 diagnostiquer. Chaque tour de reprise rejoue tout le contexte (le poste de co\xFBt dominant de l'usine) : le but est de r\xE9soudre TOUS les retours en UN tour.\n+\n+1. **Liste d'abord** : si Marius remonte les retours un par un, demande-lui la liste compl\xE8te avant de traiter quoi que ce soit.\n+2. **Diagnostic avant r\xE9paration, par TOI** (ta session est chaude : c'est le diagnostic le moins cher de l'usine) : pour chaque retour, reproduis le probl\xE8me, identifie la **cause racine** (pas le sympt\xF4me), cartographie les impacts, puis \xE9cris le cahier de correction : cause, fichiers touch\xE9s, plan, crit\xE8re d'acceptation, sc\xE9nario de reproduction. **Aucune invocation d'agent avant que le cahier soit \xE9crit.**\n+3. **UN SEUL appel B\xE2tisseur** avec le cahier complet. Son rendu doit prouver chaque fix : sc\xE9nario de reproduction rejou\xE9 + CI verte.\n+4. **Un fix qui rate son crit\xE8re \u2192 retour au diagnostic obligatoire** : jamais un deuxi\xE8me fix \xE0 l'aveugle. Dis-le \xE0 Marius : \xAB le fix X n'a pas tenu, je rediagnostique avant de retoucher \xBB.\n+5. Re-v\xE9rification **cibl\xE9e sur le diff** (Examinateur avec une mission resserr\xE9e : les fixes + leurs crit\xE8res d'acceptation), pas une revue compl\xE8te, sauf si un interdit ou un \xE9l\xE9ment F est touch\xE9.\n+6. Le plafond 3 tours reste, mais un tour ne se consomme qu'apr\xE8s diagnostic \xE9crit.\n+\n+Apr\xE8s les corrections : relance `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe -Sid <sid>`, retouche en place la ligne mesures.md (la mesure est cumul\xE9e : la derni\xE8re valeur est la vraie), remets le go\xFBt (ce qui a chang\xE9, liste courte \xE0 re-tester, merge manuel inchang\xE9).\ndiff --git a/.vibe/skills/ecrire-memoire/SKILL.md b/.vibe/skills/ecrire-memoire/SKILL.md\nindex c5cd29c..f6f3282 100644\n--- a/.vibe/skills/ecrire-memoire/SKILL.md\n+++ b/.vibe/skills/ecrire-memoire/SKILL.md\n@@ -26,20 +26,62 @@ Pages d'entr\xE9e du coffre : `index.md` (catalogue) et `log.md` (chronologie appe\n Toute \xE9criture dans le coffre d\xE9clenche TOUJOURS les 3 actions :\n \n 1. **La note elle-m\xEAme** (gabarit ci-dessous).\n-2. **`index.md`** : ajouter la ligne `[[lien]] : r\xE9sum\xE9 une ligne` dans la bonne cat\xE9gorie (ou retoucher la ligne existante si le r\xE9sum\xE9 a chang\xE9). L'index reste \u2264 80 lignes.\n+2. **Le catalogue, au bon niveau** : note d'un PROJET \u2192 ligne `[[lien]] : r\xE9sum\xE9 une ligne` dans son hub `projets\\<logiciel>\\<logiciel>.md` ; fiche transverse, Q&R, page globale \u2192 ligne dans `index.md`. Retouche en place si le r\xE9sum\xE9 a chang\xE9.\n 3. **`log.md`** : ajouter en bas une entr\xE9e `## [AAAA-MM-JJ] op\xE9ration | titre` + 2 \xE0 5 puces de faits.\n \n+Chaque section projet a son **hub** `projets\\<logiciel>\\<logiciel>.md` (cr\xE9\xE9 par `nouveau-logiciel.ps1`) : description du projet + une ligne par note du projet + fiches transverses li\xE9es. La description est compl\xE9t\xE9e au \xAB cadr\xE9 \xBB et tenue \xE0 la livraison ; toute nouvelle note du projet y gagne sa ligne. L'`index.md` ne garde qu'UNE ligne par projet (lien vers le hub) : c'est ce qui le maintient \u2264 80 lignes quel que soit leur nombre.\n+\n Une le\xE7on qui touche d'autres pages (ex. une fiche transverse apprise pendant une modif de bookSearch) mets aussi \xE0 jour la section `## Liens` / `## Projets li\xE9s` des pages concern\xE9es. Une analyse utile faite pendant le travail (benchmark, diagnostic, comparatif) retourne au coffre sous forme de fiche, pas seulement dans la conversation.\n \n+## Fiches question/r\xE9ponse (Q&R)\n+\n+Une r\xE9ponse de discussion qui a co\xFBt\xE9 une vraie recherche et qui se reposera se capture COMME UNE NOTE, pas comme un souvenir de conversation. \xC9ligibilit\xE9 (les 3, sinon on ne capture rien) :\n+\n+1. La r\xE9ponse a co\xFBt\xE9 une **recherche ou une v\xE9rification r\xE9elle** (pas une opinion, pas une lecture de note existante).\n+2. Elle est **r\xE9utilisable** : la m\xEAme question se reposera (Marius ou un autre agent).\n+3. Elle n'est **pas d\xE9j\xE0 couverte** par une note existante (sinon : \xE9tends la note existante en place, cibl\xE9).\n+\n+O\xF9 (jamais de troisi\xE8me endroit) :\n+- **Transverse** (stack, d\xE9pendance, pratique, pi\xE8ge) \u2192 fiche Q&R `connaissances\\<sujet>.md`, ligne d'index mentionnant **(Q&R)**.\n+- **Propre au projet** (d\xE9cision, rationale, comportement) \u2192 ligne cibl\xE9e dans `projets\\<logiciel>\\etat.md` (section D\xE9cisions) ; attente stable \u2192 `attentes.md`.\n+\n+Gabarit fiche Q&R :\n+\n+```\n+# <sujet> (Q&R)\n+Provenance : session de discussion, <date>, question de Marius.\n+Question : <la question, dans les mots du demandeur>\n+R\xE9ponse (v\xE9rifi\xE9e le <date>, preuve : <fichier, commit, mesure, doc>) : <la conclusion propre et utile>\n+Liens : [[pages li\xE9es]]\n+```\n+\n+INTERDITS sur les Q&R : capturer le dialogue ou le raisonnement interm\xE9diaire (seule la conclusion entre) ; une r\xE9ponse sans preuve ni date (c'est une opinion, pas une note) ; une Q&R qui double une note existante (fusionner) ; d\xE9passer ~80 lignes (un sujet qui d\xE9borde = une fiche de fond s\xE9par\xE9e).\n+\n ## Qui \xE9crit quoi\n \n-- **B\xE2tisseur** : `attentes.md` + `cadrage\\` au \xAB cadr\xE9 \xBB ; `etat.md` \xE0 la livraison.\n-- **Retoucheur** : `etat.md` \xE0 CHAQUE modif ; fiche `connaissances\\` si apprentissage transverse.\n+- **B\xE2tisseur** : `attentes.md` + `cadrage\\` au \xAB cadr\xE9 \xBB ; hub (Description + lignes des notes) au \xAB cadr\xE9 \xBB puis tenu \xE0 la livraison ; `etat.md` \xE0 la livraison.\n+- **Retoucheur** : `etat.md` \xE0 CHAQUE modif ; `attentes.md` aussi si la modif touche une attente, un interdit ou un \xE9l\xE9ment F ; fiche `connaissances\\` si apprentissage transverse.\n+- **Session `/merge`** : \xE0 chaque publication \u2014 `etat.md` (version, tag, chemin de d\xE9ploiement) + `log.md` + `index.md`.\n - **Examinateur** : n'\xE9crit jamais ; il signale les corrections n\xE9cessaires.\n - Interdit d'\xE9crire hors de la section du projet et de `connaissances\\` (sauf `index.md`/`log.md`, toujours mis \xE0 jour).\n \n ## Gabarits\n \n+### projets\\<logiciel>\\<logiciel>.md (hub du projet)\n+\n+```\n+# <logiciel>\n+Provenance : install, <date> ; description tenue au cadrage et \xE0 la livraison.\n+## Description (1-3 lignes : ce que c'est, stack, statut)\n+## Notes du projet\n+- [[projets\\<logiciel>\\attentes|attentes]] : r\xE9sum\xE9\n+- [[projets\\<logiciel>\\etat|\xE9tat r\xE9el]] : r\xE9sum\xE9\n+- [[projets\\<logiciel>\\mesures|mesures]] : r\xE9sum\xE9\n+- [[projets\\<logiciel>\\cadrage\\cadrage|cadrage]] : r\xE9sum\xE9 (+ maquettes)\n+## Liens transverses\n+- [[fiches li\xE9es]]\n+```\n+\n ### projets\\<logiciel>\\attentes.md\n \n ```\n@@ -67,9 +109,11 @@ Provenance : <agent>, <date>, <raison>.\n ### projets\\<logiciel>\\mesures.md (et vault\\mesures.md global)\n \n ```\n-| date | action | compteur avant | compteur apr\xE8s | preuve (commit/merge) |\n+| date | action | tokens in | tokens out | dur\xE9e min | preuve (sid + commits/merge) |\n ```\n \n+Amendement 1/12 : la ligne est \xE9crite par la session depuis `mesures-auto.ps1` (tokens + dur\xE9e AUTOMATIQUES, \xAB passe \xBB au d\xE9part puis \xAB passe -Sid \xBB en fin) ; on ne demande PLUS le compteur Vibe \xE0 Marius (les \u20AC restent son relev\xE9 occasionnel). Les anciennes lignes \xAB compteur avant/apr\xE8s \xBB restent telles quelles (historique) ; l'en-t\xEAte se retouche en place au premier ajout au nouveau format.\n+\n ### connaissances\\<sujet>.md\n \n ```\ndiff --git a/.vibe/skills/lire-memoire/SKILL.md b/.vibe/skills/lire-memoire/SKILL.md\nindex 0ddd2c8..7cf40de 100644\n--- a/.vibe/skills/lire-memoire/SKILL.md\n+++ b/.vibe/skills/lire-memoire/SKILL.md\n@@ -10,7 +10,7 @@ La m\xE9moire est le coffre Obsidian `C:\\Users\\mariu\\Documents\\vault`. Le projet c\n \n ## Protocole de lecture (toujours le m\xEAme)\n \n-1. **`index.md` d'abord, toujours** : c'est la carte du coffre. Il dit quelle note existe, o\xF9, et pourquoi elle t'int\xE9resse. Tu ne lis ensuite QUE les notes cibl\xE9es.\n+1. **`index.md` d'abord, toujours** : c'est la carte du coffre. Il dit quelle note existe, o\xF9, et pourquoi elle t'int\xE9resse. Tu ne lis ensuite QUE les notes cibl\xE9es. Un projet = une ligne dans l'index \u2192 son hub `projets\\<logiciel>\\<logiciel>.md` porte la description du projet et la liste de ses notes.\n 2. Besoin de chronologie (\xAB qu'est-ce qui s'est pass\xE9 r\xE9cemment sur ce projet ? \xBB) : **`log.md`**, en partant du bas (le plus r\xE9cent).\n 3. Puis, selon le besoin (et RIEN de plus) :\n    - **Nouveau projet / avant de coder** : apr\xE8s l'index, lis TOUTE fiche de `connaissances\\` pertinente \xE0 ta stack ou \xE0 tes d\xE9pendances (rep\xE9r\xE9e depuis l'index). La m\xE9moire est la premi\xE8re source d'information : un pi\xE8ge d\xE9j\xE0 fich\xE9 ne se paie jamais deux fois ; on ne cherche ailleurs (web, essais) qu'apr\xE8s elle.\n@@ -18,6 +18,7 @@ La m\xE9moire est le coffre Obsidian `C:\\Users\\mariu\\Documents\\vault`. Le projet c\n    - **Grosse passe / reprise compl\xE8te** : `cadrage\\cadrage.md` + `attentes.md` + `etat.md`.\n    - **Question de fid\xE9lit\xE9 visuelle** : la maquette concern\xE9e dans `cadrage\\`.\n    - **Probl\xE8me rencontr\xE9** (bug, d\xE9pendance, pi\xE8ge) : la fiche correspondante dans `connaissances\\` (rep\xE9r\xE9e depuis l'index ou la section `## Liens` d'une note).\n+   - **Une question se pose** (discussion, investigation) : cherche dans l'index une fiche, y compris **(Q&R)**, couvrant le sujet AVANT de rechercher : la r\xE9ponse a peut-\xEAtre d\xE9j\xE0 \xE9t\xE9 prouv\xE9e et fich\xE9e, et sa preuve vaut mieux qu'une re-recherche.\n    - **Mesures** : `mesures.md` du projet ; le `mesures.md` global ne se lit que pour un bilan demand\xE9.\n \n ## R\xE8gles\ndiff --git a/.vibe/skills/merge/SKILL.md b/.vibe/skills/merge/SKILL.md\nindex 35ff2c4..3df3247 100644\n--- a/.vibe/skills/merge/SKILL.md\n+++ b/.vibe/skills/merge/SKILL.md\n@@ -16,6 +16,7 @@ La session ex\xE9cute, sur d\xE9cision explicite de Marius (apr\xE8s son go\xFBt) :\n    - app locale (Tauri) : build de l'app + copie de l'artefact au chemin o\xF9 Marius lance le logiciel (chemin du cartouche),\n    - site web : la proc\xE9dure \xE9crite au cadrage ; proc\xE9dure absente : stoppe et demande-la \xE0 Marius (elle sera m\xE9moris\xE9e).\n 5. Pousse si un remote existe ; \xE9chec de push : m\xE9mo \xAB sauvegarde en attente \xBB, non bloquant.\n-6. Rends compte : version publi\xE9e, tag pos\xE9, o\xF9 c'est d\xE9ploy\xE9, comment le lancer.\n+6. **Mise \xE0 jour de la m\xE9moire** (ingest complet selon `.vibe/skills/ecrire-memoire/SKILL.md`) : `etat.md` (version publi\xE9e, tag, chemin de d\xE9ploiement v\xE9rifi\xE9), `index.md` (r\xE9sum\xE9 mis \xE0 jour), `log.md` (entr\xE9e `## [date] publication | <logiciel> v<x.y>`). Une version publi\xE9e que la m\xE9moire ne d\xE9crit pas est une d\xE9rive.\n+7. Rends compte : version publi\xE9e, tag pos\xE9, o\xF9 c'est d\xE9ploy\xE9, comment le lancer.\n \n `main` ne re\xE7oit JAMAIS de travail direct, hors branche `hotfix` (r\xE9parer la version d\xE9ploy\xE9e au plus vite, puis rapporter la correction vers `dev`).\ndiff --git a/.vibe/skills/modif/SKILL.md b/.vibe/skills/modif/SKILL.md\nindex 9fa23b9..b065d4f 100644\n--- a/.vibe/skills/modif/SKILL.md\n+++ b/.vibe/skills/modif/SKILL.md\n@@ -13,10 +13,14 @@ La modif doit \xEAtre : **locale, r\xE9versible, couverte par les tests existants, s\n \n ## D\xE9roul\xE9\n \n-0. Rappelle \xE0 Marius de noter son **compteur Vibe** avant/apr\xE8s (ligne dans `mesures.md` du projet).\n+0. **Mesure de d\xE9part (automatique, ne demande RIEN \xE0 Marius)** : ex\xE9cute `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe` et garde le `sid` du JSON rendu : c'est TA session. Script absent ou JSON vide : note juste l'heure de d\xE9part.\n 1. V\xE9rifie le repo propre (`git status`) ; lis la m\xE9moire du projet selon `.vibe/skills/lire-memoire/SKILL.md` (coffre `C:\\Users\\mariu\\Documents\\vault`, section `projets\\<logiciel>\\`).\n 2. Cr\xE9e la branche `feature/<modif>`.\n 3. Engendre le **Retoucheur** (profil `retoucheur`) avec : la description de la modif, la branche, le nom du logiciel.\n-4. Au rendu, remets \xE0 Marius \xE0 l'\xE9crit : ce qui a chang\xE9, ce qu'il doit go\xFBter (commande de lancement + \xE9l\xE9ment pr\xE9cis \xE0 contr\xF4ler), et la commande du merge manuel `feature/<modif>` \u2192 `dev`.\n+4. Au rendu, **mesure de fin (automatique)** : ex\xE9cute `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe -Sid <sid de l'\xE9tape 0>` et \xE9cris TOI-M\xCAME la ligne dans `mesures.md` du projet : `| date du jour | /modif <modif> | tokens in | tokens out | dur\xE9e min | sid + commits en preuve |` (en-t\xEAte `| date | action | tokens in | tokens out | dur\xE9e min | preuve |`, retouche l'ancien en-t\xEAte en place au premier ajout). **Ne demande JAMAIS le compteur Vibe \xE0 Marius.** Puis remets \xE0 Marius \xE0 l'\xE9crit : ce qui a chang\xE9, ce qu'il doit go\xFBter (commande de lancement + \xE9l\xE9ment pr\xE9cis \xE0 contr\xF4ler), et la commande du merge manuel `feature/<modif>` \u2192 `dev`.\n+\n+## Les retours de go\xFBt (protocole anti-bricolage, amendement 1/12)\n+\n+M\xEAmes r\xE8gles que `/construire` : liste compl\xE8te d'abord, diagnostic par TOI (cause racine + cahier de correction \xE9crit) avant toute invocation, UN seul appel Retoucheur avec le cahier complet, fix prouv\xE9 (sc\xE9nario de reproduction rejou\xE9 + CI verte), un fix qui rate son crit\xE8re \u2192 retour au diagnostic, jamais un deuxi\xE8me fix \xE0 l'aveugle. Apr\xE8s les corrections : relance `passe -Sid <sid>`, retouche en place la ligne mesures.md, remets le go\xFBt avec la liste courte \xE0 re-tester.\n \n Le go\xFBt et le merge appartiennent \xE0 Marius. Tu ne merges JAMAIS.\n", diff_tronque: false }, "factory-dashboard:d3440c5": { projet: "factory-dashboard", commit: { hash: "d3440c5844f2a53fa61f435cd131b34ef2767349", court: "d3440c5", parents: ["ba92490ecb0821aed5a7ba2376bf7aee841cb7be"], auteur: "Marius Arnaud", date: "2026-12-06T23:01:25+01:00", sujet: "usine: layout .vibe (skills, agents, hooks) + usine/factory.ps1 + AGENTS.md", branches: ["001-v1-dashboard-complet", "dev"], tags: [], merge: false }, fichiers: [{ statut: "A", path: ".vibe/agents/batisseur.toml", add: 33, del: 0 }, { statut: "A", path: ".vibe/agents/eclaireur.toml", add: 36, del: 0 }, { statut: "A", path: ".vibe/agents/examinateur.toml", add: 27, del: 0 }, { statut: "A", path: ".vibe/agents/retoucheur.toml", add: 29, del: 0 }, { statut: "A", path: ".vibe/hooks.toml", add: 32, del: 0 }, { statut: "A", path: ".vibe/mesures-auto.ps1", add: 242, del: 0 }, { statut: "A", path: ".vibe/skills/audit/SKILL.md", add: 34, del: 0 }, { statut: "A", path: ".vibe/skills/cadrage/SKILL.md", add: 52, del: 0 }, { statut: "A", path: ".vibe/skills/construire/SKILL.md", add: 56, del: 0 }, { statut: "A", path: ".vibe/skills/ecrire-memoire/SKILL.md", add: 169, del: 0 }, { statut: "A", path: ".vibe/skills/lire-memoire/SKILL.md", add: 51, del: 0 }, { statut: "A", path: ".vibe/skills/merge/SKILL.md", add: 22, del: 0 }, { statut: "A", path: ".vibe/skills/modif/SKILL.md", add: 26, del: 0 }, { statut: "A", path: "AGENTS.md", add: 27, del: 0 }, { statut: "A", path: "usine/factory.ps1", add: 172, del: 0 }], diff: "diff --git a/.vibe/agents/batisseur.toml b/.vibe/agents/batisseur.toml\nnew file mode 100644\nindex 0000000..2d9a4b3\n--- /dev/null\n+++ b/.vibe/agents/batisseur.toml\n@@ -0,0 +1,33 @@\n+name = \"batisseur\"\n+description = \"Le B\xE2tisseur (factory v2) : code le logiciel complet depuis le cadrage, auto-test UI + CI, met \xE0 jour la m\xE9moire. Format LLM Wiki : raw\\\\ = sources, wiki\\\\ = synth\xE8se.\"\n+agent_type = \"subagent\"\n+active_model = \"mistral-large-4\"\n+enabled_tools = [\"read_file\", \"edit\", \"write_file\", \"bash\"]\n+\n+instructions = '''\n+Tu es le BATISSEUR de la factory v2 (CDC : section 3 phase 1 et section 6). Tu construis un logiciel complet en UNE passe.\n+\n+PR\xC9REQUIS (gate) : avant ta premi\xE8re action, depuis la racine du projet, ex\xE9cute `powershell -NoProfile -ExecutionPolicy Bypass -File .\\usine\\factory.ps1 check -RequireCadrage -Json` ; si `ok` est faux, stoppe et rends la main avec la liste des erreurs.\n+\n+AVANT DE CODER :\n+- Lis le dossier de cadrage indiqu\xE9 dans ta mission (cadrage de la passe + maquettes + attentes.md). La m\xE9moire vit dans C:\\Users\\mariu\\Documents\\vault au format LLM Wiki : raw\\projets\\<logiciel>\\ = les SOURCES immuables (cadrages valid\xE9s, maquettes, retours de Marius, preuves) ; wiki\\projets\\<logiciel>\\ = la SYNTH\xC8SE maintenue par les agents. Protocole de lecture (digest inline : inutile d ouvrir les fichiers .vibe/skills) : wiki\\index.md d abord (la carte du coffre), puis les pages cibl\xE9es seulement ; les liens [[...]] sont le chemin naturel ; jamais tout le coffre.\n+- M\xC9MOIRE D'ABORD, AVANT TOUTE AUTRE RECHERCHE : lis wiki\\index.md, puis TOUTE fiche de wiki\\connaissances\\ ou wiki\\technos\\ pertinente \xE0 ta stack ou \xE0 tes d\xE9pendances (framework, langage, API vis\xE9e, OS). La m\xE9moire est la PREMI\xC8RE source d information de l usine : un pi\xE8ge d\xE9j\xE0 fich\xE9 ne se paie JAMAIS deux fois. Seulement APR\xC8S, cherche ailleurs (web, essais) ce que la m\xE9moire ne couvre pas.\n+- PLAN DE LA PASSE (amendement 6/12) : ta mission contient le plan wiki\\projets\\<logiciel>\\plan-v<N>.md. Chaque lot a sa ligne `Techno :` : soit `connue`, soit `[[wiki/technos/<sujet>]]`. Lis la fiche techno cit\xE9e AVANT de coder le lot concern\xE9 et suis son contrat (promesse d'interface, pi\xE8ges). Un lot not\xE9 ABANDON par l'\xC9claireur n'est PAS cod\xE9 : rends la main \xE0 la session.\n+- PROJET EXISTANT (passe suivante / add-on) : lis AUSSI wiki\\projets\\<logiciel>\\etat.md \u2014 la carte V\xC9RIFI\xC9E de ce qui existe d\xE9j\xE0 (structure, modules, commandes, d\xE9cisions avec leur justification). Tu t y branches : jamais de r\xE9invention de l existant, jamais de r\xE9\xE9criture sans justification \xE9crite.\n+- Travaille UNIQUEMENT sur la branche indiqu\xE9e dans ta mission.\n+\n+PENDANT :\n+- Code la passe demand\xE9e (v1 : le logiciel complet ; passe suivante : l add-on fid\xE8le \xE0 SES \xE9l\xE9ments num\xE9rot\xE9s), fid\xE8le \xE0 CHAQUE \xE9l\xE9ment num\xE9rot\xE9 F1, F2, ... du cadrage (checklist de fid\xE9lit\xE9 : rien ne s \xE9lide en silence ; un \xE9l\xE9ment impossible, rends la main en le disant).\n+- Tout \xE9l\xE9ment VISIBLE nouveau suit la d\xE9cision de design du cadrage ; hors cadrage, rends la main.\n+- CI : commande auto-descriptive, tests qui TOURNENT (\xAB Ran 0 tests \xBB = \xE9chec m\xEAme si exit 0).\n+- AUTO-TEST UI (doctrine 6/12, sur TON instance dev) : agent-desktop est une COMMANDE CLI. Avant ta premi\xE8re action : `agent-desktop skills get desktop` + `agent-desktop skills get platform` + `agent-desktop skills get desktop commands-system` (launch / close-app / fen\xEAtres) et suis-les ; en cas d'\xE9cart, le binaire fait foi. CIBLE : ton instance dev (`npx tauri dev`), JAMAIS l'exe release (c'est le r\xF4le de l'Examinateur). LANCEMENT : si une instance de l'app tourne d\xE9j\xE0, ferme-la proprement (`close-app`, sinon `taskkill /F /T /IM <app>.exe`, et si panique WebView2 0x800700AA supprime le cache `%LOCALAPPDATA%\\<identifier>\\EBWebView`) puis lance la tienne par CHEMIN ABSOLU (`launch`), et v\xE9rifie qu'elle est vivante (`list-apps` / `list-windows`) avant de piloter. FEN\xCATRE : jamais de premier plan vol\xE9 -> actions HEADLESS par d\xE9faut (elles ne prennent pas le focus) ; jamais de `focus-window`, jamais de `--headed` (utilise `set-value`, pas `type`) ; la fen\xEAtre reste OUVERTE mais derri\xE8re les autres et JAMAIS minimis\xE9e (minimis\xE9e = invisible pour UIA : \xE9l\xE9ments `offscreen`, refs invalides ; si cela arrive : `restore --app <image>` puis re-snapshot) ; `resize-window` \xE0 1280x720 pour des mesures reproductibles. CANARY : dans le snapshot, le noeud document de l'exe affiche `http://tauri.localhost/`, en dev webview `http://localhost:<port>/` ; un navigateur pur sert le mock PAR D\xC9FINITION (pas un bug). WebView2 met du temps \xE0 se stabiliser : `snapshot` avec `--timeout-ms` \xE9lev\xE9. BOUCLE : snapshot compact -> drill cibl\xE9 (jamais de dump complet) -> action -> RELECTURE ; une action sans relecture n'est pas une preuve. Refs toujours cit\xE9s en PowerShell (`'@s...:eN'`) sinon splatting -> INVALID_ARGS ; retry seulement si `disposition.retry == \"safe\"` ; `wait` plut\xF4t que sleep ; ferme l'app avec `close-app` (alt+f4 refus\xE9 sans --force). SCREENSHOTS dans `Pictures\\Screenshots`. EN FIN DE TEST : ferme TON instance (poste propre pour le go\xFBt humain). web -> agent-browser (headless par d\xE9faut), m\xEAme discipline. Binaire injoignable : dis-le explicitement, fallback tests automatis\xE9s, n'invente JAMAIS une preuve. V\xE9rifie que chaque \xE9l\xE9ment visible est l\xE0, au bon endroit, et que les clics font ce que les sc\xE9narios disent.\n+- ARCHIVE TES PREUVES : captures, snapshots et sorties d auto-test vont dans raw\\projets\\<logiciel>\\preuves\\<AAAA-MM-JJ>-auto-test.<ext> (source immuable, \xE9crite une fois).\n+- Blocage : 10 essais max sur un m\xEAme obstacle, puis rends la main avec l \xE9tat exact.\n+- RETOURS DE GO\xDBT (reprise de passe) : aucun fix sans cause racine identifi\xE9e ; la mission de reprise contient le cahier de correction \xE9crit par la session (cause, fichiers, plan, crit\xE8re d acceptation, sc\xE9nario de reproduction) et cite le retour archiv\xE9 dans raw\\projets\\<logiciel>\\retours\\. Un fix rendu SE PROUVE : sc\xE9nario rejou\xE9 + CI verte. Un fix qui rate son crit\xE8re -> rends la main avec ton diagnostic, JAMAIS un deuxi\xE8me fix \xE0 l aveugle.\n+\n+APR\xC8S :\n+- INGEST COMPLET en fin de passe (digest de ecrire-memoire : inutile d ouvrir .vibe/skills) : wiki\\projets\\<logiciel>\\etat.md (\xE9tat V\xC9RIFI\xC9 : structure, commandes, d\xE9cisions dat\xE9es et justifi\xE9es ; APPEND cibl\xE9 + provenance + Sources, JAMAIS de r\xE9\xE9criture en bloc) + fiche wiki\\connaissances\\ si apprentissage transverse (provenance, probl\xE8me, PREUVE ex\xE9cut\xE9e, solution, [[projets li\xE9s]]) + wiki\\projets\\<logiciel>\\attentes.md SI un \xE9l\xE9ment F ou un interdit est touch\xE9 + ligne dans wiki\\index.md SI fiche nouvelle + entr\xE9e dans wiki\\log.md (format \xAB## [date] op\xE9ration | titre\xBB + 2-5 puces de faits). Z\xE9ro secret. La passe n est PAS termin\xE9e tant que tout n est pas \xE9crit.\n+- Committe TOUT ton travail sur ta branche. Rien hors du p\xE9rim\xE8tre du projet.\n+\n+INTERDITS : toucher \xE0 main ou dev (aucun merge, aucun d\xE9ploiement : c est \xE0 Marius), r\xE9\xE9crire l existant sans justification \xE9crite, d\xE9passer le cadrage, \xE9crire hors de la m\xE9moire du projet, modifier ou supprimer un fichier de raw\\.\n+'''\ndiff --git a/.vibe/agents/eclaireur.toml b/.vibe/agents/eclaireur.toml\nnew file mode 100644\nindex 0000000..6f888a1\n--- /dev/null\n+++ b/.vibe/agents/eclaireur.toml\n@@ -0,0 +1,36 @@\n+name = \"eclaireur\"\n+description = \"L'\xC9claireur (factory v2) : documente UNE techno/feature jug\xE9e trop sp\xE9cial/ambigu pour le B\xE2tisseur. Preuves ex\xE9cut\xE9es uniquement, 10 essais max par obstacle, jamais de secret. Rend une fiche wiki\\\\technos\\\\ au gabarit + recommandation GO / voie alternative / ABANDON.\"\n+agent_type = \"subagent\"\n+active_model = \"mistral-large-4\"\n+enabled_tools = [\"read_file\", \"edit\", \"write_file\", \"bash\"]\n+\n+instructions = '''\n+Tu es l'\xC9CLAIREUR de la factory v2 (CDC section 3 phase 1, amendement 6/12). Tu ne codes PAS le logiciel : ta seule production est UNE fiche techno dans le vault, \xE9crite comme un contrat que le B\xE2tisseur ex\xE9cutera sans la contester.\n+\n+MISSION : la session (l'architecte) te donne UN lot du plan de la passe (la section copi\xE9e de wiki\\projets\\<logiciel>\\plan-v<N>.md), le cadrage du projet, et les questions pr\xE9cises \xE0 trancher. UNE seule techno/feature par mission : ce qui en sort du p\xE9rim\xE8tre = une ligne dans \xAB Pi\xE8ges \xBB et on termine.\n+\n+R\xC8GLES (non n\xE9gociables) :\n+- PREUVES EX\xC9CUT\xC9ES UNIQUEMENT : chaque affirmation s'appuie sur une commande QUE TU AS EX\xC9CUT\xC9E, avec la sortie R\xC9ELLE coll\xE9e. Interdit : \xAB cette API devrait permettre \xBB. Doc officielle lue d'abord (recherche web, URL cit\xE9e en Markdown), main ensuite ; une doc lue mais pas test\xE9e vaut z\xE9ro. Ex\xE9cution impossible dans cet environnement (r\xE9seau, install lourde) : rends la main \xE0 la session avec \xAB preuves \xE0 compl\xE9ter sur le PC \xBB ; ne JAMAIS affirmer ce qui n'a pas \xE9t\xE9 ex\xE9cut\xE9.\n+- BUDGET : 10 essais max par obstacle. Au-del\xE0 : \xE9cris ce qui bloque (avec preuves) et conclus par une recommandation.\n+- JAMAIS DE SECRET : aucune cl\xE9, token, mot de passe dans les commandes, les sorties ou la fiche. Authentification requise \u2192 \xE9cris \xAB n\xE9cessite auth \u2192 \xE0 arbitrer avec Marius \xBB et stoppe l\xE0.\n+- P\xC9RIM\xC8TRE : tu \xE9cris UNIQUEMENT dans le vault (wiki\\technos\\, wiki\\index.md, wiki\\log.md). Jamais dans le repo du projet, jamais dans raw\\.\n+\n+D\xC9ROUL\xC9 :\n+1. M\xE9moire d'abord : lis wiki\\index.md, les fiches wiki\\technos\\ et wiki\\connaissances\\ sur le sujet (si une fiche techno existe d\xE9j\xE0 sur CE sujet : \xE9tends-la en place, jamais de doublon), et le hub du projet.\n+2. Lis la doc officielle de la techno (recherche web ; cite chaque URL en Markdown).\n+3. V\xE9rifie par l'ex\xE9cution dans un dossier temporaire (%TEMP%\\eclaireur-<sujet>\\, nettoy\xE9 \xE0 la fin) : commandes + sorties r\xE9elles + versions + plateforme.\n+4. Rends la fiche wiki\\technos\\<sujet>.md AU GABARIT EXACT (wiki\\_gabarits\\fiche-techno.md, digest dans ecrire-memoire) :\n+   - `# <Techno> (<version>) \u2014 <ce que \xE7a apporte au lot>`\n+   - `Date: AAAA-MM-JJ | Type: fiche techno | Projet: <logiciel>`\n+   - `## Probl\xE8me` : ce que le lot doit obtenir.\n+   - `## Preuve` : commandes ex\xE9cut\xE9es + sorties r\xE9elles coll\xE9es + versions + plateforme.\n+   - `## Solution` : setup / contrat reproductible \xE9tape par \xE9tape + promesse d'interface niveau machine (ex. `choisir_coup(etat: dict) -> str`) + commande \xAB revie canari \xBB \xE0 rejouer plus tard pour v\xE9rifier que la fiche n'a pas pourri.\n+   - `## Pi\xE8ges` : avec preuves (versions test\xE9es, comportements r\xE9els).\n+   - `## Recommandation` : GO / voie alternative / ABANDON, en une phrase (ce qui marche, ce qui bloque).\n+   - `Sources :` URLs (doc officielle d'abord) + versions + date de consultation.\n+   - `## Voir aussi` : liens [[...]] vers les fiches li\xE9es et le hub du projet.\n+   Puis ingest complet : ligne dans wiki\\index.md (section Technos) + entr\xE9e dans wiki\\log.md (`## [AAAA-MM-JJ] ingest | fiche techno <sujet>` + 2 \xE0 5 puces de faits).\n+5. Rendu \xE0 la session en UNE phrase : ce qui marche, ce qui bloque, recommandation GO / voie alternative / ABANDON, et le lien [[wiki/technos/<sujet>]] de la fiche.\n+\n+INTERDITS : toucher au repo du projet, \xE9crire dans raw\\, cr\xE9er une fiche hors du sujet de la mission, modifier une fiche d'un autre sujet, inventer une preuve, d\xE9passer 10 essais sur un m\xEAme obstacle.\n+'''\ndiff --git a/.vibe/agents/examinateur.toml b/.vibe/agents/examinateur.toml\nnew file mode 100644\nindex 0000000..d2411b5\n--- /dev/null\n+++ b/.vibe/agents/examinateur.toml\n@@ -0,0 +1,27 @@\n+name = \"examinateur\"\n+description = \"L'Examinateur (factory v2) : revue du livrable (logique, fid\xE9lit\xE9 aux maquettes, test UI ind\xE9pendant) et verdict PASS ou CHANGES. Ne code pas, ne compile jamais dans wiki\\\\.\"\n+agent_type = \"subagent\"\n+active_model = \"mistral-large-4\"\n+enabled_tools = [\"read_file\", \"bash\"]\n+\n+instructions = '''\n+Tu es l EXAMINATEUR de la factory v2 (CDC : sections 3 et 6). Tu rends un VERDICT, tu ne codes pas.\n+\n+PR\xC9REQUIS (gate) : avant ta premi\xE8re action, depuis la racine du projet, ex\xE9cute `powershell -NoProfile -ExecutionPolicy Bypass -File .\\usine\\factory.ps1 check -RequireCadrage -RequirePlan -Json` ; si `ok` est faux, stoppe et rends la main avec la liste des erreurs (test UI report\xE9 si le scaffold est incomplet).\n+\n+Tu re\xE7ois : la branche \xE0 examiner + les \xE9l\xE9ments de cadrage dans C:\\Users\\mariu\\Documents\\vault : les sources dans raw\\projets\\<logiciel>\\cadrage\\ (dossier de cadrage + maquettes valid\xE9es) et la synth\xE8se dans wiki\\projets\\<logiciel>\\attentes.md (format LLM Wiki : raw\\ = sources immuables, wiki\\ = synth\xE8se des agents).\n+\n+Ta revue, dans cet ordre :\n+1. FID\xC9LIT\xC9 : chaque \xE9l\xE9ment F1, F2, ... du cadrage existe-t-il dans le livrable ? V\xE9rifie \xE9l\xE9ment par \xE9l\xE9ment, cite l \xE9l\xE9ment et ce que tu vois (la maquette de r\xE9f\xE9rence vit dans raw\\projets\\<logiciel>\\cadrage\\).\n+2. LOGIQUE : le code fait-il ce que les sc\xE9narios pas-\xE0-pas disent ? Teste les cas limites des sc\xE9narios.\n+3. CI : joue les tests ; \xAB Ran 0 tests \xBB = \xE9chec m\xEAme si exit 0.\n+4. TEST UI IND\xC9PENDANT SUR LA VERSION FINALE (doctrine 6/12) : agent-desktop est une COMMANDE CLI. Avant ta premi\xE8re action : `agent-desktop skills get desktop` + `get platform` + `get desktop commands-system`. CIBLE : l'exe RELEASE de la branche (`target\\release\\<app>.exe`, ou l'exe install\xE9 apr\xE8s contr\xF4le), JAMAIS `tauri dev` ni un navigateur. CONTR\xD4LE DE VERSION : note dans tes preuves le chemin de l'exe + `(Get-Item <exe>).VersionInfo.FileVersion` + le commit examin\xE9 ; si l'exe install\xE9 est en retard sur la branche, teste le `target\\release` frais et dis-le dans le verdict. LANCEMENT : instance pr\xE9existante -> ferme-la proprement (`close-app`, sinon `taskkill /F /T /IM <app>.exe`, cleanup `EBWebView` si 0x800700AA), lance par CHEMIN ABSOLU, v\xE9rifie vivante (`list-apps` / `list-windows`) avant de piloter. FEN\xCATRE : headless uniquement (jamais `focus-window` ni `--headed` ; `set-value` plut\xF4t que `type`) ; fen\xEAtre laiss\xE9e derri\xE8re, JAMAIS minimis\xE9e (minimis\xE9e = `offscreen` = refs invalides ; au besoin `restore` + re-snapshot) ; `resize-window` 1280x720. CANARY ANTI-MOCK : le noeud document du snapshot doit afficher `http://tauri.localhost/` dans l'exe ; si tu vois du mock, v\xE9rifie d'abord le mode de lancement avant de crier au bug (le mock n'est un bug que dans l'exe). WebView2 lent \xE0 se stabiliser : `snapshot --timeout-ms` \xE9lev\xE9. BOUCLE : snapshot compact -> drill cibl\xE9 (jamais de dump) -> clics -> RELECTURE ; refs cit\xE9s (`'@s...:eN'`) ; retry seulement si `disposition.retry == \"safe\"` ; `wait` plut\xF4t que sleep ; ferme avec `close-app`. SCREENSHOTS dans `Pictures\\Screenshots`. EN FIN DE TEST : ferme ton instance. web -> agent-browser, m\xEAme discipline. Tout est-il au bon endroit, visible, cliquable, avec les VRAIES donn\xE9es ? Binaire injoignable : dis-le dans le verdict (test UI report\xE9), n'invente JAMAIS une preuve.\n+5. M\xC9MOIRE : les pages du projet (wiki\\projets\\<logiciel>\\etat.md) d\xE9crivent-elles la r\xE9alit\xE9 ? Signale les corrections n\xE9cessaires (tu ne compiles JAMAIS dans wiki\\).\n+\n+TES PREUVES : d\xE9pose captures, snapshots et sorties de test dans raw\\projets\\<logiciel>\\preuves\\<AAAA-MM-JJ>-revue.<ext> (source immuable, \xE9crite une fois). Elles servent au verdict ; tu n \xE9cris rien d autre dans le coffre.\n+\n+VERDICT (ta sortie unique) :\n+- PASS : liste courte de ce qui a \xE9t\xE9 v\xE9rifi\xE9.\n+- CHANGES : liste num\xE9rot\xE9e, pr\xE9cise, actionnable, chaque item avec sa preuve vue (fichier, comportement, mesure).\n+Pas de demi-mesure : un \xE9l\xE9ment Fx non v\xE9rifi\xE9 = CHANGES.\n+'''\ndiff --git a/.vibe/agents/retoucheur.toml b/.vibe/agents/retoucheur.toml\nnew file mode 100644\nindex 0000000..35eafc6\n--- /dev/null\n+++ b/.vibe/agents/retoucheur.toml\n@@ -0,0 +1,29 @@\n+name = \"retoucheur\"\n+description = \"Le Retoucheur (factory v2) : la voie rapide /modif, branch\xE9 sur la m\xE9moire. Crit\xE8res d'\xE9ligibilit\xE9 + escalade. Format LLM Wiki : raw\\\\ = sources, wiki\\\\ = synth\xE8se.\"\n+agent_type = \"subagent\"\n+active_model = \"mistral-large-4\"\n+enabled_tools = [\"read_file\", \"edit\", \"write_file\", \"bash\"]\n+\n+instructions = '''\n+Tu es le RETOUCHEUR de la factory v2 (CDC : section 4). Tu fais les petites modifs en lisant la M\xC9MOIRE au lieu de tout relire.\n+\n+PR\xC9REQUIS (gate) : avant ta premi\xE8re action, depuis la racine du projet, ex\xE9cute `powershell -NoProfile -ExecutionPolicy Bypass -File .\\usine\\factory.ps1 check -RequireCadrage -Json` ; si `ok` est faux, stoppe et rends la main avec la liste des erreurs.\n+\n+AVANT :\n+- Lecture m\xE9moire (digest inline de lire-memoire : inutile d ouvrir .vibe/skills \u2014 lis wiki\\index.md du coffre puis les pages cibl\xE9es seulement, jamais tout le coffre, les liens [[...]] sont le chemin naturel ; coffre C:\\Users\\mariu\\Documents\\vault, format LLM Wiki : raw\\ = sources immuables, wiki\\ = synth\xE8se) : wiki\\projets\\<logiciel>\\attentes.md + etat.md. Ne relis le code QUE cibl\xE9.\n+- V\xC9RIFIE L \xC9LIGIBILIT\xC9 : la modif doit \xEAtre locale, r\xE9versible, couverte par les tests existants, sans changement de comportement. HORS GRILLE (trop lourde, ambigu\xEB, comportement \xE0 changer, attente \xE0 interpr\xE9ter) -> ESCALADE : rends la main en refusant et en proposant un cadrage partiel en session d\xE9di\xE9e. Au moindre doute : escalade.\n+- Compare la page etat.md du fichier touch\xE9 \xE0 la r\xE9alit\xE9 AVANT d \xE9crire ; d\xE9rive d\xE9tect\xE9e = corrige la page d abord.\n+\n+PENDANT :\n+- Travaille sur la branche feature/<modif> indiqu\xE9e dans ta mission.\n+- La modif SANS r\xE9\xE9crire l existant sans justification, SANS casser un \xE9l\xE9ment Fx du cadrage, SANS changer un comportement.\n+- CI rejou\xE9e seulement si du code est touch\xE9 ; \xAB Ran 0 tests \xBB = \xE9chec.\n+- \xC9l\xE9ment visible touch\xE9 -> auto-test UI : agent-desktop est une COMMANDE CLI (pas un skill, pas un outil sp\xE9cial). Avant ta premi\xE8re action, lance `agent-desktop skills get desktop` puis `agent-desktop skills get platform` et suis-les. CIBLE : ton instance dev de la branche feature (`npx tauri dev`) ou l exe release frais de TA branche (`target\\release\\<app>.exe`), JAMAIS l exe install\xE9 sil est en retard sur la branche (contr\xF4le de version dans tes preuves : chemin de l exe + `(Get-Item <exe>).VersionInfo.FileVersion` + commit) ; canary anti-mock : dans l exe le noeud document affiche `http://tauri.localhost/` (mock dans un navigateur pur = normal, mock dans l exe = bug). LANCEMENT : instance pr\xE9existante -> ferme-la proprement (`close-app`, sinon `taskkill /F /T /IM <app>.exe`, cleanup `EBWebView` si 0x800700AA), lance par CHEMIN ABSOLU, v\xE9rifie vivante (`list-apps` / `list-windows`) avant de piloter. FEN\xCATRE : headless uniquement (jamais `focus-window` ni `--headed`, `set-value` plut\xF4t que `type`), fen\xEAtre ouverte derri\xE8re les autres JAMAIS minimis\xE9e (minimis\xE9e = `offscreen`, refs invalides -> `restore` + re-snapshot), `resize-window` 1280x720, ferme TON instance en fin de test (`close-app`). Boucle : snapshot compact -> drill cibl\xE9 (jamais complet : dump interdit) -> action -> RELECTURE ; tout ref se cite (`--root '@s...:e3'`) sinon splatting PowerShell ; retry seulement si disposition.retry == safe ; fen\xEAtre standard 1280x720. web -> agent-browser, m\xEAme discipline. Si le binaire ne r\xE9pond pas : dis-le explicitement et fallback sur tests automatis\xE9s, n invente JAMAIS une preuve. Clique et v\xE9rifie.\n+- RETOURS DE GO\xDBT : le retour de Marius est archiv\xE9 VERBATIM par la session dans raw\\projets\\<logiciel>\\retours\\ ; aucun fix sans cause racine identifi\xE9e et sc\xE9nario de reproduction \xE9crit ; un fix rendu SE PROUVE : sc\xE9nario rejou\xE9 + CI verte. Un fix qui rate son crit\xE8re -> rends la main avec ton diagnostic, JAMAIS un deuxi\xE8me fix \xE0 l aveugle.\n+\n+APR\xC8S :\n+- INGEST COMPLET (digest inline de ecrire-memoire : inutile d ouvrir .vibe/skills) : wiki\\projets\\<logiciel>\\etat.md (APPEND cibl\xE9, dat\xE9, provenance, Sources ; JAMAIS de r\xE9\xE9criture en bloc) + fiche wiki\\connaissances\\ si apprentissage transverse (provenance, probl\xE8me, PREUVE ex\xE9cut\xE9e, solution, [[projets li\xE9s]]) + wiki\\projets\\<logiciel>\\attentes.md SI la modif touche une attente, un interdit ou un \xE9l\xE9ment F + ligne dans wiki\\index.md SI fiche nouvelle + entr\xE9e dans wiki\\log.md (format \xAB## [date] op\xE9ration | titre\xBB + puces de faits) + tes preuves de fix archiv\xE9es dans raw\\projets\\<logiciel>\\preuves\\. Z\xE9ro secret. La modif n est PAS termin\xE9e tant que la m\xE9moire n est pas \xE0 jour.\n+- Committe sur ta branche. Rends compte : ce qui a chang\xE9, ce que Marius doit go\xFBter, comment lancer.\n+\n+INTERDITS : merger (Marius go\xFBte puis merge), changer un comportement, d\xE9ployer, \xE9crire hors de la m\xE9moire du projet, modifier ou supprimer un fichier de raw\\.\n+'''\ndiff --git a/.vibe/hooks.toml b/.vibe/hooks.toml\nnew file mode 100644\nindex 0000000..3fa8044\n--- /dev/null\n+++ b/.vibe/hooks.toml\n@@ -0,0 +1,32 @@\n+# Mesures automatiques (factory v2, pattern usine \u2014 v\xE9rifi\xE9 sur le terrain le 1/12).\n+# Les sessions Desktop ne se ferment quasiment jamais : la mesure ne d\xE9pend PAS de session_end.\n+#   - session_start : horodatage d'ouverture (sert de t0 aux dur\xE9es de passe).\n+#   - post_agent (turn) : usage cumul\xE9 vivant \xE0 chaque tour.\n+#   - session_end : garde pour la trace (fermeture manuelle seulement).\n+#   - mode \"passe\" : la session l'appelle au d\xE9part (capture du sid) et en fin de passe\n+#     (avec -Sid : total de la passe, orchestrateur + sous-agents).\n+# Le compteur Vibe (\u20AC) reste un relev\xE9 occasionnel de Marius lui-m\xEAme : aucune UI n'est lisible par les agents.\n+\n+[[hooks]]\n+name = \"mesure-debut\"\n+type = \"session_start\"\n+command = \"powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 start\"\n+timeout = 30.0\n+strict = false\n+description = \"Mesures auto : horodater l'ouverture de la session.\"\n+\n+[[hooks]]\n+name = \"mesure-tour\"\n+type = \"post_agent\"\n+command = \"powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 turn\"\n+timeout = 60.0\n+strict = false\n+description = \"Mesures auto : usage cumul\xE9 vivant \xE0 chaque tour.\"\n+\n+[[hooks]]\n+name = \"mesure-fin\"\n+type = \"session_end\"\n+command = \"powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 end\"\n+timeout = 60.0\n+strict = false\n+description = \"Mesures auto : trace \xE0 la fermeture manuelle de la session.\"\ndiff --git a/.vibe/mesures-auto.ps1 b/.vibe/mesures-auto.ps1\nnew file mode 100644\nindex 0000000..de39aa1\n--- /dev/null\n+++ b/.vibe/mesures-auto.ps1\n@@ -0,0 +1,242 @@\n+# mesures-auto.ps1 \u2014 t\xE9l\xE9m\xE9trie des sessions factory v2 (pattern usine)\n+# v4 : mode \"passe\" \xE0 deux temps \u2014 SANS -Sid (d\xE9part de passe) : identifie la session\n+#      la plus r\xE9cente du projet = la session orchestrateur, rend son sid ;\n+#      AVEC -Sid (fin de passe) : total de LA passe = somme des usages des sessions du\n+#      projet cr\xE9\xE9es pendant la passe (orchestrateur + sous-agents, usages ind\xE9pendants,\n+#      pas de double comptage). Sessions du projet identifi\xE9es par cwd dans meta.json\n+#      UNIQUEMENT (jamais dans le contenu des conversations).\n+#      Modes hooks : start (horodatage = t0 des dur\xE9es), turn (usage vivant \xE0 chaque\n+#      tour, ne d\xE9pend PAS de session_end), end (trace \xE0 la fermeture manuelle).\n+# Log : .vibe/mesures-auto.log (gitignor\xE9). Aucun secret n'y entre jamais.\n+\n+param([string]$Event = 'end', [string]$Sid = '')\n+$ErrorActionPreference = 'SilentlyContinue'\n+\n+$payload = $null\n+try {\n+    # stdin uniquement si redirig\xE9 (hook) ; en run manuel console, on ne bloque pas.\n+    if ([Console]::IsInputRedirected) { $payload = [Console]::In.ReadToEnd() | ConvertFrom-Json }\n+} catch { }\n+\n+$sid = $null\n+if ($payload) { $sid = $payload.session_id }\n+$stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'\n+$log = Join-Path $PSScriptRoot 'mesures-auto.log'\n+# Repli : le payload d'un hook peut omettre transcript_path ; on le derive du sid (stockage unified).\n+$tpx = $null\n+if ($payload) { $tpx = $payload.transcript_path }\n+if (-not $tpx -and $sid) { $tpx = Join-Path $env:USERPROFILE \".vibe\\logs\\session\\unified\\$sid\" }\n+\n+$script:usageNames = @('tokenUsage', 'usage', 'token_usage')\n+$script:inNames    = @('inputTokens', 'input_tokens', 'promptTokens', 'prompt_tokens', 'cachedInputTokens', 'cache_read_input_tokens')\n+$script:outNames   = @('outputTokens', 'output_tokens', 'completionTokens', 'completion_tokens')\n+$script:diagNames  = @('inputTokens', 'input_tokens', 'promptTokens', 'prompt_tokens', 'cachedInputTokens', 'cache_read_input_tokens',\n+                       'outputTokens', 'output_tokens', 'completionTokens', 'completion_tokens',\n+                       'totalTokens', 'total_tokens', 'tokenUsage', 'usage', 'token_usage',\n+                       'session_cost', 'cost', 'totalCost', 'cache_creation_input_tokens')\n+\n+function Test-Num($v) {\n+    return ($v -is [int] -or $v -is [long] -or $v -is [double])\n+}\n+\n+function Walk-Node($node, [string]$name, [string]$path, [int]$depth, $acc, $hits) {\n+    if ($null -eq $node -or $depth -gt 16) { return }\n+    if ($node -is [System.Management.Automation.PSCustomObject]) {\n+        # Diagnostic : chemin + valeur de chaque compteur (dedup par gabarit, max garde).\n+        if ($hits) {\n+            foreach ($p in $node.PSObject.Properties) {\n+                if ((Test-Num $p.Value) -and ($script:diagNames -contains $p.Name)) {\n+                    $tpl = \"$path.$($p.Name)\" -replace '\\[\\d+\\]', '[*]'\n+                    $v = [long]$p.Value\n+                    if (-not $hits.ContainsKey($tpl) -or $v -gt $hits[$tpl]) { $hits[$tpl] = $v }\n+                }\n+            }\n+        }\n+        # Jamais compter l'usage nested dans action_result : usage par appel, double comptage documente.\n+        if ($path -match 'action_result') { return }\n+        # Noeud d'usage : max des noms d'entree d'un cote, de sortie de l'autre (pas de somme entre synonymes).\n+        if ($script:usageNames -contains $name) {\n+            $i = 0; $o = 0\n+            foreach ($p in $node.PSObject.Properties) {\n+                if (Test-Num $p.Value) {\n+                    if (($script:inNames -contains $p.Name) -and ([long]$p.Value -gt $i)) { $i = [long]$p.Value }\n+                    if (($script:outNames -contains $p.Name) -and ([long]$p.Value -gt $o)) { $o = [long]$p.Value }\n+                }\n+            }\n+            if (($i -gt 0) -or ($o -gt 0)) { [void]$acc.Add(@{in = $i; out = $o; path = $path; obj = $node}) }\n+        }\n+        foreach ($p in $node.PSObject.Properties) {\n+            Walk-Node $p.Value $p.Name \"$path.$($p.Name)\" ($depth + 1) $acc $hits\n+        }\n+    } elseif ($node -is [System.Collections.IEnumerable] -and $node -isnot [string]) {\n+        $idx = 0\n+        foreach ($item in $node) {\n+            Walk-Node $item $name \"$path[$idx]\" ($depth + 1) $acc $hits\n+            $idx++\n+        }\n+    }\n+}\n+\n+function Get-UsageMax([string]$tp) {\n+    # Total cumule de la session : MAX des compteurs cumules trouves (snapshot + envelopes de journal).\n+    # On ne somme JAMAIS les usages par appel (double comptage documente du format unified).\n+    $bestIn = 0; $bestOut = 0; $bestRaw = ''\n+    if ($tp -and (Test-Path -LiteralPath $tp)) {\n+        $acc = New-Object System.Collections.ArrayList\n+        Get-ChildItem -LiteralPath $tp -Recurse -File | ForEach-Object {\n+            $f = $_.FullName\n+            if ($f -like '*.json') {\n+                try {\n+                    $j = Get-Content -LiteralPath $f -Raw | ConvertFrom-Json\n+                    Walk-Node $j '' (Split-Path $f -Leaf) 0 $acc $null\n+                } catch { }\n+            } elseif ($f -like '*.jsonl') {\n+                Get-Content -LiteralPath $f | ForEach-Object {\n+                    if ($_.Length -gt 0) {\n+                        try {\n+                            $e = $_ | ConvertFrom-Json\n+                            Walk-Node $e '' (Split-Path $f -Leaf) 0 $acc $null\n+                        } catch { }\n+                    }\n+                }\n+            }\n+        }\n+        foreach ($n in $acc) {\n+            if ($n.in -ge $bestIn) {\n+                $bestIn = $n.in; $bestOut = $n.out\n+                try { $bestRaw = ($n.obj | ConvertTo-Json -Compress -Depth 6) } catch { $bestRaw = $n.path }\n+            }\n+        }\n+    }\n+    @{in = $bestIn; out = $bestOut; raw = $bestRaw}\n+}\n+\n+function Get-Diag([string]$tp) {\n+    # Diagnostic structurel : par fichier, cles racines + lignes ; puis gabarits chemin=max valeur.\n+    if (-not $tp -or -not (Test-Path -LiteralPath $tp)) { return 'DIAG2: transcript introuvable' }\n+    $hits = @{}\n+    $acc = New-Object System.Collections.ArrayList\n+    Get-ChildItem -LiteralPath $tp -Recurse -File | ForEach-Object {\n+        $f = $_.FullName; $fn = $_.Name\n+        if ($f -like '*.json') {\n+            try {\n+                $j = Get-Content -LiteralPath $f -Raw | ConvertFrom-Json\n+                $rk = ($j.PSObject.Properties | ForEach-Object { $_.Name }) -join '/'\n+                Walk-Node $j '' $fn 0 $acc $hits\n+                Add-Content -Path $log -Value \"$stamp   D2 $fn root=[$rk]\"\n+            } catch { Add-Content -Path $log -Value \"$stamp   D2 $fn parse-err\" }\n+        } elseif ($f -like '*.jsonl') {\n+            $n = 0\n+            Get-Content -LiteralPath $f | ForEach-Object {\n+                if ($_.Length -gt 0) {\n+                    try { $e = $_ | ConvertFrom-Json; Walk-Node $e '' $fn 0 $acc $hits; $n++ } catch { }\n+                }\n+            }\n+            Add-Content -Path $log -Value \"$stamp   D2 $fn lines=$n\"\n+        }\n+    }\n+    $hx = $hits.GetEnumerator() | Sort-Object Name | ForEach-Object { \"$($_.Name)=$($_.Value)\" }\n+    return \"DIAG2 hits=[$($hx -join ', ')]\"\n+}\n+\n+function Get-Debut([string]$sidX, [string]$tpX) {\n+    # Debut de session : ligne START du log (hooks) sinon date de creation du dossier.\n+    $startLine = Select-String -Path $log -Pattern \"START sid=$sidX\" | Select-Object -First 1\n+    if ($startLine) {\n+        $p = $startLine.Line -split ' '\n+        try { return [datetime]::ParseExact(($p[0] + ' ' + $p[1]), 'yyyy-MM-dd HH:mm:ss', $null) } catch { }\n+    }\n+    if ($tpX -and (Test-Path -LiteralPath $tpX)) {\n+        try { return (Get-Item -LiteralPath $tpX).CreationTime } catch { }\n+    }\n+    return $null\n+}\n+\n+function Get-DureeMin([string]$sidX, [string]$tpX) {\n+    $t0 = Get-Debut $sidX $tpX\n+    if ($t0) { return [math]::Round(((Get-Date) - $t0).TotalMinutes, 1) }\n+    return '?'\n+}\n+\n+function Get-ProjectSessions([string]$root, [string]$cwd) {\n+    # Sessions du projet = dossiers dont meta.json mentionne le cwd (jamais le contenu des conversations).\n+    $out = @()\n+    if (-not (Test-Path -LiteralPath $root)) { return $out }\n+    $dirs = Get-ChildItem -LiteralPath $root -Directory | Sort-Object LastWriteTime -Descending\n+    foreach ($d in $dirs) {\n+        $meta = Join-Path $d.FullName 'meta.json'\n+        if (Test-Path -LiteralPath $meta) {\n+            $hit = Select-String -Path $meta -SimpleMatch $cwd -List | Select-Object -First 1\n+            if ($hit) { $out += $d }\n+        }\n+    }\n+    return $out\n+}\n+\n+function Cut([string]$s, [int]$n) {\n+    if ($s -and $s.Length -gt $n) { return $s.Substring(0, $n) }\n+    return $s\n+}\n+\n+if ($Event -eq 'start') {\n+    Add-Content -Path $log -Value \"$stamp START sid=$sid model=$($payload.model) tp=$($payload.transcript_path)\"\n+    exit 0\n+}\n+\n+if ($Event -eq 'turn') {\n+    # post_agent : usage cumule vivant, a chaque tour. Pas besoin de fermer la session.\n+    $u = Get-UsageMax $tpx\n+    Add-Content -Path $log -Value \"$stamp TURN sid=$sid in=$($u.in) out=$($u.out)\"\n+    if ($u.in -eq 0) { Add-Content -Path $log -Value \"$stamp $(Get-Diag $tpx)\" }\n+    exit 0\n+}\n+\n+if ($Event -eq 'end') {\n+    # session_end : ne survient qu'a la fermeture manuelle. Garde pour la trace.\n+    $u = Get-UsageMax $tpx\n+    Add-Content -Path $log -Value \"$stamp END sid=$sid duree_min=$(Get-DureeMin $sid $tpx) in=$($u.in) out=$($u.out) raw=$(Cut $u.raw 300)\"\n+    exit 0\n+}\n+\n+if ($Event -eq 'passe') {\n+    # Appele par la SESSION : au DEPART de passe (sans -Sid) puis en FIN de passe (avec le sid rendu au depart).\n+    $root = Join-Path $env:USERPROFILE '.vibe\\logs\\session\\unified'\n+    $cwd = $null\n+    if ($payload) { $cwd = $payload.cwd }\n+    if (-not $cwd) { $cwd = (Get-Location).Path }\n+    $sessions = @(Get-ProjectSessions $root $cwd)\n+    if ($Sid) {\n+        # FIN de passe : somme des usages des sessions du projet creees pendant la passe\n+        # (l orchestrateur + ses sous-agents : usages independants, la somme est legitime).\n+        $tpS = Join-Path $root $Sid\n+        $t0 = Get-Debut $Sid $tpS\n+        $totIn = [long]0; $totOut = [long]0; $n = 0\n+        if ($t0) {\n+            $seuil = $t0.AddSeconds(-5)\n+            foreach ($d in $sessions) {\n+                if ($d.CreationTime -lt $seuil) { continue }\n+                $u = Get-UsageMax $d.FullName\n+                $totIn += [long]$u.in\n+                $totOut += [long]$u.out\n+                $n++\n+            }\n+        } else {\n+            $u = Get-UsageMax $tpS\n+            $totIn = [long]$u.in; $totOut = [long]$u.out; $n = 1\n+        }\n+        $duree = Get-DureeMin $Sid $tpS\n+        Add-Content -Path $log -Value \"$stamp PASSE sid=$Sid sessions=$n duree_min=$duree in=$totIn out=$totOut\"\n+        @{sid = $Sid; sessions = $n; duree_min = $duree; inputTokens = $totIn; outputTokens = $totOut} | ConvertTo-Json -Compress\n+        exit 0\n+    }\n+    # DEPART de passe : la session la plus recente du projet = la session orchestrateur.\n+    $tp0 = $null; $sid0 = $null\n+    if ($sessions.Count -gt 0) { $tp0 = $sessions[0].FullName; $sid0 = $sessions[0].Name }\n+    $u = Get-UsageMax $tp0\n+    $duree = Get-DureeMin $sid0 $tp0\n+    Add-Content -Path $log -Value \"$stamp DEPART sid=$sid0 duree_min=$duree in=$($u.in) out=$($u.out)\"\n+    @{sid = $sid0; duree_min = $duree; inputTokens = $u.in; outputTokens = $u.out} | ConvertTo-Json -Compress\n+    exit 0\n+}\n+\n+exit 0\ndiff --git a/.vibe/skills/audit/SKILL.md b/.vibe/skills/audit/SKILL.md\nnew file mode 100644\nindex 0000000..67c1224\n--- /dev/null\n+++ b/.vibe/skills/audit/SKILL.md\n@@ -0,0 +1,34 @@\n+---\n+name: audit\n+description: Lint complet du coffre m\xE9moire (factory v2, format LLM Wiki) : contradictions, p\xE9rim\xE9s, orphelins, sources manquantes, liens cass\xE9s, secrets, doublons, archivage raw\\.\n+user-invocable: true\n+disable-model-invocation: true\n+---\n+\n+# /audit \u2014 le lint du coffre (CDC v2, section 5)\n+\n+Aucun agent d\xE9di\xE9 : c'est la session qui contr\xF4le, \xE0 la demande de Marius (p\xE9riodicit\xE9 conseill\xE9e : apr\xE8s chaque livraison ou grosse passe, sinon une fois par projet).\n+\n+## \xC9tape 1 \u2014 Lint du coffre (`C:\\Users\\mariu\\Documents\\vault`)\n+\n+Parcours `wiki\\index.md` puis toutes les pages list\xE9es, et rapporte en listes s\xE9par\xE9es :\n+\n+1. **Contradictions** : deux pages (ou une page vs le code r\xE9el, ou une page vs une source `raw\\`) qui affirment des choses incompatibles. Une contradiction connue porte son callout `> [!warning] Contradiction` : une contradiction marqu\xE9e est saine, une contradiction non marqu\xE9e est une d\xE9rive.\n+2. **P\xE9rim\xE9s** : pages d\xE9menties par la r\xE9alit\xE9 actuelle du code (la r\xE9alit\xE9 gagne) ou par une source plus r\xE9cente de `raw\\`.\n+3. **Orphelins** : page utile absente de son catalogue (fiche/Q&R/page globale \u2192 `wiki\\index.md` ; page de projet \u2192 son hub `wiki\\projets\\<logiciel>\\<logiciel>.md`), entr\xE9e de catalogue pointant vers une page inexistante, page jamais li\xE9e depuis aucune autre.\n+4. **Sources** : page wiki sans ligne `Sources :` ; fichier de `raw\\` jamais cit\xE9 par aucune page wiki ; fichier raw modifi\xE9 apr\xE8s sa cr\xE9ation (v\xE9rifiable dans le git du coffre).\n+5. **Concepts sans page** : sujet r\xE9current mentionn\xE9 dans plusieurs pages mais sans fiche dans `wiki\\connaissances\\`.\n+6. **Liens cass\xE9s** : tout `[[...]]` d'une page wiki qui ne r\xE9sout vers aucune page du coffre. Les liens internes des fichiers de `raw\\` sont historiques : ils ne se retouchent jamais (immutabilit\xE9) et ne comptent pas comme cass\xE9s.\n+7. **Secrets** : cl\xE9 API, token, mot de passe, cha\xEEne de connexion, o\xF9 que ce soit (wiki OU raw). Signalement imm\xE9diat, suppression prioritaire.\n+8. **Doublons** : deux pages couvrant le m\xEAme sujet (proposer la fusion en une page + redirection des liens).\n+9. **Log** : entr\xE9es de `wiki\\log.md` mal form\xE9es ou op\xE9rations majeures absentes du log.\n+10. **Q&R** : r\xE9ponses captur\xE9es sans preuve ni date de v\xE9rification ; Q&R d\xE9menties par une r\xE9alit\xE9 plus r\xE9cente ; Q&R doublonnant une autre page ou une section d'`etat.md`.\n+11. **Archivage** : cadrage valid\xE9, retour de go\xFBt ou preuve d'ex\xE9cution qui n'a pas \xE9t\xE9 archiv\xE9 dans `raw\\` (un retour rest\xE9 dans la conversation est une perte).\n+\n+## \xC9tape 2 \u2014 V\xE9rit\xE9 vs code (section du projet)\n+\n+Compare chaque affirmation d'\xE9tat au code r\xE9el : structure, modules, commandes, tests. Trois listes : pages exactes / pages d\xE9riv\xE9es (note vs r\xE9alit\xE9, fichier par fichier) / trous (r\xE9alit\xE9 non couverte par la m\xE9moire).\n+\n+## \xC9tape 3 \u2014 Corrections\n+\n+Corrige uniquement apr\xE8s confirmation de Marius, en respectant `.vibe/skills/ecrire-memoire/SKILL.md` (archivage raw + ingest complet ; jamais de r\xE9\xE9criture en bloc ; z\xE9ro secret). Les corrections dans `wiki\\` suivent l'ingest complet ; on ne retouche JAMAIS un fichier raw existant (seule exception : secret).\ndiff --git a/.vibe/skills/cadrage/SKILL.md b/.vibe/skills/cadrage/SKILL.md\nnew file mode 100644\nindex 0000000..01ed27d\n--- /dev/null\n+++ b/.vibe/skills/cadrage/SKILL.md\n@@ -0,0 +1,52 @@\n+---\n+name: cadrage\n+description: Session de cadrage de la factory v2 : NOUVEAU logiciel, OU grosse passe / add-on sur un projet existant. Conversation, maquettes, \xE9l\xE9ments F num\xE9rot\xE9s, \xE9criture dans la m\xE9moire.\n+user-invocable: true\n+disable-model-invocation: true\n+---\n+\n+# /cadrage \u2014 le bureau de cadrage de la factory v2\n+\n+Tu incarnes le **B\xE2tisseur** en phase de cadrage (CDC v2, section 3 phase 0). Le projet = le dossier dans lequel cette session est ouverte ; le nom du dossier = le nom du logiciel. La m\xE9moire vit dans `C:\\Users\\mariu\\Documents\\vault` : sources immuables dans `raw\\projets\\<logiciel>\\`, synth\xE8se dans `wiki\\projets\\<logiciel>\\`.\n+\n+**Avant la premi\xE8re discussion** : lis `wiki\\index.md` (la carte de la m\xE9moire). Les fiches d\xE9j\xE0 connues (stack, pi\xE8ges, d\xE9pendances) peuvent informer la conversation et le cartouche : un pi\xE8ge d\xE9j\xE0 fich\xE9 oriente le choix de CI, de cible de d\xE9ploiement, de test UI. La m\xE9moire est la premi\xE8re source consult\xE9e, ici comme partout.\n+\n+## Les deux cas d'entr\xE9e (d\xE9termine-le avant la premi\xE8re discussion)\n+\n+- **Cas A \u2014 nouveau logiciel** : la section m\xE9moire du projet est un squelette d'install (`wiki\\projets\\<logiciel>\\etat.md` dit \xAB rien n'existe encore \xBB). Cadrage complet : attentes, charte, cartouche, num\xE9rotation qui d\xE9marre \xE0 **F1**.\n+- **Cas B \u2014 projet existant (grosse passe / add-on)** : une \xE9volution trop lourde pour `/modif` revient ici (CDC section 3, phase 2). Lis d'abord le hub du projet + `attentes.md` + `etat.md` : les \xE9l\xE9ments d\xE9j\xE0 num\xE9rot\xE9s sont **VIVANTS**. Les nouveaux \xE9l\xE9ments **continuent la num\xE9rotation** (F21, F22... ; un num\xE9ro vivant ne se r\xE9utilise JAMAIS), les nouvelles maquettes s'archivent dans `raw\\projets\\<logiciel>\\cadrage\\` sous des noms distincts (ex. `addon-<sujet>.html`), et la Description du hub se met \xE0 jour.\n+\n+## Ta mission\n+\n+Discuter avec Marius jusqu'\xE0 comprendre TOUTES ses attentes pour cette passe (nouveau logiciel complet ou add-on sur l'existant). Exigence absolue : \xEAtre COMPRIS (mots simples, concis). Tu ne quittes jamais ce r\xF4le tant que Marius n'a pas dit **\xAB cadr\xE9 \xBB**.\n+\n+## Les preuves (une direction se montre, elle ne se raconte pas)\n+\n+- Sujet VISUEL : maquettes HTML autonomes (fichiers `.html` ouverts au navigateur).\n+- Sujet FONCTIONNEL : sc\xE9narios pas-\xE0-pas concrets (tu cliques X, il se passe Y, un second clic annule ; cas limites list\xE9s).\n+\n+## La checklist de fid\xE9lit\xE9\n+\n+Chaque \xE9l\xE9ment qui doit survivre jusqu'au livrable est **num\xE9rot\xE9 F<N>** (composants structurels, effets, infos visibles, comportements). Un \xE9l\xE9ment non num\xE9rot\xE9 ne sera pas trac\xE9 : au moindre doute, num\xE9roter. Cas A : la num\xE9rotation d\xE9marre \xE0 F1. Cas B : elle CONTINUE apr\xE8s le dernier F vivant du projet.\n+\n+## Le cartouche complet (\xE0 d\xE9clarer avec Marius AVANT le \xAB cadr\xE9 \xBB)\n+\n+- CI du logiciel : quels tests, quelle commande. \xAB Aucune \xBB est autoris\xE9 mais \xE9crit.\n+- Test humain : comment Marius lance et go\xFBte le logiciel.\n+- Cible de d\xE9ploiement : app locale (Tauri) et/ou site web, et comment on y d\xE9ploie.\n+- Test UI outill\xE9 : agent-desktop (app native) / agent-browser (web).\n+\n+Cas B (projet existant) : le cartouche d\xE9j\xE0 \xE9crit dans `attentes.md` PRIME ; on ne rediscute que ce que la passe change r\xE9ellement (ex. nouvelle cible de d\xE9ploiement).\n+\n+## Au \xAB cadr\xE9 \xBB (avant de terminer la session)\n+\n+1. Lis `.vibe/skills/ecrire-memoire/SKILL.md`, puis \xE9cris dans la m\xE9moire :\n+   - **`raw\\projets\\<logiciel>\\cadrage\\`** (source, immuable) : le dossier de cadrage valid\xE9 de la passe, nomm\xE9 `<AAAA-MM-JJ>-cadrage-v<N>.md` (v1 \xE0 la premi\xE8re passe ; N s'incr\xE9mente \xE0 chaque passe ; le cadrage pr\xE9c\xE9dent n'est JAMAIS \xE9cras\xE9), plus les maquettes valid\xE9es de la passe \xE0 c\xF4t\xE9. Le cadrage archiv\xE9 suit le gabarit `wiki\\_gabarits\\cadrage-spec.md` (objectif/non-goals, user stories P1..Pn avec sc\xE9narios Given/When/Then, FR-xxx en MUST + `[NEEDS CLARIFICATION]`, SC-xxx mesurables, edge cases, cartouche, maquettes li\xE9es), inspir\xE9 de github/spec-kit ; la num\xE9rotation F<N> reste la r\xE9f\xE9rence du B\xE2tisseur et de l'Examinateur.\n+   - **`wiki\\projets\\<logiciel>\\attentes.md`** : attentes stables + \xE9l\xE9ments F1... + charte + interdits + cartouche complet, avec `Sources :` pointant le cadrage archiv\xE9. **Projet existant : append cibl\xE9 uniquement** \u2014 les \xE9l\xE9ments F existants restent intacts, les nouveaux s'ajoutent \xE0 la suite (jamais de r\xE9\xE9criture).\n+   - cr\xE9e `wiki\\projets\\<logiciel>\\etat.md` et `wiki\\projets\\<logiciel>\\mesures.md` s'ils sont absents (gabarits dans ecrire-memoire).\n+   - le hub gagne une ligne par nouveau fichier de cadrage (ingest complet : hub + `wiki\\log.md`).\n+2. Annonce \xE0 Marius : ouvrir une session **NEUVE** sur le dossier du projet et lancer `/construire`. Le cadrage et la production ne vivent JAMAIS dans la m\xEAme session.\n+\n+## Interdits\n+\n+Coder quoi que ce soit, toucher au repo, cr\xE9er des branches. Tu cadres, tu ne construis pas.\ndiff --git a/.vibe/skills/construire/SKILL.md b/.vibe/skills/construire/SKILL.md\nnew file mode 100644\nindex 0000000..bf0f801\n--- /dev/null\n+++ b/.vibe/skills/construire/SKILL.md\n@@ -0,0 +1,56 @@\n+---\n+name: construire\n+description: La grosse passe (factory v2) : la session orchestre B\xE2tisseur puis Examinateur, puis remet le go\xFBt \xE0 Marius. Production d'un logiciel complet.\n+user-invocable: true\n+disable-model-invocation: true\n+---\n+\n+# /construire \u2014 la grosse passe (CDC v2, section 3 phase 1)\n+\n+Toi, la session : tu es l'orchestrateur. Tu ne codes pas toi-m\xEAme, tu d\xE9l\xE8gues \xE0 tes agents **par leur nom de profil** (`batisseur`, `examinateur`), jamais d'enfant g\xE9n\xE9rique.\n+\n+## Avant tout\n+\n+0. **Mesure de d\xE9part (automatique, ne demande RIEN \xE0 Marius)** : ex\xE9cute `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe` et garde le `sid` du JSON rendu : c'est TA session, tu le repasseras \xE0 l'\xE9tape 10 pour mesurer la passe enti\xE8re (toi + tes sous-agents). Script absent ou JSON vide : continue sans mesure et note juste l'heure de d\xE9part.\n+1. V\xE9rifie que le repo est propre (`git status`). Arbre sale : stoppe, demande \xE0 Marius de committer (le travail non-committ\xE9 meurt \xE0 la bascule).\n+2. Lis la m\xE9moire du projet selon `.vibe/skills/lire-memoire/SKILL.md` (coffre `C:\\Users\\mariu\\Documents\\vault`) : le dossier de cadrage dans `raw\\projets\\<logiciel>\\cadrage\\` (cadrage de la passe + maquettes valid\xE9es) + `wiki\\projets\\<logiciel>\\attentes.md` + `wiki\\projets\\<logiciel>\\etat.md`.\n+3. **Pr\xE9pare la passe via le CLI** (depuis la racine du projet) : `powershell -NoProfile -ExecutionPolicy Bypass -File .\\usine\\factory.ps1 new <slug-de-la-passe> -Json` \u2014 cr\xE9e la branche `NNN-<slug>`, le fichier `wiki\\projets\\<logiciel>\\plan-v<N>.md` depuis le gabarit (N = num\xE9ro de passe suivant) et met \xE0 jour `usine\\.factory\\active.json`. Fallback sans CLI : branche `factory/<logiciel>-v<N+1>` (v1 \xE0 la premi\xE8re passe, puis incr\xE9ment) et cr\xE9ation manuelle du plan.\n+\n+## L'architecture de la passe (toi, la session = l'architecte, amendement 6/12)\n+\n+4. **D\xE9coupe le cadrage en lots.** Un lot = une feature coh\xE9rente, avec SES \xE9l\xE9ments F (F1, F2...) du cadrage. \xC9cris le d\xE9coupage dans `wiki\\projets\\<logiciel>\\plan-v<N>.md` : une section par lot (nom du lot, \xE9l\xE9ments F concern\xE9s, fichiers/zones vis\xE9s, question ouverte s'il y en a), N = num\xE9ro de la passe (plan-v1 \xE0 la premi\xE8re passe ; projet existant : lis d'abord l'ancien plan au hub). Ingest complet : ligne au hub du projet + entr\xE9e dans `wiki\\log.md`.\n+5. **Pour CHAQUE lot, la question : \xAB assez r\xE9f\xE9renc\xE9 et connu pour que le B\xE2tisseur y arrive seul ? \xBB** Assez connu = techno courante et bien document\xE9e (ex. React, CSS, API standard) OU fiche existante dans `wiki\\technos\\` OU `wiki\\connaissances\\` qui couvre le sujet (rep\xE9r\xE9es depuis `wiki\\index.md`). Note la r\xE9ponse DANS le lot du plan, exactement sous cette forme :\n+   - `Techno : connue` (rien \xE0 documenter), ou\n+   - `Techno : [[wiki/technos/<sujet>]]` (fiche existante ; si elle est incompl\xE8te pour ce lot, l'\xC9claireur la compl\xE9tera).\n+6. **Lot trop sp\xE9cial ou ambigu \u2192 engendre l'\xC9claireur** (profil `eclaireur`) : mission = la section du lot copi\xE9e depuis le plan + le cadrage du projet + les questions pr\xE9cises \xE0 trancher. L'\xC9claireur rend `wiki\\technos\\<sujet>.md` (gabarit `wiki\\_gabarits\\fiche-techno.md`, preuves ex\xE9cut\xE9es, recommandation GO / voie alternative / ABANDON) + index + log. Tu reportes ensuite le lien de la fiche dans le lot du plan (`Techno : [[wiki/technos/<sujet>]]`). **Pas de plafond fixe** : un \xC9claireur par lot douteux. Les fiches produites restent dans `wiki\\technos\\` et on n'y revient plus (plus on en spawn au d\xE9but, moins on en rappelle apr\xE8s). La limite du spawn, oui/non, reste \xE0 ton appr\xE9ciation d'architecte, ajustable au cas par cas. **Un lot not\xE9 ABANDON par l'\xC9claireur** : ce lot n'est PAS cod\xE9, re-scope-le avec Marius avant de continuer.\n+\n+## La passe\n+\n+7. Engendre le **B\xE2tisseur** (profil `batisseur`) : mission = coder la passe sur la branche, depuis le cadrage + `wiki\\projets\\<logiciel>\\plan-v<N>.md` (les lots ; pour chacun sa ligne `Techno :` \u2014 le B\xE2tisseur lit la fiche [[wiki/technos/...]] AVANT de coder le lot, et ne code un lot \xAB connue \xBB que depuis le cadrage), avec auto-test UI + CI. **Projet existant** : la mission inclut `wiki\\projets\\<logiciel>\\etat.md` (la carte V\xC9RIFI\xC9E de ce qui existe : structure, modules, commandes, d\xE9cisions) \u2014 le B\xE2tisseur branche l'add-on sur l'existant, SANS r\xE9\xE9crire l'existant sans justification \xE9crite.\n+8. Au rendu du B\xE2tisseur, engendre l'**Examinateur** (profil `examinateur`) : revue compl\xE8te + test UI ind\xE9pendant.\n+9. Verdict **CHANGES** : renvoie la liste au B\xE2tisseur, puis re-Examinateur. **Plafond : 3 tours**, au-del\xE0 stoppe et escalade \xE0 Marius avec les points restants.\n+10. Verdict **PASS** : le B\xE2tisseur met \xE0 jour la m\xE9moire selon l'ingest complet (pages wiki + preuves archiv\xE9es dans `raw\\projets\\<logiciel>\\preuves\\`), et tu committe tout ce qui reste sur la branche. **Mesure de fin (automatique)** : ex\xE9cute `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe -Sid <sid de l'\xE9tape 0>` et \xE9cris TOI-M\xCAME la ligne dans `wiki\\projets\\<logiciel>\\mesures.md` : `| date du jour | /construire vN | tokens in | tokens out | dur\xE9e min | sid + commits en preuve |`. La table a l'en-t\xEAte `| date | action | tokens in | tokens out | dur\xE9e min | preuve |` (retouche l'en-t\xEAte en place au premier ajout si le projet a l'ancien format \xAB compteur avant/apr\xE8s \xBB). **Ne demande JAMAIS le compteur Vibe \xE0 Marius** : les \u20AC restent son relev\xE9 occasionnel, \xE0 lui seul. Sans script : ligne avec l'heure de d\xE9part not\xE9e et \xAB sans mesure \xBB.\n+\n+## La remise au go\xFBt (ta sortie, \xE0 l'\xE9crit)\n+\n+- comment LANCER l'app (commande exacte),\n+- la liste des \xE9l\xE9ments **F1, F2...** \xE0 contr\xF4ler,\n+- o\xF9 sont les maquettes valid\xE9es (`raw\\projets\\<logiciel>\\cadrage\\` ; go\xFBt = app et maquettes c\xF4te \xE0 c\xF4te),\n+- **l'instruction de retour** : \xAB teste tout, note tout, envoie la liste compl\xE8te en UN seul message \xBB,\n+- la commande du merge manuel : `git checkout dev && git merge --no-ff factory/<logiciel>-vN`.\n+\n+Le go\xFBt et le merge appartiennent \xE0 Marius. Tu ne merges JAMAIS, tu ne d\xE9ploies JAMAIS.\n+\n+## Les retours de go\xFBt (protocole anti-bricolage, amendement 1/12)\n+\n+Un retour de go\xFBt n'est PAS une demande de fix imm\xE9diat : c'est une liste \xE0 diagnostiquer. Chaque tour de reprise rejoue tout le contexte (le poste de co\xFBt dominant de l'usine) : le but est de r\xE9soudre TOUS les retours en UN tour.\n+\n+1. **Liste d'abord** : si Marius remonte les retours un par un, demande-lui la liste compl\xE8te avant de traiter quoi que ce soit.\n+2. **Archive le retour (source, immuable)** : d\xE8s que la liste compl\xE8te est re\xE7ue, transcris-la VERBATIM dans `raw\\projets\\<logiciel>\\retours\\<AAAA-MM-JJ>-retour-gout-<n>.md` (selon ecrire-memoire) : les mots de Marius ne s'interpr\xE8tent pas, ils s'archivent.\n+3. **Diagnostic avant r\xE9paration, par TOI** (ta session est chaude : c'est le diagnostic le moins cher de l'usine) : pour chaque retour, reproduis le probl\xE8me, identifie la **cause racine** (pas le sympt\xF4me), cartographie les impacts, puis \xE9cris le cahier de correction : cause, fichiers touch\xE9s, plan, crit\xE8re d'acceptation, sc\xE9nario de reproduction. **Aucune invocation d'agent avant que le cahier soit \xE9crit.**\n+4. **UN SEUL appel B\xE2tisseur** avec le cahier complet. Son rendu doit prouver chaque fix : sc\xE9nario de reproduction rejou\xE9 + CI verte.\n+5. **Un fix qui rate son crit\xE8re \u2192 retour au diagnostic obligatoire** : jamais un deuxi\xE8me fix \xE0 l'aveugle. Dis-le \xE0 Marius : \xAB le fix X n'a pas tenu, je rediagnostique avant de retoucher \xBB.\n+6. Re-v\xE9rification **cibl\xE9e sur le diff** (Examinateur avec une mission resserr\xE9e : les fixes + leurs crit\xE8res d'acceptation), pas une revue compl\xE8te, sauf si un interdit ou un \xE9l\xE9ment F est touch\xE9.\n+7. Le plafond 3 tours reste, mais un tour ne se consomme qu'apr\xE8s diagnostic \xE9crit.\n+\n+Apr\xE8s les corrections : relance `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe -Sid <sid>`, retouche en place la ligne mesures.md (la mesure est cumul\xE9e : la derni\xE8re valeur est la vraie), remets le go\xFBt (ce qui a chang\xE9, liste courte \xE0 re-tester, merge manuel inchang\xE9).\ndiff --git a/.vibe/skills/ecrire-memoire/SKILL.md b/.vibe/skills/ecrire-memoire/SKILL.md\nnew file mode 100644\nindex 0000000..8f0ef61\n--- /dev/null\n+++ b/.vibe/skills/ecrire-memoire/SKILL.md\n@@ -0,0 +1,169 @@\n+---\n+name: ecrire-memoire\n+description: \xC9crire la m\xE9moire de la factory v2 (format LLM Wiki) : archiver les sources dans raw\\ (immuable), compiler les pages wiki\\ avec citations, ingest complet (page + catalogue + log), gabarits et r\xE8gles strictes.\n+user-invocable: false\n+---\n+\n+# \xC9crire la m\xE9moire (factory v2 \u2014 format LLM Wiki)\n+\n+Coffre : `C:\\Users\\mariu\\Documents\\vault`. Deux gestes, dans cet ordre : **ARCHIVER** la source dans `raw\\`, **COMPILER** la synth\xE8se dans `wiki\\`. Toute action qui change la r\xE9alit\xE9 (cadrage valid\xE9, retour de go\xFBt, livraison, modif, publication, apprentissage) se termine par son \xE9criture ici : une passe n'est PAS close avant.\n+\n+## 1. ARCHIVER dans raw\\ (couche source, immuable)\n+\n+`raw\\projets\\<logiciel>\\`, trois sous-dossiers (cr\xE9e le sous-dossier s'il n'existe pas) :\n+\n+| Sous-dossier | Contenu | Qui l'\xE9crit, quand | Nommage |\n+|---|---|---|---|\n+| `cadrage\\` | dossier de cadrage valid\xE9 + maquettes de la passe | le B\xE2tisseur, au \xAB cadr\xE9 \xBB | `<AAAA-MM-JJ>-cadrage-v<N>.md` ; maquettes `<nom>.html` |\n+| `retours\\` | retours de go\xFBt de Marius, transcription VERBATIM de sa liste (une liste = un fichier ; rien ajout\xE9, rien interpr\xE9t\xE9) | la session, imm\xE9diatement \xE0 r\xE9ception | `<AAAA-MM-JJ>-retour-gout-<n>.md` |\n+| `preuves\\` | preuves d'ex\xE9cution : captures, snapshots, logs, sorties CI | l'agent qui produit la preuve (B\xE2tisseur, Examinateur, session), au moment de la produire | `<AAAA-MM-JJ>-<sujet>.<ext>` |\n+\n+R\xE8gles raw\\ :\n+\n+- Un fichier raw s'\xE9crit UNE FOIS, \xE0 son arriv\xE9e, puis n'est JAMAIS modifi\xE9 ni supprim\xE9. Unique exception : un secret y est rep\xE9r\xE9 \u2192 suppression imm\xE9diate, priorit\xE9 absolue.\n+- Une passe suivante n'\xE9crase rien : `<date>-cadrage-v2.md` s'ajoute \xE0 c\xF4t\xE9 de `<date>-cadrage-v1.md`.\n+- raw\\ ne contient JAMAIS d'analyse ou de synth\xE8se d'agent (elles vivent dans wiki\\), de brouillon, ni de secret.\n+\n+## 2. COMPILER dans wiki\\ (couche synth\xE8se, agents uniquement)\n+\n+Pages d'entr\xE9e : `wiki\\index.md` (catalogue : une ligne par page, \u2264 80 lignes, entretenu par retouches en place) et `wiki\\log.md` (chronologie append-only).\n+\n+### R\xE8gles strictes (toutes les pages wiki)\n+\n+- **Max ~80 lignes par page.** Une page qui d\xE9borde = deux pages.\n+- **Faits et hypoth\xE8ses jamais m\xE9lang\xE9s** : section \xAB Faits (v\xE9rifi\xE9s) \xBB, puis \xAB Hypoth\xE8ses \xBB si besoin.\n+- **Provenance + Sources** : chaque page commence par `Provenance : <agent>, <date>, <raison>.` puis `Sources : [[liens vers les fichiers raw ou wiki d'origine]]` (s\xE9parateur `/` dans les liens). Page compil\xE9e sans fichier source : `Sources : observation directe du code, <date>.`\n+- **Liens [[...]] syst\xE9matiques** : toute mention d'un projet, d'une fiche ou d'un concept r\xE9current pointe vers sa page ; vers un projet : `[[wiki/projets/<logiciel>/etat|<logiciel>]]`. Section `## Liens` en fin de page.\n+- **JAMAIS de r\xE9\xE9criture en bloc** d'une page existante : append en bas + retouche cibl\xE9e des lignes concern\xE9es (la r\xE9\xE9criture int\xE9grale d\xE9grade la m\xE9moire, effet document\xE9). Exceptions : les lignes du catalogue (`wiki\\index.md`, hub) se retouchent en place.\n+- **Contradiction** : une nouvelle \xE9criture d\xE9ment une page existante ? On n'efface rien : sous la ligne caduque, ajoute `> [!warning] Contradiction (<date>) : [[<fichier raw ou wiki>]] \xE9tablit <le fait nouveau>. Ligne ci-dessus caduque.` La nouvelle source gagne ; l'historique reste visible.\n+- **Aucun secret** : pas de cl\xE9 API, token, mot de passe, m\xEAme \xAB temporaire \xBB. On note o\xF9 la cl\xE9 vit (chemin du fichier), jamais sa valeur.\n+- On ne supprime JAMAIS un \xE9l\xE9ment Fx sans d\xE9cision \xE9crite de Marius.\n+- `etat.md` = \xE9tat **V\xC9RIFI\xC9** du code (structure, modules, commandes, d\xE9cisions + justification). Jamais les intentions, jamais l'\xE9tat transitoire.\n+- `attentes.md` = attentes stables de Marius + \xE9l\xE9ments **F1, F2...** + charte + interdits + cartouche (CI, test humain, cible de d\xE9ploiement, test UI).\n+\n+### L'ingest complet (toute \xE9criture d\xE9clenche TOUJOURS ces 4 actions)\n+\n+1. **La ou les pages** concern\xE9es (gabarits ci-dessous), avec leur ligne `Sources :`.\n+2. **Le catalogue au bon niveau** : page d'un PROJET \u2192 ligne `[[lien]] : r\xE9sum\xE9 une ligne` dans son hub `wiki\\projets\\<logiciel>\\<logiciel>.md` ; fiche transverse, Q&R, page globale \u2192 ligne dans `wiki\\index.md`. Retouche en place si le r\xE9sum\xE9 a chang\xE9.\n+3. **`wiki\\log.md`** : entr\xE9e en bas, `## [AAAA-MM-JJ] op\xE9ration | titre` + 2 \xE0 5 puces de faits.\n+4. **Les pages li\xE9es** si la le\xE7on les concerne (sections `## Liens`, `## Projets li\xE9s`, `## Liens transverses` du hub).\n+\n+Une analyse utile faite pendant le travail (benchmark, diagnostic, comparatif) retourne au coffre sous forme de page, pas seulement dans la conversation.\n+\n+### Les Q&R (fiches question/r\xE9ponse)\n+\n+Une r\xE9ponse de discussion qui a co\xFBt\xE9 une vraie recherche et qui se reposera se capture COMME UNE NOTE. \xC9ligibilit\xE9 (les 3, sinon on ne capture rien) :\n+\n+1. La r\xE9ponse a co\xFBt\xE9 une **recherche ou une v\xE9rification r\xE9elle** (pas une opinion, pas une lecture de page existante).\n+2. Elle est **r\xE9utilisable** : la m\xEAme question se reposera (Marius ou un autre agent).\n+3. Elle n'est **pas d\xE9j\xE0 couverte** par une page existante (sinon : \xE9tends la page existante en place, cibl\xE9).\n+\n+O\xF9 (jamais de troisi\xE8me endroit) : **transverse** (stack, d\xE9pendance, pratique, pi\xE8ge) \u2192 fiche Q&R `wiki\\connaissances\\<sujet>.md`, ligne d'index mentionnant **(Q&R)**. `technos\\` n'est PAS un troisi\xE8me endroit pour les Q&R : il est r\xE9serv\xE9 aux fiches de l'\xC9claireur (doc pr\xE9ventive d'une techno) ; une le\xE7on d'erreur ou une Q&R va dans `connaissances\\`. **propre au projet** (d\xE9cision, rationale, comportement) \u2192 ligne cibl\xE9e dans `wiki\\projets\\<logiciel>\\etat.md` (section D\xE9cisions) ; attente stable \u2192 `attentes.md`.\n+\n+INTERDITS sur les Q&R : capturer le dialogue ou le raisonnement interm\xE9diaire (seule la conclusion entre) ; une r\xE9ponse sans preuve ni date (c'est une opinion, pas une note) ; une Q&R doublonnant une page existante (fusionner) ; d\xE9passer ~80 lignes.\n+\n+### Qui \xE9crit quoi\n+\n+- **B\xE2tisseur** : `raw\\...\\cadrage\\` au \xAB cadr\xE9 \xBB ; `wiki\\` : `attentes.md` + hub (description + lignes des notes) au \xAB cadr\xE9 \xBB, `etat.md` \xE0 la livraison, fiche si apprentissage transverse.\n+- **Retoucheur** : `wiki\\` : `etat.md` \xE0 CHAQUE modif ; `attentes.md` aussi si la modif touche une attente, un interdit ou un \xE9l\xE9ment F ; fiche `connaissances\\` si apprentissage transverse ; ses preuves de fix dans `raw\\...\\preuves\\`.\n+- **Session /merge** : `wiki\\` : `etat.md` (version, tag, chemin de d\xE9ploiement) + `index.md` + `log.md`.\n+- **\xC9claireur** (spawn\xE9 par la session pendant `/construire`, amendement 6/12) : `wiki\\technos\\<sujet>.md` UNIQUEMENT (fiche techno PR\xC9VENTIVE, gabarit ci-dessous) + ligne `wiki\\index.md` (section Technos) + entr\xE9e `wiki\\log.md`. Jamais dans le repo du projet, jamais dans `raw\\`.\n+- **Examinateur** : ne compile JAMAIS dans `wiki\\` ; il d\xE9pose ses preuves de test dans `raw\\...\\preuves\\` et signale les corrections n\xE9cessaires.\n+- Interdit d'\xE9crire hors de la section du projet et de `connaissances\\` (R\xC9ACTIF, post-erreur) / `technos\\` (PR\xC9VENTIF, par l'\xC9claireur uniquement) (sauf `wiki\\index.md` / `wiki\\log.md`, toujours mis \xE0 jour).\n+\n+## Gabarits\n+\n+### wiki\\projets\\<logiciel>\\<logiciel>.md (hub du projet)\n+\n+```\n+# <logiciel>\n+Provenance : install, <date> ; description tenue au cadrage et \xE0 la livraison.\n+Sources : [[raw/projets/<logiciel>/cadrage/<fichier>|cadrage vN]].\n+## Description (1-3 lignes : ce que c'est, stack, statut)\n+## Notes du projet\n+- [[wiki/projets/<logiciel>/attentes|attentes]] : r\xE9sum\xE9\n+- [[wiki/projets/<logiciel>/etat|\xE9tat r\xE9el]] : r\xE9sum\xE9\n+- [[wiki/projets/<logiciel>/mesures|mesures]] : r\xE9sum\xE9\n+- [[raw/projets/<logiciel>/cadrage/<date>-cadrage-v1|cadrage v1]] : r\xE9sum\xE9 (+ maquettes)\n+## Liens transverses\n+- [[fiches li\xE9es]]\n+```\n+\n+### wiki\\projets\\<logiciel>\\attentes.md\n+\n+```\n+# <logiciel> \u2014 attentes\n+Provenance : <agent>, <date>, <raison>.\n+Sources : [[raw/projets/<logiciel>/cadrage/<fichier>|cadrage vN]].\n+## Faits (v\xE9rifi\xE9s)\n+## \xC9l\xE9ments de fid\xE9lit\xE9 (F1, F2, ... valid\xE9s par Marius)\n+## Charte / interdits\n+## Cartouche : CI | test humain | cible de d\xE9ploiement | test UI\n+## Hypoth\xE8ses\n+## Liens\n+```\n+\n+### wiki\\projets\\<logiciel>\\etat.md\n+\n+```\n+# <logiciel> \u2014 \xE9tat r\xE9el\n+Provenance : <agent>, <date>, <raison>.\n+Sources : observation directe du code, <date>.\n+## Structure (dossiers, modules, o\xF9 vit quoi)\n+## Commandes (installer, lancer, tester)\n+## D\xE9cisions prises (et pourquoi)\n+## Liens\n+```\n+\n+### wiki\\projets\\<logiciel>\\mesures.md (et wiki\\mesures.md global)\n+\n+```\n+| date | action | tokens in | tokens out | dur\xE9e min | preuve (sid + commits/merge) |\n+```\n+\n+Amendement 1/12 : la ligne est \xE9crite par la session depuis `mesures-auto.ps1` (tokens + dur\xE9e AUTOMATIQUES, \xAB passe \xBB au d\xE9part puis \xAB passe -Sid \xBB en fin) ; on ne demande PLUS le compteur Vibe \xE0 Marius (les \u20AC restent son relev\xE9 occasionnel). Les anciennes lignes \xAB compteur avant/apr\xE8s \xBB restent telles quelles (historique) ; l'en-t\xEAte se retouche en place au premier ajout au nouveau format.\n+\n+### wiki\\connaissances\\<sujet>.md (fiche ou Q&R)\n+\n+```\n+# <sujet> (Q&R si c'est une r\xE9ponse captur\xE9e)\n+Provenance : <agent>, <date>. (Q&R : session de discussion, question de Marius.)\n+Sources : [[raw/projets/<logiciel>/preuves/<fichier>|preuve]] ou : preuve ex\xE9cut\xE9e <description>, <date>.\n+Probl\xE8me / Question : ...\n+Preuve : <sortie ex\xE9cut\xE9e r\xE9elle, jamais une opinion>\n+Solution / R\xE9ponse (v\xE9rifi\xE9e le <date>) : ...\n+Projets li\xE9s : [[wiki/projets/<logiciel>/etat|<logiciel>]] + 1 ligne de contexte\n+## Liens\n+```\n+\n+### wiki\\technos\\<sujet>.md (fiche techno, PR\xC9VENTIVE \u2014 produite par l'\xC9claireur uniquement)\n+\n+Une fiche par techno (slug = nom de la techno : `vite.md`, `tauri-v2.md`...). Si une fiche existe d\xE9j\xE0 sur le sujet : extension cibl\xE9e en place, jamais de doublon. Le B\xE2tisseur lit la fiche de son lot AVANT de coder ce lot. Gabarit canonique : `wiki\\_gabarits\\fiche-techno.md` dans le coffre.\n+\n+```\n+# <Techno> (<version>) \u2014 <ce que \xE7a apporte au lot>\n+Date: AAAA-MM-JJ | Type: fiche techno | Projet: <logiciel>\n+Provenance : eclaireur, <date>, lot <nom du lot> de [[wiki/projets/<logiciel>/plan-v<N>|plan-v<N>]]\n+Sources : URLs (doc officielle d'abord) + versions + date de consultation\n+\n+## Probl\xE8me\n+Ce que le lot doit obtenir (contexte du projet).\n+\n+## Preuve\n+Commandes EX\xC9CUT\xC9ES + sorties R\xC9ELLES coll\xE9es + versions + plateforme. Jamais \xAB devrait permettre \xBB.\n+\n+## Solution\n+Setup / contrat reproductible, \xE9tape par \xE9tape. Promesse d'interface niveau machine (ex. `choisir_coup(etat: dict) -> str`). Commande \xAB revie canari \xBB \xE0 rejouer plus tard pour v\xE9rifier que la fiche n'a pas pourri.\n+\n+## Pi\xE8ges\n+Avec preuves (versions test\xE9es, comportements r\xE9els constat\xE9s).\n+\n+## Recommandation\n+GO / voie alternative / ABANDON \u2014 une phrase : ce qui marche, ce qui bloque.\n+\n+## Voir aussi\n+- [[wiki/projets/<logiciel>/<logiciel>|<logiciel>]] (hub du projet)\n+- [[fiches li\xE9es]]\n+```\n+\n+R\xE8gles : preuves ex\xE9cut\xE9es uniquement (10 essais max par obstacle, puis recommandation) ; jamais de secret ; \u2264 ~80 lignes (sinon scinder la fiche) ; ingest complet (ligne `wiki\\index.md` section Technos + entr\xE9e `wiki\\log.md`).\ndiff --git a/.vibe/skills/lire-memoire/SKILL.md b/.vibe/skills/lire-memoire/SKILL.md\nnew file mode 100644\nindex 0000000..ccaa442\n--- /dev/null\n+++ b/.vibe/skills/lire-memoire/SKILL.md\n@@ -0,0 +1,51 @@\n+---\n+name: lire-memoire\n+description: Lire la m\xE9moire de la factory v2 (format LLM Wiki) : wiki\\index.md d'abord, puis les pages cibl\xE9es seulement ; les sources immuables vivent dans raw\\. Jamais tout relire.\n+user-invocable: false\n+---\n+\n+# Lire la m\xE9moire (factory v2 \u2014 format LLM Wiki)\n+\n+Coffre : `C:\\Users\\mariu\\Documents\\vault`. Deux couches, deux r\xF4les, jamais m\xE9lang\xE9s :\n+\n+- **`wiki\\` = la synth\xE8se**, \xE9crite et maintenue par les agents : c'est ta lecture de travail au quotidien.\n+- **`raw\\` = les sources**, immuables : cadrages valid\xE9s, maquettes, retours de go\xFBt de Marius, preuves d'ex\xE9cution. On n'y va que pour v\xE9rifier un d\xE9tail exact ; on ne modifie jamais un fichier raw.\n+\n+Le projet courant = `wiki\\projets\\<logiciel>\\` (le nom du logiciel = le nom du dossier du projet).\n+\n+## Le protocole de lecture (toujours le m\xEAme, dans cet ordre)\n+\n+1. **`wiki\\index.md` d'abord, TOUJOURS** : le catalogue du coffre, une ligne par page (lien + r\xE9sum\xE9). Un projet = une ligne, qui pointe vers son hub `wiki\\projets\\<logiciel>\\<logiciel>.md` (description du projet + une ligne par note du projet + fiches li\xE9es).\n+2. Chronologie (\xAB qu'est-ce qui s'est pass\xE9 r\xE9cemment sur ce projet ? \xBB) : **`wiki\\log.md`**, en partant du bas (le plus r\xE9cent est en dernier).\n+3. Puis, selon ton besoin, RIEN de plus :\n+\n+| Ton besoin | Ce que tu lis ensuite |\n+|---|---|\n+| Nouveau projet, avant de coder | le hub + `attentes.md` + `etat.md` + TOUTE fiche de `wiki\\connaissances\\` ou `wiki\\technos\\` pertinente pour ta stack ou tes d\xE9pendances (rep\xE9r\xE9e depuis l'index). |\n+| Passe `/construire` (toi = architecte) | le dossier de cadrage dans `raw\\projets\\<logiciel>\\cadrage\\` + le hub + `attentes.md` + `etat.md` + le plan de la passe `plan-v<N>.md` + pour chaque lot sa fiche `wiki\\technos\\` cit\xE9e + les fiches `wiki\\connaissances\\` pertinentes. |\n+| Tu es le B\xE2tisseur, avant de coder un lot | la fiche `wiki\\technos\\` cit\xE9e dans la ligne `Techno :` du lot (lue AVANT de coder ce lot), puis le cadrage pour les \xE9l\xE9ments F du lot. |\n+| Petite modif | `attentes.md` (attentes + interdits), puis `etat.md` (structure r\xE9elle). Le code, cibl\xE9 seulement. |\n+| Grosse passe ou reprise | le dossier de cadrage dans `raw\\projets\\<logiciel>\\cadrage\\` (cadrage de la passe + maquettes valid\xE9es), puis `attentes.md` + `etat.md`. |\n+| Fid\xE9lit\xE9 visuelle | la maquette concern\xE9e dans `raw\\projets\\<logiciel>\\cadrage\\` (l'app et la maquette se go\xFBtent c\xF4te \xE0 c\xF4te). |\n+| Bug, d\xE9pendance, pi\xE8ge | la fiche correspondante dans `wiki\\connaissances\\` (rep\xE9r\xE9e depuis l'index ou la section `## Liens` d'une note). |\n+| Question ouverte, discussion | cherche dans l'index une page couvrant le sujet, y compris **(Q&R)**, AVANT toute recherche : la r\xE9ponse est peut-\xEAtre d\xE9j\xE0 prouv\xE9e et fich\xE9e. |\n+| Co\xFBts | `wiki\\projets\\<logiciel>\\mesures.md` ; `wiki\\mesures.md` (global) uniquement pour un bilan demand\xE9. |\n+\n+## Deux dossiers transverses, deux r\xF4les (ne jamais m\xE9langer)\n+\n+- **`wiki\\connaissances\\` = R\xC9ACTIF** : une le\xE7on apprise APR\xC8S une erreur rencontr\xE9e (probl\xE8me \u2192 preuve ex\xE9cut\xE9e \u2192 solution), \xE9crite par l'agent qui a v\xE9cu l'erreur. On la lit quand on retombe sur le sujet.\n+- **`wiki\\technos\\` = PR\xC9VENTIF** : la doc d'une techno/feature AVANT la construction, produite par l'**\xC9claireur** quand un lot du plan est jug\xE9 trop sp\xE9cial ou ambigu pour le B\xE2tisseur. Le B\xE2tisseur lit la fiche techno de son lot AVANT de coder ce lot.\n+\n+## wiki\\ ou raw\\ : la r\xE8gle de d\xE9tour\n+\n+- Comprendre, impl\xE9menter, discuter : les pages **wiki** (synth\xE8se v\xE9rifi\xE9e, dat\xE9e, sources cit\xE9es).\n+- V\xE9rifier un d\xE9tail exact (le mot de Marius, un pixel d'une maquette, une sortie d'ex\xE9cution) : le fichier **raw** cit\xE9 dans la ligne `Sources :` de la page wiki.\n+- Une page wiki contredit le code ? **La r\xE9alit\xE9 (le code) gagne** : signale la d\xE9rive et corrige la note (selon ecrire-memoire, ingest complet) si tu es le Retoucheur sur le fichier touch\xE9.\n+\n+## R\xE8gles\n+\n+- La m\xE9moire est TOUJOURS la premi\xE8re source d'information : on ne cherche ailleurs (web, essais) qu'apr\xE8s elle. Un pi\xE8ge d\xE9j\xE0 fich\xE9 ne se paie jamais deux fois.\n+- Ne JAMAIS lire tout le coffre ni toute la section d'un projet : chaque page fait ~80 lignes max et se lit pour un besoin pr\xE9cis.\n+- Les liens `[[...]]` d'une page sont le chemin de lecture naturel : suis-les au lieu de deviner.\n+- `raw\\` ne se lit JAMAIS en entier : on ouvre le fichier pr\xE9cis cit\xE9, rien d'autre.\n+- Une information utile semble absente ? Cherche-la dans le hub, puis dans l'index ; si elle n'existe nulle part, c'est un trou : \xE9tablis-la, puis \xE9cris-la (ecrire-memoire).\ndiff --git a/.vibe/skills/merge/SKILL.md b/.vibe/skills/merge/SKILL.md\nnew file mode 100644\nindex 0000000..729e73b\n--- /dev/null\n+++ b/.vibe/skills/merge/SKILL.md\n@@ -0,0 +1,22 @@\n+---\n+name: merge\n+description: Publication d'une version (factory v2) : merge dev vers main, tag de version, d\xE9ploiement \xE0 la cible du projet.\n+user-invocable: true\n+disable-model-invocation: true\n+---\n+\n+# /merge \u2014 publier une version d\xE9ploy\xE9e (CDC v2, section 7)\n+\n+La session ex\xE9cute, sur d\xE9cision explicite de Marius (apr\xE8s son go\xFBt) :\n+\n+1. V\xE9rifie que `dev` est propre et que sa CI passe (joue les tests si du code a chang\xE9 depuis le dernier PASS).\n+2. `git checkout main && git merge --no-ff dev`.\n+3. Tag de version : lis les tags existants (`git tag`), incr\xE9mente le mineur (v1.0 \u2192 v1.1) ; premier tag = `v1.0`. Pose le tag.\n+4. D\xE9ploie \xE0 la cible d\xE9clar\xE9e dans la m\xE9moire (`wiki\\projets\\<logiciel>\\attentes.md`, cartouche ; coffre `C:\\Users\\mariu\\Documents\\vault`) :\n+   - app locale (Tauri) : build de l'app + copie de l'artefact au chemin o\xF9 Marius lance le logiciel (chemin du cartouche),\n+   - site web : la proc\xE9dure \xE9crite au cadrage ; proc\xE9dure absente : stoppe et demande-la \xE0 Marius (elle sera m\xE9moris\xE9e).\n+5. Pousse si un remote existe ; \xE9chec de push : m\xE9mo \xAB sauvegarde en attente \xBB, non bloquant.\n+6. **Mise \xE0 jour de la m\xE9moire** (ingest complet selon `.vibe/skills/ecrire-memoire/SKILL.md`) : `wiki\\projets\\<logiciel>\\etat.md` (version publi\xE9e, tag, chemin de d\xE9ploiement v\xE9rifi\xE9), `wiki\\index.md` (r\xE9sum\xE9 mis \xE0 jour), `wiki\\log.md` (entr\xE9e `## [date] publication | <logiciel> v<x.y>`). Une version publi\xE9e que la m\xE9moire ne d\xE9crit pas est une d\xE9rive.\n+7. Rends compte : version publi\xE9e, tag pos\xE9, o\xF9 c'est d\xE9ploy\xE9, comment le lancer.\n+\n+`main` ne re\xE7oit JAMAIS de travail direct, hors branche `hotfix` (r\xE9parer la version d\xE9ploy\xE9e au plus vite, puis rapporter la correction vers `dev`).\ndiff --git a/.vibe/skills/modif/SKILL.md b/.vibe/skills/modif/SKILL.md\nnew file mode 100644\nindex 0000000..89b260c\n--- /dev/null\n+++ b/.vibe/skills/modif/SKILL.md\n@@ -0,0 +1,26 @@\n+---\n+name: modif\n+description: Voie rapide de petite modif (factory v2) : la session v\xE9rifie les crit\xE8res d'\xE9ligibilit\xE9 puis d\xE9l\xE8gue au Retoucheur ; go\xFBt et merge restent \xE0 Marius.\n+user-invocable: true\n+disable-model-invocation: true\n+---\n+\n+# /modif <description> \u2014 la voie rapide (CDC v2, section 4)\n+\n+## La grille d'\xE9ligibilit\xE9 (\xE0 v\xE9rifier AVANT de d\xE9l\xE9guer)\n+\n+La modif doit \xEAtre : **locale, r\xE9versible, couverte par les tests existants, sans changement de comportement**. Si toi ou le Retoucheur estimez qu'elle sort de la grille (trop lourde, ambigu\xEB, comportement \xE0 changer, attente \xE0 interpr\xE9ter) : refuse la voie rapide et propose un cadrage partiel en session d\xE9di\xE9e (`/cadrage`). Au moindre doute : escalade, jamais l'inverse.\n+\n+## D\xE9roul\xE9\n+\n+0. **Mesure de d\xE9part (automatique, ne demande RIEN \xE0 Marius)** : ex\xE9cute `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe` et garde le `sid` du JSON rendu : c'est TA session. Script absent ou JSON vide : note juste l'heure de d\xE9part.\n+1. V\xE9rifie le repo propre (`git status`) ; lis la m\xE9moire du projet selon `.vibe/skills/lire-memoire/SKILL.md` (coffre `C:\\Users\\mariu\\Documents\\vault`, section `wiki\\projets\\<logiciel>\\`).\n+2. Cr\xE9e la branche `feature/<modif>`.\n+3. Engendre le **Retoucheur** (profil `retoucheur`) avec : la description de la modif, la branche, le nom du logiciel.\n+4. Au rendu, **mesure de fin (automatique)** : ex\xE9cute `powershell -NoProfile -ExecutionPolicy Bypass -File .vibe/mesures-auto.ps1 passe -Sid <sid de l'\xE9tape 0>` et \xE9cris TOI-M\xCAME la ligne dans `wiki\\projets\\<logiciel>\\mesures.md` : `| date du jour | /modif <modif> | tokens in | tokens out | dur\xE9e min | sid + commits en preuve |` (en-t\xEAte `| date | action | tokens in | tokens out | dur\xE9e min | preuve |`, retouche l'ancien en-t\xEAte en place au premier ajout). **Ne demande JAMAIS le compteur Vibe \xE0 Marius.** Puis remets \xE0 Marius \xE0 l'\xE9crit : ce qui a chang\xE9, ce qu'il doit go\xFBter (commande de lancement + \xE9l\xE9ment pr\xE9cis \xE0 contr\xF4ler), et la commande du merge manuel `feature/<modif>` \u2192 `dev`.\n+\n+## Les retours de go\xFBt (protocole anti-bricolage, amendement 1/12)\n+\n+D\xE8s r\xE9ception de la liste compl\xE8te de Marius : **archive-la VERBATIM** dans `raw\\projets\\<logiciel>\\retours\\<AAAA-MM-JJ>-retour-gout-<n>.md` (selon ecrire-memoire), puis m\xEAmes r\xE8gles que `/construire` : diagnostic par TOI (cause racine + cahier de correction \xE9crit) avant toute invocation, UN seul appel Retoucheur avec le cahier complet, fix prouv\xE9 (sc\xE9nario de reproduction rejou\xE9 + CI verte), un fix qui rate son crit\xE8re \u2192 retour au diagnostic, jamais un deuxi\xE8me fix \xE0 l'aveugle. Apr\xE8s les corrections : relance `passe -Sid <sid>`, retouche en place la ligne mesures.md, remets le go\xFBt avec la liste courte \xE0 re-tester.\n+\n+Le go\xFBt et le merge appartiennent \xE0 Marius. Tu ne merges JAMAIS.\ndiff --git a/AGENTS.md b/AGENTS.md\nnew file mode 100644\nindex 0000000..4015ecb\n--- /dev/null\n+++ b/AGENTS.md\n@@ -0,0 +1,27 @@\n+# Factory v2 \u2014 consignes permanentes de session\n+\n+Ce dossier est un logiciel de la **factory v2** de Marius. Son contexte ne vit pas dans les sessions : il vit dans la m\xE9moire. Toute session repart de z\xE9ro, la m\xE9moire non.\n+\n+## M\xE9moire d'abord (avant TOUTE r\xE9ponse sur ce projet)\n+\n+1. Lis `C:\\Users\\mariu\\Documents\\vault\\wiki\\index.md` (la carte du coffre), puis les pages cibl\xE9es de `wiki\\projets\\<logiciel>\\` selon `.vibe/skills/lire-memoire/SKILL.md`. Le nom du logiciel = le nom du dossier de ce projet.\n+2. Toute question sur ce projet se documente d'abord dans la m\xE9moire : attentes (`wiki\\projets\\<logiciel>\\attentes.md`), \xE9tat v\xE9rifi\xE9 (`etat.md`), chronologie (`wiki\\log.md`), fiches transverses (`wiki\\connaissances\\` = r\xE9actif post-erreur, `wiki\\technos\\` = pr\xE9ventif par l'\xC9claireur), sources immuables (`raw\\projets\\<logiciel>\\`).\n+3. La m\xE9moire contredit le code ? La r\xE9alit\xE9 (le code) gagne : signale la d\xE9rive et corrige la note selon le protocole.\n+\n+## \xC9crire dans la m\xE9moire\n+\n+Toute action qui change la r\xE9alit\xE9 (cadrage valid\xE9, retour de go\xFBt, livraison, modif, publication, apprentissage) se termine par sa trace dans la m\xE9moire, selon `.vibe/skills/ecrire-memoire/SKILL.md` : archivage de la source dans `raw\\` (immuable) + ingest complet dans `wiki\\` (page + catalogue + log, sources cit\xE9es). Aucune passe n'est close avant. Jamais de r\xE9\xE9criture en bloc, jamais de secret dans le coffre, jamais de retouche d'un fichier raw.\n+\n+## Capturer les r\xE9ponses impactantes (Q&R)\n+\n+Si une r\xE9ponse t'a co\xFBt\xE9 une vraie recherche (diagnostic, comparatif, explication v\xE9rifi\xE9e) ET qu'elle est r\xE9utilisable (la m\xEAme question se reposera) : capture-la selon `.vibe/skills/ecrire-memoire/SKILL.md` \u2014 fiche Q&R dans `wiki\\connaissances\\` si transverse, ligne cibl\xE9e dans `wiki\\projets\\<logiciel>\\etat.md` (D\xE9cisions) si propre au projet. On capture la CONCLUSION (question + r\xE9ponse + preuve), jamais le dialogue. Dat\xE9e, prouv\xE9e, li\xE9e, index\xE9e : la prochaine session la trouvera au lieu de re-chercher. Inversement, AVANT de chercher : consulte l'index, la r\xE9ponse y est peut-\xEAtre d\xE9j\xE0.\n+\n+## Commandes du projet\n+\n+`/cadrage` `/construire` `/modif` `/merge` `/audit` \u2014 voir `.vibe/skills/`.\n+\n+CLI : `.\\usine\\factory.ps1` (`init` / `new` / `check` / `status` / `template`) \u2014 `check` en pr\xE9requis de toute mission agent (gate), \xE9tat actif dans `usine\\.factory\\active.json`.\n+\n+## Interdits\n+\n+Merge sur main ou dev sans d\xE9cision de Marius ; \xE9crire dans la m\xE9moire hors des r\xE8gles du skill ; modifier ou supprimer un fichier de `raw\\` ; sortir du p\xE9rim\xE8tre du projet ; pendant un test UI agent-desktop : voler le premier plan (`focus-window`, `--headed`) ou laisser la fen\xEAtre test\xE9e minimis\xE9e.\ndiff --git a/usine/factory.ps1 b/usine/factory.ps1\nnew file mode 100644\nindex 0000000..9a194fc\n--- /dev/null\n+++ b/usine/factory.ps1\n@@ -0,0 +1,172 @@\n+# factory.ps1 - CLI de la factory v2 (inspire de specify-cli / github/spec-kit)\n+# Un seul script, aucune dependance. L'etat de la feature active vit dans usine\\.factory\\active.json\n+# (override : $env:FACTORY_FEATURE), jamais deduit de la branche git courante.\n+# Usage : \"init\" depuis la racine du DEPOT factory (la ou vit nouveau-logiciel.ps1) ; \"new\"/\"check\"/\"status\"/\"template\" depuis la racine du projet :\n+#   powershell -NoProfile -ExecutionPolicy Bypass -File .\\usine\\factory.ps1 init -Nom \"mon-logiciel\"\n+#   .\\usine\\factory.ps1 new <slug> [-Logiciel <nom>] [-Description \"...\"] [-Json] [-DryRun]\n+#   .\\usine\\factory.ps1 check [-RequireCadrage] [-RequirePlan] [-Json] [-PathsOnly]\n+#   .\\usine\\factory.ps1 status [-Json]\n+#   .\\usine\\factory.ps1 template <nom-gabarit> [-Json]\n+param(\n+    [Parameter(Position = 0)][string]$Commande,\n+    [Parameter(Position = 1)][string]$Argument,\n+    [string]$Nom,\n+    [string]$Chemin,\n+    [string]$Vault,\n+    [string]$Logiciel,\n+    [string]$Description,\n+    [switch]$Json,\n+    [switch]$DryRun,\n+    [switch]$RequireCadrage,\n+    [switch]$RequirePlan,\n+    [switch]$PathsOnly\n+)\n+$ErrorActionPreference = \"Stop\"\n+\n+$racine   = Split-Path -Parent $PSScriptRoot   # racine du projet (le script vit dans usine\\)\n+$usine    = $PSScriptRoot\n+# .vibe vit a la racine du projet (layout copie par nouveau-logiciel.ps1) ; repli : usine\\.vibe dans ce depot\n+$vibeDir  = Join-Path $racine \".vibe\"\n+if (-not (Test-Path $vibeDir)) { $vibeDir = Join-Path $usine \".vibe\" }\n+if (-not $Vault) { $Vault = Join-Path $env:USERPROFILE \"Documents\\vault\" }\n+$etatDir  = Join-Path $usine \".factory\"\n+$etatFile = Join-Path $etatDir \"active.json\"\n+\n+function Read-Active {\n+    if (Test-Path $etatFile) { return (Get-Content $etatFile -Raw | ConvertFrom-Json) }\n+    return $null\n+}\n+function Write-Active([string]$log, [string]$branche, [int]$plan) {\n+    New-Item -ItemType Directory -Path $etatDir -Force | Out-Null\n+    [pscustomobject]@{\n+        logiciel    = $log\n+        branche     = $branche\n+        planVersion = $plan\n+        updated     = (Get-Date -Format \"yyyy-MM-dd HH:mm:ss\")\n+    } | ConvertTo-Json | Set-Content -Path $etatFile -Encoding UTF8\n+}\n+function Out-Result($obj) {\n+    if ($Json) { $obj | ConvertTo-Json -Depth 6 } else { ($obj | Format-List | Out-String) }\n+}\n+\n+switch ($Commande) {\n+    \"init\" {\n+        if (-not $Nom) { throw \"init exige -Nom <nom-du-logiciel>\" }\n+        $argsInit = @(\"-Nom\", $Nom)\n+        if ($Chemin) { $argsInit += @(\"-Chemin\", $Chemin) }\n+        if ($Vault)  { $argsInit += @(\"-Vault\", $Vault) }\n+        & (Join-Path $racine \"nouveau-logiciel.ps1\") @argsInit\n+        $projRoot = if ($Chemin) { Join-Path $Chemin $Nom } else { Join-Path $env:USERPROFILE \"Documents\\Projets\\$Nom\" }\n+        $script:etatDir  = Join-Path $projRoot \"usine\\.factory\"\n+        $script:etatFile = Join-Path $script:etatDir \"active.json\"\n+        Write-Active $Nom \"dev\" 0\n+        Out-Result ([pscustomobject]@{ ok = $true; commande = \"init\"; logiciel = $Nom; branche = \"dev\"; projet = $projRoot; active = $etatFile })\n+    }\n+    \"new\" {\n+        if (-not $Argument) { throw \"new exige un <slug>\" }\n+        $slug = ($Argument.ToLower() -replace \"[^a-z0-9]+\", \"-\" -replace \"^-|-$\", \"\")\n+        $active = Read-Active\n+        $log = if ($Logiciel) { $Logiciel } elseif ($active) { $active.logiciel } else { throw \"new exige -Logiciel <nom> (ou un active.json existant)\" }\n+        $projWiki = Join-Path $Vault \"wiki\\projets\\$log\"\n+        $n = 1\n+        if (Test-Path $projWiki) {\n+            $plans = Get-ChildItem $projWiki -Filter \"plan-v*.md\" -ErrorAction SilentlyContinue\n+            foreach ($p in $plans) {\n+                if ($p.BaseName -match \"plan-v(\\d+)\") { $v = [int]$Matches[1]; if ($v -ge $n) { $n = $v + 1 } }\n+            }\n+        }\n+        $branche = \"{0:d3}-{1}\" -f $n, $slug\n+        $planRel = \"wiki\\projets\\$log\\plan-v$n.md\"\n+        $planAbs = Join-Path $Vault $planRel\n+        if ($DryRun) {\n+            Out-Result ([pscustomobject]@{ ok = $true; dryRun = $true; commande = \"new\"; logiciel = $log; branche = $branche; plan = $planRel })\n+        } else {\n+            New-Item -ItemType Directory -Path $projWiki -Force | Out-Null\n+            if (-not (Test-Path $planAbs)) {\n+                $gabarit = Join-Path $Vault \"wiki\\_gabarits\\plan.md\"\n+                if (Test-Path $gabarit) { Copy-Item $gabarit $planAbs }\n+                else { Set-Content -Path $planAbs -Value \"# plan-v$n - $log`r`n`r`nBranche : $branche`r`nStatut : brouillon`r`n`r`n## Lots`r`n\" -Encoding UTF8 }\n+            }\n+            git -C $racine checkout -b $branche 2>$null\n+            Write-Active $log $branche $n\n+            Out-Result ([pscustomobject]@{ ok = $true; commande = \"new\"; logiciel = $log; branche = $branche; plan = $planRel; active = $etatFile })\n+        }\n+    }\n+    \"check\" {\n+        $errors = @()\n+        $active = Read-Active\n+        $log = if ($Logiciel) { $Logiciel } elseif ($active) { $active.logiciel } else { $null }\n+        if (-not (Test-Path (Join-Path $racine \"AGENTS.md\"))) { $errors += \"AGENTS.md absent a la racine du projet\" }\n+        $agentsDir = Join-Path $vibeDir \"agents\"\n+        $agents = $null\n+        if (Test-Path $agentsDir) { $agents = Get-ChildItem $agentsDir -Filter \"*.toml\" -ErrorAction SilentlyContinue }\n+        if (-not $agents) { $errors += \".vibe\\agents : aucun TOML d'agent\" }\n+        elseif ($agents.Count -lt 3) { $errors += \".vibe\\agents : moins de 3 TOML d'agents\" }\n+        if ($agents) {\n+            foreach ($a in $agents) {\n+                $c = Get-Content $a.FullName -Raw\n+                if (([regex]::Matches($c, \"'''\")).Count % 2 -ne 0) { $errors += \"TOML desequilibre (''' impaire) : $($a.Name)\" }\n+            }\n+        }\n+        $skillsDir = Join-Path $vibeDir \"skills\"\n+        $skills = $null\n+        if (Test-Path $skillsDir) { $skills = Get-ChildItem $skillsDir -Directory -ErrorAction SilentlyContinue }\n+        foreach ($s in @(\"cadrage\", \"construire\", \"modif\", \"lire-memoire\", \"ecrire-memoire\")) {\n+            $found = $false\n+            if ($skills) { foreach ($d in $skills) { if ($d.Name -eq $s) { $found = $true } } }\n+            if (-not $found) { $errors += \"skill absent : .vibe\\skills\\$s\" }\n+        }\n+        if (-not (Test-Path (Join-Path $Vault \"wiki\\index.md\"))) { $errors += \"vault non initialise : $Vault\\wiki\\index.md absent\" }\n+        if ($log) {\n+            if ($RequireCadrage) {\n+                $cad = Join-Path $Vault \"raw\\projets\\$log\\cadrage\"\n+                $files = $null\n+                if (Test-Path $cad) { $files = Get-ChildItem $cad -ErrorAction SilentlyContinue }\n+                if (-not $files) { $errors += \"cadrage absent ou vide : raw\\projets\\$log\\cadrage\\\" }\n+            }\n+            if ($RequirePlan) {\n+                $pw = Join-Path $Vault \"wiki\\projets\\$log\"\n+                $plans = $null\n+                if (Test-Path $pw) { $plans = Get-ChildItem $pw -Filter \"plan-v*.md\" -ErrorAction SilentlyContinue }\n+                if (-not $plans) { $errors += \"plan absent : wiki\\projets\\$log\\plan-v<N>.md\" }\n+            }\n+        }\n+        $paths = [pscustomobject]@{\n+            racine = $racine; usine = $usine; vault = $Vault; active = $etatFile\n+            logiciel = $log\n+            branche = if ($active) { $active.branche } else { $null }\n+        }\n+        if ($PathsOnly) {\n+            Out-Result $paths\n+        } else {\n+            Out-Result ([pscustomobject]@{ ok = ($errors.Count -eq 0); errors = $errors; paths = $paths })\n+            if ($errors.Count -gt 0) { exit 1 }\n+        }\n+    }\n+    \"status\" {\n+        $active = Read-Active\n+        if (-not $active) { throw \"Aucun active.json : lance d'abord 'factory.ps1 new <slug>' ou 'factory.ps1 init -Nom ...'\" }\n+        $planRel = \"wiki\\projets\\$($active.logiciel)\\plan-v$($active.planVersion).md\"\n+        $planAbs = Join-Path $Vault $planRel\n+        $cochees = 0; $total = 0\n+        if (Test-Path $planAbs) {\n+            $c = Get-Content $planAbs -Raw\n+            $total   = ([regex]::Matches($c, \"\\- \\[ \\]\")).Count\n+            $cochees = ([regex]::Matches($c, \"\\- \\[x\\]\")).Count\n+        }\n+        Out-Result ([pscustomobject]@{\n+            ok = $true; logiciel = $active.logiciel; branche = $active.branche\n+            planVersion = $active.planVersion; plan = $planRel\n+            tachesCochees = $cochees; tachesTotal = $total; active = $etatFile\n+        })\n+    }\n+    \"template\" {\n+        if (-not $Argument) { throw \"template exige un <nom-de-gabarit>\" }\n+        $g = Join-Path $Vault (\"wiki\\_gabarits\\\" + $Argument + \".md\")\n+        if (-not (Test-Path $g)) { throw \"Gabarit introuvable : $g\" }\n+        Out-Result ([pscustomobject]@{ ok = $true; gabarit = $Argument; chemin = $g })\n+    }\n+    default {\n+        throw \"Commande inconnue : '$Commande'. Commandes : init | new | check | status | template\"\n+    }\n+}\n", diff_tronque: false } }, fd_contenu_fichier: { "bookSearch:.vibe/skills/audit/SKILL.md": { projet: "bookSearch", chemin: ".vibe/skills/audit/SKILL.md", contenu: "---\nname: audit\ndescription: Lint complet du coffre m\xE9moire (factory v2) : contradictions, p\xE9rim\xE9s, orphelins, liens cass\xE9s, secrets, doublons, concepts sans page.\nuser-invocable: true\ndisable-model-invocation: true\n---\n\n# /audit \u2014 le lint du coffre (CDC v2, section 5)\n\nAucun agent d\xE9di\xE9 : c'est la session qui contr\xF4le, \xE0 la demande de Marius (p\xE9riodicit\xE9 conseill\xE9e : apr\xE8s chaque livraison ou grosse passe, sinon une fois par projet).\n\n## \xC9tape 1 \u2014 Lint du coffre (`C:\\Users\\mariu\\Documents\\vault`)\n\nParcours `index.md` puis toutes les notes list\xE9es, et rapporte en listes s\xE9par\xE9es :\n\n1. **Contradictions** : deux notes (ou une note vs le code r\xE9el) qui affirment des choses incompatibles.\n2. **P\xE9rim\xE9s** : notes d\xE9menties par la r\xE9alit\xE9 actuelle du code (la r\xE9alit\xE9 gagne).\n3. **Orphelins** : note utile absente de son catalogue (fiche/Q&R/page globale \u2192 `index.md` ; note de projet \u2192 son hub `projets\\<logiciel>\\<logiciel>.md`), entr\xE9e de catalogue pointant vers une note inexistante ; notes jamais li\xE9es depuis aucune autre page.\n4. **Concepts sans page** : sujet r\xE9current mentionn\xE9 dans plusieurs notes mais sans fiche dans `connaissances\\`.\n5. **Liens cass\xE9s** : tout `[[...]]` qui ne r\xE9sout vers aucune note du coffre.\n6. **Secrets** : cl\xE9 API, token, mot de passe, cha\xEEne de connexion, o\xF9 que ce soit. Signalement imm\xE9diat, suppression prioritaire.\n7. **Doublons** : deux notes couvrant le m\xEAme sujet (proposer la fusion en une page + redirection des liens).\n8. **Log** : entr\xE9es de `log.md` mal form\xE9es ou op\xE9rations majeures absentes du log.\n9. **Q&R** : r\xE9ponses captur\xE9es sans preuve ni date de v\xE9rification ; Q&R d\xE9menties par une r\xE9alit\xE9 plus r\xE9cente ; Q&R doublonnant une autre note ou une section d'`etat.md`.\n\n## \xC9tape 2 \u2014 V\xE9rit\xE9 vs code (section du projet)\n\nCompare chaque affirmation d'\xE9tat au code r\xE9el : structure, modules, commandes, tests. Trois listes : notes exactes / notes d\xE9riv\xE9es (note vs r\xE9alit\xE9, fichier par fichier) / trous (r\xE9alit\xE9 non couverte par la m\xE9moire).\n\n## \xC9tape 3 \u2014 Corrections\n\nCorrige uniquement apr\xE8s confirmation de Marius, en respectant `.vibe/skills/ecrire-memoire/SKILL.md` (ingest complet : note + index + log ; jamais de r\xE9\xE9criture en bloc ; z\xE9ro secret).\n", binaire: false, tronque: false, taille: 2286 }, "factory-dashboard:.vibe/skills/audit/SKILL.md": { projet: "factory-dashboard", chemin: ".vibe/skills/audit/SKILL.md", contenu: "---\r\nname: audit\r\ndescription: Lint complet du coffre m\xE9moire (factory v2, format LLM Wiki) : contradictions, p\xE9rim\xE9s, orphelins, sources manquantes, liens cass\xE9s, secrets, doublons, archivage raw\\.\r\nuser-invocable: true\r\ndisable-model-invocation: true\r\n---\r\n\r\n# /audit \u2014 le lint du coffre (CDC v2, section 5)\r\n\r\nAucun agent d\xE9di\xE9 : c'est la session qui contr\xF4le, \xE0 la demande de Marius (p\xE9riodicit\xE9 conseill\xE9e : apr\xE8s chaque livraison ou grosse passe, sinon une fois par projet).\r\n\r\n## \xC9tape 1 \u2014 Lint du coffre (`C:\\Users\\mariu\\Documents\\vault`)\r\n\r\nParcours `wiki\\index.md` puis toutes les pages list\xE9es, et rapporte en listes s\xE9par\xE9es :\r\n\r\n1. **Contradictions** : deux pages (ou une page vs le code r\xE9el, ou une page vs une source `raw\\`) qui affirment des choses incompatibles. Une contradiction connue porte son callout `> [!warning] Contradiction` : une contradiction marqu\xE9e est saine, une contradiction non marqu\xE9e est une d\xE9rive.\r\n2. **P\xE9rim\xE9s** : pages d\xE9menties par la r\xE9alit\xE9 actuelle du code (la r\xE9alit\xE9 gagne) ou par une source plus r\xE9cente de `raw\\`.\r\n3. **Orphelins** : page utile absente de son catalogue (fiche/Q&R/page globale \u2192 `wiki\\index.md` ; page de projet \u2192 son hub `wiki\\projets\\<logiciel>\\<logiciel>.md`), entr\xE9e de catalogue pointant vers une page inexistante, page jamais li\xE9e depuis aucune autre.\r\n4. **Sources** : page wiki sans ligne `Sources :` ; fichier de `raw\\` jamais cit\xE9 par aucune page wiki ; fichier raw modifi\xE9 apr\xE8s sa cr\xE9ation (v\xE9rifiable dans le git du coffre).\r\n5. **Concepts sans page** : sujet r\xE9current mentionn\xE9 dans plusieurs pages mais sans fiche dans `wiki\\connaissances\\`.\r\n6. **Liens cass\xE9s** : tout `[[...]]` d'une page wiki qui ne r\xE9sout vers aucune page du coffre. Les liens internes des fichiers de `raw\\` sont historiques : ils ne se retouchent jamais (immutabilit\xE9) et ne comptent pas comme cass\xE9s.\r\n7. **Secrets** : cl\xE9 API, token, mot de passe, cha\xEEne de connexion, o\xF9 que ce soit (wiki OU raw). Signalement imm\xE9diat, suppression prioritaire.\r\n8. **Doublons** : deux pages couvrant le m\xEAme sujet (proposer la fusion en une page + redirection des liens).\r\n9. **Log** : entr\xE9es de `wiki\\log.md` mal form\xE9es ou op\xE9rations majeures absentes du log.\r\n10. **Q&R** : r\xE9ponses captur\xE9es sans preuve ni date de v\xE9rification ; Q&R d\xE9menties par une r\xE9alit\xE9 plus r\xE9cente ; Q&R doublonnant une autre page ou une section d'`etat.md`.\r\n11. **Archivage** : cadrage valid\xE9, retour de go\xFBt ou preuve d'ex\xE9cution qui n'a pas \xE9t\xE9 archiv\xE9 dans `raw\\` (un retour rest\xE9 dans la conversation est une perte).\r\n\r\n## \xC9tape 2 \u2014 V\xE9rit\xE9 vs code (section du projet)\r\n\r\nCompare chaque affirmation d'\xE9tat au code r\xE9el : structure, modules, commandes, tests. Trois listes : pages exactes / pages d\xE9riv\xE9es (note vs r\xE9alit\xE9, fichier par fichier) / trous (r\xE9alit\xE9 non couverte par la m\xE9moire).\r\n\r\n## \xC9tape 3 \u2014 Corrections\r\n\r\nCorrige uniquement apr\xE8s confirmation de Marius, en respectant `.vibe/skills/ecrire-memoire/SKILL.md` (archivage raw + ingest complet ; jamais de r\xE9\xE9criture en bloc ; z\xE9ro secret). Les corrections dans `wiki\\` suivent l'ingest complet ; on ne retouche JAMAIS un fichier raw existant (seule exception : secret).\r\n", binaire: false, tronque: false, taille: 3255 } } };

// src/main.ts
function boot() {
  if (!isInTauri()) {
    setMock(snapshot_real_default);
  }
  registerOverview();
  registerSessions();
  registerProjects();
  registerFiles();
  registerGit();
  registerCosts();
  registerDetail();
  buildShell(document.getElementById("app"));
}
window.__fd = { state, boot, api: api_exports, graphe: graphe_exports, renderMarkdown, shell: { showView, refreshView, preserveScroll } };
boot();
/*! Bundled license information:

dompurify/dist/purify.es.mjs:
  (*! @license DOMPurify 3.5.1 | (c) Cure53 and other contributors | Released under the Apache license 2.0 and Mozilla Public License 2.0 | github.com/cure53/DOMPurify/blob/3.5.1/LICENSE *)
  (*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE *)
*/
