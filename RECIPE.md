# Jiangnan Water Town

Your Herdr window becomes a small 江南 water town drawn in a 30° axonometric view:
white walls and dark tiles, 马头墙 gables, an arched stone bridge over a canal with
drifting 乌篷船 boats, a riverside teahouse and a garden. Every Herdr space is a place
in town: a traditional courtyard, a vegetable field or rice paddy, a lotus-pond or
rockery garden, or an open-air market or dye workshop. Every tab with agents at work
gets a table there, and every agent is a small figure: seated at the table while
working, standing with a raised hand when it needs you, cheering when it is done, and
having tea at the public teahouse when idle. Beside the town sit the real terminal, a
People | Activity | Spaces panel and a status bar.

![Jiangnan Water Town](preview.png)

## What you see

Top to bottom, left to right (sizes at zoom 1, font JetBrains Mono):

- **Top strip** (40 px, drags the window, no system title bar; macOS traffic lights at
  14,13, so the content starts 84 px in on macOS and 14 px elsewhere). Background `#2f3b3a`
  with a 3 px `#16201f` bottom border. It shows "Jiangnan Water Town" (15 px, weight 800,
  `#efe4c8`), a small badge "江南 · 水乡" (10 px on `#dcebd2`), the breadcrumb of the focused
  space › tab, square faces (18 px) of up to 6 agents, "N 在线" and the local time HH:MM.
- **Body**, a row with a 1 px `#4f6b68` divider:
  - **The town** (weight 3, min 300). The paper-coloured `#efe7d4` map always fills the
    column's width: the world is 610 px wide, scaled by max(0.45, width/610), and four
    zoom steps (1, 1.35, 1.8, 2.4) only enlarge it.
    - **镇中**, the first district (762 px tall), holds four project plots and the public
      places: the 管理处 hall (for tool spaces), a decorative market, the riverside teahouse
      (an open pavilion on a timber deck), a decorative dock, the canal with the arched
      bridge, two willow banks and a garden with a pavilion and pond.
    - Each further district (东坊, 南坊, 西坊, …; 528 px) adds six plots. Districts are
      added as spaces appear, and empty space below them is filled with more town.
    - Background cells are houses, groves, small squares, lanes, rice paddies and lotus
      ponds. A free plot is a wild meadow.
    - **A place per space**, on a 9×9 plot. It is one of four types, each pre-drawn as
      static SVG in two variants:
      - 院落 **court**: nine trades (书院, 工坊, 驿站, 茶楼, 公馆, 藏书阁, 画坊, 码头仓, 亭台),
        each with two skylines told apart by roof form and storeys (歇山, 悬山, 硬山, 马头墙,
        庑殿/攒尖, 单坡, 重檐, two-storey halls with an outer gallery, 鸱吻 on a few).
      - 田园 **field**: 菜园 vegetable beds with a thatched shed and gourd trellis, or 稻田
        paddies with a thatched kiosk, drying rack and haystacks.
      - 园池 **garden**: 荷塘水榭, a lotus pond with a waterside pavilion and rockery, or 松石庭,
        a big rockery, pines, gravel and a double-eaved pavilion.
      - 市集/工坊 **market**: 茶摊市集, bamboo stalls, awnings and oil-paper parasols, or 露天工坊,
        indigo, madder and ochre cloth on tall racks, or a work platform and screen.

      Open plots keep anything tall in the back corner (≤ 36 px). A small object in the
      front corner says what the place is (farm tools, rice sheaves, a stone lantern,
      baskets, bolts of cloth).
    - **Tables**: three per place, three seats each, plus two standing spots. Their art
      follows the place: writing desks, workbenches, ledgers, easels or reading tables in
      courts, tea tables in the 茶楼, field benches, round stone tables in gardens, and
      market counters or workbenches in markets.
    - **Labels**: a small light plate (`#f7f1e2`, 9.5 px) over each place carries the real
      space name. Public places carry no label; their tooltips name them.
    - **Figures** are 28×38.5 px pixel-art people in robes and hats. Claude Code agents are
      orange, Codex agents teal, and any other agent grey.
    - **Above heads**: a short tag ("C·LANT" is a Claude agent in "Lantern Studio",
      numbered when two would read the same) and status bubbles.
    - **HUD over the map** (fixed size):
      - top left: a district pager (one chip per district with its place count, "!" and a
        red border when someone there needs you);
      - top right: zoom −, +, ⌂ (back to the centre) and "院落 N", which opens a 250 px list
        of all places;
      - bottom left: an arrow chip "↓ 需要你 ×N" when someone blocked is out of view, a
        chip "另有 N 位没有空位" when tables and standing spots are full, a note when name
        tags were tucked away, and a note when Herdr reports no agents yet.
  - **The desk** (weight 2, min 340, padding 8, gap 6, `#1f2a2c`, not resizable). A 40 px head
    (`#2f3b3a`, 2 px `#16201f` border) shows the faces of the agents on the focused tab,
    the space's tabs as chips with a status dot, and the selected agent's face, name and
    status pill. Under it, the active tab's panes (radius 10, 2 px `#3a2a1e` border, 2 px
    `#d9b25a` on focus) with Herdr's `pane` header (30 px, top).
  - **People** (290 px, 240–420, `#1f2a2c`, 3 px left border): tabs People N | Activity |
    Spaces.
    - People: the agents grouped Needs you / Working / Done / Idle. Each row shows a face,
      a short distinct label, a status pill and "space › tab · time ago". Helpers started
      by an agent appear as small pills under its row.
    - Activity: real status changes since the panel opened, newest first, up to 80.
    - Spaces: every space with its tabs as chips.
