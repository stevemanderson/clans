// Checks for the skill slot and charge (Clan skills 01): the table check, the charge state machine, steering, the sweep's
// targets and damage, the SKILL control and its touch button, the clan's skill and the party slot. Run with `npm test`.
// Pure state only, so no Phaser is loaded.
import { CONTROLS, GAMEPAD_BUTTONS, KEYBOARD_BINDINGS, gamepadButtonIndex } from "../src/config/input";
import { Clan, ClanAttribute, CLANS } from "../src/config/clans";
import { ENEMY_TYPES } from "../src/config/enemy-types";
import { EFFECT_COLORS, haste, lightning, poison } from "../src/config/effects";
import { applyEffect, hasteText, NO_EFFECTS, stepEffects } from "../src/state/effects";
import { hudModel as hudOf } from "../src/state/hud";
import { WHELP_COLORS } from "../src/config/players";
import { createBlockedTiles } from "../src/state/obstacles";
import { createSkillProjectile, stepProjectile } from "../src/state/projectile";
import { SKILLS, SkillDef } from "../src/config/skills";
import { TOUCH_LAYOUT } from "../src/config/touch";
import { createAimState, steerAim } from "../src/state/aim";
import { clanAttributeLines, clanChoiceText, clanMinionLife, clanSkillDef, clanSkillIds, findClan, stepClanChoice, validateClans } from "../src/state/clans";
import { hudModel } from "../src/state/hud";
import { createParty, createPartyMember, equipSkill, swapSkill } from "../src/state/party";
import { refundCooldown, skillMarkerTiles, skillRingTiles, cycleSkill, skillRowText, boltEnd, boltTargets, burstTargets, chargeFraction, createSkillState, findSkill, interruptSkill, isCharging, skillDamage, SkillState, stepSkill, sweepTargets, validateSkills } from "../src/state/skill";
import { resistTo, scaleEffect } from "../src/state/armour";
import { validateWeapons } from "../src/state/weapons";
import { WEAPONS } from "../src/config/weapons";
import { heal } from "../src/state/whelpStats";
import { whelpsInRing } from "../src/state/minion";
import { createWhelpStats } from "../src/state/whelpStats";
import { TILE_SIZE } from "../src/config/map";
import { rangePx } from "../src/state/weapons";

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

const SWIPE = findSkill("power-swipe");
const DEF = { chargeSec: 1, cooldownSec: 2 };
const DT = 0.25;

// A state for the machine's tests: idle, off cooldown and not blocked, as after the button has been let go once.
const idle = (): SkillState => ({ phase: "idle", chargeSec: 0, cooldownSec: 0, blocked: false });

// Steps `frames` frames of dt with the button held or not, returning the last state and whether any frame used the skill.
function run(start: SkillState, frames: number, held: boolean, canCharge = true): { s: SkillState; used: boolean } {
  let s = start;
  let used = false;
  for (let i = 0; i < frames; i++) {
    const step = stepSkill(s, DT, held, DEF, canCharge);
    s = step.skill;
    used = used || step.used;
  }
  return { s, used };
}

// REQ-131: the skill table passes its check, and a bad entry fails naming the skill.
{
  check("the shipped skill table passes its check", !throwsWith(() => validateSkills(), ""));
  const bad = (change: Partial<SkillDef>): SkillDef[] => [{ ...SWIPE, ...change } as SkillDef];
  check("a duplicate skill id fails", throwsWith(() => validateSkills([...SKILLS, { ...SWIPE }]), `"power-swipe"`));
  check("a zero charge time fails and names the skill", throwsWith(() => validateSkills(bad({ chargeSec: 0 })), "Power Swipe in config/skills.ts needs a charge time"));
  check("a negative cooldown fails and names the skill", throwsWith(() => validateSkills(bad({ cooldownSec: -1 })), "Power Swipe"));
  check("a zero multiplier fails and names the skill", throwsWith(() => validateSkills(bad({ multiplier: 0 })), "Power Swipe"));
  check("a zero reach fails and names the skill", throwsWith(() => validateSkills(bad({ reachTiles: 0 })), "Power Swipe"));
  check("a half-angle past 180 fails and names the skill", throwsWith(() => validateSkills(bad({ halfAngleDeg: 200 })), "Power Swipe"));
  check("an unknown kind fails and names the skill", throwsWith(() => validateSkills(bad({ kind: "nope" as never })), "Power Swipe"));
  check("findSkill throws for an unknown id", throwsWith(() => findSkill("nope"), `"nope"`));
}

// REQ-132, REQ-133: a clan names its skill and an unknown id fails with the clan's name. The party slot is filled from the clan.
{
  check("Drone's skill is Power Swipe", findClan("drone").skills?.join() === "power-swipe");
  check("Shadow's skill is Lightning", findClan("shadow").skills?.join() === "lightning");
  const unknown = [{ ...CLANS[1], skills: ["nope"] }];
  check("a clan naming an unknown skill fails and names the clan", throwsWith(() => validateClans(unknown), "Clan Drone in config/clans.ts names the unknown skill \"nope\""));
  check("a clan with no skill passes", !throwsWith(() => validateClans([{ ...CLANS[0], skills: undefined }]), ""));
  const drone = createPartyMember("keyboard", 0, "drone");
  const shadow = createPartyMember("keyboard", 0, "shadow");
  const wanderer = createPartyMember("keyboard", 0, "shadow");
  wanderer.skill = null;
  check("a Drone member's slot holds Power Swipe", drone.skill === "power-swipe");
  check("a Shadow member's slot holds Lightning", shadow.skill === "lightning");
  check("a clan with no skill leaves the slot empty", findClan("shadow", [{ ...CLANS[0], skills: undefined }]).skills === undefined && wanderer.skill === null);
  check("createParty fills each slot from its clan", createParty(["keyboard", "pad:0"], ["drone", "shadow"]).map((m) => m.skill).join() === "power-swipe,lightning");
}

