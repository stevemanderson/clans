// Pins the quiet time after a browser prompt: confirm and cancel are dropped for QUIET_AFTER_PROMPT_MS, everything else passes.
import { QUIET_AFTER_PROMPT_MS, quietUntil, withoutQuiet } from "../src/state/quiet";

let failures = 0;
function check(name: string, ok: boolean): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) failures++;
}

const until = quietUntil(1000);
const pressed = new Set(["confirm", "cancel", "left", "tabPrev"]);

check("quiet ends QUIET_AFTER_PROMPT_MS after the prompt closed", until === 1000 + QUIET_AFTER_PROMPT_MS);
const during = withoutQuiet(pressed, 1100, until);
check("confirm is dropped while quiet", !during.has("confirm"));
check("cancel is dropped while quiet", !during.has("cancel"));
check("other presses still pass while quiet", during.has("left") && during.has("tabPrev"));
check("nothing is dropped once quiet is over", withoutQuiet(pressed, until, until) === pressed);
check("with no prompt (until 0) nothing is dropped", withoutQuiet(pressed, 5, 0) === pressed);
check("the input set is not changed", pressed.has("confirm") && pressed.size === 4);

process.exit(failures === 0 ? 0 : 1);
