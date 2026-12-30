// Pure logic for Jiangnan Water Town (Herdr native): no host calls, testable in node.
// Works only from what Herdr's live data says: agents(), spaces() (with their tabs),
// focused(), and terminals() for recorded `parent` links. Nothing is invented: every
// compound is a real space (keyed by its space id), every table is a real tab with
// agents in it, every person is a real agent.
// Every position comes from town.js project(u, v, z): one transform for ground, walls,
// roofs, tables, feet and the plates above heads.
import * as T from "./town.js";
export * from "./town.js";
const { W, D0H, SPRITE, HEAD, project, plotOrigin, districtsFor, mapHeight, assignPlots, projectOfSpace,
  STYLE_BY_ID, STYLES, TABLES, SEATS, RING, GATE, TEA, BRIDGE_SPOTS, GARDEN, ADMIN, HOME, projectShort, cellBox } = T;

// ---------- characters ----------
// No placeholder people: only agents Herdr reports are drawn (ROSTER stays empty on purpose).
export const ROSTER = [];
export const META = {
  claude: { name: "Claude Code", role: "分析与实现", col: "#e07a35" },
  codex: { name: "Codex", role: "审查与实现", col: "#2f9e8f" },
  guest: { name: "Agent", role: "其他 agent", col: "#9aa5b1" },
};
export function charOf(agent) {
  const words = [agent.app, agent.program?.key, agent.program?.name].map((s) => String(s || "").toLowerCase());
  if (words.some((w) => /claude/.test(w))) return "claude";
  if (words.some((w) => /codex/.test(w))) return "codex";
  return "guest";
}
export function displayName(agent) {
  return agent.pane_name || agent.program?.name || agent.app || agent.address;
}
export function initialOf(agent, char) {
  if (char === "claude") return "C";
  if (char === "codex") return "X";
  const w = String(agent?.program?.name || agent?.app || "A").replace(/[^A-Za-z0-9\u3400-\u9FFF]/g, "");
  return (w[0] || "A").toUpperCase();
}

// ---------- statuses ----------
export const STATUS = {
  working: { label: "工作中", short: "WORK", tone: "work", color: "#a9d8a6", ink: "#1d5a24" },
  blocked: { label: "需要你", short: "NEED", tone: "warn", color: "#ffd3b8", ink: "#8a1c10" },
  done: { label: "完成", short: "DONE", tone: "ok", color: "#c9f2c4", ink: "#1d5a24" },
  idle: { label: "待命", short: "IDLE", tone: "idle", color: "#d7c6a9", ink: "#2b2118" },
  unknown: { label: "未知", short: "?", tone: "dim", color: "#e1d7c7", ink: "#635b50" },
};
export const RANK = { blocked: 4, done: 3, working: 2, idle: 1 };
export const statusOf = (s) => (STATUS[s] ? s : "unknown");
export const POSE_AT_WORK = Object.fromEntries(STYLES.map((s) => [s.id, s.pose]));
export const SEATED = new Set(["write", "craft", "ledger", "paint", "read", "tea"]);

// ---------- placement ----------
const addG = (o, p) => [o[0] + p[0], o[1] + p[1]];
const urgency = (a, b) => (RANK[b.status] ?? 0) - (RANK[a.status] ?? 0) || (a.seq ?? 0) - (b.seq ?? 0);

