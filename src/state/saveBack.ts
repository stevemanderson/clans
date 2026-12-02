// Saving a seat's whelp back to its character (Persistence 04, REQ-PER-15, REQ-PER-16). Pure over an injected store. Each member that plays a
// character is written over the stored record, so a rename made since the game began is kept and the latest save wins. A guest has no
// character and is skipped. A character that has been deleted since is skipped with a message, as there is nothing to write over.
import { memberToCharacter } from "./characters";
import type { PartyMember } from "./party";
import { loadCharacterFrom, saveCharacterTo, SaveStore } from "./saveStore";

// Returns a message when any seat could not be saved back, or null when all were.
export async function saveMembersBack(store: SaveStore, members: readonly PartyMember[]): Promise<string | null> {
  const problems: string[] = [];
  for (const member of members) {
    if (member.characterId === undefined) {
      continue;
    }
    try {
      const current = await loadCharacterFrom(store, member.characterId);
      if (!current.ok) {
        problems.push(current.message);
        continue;
      }
      const saved = await saveCharacterTo(store, memberToCharacter(current.value, member));
      if (!saved.ok) {
        problems.push(saved.message);
      }
    } catch {
      problems.push("A character could not be saved.");
    }
  }
  return problems.length > 0 ? `${problems[0]}${problems.length > 1 ? ` (and ${problems.length - 1} more)` : ""}` : null;
}
