// The host's side of controls over the wire (Network play 03). No Phaser import. Binds a relay client to a store: each joiner's `controls` message is
// validated, then read as the device of the seat it names. The sender comes from the relay's tag, which is the lowest seat the joiner holds, and a
// frame names its seat only by its place among the sender's own seats, so a joiner can only ever move its own whelps.
import type { RelayClient } from "./client";
import { validateControls, type RemoteInputs } from "../state/netInput";
import { applySeatsEvent } from "../state/remoteSeat";

// Starts reading controls for `seats` (the relay seats that are in the party). Returns the function that stops it.
export function attachHostControls(client: RelayClient, store: RemoteInputs, seats: readonly number[], now: () => number): () => void {
  // Kept in the order the relay announced them, so a seat freed and taken again is never read as the joiner that held it before.
  let groups: number[][] = client.state.joiners.map((g) => [...g]);
  store.clear();
  seats.forEach((seat) => store.ensure(seat));
  client.onSeats = (change, changed) => {
    groups = applySeatsEvent({}, groups, change, changed).groups;
    if (change === "freed") {
      changed.forEach((seat) => store.forget(seat));
    }
  };
  client.onForward = (from, _to, payload) => {
    if (from === null) {
      return;
    }
    const group = groups.find((g) => g[0] === from);
    const frames = group ? validateControls(payload, group.length) : null;
    if (!group || !frames) {
      return;
    }
    for (const frame of frames) {
      store.ingest(group[frame.index], frame, now());
    }
  };
  return () => {
    client.onForward = null;
    client.onSeats = null;
    store.clear();
  };
}
