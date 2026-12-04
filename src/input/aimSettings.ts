// The player's aim settings per device kind, kept for the session and saved in the browser (aim-settings REQ-5, REQ-6).
// Like layouts.ts, this is the one place that touches the browser's storage; the rules are pure (src/state/aimSettings.ts).
import { AimKind, AimSettings, DEFAULT_AIM_SETTINGS, clearAimSettings, loadAimSettings, saveAimSettings } from "../state/aimSettings";
import type { LayoutStore } from "../state/layout";
import { browserStore } from "./layouts";

export class AimSettingsStore {
  private readonly kinds = new Map<AimKind, AimSettings>();

  constructor(private readonly store: () => LayoutStore | null = browserStore) {}

  // Read from the browser the first time a kind is asked for, then held, so a frame never reads the store.
  get(kind: AimKind): AimSettings {
    let s = this.kinds.get(kind);
    if (!s) {
      s = loadAimSettings(this.store(), kind);
      this.kinds.set(kind, s);
    }
    return s;
  }

  // Takes effect on the next frame and is saved at once. A blocked store still leaves the change in memory.
  set(kind: AimKind, s: AimSettings): void {
    this.kinds.set(kind, s);
    saveAimSettings(this.store(), kind, s);
  }

  reset(kind: AimKind): void {
    this.kinds.set(kind, { ...DEFAULT_AIM_SETTINGS });
    clearAimSettings(this.store(), kind);
  }
}

export const aimSettings = new AimSettingsStore();
