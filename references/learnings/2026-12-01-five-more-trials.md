# Five more Trials — 2026-12-01
**What was built:** The Trial table grew from two entries to seven: Mossy yard, Blob swarm, Twin brutes, Winding path and Brute's gauntlet. They use only the existing blob and brute enemy types, and existing items for rewards and shop restocks. Every map, spawn and reward is a placeholder. There is no PRD for this, by request.

**Key decisions:**
- Maps are built in `src/config/trials.ts` from three small helpers: `scatter` (trees and rocks at tiles from a seeded generator, so the same on every load), `wallColumn` and `wallRow` (a wall with gaps). All map checks still run at startup, including that every open tile is reachable.
- No new enemy types: a bestiary test pins the type table at two entries, and a brute can be a plain monster as well as a boss.
- The first two Trials keep their order, so existing behavior and the "completed" marks do not move.

**Not verified here:** play (difficulty, layout, rewards), and how the Trial select menu looks with seven rows.

**Files changed:** `src/config/trials.ts`, `tests/trials.test.ts`.

**Links:** [Academy and Trials 09: Trials from config](2026-12-01-academy-and-trials-09-trials-config.md)
