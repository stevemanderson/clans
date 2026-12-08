// Turns Tiled maps into Trials (Trials from Tiled). Pure functions with no Phaser or file system import: the caller
// hands in each file's text. The rules are the game's own (state/obstacles, state/creature, state/trials); this adds
// only what Tiled needs. Conventions for the maps: references/documents/trials-in-tiled.md.
import { GROUND_TILE_COUNT } from "../config/ground";
import { ITEMS, itemDef } from "../config/items";
import { TILE_SIZE } from "../config/map";
import type { MapCreatureSpawn, MapTile } from "../config/maps";
import type { PropPlacement } from "../config/props";
import { PROPS } from "../config/props";
import type { ObstaclePlacement } from "../config/training-ground";
import { TRIAL_GOAL_TYPES, TrialDef, TrialGoalType, TrialReward } from "../config/trials";
import { validateCreatureSpawns } from "./creature";
import { findEnemyType } from "./enemy-types";
import { createBlockedTiles, validateObstacles } from "./obstacles";
import { mapSolids, propDef, propTiles, Solid } from "./props";
import { validateTrials } from "./trials";

// One map: its path as shown in errors, and its text.
export interface TiledFile {
  file: string;
  text: string;
}

// The text of an external tileset named by a map, or null when there is no such file.
export type ReadTileset = (source: string) => string | null;

export interface ImportResult {
  // Sorted by `order`, then `id`. Empty when there is any error, so nothing half-checked is ever written.
  trials: TrialDef[];
  errors: string[];
}

const TERRAIN_LAYER = "obstacles";
const MARKER_LAYER = "markers";
// Optional: a map with no props or painted ground needs no such layer.
const PROP_LAYER = "props";
const GROUND_LAYER = "ground";
// The one tileset ground may be painted from.
const GROUND_TILESET = "field.tsx";
const TERRAIN_KINDS = ["wall", "tree", "rock"] as const;
type TerrainKind = (typeof TERRAIN_KINDS)[number];
const MARKER_TYPES = ["start", "monster", "boss"] as const;
// The top bits of a tile id say it is flipped or rotated.
const GID_MASK = 0x0fffffff;

interface TiledProperty {
  name: string;
  value: unknown;
}

interface TiledObject {
  id?: number;
  name?: string;
  type?: string;
  class?: string;
  point?: boolean;
  // A tile object, with its size and turn.
  gid?: number;
  width?: number;
  height?: number;
  rotation?: number;
  x: number;
  y: number;
  properties?: TiledProperty[];
}

interface TiledLayer {
  name: string;
  type: string;
  width?: number;
  height?: number;
  data?: unknown;
  encoding?: string;
  compression?: string;
  objects?: TiledObject[];
  offsetx?: number;
  offsety?: number;
  image?: string;
  // A group's own layers.
  layers?: TiledLayer[];
}

interface TiledTileset {
  firstgid: number;
  source?: string;
  tiles?: { id: number; properties?: TiledProperty[] }[];
}

interface TiledMap {
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  orientation?: string;
  infinite?: boolean;
  layers: TiledLayer[];
  tilesets?: TiledTileset[];
  properties?: TiledProperty[];
}

type Report = (message: string, layer?: string, tile?: MapTile) => void;

function property(list: TiledProperty[] | undefined, name: string): unknown {
  return list?.find((p) => p.name === name)?.value;
}

function text(value: unknown): string {
  return value === undefined || value === null ? "" : String(value).trim();
}

// The game's messages point at the files a hand-written Trial lives in; for an imported one the fix is in the map.
function gameMessage(error: unknown, mapName: string): string {
  const message = (error as Error).message;
  const bare = message.startsWith(`${mapName}: `) ? message.slice(mapName.length + 2) : message;
  return bare.replace(/config\/trials\.ts/g, "the map");
}

