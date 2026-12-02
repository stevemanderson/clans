// Skill rules (Clan skills 01). Pure functions with no Phaser import, so they can be checked without a renderer.
// The charge is a small state machine stepped once a frame per whelp: hold SKILL to charge, release when ready to use it.
// Nothing here names a device or a key: the input layer says whether the skill control is held (REQ-145).
import { ENEMY_TYPES } from "../config/enemy-types";
import { SKILL_KINDS, SKILLS, SkillDef, SUPPORT_ACTION_KINDS } from "../config/skills";
import { isInAttackRange } from "./combat";
import { unitOrNull } from "./aim";
import { Vec2 } from "./movement";
import { TILE_SIZE } from "../config/map";
import { boxHitsBlockedTile } from "./obstacles";
import { validateEffect } from "./effects";

export type SkillPhase = "idle" | "charging" | "ready";

export interface SkillState {
  phase: SkillPhase;
  // Seconds held so far while charging; the full charge time once ready; zero when idle.
  chargeSec: number;
  // Seconds until a charge can start again. Zero means it can start now (REQ-140).
  cooldownSec: number;
  // True after a charge was cancelled by an interrupt, or a press was made on cooldown, or the button was already held when
  // the state was made. A charge starts only from a fresh press, so it stays set until the button is let go (edge cases).
  blocked: boolean;
}

export interface SkillStep {
  skill: SkillState;
  // True on the frame a ready skill is released: the scene uses it now (REQ-137).
  used: boolean;
}

// A new whelp, or one that has just respawned, is idle with no cooldown. It is blocked, so a button held from the last scene
// or through the respawn does not start a charge.
export function createSkillState(): SkillState {
  return { phase: "idle", chargeSec: 0, cooldownSec: 0, blocked: true };
}

// A charge ended by something other than the player (REQ-141): back to idle with no cooldown started, and the cooldown that was
// running kept. The button must be let go before the next charge.
export function interruptSkill(s: SkillState): SkillState {
  return { phase: "idle", chargeSec: 0, cooldownSec: s.cooldownSec, blocked: true };
}

// Advances the skill one frame (REQ-136, REQ-137, REQ-140, REQ-141). `held` is whether SKILL is down. `canCharge` is false while the
// whelp is stalled, down or on a map that has no skills, and ends any charge with no cooldown.
export function stepSkill(s: SkillState, dtSec: number, held: boolean, def: Pick<SkillDef, "chargeSec" | "cooldownSec">, canCharge: boolean): SkillStep {
  const cooldownSec = Math.max(0, s.cooldownSec - dtSec);
  if (!canCharge) {
    return { skill: { phase: "idle", chargeSec: 0, cooldownSec, blocked: held }, used: false };
  }
  if (!held) {
    // Let go: a ready charge is used and starts the cooldown, a short one is cancelled for free, and the block is lifted.
    if (s.phase === "ready") {
      return { skill: { phase: "idle", chargeSec: 0, cooldownSec: def.cooldownSec, blocked: false }, used: true };
    }
    return { skill: { phase: "idle", chargeSec: 0, cooldownSec, blocked: false }, used: false };
  }
  if (s.phase === "idle") {
    // A press while blocked or cooling down is ignored, and not queued for when the cooldown ends.
    if (s.blocked || cooldownSec > 0) {
      return { skill: { phase: "idle", chargeSec: 0, cooldownSec, blocked: true }, used: false };
    }
    return { skill: chargeTo(0 + dtSec, cooldownSec, def.chargeSec), used: false };
  }
  return { skill: chargeTo(s.chargeSec + dtSec, cooldownSec, def.chargeSec), used: false };
}

function chargeTo(chargeSec: number, cooldownSec: number, fullSec: number): SkillState {
  if (chargeSec >= fullSec) {
    return { phase: "ready", chargeSec: fullSec, cooldownSec, blocked: false };
  }
  return { phase: "charging", chargeSec, cooldownSec, blocked: false };
}

// True while the whelp is held in place by its skill (REQ-138).
export function isCharging(s: SkillState): boolean {
  return s.phase !== "idle";
}

// How full the charge is, 0 to 1, for the meter (REQ-142).
export function chargeFraction(s: SkillState, def: Pick<SkillDef, "chargeSec">): number {
  return def.chargeSec > 0 ? Math.min(1, s.chargeSec / def.chargeSec) : 1;
}

