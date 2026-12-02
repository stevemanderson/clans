// Writes references/documents/saved-data.md from the field table. Run with `npm run saved-data:doc` from the project root.
import { writeFileSync } from "node:fs";
import { renderSavedDataDoc } from "../src/config/saved-data-doc";

writeFileSync("references/documents/saved-data.md", renderSavedDataDoc());
console.log("Wrote references/documents/saved-data.md");
