import Phaser from "phaser";
import { STAGE_DRAW_SIZE_PX } from "../config/whelp-art";
import { PALETTE } from "../config/theme";
import type { Sex } from "../config/sex";
import { findClan } from "../state/clans";
import { stageForLevel } from "../state/stage";
import { drawingFor, drawSizeFor, partRects } from "../state/whelpArt";

export interface WhelpLook {
  clanId: string;
  sex: Sex;
  level: number;
  // The player's join colour, the outline.
  outline: number;
}

const EYE_COLOR = 0xffffff;
const FRAME_PX = 1;

export interface WhelpRect {
  x: number;
  y: number;
  w: number;
  h: number;
  color: number;
}

// The rectangles of a whelp's drawing in order, for a drawn box `drawn` pixels wide: every part's outline in the join colour first, then the parts
// in the clan's colours. No Phaser is used, so the lobby preview and the art previewer (preview.html) draw from this one place. A clan that is
// missing throws.
export function whelpRects(clanId: string, sex: Sex, stageId: string, drawn: number, outline: number): WhelpRect[] {
  const clan = findClan(clanId);
  const parts = partRects(drawingFor(sex, stageId), drawn);
  const fill: Record<string, number> = { body: clan.color, marking: clan.marking, eye: EYE_COLOR };
  return [
    ...parts.map((p) => ({ x: p.x - 1, y: p.y - 1, w: p.w + 2, h: p.h + 2, color: outline })),
    ...parts.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, color: fill[p.role] })),
  ];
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
