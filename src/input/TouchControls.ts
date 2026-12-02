// The on-screen controls (mobile-touch-controls): a DOM overlay above the canvas, drawn from TOUCH_LAYOUT. It keeps what the
// thumbs are doing and InputActions reads it once a frame as the touch device. Each stick and button follows its own touch
// point, so two thumbs work at once and a second finger never takes a stick that is already held (REQ-8).
import {
  STICK_RADIUS_RATIO,
  TOUCH_LAYOUT,
  TouchButton,
  TouchControl,
  TouchStick,
  StickRole,
  touchEnabled,
  validateTouchLayout,
} from "../config/touch";
import { ActionName } from "../config/input";
import { loadFlag, saveFlag } from "../state/flag";
import { stripHeight } from "../state/hud";
import { Vec2 } from "../state/movement";
import { clampStick } from "../state/stick";

// What the thumbs are doing right now. Stick vectors are raw, length 0 to 1; the dead zone is applied by the reader.
export interface TouchReading {
  move: Vec2;
  aim: Vec2;
  // Buttons held, plus any touched and let go since the last read, so a tap shorter than a frame still counts once.
  down: Set<ActionName>;
}

const ZERO: Vec2 = { x: 0, y: 0 };

// Where the hidden state is kept on the device (touch-hide-toggle REQ-HIDE-3).
const HIDDEN_KEY = "clans.touchHidden";

