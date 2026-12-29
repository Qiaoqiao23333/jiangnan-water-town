// Jiangnan Water Town: one explicit axonometric projection for everything.
// Pure: no imports, no host calls. Shared by the mod (model.js) and the checks, so the
// ground, walls, roofs, tables, people's feet and name plates all come from the same
// numbers and the same transform as the pre-generated pictures in assets/.
//
// Ground coordinates (u, v) are in 尺 units on the ground plane; z is height in scene px.
//   x = OX + (u − v)·K·cos30°      y = OY + (u + v)·K·sin30° − z
// u runs down-right on screen (ridges and long walls follow it), v runs down-left,
// both at 30°; vertical walls stay vertical.

export const K = 16;
export const COS30 = Math.cos(Math.PI / 6), SIN30 = 0.5;
export const KC = K * COS30, KS = K * SIN30; // 13.856, 8
export const W = 610, OX = 305, OY = 80;
export const D0H = 762, DNH = 528;
export const project = (u, v, z = 0) => [OX + (u - v) * KC, OY + (u + v) * KS - z];
export const unproject = (x, y) => { const a = (x - OX) / KC, b = (y - OY) / KS; return [(a + b) / 2, (b - a) / 2]; };

// Sprite box around the feet (scene px) and the head line people's plates sit on.
export const SPRITE = { x: -14, y: -38.5, w: 28, h: 38.5 }; // the 32×44 sprite art drawn at 7/8: a little smaller than the doors
export const HEAD = { stand: 35, seat: 29.75 }; // px above the feet where the head's top is

export const districtTop = (d) => (d === 0 ? 0 : D0H + (d - 1) * DNH);
export const districtHeight = (d) => (d === 0 ? D0H : DNH);
export const mapHeight = (n) => D0H + Math.max(0, n - 1) * DNH;
export const PLOTS_D0 = 4, PLOTS_DN = 6;
export const DISTRICT_NAMES = ["镇中", "东坊", "南坊", "西坊", "北坊", "柳巷", "桃坞", "枫桥", "荷塘", "竹里"];
export const districtName = (d) => DISTRICT_NAMES[d] ?? `新坊${d}`;

// ---------- cells: a compound (院落) is a 9×9 ground square ----------
export const P = 9;
// The picture of one compound: a box around its diamond and the hall rising above it.
// Local picture px = project(u, v, z) relative to the plot's top corner, shifted by these.
export const CELL_IMG = { w: 252, h: 236, ox: 126, oy: 90 };
export const cellXY = (o, u, v, z = 0) => { const [x, y] = project(o[0] + u, o[1] + v, z); return [x, y]; };

// 镇中 (district 0) cells, ground origins of their top corners.
export const D0_PLOTS = [[1, 12], [12, 1], [12, 23], [23, 12]]; // 0 left, 1 right, 2 lower left, 3 lower right
export const ADMIN_O = [1, 1];
export const MARKET_O = [12, 12];
export const TEA_O = [23, 23];
export const DOCK_O = [34, 23];
// The canal (v band) and the bridge across it.
export const CANAL = { v0: 33.6, v1: 37.4 };
export const BRIDGE = { u0: 25.0, u1: 27.6, v0: 32.4, v1: 38.6, rise: 14 };