// REQ-134: the SKILL control is in the table with a binding for every device.
{
  const row = CONTROLS.find((r) => r.id === "skill");
  check("the table has a skill row", row !== undefined);
  check("the keyboard binds skill to K", JSON.stringify(KEYBOARD_BINDINGS.skill) === JSON.stringify(["K"]));
  check("the mouse binds skill to the right click", row?.mouse === "Right click");
  check("the standard pad binds skill to X, index 2", GAMEPAD_BUTTONS.skill === 2);
  check("the SN30 Pro binds skill to X, index 3", gamepadButtonIndex("8Bitdo SN30 Pro (Vendor: 2dc8 Product: 6101)", "skill") === 3);
  check("a standard pad is on index 2", gamepadButtonIndex("Xbox Wireless Controller (STANDARD GAMEPAD)", "skill") === 2);
  check("touch has a SKILL button entry", row?.touch === "SKILL button");
}

// REQ-135: the touch SKILL button is on the right, above and much smaller than ATTACK, and does not aim.
{
  const attack = TOUCH_LAYOUT.find((c) => c.kind === "button" && c.action === "attack");
  const skill = TOUCH_LAYOUT.find((c) => c.kind === "button" && c.action === "skill");
  check("the layout has a SKILL button", skill !== undefined);
  check("it is on the right side, with ATTACK", skill?.side === "right" && attack?.side === "right");
  check("it is smaller than ATTACK", skill !== undefined && attack !== undefined && skill.size < attack.size * 0.7, `${skill?.size} vs ${attack?.size}`);
  check("it sits above ATTACK", skill !== undefined && attack !== undefined && skill.lift >= attack.lift + attack.size);
  check("it does not aim", skill?.kind === "button" && skill.aims !== true);
}

// REQ-136, REQ-137: a held button charges, a full charge is ready, and release uses a ready skill only.
{
  const start = run(idle(), 1, true);
  check("a press starts a charge", start.s.phase === "charging" && start.s.chargeSec === DT);
  const half = run(idle(), 2, true);
  check("a half charge is still charging", half.s.phase === "charging" && chargeFraction(half.s, DEF) === 0.5);
  const full = run(idle(), 4, true);
  check("a full charge is ready", full.s.phase === "ready" && chargeFraction(full.s, DEF) === 1);
  const over = run(idle(), 12, true);
  check("a ready skill stays ready, with no overcharge", over.s.phase === "ready" && over.s.chargeSec === DEF.chargeSec);
  check("a ready skill is not used while held", !over.used);
  const release = run(over.s, 1, false);
  check("releasing when ready uses the skill", release.used && release.s.phase === "idle");
  check("using it starts the cooldown", release.s.cooldownSec === DEF.cooldownSec);
  const early = run(half.s, 1, false);
  check("releasing early cancels, uses nothing", !early.used && early.s.phase === "idle");
  check("an early release starts no cooldown", early.s.cooldownSec === 0);
  check("the whelp is rooted while charging and while ready", isCharging(half.s) && isCharging(full.s) && !isCharging(release.s));
}

// REQ-140: the cooldown counts down, a press during it is ignored and not queued.
{
  const used = run(run(idle(), 4, true).s, 1, false).s;
  const during = run(used, 2, true);
  check("a press during the cooldown starts no charge", during.s.phase === "idle");
  check("the cooldown counts down", during.s.cooldownSec === DEF.cooldownSec - 2 * DT, `${during.s.cooldownSec}`);
  const through = run(used, 12, true);
  check("holding through the end of the cooldown does not start a charge", through.s.phase === "idle" && through.s.cooldownSec === 0);
  const again = run(run(through.s, 1, false).s, 1, true);
  check("after a release a fresh press charges again", again.s.phase === "charging");
}

// REQ-141: interrupts end a charge with no cooldown and need a fresh press.
{
  const charging = run(idle(), 2, true).s;
  const stalled = stepSkill(charging, DT, true, DEF, false);
  check("a stall ends the charge with no cooldown", stalled.skill.phase === "idle" && stalled.skill.cooldownSec === 0 && !stalled.used);
  check("a stall while held does not restart the charge", run(stalled.skill, 4, true).s.phase === "idle");
  check("it charges again after release and a fresh press", run(run(stalled.skill, 1, false).s, 1, true).s.phase === "charging");
  const ready = run(idle(), 4, true).s;
  check("a stall on a ready skill uses nothing", !stepSkill(ready, DT, false, DEF, false).used);
  const cut = interruptSkill({ ...ready, cooldownSec: 1.5 });
  check("interruptSkill returns to idle, keeping the cooldown", cut.phase === "idle" && cut.chargeSec === 0 && cut.cooldownSec === 1.5);
  check("interruptSkill needs a fresh press", run(cut, 3, true).s.phase === "idle");
  const fresh = createSkillState();
  check("a new state held from the last scene starts no charge", run(fresh, 3, true).s.phase === "idle");
  check("a new state charges after the button is let go", run(run(fresh, 1, false).s, 1, true).s.phase === "charging");
  check("the cooldown runs down while the whelp cannot charge", stepSkill({ ...idle(), cooldownSec: 1 }, DT, false, DEF, false).skill.cooldownSec === 0.75);
}

// REQ-139: steering. A manual aim wins, then the move input, and with neither the aim holds.
{
  const a = createAimState();
  check("the move input steers the aim", steerAim(a, null, { x: 1, y: 0 }).dir.x === 1);
  check("no input holds the aim", steerAim({ dir: { x: 0, y: -1 } }, null, { x: 0, y: 0 }).dir.y === -1);
  check("a manual aim wins over the move input", steerAim(a, { x: -1, y: 0 }, { x: 1, y: 0 }).dir.x === -1);
  check("the move input is turned to a unit direction", Math.abs(steerAim(a, null, { x: 1, y: 1 }).dir.x - Math.SQRT1_2) < 1e-9);
}

