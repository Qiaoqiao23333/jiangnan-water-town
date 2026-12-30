// Jiangnan Water Town for the Herdr app: the left column is an original 江南 water town in
// a 30° axonometric projection (x = (u−v)·cos30, y = (u+v)·sin30 − z; walls vertical, ridges
// running down-right, 白墙黛瓦, 马头墙, 拱桥, 乌篷船, 茶楼, 园林), drawn natively by GPUI from
// pre-generated static SVG, with Herdr's real agents on it. Ground, buildings, tables, feet and
// plates all come from town.js project(); the mod draws them through model.drawList(). The town
// grows with the real spaces: every space (keyed by its space id) gets its own place, kept stable
// between runs; every real tab with agents at work gets a table; idle agents walk to the public
// teahouse. Beside it: a desk with the real terminal, People | Activity | Spaces, and a bar.
//
// Data: agents(), spaces() with their tabs, machines() (layout state only), focused(), terminals() only for recorded `parent`
// links, and this mod's own localStorage (plot assignment, zoom, panel tab, activity feed).
// Never terminal text, files, the network or programs. Status bubbles show status changes
// only: Herdr reports no speech.
// Commands only on an explicit click: space.select, tab.select, agent.focus, layout.toggle,
// layout.switch {name:"main"}, space.new, window.minimize/maximize/close, and the shipped
// new-menu popup.
import { View, div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, spaces, machines, focused, terminals, run, props, settings, window, openOverlay, notify, layouts, checking } from "herdr";
import {
  W, META, STATUS, ROSTER, STYLE_BY_ID, ZOOMS, PLATE, BUBBLE,
  plan, drawList, drawnDistricts, mapHeight, project, counts, grouped, helpers, helperStatus, statusOf, charOf, displayName,
  diff, snapshot, feedText, ago, labelsFor,
  view, camFor, districtTop, districtHeight, districtName,
} from "./model.js";

export const VERSION = "3.6.1";

const MOD = "mods/jiangnan-water-town";
const A = `${MOD}/assets`;
// 墨青 panels, 宣纸 text, gold and lantern red accents.
const C = {
  night: "#1f2a2c", deep: "#172021", panel: "#2f3b3a", panel2: "#243130", edge: "#4f6b68",
  brown: "#2f3b3a", line: "#16201f", paper: "#efe4c8", paper2: "#fbf5e4", ink: "#2b2118",
  cream: "#efe4c8", mint: "#dcebd2", muted: "#a9b8b0", dim: "#7f908a", ok: "#9fe0a2",
  work: "#a9d8a6", warn: "#ffb3a6", gold: "#d9b25a", red: "#c8402f", board: "#3b2b22",
};
const MONO = "JetBrains Mono";
const DOT = { working: "#6fdc6a", blocked: "#ff6b5a", done: "#3ddc97", idle: "#c9b48f", unknown: "#8c8194" };
// What a status change looks like for a moment (from Herdr's status only, never speech).
const FLASH = { working: "▶ 开始工作", idle: "☕ 歇一会", done: "✓ 完成", blocked: "✋ 需要你", came: "＋ 到了" };
const FLASH_MS = 7000;
// What decides whether the saved assignment changed: plots, styles, and which are live.
const stripLast = (m, now) => ({ ...Object.fromEntries(Object.entries(m?.map ?? {}).map(([k, e]) => [k, [e.plot, e.style, e.alt, e.last === now]])), "#done": Object.keys(m?.done ?? {}).sort(), "#home": m?.home ?? {} }); // 3.6.1: finished places and their machines are saved too

const pad2 = (n) => String(n).padStart(2, "0");
const zoom = () => Number(settings()?.zoom) || 1;
const stop = (_e, cx) => cx.stop_propagation(); // controls inside window_drag blocks

// Enter an agent's context: its space, its tab, then the agent itself.
function enter(a) {
  if (!a) return;
  run("space.select", { id: a.space });
  run("tab.select", { id: a.tab });
  run("agent.focus", { terminal: a.address });
}

function pill(text, bg, fg, id) {
  return div().id(id).flex_none().px(5).h(16).flex().items_center().bg(bg).border_1().border_color(C.line)
    .text_size(10).font_weight(800).text_color(fg).font_family(MONO).child(text);
}
function statusPill(s, id) {
  const st = STATUS[statusOf(s)];
  return pill(st.label, st.color, st.ink, id);
}
function face(char, size, id) {
  return div().id(id).flex_none().w(size).h(size).bg(META[char].col).border_1().border_color(C.line)
    .flex().items_center().justify_center().text_size(Math.max(8, size * 0.5)).font_weight(800).text_color("#fffdf4")
    .child(char === "claude" ? "C" : char === "codex" ? "X" : "A");
}
function button(id, label, onClick, { primary = false, active = false, tip = null } = {}) {
  return div().id(id).flex_none().h(28).px(10).flex().items_center().gap(5)
    .bg(primary ? C.gold : active ? C.paper : C.panel).border_2().border_color(C.line)
    .text_size(12).font_weight(800).font_family(MONO).text_color(primary || active ? C.ink : C.cream)
    .cursor_pointer().hover((s) => s.bg(primary ? "#e8c56d" : active ? C.paper2 : C.edge))
    .on_mouse_down("left", stop)
    .when(Boolean(tip), (el) => el.tooltip(tip))
    .on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); })
    .child(label);
}
// A small map control (fixed size, not scaled with the town).
function ctl(id, label, onClick, tip, { on = false, warn = false } = {}) {
  return div().id(id).flex_none().h(22).min_w(22).px(6).flex().items_center().justify_center().gap(4)
    .bg(on ? C.paper : "#243130e6").border_1().border_color(warn ? "#e5533f" : C.edge)
    .text_size(11).font_weight(800).font_family(MONO).text_color(on ? C.ink : C.cream)
    .cursor_pointer().hover((s) => s.bg(on ? C.paper2 : C.edge))
    .tooltip(tip)
    .on_mouse_down("left", stop)
    .on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); })
    .child(label);
}

