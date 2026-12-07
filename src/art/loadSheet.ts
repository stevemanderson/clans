// Fetches one exported sheet (an Aseprite JSON in array form and its PNG) and cuts it into frames of RGBA bytes, for the whelp's and the monsters' loaders.
// A missing or wrong file rejects with a message naming it. Browser only.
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
  const list = (json as { frames: { frame: { x: number; y: number } }[] }).frames;
  if (image.naturalWidth < size * list.length || image.naturalHeight < size) {
    throw new Error(`The ${label} ${pngUrl} is ${image.naturalWidth}x${image.naturalHeight}; ${list.length} frames of ${size}x${size} need ${size * list.length}x${size}.`);
  }
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error(`The browser gave no 2D canvas to read the ${label}s with.`);
  }
  ctx.drawImage(image, 0, 0);
  const frames: WhelpFrame[] = [];
  for (let i = 0; i < list.length; i++) {
    const { x, y } = list[i].frame;
    frames.push({ size, rgba: ctx.getImageData(x, y, size, size).data });
  }
  return frames;
}
