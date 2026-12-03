// Pins the pure layout of menu rows (UI theme 02): row tops, the n-th selectable row, the value's width beside its label, the highlight cut
// to the view, and the row under a press. Run with `npm test`. Pure state only, so no Phaser is loaded.
import { RowSpec, cursorBand, highlight, pressedRow, rowTops, selectableIndex, valueWidth } from "../src/state/menuRows";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

{
  const { tops, total } = rowTops([10, 20, 5]);
  check("rows stack one after another", tops.join() === "0,10,30" && total === 35);
  check("no rows have no height", rowTops([]).total === 0);
}
{
  const specs: RowSpec[] = [
    { kind: "line", text: "Clan" },
    { kind: "row", label: "HP", value: "5", selectable: true },
    { kind: "gap" },
    { kind: "row", label: "Gold", value: "9" },
    { kind: "row", label: "Range", value: "3", selectable: true },
  ];
  check("the n-th selectable row skips lines, gaps and plain rows", selectableIndex(specs, 0) === 1 && selectableIndex(specs, 1) === 4);
  check("a selection past the last selectable row is none", selectableIndex(specs, 2) === -1 && selectableIndex([], 0) === -1);
}
{
  check("a value takes what is left of the row", valueWidth(300, 100, 10) === 190);
  check("a value never gets less than its minimum", valueWidth(100, 95, 10) === 20);
  const inView = highlight(10, 50, 200, 20, 0, 300, 2);
  check("a row in the view is highlighted whole, with a marker on its left", inView?.fill.y === 50 && inView.fill.height === 20 && inView.marker.width === 2 && inView.marker.x === 10);
  const cut = highlight(10, 90, 200, 30, 0, 100, 2);
  check("a row half out of the view is highlighted only where it shows", cut?.fill.y === 90 && cut.fill.height === 10 && cut.marker.height === 10);
  check("a row outside the view has no highlight", highlight(10, 150, 200, 20, 0, 100, 2) === null && highlight(10, -40, 200, 20, 0, 100, 2) === null);
}
{
  const heights = [10, 20, 5];
  const { tops } = rowTops(heights);
  check("a press lands on the row under it", pressedRow(tops, heights, 112, 100) === 1 && pressedRow(tops, heights, 100, 100) === 0 && pressedRow(tops, heights, 134, 100) === 2);
  check("a press outside the rows lands on none", pressedRow(tops, heights, 99, 100) === -1 && pressedRow(tops, heights, 135, 100) === -1);
}

{
  const specs: RowSpec[] = [
    { kind: "line", text: "Heading" },
    { kind: "row", label: "A", value: "1", selectable: true },
    { kind: "row", label: "B", value: "2", selectable: true },
    { kind: "row", label: "C", value: "3", selectable: true },
    { kind: "line", text: "tail 1" },
    { kind: "line", text: "tail 2" },
  ];
  const heights = [10, 10, 10, 10, 10, 10];
  const { tops } = rowTops(heights);
  const first = cursorBand(specs, tops, heights, 1);
  const middle = cursorBand(specs, tops, heights, 2);
  const last = cursorBand(specs, tops, heights, 3);
  check("the first selectable row's band reaches the top, so the heading scrolls into view", first?.top === 0 && first.height === 20);
  check("a middle row's band is just its own row", middle?.top === 20 && middle.height === 10);
  check("the last selectable row's band reaches the end, so the lines below it scroll into view", last?.top === 30 && last.height === 30);
  check("no selection has no band", cursorBand(specs, tops, heights, -1) === null);
  // With a view of 40 over 60 pixels of content, the last row's band puts the whole tail in view.
  check("the view can reach the end of the content from the last row", last !== null && last.top + last.height === 60);
}

process.exit(failures > 0 ? 1 : 0);