// The whole town for this moment. `mem` = saved plot assignment (see town.js assignPlots).
// People carry g (ground u, v) and pt (scene px of the feet) = project(g).
export function plan(agents, spaces, mem, { focusedAgent = null, now = 0, machines = undefined } = {}) {
  const spaceById = new Map(spaces.map((s) => [s.id, s]));
  const spaceIdx = new Map(spaces.map((s, i) => [s.id, i]));
  const proj = new Map();
  for (const s of spaces) {
    const k = projectOfSpace(s);
    if (!proj.has(k)) proj.set(k, []);
    proj.get(k).push(s);
  }
  const keyOfAgent = (a) => {
    const s = spaceById.get(a.space);
    if (s) return projectOfSpace(s);
    return a.space ? `sp:${a.space}` : "admin";
  };
  for (const a of agents) { const k = keyOfAgent(a); if (!proj.has(k)) proj.set(k, []); }
  const live = [...proj.keys()].filter((k) => k !== "admin");
  const next = assignPlots(live, mem, now);
  const districts = districtsFor(next.map);
  // 3.6.1: a finished project leaves the town with its people (house / field, name plate, tables,
  // its agents and their bubbles). Herdr has no project status and its space status ranks done
  // above working, so this is judged per place (one space id) from every agent AND every tab's own
  // status: finished = at least one agent done, nothing working / blocked / unknown, and no tab
  // reporting a state its listed agents do not explain (e.g. a tab working whose agent is not in
  // agents()). Idle agents and plain shells (tab status null / idle) never hold it back.
  // Machines: each place remembers the machines it lives on (mem.home). While any of them is not
  // "ready" in machines() (loading / unavailable / not listed) nothing is newly judged finished
  // and a finished place is shown again (note kept): its agents may just be out of sight.
  // Once seen finished the place is kept in mem.done, so it stays away after done → idle; working
  // or blocked brings it back on its own plot (the plot stays reserved in mem.map, nothing moves).
  // `machines` omitted = caller has no machine info (old callers): every machine counts as ready.
  const mState = new Map();
  if (Array.isArray(machines)) for (const m of machines) if (m && typeof m === "object") mState.set(m.name ?? null, m.layout);
  const ready = (m) => !Array.isArray(machines) || (mState.has(m) ? mState.get(m) === "ready" : m == null);
  const stOf = new Map();
  for (const a of agents) { const k = keyOfAgent(a); if (!stOf.has(k)) stOf.set(k, []); stOf.get(k).push(statusOf(a.status)); }
  const doneInTab = new Set(agents.filter((a) => statusOf(a.status) === "done").map((a) => a.tab));
  const mem0 = mem && typeof mem === "object" ? mem : {};
  const done0 = mem0.done && typeof mem0.done === "object" ? mem0.done : {};
  const home0 = mem0.home && typeof mem0.home === "object" ? mem0.home : {};
  const doneMem = {};
  const homeMem = {};
  const finished = new Set();
  const held = new Set(); // shown only because it could not be confirmed finished
  for (const k of Object.keys(next.map)) {
    const sps = proj.get(k) ?? [];
    const cur = new Set(sps.map((s) => s.machine ?? null));
    for (const a of agents) if (!spaceById.has(a.space) && keyOfAgent(a) === k && typeof a.space === "string" && a.space.includes("/")) cur.add(a.space.split("/")[0]);
    const prev = Array.isArray(home0[k]) ? home0[k].filter((m) => m === null || typeof m === "string") : [];
    const home = new Set([...cur, ...prev.filter((m) => !cur.has(m) && !ready(m))]); // a ready machine without its space really closed it
    if (home.size) homeMem[k] = [...home].sort((x, y) => String(x).localeCompare(String(y)));
    const st = [...(stOf.get(k) ?? [])];
    let unexplained = false;
    for (const s of sps) for (const t of s.tabs ?? []) {
      if (t?.status == null) continue;
      const ts = statusOf(t.status);
      if (ts === "idle") continue;
      if (ts === "done") { if (!doneInTab.has(t.id)) unexplained = true; continue; }
      st.push(ts); // working / blocked / unknown in a tab counts even if its agent is not listed
    }
    const had = Number.isFinite(done0[k]) ? done0[k] : null;
    const offline = [...home].some((m) => !ready(m));
    if (st.some((x) => x === "working" || x === "blocked")) continue; // reactivated: note dropped
    if (st.includes("unknown") || unexplained || offline) { if (had != null) { doneMem[k] = had; held.add(k); } continue; }
    if (st.includes("done")) { doneMem[k] = had ?? now; finished.add(k); }
    else if (had != null) { doneMem[k] = had; finished.add(k); }
  }

  const mkCompound = (key, e) => {
    const sp = proj.get(key) ?? [];
    const isAdmin = key === "admin";
    const po = isAdmin ? { d: 0, o: ADMIN.o } : plotOrigin(e.plot);
    const firstName = sp[0]?.name ?? null;
    return {
      key, o: po.o, d: po.d, box: { ...cellBox(po.o), d: po.d }, plot: e?.plot ?? -1, style: e?.style ?? "admin", alt: e?.alt ?? 0,
      live: proj.has(key), spaces: sp.map((s) => s.id), spaceNames: sp.map((s) => s.name ?? s.id),
      name: isAdmin ? "管理处" : firstName,
      short: projectShort(key, firstName),
      place: isAdmin ? "公共管理处" : STYLE_BY_ID[e.style].zh,
      col: null,
      sign: (() => { const b = isAdmin ? T.PUBLIC_VOLUMES[0] : (() => { const h0 = T.volumesOf(e.style, e.alt)[0]; return { ...h0, u0: h0.u0 + po.o[0], u1: h0.u1 + po.o[0], v0: h0.v0 + po.o[1], v1: h0.v1 + po.o[1] }; })(); return project(...T.signOn(b)); })(),
      tabs: sp.reduce((n, s) => n + (s.tabs?.length ?? 0), 0),
      working: 0, blocked: 0, done: 0, idle: 0, agents: 0, tables: [], moreTabs: 0,
    };
  };
  const compounds = Object.entries(next.map).filter(([k]) => !finished.has(k)).map(([k, e]) => mkCompound(k, e)).sort((a, b) => a.plot - b.plot);
  const admin = mkCompound("admin", null);
  const byKey = new Map([...compounds, admin].map((c) => [c.key, c]));

  const people = [];
  const overflow = [];
  const gone = agents.filter((a) => finished.has(keyOfAgent(a))); // left with their finished place
  agents = agents.filter((a) => !finished.has(keyOfAgent(a)));
  const roster = new Set([...agents, ...gone].map(charOf));
  const missing = ROSTER.filter((c) => !roster.has(c));
  const person = (a, extra) => ({ key: a.address, agent: a, char: charOf(a), status: statusOf(a.status), name: displayName(a), focused: a.address === focusedAgent || Boolean(a.focused), project: keyOfAgent(a), ...extra, pt: extra.g ? project(...extra.g) : null });

  // idle: public teahouse, then the bridge ends, then the garden. Roster homes first.
  const restUsed = new Set();
  const restSpots = [
    ...TEA.seats.map((g, i) => ({ id: `tea${i}`, g, where: "tea", pose: i < TABLES.length * SEATS.length ? "tea" : "stand", table: Math.floor(i / SEATS.length) })),
    ...BRIDGE_SPOTS.map((g, i) => ({ id: `bridge${i}`, g, where: "bridge", pose: "stand" })),
    ...GARDEN.spots.map((g, i) => ({ id: `garden${i}`, g, where: "garden", pose: "stand" })),
  ];
  const homeId = (c) => (HOME[c] ? `${HOME[c][0]}${HOME[c][1]}` : null);
  for (const c of missing) restUsed.add(homeId(c));
  const takeRest = (c) => {
    const h = homeId(c);
    const order = h && !restUsed.has(h) ? [restSpots.find((s) => s.id === h), ...restSpots] : restSpots;
    const s = order.find((q) => !restUsed.has(q.id));
    if (s) restUsed.add(s.id);
    return s ?? null;
  };

  // per compound: real tabs with non-idle agents get tables, in space/tab order
  const busy = new Map();
  for (const a of agents) {
    const k = keyOfAgent(a);
    const c = byKey.get(k);
    if (c) { c.agents++; const st = statusOf(a.status); if (c[st] != null) c[st]++; }
    if (statusOf(a.status) === "idle") continue;
    if (!busy.has(k)) busy.set(k, []);
    busy.get(k).push(a);
  }
  for (const [k, list] of busy) {
    const c = byKey.get(k);
    const tabs = new Map();
    for (const a of list) { if (!tabs.has(a.tab)) tabs.set(a.tab, []); tabs.get(a.tab).push(a); }
    const order = [...tabs.keys()].sort((x, y) => {
      const ax = tabs.get(x)[0], ay = tabs.get(y)[0];
      return (spaceIdx.get(ax.space) ?? 1e9) - (spaceIdx.get(ay.space) ?? 1e9) || (ax.tab_index ?? 0) - (ay.tab_index ?? 0) || String(x).localeCompare(String(y));
    });
    let ringN = 0;
    const atWork = k === "admin" ? "ledger" : POSE_AT_WORK[c.style] ?? "write";
    order.forEach((tab, ti) => {
      const members = tabs.get(tab).sort(urgency);
      const t = TABLES[ti];
      if (t) {
        const a0 = members[0];
        const g = addG(c.o, t);
        c.tables.push({ tab, name: a0.tab_name || String(a0.tab_index ?? "?"), space: a0.space, n: members.length, status: members.map((m) => m.status).sort((p, q) => (RANK[q] ?? 0) - (RANK[p] ?? 0))[0], g, pt: project(...g), index: ti });
      } else c.moreTabs++;
      members.forEach((a, si) => {
        const st = statusOf(a.status);
        const pose = st === "blocked" ? "raise" : st === "done" ? "cheer" : st === "working" ? atWork : "stand";
        if (t && si < SEATS.length) {
          people.push(person(a, { where: k, table: ti, seat: si, pose, g: addG(c.o, [t[0] + SEATS[si][0], t[1] + SEATS[si][1]]) }));
        } else if (ringN < RING.length) {
          people.push(person(a, { where: k, table: t ? ti : -1, seat: -1, pose: st === "working" ? "scroll" : pose, g: addG(c.o, RING[ringN++]) }));
        } else overflow.push(person(a, { where: k, pose, g: null }));
      });
    });
  }
  for (const a of [...agents].filter((a) => statusOf(a.status) === "idle").sort(urgency)) {
    const s = takeRest(charOf(a));
    if (s) people.push(person(a, { where: s.where, pose: s.pose, g: s.g, seat: s.where === "tea" ? 0 : -1 }));
    else overflow.push(person(a, { where: "tea", pose: "stand", g: null }));
  }
  for (const c of missing) {
    const s = restSpots.find((q) => q.id === homeId(c));
    people.push({ key: `roster-${c}`, agent: null, char: c, status: "unknown", where: s.where, pose: s.pose === "tea" ? "tea" : "stand", g: s.g, pt: project(...s.g), name: META[c].name, focused: false, project: null });
  }
  // short plates: "C·LANT", "X·河图", numbered when two would read the same
  const shortOf = (p) => (p.project ? (byKey.get(p.project)?.short ?? projectShort(p.project, p.agent?.space_name)) : "未连接");
  const all = [...people, ...overflow];
  const base = new Map(all.map((p) => [p.key, `${initialOf(p.agent, p.char)}·${shortOf(p)}`]));
  const seen = new Map();
  const order = [...all].sort((a, b) => (a.agent?.seq ?? 1e9) - (b.agent?.seq ?? 1e9) || String(a.key).localeCompare(String(b.key)));
  const count = new Map();
  for (const p of order) count.set(base.get(p.key), (count.get(base.get(p.key)) ?? 0) + 1);
  for (const p of order) {
    const b = base.get(p.key);
    if (count.get(b) === 1) { p.tag = b; continue; }
    const n = (seen.get(b) ?? 0) + 1; seen.set(b, n);
    const [i, rest] = b.split("·");
    p.tag = `${i}${n}·${rest}`;
  }
  const labels = labelsFor(agents);
  for (const p of all) p.label = p.agent ? labels.get(p.agent.address) : `${p.name}（未连接）`;
  people.sort((p, q) => p.g[0] + p.g[1] - (q.g[0] + q.g[1]) || p.pt[0] - q.pt[0]);
  return { people, overflow, compounds, admin, mem: { ...next, done: doneMem, home: homeMem }, districts, mapH: mapHeight(districts), finished: [...finished], held: [...held], gone };
}

