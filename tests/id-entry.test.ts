// Checks for the join screen's ID entry and the mode and host menus (Network play 02a, REQ-JOIN-1, 4, 6, 7). Pure state, no Phaser.
import {
  BACK_ROW, DELETE_CELL, gridLines, ID_CELLS, ID_GRID_COLUMNS, idComplete, idText, JOIN_ROW, NEW_ID_ENTRY, SEATS_ROW, backspace, cleanId, stepIdEntry, typeText, type IdEntry,
} from "../src/state/idEntry";
import { HOST_BACK_ROW, HOST_CREATE_ROW, HOST_SEATS_ROW, HOST_SETUP, MODE_CHOICES, stepHostSetup, stepMode } from "../src/state/netMenus";
import { SESSION_ID_ALPHABET } from "../src/relay/core";

let failures = 0;
function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) {
    failures++;
  }
}
const press = (...names: string[]) => ({ has: (a: string) => names.includes(a) });

// ---- REQ-JOIN-6: what an ID may hold ----
check("J6 cleanId upper-cases", cleanId("abc234") === "ABC234");
check("J6 cleanId drops characters outside the alphabet", cleanId("a-b I0O1l c") === "ABC", cleanId("a-b I0O1l c"));
check("J6 cleanId keeps all 31 alphabet characters", cleanId(SESSION_ID_ALPHABET.toLowerCase()) === SESSION_ID_ALPHABET);
check("J6 typing is cut to 6 characters", typeText(NEW_ID_ENTRY, "abcdefghjk").id === "ABCDEF");
check("J6 pasted text is cleaned the same way", typeText(NEW_ID_ENTRY, " ab-cd\n23 ").id === "ABCD23");
check("J6 typing adds to what is there", typeText(typeText(NEW_ID_ENTRY, "AB"), "cd").id === "ABCD");
check("J6 backspace removes the last character and is safe when empty", backspace({ ...NEW_ID_ENTRY, id: "AB" }).id === "A" && backspace(NEW_ID_ENTRY).id === "");
check("J6 only a full ID is complete", !idComplete({ ...NEW_ID_ENTRY, id: "ABCDE" }) && idComplete({ ...NEW_ID_ENTRY, id: "ABCDEF" }));

// ---- the grid ----
check("J7 the grid is the 31 characters and a delete cell", ID_CELLS.length === 32 && ID_CELLS[31] === DELETE_CELL && ID_CELLS.slice(0, 31).join("") === SESSION_ID_ALPHABET);
check("J7 the grid has four rows of eight", gridLines(NEW_ID_ENTRY).length === 4 && ID_GRID_COLUMNS === 8);
check("J7 the cursor cell is in brackets, so colour is not the only sign", gridLines(NEW_ID_ENTRY)[0].startsWith("[A]") && !gridLines(NEW_ID_ENTRY)[1].includes("["));
check("J7 idText shows a dot for each character to come", idText({ ...NEW_ID_ENTRY, id: "AB" }) === "A B . . . .");

