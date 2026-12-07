// Loads the shipped whelp sheets from public/art/whelp for tests, as the browser loader does (art/loadWhelpSheets.ts), with a small PNG reader
// (8-bit RGBA, not interlaced, which is what the sheets are). Not a test itself.
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { requiredSheets, setMirroredFrames, setWhelpFrames, WhelpFrame } from "../src/state/whelp-sheets";
import { requiredMonsterSheets, setMonsterFrames } from "../src/state/monster-sheets";
import { WHELP_WALK_FRAMES } from "../src/config/whelp-art";

export interface Png {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

export function readPng(path: string): Png {
  const buf = readFileSync(path);
  let pos = 8;
  let width = 0;
  let height = 0;
  const parts: Buffer[] = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("latin1", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0) {
        throw new Error(`${path} is not an 8-bit RGBA PNG without interlacing.`);
      }
    } else if (type === "IDAT") {
      parts.push(Buffer.from(data));
    }
    pos += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * 4;
  const out = new Uint8ClampedArray(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const x = raw[y * (stride + 1) + 1 + i];
      const a = i >= 4 ? out[y * stride + i - 4] : 0;
      const b = y > 0 ? out[(y - 1) * stride + i] : 0;
      const c = i >= 4 && y > 0 ? out[(y - 1) * stride + i - 4] : 0;
      let v = x;
      if (filter === 1) v = x + a;
      else if (filter === 2) v = x + b;
      else if (filter === 3) v = x + Math.floor((a + b) / 2);
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        v = x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      }
      out[y * stride + i] = v & 0xff;
    }
  }
  return { width, height, rgba: out };
}

// Reads every required sheet's frames into the store. Returns the stems it loaded.
export function loadShippedSheets(root = "public/art/whelp"): string[] {
  const stems: string[] = [];
  for (const { stem, size } of requiredSheets()) {
    const json = JSON.parse(readFileSync(`${root}/${stem}.json`, "utf8")) as { frames: { frame: { x: number; y: number } }[] };
    const png = readPng(`${root}/${stem}.png`);
    const frames: WhelpFrame[] = [];
    for (let i = 0; i < json.frames.length; i++) {
      const { x, y } = json.frames[i].frame;
      const rgba = new Uint8ClampedArray(size * size * 4);
      for (let row = 0; row < size; row++) {
        rgba.set(png.rgba.subarray(((y + row) * png.width + x) * 4, ((y + row) * png.width + x + size) * 4), row * size * 4);
      }
      frames.push({ size, rgba });
    }
    setWhelpFrames(stem, frames);
    stems.push(stem);
  }
  setMirroredFrames();
  return stems;
}

// Reads every monster sheet the enemy types name into the store.
export function loadShippedMonsterSheets(root = "public/art/monsters"): string[] {
  const sheets: string[] = [];
  for (const { sheet, size } of requiredMonsterSheets()) {
    const json = JSON.parse(readFileSync(`${root}/${sheet}.json`, "utf8")) as { frames: { frame: { x: number; y: number } }[] };
    const png = readPng(`${root}/${sheet}.png`);
    const frames: WhelpFrame[] = [];
    for (let i = 0; i < WHELP_WALK_FRAMES; i++) {
      const { x, y } = json.frames[i].frame;
      const rgba = new Uint8ClampedArray(size * size * 4);
      for (let row = 0; row < size; row++) {
        rgba.set(png.rgba.subarray(((y + row) * png.width + x) * 4, ((y + row) * png.width + x + size) * 4), row * size * 4);
      }
      frames.push({ size, rgba });
    }
    setMonsterFrames(sheet, frames);
    sheets.push(sheet);
  }
  return sheets;
}