// ---------- viewport ----------
// The town always fills the column's width (world width W ↔ block width), so nothing is cut
// at the sides; below the last district the view is filled with more (empty) new districts.
// Zoom only enlarges.
export const MIN_SCALE = 0.45;
export const ZOOMS = [1, 1.35, 1.8, 2.4];
export const baseScale = (w, _h) => Math.max(MIN_SCALE, w / W);
// Districts to draw so the picture always reaches the bottom of the block.
export function drawnDistricts(districts, w, h, zoom = 1) {
  const s = baseScale(w, h) * zoom;
  let n = districts;
  while (mapHeight(n) < h / s) n++;
  return n;
}
// cam = world point at the view's top-left. Returns the clamped camera and px offsets.
export function view(w, h, mapH, zoom, cam) {
  const s = baseScale(w, h) * zoom;
  const vw = w / s, vh = h / s;
  const H = Math.max(mapH, vh);
  const cx = W <= vw ? (W - vw) / 2 : Math.min(Math.max(cam?.x ?? (W - vw) / 2, 0), W - vw);
  const cy = Math.min(Math.max(cam?.y ?? 0, 0), H - vh);
  return { s, cam: { x: cx, y: cy }, vw, vh, x: -cx * s, y: -cy * s };
}
export const toBox = (pt, v) => [v.x + pt[0] * v.s, v.y + pt[1] * v.s];
export function camFor(rect, w, h, mapH, zoom) {
  const s = baseScale(w, h) * zoom;
  const vw = w / s, vh = h / s;
  return view(w, h, mapH, zoom, { x: rect.x + rect.w / 2 - vw / 2, y: rect.y + rect.h / 2 - vh / 2 }).cam;
}

