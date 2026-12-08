// The Trial timer and the wipe rule (Academy and Trials 11, REQ-89, REQ-98), and the XP each player gained in the run
// (Academy and Trials 12, REQ-90, REQ-92). Pure functions with no Phaser import, so the run's clock, its end and its
// results can be checked without a scene.
import { rewardLine, RewardGrant } from "./rewards";
import { WhelpStats } from "./whelpStats";
import { grantXp } from "./xp";

// Adds one play frame to the Trial timer (REQ-89). It counts frame time, so a slow frame adds its full length
// rather than skipping a second, and nothing is added while Phaser's loop is stopped (a hidden tab). The caller
// ticks it only on frames that play, so the pause menu freezes it. A negative or non-numeric frame time adds
// nothing, so one bad frame can't turn the clock into NaN for the rest of the run.
export function tickTrialTimer(elapsedSec: number, dtSec: number): number {
  return dtSec > 0 ? elapsedSec + dtSec : elapsedSec;
}

// The timer as shown on screen (REQ-89): whole minutes and seconds, e.g. "0:00", "1:05", "12:30". Seconds are
// rounded down, so the display never runs ahead of the clock.
export function formatTrialTime(elapsedSec: number): string {
  const whole = Math.max(0, Math.floor(elapsedSec));
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

// True when every joined whelp is down at the same moment (REQ-98): one flag per joined whelp, whether or not its
// device is connected. A single player is wiped as soon as their whelp is down. No whelps is never a wipe.
export function groupWiped(down: readonly boolean[]): boolean {
  return down.length > 0 && down.every((d) => d);
}

export type TrialOutcome = "complete" | "failed";

// How a Trial ends this frame, or null while it goes on (REQ-87, REQ-98). Checked once a frame, after the frame's
// defeats are settled. Goals met in the same frame as a wipe complete the Trial: completion wins.
export function trialOutcome(goalsMet: boolean, wiped: boolean): TrialOutcome | null {
  if (goalsMet) {
    return "complete";
  }
  return wiped ? "failed" : null;
}

// XP gained in this Trial, one count per joined player in join order (Academy and Trials 12, REQ-90, REQ-92). Every
// count starts at 0 when the countdown ends, so a player who gained nothing shows 0.
export function createRunXp(playerCount: number): number[] {
  return Array.from({ length: Math.max(0, playerCount) }, () => 0);
}

// Grants XP to one player's whelp, as grantXp() does, and adds what it gained to that player's count in `runXp`
// (REQ-90). The count is the total XP granted, including XP that took the whelp over a level threshold, since the
// whelp's XP is a running total that a level-up does not spend. There is no level cap, so every reward is
// gained and counted. Returns the levels reached, as grantXp() does.
export function grantRunXp(runXp: number[], player: number, stats: WhelpStats, amount: number): number[] {
  const before = stats.xp;
  const reached = grantXp(stats, amount);
  if (player >= 0 && player < runXp.length) {
    runXp[player] += stats.xp - before;
  }
  return reached;
}

// The results screen line after a Trial that restocked the shop (Shop 03, REQ-109).
export const SHOP_RESTOCK_TEXT = "The shop has new stock";

// The text of the results or failure screen (REQ-90, REQ-92): the Trial's name, the outcome, the run's time, and one
// line per player with the XP gained in this run, and the skill points its goals paid (Skill tree 01), if any. Under each player's XP line, the reward items they got and where
// each went (Academy and Trials 13, REQ-91): empty, so no line shows, on a failure or when they got none.
export interface RunSummary {
  trialName: string;
  heading: string;
  time: string;
  players: string[];
  items: string[];
  // "The shop has new stock" after a completed Trial whose restock added anything (Shop 03, REQ-109), else empty.
  shopLine: string;
}

export function runSummary(
  trialName: string,
  outcome: TrialOutcome,
  elapsedSec: number,
  runXp: readonly number[],
  rewards: readonly (readonly RewardGrant[])[] = [],
  shopRestocked = false,
  skillPoints: readonly number[] = [],
): RunSummary {
  return {
    trialName,
    heading: outcome === "complete" ? "Trial complete" : "Trial failed",
    time: `Time ${formatTrialTime(elapsedSec)}`,
    players: runXp.map((xp, i) => `Player ${i + 1}  +${xp} XP${outcome === "complete" && skillPoints[i] ? `  +${skillPoints[i]} SP` : ""}`),
    items: runXp.map((_, i) => (outcome === "complete" ? rewardLine(rewards[i] ?? []) : "")),
    shopLine: outcome === "complete" && shopRestocked ? SHOP_RESTOCK_TEXT : "",
  };
}
