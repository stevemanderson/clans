// Checks for growth stages (Growth stages PRD, slice 1): names, levels, bonuses, totals, HP on a stage change, the notice and the text.
// Run with `npm test`. Pure state only, so no Phaser is loaded. Levels and bonuses are read from config, so tuning does not break them.
import { STAGES } from "../src/config/stages";
import { WHELP_STAT_ORDER } from "../src/config/stats";
import { stageBonus, stageForLevel, stageMaxHpGain, stageNotice, statValueText, levelStageText, validateStageTable } from "../src/state/stage";
import { createWhelpStats, heal, maxHpTotal, moveSpeedPx, restoreFullHp } from "../src/state/whelpStats";
import { WHELP_PX_PER_SPEED_POINT } from "../src/config/whelp";
import { createStartingInventory } from "../src/state/inventory";
import { whelpTotals } from "../src/state/totals";
import { grantXp, xpForLevel } from "../src/state/xp";
import { hudModel } from "../src/state/hud";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}
function errorOf(fn: () => void): string {
  try {
    fn();
    return "";
  } catch (e) {
    return (e as Error).message;
  }
}

const [welp, fledgling, integrum] = STAGES;

// REQ-1: three stages, in order, with these names.
check("the stages are Welp, Fledgling, Integrum in order", STAGES.map((s) => s.name).join(",") === "Welp,Fledgling,Integrum");

// REQ-2, REQ-3: the stage is a function of the level.
{
  const at = (l: number) => stageForLevel(l).name;
  check("levels 1, 9, 10, 24, 25, 500 give the right stages", [1, 9, 10, 24, 25, 500].map(at).join(",") === "Welp,Welp,Fledgling,Fledgling,Integrum,Integrum", [1, 9, 10, 24, 25, 500].map(at).join(","));
  check("the first stage begins at level 1", welp.startLevel === 1);
  check("the configured table is valid", errorOf(() => validateStageTable()) === "");
  check("a table out of order is refused", errorOf(() => validateStageTable([welp, { ...integrum }, { ...fledgling }])) !== "");
  check("a table not starting at level 1 is refused", errorOf(() => validateStageTable([{ ...welp, startLevel: 2 }])) !== "");
  check("a table with a missing bonus is refused", errorOf(() => validateStageTable([{ ...welp, bonus: { maxHp: 0, attack: 0, defence: 0 } as never }])) !== "");
}

// REQ-4: totals are points plus equipment plus the stage bonus. Welp equals today's totals.
{
  const inv = createStartingInventory();
  const base = createWhelpStats();
  const w = whelpTotals(base, inv);
  check("a Welp has no stage bonus", WHELP_STAT_ORDER.every((k) => welp.bonus[k] === 0) && w.stage.attack === 0);
  check("a Welp's totals are points plus gear", w.attack === base.attack + w.attackBonus && w.defence === base.defence + w.defenceBonus && w.maxHp === base.maxHp && w.speed === base.speed);
  for (const stage of [fledgling, integrum]) {
    const stats = { ...createWhelpStats(), level: stage.startLevel };
    const t = whelpTotals(stats, inv);
    check(`${stage.name} totals add the stage bonus to points and gear`,
      t.attack === stats.attack + t.attackBonus + stage.bonus.attack && t.defence === stats.defence + t.defenceBonus + stage.bonus.defence &&
      t.maxHp === stats.maxHp + stage.bonus.maxHp && t.speed === stats.speed + stage.bonus.speed && maxHpTotal(stats) === t.maxHp);
    check(`${stage.name} moves at the Speed total`, moveSpeedPx(stats) === t.speed * WHELP_PX_PER_SPEED_POINT);
    check(`${stage.name} has the same points to spend`, stats.unspentPoints === 0);
  }
  check("a very high level keeps the last bonus", stageBonus(500) === integrum.bonus);
}

// REQ-5: crossing a stage level raises current HP by the Max HP added, never above the new Max HP.
{
  const stats = createWhelpStats();
  stats.level = fledgling.startLevel - 1;
  stats.xp = xpForLevel(stats.level);
  stats.hp = 3;
  const hpBefore = stats.hp;
  grantXp(stats, xpForLevel(fledgling.startLevel) - stats.xp);
  check("crossing the Fledgling level raises HP by the Max HP added", stats.level === fledgling.startLevel && stats.hp === hpBefore + fledgling.bonus.maxHp, `hp ${stats.hp}`);
  check("HP stays within the new Max HP", stats.hp <= maxHpTotal(stats));
  const full = createWhelpStats();
  full.level = fledgling.startLevel - 1;
  full.xp = xpForLevel(full.level);
  grantXp(full, xpForLevel(fledgling.startLevel) - full.xp);
  check("a whelp at full HP is still at full HP after the change", full.hp === maxHpTotal(full), `hp ${full.hp}`);
  const within = { ...createWhelpStats(), level: 2, xp: xpForLevel(2), hp: 5 };
  grantXp(within, xpForLevel(3) - within.xp);
  check("a level within a stage adds no HP", within.hp === 5);
  const downed = { ...createWhelpStats(), level: fledgling.startLevel - 1, xp: xpForLevel(fledgling.startLevel - 1), hp: 0 };
  grantXp(downed, xpForLevel(fledgling.startLevel) - downed.xp);
  check("a downed whelp stays at 0 HP across a stage change", downed.hp === 0);
  const loaded = { ...createWhelpStats(), level: integrum.startLevel };
  restoreFullHp(loaded);
  check("a saved Integrum has the bonus from full HP", loaded.hp === loaded.maxHp + integrum.bonus.maxHp);
  const healer = { ...createWhelpStats(), level: integrum.startLevel, hp: 1 };
  heal(healer, 1);
  check("heal tops up to the Max HP total", healer.hp === maxHpTotal(healer));
  check("stageMaxHpGain is zero within a stage and never negative", stageMaxHpGain(2, 3) === 0 && stageMaxHpGain(25, 1) === 0);
}

// REQ-6: the notice rule.
{
  const l = fledgling.startLevel;
  check("one level into Fledgling gives a notice naming it", (stageNotice(l - 1, l) ?? "").includes(fledgling.name));
  check("a level within a stage gives none", stageNotice(2, 3) === null && stageNotice(l, l + 1) === null);
  check("a two-stage jump gives the last stage only", (stageNotice(1, integrum.startLevel) ?? "").includes(integrum.name) && !(stageNotice(1, integrum.startLevel) ?? "").includes(fledgling.name));
  check("no change gives none", stageNotice(5, 5) === null);
}

// REQ-7: the strip and tab text show the stage.
{
  const s = { ...createWhelpStats(), level: fledgling.startLevel };
  check("the strip text shows the stage name", hudModel(s).levelXpText.includes(fledgling.name) && hudModel(s, true).levelXpText.includes(fledgling.name));
  check("the level text names the stage", levelStageText(1) === `Lv 1 ${welp.name}`);
  check("the Stats tab value shows total and bracket", statValueText("attack", 2, 5, fledgling.startLevel) === `${2 + 5 + fledgling.bonus.attack} (+${5 + fledgling.bonus.attack})`);
  check("Max HP shows no bracket at Welp and a bracket with a stage bonus", statValueText("maxHp", 10, 0, 1) === "10" && statValueText("maxHp", 10, 0, fledgling.startLevel) === `${10 + fledgling.bonus.maxHp} (+${fledgling.bonus.maxHp})`);
}

console.log(failures === 0 ? "All stage checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