// ---------- plates above heads, bubbles and gate plates (layer px = world px × s) ----------
export function tagWidth(text, fs) {
  let units = 0;
  for (const ch of String(text)) units += /[\u2E80-\u9FFF\uFF00-\uFFEF]/.test(ch) ? 1.0 : 0.62;
  return Math.ceil(units * fs + 10);
}
export const tagFont = (s) => (s >= 1.2 ? 10 : 9);
// Project name labels are small and light (the buildings themselves say what they are: no
// 茶馆 / 书院 / 园林 signs). Only real project / space names appear on them.
export const PLATE = { fs: 9.5, h: 15, max: 120 };
export const plateFont = (s) => (s < 0.7 ? { fs: 8.5, h: 13 } : { fs: PLATE.fs, h: PLATE.h });
export const BUBBLE = { fs: 9, h: 14 };
const PRIORITY = { blocked: 0, done: 1, working: 2, idle: 3, unknown: 4 };
const over = (b, q, g = 1) => b.x < q.x + q.w + g && q.x < b.x + b.w + g && b.y < q.y + q.h + g && q.y < b.y + b.h + g;
// Gate plates (门牌): fixed px, centred on the gate point of their compound.
export function gatePlates(list, s) {
  const pf = plateFont(s);
  return list.map(({ key, text, pt }) => {
    const w = Math.min(tagWidth(text, pf.fs) + 2, PLATE.max, Math.max(54, 150 * s));
    const x = pt[0] * s, y = pt[1] * s;
    return { key, text, x: Math.round(x - w / 2), y: Math.round(y - pf.h / 2), w, h: pf.h, fs: pf.fs };
  });
}
// Every visible person's sprite rect, plate (above the head, same column) and bubble, from
// the person's feet only. A plate goes up one step at a time until it is free of other
// plates, bubbles and gate plates; if three steps can't free it, it is hidden (its person
// keeps the tooltip and the People row) — except blocked / focused ones, which always show.
// Everything stays inside the world's width (0 … W·s).
// Personal name tags are quiet. At the default zoom only the people who need you, the
// selected one and the ones that just finished carry a tag; everyone else is named by the sprite's
// tooltip (and clicks through as before). Zoomed in (s ≥ TAG_ZOOM) every tag comes back.
export const TAG_ZOOM = 1.3;
export const wantsTag = (p, s) => p.focused || p.status === "blocked" || p.status === "done" || s >= TAG_ZOOM;
export function sceneLayout(people, s, { plates = [], bubbleOf = () => "" } = {}) {
  const fs = tagFont(s), th = fs + 5;
  const worldW = W * s;
  const clampX = (x, ww) => Math.min(Math.max(x, 1), worldW - ww - 1);
  const placed = [];
  const out = new Map();
  const must = (p) => p.focused || p.status === "blocked";
  const order = [...people].sort((a, b) => (b.focused ? 1 : 0) - (a.focused ? 1 : 0) || PRIORITY[a.status] - PRIORITY[b.status] || a.pt[1] - b.pt[1] || a.pt[0] - b.pt[0]);
  const place = (p) => {
    const fx = p.pt[0] * s, fy = p.pt[1] * s;
    const sprite = { x: fx + SPRITE.x * s, y: fy + SPRITE.y * s, w: SPRITE.w * s, h: SPRITE.h * s };
    const head = fy - (SEATED.has(p.pose) ? HEAD.seat : HEAD.stand) * s;
    const w = tagWidth(p.tag, fs);
    const bub = bubbleOf(p);
    const bw = bub ? tagWidth(bub, BUBBLE.fs) : 0;
    const m = must(p);
    let got = null;
    if (!wantsTag(p, s)) { // no tag: a status bubble, if any, sits right over the head
      let bubble = null;
      if (bub) for (let level = 0; level < 3 && !bubble; level++) for (const bx of [fx - bw / 2, fx - 6, fx - bw + 6]) {
        const c = { x: clampX(bx, bw), y: head - 2 - BUBBLE.h - level * (BUBBLE.h + 1), w: bw, h: BUBBLE.h };
        if (fx >= c.x && fx <= c.x + c.w && !placed.some((q) => over(c, q))) { bubble = c; break; }
      }
      if (bubble) placed.push(bubble);
      out.set(p.key, { sprite, head, fs, tag: null, bubble, bubbleText: bub, level: -1, forced: false, quiet: true });
      return;
    }
    // straight above the head first; then slid sideways (still over the head); then a step up
    const xs = [fx - w / 2, fx - 6, fx - w + 6];
    for (let level = 0; level < (m ? 8 : 3) && !got; level++) for (const x0 of xs) {
      if (got) break;
      const tag = { x: clampX(x0, w), y: head - 2 - th - level * (th + 1), w, h: th };
      if (!(fx >= tag.x && fx <= tag.x + tag.w)) continue;
      if (placed.some((q) => over(tag, q))) continue;
      if (!bub) { got = { tag, bubble: null, level }; break; }
      for (const bx of [fx - bw / 2, tag.x, tag.x + tag.w - bw, fx - 6, fx - bw + 6]) {
        const bubble = { x: clampX(bx, bw), y: tag.y - 1 - BUBBLE.h, w: bw, h: BUBBLE.h };
        if (!(fx >= bubble.x && fx <= bubble.x + bubble.w) || placed.some((q) => over(bubble, q))) continue;
        got = { tag, bubble, level }; break;
      }
    }
    if (!got && m) {
      const tag = { x: clampX(fx - w / 2, w), y: head - 2 - th, w, h: th };
      got = { tag, bubble: bub ? { x: clampX(fx - bw / 2, bw), y: tag.y - 1 - BUBBLE.h, w: bw, h: BUBBLE.h } : null, level: 0, forced: true };
    }
    if (got) { placed.push(got.tag); if (got.bubble) placed.push(got.bubble); }
    out.set(p.key, { sprite, head, fs, tag: got?.tag ?? null, bubble: got?.bubble ?? null, bubbleText: bub, level: got?.level ?? -1, forced: Boolean(got?.forced) });
  };
  // 1) people who need you / are selected, 2) building plates (stepping up out of their way,
  // tucked away only if there is no room — the building's tooltip and the 院落 list still name it),
  // 3) everyone else around them.
  for (const p of order.filter(must)) place(p);
  const shownPlates = [];
  for (const q of plates) {
    let spot = null;
    for (let k = 0; k < 4 && !spot; k++) { const c = { ...q, y: q.y - k * (q.h + 2) }; if (!placed.some((z) => over(c, z))) spot = c; }
    if (spot) { placed.push(spot); shownPlates.push(spot); }
  }
  for (const p of order.filter((q) => !must(q))) place(p);
  out.plates = shownPlates;
  return out;
}

