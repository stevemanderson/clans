// Checks for the clan table and the lobby clan choice (Clans 01): the table check, cycling with wrap, locking, unlocking,
// and the join frame. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { Clan, CLANS } from "../src/config/clans";
import { ClanChoice, clanAttackBonus, clanAttributeLines, clanChoiceText, clanHitEffects, clanSkillDef, findClan, stepClanChoice, validateClans } from "../src/state/clans";
import { poison } from "../src/config/effects";
import { WeaponDef } from "../src/config/weapons";
import { findWeapon } from "../src/state/weapons";
import { rollsEffect } from "../src/state/effects";
import { itemGearLines, whelpTotals } from "../src/state/totals";
import { ITEMS } from "../src/config/items";
import { createWhelpStats } from "../src/state/whelpStats";
import { createStartingInventory, equippedWeapon } from "../src/state/inventory";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

function throwsWith(fn: () => void, text: string): boolean {
  try {
    fn();
    return false;
  } catch (e) {
    return (e as Error).message.includes(text);
  }
}

const press = (...actions: string[]): ReadonlySet<string> => new Set(actions);
const NONE = press();

// REQ-124: the table starts with Shadow and Drone, passes its check, and a bad table fails naming the problem.
{
  check("the table lists Shadow, Drone, Cursed, Mystic then Summoner", CLANS.map((c) => c.name).join(",") === "Shadow,Drone,Cursed,Mystic,Summoner", CLANS.map((c) => c.name).join(","));
  check("the shipped table passes its check", !throwsWith(() => validateClans(), ""));
  const dup: Clan[] = [...CLANS, { ...CLANS[0] }];
  check("a duplicate clan id fails and names it", throwsWith(() => validateClans(dup), `"${CLANS[0].id}" is listed twice`));
  check("an empty table fails", throwsWith(() => validateClans([]), "empty"));
  check("findClan finds a clan by id", findClan("drone").name === "Drone");
  check("findClan throws on an unknown id", throwsWith(() => findClan("nope"), `"nope"`));
}

// REQ-125, join frame: an open slot joins on confirm, choosing the first clan, and the same press does not lock it.
{
  const joined = stepClanChoice(undefined, press("confirm"));
  check("confirm on an open slot joins it", joined !== undefined);
  check("a new slot starts on the first clan", joined?.clanIndex === 0);
  check("the join press does not lock", joined?.locked === false);
  check("no confirm leaves the slot open", stepClanChoice(undefined, press("right", "cancel")) === undefined);
  check("a later confirm locks", stepClanChoice(joined!, press("confirm")).locked === true);
}

// REQ-125, cycling: right and left wrap at either end.
{
  const start: ClanChoice = { clanIndex: 0, locked: false };
  const right = stepClanChoice(start, press("right"), 2);
  check("right moves to the next clan", right.clanIndex === 1);
  check("right past the last wraps to the first", stepClanChoice(right, press("right"), 2).clanIndex === 0);
  check("left past the first wraps to the last", stepClanChoice(start, press("left"), 3).clanIndex === 2);
  check("left and right in one frame cancel out", stepClanChoice(start, press("left", "right"), 3).clanIndex === 0);
  check("no press keeps the choice", stepClanChoice(right, NONE, 2) === right);
}

// REQ-125, locking and unlocking: a locked slot ignores left, right and confirm, and cancel unlocks it on the same clan.
{
  const locked = stepClanChoice({ clanIndex: 1, locked: false }, press("confirm"), 2);
  check("confirm locks the current clan", locked.locked && locked.clanIndex === 1);
  check("a locked slot ignores right", stepClanChoice(locked, press("right"), 2).clanIndex === 1);
  check("a locked slot stays locked on confirm", stepClanChoice(locked, press("confirm"), 2).locked);
  const unlocked = stepClanChoice(locked, press("cancel"), 2);
  check("cancel unlocks, keeping the clan", !unlocked.locked && unlocked.clanIndex === 1);
  check("cancel while choosing does nothing", !stepClanChoice(unlocked, press("cancel"), 2).locked);
}

// REQ-125: the slot text.
{
  check("choosing reads < Shadow >", clanChoiceText({ clanIndex: 0, locked: false }) === "< Shadow >");
  check("locked reads Shadow (ready)", clanChoiceText({ clanIndex: 0, locked: true }) === "Shadow (ready)");
}