export default class JiangnanWaterTown extends View {
  init(_props, cx) {
    this.role = props()?.role ?? "office";
    this.stage = { width: 460, height: 576 };
    this.panelTab = "people";
    this.now = Date.now();
    this.prev = null; // first snapshot is never news
    this.zi = 0; // zoom step (ZOOMS[0] = fills the block; never smaller)
    this.cam = null; // world point at the view's top-left
    this.showList = false;
    this.flash = new Map(); // address -> {text, until}: a status change, shown for a moment
    this.mem = null; // saved plot assignment (stable compounds)
    if (this.role === "office") {
      try { this.mem = JSON.parse(localStorage.getItem("plots") ?? "null"); } catch { this.mem = null; }
      this.memJson = JSON.stringify(this.mem);
      try { this.zi = Math.min(ZOOMS.length - 1, Math.max(0, Number(localStorage.getItem("zoom")) || 0)); } catch { this.zi = 0; }
    }
    if (this.role === "people") {
      try { this.feed = JSON.parse(localStorage.getItem("feed") ?? "[]"); } catch { this.feed = []; }
      if (!Array.isArray(this.feed)) this.feed = [];
      try { this.panelTab = localStorage.getItem("tab") || "people"; } catch { this.panelTab = "people"; }
    }
    if (checking()) return; // no timers or storage writes during herdr-app check
    // Status bubbles fade: redraw only when one has just expired.
    if (this.role === "office") {
      cx.timer.every(2000, (cx) => {
        if (!this.flash.size || window()?.visible === false) return;
        const now = Date.now();
        let gone = false;
        for (const [k, v] of this.flash) if (v.until <= now) { this.flash.delete(k); gone = true; }
        if (gone) cx.notify();
      });
    }
    // A clock that changes once a minute; it sleeps while the window isn't shown.
    if (this.role === "top" || this.role === "people") {
      cx.timer.every(15000, (cx) => {
        if (window()?.visible === false) return;
        const before = Math.floor(this.now / 60000);
        this.now = Date.now();
        if (Math.floor(this.now / 60000) !== before) cx.notify();
      });
    }
  }

  render(cx) {
    switch (this.role) {
      case "top": return this.top();
      case "desk": return this.desk();
      case "people": return this.people();
      case "bar": return this.bar();
      default: return this.town();
    }
  }

  // Status changes since the last render become short bubbles (first look is not news).
  noticeChanges(list) {
    const next = snapshot(list);
    const news = diff(this.prev, next, Date.now());
    this.prev = next;
    const until = Date.now() + FLASH_MS;
    for (const e of news) {
      if (e.kind === "left") { this.flash.delete(e.addr); continue; }
      const text = e.kind === "came" ? FLASH.came : FLASH[e.s];
      if (text) this.flash.set(e.addr, { text, until });
    }
  }

  setCam(cam, cx) { this.cam = cam; cx.notify(); }
  setZoom(step, cx) {
    const zi = Math.min(ZOOMS.length - 1, Math.max(0, step));
    if (zi === this.zi) return;
    // keep the centre where it was
    const v0 = this.lastView;
    if (v0) {
      const c = { x: v0.cam.x + v0.vw / 2, y: v0.cam.y + v0.vh / 2 };
      const r = ZOOMS[this.zi] / ZOOMS[zi];
      this.cam = { x: c.x - (v0.vw * r) / 2, y: c.y - (v0.vh * r) / 2 };
    }
    this.zi = zi;
    if (!checking()) try { localStorage.setItem("zoom", String(zi)); } catch {}
    cx.notify();
  }

  // ---------------- top strip ----------------
  top() {
    const list = agents();
    const sp = spaces();
    const f = focused();
    const space = sp.find((s) => s.id === f?.space) ?? sp.find((s) => s.active);
    const tab = space?.tabs.find((t) => t.id === f?.tab) ?? space?.tabs.find((t) => t.active);
    const d = new Date(this.now);
    const mac = window()?.platform === "macos";
    const faces = list.slice(0, 6);
    return h_flex().id("wt-top").size_full().pl(mac ? 84 : 14).pr(14).gap(10).items_center()
      .bg(C.brown).border_b(3).border_color(C.line).font_family(MONO)
      .child(div().flex_none().text_size(15).font_weight(800).text_color(C.cream).child("Jiangnan Water Town"))
      .child(div().flex_none().px(6).h(18).flex().items_center().bg(C.mint).border_2().border_color(C.line)
        .text_size(10).font_weight(800).text_color(C.ink).child("江南 · 水乡"))
      .child(h_flex().id("wt-crumb").flex_1().min_w(0).gap(6).items_center().text_size(12).text_color(C.cream)
        .child(div().min_w(0).truncate().child(space?.name ?? "—"))
        .child(div().flex_none().text_color(C.muted).child("›"))
        .child(div().min_w(0).truncate().text_color(C.paper).child(tab ? tab.name : "—")))
      .child(h_flex().flex_none().gap(2).children(faces.map((a) => face(charOf(a), 18, `wt-face-${a.address}`).tooltip(`${displayName(a)} · ${STATUS[statusOf(a.status)].label}`))))
      .child(div().flex_none().text_size(12).text_color(list.length ? C.ok : C.muted).child(`${list.length} 在线`))
      .child(div().flex_none().text_size(12).text_color(C.cream).child(`${pad2(d.getHours())}:${pad2(d.getMinutes())}`));
  }


