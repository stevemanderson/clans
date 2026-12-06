/// <reference types="vite/client" />
// The art previewer page (Art previewer PRD). Started with `npm run art:preview`; preview.html is not in the production build, because nothing the game
// loads imports this file. Plain canvas and DOM: the game's own drawing code is reused through its pure parts (whelpRects, portraitFor), not through Phaser.
import { PALETTE } from "../config/theme";
import { CLANS } from "../config/clans";
import { CREATURE_SIZE } from "../config/creature";
import { TILE_SIZE } from "../config/map";
import { WHELP_COLORS } from "../config/players";
import { WHELP_SIZE } from "../config/whelp";
import { drawSizeFor } from "../state/whelpArt";
import { whelpRects } from "../entities/WhelpPreview";
import { loadWhelpSheets } from "../art/loadWhelpSheets";
import { loadMonsterSheets } from "../art/loadMonsterSheets";
import { portraitFor } from "../state/portrait";
import { hitboxOf } from "../state/enemy-types";
import { STAGES } from "../config/stages";
import { checkSheet, sheetInfo } from "../state/art-check";
import { tagSequence } from "../state/art-sheet";
import { isZoom, listSubjects, SheetFile, Subject, ZOOM_MAX, ZOOM_MIN } from "../state/art-subjects";

const GRASS = 0x3d5a3a; // The Academy's ground (scenes/AcademyScene.ts).
const BACKGROUNDS: Record<string, number> = { dark: PALETTE.backdrop, light: 0xd8dde8, grass: GRASS };
const css = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

// Sheets under art/: the JSON text, and the PNG beside it by name. With no art/ folder both are empty and only the placeholders are listed.
const jsons = import.meta.glob("/art/**/*.json", { eager: true, query: "?raw", import: "default" }) as Record<string, string>;
const pngs = import.meta.glob("/art/**/*.png", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const files: SheetFile[] = Object.entries(jsons).map(([path, json]) => ({ path, json, pngUrl: pngs[path.replace(/\.json$/, ".png")] ?? null }));
const subjects = listSubjects(files);

const state = {
  subject: subjects[0],
  clan: CLANS[0].id,
  join: 0,
  zoom: 4,
  bg: "grass",
  guides: { grid: true, tile: true, hitbox: true, anchor: true },
  tag: "",
  loop: true,
  playing: true,
  // Position in the tag's sequence, and when it started showing.
  position: 0,
  shownAt: 0,
};

const side = document.getElementById("side") as HTMLDivElement;
const canvas = document.getElementById("stage") as HTMLCanvasElement;
const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
const images = new Map<string, HTMLImageElement>();

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}

function select(label: string, options: [string, string][], value: string, onChange: (v: string) => void): HTMLElement {
  const s = el("select");
  for (const [v, text] of options) {
    s.append(el("option", { value: v, textContent: text, selected: v === value }));
  }
  s.onchange = () => onChange(s.value);
  return el("div", {}, el("label", { textContent: label }), s);
}