// Indices of every living creature within `reachPx` of the whelp and inside the arc of `halfAngleDeg` either side of `aim` (REQ-144).
// A creature on the whelp's own centre has no direction and counts as inside, as in the attack's cone. The edge counts as in.
export function sweepTargets(
  whelp: Vec2,
  aim: Vec2,
  creatures: ReadonlyArray<{ position: Vec2; defeated: boolean }>,
  reachPx: number,
  halfAngleDeg: number,
): number[] {
  const minCos = Math.cos((halfAngleDeg * Math.PI) / 180) - 1e-9;
  const out: number[] = [];
  creatures.forEach((c, i) => {
    if (c.defeated || !isInAttackRange(whelp, c.position, reachPx)) {
      return;
    }
    const to = unitOrNull({ x: c.position.x - whelp.x, y: c.position.y - whelp.y });
    if (!to || aim.x * to.x + aim.y * to.y >= minCos) {
      out.push(i);
    }
  });
  return out;
}

// Indices of every living creature whose centre is within `radiusPx` of the burst point (Clan skills 02, REQ-151). The edge counts as in.
export function burstTargets(point: Vec2, creatures: ReadonlyArray<{ position: Vec2; defeated: boolean }>, radiusPx: number): number[] {
  const out: number[] = [];
  creatures.forEach((c, i) => {
    if (!c.defeated && isInAttackRange(point, c.position, radiusPx)) {
      out.push(i);
    }
  });
  return out;
}

// Where a bolt from `origin` along `dir` ends: `reachPx` away, or the last free point before the first blocked tile, whichever is
// nearer, and never past the map edge when `map` is given (Clan skills 03, REQ-158). The path is walked in 1 px steps, as a projectile's is. A bolt from a blocked point ends at the origin.
export function boltEnd(origin: Vec2, dir: Vec2, reachPx: number, blocked: ReadonlySet<string>, map?: { width: number; height: number }): Vec2 {
  let free: Vec2 = { ...origin };
  const steps = Math.ceil(reachPx);
  for (let i = 0; i <= steps; i++) {
    const along = Math.min(i, reachPx);
    const point = { x: origin.x + dir.x * along, y: origin.y + dir.y * along };
    // The map edge stops a bolt as it stops a projectile.
    if (boxHitsBlockedTile(point, 0, TILE_SIZE, blocked) || (map && (point.x < 0 || point.y < 0 || point.x > map.width || point.y > map.height))) {
      return free;
    }
    free = point;
  }
  return free;
}

// Indices of every living creature whose centre is within half of `widthPx` of the line from `origin` to `end`, and along it: no
// round cap past either end, so a creature just behind the wall the bolt stopped at is not hit (REQ-158). A bolt with no length hits nothing.
export function boltTargets(
  origin: Vec2,
  end: Vec2,
  creatures: ReadonlyArray<{ position: Vec2; defeated: boolean }>,
  widthPx: number,
): number[] {
  const dx = end.x - origin.x;
  const dy = end.y - origin.y;
  const len = Math.hypot(dx, dy);
  if (len <= 1e-9) {
    return [];
  }
  const ux = dx / len;
  const uy = dy / len;
  const out: number[] = [];
  creatures.forEach((c, i) => {
    if (c.defeated) {
      return;
    }
    const rx = c.position.x - origin.x;
    const ry = c.position.y - origin.y;
    const along = rx * ux + ry * uy;
    const across = Math.abs(-rx * uy + ry * ux);
    if (along >= 0 && along <= len + 1e-9 && across <= widthPx / 2 + 1e-9) {
      out.push(i);
    }
  });
  return out;
}

// The damage of a skill: the Attack total times the multiplier, rounded down (REQ-144).
export function skillDamage(attackTotal: number, multiplier: number): number {
  return Math.floor(attackTotal * multiplier);
}

