// The party: one record per joined device, outside any scene (Academy and Trials 01, REQ-94). Each member holds the
// whelp's progress — stats (level, XP, HP, stat points), inventory (bag and equipment) and gold — and its device, colour and clan.
// Plain functions with no Phaser import, so a scene can start again with the same party and keep everything in it.
import { DeviceId, whelpColor } from "./players";
import { Clan, CLANS } from "../config/clans";
import { DEFAULT_SEX, Sex } from "../config/sex";
import { START_GOLD } from "../config/items";
import { clanSkillIds, findClan } from "./clans";
import { hasSkill } from "./skillTree";
import { interruptSkill, SkillState } from "./skill";
import { BagStack, createChest, createStartingInventory, Inventory } from "./inventory";
import { createWhelpStats, WhelpStats } from "./whelpStats";

// One joined player's progress, outside the scene. Position, aim, attack cooldown and respawn timer stay in the
// scene (Academy and Trials 01 edge cases): they are not part of this record.
export interface PartyMember {
  device: DeviceId;
  // By join order (same-screen-multiplayer-04); set once, when the member joins the party.
  color: number;
  // The clan id picked in the lobby (Clans 01, REQ-127), from config/clans.ts. Set once; it does not change after the lobby.
  clan: string;
  // The id of the skill in this member's skill slot (Clan skills 01, REQ-133), or null when the slot is empty. The clan's first skill
  // when the member is made, and later any it has unlocked, chosen on the Skills tab (Skill tree 02).
  skill: string | null;
  // Male or female (Growth stages, REQ-8). Chosen when the character is made; it picks the body drawn and changes nothing else.
  sex: Sex;
  stats: WhelpStats;
  // The Trial goals this whelp has earned skill points for, as goalKey() writes them (Skill tree 01, REQ-TREE-2). Each once.
  earnedGoals: string[];
  // The ids of the skill tree nodes bought (Skill tree 02, REQ-TREE-5). Free nodes are always unlocked and not listed.
  unlocked: string[];
  inventory: Inventory;
  // The room chest only this member can open (Academy and Trials 05, REQ-79). Starts empty and lives in memory.
  chest: (BagStack | null)[];
  // This member's own gold (Shop 01, REQ-103). Starts at START_GOLD and lives in memory, like the chest.
  gold: number;
  // The saved character this member plays (Persistence 04), or left out for a guest. Its progress is saved back to the character.
  characterId?: string;
}

// One member per joined device, in join order. The first to join is the starting whelp.
export type Party = PartyMember[];

// A new member for a device, with a fresh whelp (starting stats and starting inventory), its join colour and its clan.
export function createPartyMember(device: DeviceId, joinIndex: number, clan: string = CLANS[0].id, sex: Sex = DEFAULT_SEX): PartyMember {
  // An unknown clan id fails here, when the party is built, not later when the Academy draws the whelp.
  const found = findClan(clan);
  return {
    device,
    color: whelpColor(joinIndex),
    clan,
    skill: clanSkillIds(found)[0] ?? null,
    sex,
    stats: createWhelpStats(),
    earnedGoals: [],
    unlocked: [],
    inventory: createStartingInventory(),
    chest: createChest(),
    gold: START_GOLD,
  };
}

// A party for the devices that joined the lobby, in join order (REQ-94), each with the clan id at the same place in
// `clans` (Clans 01, REQ-127). A device with no clan given takes the first clan. Given no devices, the party is empty.
export function createParty(devices: readonly DeviceId[], clans: readonly string[] = []): Party {
  return devices.map((device, i) => createPartyMember(device, i, clans[i]));
}

// The member for a device, or undefined when that device has not joined the party.
export function findMember(party: Party, device: DeviceId): PartyMember | undefined {
  return party.find((m) => m.device === device);
}

// Puts a skill the member has unlocked in its slot (Raise Dead 02, REQ-170; Skill tree 02, REQ-TREE-5). Returns false and changes nothing
// for any other skill, so the slot never holds a skill its clan's tree has not given it.
export function equipSkill(member: PartyMember, skillId: string, clans: readonly Clan[] = CLANS): boolean {
  if (!hasSkill(member, skillId, clans)) {
    return false;
  }
  member.skill = skillId;
  return true;
}

// Applies the skill picked on the Skills tab when the menu closes (Raise Dead 02, REQ-172, REQ-173). `currentId` is what the whelp holds now.
// Returns null and changes nothing when nothing was picked, the pick is what it holds already, or the member has not unlocked it. Otherwise the
// member's slot takes it and the whelp's skill state is returned, with any charge ended and no cooldown started and a running cooldown kept,
// so a swap is never a free reset.
export function swapSkill(member: PartyMember, currentId: string | null, chosenId: string | null, state: SkillState, clans: readonly Clan[] = CLANS): SkillState | null {
  if (chosenId === null || chosenId === currentId || !equipSkill(member, chosenId, clans)) {
    return null;
  }
  return interruptSkill(state);
}