// The `kind` of each tile in an external tileset, by its id within the tileset. A .tsx is XML; a .tsj or .json is JSON.
function tilesetKinds(source: string, content: string): Map<number, string> {
  const kinds = new Map<number, string>();
  if (!source.endsWith(".tsx")) {
    for (const tile of (JSON.parse(content) as TiledTileset).tiles ?? []) {
      kinds.set(tile.id, text(property(tile.properties, "kind")));
    }
    return kinds;
  }
  // Collision shapes inside a tile have properties of their own, which are not the tile's.
  const xml = content.replace(/<objectgroup\b[^>]*\/>|<objectgroup\b[\s\S]*?<\/objectgroup>/g, "");
  for (const tile of xml.matchAll(/<tile\s[^>]*?\bid="(\d+)"[^>]*?(?:\/>|>([\s\S]*?)<\/tile>)/g)) {
    const found = /<property\s+name="kind"[^>]*?\bvalue="([^"]*)"/.exec(tile[2] ?? "");
    kinds.set(Number(tile[1]), found ? found[1].trim() : "");
  }
  return kinds;
}

// A lookup from a map's global tile id to that tile's kind ("" when it has none).
function kindLookup(map: TiledMap, readTileset: ReadTileset, report: Report): ((gid: number) => string) | null {
  const sets: { firstgid: number; kinds: Map<number, string> }[] = [];
  for (const set of map.tilesets ?? []) {
    if (set.source === undefined) {
      sets.push({ firstgid: set.firstgid, kinds: new Map((set.tiles ?? []).map((t) => [t.id, text(property(t.properties, "kind"))])) });
      continue;
    }
    const content = readTileset(set.source);
    if (content === null) {
      report(`its tileset "${set.source}" cannot be read. Keep the tileset in maps/ beside the map.`);
      return null;
    }
    try {
      sets.push({ firstgid: set.firstgid, kinds: tilesetKinds(set.source, content) });
    } catch (e) {
      report(`its tileset "${set.source}" is not readable: ${(e as Error).message}`);
      return null;
    }
  }
  sets.sort((a, b) => b.firstgid - a.firstgid);
  return (gid) => {
    const set = sets.find((s) => s.firstgid <= gid);
    return set?.kinds.get(gid - set.firstgid) ?? "";
  };
}

// The raw tile ids of a tile layer, one per map tile, or null when the layer cannot be read.
function tileData(map: TiledMap, layer: TiledLayer, name: string, report: Report): number[] | null {
  if (layer.type !== "tilelayer") {
    report("it must be a tile layer.", name);
    return null;
  }
  if (layer.compression || layer.encoding === "base64" || !Array.isArray(layer.data)) {
    report('its data is encoded or compressed. In Tiled, set Map > Map Properties > Tile Layer Format to "CSV" and save.', name);
    return null;
  }
  if (layer.width !== map.width || layer.height !== map.height || layer.data.length !== map.width * map.height) {
    report(`its size does not match the ${map.width}x${map.height} map. Resize the map with Map > Resize Map.`, name);
    return null;
  }
  return layer.data as number[];
}

