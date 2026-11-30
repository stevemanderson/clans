// The party: one record per joined device, outside any scene (Academy and Trials 01, REQ-94). Each member holds the
// whelp's progress — stats (level, XP, HP, stat points) and inventory (bag and equipment) — and its device and colour.
// Plain functions with no Phaser import, so a scene can start again with the same party and keep everything in it.
import { DeviceId, whelpColor } from "./players";
import { createStartingInventory, Inventory } from "./inventory";
import { createWhelpStats, WhelpStats } from "./whelpStats";

// One joined player's progress, outside the scene. Position, aim, attack cooldown and respawn timer stay in the
// scene (Academy and Trials 01 edge cases): they are not part of this record.
export interface PartyMember {
  device: DeviceId;
  // By join order (same-screen-multiplayer-04); set once, when the member joins the party.
  color: number;
  stats: WhelpStats;
  inventory: Inventory;
}

// One member per joined device, in join order. The first to join is the starting whelp.
export type Party = PartyMember[];

// A new member for a device, with a fresh whelp (starting stats and starting inventory) and its join colour.
export function createPartyMember(device: DeviceId, joinIndex: number): PartyMember {
  return {
    device,
    color: whelpColor(joinIndex),
    stats: createWhelpStats(),
    inventory: createStartingInventory(),
  };
}

// A party for the devices that joined the lobby, in join order (REQ-94). Given no devices, the party is empty.
export function createParty(devices: readonly DeviceId[]): Party {
  return devices.map((device, i) => createPartyMember(device, i));
}

// The member for a device, or undefined when that device has not joined the party.
export function findMember(party: Party, device: DeviceId): PartyMember | undefined {
  return party.find((m) => m.device === device);
}

// Adds a member to the party for a device that joins mid-game (REQ-28), after the lobby. Its colour follows its
// place at the end of the party. Returns the new member.
export function joinParty(party: Party, device: DeviceId): PartyMember {
  const member = createPartyMember(device, party.length);
  party.push(member);
  return member;
}