// ---------- the draw list: what goes where, in what order (shared by the mod and the previews) ----------
// Everything is in layer px (world px × s); the mod puts the layer at the camera offset.
// Order: grounds → cells by depth (u0+v0: buildings behind first) → tables and people by
// depth (tables first on ties) → gate plates, name plates, bubbles. People are drawn after
// every building, so the checks require that no one stands where a building in front of them
// would cover them.
const TABLE_KIND = (style) => (style === "chalou" ? "tea" : STYLE_BY_ID[style]?.table ?? STYLE_BY_ID[style]?.pose ?? "ledger"); // fields, gardens and markets have their own tables
export function drawList(r, { s, drawn = r.districts, bubbleOf = () => "" } = {}) {
  const sc = (b) => ({ x: b.x * s, y: b.y * s, w: b.w * s, h: b.h * s });
  const grounds = [];
  for (let d = drawn - 1; d >= 0; d--) grounds.push({ id: `jn-g-${d}`, path: d === 0 ? "ground-0.svg" : "ground-n.svg", ...sc({ x: 0, y: T.districtTop(d), w: W, h: d === 0 ? T.GROUND0_H : T.DNH }) });
  const cells = [];
  const cell = (id, path, o, extra = {}) => cells.push({ id, path, depth: o[0] + o[1], ...sc(cellBox(o)), ...extra });
  cell("jn-cell-admin", "cell/admin.svg", T.ADMIN_O, { tip: r.admin.spaces.length ? `公共管理处：工具/调度空间 ${r.admin.spaceNames.join("、")} — 点击进入` : "公共管理处：现在没有工具/调度空间（空，所以不挂名牌）。名为 ~、tools、dispatch 等的空间会归到这里。", admin: r.admin });
  cell("jn-cell-market", "cell/market.svg", T.MARKET_O, { tip: "市集 · 装饰（不代表任何状态）" });
  cell("jn-cell-tea", "cell/tea.svg", T.TEA_O, { tip: "公共茶馆：待命（idle）的 agent 在檐廊下喝茶歇息" });
  cell("jn-cell-dock", "cell/dock.svg", T.DOCK_O, { tip: "码头 · 装饰（不代表任何状态）" });
  T.BANK_CELLS.forEach((o, i) => cell(`jn-cell-bank${i}`, `cell/bank-${i}.svg`, o));
  cells.push({ id: "jn-cell-garden", path: "cell/garden.svg", depth: T.GARDEN_BOX.u0 + T.GARDEN_BOX.v0, ...sc(T.GARDEN_IMG), tip: "园林：茶馆坐满后，待命的 agent 在这里散步" });
  cells.push({ id: "jn-cell-bridge", path: "cell/bridge.svg", depth: T.BRIDGE.u0 + T.BRIDGE.v0, ...sc(T.BRIDGE_IMG), tip: "拱桥：待命的 agent 也会在桥头歇脚" });
  for (const c of T.decorCells(drawn)) cell(`jn-cell-d${c.i}_${c.j}`, `cell/${c.kind}-${(((c.i * 5 + c.j * 3) % 4) + 4) % 4}.svg`, c.o);
  const used = new Map(r.compounds.map((c) => [c.plot, c]));
  const nPlots = T.PLOTS_D0 + T.PLOTS_DN * Math.max(0, drawn - 1);
  for (let i = 0; i < nPlots; i++) {
    const c = used.get(i);
    const o = T.plotOrigin(i).o;
    if (c) cell(`jn-c-${i}`, `bld/${c.style}-${c.alt}.svg`, o, { compound: c, dim: !c.live });
    else cell(`jn-c-${i}`, "cell/empty.svg", o, { empty: true });
  }
  cells.sort((a, b) => a.depth - b.depth || a.x - b.x);
  // tables: every live compound's three, the teahouse's three, the 管理处's when used
  const tables = [];
  const tableAt = (id, g, kind, extra = {}) => { const [x, y] = project(...g); tables.push({ id, path: `table/${kind}.svg`, kind: "table", depth: g[0] + g[1], x: (x - T.TABLE_IMG.ax) * s, y: (y - T.TABLE_IMG.ay) * s, w: T.TABLE_IMG.w * s, h: T.TABLE_IMG.h * s, g, ...extra }); };
  for (const c of [...r.compounds, r.admin]) {
    if (c.key === "admin" ? !c.tables.length : !c.live) continue;
    TABLES.forEach((t, i) => tableAt(`jn-t-${c.key}-${i}`, addG(c.o, t), c.key === "admin" ? "ledger" : TABLE_KIND(c.style), { compound: c, task: c.tables.find((q) => q.index === i) ?? null }));
  }
  TABLES.forEach((t, i) => tableAt(`jn-t-tea-${i}`, addG(TEA.o, t), "tea", { tea: true }));
  const people = r.people.map((p) => ({ kind: "person", depth: p.g[0] + p.g[1], person: p, id: `jn-p-${p.key}` }));
  const props = [...tables, ...people].sort((a, b) => a.depth - b.depth || (a.kind === "table" ? -1 : 0) - (b.kind === "table" ? -1 : 0) || (a.person?.pt[0] ?? a.x) - (b.person?.pt[0] ?? b.x));
  // gate plates (门牌)
  // small name labels: the real project name only; the 管理处 shows its real tool space names
  // and no label at all when it has none. Public places (teahouse, garden, bridge, market, dock)
  // carry no label: their shape says what they are, their tooltip names them.
  const plateText = (c) => (c.key === "admin" ? `${c.spaceNames[0]}${c.spaceNames.length > 1 ? ` +${c.spaceNames.length - 1}` : ""}` : c.name ?? "—");
  const gate = [...r.compounds.filter((c) => c.live), ...(r.admin.spaces.length ? [r.admin] : [])].map((c) => ({ key: c.key, text: plateText(c), pt: c.sign, compound: c }));
  const plates = gatePlates(gate, s).map((q, i) => ({ ...q, compound: gate[i].compound ?? null }));
  const lay = sceneLayout(r.people, s, { plates, bubbleOf });
  return { grounds, cells, props, plates: lay.plates, lay };
}