function build(): void {
  side.replaceChildren(el("h1", { textContent: "Art previewer" }));
  side.append(select("Subject", subjects.map((s) => [s.id, s.label]), state.subject.id, (v) => {
    state.subject = subjects.find((s) => s.id === v) ?? subjects[0];
    state.tag = "";
    state.position = 0;
    state.shownAt = performance.now();
    build();
    draw();
  }));
  side.append(select("Clan", CLANS.map((c) => [c.id, c.name]), state.clan, (v) => { state.clan = v; draw(); }));
  side.append(select("Join colour", WHELP_COLORS.map((c, i) => [String(i), `Player ${i + 1} (${css(c)})`]), String(state.join), (v) => { state.join = Number(v); draw(); }));
  side.append(select("Background", Object.keys(BACKGROUNDS).map((k) => [k, k]), state.bg, (v) => { state.bg = v; draw(); }));

  const range = el("input", { type: "range", min: String(ZOOM_MIN), max: String(ZOOM_MAX), step: "1", value: String(state.zoom) });
  const zoomLabel = el("label", { textContent: `Zoom ${state.zoom}x` });
  range.oninput = () => {
    const z = Number(range.value);
    if (isZoom(z)) {
      state.zoom = z;
      zoomLabel.textContent = `Zoom ${z}x`;
      draw();
    }
  };
  side.append(el("div", {}, zoomLabel, range));

  side.append(el("label", { textContent: "Guides" }));
  const names: Record<string, string> = { grid: "Pixel grid", tile: "16 px tile", hitbox: "Hitbox", anchor: "Anchor (bottom centre)" };
  for (const key of Object.keys(state.guides) as (keyof typeof state.guides)[]) {
    const box = el("input", { type: "checkbox", checked: state.guides[key] });
    box.onchange = () => { state.guides[key] = box.checked; draw(); };
    side.append(el("label", { className: "check" }, box, ` ${names[key]}`));
  }

  const s = state.subject;
  const info = el("div", { id: "info" });
  if (s.kind === "sheet") {
    if (s.error || !s.sheet) {
      info.append(el("div", { className: "error", textContent: s.error ?? "This sheet did not load." }));
    } else {
      const sheet = s.sheet;
      const tags = sheet.tags.map((t) => t.name);
      if (tags.length > 0) {
        if (!tags.includes(state.tag)) state.tag = tags[0];
        side.append(select("Tag", tags.map((t) => [t, t]), state.tag, (v) => { state.tag = v; state.position = 0; state.shownAt = performance.now(); draw(); }));
      }
      const loop = el("input", { type: "checkbox", checked: state.loop });
      loop.onchange = () => { state.loop = loop.checked; };
      side.append(el("label", { className: "check" }, loop, " Loop"));
      const row = el("div", { className: "row" });
      const btn = (text: string, fn: () => void) => row.append(el("button", { textContent: text, onclick: fn }));
      btn("Pause / play", () => {
        state.playing = !state.playing;
        if (state.playing && !state.loop && state.position === sequence().length - 1) state.position = 0;
        state.shownAt = performance.now();
        draw();
      });
      btn("◀ Step", () => step(-1));
      btn("Step ▶", () => step(1));
      side.append(row);
      const i = sheetInfo(sheet);
      info.append(el("div", { textContent: `Frame size ${i.width} by ${i.height}, ${i.frameCount} frames.` }), el("div", { id: "frameno" }));
      const warnings = checkSheet(sheet);
      info.append(...(warnings.length === 0 ? [el("div", { textContent: "No warnings." })] : warnings.map((w) => el("div", { className: "warn", textContent: `Warning: ${w}` }))));
    }
  } else if (s.kind === "whelp") {
    const drawn = drawSizeFor(s.stageId);
    info.append(el("div", { textContent: `Drawn ${drawn} by ${drawn}. Hitbox ${WHELP_SIZE} by ${WHELP_SIZE}.${s.fallback ? " The male drawing stands in." : ""}` }));
  } else if (s.kind === "monster") {
    const drawn = s.type.art?.size ?? CREATURE_SIZE;
    info.append(el("div", { textContent: `Drawn ${drawn} by ${drawn}. Hitbox ${hitboxOf(s.type)} by ${hitboxOf(s.type)}.` }));
  }
  side.append(info);
}

// The frames of the chosen tag (or all frames when the sheet has no tags) as indexes into the sheet.
function sequence(): number[] {
  const s = state.subject;
  if (s.kind !== "sheet" || !s.sheet) return [];
  const tag = s.sheet.tags.find((t) => t.name === state.tag);
  return tag ? tagSequence(s.sheet, tag) : s.sheet.frames.map((_, i) => i);
}

function step(by: number): void {
  const seq = sequence();
  if (seq.length === 0) return;
  state.playing = false;
  state.position = (state.position + by + seq.length) % seq.length;
  draw();
}

// What is drawn: a list of "figures", each placed with its anchor (bottom centre) on the ground line.
interface Figure {
  width: number;
  height: number;
  // Game pixels, where the hitbox is, as a size (0 for none).
  hitbox: number;
  // True when the hitbox is at the centre of the drawing (a monster with art), not on the ground line.
  hitboxCentred?: boolean;
  paint: (x: number, y: number) => void; // x, y: the figure's top-left, in game pixels
}

function rectPx(x: number, y: number, w: number, h: number, color: number): void {
  ctx.fillStyle = css(color);
  ctx.fillRect(x * state.zoom, y * state.zoom, w * state.zoom, h * state.zoom);
}

function figuresFor(s: Subject): Figure[] {
  if (s.kind === "whelp" || s.kind === "stages") {
    const stageIds = s.kind === "whelp" ? [s.stageId] : STAGES.map((st) => st.id);
    return stageIds.map((stageId) => {
      const size = drawSizeFor(stageId);
      return {
        width: size,
        height: size,
        hitbox: WHELP_SIZE,
        hitboxCentred: true,
        paint: (x, y) => {
          for (const r of whelpRects(state.clan, s.sex, stageId, size, WHELP_COLORS[state.join])) rectPx(x + r.x, y + r.y, r.w, r.h, r.color);
        },
      };
    });
  }
  if (s.kind === "monster") {
    return [{
      width: s.type.art?.size ?? CREATURE_SIZE,
      height: s.type.art?.size ?? CREATURE_SIZE,
      hitbox: hitboxOf(s.type),
      hitboxCentred: s.type.art !== undefined,
      paint: (x, y) => {
        // The Bestiary's own drawing, at its own size in a cell with a two-pixel margin.
        const drawn = s.type.art?.size ?? CREATURE_SIZE;
        const p = portraitFor(s.type, new Set([s.type.id]), { width: drawn + 4, height: drawn + 4 });
        const margin = 2;
        for (const r of p.rects) rectPx(x + r.x / p.scale - margin, y + r.y / p.scale - margin, r.width / p.scale, r.height / p.scale, r.color);
      },
    }];
  }
  if (s.sheet && s.pngUrl) {
    const seq = sequence();
    const frame = s.sheet.frames[seq[state.position] ?? 0];
    const img = images.get(s.pngUrl);
    return [{
      width: frame.w,
      height: frame.h,
      hitbox: 0,
      paint: (x, y) => {
        if (img?.complete && img.naturalWidth > 0) ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h, x * state.zoom, y * state.zoom, frame.w * state.zoom, frame.h * state.zoom);
      },
    }];
  }
  return [];
}