// The whole town sits on one lattice of 9×9 cells with 2-unit streets: cell (i, j) has its
// top corner at ground (11i+1, 11j+1); its screen row is k = i+j (top y = 96 + 88k) and its
// column c = i−j (centre x = 305 + 152.4c). New districts (528 px = 6 rows) put their plots on
// the odd rows (c = ±1) and keep the even rows for small squares, so the lattice runs on
// across district edges without a seam.
export const cellOrigin = (i, j) => [11 * i + 1, 11 * j + 1];
export const DN_FIRST_K = 9;
export function plotOrigin(i) {
  if (i < PLOTS_D0) return { d: 0, o: D0_PLOTS[i] };
  const n = i - PLOTS_D0;
  const d = 1 + Math.floor(n / PLOTS_DN);
  const r = Math.floor((n % PLOTS_DN) / 2), c = n % 2 ? 1 : -1;
  const k = DN_FIRST_K + 6 * (d - 1) + 2 * r;
  return { d, o: cellOrigin((k + c) / 2, (k - c) / 2) };
}
export const districtOfPlot = (i) => (i < PLOTS_D0 ? 0 : 1 + Math.floor((i - PLOTS_D0) / PLOTS_DN));
// The garden on the canal's south bank, and two strips of willows and houses further along it.
export const GARDEN_BOX = { u0: 16, u1: 33, v0: 38.4, v1: 44.6 };
export const BANK_CELLS = [[34.4, 38.4], [45.4, 38.4]];
// Picture boxes of the pieces that are not one cell (the generator checks these).
export const GARDEN_IMG = { x: -102, y: 445, w: 342, h: 260 };
export const BRIDGE_IMG = { x: 110, y: 501, w: 134, h: 115 };
export const TABLE_IMG = { w: 44, h: 34, ax: 22, ay: 24 };
export const GROUND0_H = 880;
// Decorative cells (houses, groves, small squares) for every lattice cell that is visible,
// not a plot or a public place, and clear of the canal band (j = 3).
// the background is not only paving and roofs — paddies and lotus ponds join the houses, groves, squares and lanes
export const DECOR_KINDS = ["houses", "grove", "paddy", "lane", "pond", "square"];
const PUBLIC_IJ = new Set(["0,0", "1,1", "2,2", "3,2"]);
export function decorCells(districts) {
  const out = [];
  const plots = new Set();
  for (let p = 0; p < PLOTS_D0 + PLOTS_DN * Math.max(0, districts - 1); p++) plots.add(plotOrigin(p).o.join(","));
  const kMax = DN_FIRST_K + 6 * (districts - 1) + 5;
  for (let k = -2; k <= kMax; k++) for (let c = -2; c <= 2; c++) {
    if ((k - c) % 2) continue;
    const i = (k + c) / 2, j = (k - c) / 2;
    if (j === 3 || PUBLIC_IJ.has(`${i},${j}`)) continue;
    const o = cellOrigin(i, j);
    if (plots.has(o.join(","))) continue;
    if (k >= DN_FIRST_K && Math.abs(c) === 1) continue; // plot slots of new districts (free ones get an empty-lot picture)
    out.push({ i, j, k, c, o, kind: k < 0 ? "roofs" : DECOR_KINDS[(hash(`${i},${j}`) >>> 3) % DECOR_KINDS.length] });
  }
  return out;
}
// A cell's screen box (for overlap checks and pictures).
export function cellBox(o) {
  const [tx, ty] = project(o[0], o[1]);
  return { x: tx - CELL_IMG.ox, y: ty - CELL_IMG.oy, w: CELL_IMG.w, h: CELL_IMG.h, top: [tx, ty] };
}
export function diamond(o, n = P) { return [project(o[0], o[1]), project(o[0] + n, o[1]), project(o[0] + n, o[1] + n), project(o[0], o[1] + n)]; }

// ---------- inside a compound (local ground, 0..9) ----------
// Tables (one per real task/tab). The hall stands in the back corner (u ≤ 5.2, v ≤ 3.9).
export const TABLES = [[2.46, 6.79], [6.79, 2.46], [6.5, 6.5]];
// Seats around a table (ground offsets): left, right, behind — the same projection makes
// left/right exactly level on screen and "behind" one step up.
export const SEATS = [[-1, 1], [1, -1], [-1, -1]];
// Standing room when the tables are full.
export const RING = [[4.0, 8.4], [8.4, 4.0]];
// The plate (匾额) floats just above its own hall's ridge: [u, v, z] in the cell.
export const GATE = [8.5, 8.5];
export const signOn = (b) => [(b.u0 + b.u1) / 2, (b.v0 + b.v1) / 2, b.h + b.roof + 13];
// Where buildings may stand in a compound (the checks hold every style to it).
export const HALL_ZONE = { u0: 0.5, u1: 5.2, v0: 0.5, v1: 3.9 };
export const WING_ZONE = { u0: 0.5, u1: 2.0, v0: 3.9, v1: 5.0 };

