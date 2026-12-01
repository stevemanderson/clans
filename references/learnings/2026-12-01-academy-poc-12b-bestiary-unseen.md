# Academy POC 12b: Bestiary unseen types — 2026-12-01

**What was built:** Each enemy type shows as "???" in the Bestiary, in place of its name and every stat, until the group defeats one of that type. Once one is defeated, every player's Bestiary shows its name and stats.

**Key decisions:**
- **One record for the whole group, not one per player** (Steve, 2026-12-01). Any whelp's defeat reveals the type for everyone, whoever landed the blow. That way no player is left with "???" because a teammate always got the last hit. The draft PRD dated from before multiplayer and said "the whelp". It is updated, and its requirements are renumbered to REQ-99 to 101, because REQ-49 to 51 were already taken by PRD 15.
- The record is a `ReadonlySet<string>` of type ids, built like the group's completed Trials. `markSeen()` returns a new set, and the scene carries it in `init` data on every scene change (to a Trial and back to the Academy). So it lasts the session and starts empty from the lobby.
- A defeat marks its type in `settleDefeats()`, on the frame the defeat counts, outside the `if (killer)` branch.
- An unseen entry keeps the same four rows, each reading "???", so revealing a type doesn't change the tab's height.

**Patterns introduced:**
- Group-wide data that a menu page reads goes in `MenuContext` (`seen`), set when the menu opens, as the opener's stats and inventory are. `BestiaryPage` now rebuilds its text on each `measure()` instead of once in the constructor, because the record changes during play.
- `bestiaryLines(types, seen)` and `markSeen()` in `src/state/enemy-types.ts` stay pure. `UNSEEN_TEXT` is the one place the "???" text is set.

**Files changed:**
- `src/state/enemy-types.ts` (`bestiaryLines` takes `seen`, plus `markSeen`, `UNSEEN_TEXT`)
- `src/entities/MenuPage.ts` (`MenuContext.seen`), `src/entities/BestiaryPage.ts`, `src/config/menu-tabs.ts`
- `src/scenes/AcademyScene.ts` (`seen` in `init` data, marked in `settleDefeats()`, passed on both scene starts and to the menu)
- `tests/bestiary.test.ts` (unseen and seen entries, same height, the record kept by id, a repeat defeat, viewing doesn't mark a type seen)

**Links:** [PRD 12b](../../docs/prds/completed/academy-poc-12b-bestiary-unseen.md), [PRD 12](../../docs/prds/completed/academy-poc-12-bestiary-menu.md), [Academy POC 12: bestiary](2026-11-29-academy-poc-12-bestiary-menu.md), [Academy and Trials 10](2026-12-01-academy-and-trials-10-goals-and-boss.md) (the completed-set pattern)
