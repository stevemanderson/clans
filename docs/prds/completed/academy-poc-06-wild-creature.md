# PRD: Academy POC 06 — Wild creature

Status: completed. 2026-11-29

### Problem
The training ground is empty. Without an enemy, there is nothing to fight and no reason to explore.

### Goal
One wild creature type roams the training ground. When the whelp gets close, the creature engages and deals damage on contact.

### Users & Roles
- **Player:** meets a creature while exploring and feels the threat.
- **Developer:** has one creature definition that later creatures can follow.

### Product Fit
Starts the free-roaming battle loop from the design brief: monsters in each territory, fought on the way through.

### User Journeys Affected
Extends "Wild creature engages" in the POC overview: the encounter now happens.

### Scope
**In scope:** one creature type with a placeholder sprite; roaming within the training ground; an engagement range; contact damage to the whelp with a cooldown; the HUD showing the damage.
**Out of scope:** the whelp attacking back (PRD 07); the creature's HP and defeat (PRD 07); XP and loot (PRDs 08, 09).

### Requirements
- **REQ-17:** One creature type roams inside the training ground, avoiding obstacles and staying within bounds.
- **REQ-18:** When the whelp comes within an engagement range, the creature turns to engage.
- **REQ-19:** While engaged, the creature deals damage to the whelp on contact, at most once per cooldown.

### Edge Cases & Constraints
- The creature never spawns on top of the whelp or inside an obstacle.
- Damage on contact respects the cooldown, so standing still does not drain HP every frame.
- The creature keeps roaming if the whelp leaves its engagement range.

### Acceptance Criteria Per Requirement
- **REQ-17:** Watch the creature for a minute: it moves around the training ground and never leaves its bounds or enters an obstacle.
- **REQ-18:** Walk toward the creature: it turns to engage when the whelp is in range, and not before.
- **REQ-19:** Stand in contact: whelp HP drops, at most once per cooldown, and the HUD reflects it.

### Open Questions
- Engagement range, roam pattern and damage are placeholders for playtesting.
