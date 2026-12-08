// Loads the ground tileset before the first scene (Ground tiles, REQ-GROUND-1). A missing image, or one of the wrong size, rejects with a message
// naming it. Browser only.
import { GROUND_COLS, GROUND_IMAGE, GROUND_ROWS } from "../config/ground";
import { TILE_SIZE } from "../config/map";

let image: HTMLImageElement | null = null;

export async function loadGroundArt(base: string): Promise<void> {
  const url = `${base}${GROUND_IMAGE}`;
  const loaded = new Image();
  loaded.src = url;
  try {
    await loaded.decode();
  } catch {
    throw new Error(`The ground tileset ${url} did not load.`);
  }
  const [width, height] = [GROUND_COLS * TILE_SIZE, GROUND_ROWS * TILE_SIZE];
  if (loaded.naturalWidth !== width || loaded.naturalHeight !== height) {
    throw new Error(`The ground tileset ${url} is ${loaded.naturalWidth}x${loaded.naturalHeight}; it must be ${width}x${height}.`);
  }
  image = loaded;
}

export function groundImage(): HTMLImageElement {
  if (!image) {
    throw new Error(`The ground tileset ${GROUND_IMAGE} is not loaded.`);
  }
  return image;
}
