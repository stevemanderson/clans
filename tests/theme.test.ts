// Pins the shared UI theme (UI theme 01): the palette keeps the values the files used before, the panel's rectangles, and that
// no file outside config/theme.ts defines its own font or panel colours. Run with `npm test`. Pure config only, so no Phaser is loaded.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { CHAR_WIDTH_EM, CSS, FONT_FAMILY, PALETTE, PANEL_BEVEL_PX, PANEL_SHADOW_ALPHA, PANEL_SHADOW_PX, panelRects } from "../src/config/theme";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

// REQ-3: the values the files defined before the theme took them over.
check("palette: backdrop, panel, edge, accent, hp, frame keep their values",
  PALETTE.backdrop === 0x0b0d12 && PALETTE.panel === 0x141826 && PALETTE.edge === 0x2c3450 && PALETTE.accent === 0x7fd1ff && PALETTE.hp === 0xd9485f && PALETTE.frame === 0x1a1020);
check("css: text, muted, good, bad, notice, ink keep their values",
  CSS.text === "#e8edf5" && CSS.muted === "#aab4c8" && CSS.good === "#7fd18a" && CSS.bad === "#ff7a6b" && CSS.notice === "#ffd479" && CSS.ink === "#1a1020");
check("font: the pixel font first, monospace as the fallback", FONT_FAMILY === "VT323, monospace");
check("font: a character is 0.6 of the size wide, as monospace was", CHAR_WIDTH_EM === 0.6);

// REQ-4: the panel's rectangles.
{
  const [shadow, edge, fill, top, left, bottom, right] = panelRects(10, 20, 100, 50);
  check("panel: edge is one pixel outside the fill", edge.x === 9 && edge.y === 19 && edge.width === 102 && edge.height === 52);
  check("panel: shadow is the edge's size, shifted down and right", shadow.x === edge.x + PANEL_SHADOW_PX && shadow.y === edge.y + PANEL_SHADOW_PX && shadow.width === edge.width && shadow.alpha < 1);
  check("panel: fill is exactly the rectangle asked for", fill.x === 10 && fill.y === 20 && fill.width === 100 && fill.height === 50 && fill.color === PALETTE.panel);
  const inside = [top, left, bottom, right].every((r) => r.x >= 10 && r.y >= 20 && r.x + r.width <= 110 && r.y + r.height <= 70);
  check("panel: the bevel lies inside the fill, so content does not move", inside);
  check("panel: light bevel on top and left, dark on bottom and right",
    top.color === PALETTE.bevelLight && left.color === PALETTE.bevelLight && bottom.color === PALETTE.bevelDark && right.color === PALETTE.bevelDark
      && top.height === PANEL_BEVEL_PX && left.width === PANEL_BEVEL_PX && bottom.y === 20 + 50 - PANEL_BEVEL_PX && right.x === 10 + 100 - PANEL_BEVEL_PX);
  const see = panelRects(0, 0, 40, 30, 0.85);
  check("panel: a see-through fill makes the shadow and bevel see-through too", see[2].alpha === 0.85 && see[3].alpha === 0.85 && Math.abs(see[0].alpha - PANEL_SHADOW_ALPHA * 0.85) < 1e-9 && see[1].alpha === 1);
}

// REQ-2, REQ-5: no file but the theme defines a font family, a font string or one of the theme's colours.
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : path.endsWith(".ts") ? [path] : [];
  });
}
{
  const root = resolve(process.cwd(), "src");
  const banned = [/"monospace"/, /fontFamily:\s*"/, /const FONT_FAMILY\b/, /0x0b0d12/i, /0x141826/i, /0x2c3450/i, /0x7fd1ff/i, /"#e8edf5"/i, /"#aab4c8"/i, /"#7fd18a"/i, /"#ff7a6b"/i, /"#ffd479"/i, /"#0b0d12"/i];
  const hits: string[] = [];
  for (const file of sources(root)) {
    if (file.endsWith(join("config", "theme.ts")) || file.endsWith(join("state", "enemy-types.ts"))) continue;
    const text = readFileSync(file, "utf8");
    for (const re of banned) {
      if (re.test(text)) hits.push(`${file.slice(root.length + 1)} ${re}`);
    }
  }
  check("no file outside the theme defines a font family or one of its colours", hits.length === 0, hits.join("; "));
}
{
  const html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
  check("index.html: every font is the pixel font with monospace behind it", !/font:[^;]*\bmonospace\b/.test(html.replace(/VT323, monospace/g, "")));
  check("index.html: the font face is declared with its size adjustment", /@font-face[^}]*VT323[^}]*size-adjust: 150%/s.test(html));
  const font = readFileSync(resolve(process.cwd(), "public/fonts/vt323.woff2"));
  const licence = readFileSync(resolve(process.cwd(), "public/fonts/vt323-OFL.txt"), "utf8");
  check("the font file and its licence are in the repo", font.length > 1000 && licence.includes("SIL OPEN FONT LICENSE"));
}

process.exit(failures > 0 ? 1 : 0);