// ---------- building volumes (local ground; h = wall height px, roof = ridge above eaves px, eave = overhang units) ----------
// The generator draws exactly these; the checks use their silhouettes.
const hall = (u0, u1, v0, v1, h, roof, extra = {}) => ({ u0, u1, v0, v1, h, roof, eave: 0.45, ...extra });
// two skylines per style (alt 0 / alt 1), told apart by the roof form and the number
// of storeys, not by texture: 歇山 (xie: hip below, a gable triangle on top), 悬山 (xuan: purlins run
// past the gable), 硬山 (ying: flush gable wall), 马头墙 (horse), 庑殿/攒尖 (hip), 单坡 (shed),
// 重檐 (double), two-storey 楼阁 whose upper floor carries an outer gallery with a railing (gallery =
// depth in cells, always ≤ the eave so it never reaches past the silhouette), and 鸱吻/脊兽 (beast) on a
// few main ridges. Big and tall masses stay at the back of the hall zone; nothing is taller in front.
const V0 = {
  // 书院: a 歇山 hall with ridge beasts over the front colonnade (book shelves), a two-storey 楼阁 book
  // tower with an upper gallery behind it, an open gallery (游廊) on the near side.
  shuyuan: [hall(1.8, 5.2, 0.7, 3.7, 28, 20, { xie: true, beast: true, veranda: 1.15 }), hall(0.5, 1.7, 0.5, 2.4, 46, 13, { storeys: 2, gallery: 0.35, xie: true }), hall(0.6, 1.8, 3.9, 4.9, 15, 9, { open: true })],
  // 工坊: a wide, low lean-to work shed open along its whole front, a 悬山 store hut, a tall kiln chimney.
  gongfang: [hall(0.7, 5.2, 1.3, 3.9, 22, 10, { shed: true, openFront: true }), hall(0.6, 1.9, 3.9, 5.0, 15, 9, { xuan: true }), { u0: 0.6, u1: 1.25, v0: 0.5, v1: 1.15, h: 60, roof: 0, eave: 0, kind: "chimney" }],
  // 驿站: a 马头墙 hall with a gabled porch, a two-storey 悬山 guest wing whose upper gallery faces the yard, a 硬山 stable.
  yizhan: [hall(0.7, 3.9, 0.8, 3.8, 28, 18, { gable: "horse" }), hall(4.0, 5.2, 0.6, 3.5, 34, 10, { storeys: 2, gallery: 0.3, xuan: true }), hall(0.6, 1.9, 3.9, 5.0, 15, 9, { ying: true, openFront: true })],
  // 茶楼: a two-storey teahouse with a ground colonnade, an upper gallery and a 歇山 roof with 鸱吻.
  chalou: [hall(0.8, 5.0, 0.8, 3.6, 44, 18, { storeys: 2, xie: true, beast: true, gallery: 0.4, veranda: 0.8 })],
  // 公馆: a 马头墙 hall with a double eave, a 马头墙 side house.
  gongguan: [hall(0.6, 5.2, 0.6, 3.9, 32, 24, { gable: "horse", double: true }), hall(0.6, 1.9, 3.9, 5.0, 22, 12, { gable: "horse" })],
  // 藏书阁: a three-storey tower, galleries on the upper floors, a pyramidal hip roof.
  cangshuge: [hall(1.6, 4.6, 1.2, 3.5, 48, 18, { storeys: 3, hip: true, gallery: 0.3 })],
  // 画坊: a 悬山 studio with a colonnade, a 重檐 pavilion (double-eaved, open), a small 硬山 house.
  huafang: [hall(0.8, 4.2, 0.8, 3.7, 26, 20, { xuan: true, veranda: 0.85 }), hall(4.2, 5.2, 1.4, 3.0, 16, 16, { open: true, hip: true, double: true }), hall(0.6, 1.8, 3.9, 4.8, 18, 10, { ying: true })],
  // 码头仓: a tall 马头墙 warehouse.
  cangku: [hall(0.6, 5.2, 0.6, 3.9, 34, 18, { gable: "horse" })],
  // 亭台: a 重檐 pavilion (double eave, pointed hip) and a small open kiosk.
  tingtai: [hall(1.4, 3.6, 1.2, 3.4, 22, 26, { open: true, hip: true, double: true }), hall(0.6, 1.4, 3.9, 4.9, 14, 8, { open: true })],
};
const V1 = {
  // 书院 B: a 重檐庑殿 hall (hip, double eave) over the colonnade; a one-storey 马头墙 library behind.
  shuyuan: [hall(1.8, 5.2, 0.7, 3.7, 26, 20, { hip: true, double: true, veranda: 1.15 }), hall(0.5, 1.7, 0.5, 2.4, 30, 12, { gable: "horse" }), hall(0.6, 1.8, 3.9, 4.9, 15, 9, { open: true, xie: true })],
  // 工坊 B: a 悬山 work hall open in front (double slope), a lean-to hut, the kiln chimney.
  gongfang: [hall(0.7, 5.2, 1.3, 3.9, 22, 14, { xuan: true, openFront: true }), hall(0.6, 1.9, 3.9, 5.0, 15, 8, { shed: true }), { u0: 0.6, u1: 1.25, v0: 0.5, v1: 1.15, h: 60, roof: 0, eave: 0, kind: "chimney" }],
  // 驿站 B: a two-storey inn (客栈) with an upper gallery under a 悬山 roof, a hip-roofed guest wing, a lean-to stable.
  yizhan: [hall(0.7, 3.9, 0.8, 3.8, 36, 12, { storeys: 2, gallery: 0.4, xuan: true }), hall(4.0, 5.2, 0.6, 3.5, 21, 11, { hip: true }), hall(0.6, 1.9, 3.9, 5.0, 15, 9, { shed: true, openFront: true })],
  // 茶楼 B: a two-storey 马头墙 teahouse with an upper gallery over the colonnade.
  chalou: [hall(0.8, 5.0, 0.8, 3.6, 42, 14, { storeys: 2, gable: "horse", gallery: 0.4, veranda: 0.8 })],
  // 公馆 B: a tall 歇山 hall with 鸱吻, a hip-roofed side house.
  gongguan: [hall(0.6, 5.2, 0.6, 3.9, 32, 24, { xie: true, beast: true }), hall(0.6, 1.9, 3.9, 5.0, 20, 12, { hip: true })],
  // 藏书阁 B: a two-storey 歇山 楼阁 with a gallery and 鸱吻, a small 悬山 house in front-left.
  cangshuge: [hall(1.6, 4.6, 1.2, 3.5, 44, 16, { storeys: 2, xie: true, beast: true, gallery: 0.4 }), hall(0.6, 1.9, 3.9, 5.0, 16, 10, { xuan: true })],
  // 画坊 B: a lean-to studio with a colonnade, an open hip kiosk, a 马头墙 house.
  huafang: [hall(0.8, 4.2, 0.8, 3.7, 24, 14, { shed: true, veranda: 0.85 }), hall(4.2, 5.2, 1.4, 3.0, 16, 14, { open: true, hip: true }), hall(0.6, 1.8, 3.9, 4.8, 18, 10, { gable: "horse" })],
  // 码头仓 B: a two-storey 硬山 warehouse with a loading gallery upstairs.
  cangku: [hall(0.6, 5.2, 0.6, 3.9, 40, 14, { storeys: 2, ying: true, gallery: 0.35 })],
  // 亭台 B: a 歇山 water pavilion (水阁) and a 重檐 corner kiosk.
  tingtai: [hall(1.4, 3.6, 1.2, 3.4, 20, 22, { open: true, xie: true }), hall(0.6, 1.4, 3.9, 4.9, 14, 12, { open: true, hip: true, double: true })],
};
// a project is not always one house. Three more plot types, each with two styles and
// two variants, whose few masses keep to the same hall / wing zones (so every seat, table, plate and
// check rule holds) while the rest of the plot is open ground drawn flat: field beds, ponds, stalls.
//   field  田园: 菜园 (four vegetable beds, a thatched shed, a gourd trellis, a brook with a plank walk),
//                稻田 (flooded paddies with seedlings, a thatched kiosk, a rice drying rack, haystacks)
//   garden 园池: 荷塘水榭 (a lotus pond, a waterside pavilion, rockery, a zigzag bridge),
//                松石庭 (a big rockery with a 重檐亭, pines, red flower beds, a small pool)
//   market 市集/工坊: 茶摊市集 (a bamboo lean-to, stalls under cloth awnings, oil-paper parasols),
//                露天工坊 (dyed cloth on tall drying racks, vats, a folding screen, a work platform)
// kind volumes: thatch (茅草) is a roof material flag; trellis / rack / rockery / parasol / stall are
// open structures, guarded like buildings by their box (roof 0 → the silhouette adds 6 px on top).
const box = (kind, u0, u1, v0, v1, h, extra = {}) => ({ kind, u0, u1, v0, v1, h, roof: 0, eave: 0, ...extra });
Object.assign(V0, {
  caiyuan: [hall(0.6, 2.5, 0.6, 2.3, 13, 11, { open: true, thatch: true }), box("trellis", 3.0, 5.1, 0.6, 1.6, 17, { fruit: "gourd" })],
  daotian: [hall(0.7, 2.3, 0.7, 2.3, 12, 14, { open: true, hip: true, thatch: true }), box("rack", 3.0, 5.1, 0.6, 1.0, 16, { grain: true })],
  lianchi: [hall(2.5, 4.7, 0.6, 2.2, 15, 17, { open: true, xie: true, stilt: true }), box("rockery", 0.5, 1.9, 0.5, 1.9, 30)],
  shiting: [hall(3.3, 4.9, 0.8, 2.4, 15, 21, { open: true, hip: true, double: true }), box("rockery", 0.5, 2.9, 0.5, 2.4, 34, { big: true })],
  chashi: [hall(0.6, 5.0, 0.6, 1.8, 17, 9, { open: true, shed: true, bamboo: true }), box("stall", 2.5, 3.8, 2.6, 3.4, 18, { cloth: "#c96a52" }), box("parasol", 0.7, 1.7, 3.9, 4.9, 22, { col: "#5f8f8a" })],
  gongchang: [hall(0.6, 2.2, 1.9, 3.7, 14, 8, { open: true, shed: true, bamboo: true }), box("rack", 0.6, 5.0, 0.6, 1.3, 30, { cloth: true })],
});
Object.assign(V1, {
  caiyuan: [hall(0.6, 2.4, 0.6, 2.4, 14, 12, { thatch: true, xuan: true }), box("trellis", 3.0, 5.1, 0.6, 1.7, 18, { fruit: "melon" })],
  daotian: [hall(0.6, 2.5, 0.6, 2.2, 13, 12, { thatch: true, shed: true, openFront: true }), box("rack", 3.0, 5.1, 0.6, 1.0, 16, { grain: true }), box("parasol", 0.7, 1.6, 3.9, 4.8, 8, { scarecrow: true })],
  lianchi: [hall(2.4, 4.8, 0.6, 2.0, 14, 13, { open: true, hip: true, stilt: true }), box("rockery", 0.5, 1.6, 0.5, 1.7, 24)],
  shiting: [hall(3.2, 5.0, 0.7, 2.3, 14, 14, { open: true, xuan: true }), box("rockery", 0.5, 2.8, 0.5, 2.3, 30, { big: true })],
  chashi: [hall(0.6, 3.4, 0.6, 2.4, 15, 13, { open: true, hip: true, thatch: true, teahouse: true }), box("parasol", 3.8, 4.8, 0.8, 1.8, 22, { col: "#c4473a" }), box("parasol", 0.7, 1.7, 3.9, 4.9, 22, { col: "#d6a24a" })],
  gongchang: [hall(0.6, 2.4, 0.6, 2.2, 13, 0, { kind: "platform" }), box("screen", 2.6, 4.6, 0.6, 0.9, 18), box("frame", 2.8, 5.1, 1.7, 3.5, 24), box("rack", 0.6, 1.9, 3.9, 4.6, 24, { cloth: true })],
});
export const VOLUMES = V0;
export const VOLUMES_ALT = V1;
export const volumesOf = (style, alt = 0) => (alt === 1 ? V1 : V0)[style];
// Public buildings in 镇中 (global ground).
const at = (o, b) => ({ ...b, u0: b.u0 + o[0], u1: b.u1 + o[0], v0: b.v0 + o[1], v1: b.v1 + o[1] });
export const PUBLIC_VOLUMES = [
  { id: "admin-hall", ...at(ADMIN_O, hall(0.6, 5.2, 0.6, 3.9, 34, 26, { gable: "horse", double: true })) },
  // the public teahouse is an open riverside tea pavilion (茶棚/亭式檐廊) on a timber deck, not a house
  { id: "tea-hall", ...at(TEA_O, hall(0.9, 5.2, 0.6, 3.7, 33, 20, { open: true, hip: true, teahouse: true })) },
  { id: "dock-house", ...at(DOCK_O, hall(0.8, 5.0, 0.8, 3.6, 28, 20)) },
  { id: "market-gate", ...at(MARKET_O, { u0: 0.7, u1: 1.3, v0: 0.7, v1: 1.3, h: 16, roof: 0, eave: 0 }) },
];
export const ADMIN_TABLES = TABLES;