  // ---------------- the town (left column) ----------------
  town() {
    const list = agents();
    const sp = spaces();
    const f = focused();
    const now = Date.now();
    if (!checking()) this.noticeChanges(list);
    // 3.6.1: real machine layout states (ready / loading / unavailable) so a place on a machine
    // that is out of sight is never judged finished; unreadable → [] (only this computer counts as ready)
    const ms = (() => { try { const m = machines(); return Array.isArray(m) ? m : []; } catch { return []; } })();
    const r = plan(list, sp, this.mem, { focusedAgent: f?.agent ?? null, now, machines: ms });
    // keep compounds where they are: save the assignment when it changes (never during check)
    const memJson = JSON.stringify(stripLast(r.mem, now));
    if (memJson !== this.memJson) {
      this.mem = r.mem;
      this.memJson = memJson;
      if (!checking()) try { localStorage.setItem("plots", JSON.stringify(r.mem)); } catch {}
    } else this.mem = r.mem;

    const bw = this.stage.width, bh = this.stage.height;
    const zv = ZOOMS[this.zi];
    const drawn = drawnDistricts(r.districts, bw, bh, zv);
    const mapH = mapHeight(drawn);
    const v = view(bw, bh, mapH, zv, this.cam);
    this.cam = v.cam;
    this.lastView = v;
    const s = v.s;
    // One world layer at the camera offset: everything inside is placed in world px × s from
    // project(); panning moves only this layer. No position transitions anywhere.
    const inView = (q, m = 24) => q.x + q.w > -v.x - m && q.y + q.h > -v.y - m && q.x < -v.x + bw + m && q.y < -v.y + bh + m;
    const byAddr = new Map(list.map((a) => [a.address, a]));
    const kids = helpers(terminals(), new Set(byAddr.keys()));
    const spaceName = (id) => sp.find((q) => q.id === id)?.name ?? id;
    const bubbleOf = (p) => {
      if (p.status === "blocked") return FLASH.blocked;
      if (p.status === "done") return FLASH.done;
      const fl = p.agent ? this.flash.get(p.agent.address) : null;
      return fl && fl.until > now ? fl.text : "";
    };
    const L = drawList(r, { s, drawn, bubbleOf });
    this.lastDraw = L; // for checks: the exact rects drawn

    const grounds = L.grounds.filter((g) => inView(g, 0)).map((g) => div().id(g.id).absolute().left(g.x).top(g.y).w(g.w).h(g.h).child(image(`${A}/${g.path}`).w(g.w).h(g.h)));
    // boats drifting along the canal (decor, native loops, under the cells in front of the water)
    const boats = [];
    const boat = (id, u0, u1, vv, period) => {
      const [ax, ay] = project(u0, vv), [bx2, by2] = project(u1, vv);
      const box = { x: Math.min(ax, bx2) * s - 30, y: Math.min(ay, by2) * s - 20, w: Math.abs(bx2 - ax) * s + 60, h: Math.abs(by2 - ay) * s + 40 };
      if (!inView(box)) return;
      boats.push(div().id(id).absolute().w(48 * s).h(26 * s)
        .loop("left", { from: ax * s - 24 * s, to: bx2 * s - 24 * s, period, easing: "linear" })
        .loop("top", { from: ay * s - 16 * s, to: by2 * s - 16 * s, period, easing: "linear" })
        .tooltip("乌篷船 · 装饰，不代表任何状态")
        .child(image(`${A}/boat.svg`).w(48 * s).h(26 * s)));
    };
    boat("jn-boat-a", 8, 22, 35.0, 30000); boat("jn-boat-b", 32, 50, 36.2, 26000);

    const compoundTip = (c) => {
      if (!c.live) return "保留院落：最近关闭的空间重开后回到这里（未挂牌，不代表任何项目）";
      return `${c.place} · ${c.name} — ${c.spaces.map(spaceName).join("、")}`;
    };
    const cells = L.cells.filter((c) => inView(c, 10)).map((c) => div().id(c.id).absolute().left(c.x).top(c.y).w(c.w).h(c.h)
      .when(Boolean(c.dim), (el) => el.opacity(0.5))
      .when(Boolean(c.compound), (el) => el.tooltip(compoundTip(c.compound)))
      .when(Boolean(c.empty), (el) => el.tooltip("空地：还没有项目。新项目会占用最小的空地块。"))
      .when(Boolean(c.tip), (el) => el.tooltip(c.tip))
      .when(Boolean(c.admin?.spaces.length), (el) => el.cursor_pointer().on_click(() => run("space.select", { id: c.admin.spaces[0] })))
      .child(image(`${A}/${c.path}`).w(c.w).h(c.h)));

    // tables and people, back to front
    const props = [];
    for (const it of L.props) {
      if (it.kind === "table") {
        if (!inView(it)) continue;
        const t = it.task;
        props.push(div().id(it.id).absolute().left(it.x).top(it.y).w(it.w).h(it.h)
          .when(Boolean(t), (el) => el.cursor_pointer()
            .tooltip(`任务「${t.name}」 · ${spaceName(t.space)} · ${t.n} 位 agent 同桌 — 点击切到这个标签`)
            .on_click(() => { run("space.select", { id: t.space }); run("tab.select", { id: t.tab }); }))
          .when(!t, (el) => el.tooltip(it.tea ? "茶桌：待命（idle）的 agent 在这里喝茶" : "空桌：这个项目还有空位"))
          .child(image(`${A}/${it.path}`).w(it.w).h(it.h)));
        continue;
      }
      const p = it.person;
      const l = L.lay.get(p.key);
      if (!inView(l.sprite)) continue;
      const q = l.sprite;
      const a = p.agent;
      const hk = a ? kids.get(a.address) ?? [] : [];
      const where = p.where === "tea" ? "茶馆" : p.where === "bridge" ? "桥头" : p.where === "garden" ? "园林" : p.where === "admin" ? "管理处" : (r.compounds.find((c) => c.key === p.where)?.name ?? "");
      const tip = a
        ? `${p.label} · ${STATUS[p.status].label} · ${a.space_name} › ${a.tab_name} · 在${where}${hk.length ? ` · ${hk.length} 个助手（core 记录的 parent）` : ""} — 点击进入`
        : `${META[p.char].name} · 未连接：Herdr 中没有对应 agent，状态未知（不显示假状态）`;
      props.push(div().id(`jn-p-${p.key}`).absolute().left(q.x).top(q.y).w(q.w).h(q.h)
        .when(Boolean(a), (el) => el.cursor_pointer().on_click(() => enter(a)))
        .tooltip(tip)
        .when(p.focused || p.status === "blocked", (el) => el.child(
          div().absolute().left(q.w / 2 - 12 * s).top(q.h - 6 * s).w(24 * s).h(7 * s).rounded(20)
            .border_2().border_color(p.status === "blocked" ? "#e5533f" : C.gold)
            .when(p.status === "blocked", (z) => z.loop("opacity", { from: 0.35, to: 1, period: 900 }))))
        .child(div().absolute().left(0).top(0).w(q.w).h(q.h)
          .when(p.status === "working" && p.seat >= 0, (el) => el.loop("top", { from: 0, to: -1.2 * s, period: 520, easing: "linear" }))
          .when(p.pose === "cheer", (el) => el.loop("top", { from: 0, to: -3 * s, period: 700 }))
          .when(p.pose === "raise", (el) => el.loop("top", { from: 0, to: -2 * s, period: 600 }))
          .when(p.status === "unknown", (el) => el.opacity(0.55))
          .child(image(`${A}/people/${p.char}-${p.pose}.svg`).w(q.w).h(q.h))));
    }

    // team links: a helper that is itself a placed agent gets a dotted line to its parent and a
    // messenger running along it. Only links the core records (terminals().parent).
    const links = [];
    const feet = new Map(r.people.map((p) => [p.key, [p.pt[0] * s, p.pt[1] * s]]));
    for (const [parent, ts] of kids) for (const t of ts) {
      const a = feet.get(parent), b = feet.get(t.address);
      if (!a || !b) continue;
      const [x0, y0] = [a[0], a[1] - 20 * s], [x1, y1] = [b[0], b[1] - 20 * s];
      const n = Math.max(2, Math.min(24, Math.round(Math.hypot(x1 - x0, y1 - y0) / 9)));
      for (let i = 1; i < n; i++) links.push(div().absolute().left(x0 + ((x1 - x0) * i) / n - 1.5).top(y0 + ((y1 - y0) * i) / n - 1.5).w(3).h(3).bg(C.gold).opacity(0.85));
      links.push(div().id(`jn-msg-${t.address}`).absolute().w(7).h(7).bg(C.red).border_1().border_color(C.line)
        .tooltip(`团队连线：${byAddr.get(t.address) ? displayName(byAddr.get(t.address)) : t.address} 是 ${displayName(byAddr.get(parent))} 启动的助手（core 记录的 parent）`)
        .loop("left", { from: x0 - 3.5, to: x1 - 3.5, period: 3000, easing: "linear" }).loop("top", { from: y0 - 3.5, to: y1 - 3.5, period: 3000, easing: "linear" }));
    }

    // overlay: plates (匾额) above their halls, short name plates above heads, bubbles above those
    // small light name labels (real project / tool-space names only), no function signs
    const plateEl = (q) => {
      const c = q.compound;
      const ids = c?.spaces ?? [];
      const can = ids.length > 0;
      const tip = [
        c.key === "admin" ? `公共管理处：工具/调度空间（${ids.length} 个）` : `${c.place} · ${c.name}`,
        can ? `空间：${ids.map(spaceName).join("、")}` : "Herdr 中没有匹配的空间",
        `${c.tabs} 个标签 · 工作 ${c.working} · 需要你 ${c.blocked} · 完成 ${c.done} · 待命 ${c.idle}${c.moreTabs ? ` · 另有 ${c.moreTabs} 个任务没有桌位` : ""}`,
        can ? "点击进入该空间" : "",
      ].filter(Boolean).join("\n");
      return h_flex().id(`jn-plate-${q.key}`).absolute().left(q.x).top(q.y).w(q.w).h(q.h).gap(2).px(3).justify_center().items_center()
        .bg("#f7f1e2e0").border_1().border_color(c.blocked ? "#e5533f" : "#a8916a")
        .text_size(q.fs).font_weight(700).text_color("#3b2f25")
        .when(!c.live, (el) => el.opacity(0.65))
        .when(can, (el) => el.cursor_pointer().hover((z) => z.bg("#fffaf0")).on_click(() => run("space.select", { id: ids[0] })))
        .tooltip(tip)
        .when((c.blocked ?? 0) > 0, (el) => el.child(div().flex_none().text_color("#c0392b").child("!")))
        .child(div().min_w(0).truncate().child(q.text));
    };
    const overlay = [];
    for (const q of L.plates) if (inView(q)) overlay.push(plateEl(q));
    for (const p of r.people) {
      const l = L.lay.get(p.key);
      if (!l || !inView(l.sprite)) continue;
      if (l.bubble) {
        const b = l.bubble;
        overlay.push(div().id(`jn-bub-${p.key}`).absolute().left(b.x).top(b.y).w(b.w).h(b.h).flex().items_center().justify_center()
          .bg(p.status === "blocked" ? "#ffd3b8" : p.status === "done" ? "#c9f2c4" : "#fbf5e4ee").border_1().border_color(p.status === "blocked" ? "#c0392b" : C.line)
          .text_size(BUBBLE.fs).font_weight(800).text_color(p.status === "blocked" ? "#8a1c10" : C.ink)
          .when(p.status === "blocked", (z) => z.loop("opacity", { from: 0.6, to: 1, period: 700 }))
          .tooltip("状态变化（来自 Herdr 的状态，不是对话）")
          .child(l.bubbleText));
      }
      if (!l.tag) continue;
      const t = l.tag;
      const strong = p.focused || p.status === "blocked";
      const quiet = p.status === "idle" || p.status === "unknown";
      overlay.push(h_flex().id(`jn-tag-${p.key}`).absolute().left(t.x).top(t.y).w(t.w).h(t.h).gap(2).pr(2).items_center()
        .bg(strong ? C.paper2 : quiet ? "#efe4c8" : C.paper).border_1().border_color(strong ? (p.status === "blocked" ? "#e5533f" : C.gold) : C.line)
        .text_size(l.fs).font_weight(quiet ? 600 : 800).text_color(quiet ? "#5b4c3e" : C.ink)
        .tooltip(p.agent ? `${p.label} · ${STATUS[p.status].label} · ${p.agent.space_name} › ${p.agent.tab_name}` : `${META[p.char].name} · 未连接，状态未知`)
        .when(Boolean(p.agent), (el) => el.cursor_pointer().on_click(() => enter(p.agent)))
        .child(div().flex_none().w(3).h_full().bg(DOT[p.status]))
        .child(div().min_w(0).truncate().child(`${p.tag}${p.agent && (kids.get(p.agent.address)?.length ?? 0) ? `+${kids.get(p.agent.address).length}` : ""}`)));
    }

    const world = div().id("jn-world").absolute().left(v.x).top(v.y).w(W * s).h(mapH * s)
      .children(grounds).children(boats).children(cells).children(props).children(links).children(overlay);

    // ---- fixed controls: district pager, compound list, zoom; alerts for people out of view ----
    const districtsBlocked = new Map();
    for (const c of [...r.compounds, r.admin]) if (c.blocked) districtsBlocked.set(c.d, (districtsBlocked.get(c.d) ?? 0) + c.blocked);
    const curD = (() => { const mid = v.cam.y + v.vh / 2; let d = 0; while (d + 1 < r.districts && districtTop(d + 1) <= mid) d++; return d; })();
    const goRect = (rect, cx) => this.setCam(camFor(rect, bw, bh, mapH, ZOOMS[this.zi]), cx);
    const goDistrict = (d, cx) => this.setCam(camFor({ x: 0, y: districtTop(d), w: W, h: Math.min(districtHeight(d), v.vh) }, bw, bh, mapH, ZOOMS[this.zi]), cx);
    const pager = r.districts > 1 ? h_flex().id("jn-pager").gap(3).flex_wrap().children(Array.from({ length: r.districts }, (_, d) => {
      const n = r.compounds.filter((c) => c.d === d && c.live).length;
      const b = districtsBlocked.get(d) ?? 0;
      return ctl(`jn-d-${d}`, `${districtName(d)}${n ? ` ${n}` : ""}${b ? " !" : ""}`, (cx) => goDistrict(d, cx), `${districtName(d)}：${n} 个项目院落${b ? `，${b} 位需要你` : ""} — 点击前往`, { on: d === curD, warn: b > 0 });
    })) : null;
    const liveN = r.compounds.filter((c) => c.live).length;
    const zoomCtl = h_flex().gap(3)
      .child(ctl("jn-zoom-out", "－", (cx) => this.setZoom(this.zi - 1, cx), "缩小（最小为左栏宽度铺满，人物不会更小）"))
      .child(ctl("jn-zoom-in", "＋", (cx) => this.setZoom(this.zi + 1, cx), "放大"))
      .child(ctl("jn-home", "⌂", (cx) => { this.zi = 0; this.cam = null; cx.notify(); }, "回到镇中（铺满）"))
      .child(ctl("jn-list", `院落 ${liveN}`, (cx) => { this.showList = !this.showList; cx.notify(); }, "全部项目院落列表", { on: this.showList }));
    const hud = v_flex().id("jn-hud").absolute().left(6).top(6).right(6).gap(4)
      .child(h_flex().gap(6).items_start().justify_between().child(pager ?? div()).child(zoomCtl));
    const listPanel = this.showList ? v_flex().id("jn-cl").absolute().right(6).top(34).w(Math.min(250, bw - 12)).max_h(bh - 44).p(4).gap(2)
      .bg("#172021f0").border_1().border_color(C.edge).overflow_y_scrollbar()
      .children([...r.compounds.filter((c) => c.live), r.admin].map((c) => h_flex().id(`jn-cl-${c.key}`).flex_none().h(24).px(5).gap(5).items_center()
        .bg(C.panel).border_1().border_color(c.blocked ? "#e5533f" : C.edge).cursor_pointer().hover((q) => q.bg(C.edge))
        .tooltip(c.spaces.length ? `前往院落；双击进入空间「${spaceName(c.spaces[0])}」` : c.key === "admin" ? "管理处：现在没有工具/调度空间（空牌）" : "前往院落")
        .on_click((e, cx) => { if (e?.click_count === 2 && c.spaces.length) run("space.select", { id: c.spaces[0] }); goRect(c.box, cx); })
        .child(div().flex_none().w(8).h(8).bg(c.blocked ? DOT.blocked : c.working ? DOT.working : c.done ? DOT.done : DOT.unknown))
        .child(div().flex_none().text_size(10).text_color(C.gold).child(c.key === "admin" ? "管理处" : (STYLE_BY_ID[c.style]?.zh ?? "")))
        .child(div().flex_1().min_w(0).truncate().text_size(11).font_weight(700).text_color(C.cream).child(c.key === "admin" ? (c.spaces.length ? `${c.spaces.length} 个工具空间` : "空（没有工具空间）") : c.name ?? "—"))
        .child(div().flex_none().text_size(10).text_color(C.muted).child(`${districtName(c.d)} · ${c.agents}`)))) : null;
    // someone needs you but is out of view: an arrow chip that takes you there
    const away = r.people.filter((p) => p.status === "blocked" && !inView(L.lay.get(p.key).sprite, 0));
    const alert = away.length ? ctl("jn-away", `${away[0].pt[1] * s + v.y > bh ? "↓" : "↑"} 需要你 ×${away.length}`, (cx) => goRect({ x: away[0].pt[0] - 60, y: away[0].pt[1] - 120, w: 120, h: 160 }, cx), away.map((p) => `${p.label} · ${p.agent?.space_name ?? ""}`).join("\n"), { warn: true }) : null;
    const ol = labelsFor(r.overflow.map((o) => o.agent));
    const more = r.overflow.length ? h_flex().id("jn-more").max_w(bw - 16).px(8).h(22).gap(6).items_center()
      .bg("#172021e6").border_1().border_color(C.edge).text_size(10.5).text_color(C.cream)
      .tooltip(r.overflow.map((o) => `${ol.get(o.agent.address)} · ${STATUS[o.status].label} · ${o.agent.space_name}`).join("\n"))
      .child(`另有 ${r.overflow.length} 位没有空位：`)
      .child(div().min_w(0).truncate().text_color(C.muted).child(r.overflow.map((o) => ol.get(o.agent.address)).join("、"))) : null;
    const hiddenTags = r.people.filter((p) => !L.lay.get(p.key).tag && !L.lay.get(p.key).quiet && inView(L.lay.get(p.key).sprite, 0)).length;
    const foot = v_flex().absolute().left(6).bottom(6).gap(4)
      .when(Boolean(alert), (el) => el.child(alert))
      .when(Boolean(more), (el) => el.child(more))
      .when(hiddenTags > 0, (el) => el.child(div().id("jn-hidden").px(6).h(18).flex().items_center().bg("#172021d9").border_1().border_color(C.edge).text_size(10).text_color(C.muted)
        .tooltip("人太密时，没有位置的名牌先收起（需要你 / 当前选中的永远显示）；人物 tooltip 与右侧 People 列表照常").child(`${hiddenTags} 个名牌已收起 · 放大可见`)))
      .when(list.length === 0, (el) => el.child(div().px(10).py(4).bg("#172021e6").border_1().border_color(C.edge).text_size(11).text_color(C.muted)
        .child("Herdr 还没有报告状态的 agent。人物会在 agent 报告状态后出现。")));

    return div().id("jn-town").size_full().relative().overflow_hidden().bg("#efe7d4").font_family(MONO)
      .on_size_change((size, cx) => {
        const z = zoom();
        const next = { width: size.width / z, height: size.height / z };
        if (Math.abs(next.width - this.stage.width) < 1 && Math.abs(next.height - this.stage.height) < 1) return;
        this.stage = next;
        cx.notify();
      })
      // wheel / trackpad: pan; with ctrl or cmd: zoom
      .on_scroll_wheel((e, cx) => {
        const lv = this.lastView;
        if (!lv) return;
        if (e.modifiers?.control || e.modifiers?.platform) {
          const dy = e.delta?.y ?? 0;
          if (Math.abs(dy) < 2) return;
          this.setZoom(this.zi + (dy > 0 ? 1 : -1), cx);
          return;
        }
        const z = zoom();
        this.setCam({ x: lv.cam.x - (e.delta?.x ?? 0) / z / lv.s, y: lv.cam.y - (e.delta?.y ?? 0) / z / lv.s }, cx);
      })
      // drag with the left button: pan
      .on_mouse_down("left", (e) => { this.drag = { x: e.position.x, y: e.position.y }; })
      .on_mouse_move((e, cx) => {
        if (!this.drag) return;
        if (e.pressed_button !== "left") { this.drag = null; return; }
        const lv = this.lastView, z = zoom();
        const dx = (e.position.x - this.drag.x) / z, dy = (e.position.y - this.drag.y) / z;
        if (Math.abs(dx) + Math.abs(dy) < 3) return;
        this.drag = { x: e.position.x, y: e.position.y };
        this.setCam({ x: lv.cam.x - dx / lv.s, y: lv.cam.y - dy / lv.s }, cx);
      })
      .child(world)
      .child(hud)
      .when(Boolean(listPanel), (el) => el.child(listPanel))
      .child(foot);
  }

