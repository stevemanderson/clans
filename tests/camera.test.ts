// Checks for the shared camera and the per-whelp HUD rules (same-screen-multiplayer-02): the zoom that fits the living whelps, the
// easing, the centre, the strip slots and the compact text. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { CAMERA_MIN_ZOOM, CAMERA_PAD_PX, CAMERA_PLAYER_ZOOM } from "../src/config/camera";
import { easeZoom, sharedCentre, sharedZoom } from "../src/state/camera";
import { hudModel, hudSlots, isCompactSlot } from "../src/state/hud";
import { createWhelpStats } from "../src/state/whelpStats";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const near = (a: number, b: number, eps = 1e-9): boolean => Math.abs(a - b) < eps;

// Zoom out and in (REQ-31): the zoom fits the spread whelps, never zooms in past the base zoom, and never goes below the minimum.
{
  const screen = { width: 400, height: 300 };
  const base = 2;

  check("no whelps: the base zoom", sharedZoom([], screen, base) === base);
  check("one whelp: the base zoom (it fits at any zoom)", sharedZoom([{ x: 100, y: 100 }], screen, base) === base);

  const together = [{ x: 100, y: 100 }, { x: 110, y: 105 }];
  check("whelps close together never zoom in past the base", sharedZoom(together, screen, base) === base);

  // Two whelps 600 px apart need a span of 600 + 2 pad; the screen is 400 wide, so the zoom fits them.
  const apart = [{ x: 0, y: 100 }, { x: 600, y: 100 }];
  const zoomApart = sharedZoom(apart, screen, base);
  check("whelps spread apart zoom out below the base", zoomApart < base, `zoom ${zoomApart.toFixed(3)}`);
  const spanApart = 600 + 2 * CAMERA_PAD_PX;
  check("the zoom fits the spread whelps on screen", near(zoomApart, screen.width / spanApart), `zoom ${zoomApart.toFixed(3)}`);

  const far = [{ x: 0, y: 0 }, { x: 100000, y: 0 }];
  check("the zoom never goes below the minimum", sharedZoom(far, screen, base) === CAMERA_MIN_ZOOM);

  // A screen so small that the base zoom is under the minimum: the base still caps the zoom, so it never zooms in past it.
  check("a base below the minimum still caps the zoom", sharedZoom(far, screen, 0.2) === 0.2);

  // Walk back together: the zoom comes back up to the base.
  check("back together, the zoom returns to the base", sharedZoom(together, screen, base) === base);
}

// Player zoom: a lone player is zoomed in close, and several players zoom out only as far as needed to keep all of them on screen.
{
  const phone = { width: 390, height: 724 };
  const lone = sharedZoom([{ x: 300, y: 300 }], { width: 1280, height: 680 }, CAMERA_PLAYER_ZOOM);
  check("a lone player is zoomed in to the player zoom", lone === CAMERA_PLAYER_ZOOM, `zoom ${lone}`);

  const corners = [{ x: 10, y: 10 }, { x: 1270, y: 10 }, { x: 10, y: 950 }, { x: 1270, y: 950 }];
  const four = sharedZoom(corners, phone, CAMERA_PLAYER_ZOOM);
  check("four players at opposite corners zoom out below the player zoom", four < CAMERA_PLAYER_ZOOM, `zoom ${four.toFixed(3)}`);
  check("four players at opposite corners all fit on a phone", (1260 + 2 * CAMERA_PAD_PX) * four <= phone.width + 1e-9, `zoom ${four.toFixed(3)}`);
  check("four players on a phone stay above the zoom floor", four >= CAMERA_MIN_ZOOM);
}

// Easing: smooth, not a jump, and it settles on the target.
{
  const first = easeZoom(2, 1, 1 / 60);
  check("the zoom eases toward the target a little each frame", first < 2 && first > 1, `zoom ${first.toFixed(4)}`);

  let z = 2;
  for (let i = 0; i < 600; i++) z = easeZoom(z, 1, 1 / 60);
  check("the zoom settles on the target", z === 1, `zoom ${z}`);

  check("a snap lands on the target at once", easeZoom(2, 1, 0, true) === 1);
}

// Centre: the middle of the living whelps, kept inside the map when the view is smaller than the map (REQ-31).
{
  const map = { width: 100, height: 100 };
  const small = { width: 40, height: 40 };

  const pair = sharedCentre([{ x: 30, y: 30 }, { x: 50, y: 50 }], map, small);
  check("two whelps centre the view on the middle of their box", pair.x === 40 && pair.y === 40, JSON.stringify(pair));

  const corner = sharedCentre([{ x: 0, y: 0 }], map, small);
  check("a whelp at the map corner keeps the view inside the map", corner.x === 20 && corner.y === 20, JSON.stringify(corner));

  const edge = sharedCentre([{ x: 90, y: 50 }], map, small);
  check("a whelp past the east edge clamps the view to it", edge.x === 80 && edge.y === 50, JSON.stringify(edge));

  const spread = sharedCentre([{ x: 0, y: 0 }, { x: 90, y: 90 }], map, { width: 60, height: 60 });
  check("spread whelps centre on their box and stay inside the map", spread.x === 45 && spread.y === 45, JSON.stringify(spread));

  const big = sharedCentre([{ x: 5, y: 5 }], map, { width: 120, height: 120 });
  check("a view larger than the map centres on the map", big.x === 50 && big.y === 50, JSON.stringify(big));

  const none = sharedCentre([], map, small);
  check("with no whelps, the view centres on the map", none.x === 50 && none.y === 50, JSON.stringify(none));
}

// Strip slots (REQ-34): one equal slot per joined whelp, covering the band with no gap.
{
  const four = hudSlots(4, 390);
  check("four whelps get four slots", four.length === 4);
  check("the slots cover the band with no gap or overlap", four.every((s, i) => i === 0 || s.x === four[i - 1].x + four[i - 1].width) && four[3].x + four[3].width === 390);
  check("four slots on a 390 px phone are narrow", four.every((s) => isCompactSlot(s.width)), `width ${four[0].width}`);

  const two = hudSlots(2, 1280);
  check("two slots on a desktop are full width", two.length === 2 && two.every((s) => !isCompactSlot(s.width)), `width ${two[0].width}`);

  check("no whelps still gives one slot", hudSlots(0, 300).length === 1);
}

// The strip text (REQ-34): full text on wide slots, short text on narrow ones, and the level and XP show.
{
  const stats = createWhelpStats();
  const max = stats.maxHp;
  stats.hp = Math.floor(max / 2);
  stats.level = 2;
  stats.xp = 3;
  const full = hudModel(stats);
  const short = hudModel(stats, true);
  check("full text shows HP, level and XP", full.hpText === `HP ${max / 2} / ${max}` && full.levelXpText.includes("Lv 2") && full.levelXpText.includes("3 /"), `${full.hpText} | ${full.levelXpText}`);
  check("compact text shows HP, level and XP", short.hpText === `HP ${max / 2}/${max}` && short.levelXpText.startsWith("Lv2"), `${short.hpText} | ${short.levelXpText}`);
  check("the HP bar tracks HP", near(short.hpFraction, (max / 2) / max));

  // The ready mark (Academy and Trials 06, REQ-80): on while the whelp stands in the ready area, off otherwise.
  const ready = hudModel(stats, false, true);
  const notReady = hudModel(stats, false, false);
  check("the ready model shows ready", ready.ready);
  check("the not-ready model shows not ready", !notReady.ready);
}

console.log(failures === 0 ? "All camera checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
