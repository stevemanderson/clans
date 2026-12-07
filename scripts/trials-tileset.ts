// Writes the placeholder tileset image for Tiled. Run with `npm run trials:tileset` from the project root.
import { writeFileSync } from "node:fs";
import { tilesetPng } from "../src/state/tileset";

writeFileSync("maps/clans.png", tilesetPng());
console.log("Wrote maps/clans.png");
