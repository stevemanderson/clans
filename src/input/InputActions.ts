import Phaser from "phaser";
import {
  ActionName,
  ButtonAction,
  DirectionAction,
  KEYBOARD_BINDINGS,
  MENU_REPEAT_DELAY_SEC,
  MENU_REPEAT_INTERVAL_SEC,
  MOUSE_AIM_HOLD_SEC,
  STICK_DEAD_ZONE,
  gamepadButtonIndex,
} from "../config/input";
import { TOUCH_DEVICE } from "../config/players";
import { TouchReading, touchControls } from "./TouchControls";
import { pushedDirections, rescaleDeadZone, stickAimDirection } from "../state/stick";
import { KEYBOARD_DEVICE, DeviceId, padDevice } from "../state/players";
import { newPresses, RepeatClocks } from "../state/menu";
import { stepMouseHold } from "../state/aim";
import { length, Vec2 } from "../state/movement";

const DIRECTIONS: readonly DirectionAction[] = ["up", "down", "left", "right"];
const BUTTON_ACTIONS: readonly ButtonAction[] = ["attack", "skill", "menu", "confirm", "cancel", "tabPrev", "tabNext"];

// One device's input for this frame (same-screen-multiplayer-01). Game logic reads these, never a key name or button index.
export interface DeviceFrame {
  // Movement from this device, each axis -1 to 1. Keyboard: the arrow keys and WASD. Joystick: the left stick or D-pad.
  move: Vec2;
  // Unit aim from the joystick's right stick past the dead zone, or null (PRD 13, REQ-41). On the touch device, the drag on ATTACK.
  stickAim: Vec2 | null;
  // The mouse pointer's world point right now, on the keyboard device only, and only while the mouse is a manual aim: it moved over
  // the canvas within MOUSE_AIM_HOLD_SEC, or the left button is down. Otherwise null (shared-one-button-combat REQ-2, REQ-5).
  pointer: Vec2 | null;
  // Actions held this frame: buttons, and directions when pushed. The mouse click counts as attack on the keyboard device.
  down: ReadonlySet<ActionName>;
  // Actions that went down this frame, so a menu step fires once per press (PRD 10).
  pressed: ReadonlySet<ActionName>;
  // The screen point of a click this frame: a mouse click on the keyboard device, a tap on the touch device, and nothing
  // for a pad (controls-standard REQ-6, mobile-touch-controls REQ-3, REQ-10).
  pointerPressed: Vec2 | null;
}

// The only code that reads raw keys, pads and touches. Once per frame it builds one DeviceFrame from each source: the keyboard
// (with the mouse), each connected joystick, and the on-screen touch controls where they exist. A new device kind is a new
// source here and a column in the control table, and no scene changes (mobile-touch-controls REQ-13).
// The mouse belongs to the keyboard device, since two players on one keyboard are out of scope (same-screen-multiplayer-01).
export class InputActions {
  private readonly scene: Phaser.Scene;
  private readonly keys: Record<ActionName, Phaser.Input.Keyboard.Key[]>;
  private readonly frames = new Map<DeviceId, DeviceFrame>();
  // What each device held last frame, to find the presses.
  private readonly downLast = new Map<DeviceId, Set<ActionName>>();
  // The repeat clock of each device's directions (menu-hold-to-repeat). A clock starts only on a press made while a menu is up.
  private readonly repeats = new RepeatClocks();
  private menuOpen = false;
  // True until the first update of this scene has run. A button held from the previous scene is not a press then.
  private firstFrame = true;
  // Mouse aim: the pointer counts only while it is over the canvas, and as a manual aim only for MOUSE_AIM_HOLD_SEC after it moves
  // (or while the button is down), so a pointer left resting does not keep the aim from turning to a creature.
  private pointerOnCanvas = false;
  private lastPointer: Vec2 | null = null;
  private mouseHoldSec = 0;
  // The last mouse click since the previous update, in screen pixels, so a click between two frames is still seen once.
  private click: Vec2 | null = null;
  // The same for a tap, which belongs to the touch device only (REQ-3).
  private tap: Vec2 | null = null;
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
    // The right button is a game control, so the browser's context menu must not open over the canvas (Clan skills 01, REQ-134).
    scene.input.mouse?.disableContextMenu();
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
    // A right press is the skill, held in keyboardSource, and is not a click on a menu or a tap (Clan skills 01, REQ-134).
    if (pointer.button === 2) {
      return;
    }
    const point = { x: pointer.x, y: pointer.y };
    // With touch controls on, a touch is the touch device's tap and never a mouse click. Without them it stays as it was.
    if (pointer.wasTouch && touchControls()) {
      this.tap = point;
    } else {
      this.click = point;
    }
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

  // The scene says whether a menu, a page or a list is up, for the next frame's direction repeats. Repeats exist only there. It
  // takes effect one frame late, which is harmless: play reads no direction press, and a clock only starts on a press.
  setMenuOpen(open: boolean): void {
    this.menuOpen = open;
  }

