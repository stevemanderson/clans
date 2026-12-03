import Phaser from "phaser";
import { HudModel, HudSlot, hudModel, isCompactSlot } from "../state/hud";
import { WhelpStats } from "../state/whelpStats";
import { EFFECT_COLORS } from "../config/effects";
import type { ActiveEffects } from "../state/effects";
import { CHAR_WIDTH_EM as THEME_CHAR_WIDTH_EM, CSS, FONT_FAMILY, PALETTE } from "../config/theme";

const STRIP_COLOR = PALETTE.panel;
const STRIP_EDGE_COLOR = PALETTE.edge;
const TRACK_COLOR = PALETTE.backdrop;
const HP_COLOR = PALETTE.hp;
const XP_COLOR = PALETTE.accent;
// Placeholder portrait: a coloured square in the whelp's body colour, until real art exists. It carries the device slot number.
const PORTRAIT_FRAME_COLOR = PALETTE.frame;
const TEXT_COLOR = CSS.text;
const SLOT_TEXT_COLOR = CSS.ink;
// A character is 0.6 of the font size wide (config/theme.ts), with a margin, so this sizes text to fit its column.
const CHAR_WIDTH_EM = THEME_CHAR_WIDTH_EM + 0.02;
// The ready mark (Academy and Trials 06, REQ-80): a placeholder badge in the strip's corner, the word READY.
const READY_LABEL = "READY";
const READY_BG_COLOR = 0x4caf50;
const READY_TEXT_COLOR = "#0b140b";
// The skill cooldown text (Clan skills 01, REQ-140).
const SKILL_TEXT_COLOR = "#ffb347";
// Space between the effect icons, and between them and the READY badge (Status effects 02).
const EFFECT_ICON_GAP_PX = 2;
// The stage notice (Growth stages, REQ-6): shown on the strip for this long, in the colour of the scene's save notice.
const NOTICE_MS = 4000;
const NOTICE_TEXT_COLOR = CSS.notice;

// One whelp's status strip (PRD 04, REQ-34): device slot number, HP bar and numbers, level and XP bar.
// Each joined whelp has one. The strips share the bottom band, each in its own slot (`layout`).
// Its objects are drawn by the HUD camera at screen scale (see AcademyScene), so the strip is fixed to the screen. Add future readouts in `redraw`.
export class HudStrip {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly slotNumber: number;
  // The whelp's colour (same-screen-multiplayer-04, REQ-53), so the portrait matches the whelp on the map.
  private readonly portraitColor: number;
  private readonly slotText: Phaser.GameObjects.Text;
  private readonly hpText: Phaser.GameObjects.Text;
  private readonly levelXpText: Phaser.GameObjects.Text;
  private readonly readyText: Phaser.GameObjects.Text;
  // The skill's cooldown, in the strip's bottom-right corner (Clan skills 01, REQ-140). Empty when the skill is ready.
  private readonly skillText: Phaser.GameObjects.Text;
  // The stage notice, across the top of the strip until its time is up.
  private readonly noticeText: Phaser.GameObjects.Text;
  private readonly scene: Phaser.Scene;
  private noticeUntilMs = 0;
  private slot: HudSlot = { x: 0, width: 0 };
  private top = 0;
  private height = 0;
  private compact = false;
  private ready = false;
  private effects: ActiveEffects = {};
  private skillCooldownSec = 0;
  private model: HudModel | null = null;
  private stats: WhelpStats | null = null;

