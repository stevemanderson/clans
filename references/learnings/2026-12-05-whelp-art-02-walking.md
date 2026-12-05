# Whelp art 02: Facing and walking — 2026-12-05
**What was built:** The whelp faces the way it moves and plays its four-frame walk in all four directions, and stands on frame 0 of its facing when it is not moving.

**Key decisions:**
- Facing and distance walked come from where the whelp actually went in `Whelp.move()` (the position after collision minus the position before), not from the input. A whelp pushing on a wall therefore stands still, and one sliding along a wall faces the slide.
- The frame is a pure function of distance walked (`walkFrame`, one frame per `WALK_FRAME_PX`), not of time, so a frozen, hasted or slow whelp steps at its own pace and the Brute can reuse it.
- Every case where the whelp does not move calls `Whelp.stand()` (idle pose, distance reset): a stalled or charging whelp, an unplugged pad, the pause, chest and shop gate, and going down. A respawn faces down.
- The first request for a direction in a set of colours makes all four of its frame textures together, so a step never makes a texture mid-walk, and `syncLook` returns early when the stage, facing and frame are unchanged, so most frames do no work.
- A stage change keeps the facing and the step, because the sprite is chosen from stage, facing and frame together.

**Patterns introduced:**
- `facingFor`, `walkFrame` and `whelpSpriteKey` in `src/state/whelpWalk.ts`; `WALK_FRAME_PX` in `config/whelp.ts`.
- `Whelp.stand()`, and `syncLook()` doing the whole choice of texture every frame.

**Files changed:** `src/entities/Whelp.ts`, `src/scenes/AcademyScene.ts` (`stand()` at the menu gate, the stalled or rooted branch and the unplugged-pad branch), `src/config/whelp.ts`, new `src/state/whelpWalk.ts` and `tests/whelp-walk.test.ts`, `references/documents/stack.md`.

**Links:** PRD `docs/prds/completed/whelp-art-02-walking.md`; the sheets and recolour `2026-12-05-whelp-art-01-sheets.md`.