// REQ-144, REQ-145: the sweep hits every living creature in reach and inside the arc, and the damage is rounded down.
{
  const whelp = { x: 100, y: 100 };
  const east = { x: 1, y: 0 };
  const reach = SWIPE.reachTiles * TILE_SIZE;
  const at = (dx: number, dy: number, defeated = false) => ({ position: { x: whelp.x + dx, y: whelp.y + dy }, defeated });
  const creatures = [
    at(reach / 2, 0), // 0: ahead, in reach
    at(reach / 2, reach / 2), // 1: ahead and to the side, in the arc
    at(0, reach / 2), // 2: exactly perpendicular: on the arc's edge of a half circle, counts
    at(-reach / 2, 0), // 3: behind, outside
    at(reach + 1, 0), // 4: ahead but past the reach
    at(reach, 0), // 5: on the reach, counts
    at(reach / 2, 0, true), // 6: defeated
    at(0, 0), // 7: on the whelp's own centre
  ];
  const hit = sweepTargets(whelp, east, creatures, reach, SWIPE.halfAngleDeg);
  check("the sweep hits every creature in reach and in the arc", hit.join() === "0,1,2,5,7", hit.join());
  check("it skips a creature behind the whelp", !hit.includes(3));
  check("it skips a creature past the reach", !hit.includes(4));
  check("it skips a defeated creature", !hit.includes(6));
  const narrow = sweepTargets(whelp, east, creatures, reach, 30);
  check("a narrower arc hits only those inside it", narrow.join() === "0,5,7", narrow.join());
  check("no creature gives an empty list", sweepTargets(whelp, east, [], reach, 90).length === 0);
  check("the damage is the Attack total times the multiplier", skillDamage(10, 2) === 20);
  check("the damage rounds down", skillDamage(7, 1.5) === 10 && skillDamage(5, 0.5) === 2);
}

// REQ-140: the strip shows the cooldown, rounded up, and nothing when ready.
{
  const stats = createWhelpStats();
  check("the strip shows nothing when the skill is ready", hudModel(stats).skillText === "");
  check("the strip shows the cooldown rounded up", hudModel(stats, false, false, {}, 2.2).skillText === "SKILL 3s", hudModel(stats, false, false, {}, 2.2).skillText);
}

// Clan skills 02. REQ-147: the Cursed clan.
{
  const cursed = findClan("cursed");
  check("Cursed is the third clan", CLANS[2].id === "cursed" && cursed.name === "Cursed");
  check("Cursed's skill is Fireball", cursed.skills?.[0] === "fireball");
  check("Cursed has no clan attribute yet", cursed.attributes.length === 0);
  check("the shipped clan table passes its check", !throwsWith(() => validateClans(), ""));
  check("a Cursed member's slot holds Fireball", createPartyMember("keyboard", 0, "cursed").skill === "fireball");
  const rgb = (c: number): number[] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  const apart = (a: number, b: number): number => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
  const others: [string, number][] = [
    ...WHELP_COLORS.map((c, i): [string, number] => [`join colour ${i + 1}`, c]),
    ...Object.entries(EFFECT_COLORS).map(([k, c]): [string, number] => [`${k} colour`, c]),
    ...ENEMY_TYPES.filter((t) => t.color !== undefined).map((t): [string, number] => [`${t.name} colour`, t.color!]),
    ...CLANS.filter((c) => c.id !== "cursed").map((c): [string, number] => [`${c.name}'s colour`, c.color]),
  ];
  for (const [name, color] of others) {
    check(`Cursed's body is told apart from the ${name}`, apart(cursed.color, color) >= 60, `${Math.round(apart(cursed.color, color))}`);
  }
  check("Cursed's markings are told apart from its body", apart(cursed.color, cursed.marking) >= 60);
  const third = stepClanChoice({ clanIndex: 1, locked: false }, new Set(["right"]));
  check("the lobby's right from Drone reaches Cursed", third.clanIndex === 2 && clanChoiceText(third) === "< Cursed >");
  check("right past Cursed reaches Mystic and then Summoner, which wraps to Shadow", stepClanChoice(third, new Set(["right"])).clanIndex === 3 && stepClanChoice({ clanIndex: 3, locked: false }, new Set(["right"])).clanIndex === 4 && stepClanChoice({ clanIndex: 4, locked: false }, new Set(["right"])).clanIndex === 0);
  check("left from Shadow wraps to Summoner", stepClanChoice({ clanIndex: 0, locked: false }, new Set(["left"])).clanIndex === 4);
}

// REQ-148, REQ-149: the burst kind is in the table and checked, with the Fireball numbers.
{
  const fireball = findSkill("fireball");
  check("Fireball is a projectile-burst skill", fireball.kind === "projectile-burst");
  check("Fireball charges 3 s and cools down 6 s", fireball.chargeSec === 3 && fireball.cooldownSec === 6);
  if (fireball.kind === "projectile-burst") {
    check("Fireball is 2.5 times Attack, 200 px/s, 8 tiles, burst 1.5 tiles", fireball.multiplier === 2.5 && fireball.speedPx === 200 && fireball.reachTiles === 8 && fireball.burstRadiusTiles === 1.5);
  }
  const bad = (change: object): SkillDef[] => [{ ...fireball, ...change } as SkillDef];
  check("a zero burst radius fails and names the skill", throwsWith(() => validateSkills(bad({ burstRadiusTiles: 0 })), "Fireball in config/skills.ts needs a burst radius"));
  check("a zero speed fails and names the skill", throwsWith(() => validateSkills(bad({ speedPx: 0 })), "Fireball"));
  check("a zero reach fails and names the skill", throwsWith(() => validateSkills(bad({ reachTiles: 0 })), "Fireball"));
  check("a zero multiplier fails and names the skill", throwsWith(() => validateSkills(bad({ multiplier: 0 })), "Fireball"));
}

