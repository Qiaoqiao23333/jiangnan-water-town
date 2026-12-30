# Jiangnan Water Town — a Herdr layout

An axonometric 江南 water town for [Herdr](https://herdr.dev). Your spaces become courtyards,
fields, pond gardens and markets. Your agents work at tables, raise a hand when they need
you, and drink tea when idle. The real terminal, a People panel and a status bar sit beside
the town.

![Jiangnan Water Town](preview.png)

The screenshot uses fictional demo data.

## Expanded town: 12 projects

The layout automatically grows into additional districts as new Herdr spaces are added. This illustration uses 12 fictional projects and 28 simulated agents across three districts. It is a rendered simulation, not a live workspace screenshot.

![Three-district simulation of 12 projects](jiangnan-12-overview.png)

[View the continuous town map](jiangnan-12-full.png) · [Browse the 30 architectural and landscape variants](jiangnan-design-catalogue.png)

The current layout includes 15 base styles, each with two visual variants: courtyards, houses, workshops, fields, gardens and markets. The layout may reuse styles as more projects are added.

## Install

Copy the files into your Herdr home (normally `~/.config/herdr-app/`), check the mod, then
switch to the layout:

```sh
cp layouts/jiangnan-water-town.json ~/.config/herdr-app/layouts/
cp -R mods/jiangnan-water-town ~/.config/herdr-app/mods/
herdr-app check ~/.config/herdr-app/mods/jiangnan-water-town
herdr-app do layout.switch '{"name":"jiangnan-water-town"}'
```

To go back, use the bar's **Main** button or `ctrl-shift-l`. To remove the layout, delete
the two copied items.

## What it touches

- **Reads** only Herdr's live agents, spaces, tabs, focus and terminal parent links.
- **Runs** Herdr commands only when you click (select a space or tab, focus an agent,
  toggle the desk or People panel, new space, switch back to `main`, window buttons) and
  opens Herdr's built-in `new-menu` popup.
- **Stores** the place assignment, zoom, panel tab and activity feed in the mod's own
  `localStorage`.
- **Never** reaches the network, runs programs, reads files or reads terminal text.

## Files

- `layouts/jiangnan-water-town.json`: the window layout.
- `mods/jiangnan-water-town/`: the mod.
  - `main.js`: the views.
  - `model.js` and `town.js`: pure planning and geometry.
  - `assets/`: 110 original, code-generated SVGs with no bitmaps and no text.
- `RECIPE.md`: the brief to rebuild it from scratch.
- `preview.png`: the original screenshot.
- `jiangnan-12-overview.png`, `jiangnan-12-full.png`, `jiangnan-design-catalogue.png`: fictional demonstration images.