// Checks the skill table at startup, so a bad entry fails at startup and not in play (REQ-131). Every error names the skill.
export function validateSkills(table: readonly SkillDef[] = SKILLS): void {
  const ids = new Set<string>();
  for (const s of table) {
    const owner = `Skill ${s.name ?? s.id} in config/skills.ts`;
    if (!SKILL_KINDS.includes(s.kind)) {
      throw new Error(`${owner} has an unknown kind "${String(s.kind)}". Use ${SKILL_KINDS.map((k) => `"${k}"`).join(" or ")}.`);
    }
    if (ids.has(s.id)) {
      throw new Error(`Two skills share the id "${s.id}". Fix config/skills.ts.`);
    }
    ids.add(s.id);
    if (typeof s.name !== "string" || s.name === "") {
      throw new Error(`Skill "${s.id}" in config/skills.ts has no name.`);
    }
    if (!(s.chargeSec > 0) || !Number.isFinite(s.chargeSec)) {
      throw new Error(`${owner} needs a charge time above zero.`);
    }
    if (!(s.cooldownSec >= 0) || !Number.isFinite(s.cooldownSec)) {
      throw new Error(`${owner} needs a cooldown of zero or more.`);
    }
    if (s.kind === "sweep") {
      if (!(s.multiplier > 0) || !Number.isFinite(s.multiplier)) {
        throw new Error(`${owner} needs a damage multiplier above zero.`);
      }
      if (!(s.reachTiles > 0) || !Number.isFinite(s.reachTiles)) {
        throw new Error(`${owner} needs a reach above zero.`);
      }
      if (!(s.halfAngleDeg > 0 && s.halfAngleDeg <= 180)) {
        throw new Error(`${owner} needs a half-angle above 0 and up to 180 degrees.`);
      }
    } else if (s.kind === "raise") {
      // Raise Dead 03, REQ-175.
      for (const [field, value] of [
        ["distance", s.distanceTiles],
        ["ring radius", s.radiusTiles],
        ["minion life", s.minionLifeSec],
      ] as const) {
        if (!(value > 0) || !Number.isFinite(value)) {
          throw new Error(`${owner} needs a ${field} above zero.`);
        }
      }
      for (const [field, value] of [
        ["most raised", s.maxRaised],
        ["minion limit", s.minionLimit],
      ] as const) {
        if (!Number.isInteger(value) || value < 1) {
          throw new Error(`${owner} needs a ${field} that is a whole number of at least 1.`);
        }
      }
      if (!(s.hpFraction > 0 && s.hpFraction <= 1)) {
        throw new Error(`${owner} needs an HP share above 0 and up to 1.`);
      }
    } else if (s.kind === "summon") {
      // Mystic and Summoner clans 02, REQ-MS-7.
      if (!Array.isArray(s.types) || s.types.length === 0) {
        throw new Error(`${owner} needs at least one creature type to summon.`);
      }
      for (const id of s.types) {
        if (!ENEMY_TYPES.some((t) => t.id === id)) {
          throw new Error(`${owner} summons the unknown creature type "${String(id)}". Name a type in config/enemy-types.ts.`);
        }
      }
      for (const [field, value] of [
        ["count", s.count],
        ["minion limit", s.minionLimit],
      ] as const) {
        if (!Number.isInteger(value) || value < 1) {
          throw new Error(`${owner} needs a ${field} that is a whole number of at least 1.`);
        }
      }
      if (!(s.minionLifeSec > 0) || !Number.isFinite(s.minionLifeSec)) {
        throw new Error(`${owner} needs a minion life above zero.`);
      }
      if (!(s.hpFraction > 0 && s.hpFraction <= 1)) {
        throw new Error(`${owner} needs an HP share above 0 and up to 1.`);
      }
    } else if (s.kind === "support") {
      // Support magic 01, REQ-SUP-1.
      if (typeof s.action !== "object" || s.action === null || !SUPPORT_ACTION_KINDS.includes(s.action.kind)) {
        throw new Error(`${owner} has an unknown action "${String((s.action as { kind?: unknown } | null)?.kind)}". Use ${SUPPORT_ACTION_KINDS.map((k) => `"${k}"`).join(" or ")}.`);
      }
      for (const [field, value] of [
        ["distance", s.distanceTiles],
        ["ring radius", s.radiusTiles],
      ] as const) {
        if (!(value >= 0) || !Number.isFinite(value)) {
          throw new Error(`${owner} needs a ${field} of zero or more.`);
        }
      }
      if (!Number.isInteger(s.color) || s.color < 0 || s.color > 0xffffff) {
        throw new Error(`${owner} needs a cue colour from 0 to 0xffffff.`);
      }
      if (s.action.kind === "heal" && !(s.action.fraction > 0 && s.action.fraction <= 1)) {
        throw new Error(`${owner} needs a heal share above 0 and up to 1.`);
      }
      if (s.action.kind === "haste") {
        // Support magic 02, REQ-SUP-7: the effect is a haste with a sure chance, checked like any effect.
        if (s.action.effect?.kind !== "haste" || s.action.effect.chance !== 1) {
          throw new Error(`${owner} needs a haste effect with a chance of 1. Build one with haste(1).`);
        }
        validateEffect(s.action.effect, owner);
      }
    } else if (s.kind === "bolt") {
      // Clan skills 03, REQ-156.
      if (!(s.multiplier > 0) || !Number.isFinite(s.multiplier)) {
        throw new Error(`${owner} needs a damage multiplier above zero.`);
      }
      if (!(s.reachTiles > 0) || !Number.isFinite(s.reachTiles)) {
        throw new Error(`${owner} needs a reach above zero.`);
      }
      if (!(s.widthTiles > 0) || !Number.isFinite(s.widthTiles)) {
        throw new Error(`${owner} needs a width above zero.`);
      }
      if (typeof s.effect !== "object" || s.effect === null || s.effect.kind !== "lightning") {
        throw new Error(`${owner} needs a lightning effect. Build one with lightning().`);
      }
      validateEffect(s.effect, owner);
    } else if (s.kind === "projectile-burst") {
      // Clan skills 02, REQ-148.
      if (!(s.multiplier > 0) || !Number.isFinite(s.multiplier)) {
        throw new Error(`${owner} needs a damage multiplier above zero.`);
      }
      if (!(s.speedPx > 0) || !Number.isFinite(s.speedPx)) {
        throw new Error(`${owner} needs a projectile speed above zero.`);
      }
      if (!(s.reachTiles > 0) || !Number.isFinite(s.reachTiles)) {
        throw new Error(`${owner} needs a reach above zero.`);
      }
      if (!(s.burstRadiusTiles > 0) || !Number.isFinite(s.burstRadiusTiles)) {
        throw new Error(`${owner} needs a burst radius above zero.`);
      }
    }
  }
}

