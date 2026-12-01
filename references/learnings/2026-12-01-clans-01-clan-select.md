# Clans 01: Clan select — 2026-12-01

**What was built:** Right after joining in the lobby, each player picks a clan for their whelp, Shadow or Drone, with left and right. Confirm locks the choice and cancel unlocks it. Start works only once every joined slot is locked. The whelp's body and markings take the clan's colours, its outline takes the player's join colour, and the Stats tab shows the clan.

**Key decisions:**
- **One step function for a slot's whole lifecycle.** `stepClanChoice(choice | undefined, pressed)` covers the PRD's state diagram from open to choosing to locked and back. An open slot (`undefined`) joins on confirm, unlocked. Each device steps its slot once a frame, so the press that joins can't also lock. The join frame needs no special flag. The join cap and unplugged joysticks stay in the lobby scene.
- **Join colour moves from the body to the outline.** The old fixed dark outline is gone. The outline, HUD strip, dorm room and results screen keep the join colour, so two whelps of the same clan are still told apart. The Shadow body is dark (`0x3a3a44`), so it relies on its grey marking band and the outline to show on the dark map.
- **The party holds the clan id, not the clan.** `PartyMember.clan` is a string looked up with `findClan()`, like enemy types. `createParty(devices, clans = [])` gives a member with no clan the first clan, so older callers and tests work unchanged.
- `canStart(joined, locked)` takes both counts. The lobby shows "Every player picks a clan" until they match.
- The clan table is checked in `LobbyScene.create()`, because the lobby is the first scene that reads it. The Academy's config checks stay where they were.

**Patterns introduced:**
- `src/config/clans.ts` (`Clan`: id, name, color, marking) and `src/state/clans.ts` (`validateClans`, `findClan`, `stepClanChoice`, `clanChoiceText`). The table follows the enemy-type pattern: config plus pure checks, failing at startup with the id named.
- `WhelpColors { body, marking, outline }` replaces the whelp's single colour. The texture is cached by all three colours.
- `MenuContext.clanName`, set when the menu opens, as the opener's stats are.

**Files changed:**
- `src/config/clans.ts`, `src/state/clans.ts` (new)
- `src/scenes/LobbyScene.ts` (slot choice, start gate, slot text, startup check)
- `src/state/players.ts` (`canStart`), `src/state/party.ts` (`clan`)
- `src/entities/Whelp.ts` (colours and marking band), `src/scenes/AcademyScene.ts` (`addWhelp`, `openMenu`)
- `src/entities/MenuPage.ts`, `src/entities/StatsPage.ts` (the "Clan:" line at the top, outside the cursor rows)
- `tests/clans.test.ts` (new, added to `npm test`), `tests/players.test.ts`, `tests/party.test.ts`

**Links:** [PRD Clans 01](../../docs/prds/completed/clans-01-clan-select.md), [Clans series](../../docs/prds/completed/clans.md), [Academy POC 12: bestiary](2026-11-29-academy-poc-12-bestiary-menu.md) (the config-table pattern), [Academy and Trials 01](2026-11-30-academy-and-trials-01-party-state.md) (the party record)
