// The host's store of remote seats' controls (Network play 03). One for the page, like the active client: InputActions reads it every frame.
// It is bound to the session once, when the host starts the game, and stays bound until the session ends, so it hears every seat joined or freed
// for the whole session and a scene change (the Academy restarting for a Trial) can neither lose an event nor rebuild it from the party.
import type { RelayClient } from "./client";
import { attachHostControls } from "./hostControls";
import { RemoteInputs } from "../state/netInput";

export const remoteInputs = new RemoteInputs();

let detach: (() => void) | null = null;

// Called once, at the host's start, with the relay seats that are in the party. They are all held, since the lobby has just read every event.
export function bindHostControls(client: RelayClient, seats: readonly number[]): void {
  unbindHostControls();
  detach = attachHostControls(client, remoteInputs, seats, () => performance.now());
}

export function unbindHostControls(): void {
  detach?.();
  detach = null;
  remoteInputs.clear();
}