  // ---------------- desk head (above the real terminal block) ----------------
  desk() {
    const sp = spaces();
    const f = focused();
    const list = agents();
    const space = sp.find((s) => s.id === f?.space) ?? sp.find((s) => s.active);
    const tabs = space?.tabs ?? [];
    const sel = list.find((a) => a.address === f?.agent) ?? list.find((a) => a.focused) ?? null;
    const here = list.filter((a) => a.tab === f?.tab);
    return h_flex().id("wt-desk").size_full().px(6).gap(8).items_center().bg(C.panel).border_2().border_color(C.line).font_family(MONO)
      .child(h_flex().flex_none().gap(2).children(here.slice(0, 4).map((a) => face(charOf(a), 18, `wt-dface-${a.address}`).tooltip(displayName(a)))))
      .child(h_flex().id("wt-tabs").flex_1().min_w(0).gap(4).items_center().overflow_x_scroll()
        .children(tabs.map((t) => div().id(`wt-tab-${t.id}`).flex_none().h(24).px(8).flex().items_center().gap(4)
          .bg(t.active ? C.paper : C.panel2).border_1().border_color(C.line)
          .text_size(11).font_weight(t.active ? 800 : 500).text_color(t.active ? C.ink : C.cream)
          .cursor_pointer().hover((q) => q.bg(t.active ? C.paper2 : C.edge))
          .on_click(() => run("tab.select", { id: t.id }))
          .when(Boolean(t.status), (el) => el.child(div().w(6).h(6).bg(DOT[t.status] ?? DOT.unknown)))
          .child(div().max_w(120).truncate().child(t.name)))))
      .child(sel
        ? h_flex().id("wt-sel").flex_none().gap(5).items_center().cursor_pointer().on_click(() => enter(sel))
          .tooltip(`${sel.space_name} › ${sel.tab_name}`)
          .child(face(charOf(sel), 16, "wt-sel-face"))
          .child(div().max_w(110).truncate().text_size(11).text_color(C.cream).child(displayName(sel)))
          .child(statusPill(sel.status, "wt-sel-st"))
        : div().flex_none().text_size(11).text_color(C.dim).child(`At ‘${tabs.find((t) => t.active)?.name ?? "—"}’ · ${space?.name ?? "—"}`));
  }

