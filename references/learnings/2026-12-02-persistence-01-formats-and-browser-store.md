# Persistence 01: Formats and a browser store — 2026-12-02
**What was built:** Versioned plain-JSON records for a session and a character, a validator that refuses any wrong field naming it, an upgrader for older versions, and a browser store (IndexedDB, local storage if blocked). Nothing in play uses them yet.

**Key decisions:**
- **Items, clans, skills, Trials and enemy types are saved by id**, and every id is checked against the game's own tables on load. A record is untrusted: unknown and missing fields are both refused, and a refusal returns no record, so nothing is half-loaded.
- **A whelp's own state (`WhelpState`) is shared** by a character record and a guest seat. The clan sits beside it (on the character, or on the seat), so it is never saved twice. A seat holds a `characterId` or a `member`, never both.
- **The validator also enforces what the game would crash on:** a weapon in the weapon slot (the attack reads it), and a two-hander in every slot its type fills.
- **Upgrade, then check.** The upgrader works on a JSON copy and sets the version itself. A game update that removes an item or Trial raises `SAVE_VERSION` and adds a step that uses `retireItems` or `retireIds`. Both are empty now, so there are no steps yet.
- **Stores are async and raw; wrappers do the checking.** `state/saveStore.ts` validates on save (a record that would not load again is never written), reports a bad record in a list as a problem without hiding the good ones, caps records (`MAX_SESSIONS`, `MAX_CHARACTERS`), and turns any throw into a message.
- **Browser fallback is sticky:** one failed IndexedDB open moves the store to local storage for that page's life. A write error is passed on, not hidden by writing elsewhere. Known limits, left open: records in IndexedDB are invisible after such a fallback, and the record cap is check-then-write, so two concurrent saves can pass it.
- **The reference doc is generated from a field table in config**, and a test also compares that table with the paths a real sample record holds, so the table cannot drift from the validator unnoticed.

**Patterns introduced:**
- `src/config/save.ts`: version, limits, `SAVED_FIELDS`. `src/state/save.ts`: records, `validateSession`, `validateCharacter`, `upgradeRecord`, `loadSession`, `loadCharacter`, converters (`characterRecord`, `seatRecord`, `sessionRecord`, `fromWhelpState`).
- `src/state/saveStore.ts`: `SaveStore` and its safe wrappers. `src/storage/browserStore.ts`: `createBrowserStore` over injected globals, so tests give it fakes.
- `npm run saved-data:doc` and `references/documents/saved-data.md`, the same pattern as the controls doc.

**Files changed:** the files above, `tests/save.test.ts` (found by the glob runner), `package.json` (script), `references/documents/INDEX.md`.

**Links:** [PRD](../../docs/prds/completed/persistence-01-formats-and-browser-store.md), [overview](../../docs/prds/completed/persistence.md), [saved data](../documents/saved-data.md). The IndexedDB path has not run in a real browser, only the local storage and fallback paths under Node.