// REQ-150: the fireball flies by the projectile rules and reports where it ended.
{
  const FRAME = 1 / 60;
  const W = 1280;
  const H = 960;
  const right = { x: 1, y: 0 };
  const fly = (start: Parameters<typeof stepProjectile>[0], blocked: ReadonlySet<string>, targets: { position: { x: number; y: number }; defeated: boolean }[]) => {
    let state: typeof start | null = start;
    let step = stepProjectile(start, FRAME, blocked, targets, W, H);
    while (step.state && state) {
      state = step.state;
      step = stepProjectile(state, FRAME, blocked, targets, W, H);
    }
    return step;
  };
  const noBlocks = new Set<string>();
  const reach = rangePx(8);
  const open = fly(createSkillProjectile({ x: 100, y: 100 }, right, 200, reach), noBlocks, []);
  check("a fireball in the open ends at the end of its reach", open.hitIndex === -1 && Math.abs(open.endAt.x - (100 + reach)) < 1e-6, `${open.endAt.x}`);
  const creature = { position: { x: 100 + 3 * TILE_SIZE, y: 100 }, defeated: false };
  const onCreature = fly(createSkillProjectile({ x: 100, y: 100 }, right, 200, reach), noBlocks, [creature]);
  check("a fireball bursts on the first living creature", onCreature.hitIndex === 0 && onCreature.endAt.x < creature.position.x && onCreature.endAt.x > 100, `${onCreature.endAt.x}`);
  const dead = fly(createSkillProjectile({ x: 100, y: 100 }, right, 200, reach), noBlocks, [{ ...creature, defeated: true }]);
  check("a fireball passes a defeated creature", dead.hitIndex === -1);
  const wall = createBlockedTiles([{ kind: "wall", col: 5, row: 2 }]);
  const y = 2 * TILE_SIZE + TILE_SIZE / 2;
  const onWall = fly(createSkillProjectile({ x: TILE_SIZE, y }, right, 200, reach), wall, []);
  check("a fireball bursts at the last free point before a wall", onWall.hitIndex === -1 && onWall.endAt.x < 5 * TILE_SIZE && onWall.endAt.x > 5 * TILE_SIZE - 3, `${onWall.endAt.x}`);
  const point = fly(createSkillProjectile({ x: 5 * TILE_SIZE + 4, y }, right, 200, reach), wall, []);
  check("a fireball fired inside a wall bursts at the whelp", point.endAt.x === 5 * TILE_SIZE + 4 && point.endAt.y === y);
  const edge = fly(createSkillProjectile({ x: W - 10, y: 100 }, right, 200, reach), noBlocks, []);
  check("a fireball at the map edge bursts inside the map", edge.endAt.x <= W && edge.endAt.x >= W - 10);
}

// REQ-151: the burst hits every living creature within the radius, the edge included.
{
  const radius = rangePx(1.5);
  const at = { x: 200, y: 200 };
  const c = (dx: number, dy: number, defeated = false) => ({ position: { x: at.x + dx, y: at.y + dy }, defeated });
  const creatures = [c(0, 0), c(radius, 0), c(radius + 1, 0), c(0, -radius / 2), c(10, 10, true), c(-radius, 0.5)];
  const hit = burstTargets(at, creatures, radius);
  check("the burst hits creatures inside and on the radius", hit.join() === "0,1,3", hit.join());
  check("it skips a creature past the radius", !hit.includes(2) && !hit.includes(5));
  check("it skips a defeated creature", !hit.includes(4));
  check("a burst with nothing near hits nothing", burstTargets({ x: 0, y: 0 }, creatures, radius).length === 0);
  check("the burst damage is the Attack total times 2.5, rounded down", skillDamage(7, 2.5) === 17 && skillDamage(10, 2.5) === 25);
}

// Clan skills 03. REQ-156, REQ-157: the bolt kind and Lightning's numbers.
{
  const bolt = findSkill("lightning");
  check("Lightning is a bolt skill", bolt.kind === "bolt");
  check("Lightning charges 2 s and cools down 5 s", bolt.chargeSec === 2 && bolt.cooldownSec === 5);
  if (bolt.kind === "bolt") {
    check("Lightning is 1.5 times Attack, 8 tiles long and 1 tile wide", bolt.multiplier === 1.5 && bolt.reachTiles === 8 && bolt.widthTiles === 1);
    check("its effect is lightning with a chance of 1", bolt.effect.kind === "lightning" && bolt.effect.chance === 1);
  }
  const bad = (change: object): SkillDef[] => [{ ...bolt, ...change } as SkillDef];
  check("a zero width fails and names the skill", throwsWith(() => validateSkills(bad({ widthTiles: 0 })), "Lightning in config/skills.ts needs a width"));
  check("a zero reach fails and names the skill", throwsWith(() => validateSkills(bad({ reachTiles: 0 })), "Lightning"));
  check("a zero multiplier fails and names the skill", throwsWith(() => validateSkills(bad({ multiplier: 0 })), "Lightning"));
  check("a poison effect fails and names the skill", throwsWith(() => validateSkills(bad({ effect: poison(1) })), "Lightning in config/skills.ts needs a lightning effect"));
  check("a missing effect fails and names the skill", throwsWith(() => validateSkills(bad({ effect: undefined })), "Lightning"));
  check("a bad effect strength fails and names the skill", throwsWith(() => validateSkills(bad({ effect: lightning(2) })), "Lightning"));
}

// REQ-158, REQ-160: where the bolt ends and who it strikes.
{
  const east = { x: 1, y: 0 };
  const y = 2 * TILE_SIZE + TILE_SIZE / 2;
  const origin = { x: TILE_SIZE, y };
  const reach = rangePx(8);
  const open = boltEnd(origin, east, reach, new Set());
  check("a bolt in the open reaches its full length", Math.abs(open.x - (origin.x + reach)) < 1e-6 && open.y === y, `${open.x}`);
  const wall = createBlockedTiles([{ kind: "wall", col: 5, row: 2 }]);
  const stopped = boltEnd(origin, east, reach, wall);
  check("a bolt stops at the wall's face, the last free point", stopped.x <= 5 * TILE_SIZE && stopped.x > 5 * TILE_SIZE - 2, `${stopped.x}`);
  const edge = boltEnd({ x: 100, y: 100 }, east, 400, new Set(), { width: 150, height: 300 });
  check("a bolt stops at the map edge", edge.x <= 150 && edge.x > 148 && edge.y === 100, `${edge.x}`);
  const diagonal = boltEnd(origin, { x: Math.SQRT1_2, y: Math.SQRT1_2 }, reach, new Set());
  check("a diagonal bolt is the same length", Math.abs(Math.hypot(diagonal.x - origin.x, diagonal.y - origin.y) - reach) < 1e-6);
  const inside = boltEnd({ x: 5 * TILE_SIZE + 4, y }, east, reach, wall);
  check("a bolt from inside a wall has no length", inside.x === 5 * TILE_SIZE + 4 && inside.y === y);
  check("a bolt with no length hits nothing", boltTargets(inside, inside, [{ position: inside, defeated: false }], TILE_SIZE).length === 0);

  const end = { x: origin.x + reach, y };
  const at = (dx: number, dy: number, defeated = false) => ({ position: { x: origin.x + dx, y: y + dy }, defeated });
  const half = TILE_SIZE / 2;
  const creatures = [
    at(2 * TILE_SIZE, 0), // 0: on the line
    at(4 * TILE_SIZE, half), // 1: on the edge of the width, counts
    at(4 * TILE_SIZE, half + 1), // 2: just outside the width
    at(-TILE_SIZE, 0), // 3: behind the whelp
    at(reach + 1, 0), // 4: past the end
    at(reach, 0), // 5: on the end, counts
    at(2 * TILE_SIZE, 0, true), // 6: defeated
    at(6 * TILE_SIZE, -half), // 7: the other edge of the width, counts
  ];
  const hit = boltTargets(origin, end, creatures, TILE_SIZE);
  check("the bolt strikes every creature on the line", hit.join() === "0,1,5,7", hit.join());
  check("it skips creatures off the line, behind, past the end and defeated", [2, 3, 4, 6].every((i) => !hit.includes(i)));
  const shortEnd = { x: origin.x + 3 * TILE_SIZE, y };
  const shortHit = boltTargets(origin, shortEnd, creatures, TILE_SIZE);
  check("a creature beyond a wall the bolt stopped at is not hit", shortHit.join() === "0", shortHit.join());
  check("the bolt's damage is the Attack total times 1.5, rounded down", skillDamage(7, 1.5) === 10 && skillDamage(5, 1.5) === 7);
}

