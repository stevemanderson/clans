// The placeholder tileset image for Tiled (Trials from Tiled, REQ-TILED-8): wall, tree and rock side by side, drawn
// like entities/Obstacles.ts. The PNG is written uncompressed by hand, so every Node version makes the same bytes.
import { TILE_SIZE } from "../config/map";
import { ROCK_BODY, ROCK_SHADOW, ROCK_TOP, TREE_CANOPY, TREE_HIGHLIGHT, TREE_TRUNK, WALL_BASE, WALL_MORTAR } from "../config/obstacle-colours";

const WIDTH = TILE_SIZE * 3;
const HEIGHT = TILE_SIZE;

function draw(): Uint8Array {
  const rgba = new Uint8Array(WIDTH * HEIGHT * 4);
  const dot = (x: number, y: number, colour: number): void => {
    rgba.set([colour >> 16, (colour >> 8) & 0xff, colour & 0xff, 0xff], (y * WIDTH + x) * 4);
  };
  const rect = (x: number, y: number, w: number, h: number, colour: number): void => {
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) dot(x + dx, y + dy, colour);
  };

  // Wall, tile 0.
  rect(0, 0, 16, 16, WALL_BASE);
  for (const [x, y, w, h] of [[0, 5, 16, 1], [0, 11, 16, 1], [8, 0, 1, 5], [4, 6, 1, 5], [12, 6, 1, 5], [8, 12, 1, 4]]) rect(x, y, w, h, WALL_MORTAR);

  // Tree, tile 1: the canopy is a circle of radius 6 centred on (8, 7).
  rect(16 + 7, 11, 2, 5, TREE_TRUNK);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x + 0.5 - 8) ** 2 + (y + 0.5 - 7) ** 2 <= 36) dot(16 + x, y, TREE_CANOPY);
  rect(16 + 5, 4, 2, 2, TREE_HIGHLIGHT);

  // Rock, tile 2.
  rect(32 + 2, 5, 12, 9, ROCK_BODY);
  rect(32 + 3, 4, 10, 1, ROCK_BODY);
  rect(32 + 3, 5, 6, 2, ROCK_TOP);
  rect(32 + 2, 12, 12, 2, ROCK_SHADOW);
  return rgba;
}

function bigEndian(n: number): number[] {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function crc32(bytes: readonly number[]): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: readonly number[]): number[] {
  const body = [...type].map((c) => c.charCodeAt(0)).concat(data);
  return [...bigEndian(data.length), ...body, ...bigEndian(crc32(body))];
}

// A zlib stream of one stored (uncompressed) block, which holds up to 65535 bytes.
function stored(data: readonly number[]): number[] {
  let a = 1;
  let b = 0;
  for (const byte of data) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  const length = data.length;
  return [0x78, 0x01, 0x01, length & 0xff, length >> 8, ~length & 0xff, (~length >> 8) & 0xff, ...data, ...bigEndian(((b << 16) | a) >>> 0)];
}

export function tilesetPng(): Uint8Array {
  const rgba = draw();
  const rows: number[] = [];
  // Each row starts with its filter type, 0 (none).
  for (let y = 0; y < HEIGHT; y++) rows.push(0, ...rgba.subarray(y * WIDTH * 4, (y + 1) * WIDTH * 4));
  return new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    // 8 bits a channel, colour type 6 (RGBA).
    ...chunk("IHDR", [...bigEndian(WIDTH), ...bigEndian(HEIGHT), 8, 6, 0, 0, 0]),
    ...chunk("IDAT", stored(rows)),
    ...chunk("IEND", []),
  ]);
}
