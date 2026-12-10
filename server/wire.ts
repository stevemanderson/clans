// The socket layer's constants, with no I/O, so the server and the reference generator (src/relay/relay-doc.ts) read
// the same values (Network play 01b, REQ-SOCK-2..7, 11).
export const DEFAULT_PORT = 8092;
export const DEFAULT_TICK_MS = 1000;
export const DEFAULT_MAX_CONNECTIONS = 200;
// REQ-SOCK-6: nothing bigger than this is ever buffered. A frame between the core's limit and this reaches the core,
// which drops it with its own size reason.
export const MAX_PAYLOAD_BYTES = 65536;
export const BAD_FRAME_REASON = "bad frame";
// RFC 6455 policy violation: every drop the relay makes closes with it. A frame over the ceiling is closed by the
// WebSocket library itself with 1009 (message too big).
export const DROP_CLOSE_CODE = 1008;
export const TOO_BIG_CLOSE_CODE = 1009;
// A close reason is at most 123 bytes on the wire (RFC 6455: 125 minus the 2-byte code).
export const MAX_CLOSE_REASON_BYTES = 123;
// A dropped socket that has not closed after this long is terminated.
export const TERMINATE_AFTER_MS = 1000;
// A socket whose unsent backlog passes this is dropped, so a peer that never reads cannot make the relay buffer
// without limit.
export const MAX_BUFFERED_BYTES = 262144;
export const SEND_BACKLOG_REASON = "send backlog";
