# PRD: Mystic and Summoner clans

Status: draft. 2026-12-02

### Problem
The game has three clans, and all three fight: Shadow poisons, Drone hits hard, Cursed throws fire and raises the dead. A player who wants to support a team, or to fight through creatures of their own, has no clan to choose.

### Goal
Two clans join the lobby's list. **Mystic** is a caster: its skill is an offensive burst of arcane magic, and it is the clan that support magic (heal and haste) is built for next. **Summoner** calls creatures to its side: its skill summons a random slime that fights for it.

### Users & Roles
- **Players:** pick Mystic or Summoner in the lobby, as they pick any clan.
- **Designer (Steve):** adds the clans, their skills and their numbers as config.

### Product Fit
Finishes the first round of clans in the design brief and answers the "More clans come later, when Steve names them" note in [Clans](completed/clans.md). Summoner reuses the minions that [Raise Dead](completed/raise-dead.md) built, and Mystic is the clan the next PRD, Support magic, builds on. [Skill tree](skill-tree.md) will later give each clan more to grow into.

### User Journeys Affected
The lobby's clan choice gains two entries, and play gains two skills. Nothing else changes.

```mermaid
flowchart LR
    pick["Lobby: left and right cycle through clans"] --> shadow[Shadow]
    pick --> drone[Drone]
    pick --> cursed[Cursed]
    pick --> mystic["Mystic (new)"]
    pick --> summoner["Summoner (new)"]
    mystic --> nova["SKILL: Arcane Nova, a burst around the whelp"]
    summoner --> summon["SKILL: Summon, slimes join the whelp"]
```

### Scope
**In scope (the series)**
- A Mystic clan: its colours, an attribute and Arcane Nova, a skill that hurts every creature around the whelp.
- A Summoner clan: its colours, an attribute that makes its minions live longer, and Summon, a skill that creates slimes at the whelp's side that fight for it, using the existing minion rules.
- Both clans in the lobby, the Stats tab and the party record, with no change to how clans are chosen.
- Tests that keep each new colour apart from the others.

**Out of scope (later work)**
- Support magic: Heal and Haste. That is its own PRD, and it adds those skills to the Mystic's list.
- More summons: new creature types for Summoner to call. It starts with the slime the game already has.
- Clan territories, story and clan-only items.
- Skills grown from a tree (see Skill tree).

### Design

**Decided**
- The slime is the Blob, the creature the game already has. Summon keeps a list of types, so more slimes come later as config.
- Mystic's attribute is a shorter skill cooldown, and Summoner's is longer-lived minions.
- Mystic is mostly support, but can use offensive magic. This PRD gives it the offensive half, so it is playable alone. Support magic adds the rest.
- Summoner's first skill summons "a random slime", from a list of types, at the start.

**Proposed**
- **Arcane Nova** is a `sweep` skill with a full-circle arc (`halfAngleDeg` 180) and a short reach, so it hits everything around the whelp. It needs no new skill kind. A short charge and a short cooldown make it a close-in panic button, unlike Fireball and Lightning, which reach.
- **Mystic's attribute** is a faster skill cooldown, 25% shorter. A new clan attribute kind, `skill-cooldown`, in the clan table, checked at startup and listed on the Stats tab like the others. Support magic makes the most of it.
- **Summon** is a new skill kind, `summon`. It lists the enemy types it can call, picks one at random for each slime, and puts the slimes on free tiles around the whelp. A slime is a minion made straight from its type, at full HP, with a life of its own, so it walks, fights and crumbles by the rules built for Raise Dead. It is credited to the whelp and never targeted by creatures, as raised minions are.
- **The list starts with the Blob alone.** The pick is random from the list already, so adding slime types later is a config change.
- **One minion limit.** Summoned and raised minions count together toward a whelp's limit, so a clan with both would not exceed it. A use that makes no slime because the limit is full starts no cooldown, as Raise Dead does when it raises nothing.
- **Summoner's attribute** is longer-lived minions, 50% longer. A second new clan attribute kind, `minion-life`, in the clan table, checked at startup and listed on the Stats tab. It multiplies the life of every minion the whelp makes, summoned or raised, rounded up.
- **Colours** are suggestions to confirm on screen. Mystic is rose (`0xd8607f`) with cream markings (`0xffe6c8`). Summoner is terracotta (`0x9c5a2e`) with sand markings (`0xe6c48a`). Both must be told apart from every clan, join and effect colour, as Cursed's is, checked by a test.
- **Placeholders for tuning:** Arcane Nova charges 1 s, cools down 4 s, hits for 1.5 times the whelp's Attack within 2.5 tiles. Summon charges 2 s, cools down 8 s, calls 2 slimes, each living 25 s, with 4 minions allowed.

### Build Sequence
Each slice is built, verified and merged before the next starts, and each ends with a working build. The two clans do not depend on each other, so Mystic goes first because Support magic needs it.

