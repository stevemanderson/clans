// Checks for the fixture adjacency and ownership rules (Academy and Trials 04, REQ-78): the eight neighbours,
// nearest-fixture-with-a-tie rule, and ownership. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { eightNeighbors, Fixture, isAdjacentTile, nearestFixture, ownsFixture } from "../src/state/fixtures";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const BED_0: Fixture = { kind: "bed", owner: 0, tile: { col: 5, row: 5 } };
const BED_1: Fixture = { kind: "bed", owner: 1, tile: { col: 10, row: 10 } };

// REQ-78: adjacency means any of the eight tiles around the fixture, including a diagonal neighbour, but not
// the fixture's own tile.
check("orthogonal neighbour is adjacent", isAdjacentTile({ col: 5, row: 4 }, BED_0.tile));
check("diagonal neighbour is adjacent", isAdjacentTile({ col: 6, row: 6 }, BED_0.tile));
check("the fixture's own tile is not adjacent", !isAdjacentTile({ col: 5, row: 5 }, BED_0.tile));
check("two tiles away is not adjacent", !isAdjacentTile({ col: 7, row: 5 }, BED_0.tile));
check("eightNeighbors lists all eight surrounding tiles", eightNeighbors(BED_0.tile).length === 8);
check(
  "eightNeighbors never includes the centre tile",
  !eightNeighbors(BED_0.tile).some((t) => t.col === BED_0.tile.col && t.row === BED_0.tile.row),
);

// REQ-78 edge cases: next to two fixtures at once, the use goes to the nearest.
{
  const near = nearestFixture({ col: 4, row: 5 }, [BED_0, BED_1]);
  check("picks the only adjacent fixture", near === BED_0);
  check("not next to anything returns null", nearestFixture({ col: 0, row: 0 }, [BED_0, BED_1]) === null);
}
{
  // A fixture one tile (orthogonal) away and one slightly further diagonally: the orthogonal one is nearer.
  const orthogonal: Fixture = { kind: "bed", owner: 0, tile: { col: 1, row: 0 } };
  const diagonal: Fixture = { kind: "bed", owner: 1, tile: { col: 1, row: 1 } };
  const near = nearestFixture({ col: 0, row: 0 }, [diagonal, orthogonal]);
  check("the strictly nearer fixture wins over a farther one", near === orthogonal);
}
{
  // A tie (equally near both fixtures) goes to the first fixture in config order.
  const first: Fixture = { kind: "bed", owner: 0, tile: { col: 1, row: 0 } };
  const second: Fixture = { kind: "bed", owner: 1, tile: { col: -1, row: 0 } };
  const whelpTile = { col: 0, row: 0 };
  check("a tie goes to the first fixture in config order", nearestFixture(whelpTile, [first, second]) === first);
  check("reordering the tie still picks the first listed", nearestFixture(whelpTile, [second, first]) === second);
}

// REQ-78: a fixture belongs to the owner that matches its dorm; another player's does not.
check("the owner's own bed is owned", ownsFixture(0, BED_0));
check("another player's bed is not owned", !ownsFixture(1, BED_0));
check("an unowned room's bed (no matching owner) is not owned", !ownsFixture(2, BED_1));

// REQ-79: a chest fixture is ownership-checked the same way as a bed, and both can sit next to each other.
{
  const chest: Fixture = { kind: "chest", owner: 0, tile: { col: 6, row: 5 } };
  check("the owner's own chest is owned", ownsFixture(0, chest));
  check("another player's chest is not owned", !ownsFixture(1, chest));
  const near = nearestFixture({ col: 5, row: 4 }, [BED_0, chest]);
  check("the nearer of a bed and a chest wins", near === BED_0);
}

// Shop 02, REQ-104: the shopkeeper has no owner, so every whelp may use it.
{
  const shop: Fixture = { kind: "shop", owner: null, tile: { col: 11, row: 3 } };
  check("any whelp may use the shopkeeper", [0, 1, 2, 3].every((owner) => ownsFixture(owner, shop)));
  check("the shopkeeper is found next to it", nearestFixture({ col: 11, row: 4 }, [BED_0, shop]) === shop);
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exit(1);
}
console.log("All fixture checks passed");