  // ---------------- People | Activity | Spaces ----------------
  track(list) {
    const next = snapshot(list);
    const news = diff(this.prev, next, Date.now());
    this.prev = next;
    if (!news.length) return;
    this.feed = [...news.reverse(), ...this.feed].slice(0, 80);
    try { localStorage.setItem("feed", JSON.stringify(this.feed)); } catch {}
  }

  people() {
    const list = agents();
    if (!checking()) this.track(list);
    const f = focused();
    const byAddr = new Map(list.map((a) => [a.address, a]));
    const kids = helpers(terminals(), new Set(byAddr.keys()));
    const labels = labelsFor(list);
    const tabBtn = (id, label) => div().id(`wt-ptab-${id}`).flex_1().h(26).flex().items_center().justify_center()
      .bg(this.panelTab === id ? C.paper : C.panel2).border_1().border_color(C.line)
      .text_size(11).font_weight(800).text_color(this.panelTab === id ? C.ink : C.cream).cursor_pointer()
      .on_click((_e, cx) => { this.panelTab = id; try { localStorage.setItem("tab", id); } catch {} cx.notify(); })
      .child(label);

    const row = (a) => {
      const hk = kids.get(a.address) ?? [];
      const on = a.address === f?.agent || a.focused;
      return v_flex().id(`wt-row-${a.address}`).flex_none().gap(2).px(6).py(4)
        .bg(on ? "#43354f" : C.panel).border_1().border_color(on ? C.gold : C.edge)
        .cursor_pointer().hover((q) => q.bg("#3b2e46")).on_click(() => enter(a))
        .child(h_flex().gap(6).items_center()
          .child(face(charOf(a), 16, `wt-rface-${a.address}`))
          .child(div().flex_1().min_w(0).truncate().text_size(12).font_weight(700).text_color(C.cream).child(labels.get(a.address)))
          .child(statusPill(a.status, `wt-rst-${a.address}`)))
        .child(div().pl(22).truncate().text_size(10.5).text_color(C.muted).child(`${a.space_name} › ${a.tab_name}${a.since ? ` · ${ago(this.now - a.since)}` : ""}`))
        .when(hk.length > 0, (el) => el.child(h_flex().pl(22).gap(3).flex_wrap().children(hk.slice(0, 6).map((t) => {
          const hs = helperStatus(t);
          return h_flex().id(`wt-kid-${t.address}`).h(16).px(4).gap(3).items_center().bg(C.panel2).border_1().border_color(C.edge)
            .text_size(9.5).text_color(C.cream).tooltip(`↳ 助手（core 记录的 parent）· ${STATUS[hs].label}`)
            .child(div().w(6).h(6).bg(DOT[hs])).child(div().max_w(80).truncate().child(t.name || t.template || t.program?.name || t.address));
        }))));
    };

    let body;
    if (this.panelTab === "activity") {
      body = this.feed.length
        ? this.feed.map((e, i) => h_flex().id(`wt-feed-${i}`).flex_none().gap(6).px(6).py(3).items_start()
          .when(Boolean(byAddr.get(e.addr)), (el) => el.cursor_pointer().hover((q) => q.bg(C.panel)).on_click(() => enter(byAddr.get(e.addr))))
          .child(div().mt(4).w(7).h(7).flex_none().bg(e.kind === "left" ? DOT.unknown : DOT[statusOf(e.s)]))
          .child(v_flex().flex_1().min_w(0)
            .child(div().text_size(11.5).text_color(C.cream).child(feedText(e)))
            .child(div().truncate().text_size(10).text_color(C.dim).child(`${e.where} · ${ago(this.now - e.at)}`))))
        : [div().p(8).text_size(11).text_color(C.dim).child("打开后发生的真实状态变化会出现在这里；首次看到的状态不算变化。")];
    } else if (this.panelTab === "spaces") {
      body = spaces().map((s) => v_flex().id(`wt-sp-${s.id}`).flex_none().gap(2).px(6).py(4)
        .bg(s.active ? "#43354f" : C.panel).border_1().border_color(s.active ? C.gold : C.edge)
        .child(h_flex().id(`wt-sph-${s.id}`).gap(6).items_center().cursor_pointer().on_click(() => run("space.select", { id: s.id }))
          .child(div().w(8).h(8).bg(C.dim).border_1().border_color(C.line))
          .child(div().flex_1().min_w(0).truncate().text_size(12).font_weight(700).text_color(C.cream).child(s.name))
          .when(Boolean(s.status), (el) => el.child(statusPill(s.status, `wt-sps-${s.id}`))))
        .child(h_flex().pl(14).gap(3).flex_wrap().children(s.tabs.map((t) => div().id(`wt-spt-${t.id}`).h(18).px(5).flex().items_center().gap(3)
          .bg(t.active && s.active ? C.paper : C.panel2).border_1().border_color(C.edge)
          .text_size(10).text_color(t.active && s.active ? C.ink : C.cream).cursor_pointer()
          .on_click(() => { run("space.select", { id: s.id }); run("tab.select", { id: t.id }); })
          .when(Boolean(t.status), (el) => el.child(div().w(5).h(5).bg(DOT[t.status] ?? DOT.unknown)))
          .child(div().max_w(90).truncate().child(t.name))))));
    } else {
      const groups = grouped(list);
      body = groups.length
        ? groups.flatMap((g) => [
          h_flex().id(`wt-g-${g.id}`).flex_none().pt(6).gap(6).items_center().text_size(11).font_weight(800)
            .text_color(g.id === "blocked" ? C.warn : C.paper)
            .child(`${g.label} · ${g.zh}`).child(div().text_color(C.dim).child(String(g.members.length))),
          ...g.members.map(row),
        ])
        : [div().p(8).text_size(11).text_color(C.dim).child("暂无报告状态的 agent。")];
      // roster characters with no agent: say so, don't pretend
      const missing = ROSTER.filter((ch) => !list.some((a) => charOf(a) === ch));
      if (missing.length) body.push(div().flex_none().pt(8).text_size(10.5).text_color(C.dim)
        .child(`未连接（Herdr 中没有对应 agent，状态未知）：${missing.map((ch) => META[ch].name).join("、")}`));
    }

    return v_flex().id("wt-people").size_full().bg(C.night).border_l(3).border_color(C.line).font_family(MONO)
      .child(h_flex().flex_none().p(6).gap(4)
        .child(tabBtn("people", `People ${list.length}`)).child(tabBtn("activity", "Activity")).child(tabBtn("spaces", "Spaces")))
      .child(v_flex().id("wt-plist").flex_1().min_h(0).px(6).pb(8).gap(4).overflow_y_scrollbar().children(body));
  }

