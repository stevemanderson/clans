// The relay's address for a page (Network play 02a, REQ-JOIN-2). Apart from browser.ts so a test can import it.
import { RELAY_LOCAL_URL, RELAY_PATH } from "../config/net";

// wss on the page's own host when it is served over https, and the local relay when the page is on localhost.
export function relayUrl(loc: { protocol: string; hostname: string; host: string }): string {
  if (loc.hostname === "localhost" || loc.hostname === "127.0.0.1") {
    return RELAY_LOCAL_URL;
  }
  return `${loc.protocol === "https:" ? "wss" : "ws"}://${loc.host}${RELAY_PATH}`;
}