// The skill with this id. Throws when there is none, which the clan check rules out at startup.
export function findSkill(id: string, table: readonly SkillDef[] = SKILLS): SkillDef {
  const skill = table.find((s) => s.id === id);
  if (!skill) {
    throw new Error(`No skill "${id}" in config/skills.ts.`);
  }
  return skill;
}

// The skill a step left or right from `currentId` in the clan's list, wrapping at either end (Raise Dead 02, REQ-171). A current
// skill that is not in the list (or none) gives the first, and an empty list gives null.
export function cycleSkill(ids: readonly string[], currentId: string | null, step: 1 | -1): string | null {
  if (ids.length === 0) {
    return null;
  }
  const at = currentId === null ? -1 : ids.indexOf(currentId);
  if (at < 0) {
    return ids[0];
  }
  return ids[(at + step + ids.length) % ids.length];
}

// The Skill row's value on the Stats tab: the name between `<` and `>` when there is a choice to make, as the clan's choice and
// the lobby's clan row read (Raise Dead 02, REQ-171).
export function skillRowText(name: string): string {
  return `< ${name} >`;
}

function isFullCircle(def: SkillDef): def is SkillDef & { kind: "sweep" } {
  return def.kind === "sweep" && def.halfAngleDeg >= 180;
}

// How far ahead of the whelp the charge marker reaches, in tiles: the skill's reach, or for Raise Dead the distance to its ring's centre.
// A full-circle sweep has no direction, so its marker has no length and the ring is drawn around the whelp.
export function skillMarkerTiles(def: SkillDef): number {
  if (isFullCircle(def)) {
    return 0;
  }
  if (def.kind === "summon") {
    return 0;
  }
  return def.kind === "raise" || def.kind === "support" ? def.distanceTiles : def.reachTiles;
}

// The radius of the ring drawn at the marker's end while charging, in tiles, or 0 for a skill with none (Raise Dead 03, REQ-177).
export function skillRingTiles(def: SkillDef): number {
  if (isFullCircle(def)) {
    return def.reachTiles;
  }
  // Summon has no marker: the slimes appear beside the whelp.
  return def.kind === "raise" || def.kind === "support" ? def.radiusTiles : 0;
}

// A use that did nothing starts no cooldown (Raise Dead 03, REQ-179): the charge is spent, and the cooldown the use would have started is not.
export function refundCooldown(s: SkillState): SkillState {
  return { ...s, cooldownSec: 0 };
}