// ---------- the public places ----------
const add = (o, p) => [o[0] + p[0], o[1] + p[1]];
export const TEA = {
  o: TEA_O,
  // tea tables reuse the compound tables; idle agents sit around them
  seats: TABLES.flatMap((t) => SEATS.map((s) => add(TEA_O, [t[0] + s[0], t[1] + s[1]]))).concat(RING.map((q) => add(TEA_O, q))),
};
export const BRIDGE_SPOTS = [[23.1, 32.9], [21.4, 32.8]];
export const GARDEN = {
  sign: [33.2, 38.8],
  spots: [[21, 40], [25, 39.4], [28.5, 40.8], [23.4, 43.4], [30.0, 43.2], [32.6, 42.6]],
  pavilion: { u0: 31.5, u1: 33.5, v0: 38.8, v1: 40.6, h: 22, roof: 22, eave: 0.45, hip: true, open: true },
  pond: { u: 26.5, v: 42.9, ru: 2.0, rv: 1.3 },
};
export const ADMIN = { o: ADMIN_O };
// Preferred teahouse seat for an idle agent of a known kind (first come, first served).
export const HOME = { claude: ["tea", 0], codex: ["tea", 1] };

// ---------- silhouettes (scene px) ----------
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length >= 2 && cross(up.at(-2), up.at(-1), q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
// A volume's outline on screen: footprint, walls, eaves and ridge, through project().
export function silhouette(b) {
  const e = b.eave ?? 0;
  const pts = [];
  for (const [u, v] of [[b.u0, b.v0], [b.u1, b.v0], [b.u1, b.v1], [b.u0, b.v1]]) pts.push(project(u, v, 0));
  for (const [u, v] of [[b.u0 - e, b.v0 - e], [b.u1 + e, b.v0 - e], [b.u1 + e, b.v1 + e], [b.u0 - e, b.v1 + e]]) pts.push(project(u, v, b.h));
  const vm = (b.v0 + b.v1) / 2, um = (b.u0 + b.u1) / 2;
  if (b.shed) pts.push(project(b.u0 - e, b.v0 - 0.2, b.h + b.roof + 4), project(b.u1 + e, b.v0 - 0.2, b.h + b.roof + 4));
  else if (b.hip && !b.xie) pts.push(project(um, vm, b.h + b.roof + (b.double && b.open ? 11 : 6)));
  else { const t = b.h + b.roof + (b.beast ? 12 : 6), x = b.xuan ? 0.3 : 0; pts.push(project(b.u0 - e - 0.3 - x, vm, t), project(b.u1 + e + 0.3 + x, vm, t)); }
  return hull(pts);
}
// Is ground point p (u, v) in front of volume b (so a person there may cover it)?
export const inFront = (p, b) => p[0] >= b.u1 + (b.eave ?? 0) || p[1] >= b.v1 + (b.eave ?? 0);
export const insideFoot = (p, b, m = 0) => p[0] > b.u0 - (b.eave ?? 0) - m && p[0] < b.u1 + (b.eave ?? 0) + m && p[1] > b.v0 - (b.eave ?? 0) - m && p[1] < b.v1 + (b.eave ?? 0) + m;
export const inWater = (p) => p[1] > CANAL.v0 - 0.2 && p[1] < CANAL.v1 + 0.2 && !(p[0] >= BRIDGE.u0 && p[0] <= BRIDGE.u1);
export function pointInPoly(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export function rectHitsPoly(r, poly) {
  const corners = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]];
  if (corners.some((c) => pointInPoly(c, poly))) return true;
  if (poly.some(([x, y]) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h)) return true;
  const seg = (a, b, c, d) => { const o = (p, q, r2) => Math.sign((q[0] - p[0]) * (r2[1] - p[1]) - (q[1] - p[1]) * (r2[0] - p[0])); return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b); };
  for (let i = 0; i < poly.length; i++) for (let k = 0; k < 4; k++) if (seg(poly[i], poly[(i + 1) % poly.length], corners[k], corners[(k + 1) % 4])) return true;
  return false;
}

