// The one store the game saves through: the browser's, made on first use so nothing touches a browser global at import time.
import type { SaveStore } from "../state/saveStore";
import { createBrowserStore, windowGlobals } from "./browserStore";

let store: SaveStore | null = null;

export function gameStore(): SaveStore {
  return (store ??= createBrowserStore(windowGlobals()));
}