// The device's store, or null where reading it throws (a blocked store): the state then lasts for the session only.
function deviceStore(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export class TouchControls {
  private readonly vectors: Record<StickRole, Vec2> = { move: ZERO };
  // The drag on the button that aims: the thumb's offset from where it touched, as a length 0 to 1 (touch-one-button-combat REQ-4).
  private aimDrag: Vec2 = ZERO;
  private readonly buttons = new Map<ActionName, HTMLElement>();
  // Lets go of one button's touch, for a button hidden while a finger is down on it (no release then reaches it).
  private readonly buttonResets = new Map<ActionName, () => void>();
  private readonly held = new Set<ActionName>();
  private readonly latched = new Set<ActionName>();
  // One reset per stick and button: lets go of its touch so it takes the next one, whatever happened to the last.
  private readonly resets: (() => void)[] = [];
  private readonly root: HTMLElement;
  private readonly store = deviceStore();
  private toggle!: HTMLElement;
  private fullscreenTried = false;

  constructor(root: HTMLElement) {
    this.root = root;
    root.hidden = false;
    document.body.classList.add("touch");
    for (const control of TOUCH_LAYOUT) {
      root.appendChild(control.kind === "stick" ? this.buildStick(control) : this.buildButton(control));
    }
    this.buildToggle();
    const fit = (): void => {
      root.style.setProperty("--strip", `${stripHeight(document.getElementById("game")?.clientHeight ?? window.innerHeight)}px`); // the game's height, which is inside the safe areas
    };
    fit();
    window.addEventListener("resize", fit);
    // A release that never arrives (the page backgrounded, or rotated while a thumb is down) must not leave a control held.
    const releaseAll = (): void => this.releaseAll();
    window.addEventListener("blur", releaseAll);
    window.addEventListener("orientationchange", releaseAll);
    document.addEventListener("visibilitychange", releaseAll);
    // No stray gestures (REQ-17): scroll, pinch, double-tap, the long-press menu and text selection do nothing on the page.
    for (const type of ["touchmove", "gesturestart", "gesturechange", "dblclick", "contextmenu", "selectstart"]) {
      document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
    }
  }

  // What the thumbs are doing now. Clears the taps that were latched.
  read(): TouchReading {
    const down = new Set<ActionName>([...this.held, ...this.latched]);
    this.latched.clear();
    return { move: this.vectors.move, aim: this.aimDrag, down };
  }

  // Shows or hides the rename and delete buttons (touch-rename-delete REQ-TRD-2). A scene sets it once a frame from what is under its cursor.
  // Hiding lets go of them, so a press that was down when they went is not left held.
  setListButtons(show: boolean): void {
    this.root.classList.toggle("touch-lists", show);
    if (!show) {
      for (const c of TOUCH_LAYOUT) {
        if (c.kind === "button" && c.onDemand) {
          this.held.delete(c.action);
          this.latched.delete(c.action);
          this.buttonResets.get(c.action)?.();
        }
      }
    }
  }

  // Dims a button while its skill is cooling down, and restores it after (Clan skills 01, REQ-135). It stays pressable.
  setCooling(action: ActionName, cooling: boolean): void {
    this.buttons.get(action)?.classList.toggle("cooling", cooling);
  }

  // Lets go of every stick and button without firing anything: nothing stays held and no tap is latched.
  private releaseAll(): void {
    this.held.clear();
    this.latched.clear();
    this.vectors.move = ZERO;
    this.aimDrag = ZERO;
    for (const reset of this.resets) {
      reset();
    }
  }

  // The HIDE / SHOW button (touch-hide-toggle REQ-HIDE-1). It is not in TOUCH_LAYOUT: it is not a game control, and it stays when the rest is hidden.
  private buildToggle(): void {
    const el = document.createElement("div");
    el.className = "touch-toggle";
    this.toggle = el;
    el.addEventListener("pointerdown", (e) => e.preventDefault());
    el.addEventListener("click", () => this.setHidden(!this.root.classList.contains("touch-hidden")));
    this.root.appendChild(el);
    this.setHidden(loadFlag(this.store, HIDDEN_KEY), false);
  }

  private setHidden(hidden: boolean, save = true): void {
    if (hidden) {
      this.releaseAll(); // before the controls vanish, so a held thumb cannot keep the whelp running (REQ-HIDE-2)
    }
    this.root.classList.toggle("touch-hidden", hidden);
    this.toggle.textContent = hidden ? "SHOW" : "HIDE";
    if (save) {
      saveFlag(this.store, HIDDEN_KEY, hidden);
    }
  }

  private place(el: HTMLElement, c: TouchControl): void {
    el.style.width = `${c.size}vh`;
    el.style.height = `${c.size}vh`;
    el.style[c.side] = `calc(${c.edge}vh + env(safe-area-inset-${c.side}, 0px))`;
    el.style.bottom = `calc(var(--strip, 0px) + ${c.lift}vh + env(safe-area-inset-bottom, 0px))`;
  }

  private buildStick(c: TouchStick): HTMLElement {
    const base = document.createElement("div");
    base.className = "touch-stick";
    const knob = document.createElement("div");
    knob.className = "touch-knob";
    base.appendChild(knob);
    this.place(base, c);

    let pointerId: number | null = null;
    let cx = 0;
    let cy = 0;
    let radius = 1;
    const drive = (e: PointerEvent): void => {
      const v = clampStick({ x: e.clientX - cx, y: e.clientY - cy }, radius);
      this.vectors[c.role] = v;
      knob.style.transform = `translate(${v.x * radius}px, ${v.y * radius}px)`;
    };
    const release = (e: PointerEvent): void => {
      if (e.pointerId !== pointerId) {
        return;
      }
      if (e.type === "pointerup") {
        this.firstTouch();
      }
      pointerId = null;
      this.vectors[c.role] = ZERO;
      knob.style.transform = "translate(0, 0)";
    };
    this.resets.push(() => {
      pointerId = null;
      knob.style.transform = "translate(0, 0)";
    });
    base.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (pointerId !== null) {
        return;
      }
      pointerId = e.pointerId;
      base.setPointerCapture(e.pointerId);
      const rect = base.getBoundingClientRect();
      cx = rect.left + rect.width / 2;
      cy = rect.top + rect.height / 2;
      radius = rect.width * STICK_RADIUS_RATIO;
      drive(e);
    });
    base.addEventListener("pointermove", (e) => {
      if (e.pointerId === pointerId) {
        drive(e);
      }
    });
    // pointercancel (an incoming call, a system gesture) lets go, so nothing stays held (edge cases).
    base.addEventListener("pointerup", release);
    base.addEventListener("pointercancel", release);
    base.addEventListener("lostpointercapture", release);
    return base;
  }

  private buildButton(c: TouchButton): HTMLElement {
    const el = document.createElement("div");
    el.className = c.onDemand ? "touch-button touch-on-demand" : "touch-button";
    el.textContent = c.text;
    this.place(el, c);
    this.buttons.set(c.action, el);

    let pointerId: number | null = null;
    // Where the thumb touched down and how far is full deflection, for a button that aims (REQ-4). The pointer is captured, so a
    // drag that leaves the button's box stays with it (REQ-5).
    let downAt: Vec2 = ZERO;
    let radius = 1;
    const release = (e: PointerEvent): void => {
      if (e.pointerId !== pointerId) {
        return;
      }
      if (e.type === "pointerup") {
        this.firstTouch();
      }
      pointerId = null;
      this.held.delete(c.action);
      if (c.aims) {
        this.aimDrag = ZERO;
      }
    };
    const letGo = (): void => {
      pointerId = null;
    };
    this.resets.push(letGo);
    this.buttonResets.set(c.action, letGo);
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (pointerId !== null) {
        return;
      }
      pointerId = e.pointerId;
      el.setPointerCapture(e.pointerId);
      downAt = { x: e.clientX, y: e.clientY };
      radius = Math.max(el.getBoundingClientRect().width * STICK_RADIUS_RATIO, 1); // never 0, so a drag cannot divide by zero
      this.held.add(c.action);
      this.latched.add(c.action);
    });
    if (c.aims) {
      el.addEventListener("pointermove", (e) => {
        if (e.pointerId === pointerId) {
          this.aimDrag = clampStick({ x: e.clientX - downAt.x, y: e.clientY - downAt.y }, radius);
        }
      });
    }
    el.addEventListener("pointerup", release);
    el.addEventListener("pointercancel", release);
    el.addEventListener("lostpointercapture", release);
    return el;
  }

  // The first touch on the controls asks (on its release, which is when a browser counts a touch as a user gesture) for fullscreen and landscape. A refusal (iOS Safari) changes nothing (REQ-16).
  private firstTouch(): void {
    if (this.fullscreenTried) {
      return;
    }
    this.fullscreenTried = true;
    const el = document.documentElement;
    const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    void Promise.resolve(el.requestFullscreen?.())
      .then(() => orientation.lock?.("landscape"))
      .catch(() => undefined);
  }
}

let instance: TouchControls | null = null;

// Called once at startup. Builds the overlay only where touch is detected (REQ-1), after the layout passes its check.
export function startTouchControls(): TouchControls | null {
  const root = document.getElementById("touch-ui");
  if (instance || !root || !touchEnabled(matchMedia("(pointer: coarse)").matches, location.search)) {
    return instance;
  }
  validateTouchLayout(TOUCH_LAYOUT);
  instance = new TouchControls(root);
  return instance;
}

// The controls, or null where touch is not in use. The touch device exists exactly when this is not null.
export function touchControls(): TouchControls | null {
  return instance;
}