// A short, distinct label per agent (panels and tooltips): its name; with the same name twice,
// "name · space"; still the same, "name · space · address".
export function labelsFor(list) {
  const out = new Map();
  const short = (s, n = 12) => (String(s || "").length > n ? String(s).slice(0, n - 1) + "…" : String(s || ""));
  const byName = new Map();
  for (const a of list) {
    const n = displayName(a);
    if (!byName.has(n)) byName.set(n, []);
    byName.get(n).push(a);
  }
  for (const [n, group] of byName) {
    if (group.length === 1) { out.set(group[0].address, n); continue; }
    const withSpace = group.map((a) => `${n} · ${short(a.space_name || a.tab_name || "?")}`);
    for (let i = 0; i < group.length; i++) {
      const dup = withSpace.filter((x) => x === withSpace[i]).length > 1;
      out.set(group[i].address, dup ? `${withSpace[i]} · ${group[i].address}` : withSpace[i]);
    }
  }
  return out;
}

// ---------- counts and groups ----------
export function counts(agents) {
  const c = { working: 0, blocked: 0, done: 0, idle: 0, total: agents.length };
  for (const a of agents) if (c[a.status] != null) c[a.status]++;
  return c;
}
export const GROUPS = [
  { id: "blocked", label: "Needs you", zh: "需要你" },
  { id: "working", label: "Working", zh: "工作中" },
  { id: "done", label: "Done", zh: "完成" },
  { id: "idle", label: "Idle", zh: "待命" },
];
export function grouped(agents) {
  return GROUPS.map((g) => ({ ...g, members: agents.filter((a) => a.status === g.id).sort((x, y) => (y.since ?? 0) - (x.since ?? 0) || y.seq - x.seq) }))
    .filter((g) => g.members.length);
}

