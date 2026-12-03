// A browser prompt (window.prompt) blocks the page. On a phone the tap that dismisses it is handed to the page afterwards as a fresh
// touch on the on-screen controls, which a scene reads as a confirm or cancel press: the clan choice that follows a name locked the
// first clan by itself. For a short time after a prompt closes, those two presses are not taken.
export const QUIET_AFTER_PROMPT_MS = 400;

// When presses are quiet until, given the moment a prompt closed.
export function quietUntil(promptClosedAt: number): number {
  return promptClosedAt + QUIET_AFTER_PROMPT_MS;
}

// The presses a scene may act on at `now`: all of them, or all but confirm and cancel while it is still quiet.
export function withoutQuiet(pressed: ReadonlySet<string>, now: number, until: number): ReadonlySet<string> {
  if (now >= until) {
    return pressed;
  }
  return new Set([...pressed].filter((a) => a !== "confirm" && a !== "cancel"));
}