  // ---------------- bottom bar ----------------
  bar() {
    const list = agents();
    const c = counts(list);
    const w = window();
    const chip = (id, n, label, color, pulse = false) => h_flex().id(id).flex_none().h(24).px(7).gap(5).items_center()
      .bg(C.panel).border_2().border_color(C.line).text_size(11).font_weight(800).text_color(C.cream)
      .when(pulse && n > 0, (el) => el.loop("opacity", { from: 0.55, to: 1, period: 1100 }))
      .child(div().w(8).h(8).bg(color)).child(`${n} ${label}`);
    const hasMain = layouts().includes("main");
    return h_flex().id("wt-bar").size_full().px(12).gap(8).items_center().bg(C.panel2).border_t(3).border_color(C.edge).font_family(MONO)
      .child(chip("wt-c-b", c.blocked, "需要你", DOT.blocked, true))
      .child(chip("wt-c-w", c.working, "工作", DOT.working))
      .child(chip("wt-c-d", c.done, "完成", DOT.done))
      .child(chip("wt-c-i", c.idle, "待命", DOT.idle))
      .child(div().flex_1().min_w(8))
      .child(button("wt-new-agent", "+ Agent", () => {
        try { openOverlay({ mod: "new-menu", kind: "popup" }); }
        catch { notify({ title: "无法打开 New agent 菜单", body: "这个 Herdr 版本没有 new-menu。", level: "warning" }); }
      }, { primary: true, tip: "打开 Herdr 内建的新建菜单（点击后才执行）" }))
      .child(button("wt-new-room", "+ Room", () => run("space.new", {}), { tip: "新建空间（Herdr space.new）" }))
      .child(button("wt-t-desk", "Desk", () => run("layout.toggle", { id: "desk" }), { tip: "显示/隐藏终端区" }))
      .child(button("wt-t-people", "People", () => run("layout.toggle", { id: "people" }), { tip: "显示/隐藏 People 面板" }))
      .when(hasMain, (el) => el.child(button("wt-main", "Main", () => run("layout.switch", { name: "main" }), { tip: "回到 Herdr 原 main 布局" })))
      .when(Boolean(w?.buttons), (el) => el
        .child(button("wt-min", "–", () => run("window.minimize")))
        .child(button("wt-max", "□", () => run("window.maximize")))
        .child(button("wt-close", "×", () => run("window.close"))));
  }
}
