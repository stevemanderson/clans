// Network play settings (Network play 02a). No Phaser import.
// The path the relay is routed at on the game's own host (arbres' clans-relay ingress), and where it listens when the page runs on localhost.
export const RELAY_PATH = "/relay";
export const RELAY_LOCAL_URL = "ws://localhost:8092/";
// The relay drops a client silent for 15000 ms (REQ-RELAY-6), so a heartbeat goes out well inside that (REQ-JOIN-3).
export const HEARTBEAT_MS = 5000;
// Seats played on the hosting screen: at least one seat is left for a joiner (REQ-JOIN-4). A joiner takes 1 to 4 (REQ-JOIN-6).
export const HOST_SEATS_MIN = 1;
export const HOST_SEATS_MAX = 3;
export const JOIN_SEATS_MIN = 1;
export const JOIN_SEATS_MAX = 4;
// Words for a connection that never opened and for one that went away without a reason.
// Controls over the wire (Network play 03): a joiner sends its seats' controls this often, and a seat that has sent nothing for REMOTE_STALE_MS reads
// as neutral, so its whelp stops. Both are numbers to tune on a real connection.
export const CONTROLS_SEND_MS = 50;
export const REMOTE_STALE_MS = 1000;
// Snapshots (Network play 04a): the host sends the world to every joiner this often, in one message that must stay under the budget, which sits below
// the relay's 4096-byte message limit with room for the frame around it. A world that does not fit fails the size test.
export const SNAPSHOT_SEND_MS = 50;
export const SNAPSHOT_BUDGET_BYTES = 3800;
// A joiner shows "connection lost" when no snapshot has arrived for this long (Network play 04b). A number to tune on a real connection.
export const SNAPSHOT_LOST_MS = 1500;
// A joiner leaves when the host has started and sent no picture at all for this long.
export const SNAPSHOT_WAIT_MS = 15000;
export const RELAY_UNREACHABLE_TEXT = "Can't reach the relay";
export const RELAY_LOST_TEXT = "The connection to the relay was lost";
// A create or join that gets no answer in this long ends with words, so a hanging connection never traps the player.
export const RELAY_REPLY_MS = 10000;
export const RELAY_NO_ANSWER_TEXT = "The relay did not answer";
export const RELAY_BAD_FRAME_TEXT = "The relay sent something that could not be read";
