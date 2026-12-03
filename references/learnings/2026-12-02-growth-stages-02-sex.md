# Growth stages 02: Sex, the lobby step and save version 2

Slice 2 of [Growth stages](../../docs/prds/completed/growth-stages.md): REQ-8 and REQ-9.

## What was built
- `config/sex.ts`: `SEXES` (male, female), `DEFAULT_SEX` and the lobby labels. A party member has a `sex`; `createPartyMember` takes it last and defaults to male.
- The sex is part of the shared whelp state, so a character record and a guest seat's `member` both hold it. `toWhelpState` and `fromWhelpState` carry it.
- The saved-data version is 2. `UPGRADE_STEPS` gives every version 1 character, and every guest seat's whelp in a version 1 session, `male`. Any other value is refused by name, like any field. The saved-data doc is regenerated.
- The lobby seat has a new `sex` stage. Make a character and Play a guest both go pick, sex, then (character) name, clan or (guest) clan. The `askName` effect carries the sex, `named` takes it from the seat, and `create` carries it to `createCharacter`.

## Decisions
- **The seat stays on the sex stage while the name prompt is open.** A cancelled prompt leaves the seat where it was, with nothing to undo. This replaces the old rule that `named` answered a `pick` seat.
- **Cancel goes back one step:** clan goes back to sex, sex goes back to the pick row it came from.
- **The sex is not drawn yet.** Slice 3 adds the drawing table and sizes. A character chosen from the list keeps its stored sex; the `ready` seat's `sex` matters only for a guest.
- **Old test fixtures:** the seat-machine tests changed because the flow gained a step. The record fixtures needed no edit, since they come from `createPartyMember`.
