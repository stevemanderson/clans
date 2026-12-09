// Saved-data constants (Persistence 01): the format version, the limits every saved number and name is checked against, and the
// field table the reference document is made from. No Phaser import. The rules that use these are in state/save.ts.
// All limits are placeholders to tune in playtesting. They exist so a hand-edited record cannot hold a silly number.

// The format version of every record the game writes now. Raise it when a saved field changes, and add an upgrade step for the old one
// (UPGRADE_STEPS in state/save.ts). A record with a higher version than this is refused.
export const SAVE_VERSION = 4;

// What changed in each version, for the reference document.
export const SAVE_VERSION_HISTORY: readonly { version: number; note: string }[] = [
  { version: 1, note: "First format: a session record and a character record." },
  { version: 2, note: "Every whelp state (a character, a guest seat) holds a sex, male or female. An older record is given male." },
  { version: 3, note: "Every whelp state holds the Trial goals it has earned skill points for. An older record has none." },
  { version: 4, note: "Every whelp state holds the skill tree nodes it has bought. An older whelp has the node of the skill it carries, if that node is not free." },
];

// The difficulty values a session can hold. One for now; a later PRD adds more with no change to the format (Persistence, Design).
export const DIFFICULTIES: readonly string[] = ["normal"];
export const DEFAULT_DIFFICULTY = DIFFICULTIES[0];

// An id is 1 to ID_MAX of these characters. Ids are made by the game, so this only refuses what could not have been.
export const ID_MAX = 64;
export const ID_PATTERN = /^[A-Za-z0-9_-]+$/;

// A name is plain text: 1 to NAME_MAX characters, with no control characters and no angle brackets (so it can never be taken for markup).
export const NAME_MAX = 24;

// How many of each record the browser keeps. A save of a new id past the limit is refused with a message.
export const MAX_SESSIONS = 20;
export const MAX_CHARACTERS = 40;

// Number limits. Levels and the like have no cap in the game yet, so these are only sanity bounds.
export const MAX_LEVEL = 1000;
export const MAX_XP = 10_000_000;
export const MAX_STAT = 100_000;
export const MAX_GOLD = 1_000_000_000;
export const MAX_EARNED_GOALS = 1000;
export const EARNED_GOAL_MAX = 200;

// The storage names. The browser store uses these for its IndexedDB database and its local storage key prefix.
export const SAVE_DB_NAME = "clans-saves";
export const SAVE_KEY_PREFIX = "clans.save.";

// The message shown when saving or loading fails. Never fatal: the game goes on.
export const SAVE_FAILED_TEXT = "Could not save. The game goes on.";

// One saved field, for the reference document: its record, its path (an array is `[]`), its type and what limits it.
export interface SavedField {
  record: "session" | "character";
  path: string;
  type: string;
  limit: string;
}

// The whelp's own state, shared by a character record and a guest seat. `base` is the path it sits under.
function whelpFields(record: SavedField["record"], base: string): SavedField[] {
  const f = (path: string, type: string, limit: string): SavedField => ({ record, path: `${base}${path}`, type, limit });
  return [
    f("sex", "string", "one of: male, female"),
    f("skill", "string or null", "a skill id in the clan's own skill list"),
    f("stats", "object", "the whelp's stats, below"),
    f("stats.maxHp", "integer", `1 to ${MAX_STAT}`),
    f("stats.hp", "number", "0 to maxHp plus the largest growth stage Max HP bonus (config/stages.ts) and the most Max HP any skill tree gives (config/skill-trees.ts)"),
    f("stats.attack", "integer", `0 to ${MAX_STAT}`),
    f("stats.defence", "integer", `0 to ${MAX_STAT}`),
    f("stats.speed", "integer", `0 to ${MAX_STAT}`),
    f("stats.level", "integer", `1 to ${MAX_LEVEL}`),
    f("stats.xp", "integer", `0 to ${MAX_XP}`),
    f("stats.unspentPoints", "integer", `0 to ${MAX_STAT}`),
    f("earnedGoals", "array", `at most ${MAX_EARNED_GOALS} Trial goals`),
    f("earnedGoals[]", "string", `a Trial id, a colon and a goal type, at most ${EARNED_GOAL_MAX} characters, each once. The Trial need not still exist`),
    f("unlocked", "array", "the skill tree nodes bought"),
    f("unlocked[]", "string", "a node id of the clan's tree (config/skill-trees.ts), each once"),
    f("inventory", "object", "the bag and the equipped items"),
    f("inventory.bag", "array", "one entry per bag cell"),
    f("inventory.equipped", "object", "one entry per equipment slot in config/equipment.ts"),
    f("inventory.bag[]", "stack or null", "exactly the bag's cell count"),
    f("inventory.bag[].item", "string", "an item id in config/items.ts"),
    f("inventory.bag[].count", "integer", "1 to the item type's stack limit"),
    f("inventory.equipped.<slot>", "string or null", "an item id whose type fills that slot, in every slot it fills; the weapon slot holds a weapon"),
    f("chest", "array", "one entry per chest cell"),
    f("chest[]", "stack or null", "exactly the chest's cell count"),
    f("chest[].item", "string", "an item id in config/items.ts"),
    f("chest[].count", "integer", "1 to the item type's stack limit"),
    f("gold", "integer", `0 to ${MAX_GOLD}`),
  ];
}

