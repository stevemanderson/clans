// The whelp's Attack and Range totals (PRD 17, REQ-66). Pure functions with no Phaser import, so they can be checked without a renderer.
// Attack total: the base Attack stat (PRD 11) plus the equipped weapon's Attack bonus. Range total: the base Range plus the weapon's Range.
import { ItemDef } from "../config/items";
import { WHELP_BASE_RANGE } from "../config/stats";
import { WEAPONS, WeaponDef } from "../config/weapons";
import { EffectDef } from "../config/effects";
import { effectText } from "./effects";
import { Clan } from "../config/clans";
import { clanAttackBonus } from "./clans";
import { equippedWeapon, Inventory } from "./inventory";
import { findWeapon } from "./weapons";
import { WhelpStats } from "./whelpStats";
import { stageBonus } from "./stage";
import { StageBonus } from "../config/stages";
import { armourDefence, armourLines, resistances, Resistances, wornItems } from "./armour";

export interface WhelpTotals {
  // The bonus the whelp's growth stage adds, already included in every total below (Growth stages, REQ-4).
  stage: StageBonus;
  // Max HP and Speed totals: points plus the stage's bonus. They have no gear.
  maxHp: number;
  speed: number;
  // Attack total: what each hit deals (REQ-68).
  attack: number;
  // The gear part of the Attack total, shown in brackets on the Stats tab (REQ-70).
  attackBonus: number;
  // Range total, in tiles (REQ-69).
  range: number;
  // The gear part of the Range total, shown in brackets on the Stats tab (REQ-70).
  rangeBonus: number;
  // The weapon's status effect, if any (Status effects 01). The Stats tab shows it.
  effect?: EffectDef;
  // Defence total: the base Defence plus every worn piece's Defence bonus (Status effects 03, REQ-120). Hits on the whelp
  // pass through it.
  defence: number;
  // The gear part of the Defence total, shown in brackets on the Stats tab.
  defenceBonus: number;
  // The whelp's resistance to each effect, from what it wears, capped at 1 (REQ-121).
  resist: Resistances;
}

// The totals with the weapon in the whelp's weapon slot (REQ-66).
// With a clan, its weapon bonus raises the weapon's part (Clans 02, REQ-130).
export function whelpTotals(stats: WhelpStats, inv: Inventory, clan?: Clan, table: readonly WeaponDef[] = WEAPONS): WhelpTotals {
  const weapon = equippedWeapon(inv, table);
  const attackBonus = clan ? clanAttackBonus(clan, weapon) : weapon.attackBonus;
  const worn = wornItems(inv);
  const defenceBonus = armourDefence(worn);
  const stage = stageBonus(stats.level);
  return {
    stage,
    maxHp: stats.maxHp + stage.maxHp + (stats.bonus?.maxHp ?? 0),
    speed: stats.speed + stage.speed + (stats.bonus?.speed ?? 0),
    attack: stats.attack + attackBonus + stage.attack + (stats.bonus?.attack ?? 0),
    attackBonus,
    range: WHELP_BASE_RANGE + weapon.range,
    rangeBonus: weapon.range,
    effect: weapon.effect,
    defence: stats.defence + defenceBonus + stage.defence + (stats.bonus?.defence ?? 0),
    defenceBonus,
    resist: resistances(worn),
  };
}

// The gear lines a bag item shows in its submenu, above its options (REQ-71). An item with no weapon shows none.
// With a clan, the Attack line includes its weapon bonus (Clans 02, REQ-130), so it matches the Stats tab.
export function itemGearLines(item: ItemDef, clan?: Clan, table: readonly WeaponDef[] = WEAPONS): string[] {
  // A shield or armour piece shows its Defence and resistances (Status effects 03, REQ-123).
  if (item.weaponId === undefined) {
    return armourLines(item);
  }
  const weapon = findWeapon(item.weaponId, table);
  const attackBonus = clan ? clanAttackBonus(clan, weapon) : weapon.attackBonus;
  const lines = [`Attack +${attackBonus}`, `Range ${weapon.range}`];
  // The weapon's effect, e.g. `Poison 100%` (Status effects 01).
  return weapon.effect ? [...lines, effectText(weapon.effect)] : lines;
}
