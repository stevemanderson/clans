// Checks for the whelp's drawings and sizes (Growth stages PRD, slice 3): every sex and stage resolves, a female stage with no drawing uses the
// male one, the sizes grow with the stage, the drawings differ, and the tables are checked at startup. Pure state only, so no Phaser is loaded.
import { DRAWINGS, STAGE_DRAW_SIZE_PX, WHELP_DRAWINGS } from "../src/config/whelp-art";
import { SEXES } from "../src/config/sex";
import { STAGES } from "../src/config/stages";
import { drawingFor, drawSizeFor, partRects, validateArt } from "../src/state/whelpArt";
import { WHELP_SIZE } from "../src/config/whelp";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}
function errorOf(fn: () => void): string {
  try {
    fn();
    return "";
  } catch (e) {
    return (e as Error).message;
  }
}

// REQ-10: every sex and stage resolves to a drawing, and a female stage with none returns the male one.
{
  const all = SEXES.every((sex) => STAGES.every((stage) => drawingFor(sex, stage.id).parts.length > 0));
  check("every sex and stage resolves to a drawing", all);
  check("a female stage with no drawing uses the male one", STAGES.every((s) => WHELP_DRAWINGS.female[s.id] !== undefined || drawingFor("female", s.id) === drawingFor("male", s.id)));
  const fem = { male: WHELP_DRAWINGS.male, female: { fledgling: "male-welp" } };
  check("a female drawing, once added, is used for that stage only", drawingFor("female", "fledgling", fem).id === "male-welp" && drawingFor("female", "integrum", fem).id === "male-integrum");
  check("an unknown stage is refused", errorOf(() => drawingFor("male", "nope")) !== "");
}

// REQ-11: the stages look different and grow.
{
  const ids = STAGES.map((s) => drawingFor("male", s.id).id);
  check("the stages have different drawings", new Set(ids).size === STAGES.length, ids.join(","));
  const sizes = STAGES.map((s) => drawSizeFor(s.id));
  check("the drawn size grows with the stage", sizes.every((n, i) => i === 0 || n > sizes[i - 1]), sizes.join(","));
  check("a Welp is drawn no smaller than the hitbox", sizes[0] >= WHELP_SIZE);
  for (const stage of STAGES) {
    const size = drawSizeFor(stage.id);
    const rects = partRects(drawingFor("male", stage.id), size);
    check(`${stage.name}'s parts and their outline fit its texture`, rects.every((r) => r.x - 1 >= 0 && r.y - 1 >= 0 && r.x + r.w + 1 <= size && r.y + r.h + 1 <= size && r.w >= 1 && r.h >= 1));
  }
}

// Validation at startup.
{
  check("the configured art tables are valid", errorOf(() => validateArt()) === "");
  check("a stage with no male drawing is refused", errorOf(() => validateArt(STAGES, { male: { welp: "male-welp" }, female: {} })) !== "");
  check("a drawing that does not exist is refused", errorOf(() => validateArt(STAGES, { male: WHELP_DRAWINGS.male, female: { welp: "nope" } })) !== "");
  check("a stage with no size is refused", errorOf(() => validateArt(STAGES, WHELP_DRAWINGS, DRAWINGS, { welp: 12 })) !== "");
  check("sizes that do not grow are refused", errorOf(() => validateArt(STAGES, WHELP_DRAWINGS, DRAWINGS, { ...STAGE_DRAW_SIZE_PX, integrum: 12 })) !== "");
}

console.log(failures === 0 ? "All whelp art checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