| # | PRD | Adds |
|---|---|---|
| 01 | [Mystic](completed/mystic-and-summoner-clans-01-mystic.md) | Mystic: the clan entry, its colours, the cooldown attribute and Arcane Nova |
| 02 | [Summoner](completed/mystic-and-summoner-clans-02-summoner.md) | Summoner: the clan entry, its colours, longer-lived minions and the Summon skill kind |

### Requirements
Provisional IDs, `REQ-MS-n`, until built.

**Slice 01: Mystic**
- **REQ-MS-1** Mystic is the fourth entry in the clan table, with a body colour and marking colour, checked at startup like every clan.
- **REQ-MS-2** Mystic's colours are told apart from every other clan's colours, the join colours, the effect colours and the creature colours, by a test.
- **REQ-MS-3** Mystic has a clan attribute that shortens its skill cooldowns by a share, 25% to start. It is one attribute kind in the clan table, checked at startup, and the Stats tab lists it.
- **REQ-MS-4** Mystic's skill is Arcane Nova, in the skill table. Used, it hurts every living creature in a full circle around the whelp, for the whelp's Attack total times a multiplier, rounded down, through the normal hit path so resistances and kill credit count.
- **REQ-MS-5** The skill's cooldown for a Mystic whelp is shortened by the attribute, and for another clan is unchanged. The charge time is not shortened.

**Slice 02: Summoner**
- **REQ-MS-6** Summoner is the fifth entry in the clan table, with colours that pass the same test as REQ-MS-2.
- **REQ-MS-7** Summon is a new skill kind. Its definition names the creature types it can call, how many per use, how long each lives, and the share of HP each starts with. The table's checks fail at startup, naming the skill, for an unknown type, a count below one, or a life or HP share out of range.
- **REQ-MS-8** Using Summon puts a minion of a type picked at random from its list on a free tile next to the whelp, for each one it calls, up to the whelp's minion limit. The pick is by a random source passed in, so a test can fix it.
- **REQ-MS-9** A summoned minion follows the existing minion rules: it goes for the nearest creature in sight, follows the whelp otherwise, fades and crumbles at the end of its life, is credited to its whelp, and is never targeted by creatures.
- **REQ-MS-10** Summoned and raised minions count together toward a whelp's limit. A use that calls nothing, because the limit is full, starts no cooldown.
- **REQ-MS-11** A whelp that goes down loses its summoned minions, as it does its raised ones.
- **REQ-MS-14** Summoner has a clan attribute that lengthens the life of its minions by a share, 50% to start. It is one attribute kind in the clan table, checked at startup, and the Stats tab lists it. A slime a Summoner calls lives that much longer, and a minion of another clan's whelp is unchanged.

**Across the series**
- **REQ-MS-12** Both clans appear in the lobby's clan choice, in the party record and on the Stats tab, with no change to how clans are chosen.
- **REQ-MS-13** The new rules (the cooldown share, the summon pick and placement, the limit) are pure code with tests. The scene only wires them in.

### Edge Cases & Constraints
- **Five clans in the lobby.** The clan choice already wraps around, so no layout change is expected. Check it on the narrowest screen.
- **Both skills at the limit.** A Summoner at its limit using Summon gets a cue that nothing was called, as Raise Dead gives when it raises nothing.
- **No free tile.** Slimes use the nearest free tiles, the same way a whelp respawns. If there are none, that slime is not called.
- **A pause or freeze** stops a slime's life as it stops a raised minion's, because both are stepped below the gates.
- **Longer life applies to raised minions too.** A Summoner whelp has no Raise Dead, but the attribute is on the whelp, so any minion it makes lives longer.
- **Several summoners** each have their own minions and limit.
- **The Mystic's cooldown share** applies to every skill it holds, so it stays right when support magic adds Heal and Haste.
- **State:** the clan table, the skill table, the summon pick and the limit are plain config and pure functions (stack decision).

### Acceptance Criteria Per Requirement
- **REQ-MS-1 to 3, 6, 7:** the table's startup checks reject a bad entry with the clan or skill named, and a colour test fails when a colour is too close to another.
- **REQ-MS-4 and 5:** tests for the circle's hits, the multiplier, a hit through resistance, and the cooldown with and without the attribute. By eye: a Mystic uses Arcane Nova among creatures and a Drone's cooldown is longer.
- **REQ-MS-8 to 11 and 14:** tests with a fixed random source: one type, then a list of two, the limit, a full limit starting no cooldown, minions cleared on a whelp going down, and a life with and without the attribute. By eye: a Summoner calls slimes that fight, and they last longer than a Cursed whelp's.
- **REQ-MS-12 and 13:** both clans appear in the lobby on touch, keyboard and pad. `npm test` covers the pure rules.

The series is done when four whelps, one of each of Mystic and Summoner and two others, play a Trial together: the Mystic clears a ring of creatures with its nova, and the Summoner's slimes fight beside it.

### Open Questions
Settled on 2026-12-02:
- **More slime types.** Decided: the same slime, the Blob, for now.
- **Mystic's attribute.** Decided: a shorter skill cooldown.
- **Summoner's attribute.** Decided: slimes that live longer.

Still open:
- **Colours and numbers** are all to confirm on screen and tune in playtesting.
