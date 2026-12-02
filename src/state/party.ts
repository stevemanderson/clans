// The party: one record per joined device, outside any scene (Academy and Trials 01, REQ-94). Each member holds the
// whelp's progress — stats (level, XP, HP, stat points), inventory (bag and equipment) and gold — and its device, colour and clan.
// Plain functions with no Phaser import, so a scene can start again with the same party and keep everything in it.
import { DeviceId, whelpColor } from "./players";
import { CLANS } from "../config/clans";
import { START_GOLD } from "../config/items";
import { findClan } from "./clans";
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
  // The id of the skill in this member's skill slot (Clan skills 01, REQ-133), or null when the slot is empty. Set from the clan
  // when the member is made; there is no way to change it yet.
  skill: string | null;
  stats: WhelpStats;
  inventory: Inventory;
  // The room chest only this member can open (Academy and Trials 05, REQ-79). Starts empty and lives in memory.
  chest: (BagStack | null)[];
  // This member's own gold (Shop 01, REQ-103). Starts at START_GOLD and lives in memory, like the chest.
  gold: number;
}

// One member per joined device, in join order. The first to join is the starting whelp.
export type Party = PartyMember[];

// A new member for a device, with a fresh whelp (starting stats and starting inventory), its join colour and its clan.
export function createPartyMember(device: DeviceId, joinIndex: number, clan: string = CLANS[0].id): PartyMember {
  // An unknown clan id fails here, when the party is built, not later when the Academy draws the whelp.
  const found = findClan(clan);
  return {
    device,
    color: whelpColor(joinIndex),
    clan,
    skill: found.skill ?? null,
    stats: createWhelpStats(),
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
