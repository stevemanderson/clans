// Fetches one exported sheet (an Aseprite JSON in array form and its PNG) and cuts it into frames of RGBA bytes, for the whelp's and the monsters' loaders.
// A missing or wrong file rejects with a message naming it. Browser only.
import { WHELP_WALK_FRAMES } from "../config/whelp-art";
import type { WhelpFrame } from "../state/whelp-sheets";

export async function loadFrames(jsonUrl: string, pngUrl: string, size: number, problemWith: (json: unknown) => string, label = "sheet"): Promise<WhelpFrame[]> {
  const response = await fetch(jsonUrl);
  if (!response.ok) {
    throw new Error(`The ${label} ${jsonUrl} did not load (${response.status}).`);
  }
  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new Error(`The ${label} ${jsonUrl} is not valid JSON.`);
  }
  const problem = problemWith(json);
  if (problem) {
    throw new Error(problem);
  }
  const image = new Image();
  image.src = pngUrl;
  try {
    await image.decode();
  } catch {
    throw new Error(`The ${label} ${pngUrl} did not load as a picture.`);
  }
  if (image.naturalWidth < size * WHELP_WALK_FRAMES || image.naturalHeight < size) {
    throw new Error(`The ${label} ${pngUrl} is ${image.naturalWidth}x${image.naturalHeight}; ${WHELP_WALK_FRAMES} frames of ${size}x${size} need ${size * WHELP_WALK_FRAMES}x${size}.`);
  }
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error(`The browser gave no 2D canvas to read the ${label}s with.`);
  }
  ctx.drawImage(image, 0, 0);
  const list = (json as { frames: { frame: { x: number; y: number } }[] }).frames;
  const frames: WhelpFrame[] = [];
  for (let i = 0; i < WHELP_WALK_FRAMES; i++) {
    const { x, y } = list[i].frame;
    frames.push({ size, rgba: ctx.getImageData(x, y, size, size).data });
  }
  return frames;
}
