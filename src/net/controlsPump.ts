// Sends a joiner's controls to the host (Network play 03, moved here in 04b so the scene that draws the host's world can use it). No Phaser import.
// Every frame it notes each claimed seat's presses, and every CONTROLS_SEND_MS it sends one message with a frame for each seat that has a device.
import { CONTROLS_SEND_MS } from "../config/net";
import { controlsFrame, controlsMessage, PressKeeper } from "../state/netInput";
import type { Vec2 } from "../state/movement";

// The part of an input frame the pump reads.
export interface PumpFrame {
  move: Vec2;
  stickAim: Vec2 | null;
  down: ReadonlySet<string>;
  pressed: ReadonlySet<string>;
}

export class ControlsPump {
  private readonly presses = new PressKeeper();
  private lastSendMs = 0;

  // `frameOf` gives a device's frame this frame, and `live` says whether the seat at an index takes part (it is locked and in the party).
  // Returns true when a message was sent.
  step(send: (payload: object) => void, claims: readonly (string | null)[], live: (index: number) => boolean, frameOf: (device: string) => PumpFrame | null, nowMs: number): boolean {
    const frames: { index: number; frame: PumpFrame }[] = [];
    for (let i = 0; i < claims.length; i++) {
      const device = claims[i];
      const frame = device === null ? null : frameOf(device);
      if (frame && live(i)) {
        this.presses.note(i, frame.pressed);
        frames.push({ index: i, frame });
      }
    }
    if (frames.length === 0 || nowMs - this.lastSendMs < CONTROLS_SEND_MS) {
      return false;
    }
    this.lastSendMs = nowMs;
    send(controlsMessage(frames.map(({ index, frame }) => controlsFrame(index, frame.move, frame.stickAim, frame.down, this.presses.take(index)))));
    return true;
  }
}