- **Bottom bar** (52 px, drags the window, `#243130`, 3 px `#4f6b68` top border): count chips
  "N 需要你" (pulses when > 0), "N 工作", "N 完成" and "N 待命". On the right are the
  **+ Agent** (gold, primary), + Room, Desk, People and Main buttons. Main appears only
  when a layout called `main` exists. On Linux and Windows the bar also draws –, □ and ×.

Status colours: working `#6fdc6a`, blocked `#ff6b5a`, done `#3ddc97`, idle `#c9b48f`, unknown
`#8c8194`. Panels `#2f3b3a` / `#243130`, edges `#4f6b68`, paper `#efe4c8`, gold `#d9b25a`.

## How it behaves

- **Agent statuses**:
  - working: seated at their tab's table with their place's tool (writing brush, hammer,
    ledger, brush and easel, book), bobbing 1.2 px every 520 ms. A working agent without a
    seat stands at the place's edge holding a scroll.
  - blocked: stands with a raised hand under a bubble "✋ 需要你". The bubble's opacity
    pulses every 700 ms, a red ring pulses on the ground, and the tag gets a red border.
    The place's plate shows "!", and the district chip turns red. Blocked agents always
    keep their tag.
  - done: cheers with a small green flag under a "✓ 完成" bubble. Herdr turns done into
    idle once the result has been looked at.
  - idle: walks to the public teahouse and sits at a tea table (9 seats, then 2 standing
    spots), then the bridge ends (2), then the garden (6). Idle agents never take a table
    in their own place.
  - An unknown status is drawn at 55 % opacity.
- **Tables are real tabs**: agents of one tab share one table, and different tabs get
  different tables in space and tab order. Three tables per place; a place's further tabs
  are counted in its tooltip.
- **Status change bubbles**: a change seen after the town is open ("▶ 开始工作", "☕ 歇一会",
  "✓ 完成", "✋ 需要你", "＋ 到了") shows for 7 s. The first look is never news. These are
  status changes, not messages.
- **Name tags are quiet at zoom 1**: only the focused, blocked and done agents carry a tag.
  From scale 1.3 up every tag shows. Tags step upward to avoid each other and the plates.
  A tag that cannot fit is tucked away (the sprite's tooltip and the People row still name
  the agent).
- **Places stay put**: each space gets the lowest free plot. The plot type is the one least
  used so far (courts count half, ties court → field → garden → market), so the first four
  spaces show all four types. A style is then picked by a hash of the space id. The
  assignment is saved in the mod's `localStorage`, so restarts keep every place, and up to
  6 recently closed spaces keep their plot (dimmed) for when they reopen. Places are keyed
  only by space id, never by name.
- **Clicks**:
  - an agent figure or its tag → `space.select`, `tab.select`, then `agent.focus`;
  - a busy table → `space.select` + `tab.select` for its tab;
  - a place's plate → `space.select`;
  - the 管理处 (when tool spaces exist) → `space.select`;
  - a district chip → scroll to that district;
  - a row in the place list → scroll to that place (double-click also selects its space);
  - the away chip → scroll to the blocked agent;
  - desk tab chips → `tab.select`;
  - People rows and Activity lines → enter that agent;
  - Spaces → `space.select` / `tab.select`.
- **Map**: the wheel or trackpad pans; Ctrl or Cmd with the wheel zooms; dragging with the
  left button pans. Pointer deltas are divided by `settings().zoom`.
- **Helpers**: a terminal whose recorded `parent` is a placed agent, and which is placed
  itself, gets a dotted gold line to its parent with a small red messenger looping along it
  (3 s). The parent's tag shows "+N".
- **Hovers**: every figure, table, plate, place and public building has a tooltip (who,
  status, space › tab, which place).
- Boats loop along the canal (30 s and 26 s). Nothing else moves except the status loops.
- Timers sleep while `window()?.visible === false`. During `herdr-app check`
  (`checking()`), no timers start and nothing is written.

## Built from

