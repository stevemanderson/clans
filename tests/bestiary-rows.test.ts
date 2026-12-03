// Pins the Bestiary's rows (UI theme 02): the same content as its lines, row by row, with unseen types in "???" rows. Run with `npm test`.
import { ENEMY_TYPES } from "../src/config/enemy-types";
import { UNSEEN_TEXT, bestiaryLines, bestiaryRows } from "../src/state/enemy-types";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const norm = (text: string): string => text.trim().replace(/\s+/g, " ");

for (const seen of [new Set<string>(), new Set(ENEMY_TYPES.map((t) => t.id)), new Set([ENEMY_TYPES[0].id])]) {
  const lines = bestiaryLines(ENEMY_TYPES, seen).filter((l) => l !== "").map(norm);
  const rows = bestiaryRows(ENEMY_TYPES, seen).flatMap((r) => (r.kind === "line" ? [norm(r.text)] : r.kind === "row" ? [norm(`${r.label} ${r.value}`)] : []));
  check(`rows say what the lines say (${seen.size} types seen)`, lines.join("|") === rows.join("|"), lines.join("|") === rows.join("|") ? "" : `${lines.length} lines, ${rows.length} rows`);
}
{
  const rows = bestiaryRows(ENEMY_TYPES, new Set());
  check("an unseen type shows ??? and no name", rows.every((r) => r.kind !== "row" || r.value === UNSEEN_TEXT) && rows.some((r) => r.kind === "line" && r.text === UNSEEN_TEXT));
  check("an unseen type's rows are muted", rows.every((r) => r.kind !== "row" || r.tone === "muted"));
  check("types are separated by a rule", rows.filter((r) => r.kind === "rule").length === ENEMY_TYPES.length - 1);
  check("no row of the Bestiary takes the cursor", rows.every((r) => r.kind !== "row" || !r.selectable));
}

process.exit(failures > 0 ? 1 : 0);