// Raise Dead 02. REQ-169: a clan holds a list of skills, checked at startup.
{
  const two = { ...CLANS[2], id: "two", name: "Two", skills: ["fireball", "power-swipe"] };
  check("Drone and Shadow hold one skill each, and Cursed two", clanSkillIds(findClan("drone")).length === 1 && clanSkillIds(findClan("shadow")).length === 1 && clanSkillIds(findClan("cursed")).join() === "fireball,raise-dead");
  check("a clan with two known skills passes", !throwsWith(() => validateClans([two]), ""));
  check("a repeated skill fails and names the clan", throwsWith(() => validateClans([{ ...two, skills: ["fireball", "fireball"] }]), "Clan Two in config/clans.ts lists the skill \"fireball\" twice"));
  check("an unknown skill in the list fails and names the clan", throwsWith(() => validateClans([{ ...two, skills: ["fireball", "nope"] }]), "Clan Two in config/clans.ts names the unknown skill \"nope\""));
  check("a skills value that is not a list fails and names the clan", throwsWith(() => validateClans([{ ...two, skills: "fireball" as never }]), "Clan Two"));
  check("an empty list is a clan with no skill", !throwsWith(() => validateClans([{ ...two, skills: [] }]), "") && clanSkillIds({ skills: [] }).length === 0);
  check("a missing list is a clan with no skill", clanSkillIds({}).length === 0);
}

// REQ-170: the equipped skill starts as the clan's first and changes only to the clan's own.
{
  const two = { ...CLANS[2], id: "two", name: "Two", skills: ["fireball", "power-swipe"] };
  const none = { ...CLANS[0], id: "none", name: "None", skills: [] };
  const clans = [...CLANS, two, none];
  const member = { ...createPartyMember("keyboard", 0, "cursed"), clan: "two" };
  check("the first of the clan's skills is the starting one", clanSkillIds(two)[0] === "fireball");
  check("a skill in the clan's list can be equipped", equipSkill(member, "power-swipe", clans) && member.skill === "power-swipe");
  check("a skill outside the clan's list is refused and changes nothing", !equipSkill(member, "lightning", clans) && member.skill === "power-swipe");
  check("an unknown skill id is refused", !equipSkill(member, "nope", clans) && member.skill === "power-swipe");
  const wanderer = { ...member, clan: "none", skill: null };
  check("a clan with no skill refuses every skill", !equipSkill(wanderer, "fireball", clans) && wanderer.skill === null);
  const real = createPartyMember("keyboard", 0, "drone");
  check("a shipped clan's member can equip its own skill and not another's", equipSkill(real, "power-swipe") && !equipSkill(real, "fireball") && real.skill === "power-swipe");
  const second = createPartyMember("pad:0", 1, "drone");
  equipSkill(second, "power-swipe");
  check("two members keep their own choice", real.skill === second.skill && real !== second);
}

// REQ-171: cycling wraps at both ends, and the row reads between < and >.
{
  const ids = ["a", "b", "c"];
  check("right goes to the next skill", cycleSkill(ids, "a", 1) === "b");
  check("left goes to the previous skill", cycleSkill(ids, "c", -1) === "b");
  check("right past the last wraps to the first", cycleSkill(ids, "c", 1) === "a");
  check("left past the first wraps to the last", cycleSkill(ids, "a", -1) === "c");
  check("a current skill that is not listed gives the first", cycleSkill(ids, "z", 1) === "a" && cycleSkill(ids, null, -1) === "a");
  check("one skill cycles to itself", cycleSkill(["a"], "a", 1) === "a");
  check("no skills gives none", cycleSkill([], "a", 1) === null);
  check("the row reads between < and >", skillRowText("Fireball") === "< Fireball >");
}

// REQ-172: the pick is applied when the menu closes, once, and only if it is a change to one of the clan's own skills.
{
  const two = { ...CLANS[2], id: "two", name: "Two", skills: ["fireball", "power-swipe"] };
  const clans = [...CLANS, two];
  const member = () => ({ ...createPartyMember("keyboard", 0, "cursed"), clan: "two", skill: "fireball" as string | null });
  const state = { phase: "charging" as const, chargeSec: 0.5, cooldownSec: 2, blocked: false };
  const m = member();
  const out = swapSkill(m, "fireball", "power-swipe", state, clans);
  check("a changed pick is applied to the slot", out !== null && m.skill === "power-swipe");
  check("it returns the state with the charge ended and the cooldown kept", out?.phase === "idle" && out.chargeSec === 0 && out.cooldownSec === 2 && out.blocked);
  const same = member();
  check("the same pick changes nothing", swapSkill(same, "fireball", "fireball", state, clans) === null && same.skill === "fireball");
  const refused = member();
  check("a skill the clan lacks changes nothing", swapSkill(refused, "fireball", "lightning", state, clans) === null && refused.skill === "fireball");
  check("no pick changes nothing", swapSkill(member(), "fireball", null, state, clans) === null);
  const empty = { ...member(), skill: null };
  check("a whelp with an empty slot can be given a skill of its clan", swapSkill(empty, null, "fireball", state, clans) !== null && empty.skill === "fireball");
}

