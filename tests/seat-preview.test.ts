// Pins which whelp a lobby seat shows in its preview box (UI theme 02, REQ-5). Run with `npm test`. Pure state only.
import { CLANS } from "../src/config/clans";
import { SeatState, seatPreview } from "../src/state/characters";

let failures = 0;

function check(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const none = [] as const;
check("a seat choosing a character shows an empty frame", seatPreview({ stage: "pick", cursor: 0 }, none) === null);
check("a seat choosing a sex shows an empty frame", seatPreview({ stage: "sex", sexIndex: 0, make: true }, none) === null);
check("a seat saving shows an empty frame", seatPreview({ stage: "busy" }, none) === null);
check("a seat deleting shows an empty frame", seatPreview({ stage: "delete", characterId: "c" }, none) === null);
{
  const seat: SeatState = { stage: "clan", clanIndex: 1, make: null, sex: "male" };
  const shown = seatPreview(seat, none);
  check("a seat choosing a clan shows that clan's whelp", shown?.clanId === CLANS[1].id && shown.sex === "male" && shown.level === 1);
}
{
  const seat: SeatState = { stage: "ready", characterId: null, clanIndex: 2, sex: "male" };
  const shown = seatPreview(seat, none);
  check("a ready guest shows its clan", shown?.clanId === CLANS[2].id && shown.level === 1);
}
{
  const seat: SeatState = { stage: "ready", characterId: "gone", clanIndex: 0, sex: "male" };
  const shown = seatPreview(seat, none);
  check("a ready seat whose character is not in the list shows its seat's clan and does not throw", shown?.clanId === CLANS[0].id);
}

process.exit(failures > 0 ? 1 : 0);
