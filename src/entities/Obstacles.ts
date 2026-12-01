import Phaser from "phaser";
import { TILE_SIZE } from "../config/map";
import { ObstacleKind, ObstaclePlacement } from "../config/training-ground";

// Placeholder art: one 16 by 16 drawing per kind. Swap these drawings to change the look; nothing else depends on them.
const WALL_BASE = 0x6b6f7a;
const WALL_MORTAR = 0x4a4e58;
const TREE_TRUNK = 0x5a3b22;
const TREE_CANOPY = 0x2f6b34;
const TREE_HIGHLIGHT = 0x4f8f4c;
const ROCK_BODY = 0x8a8a8f;
const ROCK_TOP = 0xa9a9af;
const ROCK_SHADOW = 0x55555a;
const BED_FRAME = 0x6b4423;
const BED_SHEET = 0xd7dce6;
const BED_PILLOW = 0xf4f1e6;
const CHEST_BODY = 0x7a5230;
const CHEST_LID = 0x976a3d;
const CHEST_BAND = 0x4a4e58;
const CHEST_LOCK = 0xd4b84a;
const SHOPKEEPER_ROBE = 0x2f6f6a;
const SHOPKEEPER_SKIN = 0xe0b48a;
const SHOPKEEPER_HAT = 0x8a3b2e;
const SHOPKEEPER_COIN = 0xf2d14a;

// Above the ground (depth 0), below the whelp (depth 10).
const OBSTACLE_DEPTH = 5;

// Draws each obstacle at its tile. The rules live in state/obstacles.ts; this only shows them.
export class Obstacles {
  // Every obstacle image. The HUD camera must ignore these (see AcademyScene).
  readonly objects: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene, placements: readonly ObstaclePlacement[]) {
    for (const p of placements) {
      ensureTexture(scene, p.kind);
      // Centre of the tile. Whole-pixel positions keep the art crisp.
      const image = scene.add
        .image(p.col * TILE_SIZE + TILE_SIZE / 2, p.row * TILE_SIZE + TILE_SIZE / 2, textureKey(p.kind))
        .setDepth(OBSTACLE_DEPTH);
      this.objects.push(image);
    }
  }
}

function textureKey(kind: ObstacleKind): string {
  return `obstacle-${kind}`;
}

function ensureTexture(scene: Phaser.Scene, kind: ObstacleKind): void {
  const key = textureKey(kind);
  if (scene.textures.exists(key)) {
    return;
  }

  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  switch (kind) {
    case "wall":
      drawWall(g);
      break;
    case "tree":
      drawTree(g);
      break;
    case "rock":
      drawRock(g);
      break;
    case "bed":
      drawBed(g);
      break;
    case "chest":
      drawChest(g);
      break;
    case "shopkeeper":
      drawShopkeeper(g);
      break;
  }
  g.generateTexture(key, TILE_SIZE, TILE_SIZE);
  g.destroy();
}

// Brick courses with staggered joints.
function drawWall(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(WALL_BASE, 1);
  g.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
  g.fillStyle(WALL_MORTAR, 1);
  g.fillRect(0, 5, TILE_SIZE, 1);
  g.fillRect(0, 11, TILE_SIZE, 1);
  g.fillRect(8, 0, 1, 5);
  g.fillRect(4, 6, 1, 5);
  g.fillRect(12, 6, 1, 5);
  g.fillRect(8, 12, 1, 4);
}

// A trunk under a round canopy with a highlight.
function drawTree(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(TREE_TRUNK, 1);
  g.fillRect(7, 11, 2, 5);
  g.fillStyle(TREE_CANOPY, 1);
  g.fillCircle(8, 7, 6);
  g.fillStyle(TREE_HIGHLIGHT, 1);
  g.fillRect(5, 4, 2, 2);
}

// A grey lump with a lit top edge and a shadow along the base.
function drawRock(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(ROCK_BODY, 1);
  g.fillRect(2, 5, 12, 9);
  g.fillRect(3, 4, 10, 1);
  g.fillStyle(ROCK_TOP, 1);
  g.fillRect(3, 5, 6, 2);
  g.fillStyle(ROCK_SHADOW, 1);
  g.fillRect(2, 12, 12, 2);
}

// A low frame with a sheet and a pillow at the head (Academy and Trials 04, placeholder art).
function drawBed(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(BED_FRAME, 1);
  g.fillRect(1, 2, 14, 12);
  g.fillStyle(BED_SHEET, 1);
  g.fillRect(2, 6, 12, 7);
  g.fillStyle(BED_PILLOW, 1);
  g.fillRect(2, 3, 12, 3);
}

// A banded wooden box with a lid line and a lock (Academy and Trials 05, placeholder art).
function drawChest(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(CHEST_BODY, 1);
  g.fillRect(1, 4, 14, 10);
  g.fillStyle(CHEST_LID, 1);
  g.fillRect(1, 4, 14, 3);
  g.fillStyle(CHEST_BAND, 1);
  g.fillRect(1, 7, 14, 1);
  g.fillRect(6, 4, 1, 10);
  g.fillRect(9, 4, 1, 10);
  g.fillStyle(CHEST_LOCK, 1);
  g.fillRect(7, 7, 2, 3);
}

// The shopkeeper (Shop 02, REQ-104): a placeholder figure in a robe and hat, holding a coin.
function drawShopkeeper(g: Phaser.GameObjects.Graphics): void {
  g.fillStyle(SHOPKEEPER_ROBE, 1);
  g.fillRect(4, 8, 8, 8);
  g.fillStyle(SHOPKEEPER_SKIN, 1);
  g.fillCircle(8, 6, 3);
  g.fillStyle(SHOPKEEPER_HAT, 1);
  g.fillRect(4, 1, 8, 2);
  g.fillRect(5, 0, 6, 2);
  g.fillStyle(SHOPKEEPER_COIN, 1);
  g.fillCircle(12, 11, 2);
}
