// Draws the stand-in gear sheets for `example-cap` (Inventory preview, REQ-PREVIEW-8) into public/art/gear: for each stage and direction, a simple cap
// placed on the top of the whelp's own head in every frame, with the frame size, tags and frame count of the whelp's sheet. It stands in until the
// designer draws real gear. Run: node scripts/make-gear-sheets.mjs
import { deflateSync, inflateSync } from "node:zlib";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "art");
const STAGES = { welp: 32, fledgling: 48, integrum: 64 };
const DIRECTIONS = ["down", "up", "left", "right"];
// Drawings whose walk right is their walk left mirrored (src/config/whelp-art.ts).
const MIRROR_RIGHT = ["welp"];
const CAP = [0xa0, 0x70, 0x3a, 255];
const BAND = [0x5a, 0x3a, 0x1c, 255];

// Reads an 8-bit RGBA PNG without interlacing, which the whelp sheets are.
function readPng(path) {
  const buf = readFileSync(path);
  let pos = 8;
  let width = 0;
  let height = 0;
  const parts = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("latin1", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      [width, height] = [data.readUInt32BE(0), data.readUInt32BE(4)];
      if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0) throw new Error(`${path} is not an 8-bit RGBA PNG without interlacing.`);
    }
    if (type === "IDAT") parts.push(data);
    pos += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * 4;
  const out = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? out[y * stride + x - 4] : 0;
      const b = y > 0 ? out[(y - 1) * stride + x] : 0;
      const c = x >= 4 && y > 0 ? out[(y - 1) * stride + x - 4] : 0;
      const p = a + b - c;
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
      const add = [0, a, b, (a + b) >> 1, paeth][filter];
      out[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + add) & 0xff;
    }
  }
  return { width, height, rgba: out };
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (const byte of buf) {
    let c = (crc ^ byte) & 0xff;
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
function writePng(path, width, height, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  writeFileSync(path, Buffer.concat([signature, chunk("IHDR", header), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}

mkdirSync(join(root, "gear"), { recursive: true });
for (const [stage, size] of Object.entries(STAGES)) {
  for (const direction of DIRECTIONS) {
    const mirrored = direction === "right" && MIRROR_RIGHT.includes(stage);
    const whelp = `${stage}-walk-${mirrored ? "left" : direction}`;
    const json = JSON.parse(readFileSync(join(root, "whelp", `${whelp}.json`), "utf8"));
    const sheet = readPng(join(root, "whelp", `${whelp}.png`));
    const out = Buffer.alloc(sheet.rgba.length);
    for (const { frame } of json.frames) {
      const opaque = (x, y) => sheet.rgba[((frame.y + y) * sheet.width + frame.x + (mirrored ? size - 1 - x : x)) * 4 + 3] >= 128;
      let top = 0;
      while (top < size - 1 && !Array.from({ length: size }, (_, x) => opaque(x, top)).some(Boolean)) top++;
      // The head's width is taken from the few rows under its top.
      const capH = Math.max(2, Math.round(size / 8));
      const xs = [];
      for (let y = top; y < top + capH; y++) for (let x = 0; x < size; x++) if (opaque(x, y)) xs.push(x);
      const left = Math.min(...xs);
      const right = Math.max(...xs);
      for (let y = top; y < top + capH; y++) {
        const colour = y === top + capH - 1 ? BAND : CAP;
        for (let x = left; x <= right; x++) out.set(colour, ((frame.y + y) * sheet.width + frame.x + x) * 4);
      }
    }
    const stem = `example-cap-${stage}-walk-${direction}`;
    writePng(join(root, "gear", `${stem}.png`), sheet.width, sheet.height, out);
    const frameTags = json.meta.frameTags.map((t) => (mirrored && t.name === "walk_left" ? { ...t, name: "walk_right" } : t));
    const meta = { ...json.meta, app: "scripts/make-gear-sheets.mjs", image: `${stem}.png`, frameTags };
    const frames = json.frames.map((f, i) => ({ ...f, filename: `${stem} ${i}.aseprite` }));
    writeFileSync(join(root, "gear", `${stem}.json`), JSON.stringify({ frames, meta }, null, 1) + "\n");
  }
}
console.log("Wrote the example-cap sheets to public/art/gear");
