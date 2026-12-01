// Clan table (Clans 01, REQ-124). One entry per clan a player can pick in the lobby. Adding a clan means adding one entry
// here. No Phaser import, so state code can read it too. Checked at startup by validateClans() in state/clans.ts.
// Colours are placeholders from the series overview (clans.md), to be confirmed on screen.

export interface Clan {
  // The key the party record holds (PartyMember.clan). Unique.
  id: string;
  // The name the lobby and the Stats tab show.
  name: string;
  // The whelp's body colour.
  color: number;
  // The whelp's marking colour, drawn over the body (see entities/Whelp.ts).
  marking: number;
}

// The first entry is the clan a new lobby slot starts on.
export const CLANS: readonly Clan[] = [
  // Black with grey markings. The markings and the join-colour outline keep it readable on the dark map.
  { id: "shadow", name: "Shadow", color: 0x3a3a44, marking: 0x8a8a94 },
  // Purple, kept apart from the brute (0xb04ad8) and the fourth join colour (0xb07bff).
  { id: "drone", name: "Drone", color: 0x7a3cc8, marking: 0x4a1f80 },
];