// REQ-173: a swap keeps the slot's running cooldown and ends a charge with none started.
{
  const charging = run({ ...idle(), cooldownSec: 0 }, 2, true).s;
  const swapped = interruptSkill(charging);
  check("a swap ends a charge with no cooldown started", swapped.phase === "idle" && swapped.cooldownSec === 0 && swapped.chargeSec === 0);
  const cooling = { ...idle(), cooldownSec: 3.5 };
  check("a swap keeps a running cooldown", interruptSkill(cooling).cooldownSec === 3.5);
  const after = stepSkill(interruptSkill(cooling), DT, false, DEF, true);
  check("the kept cooldown still counts down after the swap", after.skill.cooldownSec === 3.25);
  check("a swap needs a fresh press before the next charge", run(interruptSkill(cooling), 40, true).s.phase === "idle");
}

// Raise Dead 03. REQ-175, REQ-176: the raise kind and Raise Dead's numbers.
{
  const raise = findSkill("raise-dead");
  check("Raise Dead is a raise skill", raise.kind === "raise");
  check("Raise Dead charges 2.5 s and cools down 8 s", raise.chargeSec === 2.5 && raise.cooldownSec === 8);
  if (raise.kind === "raise") {
    check("its ring is 4 tiles ahead with a 3 tile radius", raise.distanceTiles === 4 && raise.radiusTiles === 3);
    check("it raises 3 at most, 3 minions at once, for 20 s, with half the HP", raise.maxRaised === 3 && raise.minionLimit === 3 && raise.minionLifeSec === 20 && raise.hpFraction === 0.5);
  }
  const bad = (change: object): SkillDef[] => [{ ...raise, ...change } as SkillDef];
  check("a zero distance fails and names the skill", throwsWith(() => validateSkills(bad({ distanceTiles: 0 })), "Raise Dead in config/skills.ts needs a distance"));
  check("a zero ring radius fails and names the skill", throwsWith(() => validateSkills(bad({ radiusTiles: 0 })), "Raise Dead in config/skills.ts needs a ring radius"));
  check("a zero minion life fails and names the skill", throwsWith(() => validateSkills(bad({ minionLifeSec: 0 })), "Raise Dead in config/skills.ts needs a minion life"));
  check("a most-raised of zero fails and names the skill", throwsWith(() => validateSkills(bad({ maxRaised: 0 })), "Raise Dead in config/skills.ts needs a most raised"));
  check("a fractional minion limit fails and names the skill", throwsWith(() => validateSkills(bad({ minionLimit: 1.5 })), "Raise Dead in config/skills.ts needs a minion limit"));
  check("an HP share of zero fails and names the skill", throwsWith(() => validateSkills(bad({ hpFraction: 0 })), "Raise Dead in config/skills.ts needs an HP share"));
  check("an HP share above one fails and names the skill", throwsWith(() => validateSkills(bad({ hpFraction: 1.5 })), "Raise Dead"));
  check("Cursed starts on Fireball", clanSkillIds(findClan("cursed"))[0] === "fireball" && createPartyMember("keyboard", 0, "cursed").skill === "fireball");
  check("Cursed can equip Raise Dead and not Lightning", (() => { const m = createPartyMember("keyboard", 0, "cursed"); return equipSkill(m, "raise-dead") && !equipSkill(m, "lightning") && m.skill === "raise-dead"; })());
  const started = run(run(idle(), 4, true).s, 1, false).s;
  check("a use starts the cooldown", started.cooldownSec === DEF.cooldownSec);
  check("a use that did nothing is refunded its cooldown, keeping the rest", refundCooldown(started).cooldownSec === 0 && refundCooldown(started).phase === "idle" && refundCooldown(started).blocked === started.blocked);
  check("after a refund a fresh press charges again", run(run(refundCooldown(started), 1, false).s, 1, true).s.phase === "charging");
  check("the marker reaches the ring's centre for Raise Dead", skillMarkerTiles(raise) === 4 && skillRingTiles(raise) === 3);
  check("the marker reaches the reach for the others, with no ring", skillMarkerTiles(findSkill("fireball")) === 8 && skillRingTiles(findSkill("fireball")) === 0 && skillRingTiles(SWIPE) === 0);
}

// Mystic and Summoner clans 01. REQ-MS-1, REQ-MS-2, REQ-MS-4.
{
  const mystic = findClan("mystic");
  check("Mystic is the fourth clan with Arcane Nova", CLANS[3].id === "mystic" && mystic.skills?.[0] === "arcane-nova");
  const rgb = (c: number): number[] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  const apart = (a: number, b: number): number => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
  const others: [string, number][] = [
    ...WHELP_COLORS.map((c, i): [string, number] => [`join colour ${i + 1}`, c]),
    ...Object.entries(EFFECT_COLORS).map(([k, c]): [string, number] => [`${k} colour`, c]),
    ...ENEMY_TYPES.filter((t) => t.color !== undefined).map((t): [string, number] => [`${t.name} colour`, t.color!]),
    ...CLANS.filter((c) => c.id !== "mystic").map((c): [string, number] => [`${c.name}'s colour`, c.color]),
  ];
  for (const [name, color] of others) {
    check(`Mystic's body is told apart from the ${name}`, apart(mystic.color, color) >= 60, `${Math.round(apart(mystic.color, color))}`);
  }
  check("Mystic's markings are told apart from its body", apart(mystic.color, mystic.marking) >= 60);
  for (const c of CLANS.filter((c) => c.id !== "mystic")) {
    check(`Mystic's markings are told apart from ${c.name}'s markings`, apart(mystic.marking, c.marking) >= 60, `${Math.round(apart(mystic.marking, c.marking))}`);
  }
  const nova = findSkill("arcane-nova");
  check("Arcane Nova is a full-circle sweep", nova.kind === "sweep" && nova.halfAngleDeg === 180);
  const reach = 3 * TILE_SIZE;
  const at = (x: number, y: number) => ({ position: { x: 500 + x, y: 500 + y }, defeated: false });
  const ring = [at(reach, 0), at(-reach, 0), at(0, reach), at(0, -reach), at(0, 0), at(reach + 1, 0), { ...at(10, 0), defeated: true }];
  const hit = sweepTargets({ x: 500, y: 500 }, { x: 1, y: 0 }, ring, reach, 180);
  check("a full circle hits every living creature in reach on all sides, none beyond", hit.join() === "0,1,2,3,4", hit.join());
  check("Arcane Nova's marker is a ring around the whelp", skillMarkerTiles(nova) === 0 && skillRingTiles(nova) === 3);
  const used = (clanId: string): number => {
    const def = clanSkillDef(findClan(clanId), nova);
    const ready: SkillState = { phase: "ready", chargeSec: def.chargeSec, cooldownSec: 0, blocked: false };
    return stepSkill(ready, DT, false, def, true).skill.cooldownSec;
  };
  check("a Mystic's use starts the shortened cooldown", used("mystic") === nova.cooldownSec * 0.75, `${used("mystic")}`);
  check("a Drone's use of the same skill starts the full cooldown", used("drone") === nova.cooldownSec);
  check("the table's Arcane Nova keeps its cooldown", findSkill("arcane-nova").cooldownSec === 6);
  check("a Drone's Power Swipe cooldown is the table's", clanSkillDef(findClan("drone"), findSkill("power-swipe")).cooldownSec === 4);
  check("the multiplier is rounded down", skillDamage(7, 1.5) === 10);
}

