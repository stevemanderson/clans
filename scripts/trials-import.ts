// Writes src/config/trials-imported.ts from maps/*.tmj. Run with `npm run trials:import` from the project root.
// Nothing is written when any map fails.
import { writeFileSync } from "node:fs";
import { renderImportedTrials } from "../src/state/tiled-import";
import { importMapsDir, OUTPUT } from "./trials-maps";

const { trials, errors } = importMapsDir();
if (errors.length > 0) {
  console.error(errors.join("\n"));
  console.error(`\n${errors.length} error(s). ${OUTPUT} was not changed.`);
  process.exit(1);
}
writeFileSync(OUTPUT, renderImportedTrials(trials));
console.log(`Wrote ${OUTPUT}: ${trials.map((t) => t.id).join(", ") || "no Trials"}`);
