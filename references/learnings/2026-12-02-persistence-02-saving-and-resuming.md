# Persistence 02: Saving and resuming a session — 2026-12-02
**What was built:** The group's game is saved when it returns to the Academy from a Trial (completed or failed), listed on a new start screen, and resumed through a lobby whose saved seats wait for a device each. A saved session can be renamed and deleted from the list.

**Key decisions:**
- **The rules are pure, in `state/session.ts`:** `canSaveIn(phase)`, `buildSession`, `resumeSession`, the list's `stepStart` and the lobby's `stepClaim` all run under the Node tests. The three scenes only wire them in.
- **The save point is `returnToAcademy`, not the results screen.** On the results screen the run's completion is not applied yet, so a save there would lose it. `canSaveIn` allows only the Academy and its Trial select.
- **The session rides through scene data** (`session: SessionInfo`) like the party. It is made on the first save, so a game that never leaves the Academy never writes a record. The tab-close save (`pagehide`, a hidden tab) runs only for a game that has saved before, so opening and closing a new game does not fill the 20-session list. It is best effort, as the browser may stop an async write.
- **A save runs while the scene restarts,** so a failed one leaves its message in `state/saveNotice.ts` and the next Academy shows it for six seconds. The game goes on either way.
- **A group that never saved sees no start screen:** `StartScene` goes straight to the lobby when the list is empty or unreadable, so same-screen play is unchanged.
- **Seats are claimed, not assigned:** a device joins the choosing with confirm (the join press does not also claim), moves with left and right, claims with confirm and gives up with cancel. The game starts itself once every seat has a device.
- **Rename uses `window.prompt`,** and the answer goes through the same name check as a record's. It works on a keyboard and a phone without a text-entry widget. Delete asks in the list first.
- **Leaving on the results screen** saves what the return would (`completedOnReturn`), and makes the session if the game had none, so a first Trial's run is not lost. A hidden tab saves only with no menu, chest or shop page open, and a downed whelp is saved at full HP.
- **Cancel from a device with no seat** in the resume lobby goes back to the start screen, so a wrong pick is not a dead end.
- **Known gap:** rename and delete on the start screen use the previous-tab and next-tab actions, which touch devices have no control for, so a phone cannot rename or delete yet. Left for a later slice.
- **A seat that plays a character is refused on resume** with a message. Only guests are written this slice, so it cannot happen yet.

**Patterns introduced:**
- `StartScene` (the new first scene), the lobby's resume mode (`init({ resume })`), and `AcademyScene.saveGroup`.
- `storage/gameStore.ts`: the one lazily made browser store the scenes save through.
- `checkName` in `state/save.ts`, for a name a player types.

**Files changed:** `src/state/session.ts`, `src/state/saveNotice.ts`, `src/storage/gameStore.ts`, `src/scenes/StartScene.ts`, `LobbyScene.ts`, `AcademyScene.ts`, `src/main.ts`, `tests/session.test.ts`, `references/documents/academy-scene.md`.

**Links:** [PRD](../../docs/prds/completed/persistence-02-saving-and-resuming.md), [Persistence 01](2026-12-02-persistence-01-formats-and-browser-store.md). Not checked in a browser: the three scenes were typechecked and built, and the rules under them are tested, but the screens themselves have not been played.