// Mystic and Summoner clans 02. REQ-MS-6, REQ-MS-7, REQ-MS-14 (the minion rules are in tests/minion.test.ts).
{
  const summoner = findClan("summoner");
  check("Summoner is the fifth clan with Summon", CLANS[4].id === "summoner" && summoner.skills?.join() === "summon");
  const rgb = (c: number): number[] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  const apart = (a: number, b: number): number => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
  const others: [string, number][] = [
    ...WHELP_COLORS.map((c, i): [string, number] => [`join colour ${i + 1}`, c]),
    ...Object.entries(EFFECT_COLORS).map(([k, c]): [string, number] => [`${k} colour`, c]),
    ...ENEMY_TYPES.filter((t) => t.color !== undefined).map((t): [string, number] => [`${t.name} colour`, t.color!]),
    ...CLANS.filter((c) => c.id !== "summoner").map((c): [string, number] => [`${c.name}'s colour`, c.color]),
  ];
  for (const [name, color] of others) {
    check(`Summoner's body is told apart from the ${name}`, apart(summoner.color, color) >= 60, `${Math.round(apart(summoner.color, color))}`);
  }
  check("Summoner's markings are told apart from its body", apart(summoner.color, summoner.marking) >= 60);
  for (const c of CLANS.filter((c) => c.id !== "summoner")) {
    check(`Summoner's markings are told apart from ${c.name}'s markings`, apart(summoner.marking, c.marking) >= 60, `${Math.round(apart(summoner.marking, c.marking))}`);
  }
  const summon = findSkill("summon");
  check("Summon is a summon skill", summon.kind === "summon");
  if (summon.kind === "summon") {
    check("it calls blobs, two a use, up to 4, for 20 s at full HP", summon.types.join() === "blob" && summon.count === 2 && summon.minionLimit === 4 && summon.minionLifeSec === 20 && summon.hpFraction === 1);
  }
  const bad = (change: object): SkillDef[] => [{ ...summon, ...change } as SkillDef];
  check("the table passes", !throwsWith(() => validateSkills(), ""));
  check("an unknown type fails and names the skill", throwsWith(() => validateSkills(bad({ types: ["nope"] })), "Summon in config/skills.ts summons the unknown creature type"));
  check("no type fails and names the skill", throwsWith(() => validateSkills(bad({ types: [] })), "Summon in config/skills.ts needs at least one"));
  check("a count of zero fails and names the skill", throwsWith(() => validateSkills(bad({ count: 0 })), "Summon in config/skills.ts needs a count"));
  check("a minion limit of zero fails", throwsWith(() => validateSkills(bad({ minionLimit: 0 })), "Summon in config/skills.ts needs a minion limit"));
  check("a zero life fails", throwsWith(() => validateSkills(bad({ minionLifeSec: 0 })), "Summon in config/skills.ts needs a minion life"));
  check("an HP share of zero fails", throwsWith(() => validateSkills(bad({ hpFraction: 0 })), "Summon in config/skills.ts needs an HP share"));
  check("an HP share above one fails", throwsWith(() => validateSkills(bad({ hpFraction: 1.1 })), "Summon in config/skills.ts needs an HP share"));
  check("Summon has no marker", summon.kind === "summon" && skillMarkerTiles(summon) === 0 && skillRingTiles(summon) === 0);
  check("Summoner lists its minion life", clanAttributeLines(summoner).join("|") === "Minion life +50%", clanAttributeLines(summoner).join("|"));
  check("a Summoner's 20 s minion lives 30 s", clanMinionLife(summoner, 20) === 30);
  check("a Cursed whelp's minion life is unchanged", clanMinionLife(findClan("cursed"), 20) === 20);
  check("a life is rounded up", clanMinionLife(summoner, 15) === 23 && clanMinionLife(summoner, 21) === 32);
  const withAttr = (increase: unknown): Clan[] => [{ ...summoner, attributes: [{ kind: "minion-life", increase } as ClanAttribute] }];
  check("a minion life share of 0 fails and names the clan", throwsWith(() => validateClans(withAttr(0)), "Clan Summoner"));
  check("a non-number minion life share fails", throwsWith(() => validateClans(withAttr("x")), "minion life share"));
}