// Every saved field. A test fails when a record the validator accepts holds a field that is not here, or this lists one it never holds.
export const SAVED_FIELDS: readonly SavedField[] = [
  { record: "session", path: "id", type: "string", limit: `1 to ${ID_MAX} letters, digits, - or _` },
  { record: "session", path: "name", type: "string", limit: `plain text, 1 to ${NAME_MAX} characters` },
  { record: "session", path: "savedAt", type: "integer", limit: "milliseconds since 1970, 0 or more" },
  { record: "session", path: "version", type: "integer", limit: `1 to ${SAVE_VERSION}` },
  { record: "session", path: "difficulty", type: "string", limit: `one of: ${DIFFICULTIES.join(", ")}` },
  { record: "session", path: "completed", type: "array", limit: "Trial ids" },
  { record: "session", path: "completed[]", type: "string", limit: "a Trial id in config/trials.ts, each once" },
  { record: "session", path: "seen", type: "array", limit: "enemy type ids" },
  { record: "session", path: "seen[]", type: "string", limit: "an enemy type id in config/enemy-types.ts, each once" },
  { record: "session", path: "shop", type: "object", limit: "the shopkeeper's gold and stock" },
  { record: "session", path: "shop.gold", type: "integer", limit: `0 to ${MAX_GOLD}` },
  { record: "session", path: "shop.stock", type: "array", limit: "one entry per shop cell" },
  { record: "session", path: "shop.stock[]", type: "stack or null", limit: "exactly the shop's cell count" },
  { record: "session", path: "shop.stock[].item", type: "string", limit: "an item id in config/items.ts" },
  { record: "session", path: "shop.stock[].count", type: "integer", limit: "1 to the item type's stack limit" },
  { record: "session", path: "seats", type: "array", limit: "one entry per seat, in join order" },
  { record: "session", path: "seats[]", type: "object", limit: "1 to 4 seats" },
  { record: "session", path: "seats[].clan", type: "string", limit: "a clan id in config/clans.ts" },
  { record: "session", path: "seats[].colorIndex", type: "integer", limit: "a join colour index, each once" },
  { record: "session", path: "seats[].characterId", type: "string", limit: "an id, as above. A seat holds this or `member`, not both" },
  { record: "session", path: "seats[].member", type: "whelp state", limit: "a guest's whelp. A seat holds this or `characterId`, not both" },
  ...whelpFields("session", "seats[].member."),
  { record: "character", path: "id", type: "string", limit: `1 to ${ID_MAX} letters, digits, - or _` },
  { record: "character", path: "name", type: "string", limit: `plain text, 1 to ${NAME_MAX} characters` },
  { record: "character", path: "version", type: "integer", limit: `1 to ${SAVE_VERSION}` },
  { record: "character", path: "clan", type: "string", limit: "a clan id in config/clans.ts" },
  ...whelpFields("character", ""),
];