  // Devices that can act this frame: the keyboard, every connected joystick, and the touch controls where they exist.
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
    const moved = this.lastPointer !== null && (pointer.x !== this.lastPointer.x || pointer.y !== this.lastPointer.y);
    this.lastPointer = { x: pointer.x, y: pointer.y };
    // A click shorter than a frame still aims: this.click holds it until the keyboard source has read it.
    const buttonDown = mouse && (pointer.leftButtonDown() || this.click !== null);
    this.mouseHoldSec = stepMouseHold(this.mouseHoldSec, MOUSE_AIM_HOLD_SEC, mouse, moved, buttonDown, this.scene.game.loop.delta / 1000);
    const pointerWorld = this.mouseHoldSec > 0 ? this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y) : null;

    this.record(KEYBOARD_DEVICE, this.keyboardSource(mouse, pointer, pointerWorld));
    this.click = null;

    for (const pad of this.connectedPads()) {
      this.record(padDevice(pad.index), this.padSource(pad));
    }

    const touch = touchControls();
    if (touch) {
      this.record(TOUCH_DEVICE, this.touchSource(touch.read()));
    }
    this.tap = null;

    // A joystick that has gone may come back as the same index, so its last-held set is kept only while it is connected.
    for (const device of [...this.downLast.keys()]) {
      if (!this.frames.has(device)) {
        this.downLast.delete(device);
        this.repeats.forget(`${device}:`);
      }
    }
    this.firstFrame = false;
  }

  private record(device: DeviceId, part: Omit<DeviceFrame, "pressed">): void {
    const last = this.downLast.get(device) ?? new Set<ActionName>();
    const pressed = newPresses(part.down, last, this.firstFrame);
    this.addRepeats(device, part.down, pressed);
    this.downLast.set(device, new Set(part.down));
    this.frames.set(device, { ...part, pressed });
  }

  // A direction held in a menu steps again after the delay and then every interval (menu-hold-to-repeat REQ-1 to REQ-4). Only the
  // four directions repeat, each on its own clock per device. The repeat is added to this frame's presses.
  private addRepeats(device: DeviceId, down: ReadonlySet<ActionName>, pressed: Set<ActionName>): void {
    const dtSec = this.scene.game.loop.delta / 1000;
    for (const dir of DIRECTIONS) {
      const newPress = pressed.has(dir);
      if (this.repeats.step(`${device}:${dir}`, down.has(dir), this.menuOpen, newPress, dtSec, MENU_REPEAT_DELAY_SEC, MENU_REPEAT_INTERVAL_SEC)) {
        pressed.add(dir);
      }
    }
  }

  // The keyboard and the mouse (the mouse is the keyboard device's pointer).
  private keyboardSource(mouse: boolean, pointer: Phaser.Input.Pointer, pointerWorld: Phaser.Math.Vector2 | null): Omit<DeviceFrame, "pressed"> {
    const down = new Set<ActionName>((Object.keys(this.keys) as ActionName[]).filter((name) => this.keyboardHeld(name)));
    if (mouse && pointer.leftButtonDown()) {
      down.add("attack");
    }
    // The right button is the skill on the keyboard device (Clan skills 01, REQ-134).
    if (mouse && pointer.rightButtonDown()) {
      down.add("skill");
    }
    return {
      move: this.keyboardDirection(),
      stickAim: null,
      pointer: pointerWorld ? { x: pointerWorld.x, y: pointerWorld.y } : null,
      pointerPressed: this.click,
      down,
    };
  }

  // One joystick: its buttons, D-pad and sticks.
  private padSource(pad: Phaser.Input.Gamepad.Gamepad): Omit<DeviceFrame, "pressed"> {
    const move = this.padDirection(pad);
    const down = new Set<ActionName>();
    for (const action of BUTTON_ACTIONS) {
      if (this.padButtonDown(pad, action)) {
        down.add(action);
      }
    }
    for (const dir of pushedDirections(move)) {
      down.add(dir);
    }
    return { move, stickAim: this.stickAim(pad), pointer: null, pointerPressed: null, down };
  }

  // The on-screen controls: a move stick through the same dead zone as a pad's, buttons (ATTACK also aims by a drag), and a tap on the canvas.
  private touchSource(reading: TouchReading): Omit<DeviceFrame, "pressed"> {
    const move = rescaleDeadZone(reading.move, STICK_DEAD_ZONE);
    const down = new Set<ActionName>(reading.down);
    for (const dir of pushedDirections(move)) {
      down.add(dir);
    }
    return { move, stickAim: stickAimDirection(reading.aim, STICK_DEAD_ZONE), pointer: null, pointerPressed: this.tap, down };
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

  // Unit direction of the right stick past the dead zone, or null when it is at rest (PRD 13, REQ-41).
  private stickAim(pad: Phaser.Input.Gamepad.Gamepad): Vec2 | null {
    return stickAimDirection({ x: pad.rightStick.x, y: pad.rightStick.y }, STICK_DEAD_ZONE);
  }

  // Left stick (past the dead zone) or D-pad, whichever is stronger.
  private padDirection(pad: Phaser.Input.Gamepad.Gamepad): Vec2 {
    // Rescaled so speed starts at 0 at the dead zone edge instead of jumping to the dead zone's value.
    const stick = rescaleDeadZone({ x: pad.leftStick.x, y: pad.leftStick.y }, STICK_DEAD_ZONE);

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
