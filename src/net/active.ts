// The one relay client the game holds while a session is on (Network play 02a). Scenes hand it on through here, so a scene's data does
// not carry a socket. Closing it ends the session.
import type { RelayClient } from "./client";
import { unbindHostControls } from "./remoteInputs";

let current: RelayClient | null = null;

export function activeClient(): RelayClient | null {
  return current;
}

export function setActiveClient(client: RelayClient | null): void {
  if (current !== client) {
    // Ending or replacing the session ends the host's reading of its joiners' controls (Network play 03).
    unbindHostControls();
  }
  if (current && current !== client) {
    current.leave();
  }
  current = client;
}

export function closeActiveClient(): void {
  setActiveClient(null);
}