- `layouts/jiangnan-water-town.json`:
  - root column: `titlebar: none`, `traffic_lights: [14, 13]`, background `#1f2a2c`,
    `terminal_padding: [10, 8]`, title "Jiangnan Water Town";
  - an option `split` ("Town and desk": Balanced 3:2, Bigger town 4:1.5, Bigger desk 2:3)
    that sets the `office` / `desk` weights;
  - children: block `top` (40 px, `window_drag`); row `body` (1 px divider, accent on hover
    and drag) of block `office` (weight 3, min 300), column `desk` (weight 2, min 340,
    padding 8, gap 6, not resizable) holding block `desk-head` (40 px) and block `main`
    (`tab: active`, with the pane frame and the shipped `pane` header), and block `people`
    (290 px, 240–420); block `bar` (52 px, `window_drag`);
  - no `preview` field.
- `mods/jiangnan-water-town/` (one mod, `mod.json` `{ "place": "none" }`). `main.js` routes
  by `props().role`: `top`, `office` (the town), `desk`, `people`, `bar`.
  - `model.js` is pure planning: places, tables, seats, tags, the draw list and the
    viewport.
  - `town.js` is pure geometry: one projection `x = 305 + (u−v)·16·cos30°`,
    `y = 80 + (u+v)·8 − z` for ground, walls, roofs, feet and plates, the building volumes,
    styles and plot assignment.
- Shipped mods used: `pane` (the pane header) and `new-menu` (opened as a popup by
  + Agent).
- `herdr` functions: `agents`, `spaces`, `focused`, `terminals` (only for `parent` links),
  `run`, `props`, `settings`, `window`, `openOverlay`, `notify`, `layouts` and `checking`.
  It also uses `localStorage` (keys `plots`, `zoom`, `tab`, `feed`).
- Commands, only on a click: `space.select`, `tab.select`, `agent.focus`, `layout.toggle`
  (`desk`, `people`), `layout.switch` (`main`), `space.new`, `window.minimize`,
  `window.maximize` and `window.close`.
- **No programs, no network, no file reads.** It never reads terminal text.
- Art: 110 original static SVGs in `mods/jiangnan-water-town/assets/`, made by code (no
  bitmaps, no text, no external references):
  - `ground-0.svg` and `ground-n.svg`;
  - `bld/<style>-<0|1>.svg` (15 styles × 2);
  - `cell/` (public places, banks, meadow, and houses, grove, paddy, lane, pond, square and
    roofs × 4);
  - `table/` (10 kinds);
  - `people/<claude|codex|guest>-<pose>.svg` (10 poses, 32×44 pixel art drawn at 7/8);
  - `boat.svg`.

## Watch out

- Every position comes from one `project(u, v, z)`. People are drawn after all buildings,
  so a seat must stand in front of every building's silhouette, or the person shows
  through a wall. Keep tall masses in the back corner of a plot (u ≤ 5.2, v ≤ 3.9), keep
  open plots ≤ 36 px tall, and keep corner objects clear of the three tables
  ([2.46, 6.79], [6.79, 2.46], [6.5, 6.5]) and their seats.
- Pointer positions and `on_size_change` sizes are window px; divide by `settings().zoom`.
- One redraw redraws the whole window. Cull to the view (plus a margin), use `.loop` for
  the few animations, and no position transitions. Panning moves only the world layer.
- Asset paths are `mods/jiangnan-water-town/assets/...` relative to the Herdr home.
  Renaming the folder means changing `MOD` in `main.js` and the `mod` names in the layout.
- `herdr-app check` renders the mod with no props, which routes to the town. Nothing may
  read, start timers or write storage while `checking()` is true.
- Plates and tags compete for room when many spaces are open. Below a lower place, a
  plate or a figure standing at the bridge can cover the corner object of the place above
  it.
- Tools and dispatch spaces are recognised by exact name only (`~`, `home`, `herdr`,
  `tools`, `tool`, `scratch`, `dispatch`, `ops`, `control`, `调度`, `管理`, `工具`). They go
  to the 管理处, not a plot.
- Only agents Herdr reports are drawn: no placeholder people for missing agents.
- Most labels in the town, tooltips, pills and the bar are Chinese (工作中, 需要你, 完成, 待命,
  院落…). The tab names and buttons are English.
- There is no quota display.
- Not yet verified in a native Herdr window: the build is checked with a mocked GPUI
  harness, and `preview.png` is composed from the same draw list with fictional data.

## Done when

- `herdr-app check ~/.config/herdr-app/mods/jiangnan-water-town` passes, and
  `layout.switch {name: "jiangnan-water-town"}` shows the town with no errors in
  `herdr-app status`.
- Each space is a place on its own plot. The first four spaces are a court, a field, a
  garden and a market. Restarting Herdr keeps every place and style.
- A tab with working agents has a table with them seated at it. A blocked agent raises a
  hand under "✋ 需要你" and the bar's "需要你" chip pulses. A done agent cheers. An idle
  agent sits in the teahouse.
- Clicking a figure focuses that agent's terminal in the desk, and clicking a plate
  selects its space.
- Wheel pans, Ctrl/Cmd + wheel zooms, and at app zoom 1.5 a drag still follows the pointer.
- More than four spaces add districts. The pager and the "院落" list reach every place.
- The mod makes no network requests, runs no programs and reads no files.