// Support magic 01. REQ-SUP-1 to REQ-SUP-6.
{
  const healSkill = findSkill("heal");
  check("Heal is a support skill that charges 1.5 s and cools down 8 s", healSkill.kind === "support" && healSkill.chargeSec === 1.5 && healSkill.cooldownSec === 8);
  check("the shipped skill table passes its check", !throwsWith(() => validateSkills(), ""));
  const bad = (change: object): SkillDef[] => [{ ...healSkill, ...change } as SkillDef];
  check("an unknown action fails and names the skill", throwsWith(() => validateSkills(bad({ action: { kind: "bless" } })), "Heal in config/skills.ts has an unknown action"));
  check("a negative distance fails and names the skill", throwsWith(() => validateSkills(bad({ distanceTiles: -1 })), "Heal in config/skills.ts needs a distance"));
  check("a negative radius fails and names the skill", throwsWith(() => validateSkills(bad({ radiusTiles: -1 })), "Heal in config/skills.ts needs a ring radius"));
  check("a zero distance and radius are allowed", !throwsWith(() => validateSkills(bad({ distanceTiles: 0, radiusTiles: 0 })), ""));
  check("a missing cue colour fails", throwsWith(() => validateSkills(bad({ color: undefined })), "cue colour"));
  check("a heal share above 1 fails", throwsWith(() => validateSkills(bad({ action: { kind: "heal", fraction: 1.5 } })), "heal share"));

  const centre = { x: 100, y: 100 };
  const w = (x: number, y: number, up = true) => ({ position: { x, y }, up });
  const ring = whelpsInRing(centre, [w(100, 100), w(130, 100), w(131, 100), w(100, 70, false), w(0, 0)], 30);
  check("a whelp inside the ring, the caster's own place and the edge included, is in it", ring.join() === "0,1", ring.join());
  check("a downed whelp is not in the ring", !ring.includes(3));

  const stats = (hp: number) => ({ ...createWhelpStats(), maxHp: 10, hp });
  const a = stats(2);
  check("Heal restores a share of the maximum, rounded up", heal(a, 0.25) === 3 && a.hp === 5);
  const b = stats(9);
  check("Heal never goes above the maximum", heal(b, 0.5) === 1 && b.hp === 10);
  const c = stats(10);
  check("a whelp at full HP gains none", heal(c, 0.4) === 0 && c.hp === 10);

  check("the ring's marker and radius show while charging", skillMarkerTiles(healSkill) === 2 && skillRingTiles(healSkill) === 3);
  check("a use that changes no one starts no cooldown", refundCooldown({ ...createSkillState(), cooldownSec: 8 }).cooldownSec === 0);

  const mystic = findClan("mystic");
  check("Mystic's skill list is Arcane Nova, Heal, then Haste (REQ-SUP-12)", mystic.skills?.join() === "arcane-nova,heal,haste");
  check("a Mystic's Stats tab cycles the three", cycleSkill(clanSkillIds(mystic), "heal", 1) === "haste" && cycleSkill(clanSkillIds(mystic), "haste", 1) === "arcane-nova" && cycleSkill(clanSkillIds(mystic), "arcane-nova", -1) === "haste");

  const rgb = (col: number): number[] => [(col >> 16) & 255, (col >> 8) & 255, col & 255];
  const apart = (x: number, y: number): number => Math.hypot(...rgb(x).map((v, i) => v - rgb(y)[i]));
  const heals = healSkill.kind === "support" ? healSkill.color : 0;
  const others: [string, number][] = [
    ...WHELP_COLORS.map((col, i): [string, number] => [`join colour ${i + 1}`, col]),
    ...Object.entries(EFFECT_COLORS).map(([k, col]): [string, number] => [`${k} colour`, col]),
    ...ENEMY_TYPES.filter((t) => t.color !== undefined).map((t): [string, number] => [`${t.name} colour`, t.color!]),
    ...CLANS.flatMap((cl): [string, number][] => [[`${cl.name}'s colour`, cl.color], [`${cl.name}'s markings`, cl.marking]]),
  ];
  for (const [name, col] of others) {
    check(`Heal's cue is told apart from the ${name}`, apart(heals, col) >= 40, `${Math.round(apart(heals, col))}`);
  }

  // Support magic 02: Haste.
  const hasteSkill = findSkill("haste");
  check("Haste is a support skill with a haste action", hasteSkill.kind === "support" && hasteSkill.action.kind === "haste");
  const hasteBad = (change: object): SkillDef[] => [{ ...hasteSkill, ...change } as SkillDef];
  const hasteAction = (effect: object): object => ({ action: { kind: "haste", effect } });
  check("the shipped Haste passes", !throwsWith(() => validateSkills(hasteBad({})), ""));
  check("a haste multiplier of zero fails, naming the skill", throwsWith(() => validateSkills(hasteBad(hasteAction(haste(1, { multiplier: 0 })))), "Haste"));
  check("a haste duration of zero fails", throwsWith(() => validateSkills(hasteBad(hasteAction(haste(1, { durationSec: 0 })))), "durationSec"));
  check("a haste chance below 1 fails", throwsWith(() => validateSkills(hasteBad(hasteAction(haste(0.5)))), "chance of 1"));
  const hasteEffect = hasteSkill.kind === "support" && hasteSkill.action.kind === "haste" ? hasteSkill.action.effect : haste(1);
  const hasted = applyEffect(NO_EFFECTS, hasteEffect);
  check("haste multiplies speed by 1.5", stepEffects(hasted, 1 / 60).speedFactor === 1.5);
  check("haste and freeze multiply to 0.75", Math.abs(stepEffects(applyEffect(hasted, { kind: "freeze", chance: 1, slow: 0.5, durationSec: 5 }), 1 / 60).speedFactor - 0.75) < 1e-9);
  let run = hasted;
  for (let i = 0; i < 60 * 3; i++) run = stepEffects(run, 1 / 60).effects;
  check("a repeat restarts the timer and does not stack", applyEffect(run, hasteEffect).haste?.leftSec === 8 && stepEffects(applyEffect(run, hasteEffect), 1 / 60).speedFactor === 1.5);
  for (let i = 0; i < 60 * 8; i++) run = stepEffects(run, 1 / 60).effects;
  check("haste ends on its own after 8 seconds", run.haste === undefined && stepEffects(run, 1 / 60).speedFactor === 1);
  check("the Stats tab lists haste while it lasts", hasteText(hasted) === "Haste 8s" && hasteText(NO_EFFECTS) === null);
  check("the strip shows a haste icon", hudOf(createWhelpStats(), false, false, hasted).effects.join() === "haste");
  check("nothing resists haste, and scaleEffect keeps it", resistTo({ poison: 1, freeze: 1, lightning: 1 }, "haste") === 0 && scaleEffect(haste(1), 0)?.kind === "haste");
  check("a weapon with a haste effect fails", throwsWith(() => validateWeapons([{ ...WEAPONS[0], effect: haste(1) }]), "haste"));
  check("a clan on-hit haste fails", throwsWith(() => validateClans([{ ...CLANS[0], attributes: [{ kind: "on-hit-effect", effect: haste(1) }] }]), "haste"));
  const hasteCue = hasteSkill.kind === "support" ? hasteSkill.color : 0;
  for (const [name, col] of others) {
    check(`Haste's cue is told apart from the ${name}`, apart(hasteCue, col) >= 40, `${Math.round(apart(hasteCue, col))}`);
  }
}

console.log(failures === 0 ? "All skill checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
