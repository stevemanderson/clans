// The ground a map is drawn on: the floor, the dorm room tints, the front door and ready area, the grid and the border. Shared by the Academy and by a joiner's
// scene (Network play 04b), so a joiner's world looks as the host's does.
import Phaser from "phaser";
import { MAP_BORDER_PX, TILE_SIZE } from "../config/map";
import type { MapDef } from "../config/maps";
import { WHELP_COLORS } from "../config/players";
import { mapSizePx } from "../state/maps";

const GROUND_COLOR = 0x3d5a3a;
const GRID_COLOR = 0x4f7249;
const BOUNDARY_COLOR = 0xe8edf5;
const DOOR_COLOR = 0xd9c25a;
const READY_AREA_COLOR = 0x4caf50;

export function drawMapBase(scene: Phaser.Scene, map: MapDef): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  const { width, height } = mapSizePx(map);

  g.fillStyle(GROUND_COLOR, 1);
  g.fillRect(0, 0, width, height);

  // Each dorm room's floor gets a tint in its owner's join colour, and the front door a marker colour:
  // placeholder floor colours standing in for real Academy art (Academy and Trials 03, scope).
  for (const dorm of map.dorms ?? []) {
    g.fillStyle(WHELP_COLORS[dorm.owner % WHELP_COLORS.length], 0.25);
    for (const tile of dorm.tiles) {
      g.fillRect(tile.col * TILE_SIZE, tile.row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }
  }
  g.fillStyle(DOOR_COLOR, 0.6);
  for (const tile of map.frontDoor ?? []) {
    g.fillRect(tile.col * TILE_SIZE, tile.row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
  }
  g.fillStyle(READY_AREA_COLOR, 0.35);
  for (const tile of map.readyArea ?? []) {
    g.fillRect(tile.col * TILE_SIZE, tile.row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
  }

  // Grid lines are 1px filled rects on whole-pixel positions so they stay sharp.
  g.fillStyle(GRID_COLOR, 1);
  for (let col = 1; col < map.cols; col++) {
    g.fillRect(col * TILE_SIZE, 0, 1, height);
  }
  for (let row = 1; row < map.rows; row++) {
    g.fillRect(0, row * TILE_SIZE, width, 1);
  }

  g.fillStyle(BOUNDARY_COLOR, 1);
  g.fillRect(0, 0, width, MAP_BORDER_PX);
  g.fillRect(0, height - MAP_BORDER_PX, width, MAP_BORDER_PX);
  g.fillRect(0, 0, MAP_BORDER_PX, height);
  g.fillRect(width - MAP_BORDER_PX, 0, MAP_BORDER_PX, height);
  return g;
}
