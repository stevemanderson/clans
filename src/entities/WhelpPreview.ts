import Phaser from "phaser";
import { STAGE_DRAW_SIZE_PX } from "../config/whelp-art";
import { PALETTE } from "../config/theme";
import type { Sex } from "../config/sex";
import { findClan } from "../state/clans";
import { stageForLevel } from "../state/stage";
import { drawingFor, drawSizeFor } from "../state/whelpArt";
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
// draw from this one place. A clan that is missing, or a sheet that is not loaded, throws.
export function whelpRects(clanId: string, sex: Sex, stageId: string, drawn: number, outline: number): WhelpRect[] {
  const clan = findClan(clanId);
  const frame = whelpFrame(drawingFor(sex, stageId).id, "down", 0);
  const pixels = recolour(frame.rgba, { body: clan.color, marking: clan.marking, outline });
  return frameRects(pixels, frame.size, drawn);
}

// A framed box with a whelp in it (UI theme 02, REQ-5), drawn from the same drawing and colours the game uses, at the stage its level gives, scaled to
// the box. `look` null draws the empty frame. A clan or drawing that is missing leaves the frame empty and throws nothing.
export function drawWhelpPreview(g: Phaser.GameObjects.Graphics, x: number, y: number, side: number, look: WhelpLook | null): void {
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
    for (const r of whelpRects(look.clanId, look.sex, stageId, drawn, look.outline)) {
      g.fillStyle(r.color, 1).fillRect(ox + r.x, oy + r.y, r.w, r.h);
    }
  } catch {
    // The frame stays empty.
  }
}
