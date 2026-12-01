# PRD: Clans

Status: draft. 2026-12-01

### Problem
Every whelp is the same. The game is called Clans, but there are no clans: a player can't choose who their whelp is, and nothing about one whelp plays differently from another.

### Goal
Each player chooses their whelp's clan in the lobby, right after joining. The clan sets the whelp's colour and gives it a clan attribute that changes how it fights. There are two clans to start: Shadow and Drone.

### Users & Roles
- **Players:** pick a clan that suits how they want to play, and see it on their whelp.
- **Designer (Steve):** adds clans and their attributes as config.

### Product Fit
The first step toward the clan territories in the design brief. Clans here are a whelp's identity and a set of bonuses. Clan territories, clan stories and clan rivalries come later.

### User Journeys Affected
Changes the lobby step of **Academy and Trials: the core loop**.

```mermaid
flowchart LR
    join[Device presses confirm: joins] --> pick[Its slot shows a clan: left and right to change]
    pick -- confirm --> locked[Clan locked]
    locked -- cancel --> pick
    locked --> start{Every joined player locked?}
    start -- yes, a joined device presses Start --> academy[Academy: whelps in their clan colours]
```

### Scope
**In scope (the series):**
- A clan table in config: Shadow (black and grey) and Drone (purple).
- Clan select in the lobby, after a device joins.
- The whelp's body colour from its clan. Players stay told apart by their join colour.
- Clan attributes as data. Shadow: a 25% chance to poison on every hit. Drone: +50% to the Attack bonus of swords and pikes.

**Out of scope (later work):**
- More clans.
- Clan territories, story and NPCs.
- Changing clan after the lobby.
- Clan-only items.

### Build Sequence
Each slice is built, verified and merged before the next starts, and each ends with a working build. Requirement IDs continue from the status effects series (REQ-123). Slice 02 needs status effects slice 01 (Shadow's poison).

| # | PRD | Adds |
|---|---|---|
| 01 | [Clan select](completed/clans-01-clan-select.md) | The clan table, choosing a clan in the lobby, and clan colours |
| 02 | [Clan attributes](clans-02-clan-attributes.md) | Shadow's auto-poison and Drone's sword and pike bonus, as data |

### Requirements

**Slice 01: Clan select**
- **REQ-124** Clans are one config table, each with a name and a colour, checked at startup. It starts with Shadow (black and grey) and Drone (purple).
- **REQ-125** After a device joins in the lobby, its slot shows a clan. That device's left and right change it, and its confirm locks it in. Its cancel unlocks it. The game starts only when every joined player has locked a clan. Several players can pick the same clan.
- **REQ-126** A whelp's body takes its clan's colour. Its join colour stays on its outline, its HUD strip and its dorm room, so players stay told apart.
- **REQ-127** The clan is held in the party record, and the Stats tab shows it.

**Slice 02: Clan attributes**
- **REQ-128** A clan can have attributes, set in the clan table and checked at startup. The Stats tab lists them.
- **REQ-129** Shadow: every hit the whelp lands has a 25% chance to apply poison, as well as its weapon's own effect.
- **REQ-130** Drone: a sword's or a pike's Attack bonus is 50% higher, rounded down.

### Edge Cases & Constraints
- **The brute is purple too** (`0xb04ad8`), and so is the fourth join colour (`0xb07bff`). Drone's purple must be told apart from both, or the brute's colour changes.
- **State:** clans and their attributes are plain config and pure functions, testable without Phaser (stack decision).

### Acceptance Criteria Per Requirement
Each slice's PRD states the criteria for its own requirements. The series is done when slice 02 is merged, and two players, one Shadow and one Drone, play a Trial: the Shadow whelp's hits sometimes poison, and the Drone whelp's pike hits harder.

### Open Questions
- **Exact colours:** suggested Shadow `0x3a3a44` with grey `0x8a8a94` markings, and Drone `0x7a3cc8`. To be confirmed on screen.
- **More clans** come later, when Steve names them.