// ---------- building styles (the library) ----------
export const STYLES = [
  { id: "shuyuan", zh: "书院", pose: "write" },
  { id: "gongfang", zh: "工坊", pose: "craft" },
  { id: "yizhan", zh: "驿站", pose: "ledger" },
  { id: "chalou", zh: "茶楼", pose: "write" },
  { id: "gongguan", zh: "公馆", pose: "write" },
  { id: "cangshuge", zh: "藏书阁", pose: "read" },
  { id: "huafang", zh: "画坊", pose: "paint" },
  { id: "cangku", zh: "码头仓", pose: "ledger" },
  { id: "tingtai", zh: "亭台", pose: "read" },
  // plot types that are not one house (see VOLUMES); the table picture follows the place
  { id: "caiyuan", zh: "菜园", pose: "craft", type: "field", table: "field" },
  { id: "daotian", zh: "稻田", pose: "craft", type: "field", table: "field" },
  { id: "lianchi", zh: "荷塘水榭", pose: "read", type: "garden", table: "stone" },
  { id: "shiting", zh: "松石庭", pose: "read", type: "garden", table: "stone" },
  { id: "chashi", zh: "茶摊市集", pose: "ledger", type: "market", table: "stall" },
  { id: "gongchang", zh: "露天工坊", pose: "craft", type: "market", table: "bench" },
].map((st) => ({ type: "court", ...st }));
// Plot types: court 院落 (traditional compounds and riverside houses), field 田园, garden 园池, market 市集/工坊.
export const PLOT_TYPES = [
  { id: "court", zh: "院落", w: 2 },
  { id: "field", zh: "田园", w: 1 },
  { id: "garden", zh: "园池", w: 1 },
  { id: "market", zh: "市集 · 工坊", w: 1 },
];
export const typeOf = (style) => STYLES.find((s) => s.id === style)?.type ?? "court";
export const STYLE_BY_ID = Object.fromEntries(STYLES.map((s) => [s.id, s]));
export const PALETTES = 2;

