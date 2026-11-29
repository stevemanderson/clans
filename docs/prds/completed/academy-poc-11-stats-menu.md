# PRD: Academy POC 11 — Stats page

Status: completed. 2026-11-29

### Problem
The whelp's numbers (HP, attack damage) are fixed constants. Level-ups raise the level and nothing else, so the player has no say in how the whelp grows.

### Goal
The whelp has three stats: Max HP, Attack and Defence. Each level-up gives one stat point, which the player spends on the Stats tab of the pause menu (PRD 10).

### Users & Roles
- **Player:** spends level-up points on stats and sees the current values.
- **Developer:** tunes every stat from one config file.

### Product Fit
The design brief has the whelp growing through levels and stats. This slice gives the first real choice in that growth.

### User Journeys Affected
Extends "Level up?" in the POC overview. Adds a Stats tab to the pause menu.

### Scope
**In scope:** three whelp stats with starting values and per-point increases; one stat point per level reached, kept until spent; the Stats tab, where a point is spent; Defence reducing contact damage; Attack as the damage of each attack.
**Out of scope:** the tab row and switching (PRD 10); more stats or a stat cap; weapons (PRD 14); the bestiary (PRD 12); saving points (state lives in memory, as before).

### Requirements
- **REQ-32:** The whelp has three stats, Max HP, Attack and Defence. Each has a starting value and a per-point increase in one config file.
- **REQ-33:** Each level the whelp reaches grants one unspent stat point. Points are kept until spent.
- **REQ-34:** The Stats tab shows each stat's value and the unspent points. Confirming on a stat spends one point on it. With no points, confirming changes nothing. Up and down pick the stat.
- **REQ-35:** Attack is the damage of each attack. Defence reduces the contact damage the whelp takes, and never below zero.

### Edge Cases & Constraints
- A level-up that crosses two thresholds grants two points, one per level (the same rule as PRD 08).
- Spending on Max HP raises the current HP by the same amount, not to full. The whelp is not healed by the spend.
- Defence is a plain reduction: with contact damage of 1 and Defence 1, the blob's hit does nothing. The number is a placeholder to tune.
- Points are not earned past level 3 (the cap from PRD 08). This slice therefore gives two spendable points in total, from levels 2 and 3.
- The menu freezes play (PRD 09), so points are never spent mid-swing or mid-contact.
- Stat values are validated at startup: a missing or negative value fails at startup, not as a wrong number in play.

### Acceptance Criteria Per Requirement
- **REQ-32:** The Stats tab shows Max HP 10, Attack 2 and Defence 0 at the start of a new game.
- **REQ-33:** Reach level 2: the Stats tab shows one point. Reach level 3: it shows two. Spend a point, and the count drops by one.
- **REQ-34:** Spend a point on Max HP: Max HP rises by its per-point increase and current HP rises by the same amount. With no points, confirm does nothing.
- **REQ-35:** After one Attack point, a swing deals the new damage to a creature. After one Defence point, a blob's contact hit deals 0.

### Open Questions
- Per-point increases are placeholders: Max HP +2, Attack +1, Defence +1. Tune them in playtesting.
- Defence at 1 cancels the blob's contact damage of 1. Keep it, raise the blob's damage, or use a different formula? The draft keeps the plain reduction.
