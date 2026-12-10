// Writes references/documents/network-messages.md from the relay's own tables of message types and limits.
// Run with `npm run relay:doc` from the project root, as `npm run controls:doc` does for the controls.
import { writeFileSync } from "node:fs";
import { renderRelayDoc } from "../src/relay/relay-doc";

writeFileSync("references/documents/network-messages.md", renderRelayDoc());
console.log("Wrote references/documents/network-messages.md");