// ---------- projects ----------
// Every Herdr space is its own place, keyed by its real space id (never by its name, so no
// project names are built in and two spaces called the same are still two places).
// Tool / dispatch spaces that are not projects: exact names only (case ignored), never guessed.
export const ADMIN_NAMES = ["~", "home", "herdr", "tools", "tool", "scratch", "dispatch", "ops", "control", "调度", "管理", "工具"];
export function projectOfSpace(space) {
  if (!space) return null;
  const n = String(space.name || "").trim().toLowerCase();
  if (ADMIN_NAMES.includes(n)) return "admin";
  return `sp:${space.id}`;
}
// A project's short code for name plates: 2 CJK characters or 4 letters of its space name.
export function projectShort(key, name) {
  if (key === "admin") return "管理";
  const s = String(name || "").trim();
  const cjk = s.match(/[\u3400-\u9FFF]/g);
  if (cjk && cjk.length >= 2 && /^[\u3400-\u9FFF]/.test(s)) return cjk.slice(0, 2).join("");
  const latin = s.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (latin) return latin.slice(0, 4);
  return cjk ? cjk.slice(0, 2).join("") : "?";
}

export function hash(s) {
  let h = 0x811c9dc5;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
export const KEEP_ABSENT = 6;
// Plot assignment (generic, deterministic): a key keeps its saved plot and style; recently absent
// keys keep theirs; a new key takes the lowest free plot, the plot type least used so far and a
// style chosen by a hash of its space id. The same spaces in the same order always give the same town.
export function assignPlots(live, mem, now = 0) {
  const old = (mem && typeof mem === "object" && mem.map && typeof mem.map === "object") ? mem.map : {};
  const liveSet = new Set(live);
  const map = {};
  const valid = (e) => e && Number.isInteger(e.plot) && e.plot >= 0 && e.plot < 400 && STYLE_BY_ID[e.style] && (e.alt === 0 || e.alt === 1);
  const taken = new Set();
  for (const k of live) {
    if (map[k]) continue;
    const e = old[k];
    if (valid(e) && !taken.has(e.plot)) { map[k] = { plot: e.plot, style: e.style, alt: e.alt, last: now }; taken.add(e.plot); }
  }
  const absent = Object.entries(old).filter(([k, e]) => !liveSet.has(k) && valid(e)).sort((a, b) => (b[1].last ?? 0) - (a[1].last ?? 0) || a[1].plot - b[1].plot);
  for (const [k, e] of absent.slice(0, KEEP_ABSENT)) {
    if (taken.has(e.plot)) continue;
    map[k] = { plot: e.plot, style: e.style, alt: e.alt, last: e.last ?? 0 }; taken.add(e.plot);
  }
  for (const k of live) {
    if (map[k]) continue;
    let p = 0;
    while (taken.has(p)) p++;
    taken.add(p);
    const used = new Set(Object.values(map).map((e) => `${e.style}/${e.alt}`));
    const h = hash(k);
    // first the plot type that is least used for its weight (courts count double), ties in the
    // fixed order court → field → garden → market, so 4 projects already show four kinds of place;
    // then, in that type, an unused style in the skyline this key prefers (alt 0 or 1).
    const tc = Object.fromEntries(PLOT_TYPES.map((t) => [t.id, 0]));
    for (const [kk, e] of Object.entries(map)) if (liveSet.has(kk)) tc[typeOf(e.style)]++; // live places only (dimmed old ones do not count)
    const type = [...PLOT_TYPES].sort((a, b) => tc[a.id] / a.w - tc[b.id] / b.w || PLOT_TYPES.indexOf(a) - PLOT_TYPES.indexOf(b))[0].id;
    const pool = STYLES.filter((s) => s.type === type);
    let style = null, alt = 0;
    const pref = (h >>> 4) % PALETTES;
    for (let pass = 0; pass < 2 && !style; pass++) for (let j = 0; j < pool.length && !style; j++) {
      const s = pool[(h + j) % pool.length].id;
      const free = [pref, 1 - pref].filter((a) => !used.has(`${s}/${a}`));
      if (pass === 0 ? free.length === PALETTES : free.length) { style = s; alt = free[0]; }
    }
    if (!style) { style = pool[h % pool.length].id; alt = (h >>> 8) % PALETTES; }
    map[k] = { plot: p, style, alt, last: now };
  }
  return { map };
}
export function districtsFor(map) {
  let n = 1;
  for (const e of Object.values(map)) n = Math.max(n, districtOfPlot(e.plot) + 1);
  return n;
}
