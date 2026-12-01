import Phaser from "phaser";
import {
  ActionName,
  ButtonAction,
  DirectionAction,
  KEYBOARD_BINDINGS,
  STICK_DEAD_ZONE,
  gamepadButtonIndex,
} from "../config/input";
import { unitOrNull } from "../state/aim";
import { KEYBOARD_DEVICE, DeviceId, padDevice } from "../state/players";
import { newPresses } from "../state/menu";
import { length, Vec2 } from "../state/movement";

const BUTTON_ACTIONS: readonly ButtonAction[] = ["attack", "menu", "confirm", "cancel", "tabPrev", "tabNext"];
const DIRECTIONS: readonly DirectionAction[] = ["up", "down", "left", "right"];
const ZERO: Vec2 = { x: 0, y: 0 };

// One device's input for this frame (same-screen-multiplayer-01). Game logic reads these, never a key name or button index.
export interface DeviceFrame {
  // Movement from this device, each axis -1 to 1. Keyboard: the arrow keys and WASD. Joystick: the left stick or D-pad.
  move: Vec2;
  // Unit aim from the joystick's right stick past the dead zone, or null (PRD 13, REQ-41).
  stickAim: Vec2 | null;
  // The mouse pointer's world point, on the keyboard device only, when the mouse moved this frame over the canvas (PRD 13, REQ-40).
  pointer: Vec2 | null;
  // Actions held this frame: buttons, and directions when pushed. The mouse click counts as attack on the keyboard device.
  down: ReadonlySet<ActionName>;
  // Actions that went down this frame, so a menu step fires once per press (PRD 10).
  pressed: ReadonlySet<ActionName>;
  // The screen point of a mouse click this frame, on the keyboard device only (controls-standard REQ-6). Pads never carry one.
  pointerPressed: Vec2 | null;
}

