// Loads the whelp's sheets in the browser before the first scene (Whelp art 01, REQ-WA-2): each stage and direction's JSON is checked, its PNG is
// decoded to frames of RGBA bytes and put in the store (state/whelp-sheets.ts). A missing or wrong sheet rejects with a message naming the file.
import { WHELP_WALK_FRAMES } from "../config/whelp-art";
import { requiredSheets, setWhelpFrames, sheetProblem, sheetUrl, WhelpFrame } from "../state/whelp-sheets";

async function loadOne(stem: string, size: number, base: string): Promise<void> {
  const jsonUrl = sheetUrl(stem, "json", base);
  const response = await fetch(jsonUrl);
  if (!response.ok) {
    throw new Error(`The whelp sheet ${jsonUrl} did not load (${response.status}).`);
  }
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new Error(`The whelp sheet ${jsonUrl} is not valid JSON.`);
  }
  const problem = sheetProblem(stem, json, size);
  if (problem) {
    throw new Error(problem);
  }
  const image = new Image();
  const pngUrl = sheetUrl(stem, "png", base);
  image.src = pngUrl;
  try {
    await image.decode();
  } catch {
    throw new Error(`The whelp sheet ${pngUrl} did not load as a picture.`);
  }
  if (image.naturalWidth < size * WHELP_WALK_FRAMES || image.naturalHeight < size) {
    throw new Error(`The whelp sheet ${pngUrl} is ${image.naturalWidth}x${image.naturalHeight}; ${WHELP_WALK_FRAMES} frames of ${size}x${size} need ${size * WHELP_WALK_FRAMES}x${size}.`);
  }
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("The browser gave no 2D canvas to read the whelp sheets with.");
  }
  ctx.drawImage(image, 0, 0);
  const frames: WhelpFrame[] = [];
  const list = (json as { frames: { frame: { x: number; y: number } }[] }).frames;
  for (let i = 0; i < WHELP_WALK_FRAMES; i++) {
    const { x, y } = list[i].frame;
    frames.push({ size, rgba: ctx.getImageData(x, y, size, size).data });
  }
  setWhelpFrames(stem, frames);
}

// Loads every sheet the game needs. `base` is the site root ("/" in the game).
export async function loadWhelpSheets(base: string): Promise<void> {
  await Promise.all(requiredSheets().map((s) => loadOne(s.stem, s.size, base)));
}
