import Phaser from "phaser";
import {
  ActionName,
  ButtonAction,
  DirectionAction,
  GAMEPAD_DPAD,
  KEYBOARD_BINDINGS,
  STICK_DEAD_ZONE,
  gamepadButtonIndex,
} from "../config/input";
import { WHELP_SIZE } from "../config/whelp";
import { unitOrNull } from "../state/aim";
import { length, Vec2 } from "../state/movement";

const BUTTON_ACTIONS: readonly ButtonAction[] = ["attack", "menu", "confirm", "cancel", "tabPrev", "tabNext"];
const ZERO: Vec2 = { x: 0, y: 0 };

function isButtonAction(action: ActionName): action is ButtonAction {
  return (BUTTON_ACTIONS as readonly ActionName[]).includes(action);
}

// The only code that reads raw keys and pads. It turns them into named actions once per frame.
// Game logic reads `move` and `isDown(action)` and never sees a key name or button index.
export class InputActions {
  private readonly scene: Phaser.Scene;
  private readonly keys: Record<ActionName, Phaser.Input.Keyboard.Key[]>;
  private readonly held = new Set<ButtonAction>();
  // Which actions were down last frame, and which went down this frame (PRD 10: menu steps fire once per press).
  private downLast = new Set<ActionName>();
  private pressedNow = new Set<ActionName>();
  private moveVec: Vec2 = ZERO;
  // Mouse aim (PRD 13): the pointer counts only while it is over the canvas, and only when it moved this frame,
  // so a pointer resting on the canvas does not override a stick aim, and the aim holds when the pointer leaves.
  private pointerOnCanvas = false;
  private pointerMovedNow = false;
  private lastPointer: Vec2 | null = null;
  private readonly canvas: HTMLCanvasElement;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const keyboard = scene.input.keyboard!;
    const names = Object.keys(KEYBOARD_BINDINGS) as ActionName[];
    this.keys = {} as Record<ActionName, Phaser.Input.Keyboard.Key[]>;
    for (const name of names) {
      this.keys[name] = KEYBOARD_BINDINGS[name].map((key) => keyboard.addKey(key));
    }
    this.canvas = scene.game.canvas;
    // A pointer already over the canvas when the scene starts fires no pointerenter, so read its state now.
    this.pointerOnCanvas = this.canvas.matches(":hover");
    this.canvas.addEventListener("pointerenter", this.onPointerEnter);
    this.canvas.addEventListener("pointerleave", this.onPointerLeave);
  }

  // Removes the canvas listeners. Call when the scene shuts down, so a restarted scene does not stack them.
  destroy(): void {
    this.canvas.removeEventListener("pointerenter", this.onPointerEnter);
    this.canvas.removeEventListener("pointerleave", this.onPointerLeave);
  }

  private readonly onPointerEnter = (e: PointerEvent): void => {
    if (e.pointerType === "mouse") {
      this.pointerOnCanvas = true;
    }
  };

  private readonly onPointerLeave = (e: PointerEvent): void => {
    if (e.pointerType === "mouse") {
      this.pointerOnCanvas = false;
    }
  };

  // Unit direction from the whelp to the mouse pointer, or null when there is no mouse aim this frame (PRD 13, REQ-40).
  // Null when the pointer is off the canvas, has not moved this frame, or sits on the whelp itself (the aim stays where it was).
  // `origin` is the whelp's centre in world pixels: a position, not a pointer, so game state never reads the mouse.
  aimFromMouse(origin: Vec2): Vec2 | null {
    if (!this.pointerMovedNow) {
      return null;
    }
    const world = this.scene.cameras.main.getWorldPoint(this.pointer.x, this.pointer.y);
    const toPointer = { x: world.x - origin.x, y: world.y - origin.y };
    if (length(toPointer) < WHELP_SIZE / 2) {
      return null;
    }
    return unitOrNull(toPointer);
  }

  // Unit direction of the right stick past the dead zone, or null when it is at rest (PRD 13, REQ-41).
  // Released, it returns null and the aim holds where the stick last set it.
  aimFromStick(): Vec2 | null {
    const pad = this.connectedPad();
    if (!pad) {
      return null;
    }
    const stick: Vec2 = { x: pad.rightStick.x, y: pad.rightStick.y };
    if (length(stick) < STICK_DEAD_ZONE) {
      return null;
    }
    return unitOrNull(stick);
  }

  private get pointer(): Phaser.Input.Pointer {
    return this.scene.input.activePointer;
  }

  // Direction from keyboard and/or gamepad this frame. Each axis is -1 to 1.
  // When both are active, the stronger one wins (ties go to the keyboard), so there is no stutter.
  get move(): Vec2 {
    return this.moveVec;
  }

  // Button actions are held per frame (keyboard or pad). Direction names are down on the keyboard or when the pad pushes that way.
  isDown(action: ActionName): boolean {
    if (isButtonAction(action)) {
      return this.held.has(action);
    }
    return this.dirDown(action) || this.padPushes(action);
  }

  // True only on the frame the action goes down, so a menu step fires once per press, not once per held frame (PRD 10).
  justPressed(action: ActionName): boolean {
    return this.pressedNow.has(action);
  }

  // Call once per frame, before anything reads move, isDown or justPressed.
  update(): void {
    const pad = this.connectedPad();
    const keyboardMove = this.keyboardDirection();
    const padMove = pad ? this.padDirection(pad) : ZERO;
    this.moveVec = length(padMove) > length(keyboardMove) ? padMove : keyboardMove;

    // Mouse: a move this frame over the canvas (for the aim), and a left click over the canvas (the attack, PRD 13).
    const pointer = this.pointer;
    const mouse = this.pointerOnCanvas && !pointer.wasTouch;
    const moved = this.lastPointer === null || pointer.x !== this.lastPointer.x || pointer.y !== this.lastPointer.y;
    this.lastPointer = { x: pointer.x, y: pointer.y };
    this.pointerMovedNow = mouse && moved;
    const mouseClick = mouse && pointer.leftButtonDown();

    this.held.clear();
    for (const action of BUTTON_ACTIONS) {
      const padDown = pad ? Boolean(pad.buttons[gamepadButtonIndex(pad.id, action)]?.pressed) : false;
      const clickDown = action === "attack" && mouseClick;
      if (padDown || clickDown || this.keys[action].some((key) => key.isDown)) {
        this.held.add(action);
      }
    }

    const names = Object.keys(this.keys) as ActionName[];
    const downNow = new Set(names.filter((name) => this.isDown(name)));
    this.pressedNow = new Set([...downNow].filter((name) => !this.downLast.has(name)));
    this.downLast = downNow;
  }

  private keyboardDirection(): Vec2 {
    return {
      x: (this.dirDown("right") ? 1 : 0) - (this.dirDown("left") ? 1 : 0),
      y: (this.dirDown("down") ? 1 : 0) - (this.dirDown("up") ? 1 : 0),
    };
  }

  private dirDown(action: DirectionAction): boolean {
    return this.keys[action].some((key) => key.isDown);
  }

  // True when the connected pad (stick or D-pad) pushes in this direction this frame.
  private padPushes(action: DirectionAction): boolean {
    const pad = this.connectedPad();
    if (!pad) {
      return false;
    }
    const v = this.padDirection(pad);
    switch (action) {
      case "up":
        return v.y < 0;
      case "down":
        return v.y > 0;
      case "left":
        return v.x < 0;
      case "right":
        return v.x > 0;
    }
  }

  // Left stick (past the dead zone) or D-pad, whichever is stronger.
  private padDirection(pad: Phaser.Input.Gamepad.Gamepad): Vec2 {
    let stick: Vec2 = { x: pad.leftStick.x, y: pad.leftStick.y };
    const magnitude = length(stick);
    if (magnitude < STICK_DEAD_ZONE) {
      stick = ZERO;
    } else {
      // Rescale so speed starts at 0 at the dead zone edge instead of jumping to the dead zone's value.
      const scale = (magnitude - STICK_DEAD_ZONE) / (1 - STICK_DEAD_ZONE) / magnitude;
      stick = { x: stick.x * scale, y: stick.y * scale };
    }

    const pressed = (action: DirectionAction): boolean => Boolean(pad.buttons[GAMEPAD_DPAD[action]]?.pressed);
    const dpad: Vec2 = {
      x: (pressed("right") ? 1 : 0) - (pressed("left") ? 1 : 0),
      y: (pressed("down") ? 1 : 0) - (pressed("up") ? 1 : 0),
    };
    return length(dpad) > length(stick) ? dpad : stick;
  }

  // First connected pad, or null. A pad that disconnects mid-play drops out here, and the keyboard keeps working.
  private connectedPad(): Phaser.Input.Gamepad.Gamepad | null {
    const pads = this.scene.input.gamepad?.getAll() ?? [];
    return pads.find((pad) => pad.connected) ?? null;
  }
}
