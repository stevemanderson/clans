# PRDs — Clans

Product requirements, one per feature, with numbered requirements (REQ-N). The Academy POC is built as a sequence of small PRDs in build order, each shipped and verified before the next starts.

## Planned

Each series is built one slice at a time, in the order listed.

- [Skill tree](skill-tree.md) — a work in progress: skill points on level-ups, a tree per clan and a Skills tab to unlock and equip skills · draft (work in progress)
- [Two players on one touch screen](shared-touch-screen.md) — a second touch seat with a compact split layout, chosen in the lobby · draft
- [Network play](network-play.md) — series overview: a host starts a session and shares its ID, up to four seats join from other browsers, and the host's browser owns the game · draft
- [Network play 01: The relay](network-play-01-relay.md) — the relay service: sessions with an ID, join by ID, the four-seat cap, limits, and a test client · draft
- [Network play 02: Host, join and the lobby](network-play-02-host-join-lobby.md) — Host and Join on the start screen, and remote seats in the lobby with clan select · draft
- [Network play 03: Controls over the wire](network-play-03-controls-over-the-wire.md) — a joiner's controls sent to the host, validated, and read as a device · draft
- [Network play 04: Snapshots](network-play-04-snapshots.md) — the host sends a plain snapshot of the world and a joiner draws it, running no rules · draft
- [Network play 05: Menus and Trials](network-play-05-menus-and-trials.md) — the pause menu, chest, shop, bed, ready check, Trial select and results for remote seats · draft
- [Network play 06: Leaving](network-play-06-leaving.md) — a joiner leaving or dropping and rejoining its seat, and the host leaving and closing the session · draft
- [Whelp art 02: Facing and walking](whelp-art-02-walking.md) — the whelp faces the way it moves and plays its four-frame walk by distance walked · draft
- [Brute art](brute-art.md) — the Brute drawn from the designer's monster sheet: walks, flips to face right, and shows in its body and the Bestiary · draft
- [Trials from Tiled](trials-from-tiled.md) — lay out a Trial in Tiled and import it as checked Trial data with `npm run trials:import` · draft
- [Inventory preview](inventory-preview.md) — the inventory page shows the whelp, in its clan's colours and stage, wearing what it has equipped · draft (future, after the art pipeline)

## Completed

- [Completed PRDs](completed/INDEX.md) — every finished PRD: the Academy POC overview, 01 to 17 and 12b, same-screen multiplayer overview and 01 to 04, standard controls, and the Academy and Trials overview and 01 to 13, the Clans overview and 01 and 02, the Status effects overview and 01 to 03, and the Shop overview and 01 to 03, and Mobile touch controls, Touch hide toggle, Touch one-button combat and Shared one-button combat, No level cap and Menu hold to repeat, and the Clan skills overview and 01 to 03, and the Raise Dead overview and 01 to 03, and the Mystic and Summoner clans overview and 01 (Mystic) and 02 (Summoner), and the Support magic overview and 01 (Heal) and 02 (Haste), and the Persistence overview and 01 (formats and a browser store), 02 (saving and resuming), 03 (characters) and 04 (characters in sessions), and Touch rename and delete, Undead take damage, Control remapping, Monster abilities 01 (reactive abilities) and 02 (the eight monsters), and Growth stages (stages and bonuses, sex and save version 2, drawings and sizes), and UI theme 01 (pixel font, shared theme and steady panels) and 02 (rows, columns, and the start and lobby screens), and Aim settings (the pause menu's Aim tab), and Chest detail panel (the item's stats under the bag, and mouse hover), and Bestiary grid (portraits, with the selected monster's stats), and Art previewer (a dev page for whelp stages, monsters and exported sheets), and Whelp art 01 (the designer's whelp sheets, recoloured and sized) · completed
