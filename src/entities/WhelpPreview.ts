import Phaser from "phaser";
import { STAGE_DRAW_SIZE_PX } from "../config/whelp-art";
import { PALETTE } from "../config/theme";
import type { Sex } from "../config/sex";
import { findClan } from "../state/clans";
import { stageForLevel } from "../state/stage";
import { drawingFor, drawSizeFor } from "../state/whelpArt";
import { gearRects, GearLayer, hiddenTags } from "../state/gear";
import { whelpFrame } from "../state/whelp-sheets";
import { frameRects, recolour } from "../state/whelp-recolour";

export interface WhelpLook {
  clanId: string;
  sex: Sex;
  level: number;
  // The player's join colour, the outline.
  outline: number;
}

const FRAME_PX = 1;

export interface WhelpRect {
  x: number;
  y: number;
  w: number;
  h: number;
  color: number;
}

// The rectangles of a whelp's drawing for a drawn box `drawn` pixels wide: the walk-down pose (frame 0) of its sheet, recoloured to the clan and the
// join colour, shrunk or grown to the box (state/whelp-recolour.ts). No Phaser is used, so the lobby preview and the art previewer (preview.html)
// draw from this one place. A clan that is missing, or a sheet that is not loaded, throws. Parts of the drawing whose tags are in `hidden` are left
// out (Inventory preview, REQ-PREVIEW-10).
export function whelpRects(clanId: string, sex: Sex, stageId: string, drawn: number, outline: number, hidden: ReadonlySet<string> = new Set()): WhelpRect[] {
  const clan = findClan(clanId);
  const drawing = drawingFor(sex, stageId);
  const frame = whelpFrame(drawing.id, "down", 0);
  const pixels = recolour(frame.rgba, { body: clan.color, marking: clan.marking, outline });
  for (const [tag, box] of Object.entries(drawing.parts ?? {})) {
    if (hidden.has(tag)) {
      // A box past the canvas edge is cut to the canvas, so it never wraps onto the next row.
      for (let y = Math.max(0, box.y); y < Math.min(frame.size, box.y + box.h); y++) {
        for (let x = Math.max(0, box.x); x < Math.min(frame.size, box.x + box.w); x++) {
          pixels[(y * frame.size + x) * 4 + 3] = 0;
        }
      }
    }
  }
  return frameRects(pixels, frame.size, drawn);
}

// A framed box with a whelp in it (UI theme 02, REQ-5), drawn from the same drawing and colours the game uses, at the stage its level gives, scaled to
// the box. `look` null draws the empty frame. A clan or drawing that is missing leaves the frame empty and throws nothing. `gear` is the worn items'
// layers from state/gear.ts, drawn over the whelp in order (Inventory preview, REQ-PREVIEW-2); none draws the whelp alone, as the lobby does.
export function drawWhelpPreview(g: Phaser.GameObjects.Graphics, x: number, y: number, side: number, look: WhelpLook | null, gear: readonly GearLayer[] = []): void {
  g.fillStyle(PALETTE.edge, 1).fillRect(x, y, side, side);
  g.fillStyle(PALETTE.backdrop, 1).fillRect(x + FRAME_PX, y + FRAME_PX, side - FRAME_PX * 2, side - FRAME_PX * 2);
  if (!look) {
    return;
  }
  try {
    const stageId = stageForLevel(look.level).id;
    const biggest = Math.max(...Object.values(STAGE_DRAW_SIZE_PX));
    const inner = side - FRAME_PX * 2 - 2;
    // A bigger stage fills more of the box, as it is drawn bigger in the game, and the whelp stands on the box's floor.
    const drawn = Math.max(6, Math.round((inner * drawSizeFor(stageId)) / biggest));
    const ox = x + FRAME_PX + 1 + Math.floor((inner - drawn) / 2);
    const oy = y + FRAME_PX + 1 + (inner - drawn);
    const rects = [...whelpRects(look.clanId, look.sex, stageId, drawn, look.outline, hiddenTags(gear)), ...gearRects(gear, stageId, drawn)];
    for (const r of rects) {
      g.fillStyle(r.color, 1).fillRect(ox + r.x, oy + r.y, r.w, r.h);
    }
  } catch {
    // The frame stays empty.
  }
}