function draw(): void {
  const figures = figuresFor(state.subject);
  // The ground line is one tile above the bottom; each figure gets a cell a whole number of tiles wide, at least 2 tiles, so its tile outline fits.
  const cells = figures.map((f) => Math.max(2, Math.ceil((f.width + 4) / TILE_SIZE)) * TILE_SIZE);
  const widthPx = Math.max(cells.reduce((a, b) => a + b, 0), TILE_SIZE * 4);
  const tallest = Math.max(0, ...figures.map((f) => f.height));
  const heightPx = (Math.ceil((tallest + 4) / TILE_SIZE) + 1) * TILE_SIZE;
  const ground = heightPx - TILE_SIZE;
  const z = state.zoom;
  canvas.width = widthPx * z;
  canvas.height = heightPx * z;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = css(BACKGROUNDS[state.bg]);
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (state.guides.grid && z >= 2) {
    ctx.fillStyle = "rgba(128,128,128,0.25)";
    for (let x = 0; x <= widthPx; x++) ctx.fillRect(x * z, 0, 1, canvas.height);
    for (let y = 0; y <= heightPx; y++) ctx.fillRect(0, y * z, canvas.width, 1);
  }
  let left = 0;
  figures.forEach((f, i) => {
    const cx = left + cells[i] / 2;
    f.paint(Math.floor(cx - f.width / 2), ground - f.height);
    ctx.lineWidth = 1;
    if (state.guides.tile) {
      ctx.strokeStyle = "#7fd1ff";
      ctx.strokeRect(Math.round((cx - TILE_SIZE / 2) * z) + 0.5, Math.round((ground - TILE_SIZE) * z) + 0.5, TILE_SIZE * z - 1, TILE_SIZE * z - 1);
    }
    if (state.guides.hitbox && f.hitbox > 0) {
      ctx.strokeStyle = "#d9485f";
      ctx.strokeRect(Math.round((cx - f.hitbox / 2) * z) + 0.5, Math.round((f.hitboxCentred ? ground - f.height / 2 - f.hitbox / 2 : ground - f.hitbox) * z) + 0.5, f.hitbox * z - 1, f.hitbox * z - 1);
    }
    if (state.guides.anchor) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx * z - 3, ground * z - 3, 7, 7);
      ctx.fillStyle = "#d9485f";
      ctx.fillRect(cx * z - 2, ground * z - 2, 5, 5);
    }
    left += cells[i];
  });
  const frameNo = document.getElementById("frameno");
  const seq = sequence();
  if (frameNo && seq.length > 0) {
    frameNo.textContent = `Frame ${seq[state.position]} (${state.position + 1} of ${seq.length})${state.playing ? "" : ", paused"}`;
  }
}

// Plays the tag with the file's durations. Only redraws when the frame changes, so it costs nothing while a still subject is shown.
function tick(now: number): void {
  const s = state.subject;
  if (s.kind === "sheet" && s.sheet && state.playing) {
    const seq = sequence();
    if (seq.length === 0) {
      requestAnimationFrame(tick);
      return;
    }
    const sheet = s.sheet;
    const frameMs = Math.max(1, sheet.frames[seq[state.position]]?.duration ?? 100);
    if (now - state.shownAt >= frameMs) {
      const next = state.position + 1;
      if (next < seq.length || state.loop) {
        state.position = next % seq.length;
        state.shownAt = now;
        draw();
      } else {
        // A tag that does not loop holds its last frame, and the page reads as paused.
        state.playing = false;
        draw();
      }
    }
  }
  requestAnimationFrame(tick);
}

// Load each sheet's PNG, then draw.
let waiting = 0;
for (const s of subjects) {
  if (s.kind === "sheet" && s.pngUrl && !images.has(s.pngUrl)) {
    const img = new Image();
    waiting++;
    img.onload = img.onerror = () => { if (--waiting === 0) draw(); };
    img.src = s.pngUrl;
    images.set(s.pngUrl, img);
  }
}
// The whelp is drawn from the game's own sheets (public/art/whelp), so they load before the page draws anything.
Promise.all([loadWhelpSheets(import.meta.env.BASE_URL), loadMonsterSheets(import.meta.env.BASE_URL)])
  .then(() => {
    build();
    draw();
    state.shownAt = performance.now();
    requestAnimationFrame(tick);
  })
  .catch((error: unknown) => {
    document.body.textContent = error instanceof Error ? error.message : String(error);
  });
