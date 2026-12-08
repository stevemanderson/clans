# Making a Trial in Tiled

A Trial can be laid out in [Tiled](https://www.mapeditor.org/) and imported, instead of written in `src/config/trials.ts`. One `.tmj` file in `maps/` is one Trial.

## Set up

1. Install Tiled: `sudo pacman -S tiled`.
2. In Tiled, **File > Open File or Project** and pick `maps/clans.tiled-project`.

## Start a map

The quickest way is to open `maps/example.tmj`, **File > Save As** a new name such as `maps/old-mill.tmj`, and change it. Change its `name`, `description` and `order` too.

For a new map: **File > New > New Map**, with orientation Orthogonal, tile layer format **CSV**, tile size **16 x 16**, and **not** infinite. Add the tileset with **Map > Add External Tileset** and pick `maps/clans.tsx`. Save it in `maps/` as a **JSON map file (`.tmj`)**, not `.tmx`.

## Layers

A map has `obstacles` and `markers`, and may have `ground` and `props`, with these names. Any other layer with something on it is an error.

| Layer | Type | Holds |
|---|---|---|
| `ground` | tile layer, optional, below `obstacles` | painted ground, for looks only |
| `obstacles` | tile layer | wall, tree and rock tiles; it may be empty |
| `markers` | object layer | the start, monsters and boss, as points |
| `props` | object layer, optional | the dead tree and the stump |

## Ground

Add the tileset `maps/field.tsx` with **Map > Add External Tileset**. Make a tile layer named `ground`, drag it to the bottom of the layer list and paint on it. Use only the field tiles there, and do not flip or turn them. Unpainted tiles keep the plain ground.

The tiles are 8 across and 3 down. The left four columns are the scalloped patch and the right four the smooth one: corners and edges around the outside, middle tiles inside. The set has no inner corners, so make patches rectangular.

## Props

Add the tileset `maps/props.tsx` with **Map > Add External Tileset**. Select the `props` object layer, pick a drawing in the tileset and use **Insert Tile** (T). The game moves each prop to the nearest tile. Do not flip, turn or resize one.

The dead tree blocks a strip 3 tiles wide at its roots, so a whelp can walk behind it. The stump blocks 4 tiles by 2. Blocked tiles may not cover an obstacle, another prop, the start or a creature, and may not wall off any floor.

## Markers

On `markers`, use **Insert Point** and set each point's **Class** in the Properties view.

| Class | How many | Custom property |
|---|---|---|
| `start` | exactly one | none |
| `monster` | any number | `enemy` (string): an enemy type id from `src/config/enemy-types.ts`, such as `blob` |
| `boss` | at most one | `enemy`, as above |

A point belongs to the tile it falls in. One on a tile's edge goes to the tile to the right and below.

## Map properties

Open **Map > Map Properties** and add these as custom properties.

| Property | Needed | Value |
|---|---|---|
| `name` | yes | the name in the Trial select |
| `description` | yes | the line under the name |
| `goals` | yes | `defeat-all-monsters`, `defeat-the-boss`, or both with a comma |
| `rewards` | yes | `item:count` with commas, such as `whelp-scale:5, sword:1` |
| `skillPoints` | no | skill points a goal pays, once per whelp, as `goal:points` with commas, such as `defeat-the-boss:2`. A goal not named pays 1 |
| `order` | yes | a whole number; imported Trials are listed by it, after the written ones |
| `id` | no | defaults to the file name |
| `restockGold` | no | gold added to the shop on each completion |
| `restockItems` | no | `item:count` with commas |

Item ids are in `src/config/items.ts`.

## Import

```sh
npm run trials:import
```

This checks every map and writes `src/config/trials-imported.ts`. Commit that file with the map. Do not edit it by hand: `npm test` fails when it does not match `maps/`.

## Reading an error

When any map fails, nothing is written. Each line names the file and, where it can, the layer and the tile as column,row, counted from 0. Tiled shows the same numbers in its status bar as the mouse moves.

```text
maps/old-mill.tmj: layer "obstacles", tile 3,10: obstacle wall is on the start tile (3, 10).
```

The checks are the ones every Trial passes: nothing on the start, every open tile reachable from it, each creature on its own open tile, known enemies and items, and a boss for `defeat-the-boss`.

## Keep ids stable

A saved session records the ids of the Trials it has completed, and the game refuses a save that names a Trial it does not have. Once people have played a Trial, do not delete its map or change its id (renaming the file changes the id unless the `id` property is set).

## The tileset

`maps/clans.png` is placeholder art in the game's own colours, made by `npm run trials:tileset` from `src/config/obstacle-colours.ts`. The game does not read it: only each tile's `kind` property (`wall`, `tree` or `rock`) matters, so a new tileset needs that property on each tile.
