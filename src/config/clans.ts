// Clan table (Clans 01, REQ-124). One entry per clan a player can pick in the lobby. Adding a clan means adding one entry
// here. No Phaser import, so state code can read it too. Checked at startup by validateClans() in state/clans.ts.
// Colours are placeholders from the series overview (clans.md), to be confirmed on screen.
// Attributes (Clans 02, REQ-128) are checked at startup too. Their values are Steve's starting numbers, to tune in playtesting.
import { EffectDef, poison } from "./effects";

// One thing a clan changes about how its whelps fight (Clans 02). New kinds are added here when a clan needs one.
export type ClanAttribute =
  // Rolled on every hit the whelp lands, melee or ranged, apart from the weapon's own effect (REQ-129). The effect
  // carries its own chance and strength, as a weapon's does (config/effects.ts).
  | { kind: "on-hit-effect"; effect: EffectDef }
  // Multiplies the Attack bonus of the named weapons, rounded down (REQ-130). Not the whelp's base Attack.
  | { kind: "weapon-bonus"; weapons: readonly string[]; multiplier: number }
  // Shortens the cooldown of every skill the whelp holds by this share, 0 to 1 (Mystic and Summoner clans 01, REQ-MS-3). Not the charge time.
  | { kind: "skill-cooldown"; reduction: number }
  // Lengthens the life of every minion the whelp makes, raised or summoned, by this share, at least 0.01 so it shows as a whole percent (Mystic and Summoner clans 02, REQ-MS-14).
  | { kind: "minion-life"; increase: number };

export const CLAN_ATTRIBUTE_KINDS: readonly ClanAttribute["kind"][] = ["on-hit-effect", "weapon-bonus", "skill-cooldown", "minion-life"];

export interface Clan {
  // The key the party record holds (PartyMember.clan). Unique.
  id: string;
  // The name the lobby and the Stats tab show.
  name: string;
  // The whelp's body colour.
  color: number;
  // The whelp's marking colour, drawn over the body (see entities/Whelp.ts).
  marking: number;
  // What the clan changes about fighting (Clans 02). The Stats tab lists them.
  attributes: readonly ClanAttribute[];
  // The ids of the skills a clan's whelps can hold in their skill slot, from config/skills.ts (Raise Dead 02, REQ-169). The first is
  // the starting skill, and the Stats tab picks among them when there is more than one. Left out or empty, the slot is empty and
  // the SKILL control does nothing for the clan.
  skills?: readonly string[];
}

// The first entry is the clan a new lobby slot starts on.
export const CLANS: readonly Clan[] = [
  // Black with grey markings. The markings and the join-colour outline keep it readable on the dark map.
  // A 25% chance to poison on every hit (REQ-129), with the default poison strength.
  {
    id: "shadow",
    name: "Shadow",
    color: 0x3a3a44,
    marking: 0x8a8a94,
    attributes: [{ kind: "on-hit-effect", effect: poison(0.25) }],
    skills: ["lightning"],
  },
  // Purple, kept apart from the brute (0xb04ad8) and the fourth join colour (0xb07bff).
  // Swords and pikes get +50% Attack bonus, rounded down (REQ-130): the sword's 5 becomes 7, the pike's 4 becomes 6.
  {
    id: "drone",
    name: "Drone",
    color: 0x7a3cc8,
    marking: 0x4a1f80,
    attributes: [{ kind: "weapon-bonus", weapons: ["sword", "pike"], multiplier: 1.5 }],
    skills: ["power-swipe"],
  },
  // Sea green with pale mint markings (Clan skills 02, REQ-147), kept apart from the poison green, the join greens, the freeze blue and the
  // purples; tests/skill.test.ts checks the distance. No attribute yet: its necromancy waits for Raise Dead. Its skills are Fireball (the start) and Raise Dead.
  {
    id: "cursed",
    name: "Cursed",
    color: 0x1f8a70,
    marking: 0xb6f2dc,
    attributes: [],
    skills: ["fireball", "raise-dead"],
  },
  // Rose with cream markings (Mystic and Summoner clans 01, REQ-MS-1), kept apart from every other clan, join, effect and creature colour;
  // tests/skill.test.ts checks the distance. Skill cooldowns are 25% shorter (REQ-MS-3). Its skill is Arcane Nova.
  {
    id: "mystic",
    name: "Mystic",
    color: 0xd8607f,
    marking: 0xffe6c8,
    attributes: [{ kind: "skill-cooldown", reduction: 0.25 }],
    skills: ["arcane-nova", "heal", "haste"],
  },
  // Terracotta with sand markings (Mystic and Summoner clans 02, REQ-MS-6), kept apart from every other clan, join, effect and creature colour;
  // tests/skill.test.ts checks the distance. Its minions live 50% longer (REQ-MS-14). Its skill is Summon.
  {
    id: "summoner",
    name: "Summoner",
    color: 0x9c5a2e,
    marking: 0xe6c48a,
    attributes: [{ kind: "minion-life", increase: 0.5 }],
    skills: ["summon"],
  },
];
