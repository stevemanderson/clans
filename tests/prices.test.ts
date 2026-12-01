// Checks for item prices (Shop 01, REQ-102): every item has a buy price, and sells for half of it, rounded down.
// Run with `npm test`. Pure state only, so no Phaser is loaded.
import { ITEM_TYPES, ITEMS, ItemDef, SELL_RATIO } from "../src/config/items";
import { buyPrice, sellPrice } from "../src/state/prices";
import { validateItems } from "../src/state/inventory";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

function errorOf(fn: () => void): string {
  try {
    fn();
    return "";
  } catch (e) {
    return (e as Error).message;
  }
}

function priced(price: number): ItemDef {
  return { id: `p${price}`, name: `Priced ${price}`, type: "material", price };
}

// REQ-102: an item sells for half its buy price, rounded down.
{
  check("the sell ratio is one half", SELL_RATIO === 0.5, `${SELL_RATIO}`);
  check("the buy price is the config price", buyPrice(priced(20)) === 20);
  check("10 sells for 5", sellPrice(priced(10)) === 5, `${sellPrice(priced(10))}`);
  check("7 sells for 3", sellPrice(priced(7)) === 3, `${sellPrice(priced(7))}`);
  check("1 sells for 0", sellPrice(priced(1)) === 0, `${sellPrice(priced(1))}`);
  check("0 sells for 0", sellPrice(priced(0)) === 0, `${sellPrice(priced(0))}`);
  check("every shipped item has a sell price of 0 or more", ITEMS.every((i) => sellPrice(i) >= 0 && sellPrice(i) <= buyPrice(i)));
}

// REQ-102: a missing, negative or fractional price fails at startup with an error naming the item.
{
  check("the shipped prices pass", errorOf(() => validateItems()) === "", errorOf(() => validateItems()));
  check("a price of 0 passes", errorOf(() => validateItems(ITEM_TYPES, [...ITEMS, priced(0)])) === "");

  const { price: _dropped, ...noPrice } = priced(5);
  const missing = { ...noPrice, name: "Unpriced rock" } as ItemDef;
  const missingError = errorOf(() => validateItems(ITEM_TYPES, [...ITEMS, missing]));
  check("a missing price fails and names the item", missingError.includes("Unpriced rock"), missingError);

  const negativeError = errorOf(() => validateItems(ITEM_TYPES, [...ITEMS, priced(-1)]));
  check("a negative price fails and names the item", negativeError.includes("Priced -1"), negativeError);

  const fractionError = errorOf(() => validateItems(ITEM_TYPES, [...ITEMS, priced(2.5)]));
  check("a fractional price fails and names the item", fractionError.includes("Priced 2.5"), fractionError);

  const nanError = errorOf(() => validateItems(ITEM_TYPES, [...ITEMS, priced(Number.NaN)]));
  check("a NaN price fails", nanError.includes("price"), nanError);
}

console.log(failures === 0 ? "All price checks passed" : `${failures} check(s) failed`);
if (failures > 0) {
  process.exit(1);
}