// The painted ground as field tiles counted from 1, 0 for none (Ground tiles, REQ-GROUND-4). Only the first bad tile of each sort is reported,
// since one wrong stamp can cover the whole map.
function readGround(map: TiledMap, layer: TiledLayer, report: Report): number[] {
  const data = tileData(map, layer, GROUND_LAYER, report);
  if (!data) {
    return [];
  }
  const sets = [...(map.tilesets ?? [])].sort((a, b) => b.firstgid - a.firstgid);
  const said = new Set<string>();
  return data.map((raw, i) => {
    if (raw === 0) {
      return 0;
    }
    const gid = (raw & GID_MASK) >>> 0;
    const set = sets.find((s) => s.firstgid <= gid);
    const tile = set ? gid - set.firstgid + 1 : 0;
    let problem = "";
    if (gid !== raw >>> 0) {
      problem = "a tile is flipped or turned, which the game cannot draw. Undo that.";
    } else if (set?.source?.replace(/^.*\//, "") !== GROUND_TILESET || tile > GROUND_TILE_COUNT) {
      problem = `a tile is not from the field tileset. Paint the ground only with maps/${GROUND_TILESET}.`;
    }
    if (!problem) {
      return tile;
    }
    if (!said.has(problem)) {
      said.add(problem);
      report(problem, GROUND_LAYER, { col: i % map.width, row: Math.floor(i / map.width) });
    }
    return 0;
  });
}

function readTerrain(map: TiledMap, layer: TiledLayer, readTileset: ReadTileset, report: Report): ObstaclePlacement[] {
  const data = tileData(map, layer, TERRAIN_LAYER, report);
  if (!data) {
    return [];
  }
  const kindOf = kindLookup(map, readTileset, report);
  if (!kindOf) {
    return [];
  }
  const obstacles: ObstaclePlacement[] = [];
  data.forEach((raw, i) => {
    const gid = (raw & GID_MASK) >>> 0;
    if (gid === 0) {
      return;
    }
    const tile = { col: i % map.width, row: Math.floor(i / map.width) };
    const kind = kindOf(gid);
    if (!kind) {
      report(`the painted tile has no "kind" property. Set it on the tile in the tileset to one of: ${TERRAIN_KINDS.join(", ")}.`, TERRAIN_LAYER, tile);
    } else if (!(TERRAIN_KINDS as readonly string[]).includes(kind)) {
      report(`a Trial may not use the kind "${kind}". Use one of: ${TERRAIN_KINDS.join(", ")}.`, TERRAIN_LAYER, tile);
    } else {
      obstacles.push({ kind: kind as TerrainKind, ...tile });
    }
  });
  return obstacles;
}

interface Markers {
  start: MapTile | null;
  monsters: MapCreatureSpawn[];
  boss: MapCreatureSpawn | null;
}

function readMarkers(map: TiledMap, layer: TiledLayer, report: Report): Markers {
  const markers: Markers = { start: null, monsters: [], boss: null };
  if (layer.type !== "objectgroup") {
    report("it must be an object layer.", MARKER_LAYER);
    return markers;
  }
  let starts = 0;
  let bosses = 0;
  for (const object of layer.objects ?? []) {
    const type = text(object.type || object.class);
    const label = object.name ? `"${object.name}"` : `number ${object.id ?? "?"}`;
    const tile = { col: Math.floor(object.x / TILE_SIZE), row: Math.floor(object.y / TILE_SIZE) };
    if (!(MARKER_TYPES as readonly string[]).includes(type)) {
      report(`object ${label} has the type "${type}". Set its Class to one of: ${MARKER_TYPES.join(", ")}.`, MARKER_LAYER, tile);
      continue;
    }
    if (!object.point) {
      report(`the ${type} object ${label} is not a point. Delete it and use Insert Point.`, MARKER_LAYER, tile);
      continue;
    }
    if (tile.col < 0 || tile.col >= map.width || tile.row < 0 || tile.row >= map.height) {
      report(`the ${type} object ${label} is outside the map.`, MARKER_LAYER, tile);
      continue;
    }
    if (type === "start") {
      starts++;
      markers.start = tile;
      if (starts > 1) {
        report("a second start. A map has exactly one.", MARKER_LAYER, tile);
      }
      continue;
    }
    const enemy = text(property(object.properties, "enemy"));
    if (!enemy) {
      report(`the ${type} object ${label} has no "enemy" property naming an enemy type.`, MARKER_LAYER, tile);
    }
    const spawn = { ...tile, type: enemy };
    if (type === "monster") {
      markers.monsters.push(spawn);
    } else {
      bosses++;
      markers.boss = spawn;
      if (bosses > 1) {
        report("a second boss. A map has at most one.", MARKER_LAYER, tile);
      }
    }
  }
  if (starts === 0) {
    report('it has no start. Insert a point and set its Class to "start".', MARKER_LAYER);
  }
  return markers;
}

// Props are tile objects, placed by their bottom left corner. Each is moved so the tiles it blocks land on the nearest tiles (Map props, REQ-PROP-6).
function readProps(map: TiledMap, layer: TiledLayer, readTileset: ReadTileset, report: Report): PropPlacement[] {
  if (layer.type !== "objectgroup") {
    report("it must be an object layer.", PROP_LAYER);
    return [];
  }
  if (!layer.objects?.length) {
    return [];
  }
  const kindOf = kindLookup(map, readTileset, report);
  if (!kindOf) {
    return [];
  }
  const props: PropPlacement[] = [];
  for (const object of layer.objects) {
    // A tile object's y is its bottom edge, so the row it stands on is the one just above.
    const near = { col: Math.floor(object.x / TILE_SIZE), row: Math.floor((object.gid === undefined ? object.y : object.y - 1) / TILE_SIZE) };
    if (object.gid === undefined) {
      report('an object here is not a prop. Use Insert Tile with the "props" tileset.', PROP_LAYER, near);
      continue;
    }
    const kind = kindOf((object.gid & GID_MASK) >>> 0);
    if (!PROPS.some((p) => p.id === kind)) {
      report(`unknown prop "${kind}". Use a tile from the "props" tileset: ${PROPS.map((p) => p.id).join(", ")}.`, PROP_LAYER, near);
      continue;
    }
    const def = propDef(kind);
    if ((object.gid & GID_MASK) >>> 0 !== object.gid >>> 0 || object.rotation) {
      report(`the ${kind} is flipped or turned, which the game cannot draw. Undo that.`, PROP_LAYER, near);
      continue;
    }
    if (object.width !== def.width || object.height !== def.height) {
      report(`the ${kind} is resized to ${object.width}x${object.height}. Set it back to ${def.width}x${def.height}.`, PROP_LAYER, near);
      continue;
    }
    const prop = {
      kind,
      col: Math.round((object.x + def.blocksAt.x) / TILE_SIZE),
      row: Math.round((object.y - def.height + def.blocksAt.y) / TILE_SIZE),
    };
    const outside = propTiles(prop).find((t) => t.col < 0 || t.col >= map.width || t.row < 0 || t.row >= map.height);
    if (outside) {
      report(`the ${kind} blocks a tile outside the map. Move it in.`, PROP_LAYER, outside);
      continue;
    }
    props.push(prop);
  }
  return props;
}

// "item:count, item:count". Every bad entry is reported.
function itemList(value: unknown, name: string, report: Report): TrialReward[] {
  const entries: TrialReward[] = [];
  for (const part of text(value).split(",").map((p) => p.trim()).filter(Boolean)) {
    const match = /^([^:]+):\s*(\d+)$/.exec(part);
    if (!match || Number(match[2]) < 1) {
      report(`the map property "${name}" has "${part}". Write each entry as item:count, with a count of at least 1.`);
      continue;
    }
    const item = match[1].trim();
    try {
      itemDef(item, ITEMS);
    } catch (e) {
      report(`the map property "${name}": ${(e as Error).message}`);
      continue;
    }
    entries.push({ item, count: Number(match[2]) });
  }
  return entries;
}

function wholeNumber(value: unknown): number | null {
  const raw = text(value);
  return /^-?\d+$/.test(raw) ? Number(raw) : null;
}

// The checks on tiles, with the layer and tile each problem is at. These are the game's own functions.
function checkPlacements(name: string, map: TiledMap, solids: Solid[], markers: Markers, report: Report): void {
  const { start, monsters, boss } = markers;
  const grid = { cols: map.width, rows: map.height };
  if (start) {
    try {
      validateObstacles(solids, grid, start, name);
    } catch (e) {
      const message = gameMessage(e, name);
      const at = /\((\d+), (\d+)\)/.exec(message);
      const tile = at ? { col: Number(at[1]), row: Number(at[2]) } : undefined;
      const onProp = solids.some((s) => s.col === tile?.col && s.row === tile?.row && PROPS.some((p) => p.id === s.kind));
      // A walled-off tile is open itself, and either layer may be what closes it.
      const eitherLayer = message.includes("cannot be reached") && solids.some((s) => PROPS.some((p) => p.id === s.kind));
      report(message, eitherLayer ? undefined : onProp ? PROP_LAYER : TERRAIN_LAYER, tile);
    }
  }
  const blocked = createBlockedTiles(solids);
  const taken = new Set<string>();
  for (const spawn of boss ? [...monsters, boss] : monsters) {
    // A spawn with no enemy has been reported already.
    if (spawn.type) {
      try {
        // Where a spawn may stand depends on the start; whether its enemy exists does not.
        if (start) {
          validateCreatureSpawns([spawn], grid, start, blocked, name);
        } else {
          findEnemyType(spawn.type);
        }
      } catch (e) {
        report(gameMessage(e, name), MARKER_LAYER, spawn);
      }
    }
    const key = `${spawn.col},${spawn.row}`;
    if (taken.has(key)) {
      report("two creatures share this tile.", MARKER_LAYER, spawn);
    }
    taken.add(key);
  }
}

// True for a layer with nothing on it, which is safe to skip.
function isEmpty(layer: TiledLayer): boolean {
  switch (layer.type) {
    case "tilelayer":
      return Array.isArray(layer.data) && layer.data.every((gid) => gid === 0);
    case "objectgroup":
      return !layer.objects?.length;
    case "imagelayer":
      return !layer.image;
    case "group":
      return (layer.layers ?? []).every(isEmpty);
    default:
      return false;
  }
}

// One map to a Trial and its order, or null when anything was reported.
function importMap(source: TiledFile, readTileset: ReadTileset, errors: string[]): { trial: TrialDef; order: number } | null {
  const before = errors.length;
  const report: Report = (message, layer, tile) => {
    const where = [layer ? `layer "${layer}"` : "", tile ? `tile ${tile.col},${tile.row}` : ""].filter(Boolean).join(", ");
    errors.push(`${source.file}: ${where ? `${where}: ` : ""}${message}`);
  };

  let map: TiledMap;
  try {
    map = JSON.parse(source.text) as TiledMap;
  } catch (e) {
    report(`it is not valid JSON: ${(e as Error).message}`);
    return null;
  }
  if (!map || !Array.isArray(map.layers) || !Number.isInteger(map.width) || !Number.isInteger(map.height)) {
    report("it is not a Tiled map.");
    return null;
  }
  if (map.infinite) {
    report('the map is infinite. In Tiled, open Map > Map Properties and untick "Infinite", then save.');
    return null;
  }
  if (map.orientation && map.orientation !== "orthogonal") {
    report(`the map is ${map.orientation}. Make a new map with Orientation "Orthogonal".`);
    return null;
  }
  if (map.tilewidth !== TILE_SIZE || map.tileheight !== TILE_SIZE) {
    report(`the tile size is ${map.tilewidth}x${map.tileheight}. Set it to ${TILE_SIZE}x${TILE_SIZE} in Map > Map Properties.`);
    return null;
  }

  // A layer the importer does not read would be lost without a word, so one with anything in it is an error.
  for (const layer of map.layers) {
    if (layer.name !== TERRAIN_LAYER && layer.name !== MARKER_LAYER && layer.name !== PROP_LAYER && layer.name !== GROUND_LAYER && !isEmpty(layer)) {
      report(`it is not read. Put terrain on "${TERRAIN_LAYER}", points on "${MARKER_LAYER}", props on "${PROP_LAYER}" and ground on "${GROUND_LAYER}", then delete this layer.`, layer.name);
    }
  }
  const layerNamed = (name: string): TiledLayer | null => {
    const found = map.layers.filter((l) => l.name === name);
    if (found.length !== 1) {
      report(found.length === 0 ? "the map has no layer of this name." : "the map has two layers of this name.", name);
    }
    // Tiled would draw a shifted layer somewhere other than where its tiles and points are read.
    if (found[0]?.offsetx || found[0]?.offsety) {
      report("the layer is shifted. Set its Horizontal and Vertical offset to 0 in the layer's properties.", name);
    }
    return found[0] ?? null;
  };
  const terrainLayer = layerNamed(TERRAIN_LAYER);
  const markerLayer = layerNamed(MARKER_LAYER);
  const propLayer = map.layers.some((l) => l.name === PROP_LAYER) ? layerNamed(PROP_LAYER) : null;
  const props = propLayer ? readProps(map, propLayer, readTileset, report) : [];
  const groundLayer = map.layers.some((l) => l.name === GROUND_LAYER) ? layerNamed(GROUND_LAYER) : null;
  const ground = groundLayer ? readGround(map, groundLayer, report) : [];
  const painted = ground.some((t) => t !== 0);
  const obstacles = terrainLayer ? readTerrain(map, terrainLayer, readTileset, report) : [];
  const markers = markerLayer ? readMarkers(map, markerLayer, report) : { start: null, monsters: [], boss: null };

  const fileName = source.file.replace(/^.*\//, "").replace(/\.tmj$/, "");
  const id = text(property(map.properties, "id")) || fileName;
  const required = (name: string): string => {
    const value = text(property(map.properties, name));
    if (!value) {
      report(`the map property "${name}" is missing. Add it in Map > Map Properties.`);
    }
    return value;
  };
  const name = required("name");
  const description = required("description");
  const goals = required("goals").split(",").map((g) => g.trim()).filter(Boolean);
  for (const goal of goals) {
    if (!(TRIAL_GOAL_TYPES as readonly string[]).includes(goal)) {
      report(`unknown goal "${goal}" in the map property "goals". Use: ${TRIAL_GOAL_TYPES.join(", ")}.`);
    }
  }
  // Optional: `goal:points` with commas, such as `defeat-the-boss:2`. A goal not named pays the default.
  const skillPoints: Partial<Record<TrialGoalType, number>> = {};
  for (const part of text(property(map.properties, "skillPoints")).split(",").map((p) => p.trim()).filter(Boolean)) {
    const [goal = "", amount = "", ...rest] = part.split(":").map((p) => p.trim());
    const points = amount ? wholeNumber(amount) : null;
    if (!goals.includes(goal) || points === null || points < 0 || rest.length > 0 || goal in skillPoints) {
      report(`bad entry "${part}" in the map property "skillPoints". Write goal:points, once for each of the map's goals you want to change, with points 0 or more.`);
    } else {
      skillPoints[goal as TrialGoalType] = points;
    }
  }
  if (property(map.properties, "rewards") === undefined) {
    report('the map property "rewards" is missing. Add it in Map > Map Properties.');
  }
  const rewardItems = itemList(property(map.properties, "rewards"), "rewards", report);
  const order = wholeNumber(property(map.properties, "order"));
  if (order === null) {
    report('the map property "order" must be a whole number.');
  }
  const rawGold = text(property(map.properties, "restockGold"));
  const gold = rawGold ? wholeNumber(rawGold) : 0;
  if (gold === null || gold < 0) {
    report(`the map property "restockGold" must be a whole number of 0 or more, not "${rawGold}".`);
  }
  const restockItems = itemList(property(map.properties, "restockItems"), "restockItems", report);

  // validateTrials checks this too, but only once everything else passes; said here so it arrives with the rest.
  if (goals.includes("defeat-the-boss") && !markers.boss) {
    report('the goal "defeat-the-boss" needs a boss. Insert a point and set its Class to "boss".', MARKER_LAYER);
  }

  const mapName = name.toLowerCase() || fileName;
  checkPlacements(mapName, map, mapSolids({ obstacles, props }), markers, report);
  if (errors.length > before || !markers.start || order === null || gold === null) {
    return null;
  }

  const trial: TrialDef = {
    id,
    name,
    description,
    map: { name: mapName, cols: map.width, rows: map.height, obstacles, ...(props.length > 0 ? { props } : {}), ...(painted ? { ground } : {}), start: markers.start, creatureSpawns: markers.monsters, safe: false },
    ...(markers.boss ? { boss: markers.boss } : {}),
    goals: goals as TrialGoalType[],
    ...(Object.keys(skillPoints).length > 0 ? { skillPoints } : {}),
    rewardItems,
    ...(gold > 0 || restockItems.length > 0 ? { shopRestock: { gold, items: restockItems } } : {}),
  };
  // The whole Trial, by the check the game runs at startup (a boss for "defeat-the-boss", and the rest).
  try {
    validateTrials([trial]);
  } catch (e) {
    report(gameMessage(e, `Trial "${id}"`));
    return null;
  }
  return { trial, order };
}

// Every map. `takenIds` are the hand-written Trials' ids, which an imported one may not reuse.
export function importTiled(files: readonly TiledFile[], readTileset: ReadTileset, takenIds: readonly string[]): ImportResult {
  const errors: string[] = [];
  const owners = new Map<string, string>(takenIds.map((id) => [id, "a Trial in src/config/trials.ts"]));
  const imported: { trial: TrialDef; order: number }[] = [];
  for (const source of files) {
    const result = importMap(source, readTileset, errors);
    if (!result) {
      continue;
    }
    const owner = owners.get(result.trial.id);
    if (owner) {
      errors.push(`${source.file}: the id "${result.trial.id}" is already used by ${owner}. Set another "id" map property.`);
      continue;
    }
    owners.set(result.trial.id, source.file);
    imported.push(result);
  }
  imported.sort((a, b) => a.order - b.order || (a.trial.id < b.trial.id ? -1 : 1));
  return { trials: errors.length > 0 ? [] : imported.map((i) => i.trial), errors };
}

// The text of src/config/trials-imported.ts.
export function renderImportedTrials(trials: readonly TrialDef[]): string {
  const list = (items: readonly unknown[], indent: string): string =>
    items.length === 0 ? "[]" : `[\n${items.map((i) => `${indent}  ${JSON.stringify(i)},\n`).join("")}${indent}]`;
  // One map row to a line.
  const groundRows = (ground: readonly number[], cols: number): string[] =>
    Array.from({ length: ground.length / cols }, (_, row) => `        ${ground.slice(row * cols, (row + 1) * cols).join(", ")},`);
  const entries = trials.map((t) =>
    [
      "  {",
      `    id: ${JSON.stringify(t.id)},`,
      `    name: ${JSON.stringify(t.name)},`,
      `    description: ${JSON.stringify(t.description)},`,
      "    map: {",
      `      name: ${JSON.stringify(t.map.name)},`,
      `      cols: ${t.map.cols},`,
      `      rows: ${t.map.rows},`,
      `      obstacles: ${list(t.map.obstacles, "      ")},`,
      ...(t.map.props ? [`      props: ${list(t.map.props, "      ")},`] : []),
      ...(t.map.ground ? ["      ground: [", ...groundRows(t.map.ground, t.map.cols), "      ],"] : []),
      `      start: ${JSON.stringify(t.map.start)},`,
      `      creatureSpawns: ${list(t.map.creatureSpawns, "      ")},`,
      "      safe: false,",
      "    },",
      ...(t.boss ? [`    boss: ${JSON.stringify(t.boss)},`] : []),
      `    goals: ${JSON.stringify(t.goals)},`,
      ...(t.skillPoints ? [`    skillPoints: ${JSON.stringify(t.skillPoints)},`] : []),
      `    rewardItems: ${JSON.stringify(t.rewardItems)},`,
      ...(t.shopRestock ? [`    shopRestock: ${JSON.stringify(t.shopRestock)},`] : []),
      "  },",
    ].join("\n"),
  );
  return [
    "// GENERATED by `npm run trials:import` from maps/*.tmj. Do not edit: change the map in Tiled and import again.",
    'import type { TrialDef } from "./trials";',
    "",
    `export const IMPORTED_TRIALS: readonly TrialDef[] = ${entries.length === 0 ? "[]" : `[\n${entries.join("\n")}\n]`};`,
    "",
  ].join("\n");
}