// The only code that reads raw keys and pads. Once per frame it builds one DeviceFrame for the keyboard and for each connected joystick.
// The mouse belongs to the keyboard device, since two players on one keyboard are out of scope (same-screen-multiplayer-01).
export class InputActions {
  private readonly scene: Phaser.Scene;
  private readonly keys: Record<ActionName, Phaser.Input.Keyboard.Key[]>;
  private readonly frames = new Map<DeviceId, DeviceFrame>();
  // What each device held last frame, to find the presses.
  private readonly downLast = new Map<DeviceId, Set<ActionName>>();
  // True until the first update of this scene has run. A button held from the previous scene is not a press then.
  private firstFrame = true;
  // Mouse aim (PRD 13): the pointer counts only while it is over the canvas, and only when it moved this frame,
  // so a pointer resting on the canvas does not override a stick aim, and the aim holds when the pointer leaves.
  private pointerOnCanvas = false;
  private lastPointer: Vec2 | null = null;
  // The last mouse click since the previous update, in screen pixels, so a click between two frames is still seen once.
  private click: Vec2 | null = null;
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
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown);
  }

  // Removes the listeners. Call when the scene shuts down, so a restarted scene does not stack them.
  destroy(): void {
    this.canvas.removeEventListener("pointerenter", this.onPointerEnter);
    this.canvas.removeEventListener("pointerleave", this.onPointerLeave);
    this.scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown);
  }

  private readonly onPointerDown = (pointer: Phaser.Input.Pointer): void => {
    this.click = { x: pointer.x, y: pointer.y };
  };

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

  // Devices that can act this frame: the keyboard, and every connected joystick.
  devices(): DeviceId[] {
    return [...this.frames.keys()];
  }

  // This device's input this frame, or null when it is not connected (a joystick that was unplugged, REQ-37).
  frame(device: DeviceId): DeviceFrame | null {
    return this.frames.get(device) ?? null;
  }

  // Call once per frame, before anything reads a frame.
  update(): void {
    this.frames.clear();

    const pointer = this.scene.input.activePointer;
    const mouse = this.pointerOnCanvas && !pointer.wasTouch;
    const moved = this.lastPointer === null || pointer.x !== this.lastPointer.x || pointer.y !== this.lastPointer.y;
    this.lastPointer = { x: pointer.x, y: pointer.y };
    const pointerWorld = mouse && moved ? this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y) : null;

    const keyboardDown = new Set<ActionName>((Object.keys(this.keys) as ActionName[]).filter((name) => this.keyboardHeld(name)));
    if (mouse && pointer.leftButtonDown()) {
      keyboardDown.add("attack");
    }
    this.record(KEYBOARD_DEVICE, {
      move: this.keyboardDirection(),
      stickAim: null,
      pointer: pointerWorld ? { x: pointerWorld.x, y: pointerWorld.y } : null,
      pointerPressed: this.click,
      down: keyboardDown,
    });
    this.click = null;

    for (const pad of this.connectedPads()) {
      const move = this.padDirection(pad);
      const down = new Set<ActionName>();
      for (const action of BUTTON_ACTIONS) {
        if (this.padButtonDown(pad, action)) {
          down.add(action);
        }
      }
      for (const dir of DIRECTIONS) {
        if (this.padPushes(move, dir)) {
          down.add(dir);
        }
      }
      this.record(padDevice(pad.index), { move, stickAim: this.stickAim(pad), pointer: null, pointerPressed: null, down });
    }

    // A joystick that has gone may come back as the same index, so its last-held set is kept only while it is connected.
    for (const device of [...this.downLast.keys()]) {
      if (!this.frames.has(device)) {
        this.downLast.delete(device);
      }
    }
    this.firstFrame = false;
  }

  private record(device: DeviceId, part: Omit<DeviceFrame, "pressed">): void {
    const last = this.downLast.get(device) ?? new Set<ActionName>();
    const pressed = newPresses(part.down, last, this.firstFrame);
    this.downLast.set(device, new Set(part.down));
    this.frames.set(device, { ...part, pressed });
  }

  private keyboardHeld(action: ActionName): boolean {
    return this.keys[action].some((key) => key.isDown);
  }

  private keyboardDirection(): Vec2 {
    return {
      x: (this.keyboardHeld("right") ? 1 : 0) - (this.keyboardHeld("left") ? 1 : 0),
      y: (this.keyboardHeld("down") ? 1 : 0) - (this.keyboardHeld("up") ? 1 : 0),
    };
  }

  // True when the joystick's movement (stick or D-pad) pushes in this direction.
  private padPushes(move: Vec2, action: DirectionAction): boolean {
    switch (action) {
      case "up":
        return move.y < 0;
      case "down":
        return move.y > 0;
      case "left":
        return move.x < 0;
      case "right":
        return move.x > 0;
    }
  }

  // Unit direction of the right stick past the dead zone, or null when it is at rest (PRD 13, REQ-41).
  private stickAim(pad: Phaser.Input.Gamepad.Gamepad): Vec2 | null {
    const stick: Vec2 = { x: pad.rightStick.x, y: pad.rightStick.y };
    if (length(stick) < STICK_DEAD_ZONE) {
      return null;
    }
    return unitOrNull(stick);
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

    const pressed = (action: DirectionAction): boolean => this.padButtonDown(pad, action);
    const dpad: Vec2 = {
      x: (pressed("right") ? 1 : 0) - (pressed("left") ? 1 : 0),
      y: (pressed("down") ? 1 : 0) - (pressed("up") ? 1 : 0),
    };
    return length(dpad) > length(stick) ? dpad : stick;
  }

  // True while this pad's button for the action is held. A stick has no button, so it is never held here.
  private padButtonDown(pad: Phaser.Input.Gamepad.Gamepad, action: ActionName): boolean {
    const index = gamepadButtonIndex(pad.id, action);
    return index !== null && Boolean(pad.buttons[index]?.pressed);
  }

  // Every connected joystick. A pad that is unplugged drops out here, and its whelp is left in place (REQ-37).
  private connectedPads(): Phaser.Input.Gamepad.Gamepad[] {
    const pads = this.scene.input.gamepad?.getAll() ?? [];
    return pads.filter((pad) => pad.connected);
  }
}