// Clans 02, REQ-128: attributes are checked at startup, and every error names the clan.
{
  const shadow = findClan("shadow");
  const drone = findClan("drone");
  const withAttr = (attributes: unknown): Clan[] => [{ ...shadow, attributes } as Clan];
  check("an unknown attribute kind fails and names the clan", throwsWith(() => validateClans(withAttr([{ kind: "speed" }])), "Clan Shadow"));
  check("an on-hit chance above 1 fails", throwsWith(() => validateClans(withAttr([{ kind: "on-hit-effect", effect: poison(2) }])), "Clan Shadow"));
  check(
    "an unknown weapon id fails",
    throwsWith(() => validateClans(withAttr([{ kind: "weapon-bonus", weapons: ["axe"], multiplier: 1.5 }])), `"axe"`),
  );
  check(
    "a multiplier of 0 fails",
    throwsWith(() => validateClans(withAttr([{ kind: "weapon-bonus", weapons: ["sword"], multiplier: 0 }])), "multiplier"),
  );
  check(
    "a weapon bonus with no weapons fails",
    throwsWith(() => validateClans(withAttr([{ kind: "weapon-bonus", weapons: [], multiplier: 1.5 }])), "names no weapon"),
  );
  check("Shadow lists its poison", clanAttributeLines(shadow).join("|") === "25% chance to poison on hit", clanAttributeLines(shadow).join("|"));
  check("a null attribute fails and names the clan", throwsWith(() => validateClans(withAttr([null])), "Clan Shadow"));
  check("an on-hit attribute with no effect fails and names the clan", throwsWith(() => validateClans(withAttr([{ kind: "on-hit-effect" }])), "Clan Shadow"));
  check("a cooldown share of 0 fails and names the clan", throwsWith(() => validateClans(withAttr([{ kind: "skill-cooldown", reduction: 0 }])), "Clan Shadow"));
  check("a cooldown share of 1 fails", throwsWith(() => validateClans(withAttr([{ kind: "skill-cooldown", reduction: 1 }])), "skill cooldown share"));
  const mystic = findClan("mystic");
  check("Mystic lists its cooldown", clanAttributeLines(mystic).join("|") === "Skill cooldown -25%", clanAttributeLines(mystic).join("|"));
  const def = { chargeSec: 1.5, cooldownSec: 8 };
  check("a Mystic's cooldown is shortened by 25%", clanSkillDef(mystic, def).cooldownSec === 6);
  check("a Mystic's charge time is not shortened", clanSkillDef(mystic, def).chargeSec === 1.5);
  check("a share below 1% fails", throwsWith(() => validateClans(withAttr([{ kind: "skill-cooldown", reduction: 1e-17 }])), "Clan Shadow"));
  check("the table's def is left alone", def.cooldownSec === 8);
  check("another clan's cooldown is unchanged", clanSkillDef(drone, def).cooldownSec === 8 && clanSkillDef(shadow, def) === def);
  check("Drone lists its bonus", clanAttributeLines(drone).join("|") === "Sword and pike +50% Attack bonus", clanAttributeLines(drone).join("|"));
}

// Clans 02, REQ-129: Shadow rolls poison at 25% on every hit, with the injected random; Drone has no on-hit effect.
{
  const effects = clanHitEffects(findClan("shadow"));
  check("Shadow has one on-hit effect, poison at 0.25", effects.length === 1 && effects[0].kind === "poison" && effects[0].chance === 0.25);
  check("a roll of 0.2 passes", rollsEffect(effects[0], () => 0.2));
  check("a roll of 0.3 misses", !rollsEffect(effects[0], () => 0.3));
  check("Drone has no on-hit effect", clanHitEffects(findClan("drone")).length === 0);
}

// Clans 02, REQ-130: Drone's sword and pike bonus is 50% higher, rounded down; other weapons and clans are unchanged.
{
  const shadow = findClan("shadow");
  const drone = findClan("drone");
  check("Drone's sword bonus 5 becomes 7", clanAttackBonus(drone, findWeapon("sword")) === 7);
  check("Drone's pike bonus 4 becomes 6", clanAttackBonus(drone, findWeapon("pike")) === 6);
  check("Drone's bow bonus is unchanged", clanAttackBonus(drone, findWeapon("bow")) === findWeapon("bow").attackBonus);
  check("Shadow's pike bonus is unchanged", clanAttackBonus(shadow, findWeapon("pike")) === 4);
  const odd: WeaponDef = { ...findWeapon("sword"), attackBonus: 3 };
  check("3 * 1.5 rounds down to 4", clanAttackBonus(drone, odd) === 4);

  const stats = createWhelpStats();
  const inv = createStartingInventory();
  const weapon = equippedWeapon(inv);
  const plain = whelpTotals(stats, inv);
  const asDrone = whelpTotals(stats, inv, drone);
  check("totals with no clan keep the weapon's bonus", plain.attackBonus === weapon.attackBonus);
  check(
    "a Drone's total Attack adds its clan bonus, not to the base",
    asDrone.attack === stats.attack + clanAttackBonus(drone, weapon) && asDrone.attackBonus === clanAttackBonus(drone, weapon),
    `${weapon.id}: ${asDrone.attack}`,
  );
  check("a Shadow's totals match no clan", whelpTotals(stats, inv, shadow).attack === plain.attack);
  const pikeItem = ITEMS.find((i) => i.weaponId === "pike")!;
  check("a Drone's pike shows Attack +6 in the bag", itemGearLines(pikeItem, drone)[0] === "Attack +6", itemGearLines(pikeItem, drone)[0]);
  check("a Shadow's pike shows Attack +4 in the bag", itemGearLines(pikeItem, shadow)[0] === "Attack +4");
}

console.log(failures === 0 ? "All clan checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
