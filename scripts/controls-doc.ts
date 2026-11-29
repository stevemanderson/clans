// Writes references/documents/controls.md from the control table. Run with `npm run controls:doc` from the project root.
import { writeFileSync } from "node:fs";
import { renderControlsDoc } from "../src/config/controls-doc";

writeFileSync("references/documents/controls.md", renderControlsDoc());
console.log("Wrote references/documents/controls.md");
