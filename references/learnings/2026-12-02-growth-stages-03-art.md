# Growth stages 03: Drawings and sizes

Slice 3 of [Growth stages](../../docs/prds/completed/growth-stages.md): REQ-10 and REQ-11. It ends the series.

## What was built
- `config/whelp-art.ts` holds the drawings (rectangles as fractions of a box, each with a role: body, marking or eye), the table `WHELP_DRAWINGS` (sex, then stage id, to a drawing id) and `STAGE_DRAW_SIZE_PX` (Welp 12, Fledgling 16, Integrum 20). The male drawings are stand-ins from the sheet's proportions: a big head and short body, then taller, then tall and broad with long legs.
- `state/whelpArt.ts` is the pure side: `drawingFor` (female falls back to male per stage), `drawSizeFor`, `partRects` (whole-pixel rectangles with a one-pixel outline margin) and `validateArt`, run at scene start.
- `Whelp` draws the drawing for its sex and stage, and `syncLook()` (called each frame from `updateHud`) swaps the texture when a level crosses a stage. One texture per drawing, size and colour set.

## Decisions
- **Adding the female art is config only:** put a drawing in `DRAWINGS` and its id under `female` in `WHELP_DRAWINGS`. A stage with no female entry keeps the male drawing.
- **The hitbox is unchanged.** `WHELP_SIZE` still drives aim, contact, projectiles, the skill meter and the movement bound; only the drawn size grows (PRD open question, left as proposed). The glow follows the drawn size.
- **The outline is a silhouette** one pixel outside every part, in the join colour, not a square behind the body.
- **Checked by eye:** the three drawings were rendered from `partRects` to an image and read as distinct and growing. Playing the build in a browser was not done here (REQ-11 asks for it).
