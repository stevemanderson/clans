// The names a snapshot may use, looked up in the game's own tables (Network play 04b). Pure. A joiner never trusts a string from the host: a map, a Trial, an enemy
// type, an item, a clan or a facing is used only when it is a key of the table, through a Map so that "constructor" or "__proto__" is simply not found.
import { ACADEMY } from "../config/maps";
import type { MapDef } from "../config/maps";
import { TRIALS, type TrialDef } from "../config/trials";
import { ENEMY_TYPES, type EnemyType } from "../config/enemy-types";
import { ITEMS } from "../config/items";
import type { ItemDef } from "../config/items";
import { CLANS } from "../config/clans";
import { WHELP_DIRECTIONS, type WhelpDirection } from "../config/whelp-art";
import type { Clan } from "../config/clans";

const MAPS = new Map<string, MapDef>([[ACADEMY.name, ACADEMY], ...TRIALS.map((t): [string, MapDef] => [t.map.name, t.map])]);
const TRIAL_BY_ID = new Map<string, TrialDef>(TRIALS.map((t) => [t.id, t]));
const ENEMIES = new Map<string, EnemyType>(ENEMY_TYPES.map((e) => [e.id, e]));
const ITEM_BY_ID = new Map<string, ItemDef>(ITEMS.map((i) => [i.id, i]));
const CLAN_BY_ID = new Map<string, Clan>(CLANS.map((c) => [c.id, c]));
const FACINGS = new Set<string>(WHELP_DIRECTIONS);

export const mapByName = (name: string): MapDef | null => MAPS.get(name) ?? null;
export const trialById = (id: string): TrialDef | null => TRIAL_BY_ID.get(id) ?? null;
export const enemyById = (id: string): EnemyType | null => ENEMIES.get(id) ?? null;
export const itemById = (id: string): ItemDef | null => ITEM_BY_ID.get(id) ?? null;
export const clanById = (id: string): Clan | null => CLAN_BY_ID.get(id) ?? null;
export const facingOf = (face: string): WhelpDirection => (FACINGS.has(face) ? (face as WhelpDirection) : "down");

// Text from the host as printable characters only, so nothing but plain text is ever drawn.
export function plainText(text: string): string {
  return text.replace(/[^\x20-\x7e]/g, "");
}