// ---- REQ-JOIN-7: driving it with menu actions ----
{
  let e: IdEntry = NEW_ID_ENTRY;
  e = stepIdEntry(e, press("confirm")).entry;
  check("J7 confirm on a character adds it", e.id === "A");
  e = stepIdEntry(e, press("right")).entry;
  e = stepIdEntry(e, press("confirm")).entry;
  check("J7 right then confirm adds the next one", e.id === "AB", e.id);
  e = stepIdEntry({ ...e, col: 0 }, press("left")).entry;
  check("J7 left from the first cell wraps along the row", e.col === 7, String(e.col));
  e = stepIdEntry({ ...e, row: 3, col: 7 }, press("confirm")).entry;
  check("J7 confirm on the delete cell removes a character", e.id === "A", e.id);
  const up = stepIdEntry({ ...NEW_ID_ENTRY, row: 0 }, press("up")).entry;
  check("J7 up from the first row wraps to Back", up.row === BACK_ROW, String(up.row));
  const shortRow = stepIdEntry({ ...NEW_ID_ENTRY, row: 2, col: 7 }, press("down")).entry;
  check("J7 the column stays inside the row it moves to", shortRow.col < 8 && shortRow.row === 3);
  const seats = stepIdEntry({ ...NEW_ID_ENTRY, row: SEATS_ROW }, press("right")).entry;
  check("J6 right on the seats row adds a seat", seats.seats === 2);
  check("J6 the seat count stops at 4 and at 1", stepIdEntry({ ...NEW_ID_ENTRY, row: SEATS_ROW, seats: 4 }, press("right")).entry.seats === 4 && stepIdEntry({ ...NEW_ID_ENTRY, row: SEATS_ROW }, press("left")).entry.seats === 1);
  check("J6 confirm on Join with a short ID does nothing", stepIdEntry({ ...NEW_ID_ENTRY, id: "ABC", row: JOIN_ROW }, press("confirm")).action === null);
  const go = stepIdEntry({ ...NEW_ID_ENTRY, id: "ABCDEF", row: JOIN_ROW, seats: 2 }, press("confirm"));
  check("J6 confirm on Join with a full ID joins", go.action === "join" && go.entry.seats === 2);
  check("J7 confirm on Back goes back", stepIdEntry({ ...NEW_ID_ENTRY, row: BACK_ROW }, press("confirm")).action === "back");
  check("J7 cancel removes a character, and goes back when there is none", stepIdEntry({ ...NEW_ID_ENTRY, id: "AB" }, press("cancel")).entry.id === "A" && stepIdEntry(NEW_ID_ENTRY, press("cancel")).action === "back");
  check("J7 the 7th character is not added from the grid", stepIdEntry({ ...NEW_ID_ENTRY, id: "ABCDEF" }, press("confirm")).entry.id === "ABCDEF");
}

// ---- REQ-JOIN-1: the mode screen ----
check("J1 the mode screen offers three choices in order", MODE_CHOICES.map((c) => c.choice).join() === "same,host,join");
check("J1 confirm takes the choice under the cursor", stepMode(1, press("confirm")).choice === "host" && stepMode(0, press("confirm")).choice === "same");
check("J1 up and down wrap", stepMode(0, press("up")).cursor === 2 && stepMode(2, press("down")).cursor === 0);
check("J1 moving takes no choice", stepMode(0, press("down")).choice === null);

// ---- REQ-JOIN-4: the host setup ----
{
  check("J4 the setup starts on Create with one seat", HOST_SETUP.cursor === HOST_CREATE_ROW && HOST_SETUP.seats === 1);
  const up = stepHostSetup(HOST_SETUP, press("up")).state;
  check("J4 up moves to the seats row", up.cursor === HOST_SEATS_ROW);
  const more = stepHostSetup(up, press("right")).state;
  check("J4 right adds a seat", more.seats === 2);
  check("J4 the seats stop at 3, so one is left for a joiner", stepHostSetup({ ...up, seats: 3 }, press("right")).state.seats === 3);
  check("J4 the seats stop at 1", stepHostSetup(up, press("left")).state.seats === 1);
  check("J4 left and right do nothing off the seats row", stepHostSetup(HOST_SETUP, press("right")).state.seats === 1);
  check("J4 confirm on Create creates", stepHostSetup(HOST_SETUP, press("confirm")).action === "create");
  check("J4 confirm on Back, and cancel, go back", stepHostSetup({ ...HOST_SETUP, cursor: HOST_BACK_ROW }, press("confirm")).action === "back" && stepHostSetup(HOST_SETUP, press("cancel")).action === "back");
  check("J4 confirm on the seats row does nothing", stepHostSetup({ ...HOST_SETUP, cursor: HOST_SEATS_ROW }, press("confirm")).action === null);
}

if (failures > 0) {
  console.log(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log("id-entry: all checks passed");
