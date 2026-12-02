// Checks for the skill slot and charge (Clan skills 01): the table check, the charge state machine, steering, the sweep's
// targets and damage, the SKILL control and its touch button, the clan's skill and the party slot. Run with `npm test`.
// Pure state only, so no Phaser is loaded.
import { CONTROLS, GAMEPAD_BUTTONS, KEYBOARD_BINDINGS, gamepadButtonIndex } from "../src/config/input";
import { CLANS } from "../src/config/clans";
import { SKILLS, SkillDef } from "../src/config/skills";
import { TOUCH_LAYOUT } from "../src/config/touch";
import { createAimState, steerAim } from "../src/state/aim";
import { findClan, validateClans } from "../src/state/clans";
import { hudModel } from "../src/state/hud";
import { createParty, createPartyMember } from "../src/state/party";
import { chargeFraction, createSkillState, findSkill, interruptSkill, isCharging, skillDamage, SkillState, stepSkill, sweepTargets, validateSkills } from "../src/state/skill";
import { createWhelpStats } from "../src/state/whelpStats";
import { TILE_SIZE } from "../src/config/map";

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
  check("Drone's skill is Power Swipe", findClan("drone").skill === "power-swipe");
  check("Shadow has no skill yet", findClan("shadow").skill === undefined);
  const unknown = [{ ...CLANS[1], skill: "nope" }];
  check("a clan naming an unknown skill fails and names the clan", throwsWith(() => validateClans(unknown), "Clan Drone in config/clans.ts names the unknown skill \"nope\""));
  check("a clan with no skill passes", !throwsWith(() => validateClans([CLANS[0]]), ""));
  const drone = createPartyMember("keyboard", 0, "drone");
  const shadow = createPartyMember("keyboard", 0, "shadow");
  check("a Drone member's slot holds Power Swipe", drone.skill === "power-swipe");
  check("a Shadow member's slot is empty", shadow.skill === null);
  check("createParty fills each slot from its clan", createParty(["keyboard", "pad:0"], ["drone", "shadow"]).map((m) => m.skill).join() === "power-swipe,");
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

console.log(failures === 0 ? "All skill checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
