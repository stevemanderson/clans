// Draws the example sheet in art/ (Art previewer, REQ-PREV-9): a small made-up sprite, eight 16 by 16 frames in a row, tagged idle, walk and attack,
// written as an Aseprite-style export (hash frames) with its PNG. It stands in until the designer exports a real sheet. Run: node scripts/make-example-sheet.mjs
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const FRAME = 16;
const COUNT = 8;
const W = FRAME * COUNT;
const H = FRAME;
const px = new Uint8Array(W * H * 4); // RGBA, all transparent

function rect(frame, x, y, w, h, [r, g, b]) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const i = (yy * W + frame * FRAME + xx) * 4;
      px.set([r, g, b, 255], i);
    }
  }
}

const OUTLINE = [0x1b, 0x14, 0x2e];
const BODY = [0x6a, 0xa8, 0xe8];
const BELLY = [0xc4, 0xe0, 0xf8];
const EYE = [0xff, 0xff, 0xff];
const PUPIL = [0x1b, 0x14, 0x2e];
const CLAW = [0xf2, 0xc2, 0x4b];

// One frame: a round body with two feet, standing on the bottom row. `bob` lowers the body, `step` lifts a foot (-1 left, 1 right), `lunge` leans it forward.
function draw(frame, { bob = 0, step = 0, lunge = 0 }) {
  const top = 3 + bob;
  const x = 2 + lunge;
  rect(frame, x, top, 12, 9 - bob, OUTLINE);
  rect(frame, x + 1, top + 1, 10, 7 - bob, BODY);
  rect(frame, x + 3, top + 5 - bob, 6, 2, BELLY);
  rect(frame, x + 2, top + 2, 3, 3, EYE);
  rect(frame, x + 7, top + 2, 3, 3, EYE);
  rect(frame, x + 3 + (lunge > 0 ? 1 : 0), top + 3, 1, 2, PUPIL);
  rect(frame, x + 8 + (lunge > 0 ? 1 : 0), top + 3, 1, 2, PUPIL);
  const footY = 12;
  rect(frame, 4, footY - (step === -1 ? 1 : 0), 3, 4 + (step === -1 ? 1 : 0), OUTLINE);
  rect(frame, 9, footY - (step === 1 ? 1 : 0), 3, 4 + (step === 1 ? 1 : 0), OUTLINE);
  rect(frame, 5, footY + 2 - (step === -1 ? 1 : 0), 1, 2, CLAW);
  rect(frame, 10, footY + 2 - (step === 1 ? 1 : 0), 1, 2, CLAW);
}

draw(0, {});
draw(1, { bob: 1 });
draw(2, { step: -1 });
draw(3, {});
draw(4, { step: 1 });
draw(5, {});
draw(6, { lunge: 1 });
draw(7, { lunge: -1, bob: 1 });

// A minimal PNG writer: 8-bit RGBA, no filter.
function crc32(buf) {
  let c;
  let crc = 0xffffffff;
  for (const byte of buf) {
    c = (crc ^ byte) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
const header = Buffer.alloc(13);
header.writeUInt32BE(W, 0);
header.writeUInt32BE(H, 4);
header.set([8, 6, 0, 0, 0], 8);
const raw = Buffer.alloc((W * 4 + 1) * H);
for (let y = 0; y < H; y++) {
  raw[y * (W * 4 + 1)] = 0;
  Buffer.from(px.buffer, y * W * 4, W * 4).copy(raw, y * (W * 4 + 1) + 1);
}
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", header),
  chunk("IDAT", deflateSync(raw)),
  chunk("IEND", Buffer.alloc(0)),
]);

const durations = [500, 500, 120, 120, 120, 120, 140, 140];
const frames = {};
durations.forEach((duration, i) => {
  frames[`example-sprite ${i}.aseprite`] = {
    frame: { x: i * FRAME, y: 0, w: FRAME, h: FRAME },
    rotated: false,
    trimmed: false,
    spriteSourceSize: { x: 0, y: 0, w: FRAME, h: FRAME },
    sourceSize: { w: FRAME, h: FRAME },
    duration,
  };
});
const json = {
  frames,
  meta: {
    app: "scripts/make-example-sheet.mjs",
    image: "example-sprite.png",
    format: "RGBA8888",
    size: { w: W, h: H },
    scale: "1",
    frameTags: [
      { name: "idle", from: 0, to: 1, direction: "forward" },
      { name: "walk", from: 2, to: 5, direction: "forward" },
      { name: "attack", from: 6, to: 7, direction: "forward" },
    ],
  },
};

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "art");
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "example-sprite.png"), png);
writeFileSync(join(dir, "example-sprite.json"), JSON.stringify(json, null, 2) + "\n");
console.log("Wrote art/example-sprite.png and art/example-sprite.json");
