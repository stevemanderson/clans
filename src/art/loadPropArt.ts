// Loads the props' images before the first scene (Map props, REQ-PROP-8). A missing image, or one of the wrong size, rejects with a message
// naming it. Browser only.
import { PROP_ART_DIR, PROPS } from "../config/props";

const images = new Map<string, HTMLImageElement>();

// The image names a prop needs: its own, and its shadow's if it has one.
export async function loadPropArt(base: string): Promise<void> {
  await Promise.all(
    PROPS.flatMap((def) => (def.shadow ? [def.id, `${def.id}-shadow`] : [def.id]).map(async (name) => {
      const url = `${base}${PROP_ART_DIR}/${name}.png`;
      const image = new Image();
      image.src = url;
      try {
        await image.decode();
      } catch {
        throw new Error(`The prop image ${url} did not load.`);
      }
      if (image.naturalWidth !== def.width || image.naturalHeight !== def.height) {
        throw new Error(`The prop image ${url} is ${image.naturalWidth}x${image.naturalHeight}; ${def.id} is ${def.width}x${def.height}.`);
      }
      images.set(name, image);
    })),
  );
}

export function propImage(name: string): HTMLImageElement {
  const image = images.get(name);
  if (!image) {
    throw new Error(`The prop image ${PROP_ART_DIR}/${name}.png is not loaded.`);
  }
  return image;
}