  constructor(scene: Phaser.Scene, slotNumber: number, portraitColor: number) {
    this.scene = scene;
    this.slotNumber = slotNumber;
    this.portraitColor = portraitColor;
    this.graphics = scene.add.graphics().setDepth(0);
    this.slotText = scene.add.text(0, 0, String(slotNumber), { fontFamily: FONT_FAMILY, color: SLOT_TEXT_COLOR }).setOrigin(0.5).setDepth(1);
    this.hpText = scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: TEXT_COLOR }).setDepth(1);
    this.levelXpText = scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: TEXT_COLOR }).setDepth(1);
    this.readyText = scene.add
      .text(0, 0, READY_LABEL, { fontFamily: FONT_FAMILY, color: READY_TEXT_COLOR })
      .setOrigin(1, 0)
      .setDepth(2)
      .setVisible(false);
    this.skillText = scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: SKILL_TEXT_COLOR }).setOrigin(1, 1).setDepth(2).setVisible(false);
    this.noticeText = scene.add
      .text(0, 0, "", { fontFamily: FONT_FAMILY, color: NOTICE_TEXT_COLOR, backgroundColor: CSS.backdrop })
      .setOrigin(0.5, 0)
      .setDepth(3)
      .setVisible(false);
    this.objects = [this.graphics, this.slotText, this.hpText, this.levelXpText, this.readyText, this.skillText, this.noticeText];
  }

  // Places the strip in its slot of the band, for the current screen size. Called on create, on resize and when a whelp joins.
  layout(slot: HudSlot, top: number, height: number): void {
    this.slot = slot;
    this.top = top;
    this.height = height;
    const compact = isCompactSlot(slot.width);
    if (compact !== this.compact) {
      // The text format depends on the slot width, so rebuild the values now rather than leave the old format up for a frame.
      this.compact = compact;
      if (this.stats) {
        this.model = hudModel(this.stats, compact, this.ready, this.effects, this.skillCooldownSec);
      }
    }
    this.redraw();
  }

  // Shows the whelp's values for this frame, including whether it stands in the ready area (REQ-80) and the effects on it
  // (Status effects 02, REQ-118). Redraws only when a value changed.
  update(stats: WhelpStats, ready: boolean, effects: ActiveEffects = {}, skillCooldownSec = 0): void {
    this.stats = stats;
    if (this.noticeText.visible && this.scene.time.now >= this.noticeUntilMs) {
      this.noticeText.setVisible(false);
    }
    this.ready = ready;
    this.effects = effects;
    this.skillCooldownSec = skillCooldownSec;
    const next = hudModel(stats, this.compact, ready, effects, skillCooldownSec);
    if (this.model && sameModel(this.model, next)) {
      return;
    }
    this.model = next;
    this.redraw();
  }

  // Shows a notice across the top of this whelp's strip for a few seconds (Growth stages, REQ-6).
  showNotice(message: string): void {
    this.noticeText.setText(message);
    this.noticeUntilMs = this.scene.time.now + NOTICE_MS;
    this.redraw();
  }

  private redraw(): void {
    const m = this.model;
    const { x, width } = this.slot;
    if (!m || width <= 0 || this.height <= 0) {
      return;
    }

    const top = this.top;
    const h = this.height;
    const g = this.graphics;
    g.clear();

    g.fillStyle(STRIP_COLOR, 1);
    g.fillRect(x, top, width, h);
    g.fillStyle(STRIP_EDGE_COLOR, 1);
    g.fillRect(x, top, width, 1);
    if (x > 0) {
      g.fillRect(x, top, 1, h);
    }

    const pad = Math.max(2, Math.round(Math.min(h, width) * 0.1));

    // The ready mark (REQ-80): a badge in the strip's top-right corner, sized to fit even the compact slot.
    let badgeLeft = x + width - pad;
    let badgeH = Math.max(6, Math.round(h * 0.16));
    if (m.ready) {
      const fontPx = Math.max(7, Math.min(Math.round(h * 0.18), Math.floor((width - pad * 2) / (READY_LABEL.length * CHAR_WIDTH_EM))));
      this.readyText.setFontSize(fontPx).setText(READY_LABEL).setVisible(true);
      const bw = Math.ceil(this.readyText.width) + 4;
      const bh = Math.ceil(this.readyText.height) + 2;
      g.fillStyle(READY_BG_COLOR, 1);
      g.fillRect(x + width - pad - bw, top + pad, bw, bh);
      this.readyText.setPosition(x + width - pad - 2, top + pad + 1);
      badgeLeft -= bw + EFFECT_ICON_GAP_PX;
      badgeH = bh;
    } else {
      this.readyText.setVisible(false);
    }
    // One small square per effect on the whelp, in its effect's colour, to the left of the READY badge (Status effects 02, REQ-118).
    const icon = badgeH;
    m.effects.forEach((kind, i) => {
      const ix = badgeLeft - (i + 1) * icon - i * EFFECT_ICON_GAP_PX;
      g.fillStyle(STRIP_EDGE_COLOR, 1);
      g.fillRect(ix - 1, top + pad - 1, icon + 2, icon + 2);
      g.fillStyle(EFFECT_COLORS[kind], 1);
      g.fillRect(ix, top + pad, icon, icon);
    });
    let left: number;
    let hpLine: string;
    if (this.compact) {
      // A narrow slot has no room for the portrait, so the slot number leads the HP line and the text takes the full width.
      this.slotText.setVisible(false);
      left = x + pad;
      hpLine = `P${this.slotNumber} ${m.hpText}`;
    } else {
      // Portrait slot: a square with the slot number, sized to the strip height and capped by the slot width.
      const side = Math.max(8, Math.min(h - pad * 2, Math.round(width * 0.3)));
      const sx = x + pad;
      const sy = top + Math.round((h - side) / 2);
      g.fillStyle(PORTRAIT_FRAME_COLOR, 1);
      g.fillRect(sx, sy, side, side);
      g.fillStyle(this.portraitColor, 1);
      g.fillRect(sx + 1, sy + 1, side - 2, side - 2);
      this.slotText.setVisible(true).setFontSize(Math.max(8, Math.round(side * 0.55))).setPosition(sx + side / 2, sy + side / 2);
      left = sx + side + pad;
      hpLine = m.hpText;
    }

    // Two rows of text over a bar: HP, then level and XP. The text column is what is left of the slot.
    const textW = Math.max(1, x + width - pad - left);
    const baseFont = Math.max(9, Math.round(h * 0.18));
    const longest = Math.max(hpLine.length, m.levelXpText.length);
    const fitFont = Math.floor(textW / (longest * CHAR_WIDTH_EM));
    const fontPx = Math.max(8, Math.min(baseFont, fitFont));
    const barH = Math.max(4, Math.round(h * 0.12));
    const gap = Math.max(1, Math.round(h * 0.03));
    const rowGap = Math.max(2, Math.round(h * 0.05));

    this.hpText.setFontSize(fontPx).setText(hpLine);
    this.levelXpText.setFontSize(fontPx).setText(m.levelXpText);
    const textH = Math.ceil(this.hpText.height);
    const rowH = textH + gap + barH;
    const contentH = rowH * 2 + rowGap;
    const y0 = top + Math.round((h - contentH) / 2);

    const row1Y = y0;
    const row2Y = y0 + rowH + rowGap;
    this.hpText.setPosition(left, row1Y);
    this.levelXpText.setPosition(left, row2Y);

    drawBar(g, left, row1Y + textH + gap, textW, barH, m.hpFraction, HP_COLOR);
    drawBar(g, left, row2Y + textH + gap, textW, barH, m.xpFraction, XP_COLOR);

    // The stage notice, centred on the strip's top edge while its time lasts (Growth stages, REQ-6).
    if (this.scene.time.now < this.noticeUntilMs) {
      this.noticeText.setFontSize(fontPx).setWordWrapWidth(Math.max(1, width - pad * 2)).setPosition(x + width / 2, top + 1).setVisible(true);
    }

    // The skill's cooldown in the bottom-right corner, small, while it counts down (REQ-140).
    if (m.skillText) {
      this.skillText.setFontSize(Math.max(7, fontPx - 2)).setText(m.skillText).setPosition(x + width - pad, top + h - pad).setVisible(true);
    } else {
      this.skillText.setVisible(false);
    }
  }
}

// Track always drawn, so an empty bar shows as empty rather than missing (PRD 04, edge cases).
function drawBar(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: number,
  color: number,
): void {
  g.fillStyle(STRIP_EDGE_COLOR, 1);
  g.fillRect(x - 1, y - 1, w + 2, h + 2);
  g.fillStyle(TRACK_COLOR, 1);
  g.fillRect(x, y, w, h);
  // Round up, so any progress above zero shows at least one pixel.
  const filled = Math.ceil(w * fill);
  if (filled > 0) {
    g.fillStyle(color, 1);
    g.fillRect(x, y, filled, h);
  }
}

function sameModel(a: HudModel, b: HudModel): boolean {
  return (
    a.hpText === b.hpText &&
    a.hpFraction === b.hpFraction &&
    a.levelXpText === b.levelXpText &&
    a.xpFraction === b.xpFraction &&
    a.ready === b.ready &&
    a.effects.join() === b.effects.join() &&
    a.skillText === b.skillText
  );
}
