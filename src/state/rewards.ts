// Trial reward items (Academy and Trials 13, REQ-91). Pure functions with no Phaser import, so who gets what, and
// where it lands, can be checked without a scene.
import type { TrialReward } from "../config/trials";
import { itemDef, ItemDef } from "../config/items";
import { addItem, addToCells } from "./inventory";
import type { Party } from "./party";

// Where one part of a reward went: the player's bag, their chest, or nowhere (both full).
export type RewardPlace = "bag" | "chest" | "dropped";

// One part of one reward for one player: `count` of `item` went to `place`. A stack that only partly fits is split
// into up to three parts, one per place, in that order.
export interface RewardGrant {
  item: ItemDef;
  count: number;
  place: RewardPlace;
}

// Gives every party member each of the Trial's reward items (REQ-91): into the bag, what doesn't fit into that
// member's chest, and what doesn't fit there is dropped. Only the group's first completion gives items: when
// `firstCompletion` is false nothing changes and every member's list is empty. Returns one list per member, in
// party order, of what went where.
export function giveTrialRewards(party: Party, rewards: readonly TrialReward[], firstCompletion: boolean): RewardGrant[][] {
  return party.map((member) => {
    const grants: RewardGrant[] = [];
    if (!firstCompletion) {
      return grants;
    }
    for (const reward of rewards) {
      const item = itemDef(reward.item);
      const afterBag = addItem(member.inventory, item, reward.count);
      const afterChest = addToCells(member.chest, item, afterBag);
      const parts: [number, RewardPlace][] = [
        [reward.count - afterBag, "bag"],
        [afterBag - afterChest, "chest"],
        [afterChest, "dropped"],
      ];
      for (const [count, place] of parts) {
        if (count > 0) {
          // Two rewards of the same item that land in the same place are listed once, with their total.
          const same = grants.find((g) => g.item.id === item.id && g.place === place);
          if (same) {
            same.count += count;
          } else {
            grants.push({ item, count, place });
          }
        }
      }
    }
    return grants;
  });
}

// One player's items line on the results screen, e.g. "Items: Whelp scale x5 (bag), Pike (chest)". Empty when the
// player got nothing, so the screen shows no items line (a repeat run, a failure, or a Trial with no rewards).
export function rewardLine(grants: readonly RewardGrant[]): string {
  if (grants.length === 0) {
    return "";
  }
  const parts = grants.map((g) => `${g.item.name}${g.count > 1 ? ` x${g.count}` : ""} (${g.place})`);
  return `Items: ${parts.join(", ")}`;
}