// ---------- helpers (sub-agents) ----------
// A helper is a live terminal whose `parent` is an agent's address. Only links the
// core records are used; nothing is guessed from names.
export function helpers(terminals, agentAddresses) {
  const byParent = new Map();
  for (const t of terminals ?? []) {
    if (!t || t.state !== "live" || !t.parent || !agentAddresses.has(t.parent)) continue;
    if (!byParent.has(t.parent)) byParent.set(t.parent, []);
    byParent.get(t.parent).push(t);
  }
  return byParent;
}
export const helperStatus = (t) => (t.status === "error" ? "blocked" : t.status === "done" ? "idle" : STATUS[t.status] ? t.status : "unknown");

// ---------- activity ----------
// Compares two snapshots ({address: {s, name, where}}) and returns feed lines for
// real changes only. The first snapshot (prev == null) is never news.
export function diff(prev, next, now) {
  if (!prev) return [];
  const out = [];
  for (const [addr, n] of Object.entries(next)) {
    const p = prev[addr];
    if (!p) { out.push({ at: now, addr, kind: "came", s: n.s, name: n.name, where: n.where }); continue; }
    if (p.s !== n.s) out.push({ at: now, addr, kind: "status", from: p.s, s: n.s, name: n.name, where: n.where });
  }
  for (const [addr, p] of Object.entries(prev)) {
    if (!next[addr]) out.push({ at: now, addr, kind: "left", s: p.s, name: p.name, where: p.where });
  }
  return out;
}
export function snapshot(agents) {
  return Object.fromEntries(agents.map((a) => [a.address, { s: a.status, name: displayName(a), where: `${a.space_name || "?"} › ${a.tab_name || a.tab_index || "?"}` }]));
}
export function feedText(e) {
  const st = STATUS[statusOf(e.s)].label;
  if (e.kind === "came") return `${e.name} 加入 · ${st}`;
  if (e.kind === "left") return `${e.name} 离开`;
  if (e.s === "blocked") return `${e.name} 需要你`;
  if (e.s === "done") return `${e.name} 完成了`;
  if (e.s === "working") return `${e.name} 开始工作`;
  if (e.s === "idle") return e.from === "done" ? `${e.name} 的结果已查看` : `${e.name} 回到休息区`;
  return `${e.name} → ${st}`;
}

export function ago(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "刚刚";
  if (m < 60) return `${m} 分钟前`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} 小时前` : `${Math.floor(h / 24)} 天前`;
}
