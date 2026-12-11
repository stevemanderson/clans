import Phaser from "phaser";
import { validateSkillTrees } from "../state/skillTree";
import { JOIN_MESSAGE_SEC, JOIN_REFUSED_TEXT, KEYBOARD_DEVICE, MAX_WHELPS, TOUCH_DEVICE } from "../config/players";
import { InputActions } from "../input/InputActions";
import { ACADEMY } from "../config/maps";
import { canJoin, canStart, DeviceId, remoteDevice, remoteSeatOf, whelpColor } from "../state/players";
import { applySeatMessage, applySeatsEvent, isLocked, lobbyView, syncTable, type LobbySlot, type RemoteTable } from "../state/remoteSeat";
import { PadAction, joinPrompt, startPrompt } from "../state/layout";
import { layouts } from "../input/layouts";
import { createPartyMember, PartyMember } from "../state/party";
import { DEFAULT_SEX, type Sex } from "../config/sex";
import { CLANS } from "../config/clans";
import { findClan, validateClans } from "../state/clans";
import { quietUntil, withoutQuiet } from "../state/quiet";
import { validateSkills } from "../state/skill";
import { CharacterRecord, SessionRecord } from "../state/save";
import { touchControls } from "../input/TouchControls";
import { gameStore } from "../storage/gameStore";
import { listCharactersIn, listSessionsIn, loadCharacterFrom, removeFrom, saveCharacterTo } from "../state/saveStore";
import {
  characterHint, createCharacter, deleteRefusal, joinSeat, memberFromCharacter, named, newCharacterId, Offered, renameCharacter, SeatEffect, SeatState, seatListActions, seatPreview, seatText, stepSeat,
} from "../state/characters";
import { allClaimed, ClaimState, dropDevice, newClaims, resumeSession, stepClaim } from "../state/session";
import { MenuScreen, RowPreview } from "../entities/MenuScreen";
import { CSS, FONT_FAMILY } from "../config/theme";
import { activeClient, closeActiveClient } from "../net/active";
import { bindHostControls } from "../net/remoteInputs";
import type { RowSpec } from "../state/menuRows";

// One joined device in the lobby. Its label is what the slot shows, and its seat is where it is: choosing a character, Make a character
// or a guest, choosing a clan, or ready (Persistence 03, state/characters.ts).
interface Entry {
  device: DeviceId;
  label: string;
  seat: SeatState;
}

// The first screen (same-screen-multiplayer-01). Each device joins with its confirm input, up to four, and any joined device
// presses start (the menu action: Start on a joystick, ESC or I on the keyboard) to begin the game with everyone who has joined.
// A joystick that is unplugged in the lobby frees its slot, and its clan choice with it.
// Each joined device chooses its seat with left and right: a saved character, Make a character, or Play a guest (Persistence 03). A guest
// picks a clan as before (Clans 01, REQ-125), and a new character is named, given a clan and saved. Confirm takes a choice and cancel steps
// back. Start works only once every joined device is ready.
export class LobbyScene extends Phaser.Scene {
  private actions!: InputActions;
  private joined: Entry[] = [];
  private screen!: MenuScreen;
  private messageSec = 0;
  // Confirm and cancel are not taken until this time (performance.now), set when a browser prompt closes (state/quiet.ts).
  private quietUntil = 0;
  // A saved session being resumed (Persistence 02, REQ-PER-8): its seats wait here for a device each. Null for a new game.
  private resume: SessionRecord | null = null;
  private claims: ClaimState = newClaims(0);
  private resumeMessage = "";
  // The saved characters (Persistence 03, REQ-PER-11), or null while they load. A seat cannot join until they are known.
  private characters: CharacterRecord[] | null = null;
  // False when the list could not be read cleanly (a failed read, or a record that would not load). A character that is missing then is
  // not known to be gone, so a resume does not treat it as deleted.
  private charactersClean = true;
  // A resume whose seat's character is gone (Persistence 04, REQ-PER-18): those seats choose a character or a guest, each on its own
  // device, and the game starts when they are ready. `resumed` holds the other seats as they resumed. Null until every seat has a device.
  private replacing: { entry: Entry; seatIndex: number }[] | null = null;
  private resumed: (Extract<ReturnType<typeof resumeSession>, { ok: true }>) | null = null;
  private message = "";
  // A hosted session (Network play 02a, REQ-JOIN-4, 5): its ID and how many seats are played on this screen. Null for Same screen.
  private net: { id: string; localSeats: number } | null = null;
  private copyButton: Phaser.GameObjects.Text | null = null;
  // The seats on other screens (Network play 02b): what each has chosen, the joiners' messages not yet read, and the lobby each joiner was last sent.
  private remote: RemoteTable = {};
  private inbox: ({ kind: "message"; from: number | null; payload: unknown } | { kind: "seats"; change: "joined" | "freed"; seats: number[] })[] = [];
  // Each joiner's seats as the relay announced them, kept here in the order of the events, so a seat freed and taken again never inherits a choice.
  private groups: number[][] = [];
  // The host has started: the client's hooks now belong to the game's reading of controls, so this scene must not clear them.
  private handedOver = false;
  private sentViews = new Map<number, string>();

  constructor() {
    super("LobbyScene");
  }

  init(data?: { resume?: SessionRecord; net?: { id: string; localSeats: number } }): void {
    this.net = data?.net ?? null;
    this.remote = {};
    this.inbox = [];
    this.groups = [];
    this.handedOver = false;
    this.sentViews = new Map();
    this.copyButton = null;
    this.resume = data?.resume ?? null;
    this.claims = newClaims(this.resume?.seats.length ?? 0);
    this.resumeMessage = "";
    this.characters = null;
    this.message = "";
    this.replacing = null;
    this.resumed = null;
  }

  create(): void {
    // The clan table is checked before the lobby offers it (Clans 01, REQ-124).
    validateSkills();
    validateClans();
    validateSkillTrees();
    this.joined = [];
    this.messageSec = 0;
    this.quietUntil = 0;
    this.actions = new InputActions(this);
    this.screen = new MenuScreen(this);
    this.layout(this.scale.width, this.scale.height);
    void this.loadCharacters();
    if (this.net) {
      this.makeCopyButton();
      const client = activeClient();
      if (client) {
        // A joiner that floods messages cannot grow the inbox past this, and the relay's own rate limit sits in front of it.
        const MAX_INBOX = 256;
        this.groups = client.state.joiners.map((g) => [...g]);
        this.remote = syncTable({}, this.groups);
        client.onForward = (from, _to, payload) => {
          if (this.inbox.length < MAX_INBOX) {
            this.inbox.push({ kind: "message", from, payload });
          }
        };
        client.onSeats = (change, seats) => this.inbox.push({ kind: "seats", change, seats });
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
          if (!this.handedOver) {
            client.onForward = null;
            client.onSeats = null;
          }
        });
      }
    }

    const onResize = (gameSize: Phaser.Structs.Size): void => {
      this.layout(gameSize.width, gameSize.height);
    };
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.actions.destroy();
      touchControls()?.setListButtons(false);
    });
  }

  update(_time: number, delta: number): void {
    this.stepLobby(delta);
    // After the seats have stepped, so a button is gone on the frame its seat leaves the choices, not a frame later (touch-rename-delete).
    this.syncTouchButtons();
  }

  private stepLobby(delta: number): void {
    this.actions.update();
    this.messageSec = Math.max(0, this.messageSec - delta / 1000);
    if (this.net && this.stepNet()) {
      return;
    }

    // A joystick that has been unplugged gives up its slot.
    const live = new Set(this.actions.devices());
    if (this.resume) {
      this.updateResume(live);
      return;
    }
    this.joined = this.joined.filter((e) => live.has(e.device));
    if (this.characters === null) {
      this.redraw();
      return;
    }

    // Each device steps its seat once a frame (state/characters.ts), so the press that joins a slot cannot also take a choice.
    for (const device of this.actions.devices()) {
      const frame = this.actions.frame(device);
      if (!frame) {
        continue;
      }
      const entry = this.joined.find((e) => e.device === device);
      if (entry) {
        const step = stepSeat(entry.seat, withoutQuiet(frame.pressed, performance.now(), this.quietUntil), this.offered(device));
        if (step.seat.stage === "ready" && entry.seat.stage !== "ready") {
          this.message = "";
        }
        entry.seat = step.seat;
        if (step.effect) {
          void this.run(entry, step.effect);
        }
        continue;
      }
      // An open slot's confirm joins it, on the first choice.
      const seat = joinSeat(frame.pressed);
      if (!seat) {
        continue;
      }
      if (canJoin(this.joined.length, this.net?.localSeats ?? MAX_WHELPS)) {
        this.joined.push({ device, label: labelFor(device), seat });
      } else {
        this.messageSec = JOIN_MESSAGE_SEC;
      }
    }

    // Any joined device's start begins the game with everyone who has joined. The Academy gets the party, built
    // here in join order, so each whelp's progress lives outside the scene from the start (Academy and Trials 01,
    // REQ-94), and starts in the Academy's dorm rooms, not the training ground (Academy and Trials 03, REQ-76).
    // Each member takes the clan its slot locked (Clans 01, REQ-127).
    const starter = this.joined.find((e) => this.actions.frame(e.device)?.pressed.has("menu"));
    // A seat ready on a character that is no longer saved goes back to its choices, and the game does not start with a guest in its place.
    const gone = this.joined.filter((e) => e.seat.stage === "ready" && e.seat.characterId !== null && !this.characters!.some((c) => c.id === (e.seat as { characterId: string | null }).characterId));
    if (gone.length > 0) {
      gone.forEach((e) => (e.seat = { stage: "pick", cursor: 0 }));
      this.message = "A character is no longer saved, so its seat is choosing again.";
    } else if (starter && canStart(this.joined.length + this.remoteCount(), this.lockedCount() + this.remoteLocked())) {
      // A character becomes its seat's member, with the seat's device and join colour (REQ-PER-13). A guest is a fresh whelp, as before.
      const party = this.joined.map((e, i) => {
        const record = e.seat.stage === "ready" ? this.characters!.find((c) => c.id === (e.seat as { characterId: string | null }).characterId) : undefined;
        return record ? memberFromCharacter(record, e.device, i) : createPartyMember(e.device, i, CLANS[e.seat.stage === "ready" ? e.seat.clanIndex : 0].id, e.seat.stage === "ready" ? e.seat.sex : undefined);
      });
      // The seats on other screens join the party after the local ones, in seat order, each as the guest it locked (REQ-SEAT-5). Starting tells the
      // joiners and keeps the session open into the Academy, which reads their controls (Network play 03, REQ-CTRL-1).
      for (const seat of Object.keys(this.remote).map(Number).sort((a, b) => a - b)) {
        const chosen = this.remote[seat];
        if (chosen?.stage === "ready") {
          party.push(createPartyMember(remoteDevice(seat), party.length, CLANS[chosen.clanIndex].id, chosen.sex));
        }
      }
      const client = activeClient();
      for (const group of this.groups) {
        client?.sendToSeat(group[0], { kind: "started", party: party.map((m) => remoteSeatOf(m.device) ?? -1) });
      }
      // The game reads the joiners' controls from here to the end of the session. It is bound now, in the same moment the lobby's last event was read,
      // so a seat freed or taken between this scene and the Academy is never missed, and the Academy never rebuilds it from the party.
      if (client) {
        this.handedOver = true;
        bindHostControls(client, party.flatMap((m) => remoteSeatOf(m.device) ?? []));
      }
      this.scene.start("AcademyScene", { party, map: ACADEMY });
      return;
    }

    this.redraw();
  }

  // The rename and delete buttons show while the touch seat is on a saved character (touch-rename-delete REQ-TRD-2).
  private syncTouchButtons(): void {
    const seat = this.joined.find((e) => e.device === TOUCH_DEVICE)?.seat;
    touchControls()?.setListButtons(seat !== undefined && this.characters !== null && seatListActions(seat, this.characters.length));
  }

  // Resuming (REQ-PER-8, REQ-PER-9): each device chooses a waiting seat, and once every seat has one the Academy opens with the saved state.
  private updateResume(live: ReadonlySet<DeviceId>): void {
    const record = this.resume!;
    if (this.replacing) {
      // A device unplugged while its seat chooses ends the choosing: the seats are claimed afresh.
      if (this.replacing.some((r) => !live.has(r.entry.device)) || this.claims.claims.some((d) => d !== null && !live.has(d))) {
        this.replacing = null;
        this.resumed = null;
        this.joined = [];
        this.claims = newClaims(record.seats.length);
        this.resumeMessage = "A device was unplugged. Take the seats again.";
        return;
      }
      this.updateReplacing(record);
      return;
    }
    for (const device of Object.keys(this.claims.cursors).concat(this.claims.claims.filter((d): d is DeviceId => d !== null))) {
      if (!live.has(device)) {
        this.claims = dropDevice(this.claims, device);
      }
    }
    for (const device of live) {
      const frame = this.actions.frame(device);
      // Cancel from a device with no seat and no place in the choosing goes back to the start screen, so a wrong pick is not a dead end.
      if (frame?.pressed.has("cancel") && !this.claims.claims.includes(device) && !(device in this.claims.cursors)) {
        this.scene.start("StartScene");
        return;
      }
      if (frame) {
        this.claims = stepClaim(this.claims, device, frame.pressed);
      }
    }
    if (allClaimed(this.claims) && this.characters !== null && !this.charactersClean && record.seats.some((seat) => seat.characterId !== undefined)) {
      // A character that cannot be read is not a character that is gone: replacing its seat would cut the session's link to it for good.
      this.resumeMessage = "Saved characters could not be read, so this game cannot be resumed now. Try again.";
      this.claims = newClaims(record.seats.length);
    } else if (allClaimed(this.claims) && this.characters !== null) {
      const resumed = resumeSession(record, this.claims.claims, this.characters);
      if (!resumed.ok) {
        this.resumeMessage = resumed.message;
        this.claims = newClaims(record.seats.length);
      } else if (resumed.seats.every((m) => m !== null)) {
        this.startResumed(resumed, resumed.seats as PartyMember[]);
        return;
      } else {
        // A character that is gone since the save: its seat asks for a character or a guest, and the others wait.
        this.resumed = resumed;
        this.replacing = resumed.seats.flatMap((m, i) =>
          m === null ? [{ entry: { device: this.claims.claims[i]!, label: labelFor(this.claims.claims[i]!), seat: { stage: "pick", cursor: 0 } as SeatState }, seatIndex: i }] : [],
        );
        this.joined = this.replacing.map((r) => r.entry);
        this.resumeMessage = "A saved character is gone. Its seat chooses a character or a guest.";
        return;
      }
    }
    const body: RowSpec[] = [];
    const previews: RowPreview[] = [];
    record.seats.forEach((seat, i) => {
      const holder = this.claims.claims[i];
      const looking = Object.entries(this.claims.cursors).filter(([d, at]) => at === i && !this.claims.claims.includes(d)).map(([d]) => labelFor(d));
      const level = seat.member?.stats.level;
      body.push({
        kind: "row",
        label: `${i + 1}  ${findClan(seat.clan).name}  Lv ${level ?? "?"}`,
        value: holder ? `${labelFor(holder)} (ready)` : looking.length > 0 ? `< ${looking.join(", ")} >` : "-- waiting --",
        tone: holder ? "good" : looking.length > 0 ? "text" : "muted",
      });
      previews.push({ clanId: seat.clan, sex: seat.member?.sex ?? DEFAULT_SEX, level: level ?? 1, outline: whelpColor(seat.colorIndex) });
    });
    this.screen.show(
      this.head(`RESUME: ${record.name}`, "Seats"),
      body,
      this.foot(["Join: confirm. Left and right to pick a seat, confirm to take it, cancel to give it up (cancel again: back to the list)", "The game starts when every seat has a device"], [this.resumeMessage]),
      -1,
      previews,
    );
  }

  private startResumed(resumed: Extract<ReturnType<typeof resumeSession>, { ok: true }>, party: PartyMember[]): void {
    this.scene.start("AcademyScene", { party, map: ACADEMY, completed: resumed.completed, seen: resumed.seen, shop: resumed.shop, session: resumed.info });
  }

  // The seats whose characters are gone choose again (REQ-PER-18), as a new game's seats do. When all are ready the game starts.
  private updateReplacing(record: SessionRecord): void {
    const replacing = this.replacing!;
    for (const { entry } of replacing) {
      const frame = this.actions.frame(entry.device);
      if (frame) {
        const step = stepSeat(entry.seat, frame.pressed, this.offered(entry.device));
        entry.seat = step.seat;
        if (step.effect) {
          void this.run(entry, step.effect);
        }
      }
      // A character taken for this seat that has since vanished sends it back to its choices.
      if (entry.seat.stage === "ready" && entry.seat.characterId !== null && !this.characters!.some((c) => c.id === (entry.seat as { characterId: string }).characterId)) {
        entry.seat = { stage: "pick", cursor: 0 };
      }
    }
    if (replacing.every((r) => r.entry.seat.stage === "ready")) {
      const seats = [...this.resumed!.seats];
      for (const { entry, seatIndex } of replacing) {
        const seat = entry.seat as { characterId: string | null; clanIndex: number; sex: Sex };
        const colour = record.seats[seatIndex].colorIndex;
        const character = this.characters!.find((c) => c.id === seat.characterId);
        seats[seatIndex] = character ? memberFromCharacter(character, entry.device, colour) : { ...createPartyMember(entry.device, colour, CLANS[seat.clanIndex].id, seat.sex) };
      }
      this.startResumed(this.resumed!, seats as PartyMember[]);
      return;
    }
    const body: RowSpec[] = [];
    const previews: RowPreview[] = [];
    for (const { entry, seatIndex } of replacing) {
      body.push({
        kind: "row",
        label: `${seatIndex + 1}  ${findClan(record.seats[seatIndex].clan).name} seat  ${entry.label}`,
        value: seatText(entry.seat, this.characters ?? [], this.takenIds()),
        tone: entry.seat.stage === "ready" ? "good" : "text",
      });
      previews.push(this.lookOf(entry.seat, record.seats[seatIndex].colorIndex));
    }
    this.screen.show(
      this.head(`RESUME: ${record.name}`, "Seats that need a character"),
      body,
      this.foot([`Left and right to choose, confirm to take it, cancel to go back. ${this.characterHintText()}`], [this.resumeMessage, this.message]),
      -1,
      previews,
    );
  }

  // A prompt names a button by the layout of the pads that are connected, and a key by the keyboard's (controls-remap REQ-REMAP-9).
  private padPrompt(action: PadAction): string {
    return layouts.padPrompt(this.actions.padIds(), action);
  }

  private characterHintText(): string {
    return characterHint(touchControls() !== null, {
      prevKey: layouts.keyboardPrompt("tabPrev"),
      prevPad: this.padPrompt("tabPrev"),
      nextKey: layouts.keyboardPrompt("tabNext"),
      nextPad: this.padPrompt("tabNext"),
    });
  }

  private redraw(): void {
    const body: RowSpec[] = [];
    const previews: RowPreview[] = [];
    for (let i = 0; i < MAX_WHELPS; i++) {
      const entry = this.joined[i];
      // In a hosted session the seats past the local ones belong to other screens (Network play 02a).
      if (this.net && i >= this.net.localSeats) {
        const seat = this.remote[i];
        body.push(
          seat === undefined
            ? { kind: "row", label: `${i + 1}`, value: "-- waiting for a player --", tone: "muted" }
            : { kind: "row", label: `${i + 1}  Other screen`, value: seat === null ? "choosing a device" : seatText(seat, [], new Set()), tone: isLocked(seat) ? "good" : "text" },
        );
        previews.push(seat ? this.lookOf(seat, i) : null);
        continue;
      }
      body.push(
        entry
          ? { kind: "row", label: `${i + 1}  ${entry.label}`, value: seatText(entry.seat, this.characters ?? [], this.takenIds()), tone: entry.seat.stage === "ready" ? "good" : "text" }
          : { kind: "row", label: `${i + 1}`, value: "-- open --", tone: "muted" },
      );
      previews.push(entry ? this.lookOf(entry.seat, i) : null);
    }
    const allLocked = canStart(this.joined.length + this.remoteCount(), this.lockedCount() + this.remoteLocked());
    const hints = [
      joinPrompt(touchControls() !== null, this.padPrompt("confirm"), layouts.keyboardPrompt("confirm")),
      this.joined.length > 0 ? `Seat: left and right to choose, confirm to take it, cancel to go back. ${this.characterHintText()}` : "",
    ];
    // What starts the game is the accent colour when it can, and the words say what is missing when it cannot.
    const startLine: RowSpec[] =
      this.joined.length === 0
        ? []
        : allLocked
          ? [{ kind: "line", text: startPrompt(this.padPrompt("menu"), layouts.keyboardPrompt("menu")), tone: "accent" }]
          : [{ kind: "line", text: this.remoteCount() > this.remoteLocked() ? `Waiting for ${this.remoteCount() - this.remoteLocked()} seat(s) on other screens to lock a clan` : "Every player picks a character or a guest", tone: "muted" }];
    this.screen.show(
      this.net ? this.netHead(this.net) : this.head("CLANS: THE ACADEMY", "Players"),
      body,
      [...this.foot(hints, []), ...startLine, ...this.foot([], [this.messageSec > 0 ? (this.net ? `All ${this.net.localSeats} seat(s) on this screen are taken` : JOIN_REFUSED_TEXT) : "", this.message])],
      -1,
      previews,
    );
  }

  private lockedCount(): number {
    return this.joined.filter((e) => e.seat.stage === "ready").length;
  }

  // The characters other seats of a resumed session already hold.
  private heldByResumed(): string[] {
    return (this.resumed?.seats ?? []).flatMap((m) => (m?.characterId ? [m.characterId] : []));
  }

  private takenIds(): Set<string> {
    return new Set([...this.heldByResumed(), ...this.joined.flatMap((e) => (e.seat.stage === "ready" && e.seat.characterId !== null ? [e.seat.characterId] : []))]);
  }

  // The characters as one device's seat is offered them: one that another seat has is taken.
  private offered(device: DeviceId): Offered[] {
    const others = new Set([
      ...this.heldByResumed(),
      ...this.joined.flatMap((e) => (e.device !== device && e.seat.stage === "ready" && e.seat.characterId !== null ? [e.seat.characterId] : [])),
    ]);
    return (this.characters ?? []).map((c) => ({ id: c.id, taken: others.has(c.id) }));
  }

  private async loadCharacters(): Promise<void> {
    let listed: Awaited<ReturnType<typeof listCharactersIn>>;
    try {
      listed = await listCharactersIn(gameStore());
    } catch {
      listed = { ok: false, message: "The browser's storage is not available." };
    }
    this.charactersClean = listed.ok && listed.value.problems.length === 0;
    if (listed.ok) {
      this.characters = listed.value.records;
      this.message = listed.value.problems.length > 0 ? `${listed.value.problems.length} saved character(s) could not be read and are not listed.` : "";
    } else {
      // No store: the lobby still works with guests, and a made character will say it could not be saved.
      this.characters = [];
      this.message = `Saved characters could not be read. ${listed.message}`;
    }
  }

  // What a seat's step asked for (state/characters.ts). The seat is on its choices again when the work is done, or ready with a new character.
  private async run(entry: Entry, effect: SeatEffect): Promise<void> {
    try {
      await this.work(entry, effect);
    } catch {
      this.message = "That could not be done. The game goes on.";
    } finally {
      // A seat waiting on a save is never left frozen, and a seat that was freed meanwhile is not touched.
      if (entry.seat.stage === "busy" && this.joined.includes(entry)) {
        entry.seat = { stage: "pick", cursor: 0 };
      }
    }
  }

  private async work(entry: Entry, effect: SeatEffect): Promise<void> {
    const back = (cursor = 0): void => {
      entry.seat = { stage: "pick", cursor };
    };
    const store = gameStore();
    const find = (id: string): CharacterRecord | undefined => this.characters?.find((c) => c.id === id);
    if (effect.kind === "taken") {
      // REQ-PER-17: two seats cannot play one character, and the second is told why.
      this.message = `${find(effect.characterId)?.name ?? "That character"} is already in another seat.`;
    } else if (effect.kind === "askName") {
      // A browser prompt takes the name: it works with a keyboard and on a phone, and the name is checked as a record's name is.
      const typedName = window.prompt("Name your character", "");
      this.quietUntil = quietUntil(performance.now());
      const answer = named(entry.seat, typedName);
      entry.seat = answer.seat;
      this.message = answer.message;
    } else if (effect.kind === "create") {
      const made = createCharacter(newCharacterId(Date.now(), Math.random()), effect.name, CLANS[effect.clanIndex].id, effect.sex);
      if (!made.ok) {
        this.message = `No character made. ${made.reason}.`;
        return back();
      }
      const saved = await saveCharacterTo(store, made.record);
      if (!saved.ok) {
        this.message = saved.message;
        return back();
      }
      this.characters = [...(this.characters ?? []), made.record];
      this.message = "";
      if (this.joined.includes(entry)) {
        entry.seat = { stage: "ready", characterId: made.record.id, clanIndex: effect.clanIndex, sex: effect.sex };
      }
    } else if (effect.kind === "rename") {
      const shown = find(effect.characterId);
      const typed = shown ? window.prompt("New name for this character", shown.name) : null;
      this.quietUntil = quietUntil(performance.now());
      if (!shown || typed === null) {
        return;
      }
      // The stored record is renamed, not the list's copy, so nothing saved since the list loaded is overwritten.
      const current = await loadCharacterFrom(store, shown.id);
      if (!current.ok) {
        this.message = current.message;
        return;
      }
      const next = renameCharacter(current.value, typed);
      if (!next.ok) {
        this.message = `Not renamed. ${next.reason}.`;
        return;
      }
      const saved = await saveCharacterTo(store, next.record);
      this.message = saved.ok ? "" : saved.message;
      if (saved.ok) {
        this.characters = (this.characters ?? []).map((c) => (c.id === next.record.id ? next.record : c));
      }
    } else {
      const shown = find(effect.characterId);
      if (this.takenIds().has(effect.characterId)) {
        this.message = "Another seat has that character, so it cannot be deleted.";
        return back();
      }
      const sessions = await listSessionsIn(store);
      const refusal = shown ? deleteRefusal(shown, sessions.ok && sessions.value.problems.length === 0 ? sessions.value.records : null) : "That character is gone.";
      if (refusal) {
        this.message = refusal;
        return back();
      }
      const done = await removeFrom(store, "character", effect.characterId);
      this.message = done.ok ? "" : done.message;
      if (done.ok) {
        this.characters = (this.characters ?? []).filter((c) => c.id !== effect.characterId);
      }
      back();
    }
  }

  // The panel and the text size come from the viewport alone, so the lobby keeps one size whatever it shows (UI theme 01, REQ-8).
  private layout(width: number, height: number): void {
    this.screen.layout(width, height);
    this.copyButton?.setPosition(width - 8, height - 8).setFontSize(Math.max(12, Math.round(height / 36)));
  }

  // A hosted session's side of the lobby (Network play 02a, REQ-JOIN-5). Returns true when the lobby has been left.
  // The relay going away ends the session; cancel from a device with no seat leaves it, as the resume lobby does.
  private stepNet(): boolean {
    const client = activeClient();
    if (!client || client.state.phase === "closed") {
      const why = client?.state.closedReason || "The session ended";
      closeActiveClient();
      this.scene.start("ModeScene", { message: why });
      return true;
    }
    for (const m of this.inbox.splice(0)) {
      if (m.kind === "seats") {
        const next = applySeatsEvent(this.remote, this.groups, m.change, m.seats);
        this.remote = next.table;
        this.groups = next.groups;
      } else {
        this.remote = applySeatMessage(this.remote, this.groups, m.from, m.payload);
      }
    }
    this.sendViews(client);
    if (this.joined.length === 0) {
      for (const device of this.actions.devices()) {
        if (this.actions.frame(device)?.pressed.has("cancel")) {
          closeActiveClient();
          this.scene.start("ModeScene");
          return true;
        }
      }
    }
    return false;
  }

  // The seats on other screens that have taken a device, and how many of those are locked.
  private remoteCount(): number {
    return Object.keys(this.remote).length;
  }

  private remoteLocked(): number {
    return Object.values(this.remote).filter((s) => isLocked(s)).length;
  }

  // Every seat of the lobby in seat order, as a joiner draws it (REQ-SEAT-3). Local seats are the first `localSeats`, and the relay numbers the
  // seats on other screens after them.
  private lobbySlots(): LobbySlot[] {
    const slots: LobbySlot[] = [];
    for (let i = 0; i < MAX_WHELPS; i++) {
      if (this.net && i < this.net.localSeats) {
        const e = this.joined[i];
        slots.push({ seat: i, kind: "local", text: e ? `${e.label}  ${seatText(e.seat, this.characters ?? [], this.takenIds())}` : "-- open --", locked: e?.seat.stage === "ready" });
      } else {
        const s = this.remote[i];
        slots.push({ seat: i, kind: "remote", text: s === undefined ? "-- open --" : s === null ? "Choosing a device" : seatText(s, [], new Set()), locked: isLocked(s) });
      }
    }
    return slots;
  }

  // Each joiner is sent the lobby when it first joins and whenever it changes.
  private sendViews(client: NonNullable<ReturnType<typeof activeClient>>): void {
    const json = JSON.stringify({ kind: "lobby", ...lobbyView(this.lobbySlots()) });
    const live = new Set<number>();
    for (const group of this.groups) {
      live.add(group[0]);
      if (this.sentViews.get(group[0]) !== json) {
        client.sendToSeat(group[0], JSON.parse(json));
        this.sentViews.set(group[0], json);
      }
    }
    for (const first of [...this.sentViews.keys()]) {
      if (!live.has(first)) {
        this.sentViews.delete(first);
      }
    }
  }

  // The ID can be copied with the C key or by clicking or tapping this button. A copy that fails says so, and the ID stays on the screen to read.
  private makeCopyButton(): void {
    this.copyButton = this.add
      .text(0, 0, "COPY ID", { fontFamily: FONT_FAMILY, color: CSS.accent, backgroundColor: CSS.ink, padding: { x: 6, y: 4 } })
      .setOrigin(1, 1)
      .setDepth(1000)
      .setInteractive({ useHandCursor: true });
    this.copyButton.on("pointerdown", () => void this.copyId());
    this.input.keyboard?.on("keydown-C", this.onCopyKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off("keydown-C", this.onCopyKey);
      this.copyButton = null;
    });
    this.layout(this.scale.width, this.scale.height);
  }

  private readonly onCopyKey = (): void => void this.copyId();

  private async copyId(): Promise<void> {
    if (!this.net) {
      return;
    }
    try {
      await navigator.clipboard.writeText(this.net.id);
      this.message = "Copied the session ID";
    } catch {
      this.message = "Could not copy: read the ID off the screen";
    }
  }

  // The title and the heading over the rows.
  private head(title: string, heading: string): RowSpec[] {
    return [{ kind: "line", text: title, tone: "accent" }, { kind: "gap" }, { kind: "line", text: heading, tone: "muted" }];
  }

  // A hosted session's title: the ID to read out, and what it can and cannot do yet.
  private netHead(net: { id: string; localSeats: number }): RowSpec[] {
    const remote = this.remoteCount();
    return [
      { kind: "line", text: `SESSION ${net.id.split("").join(" ")}`, tone: "accent" },
      { kind: "line", text: "Read it out, or press C or tap COPY ID", tone: "muted" },
      { kind: "line", text: remote > 0 ? `${remote} seat(s) on other screens. Starting ends the session: nothing is played over the network yet.` : "Waiting for players. Cancel with no seats to leave.", tone: "muted" },
      { kind: "gap" },
    ];
  }

  // The lines under the rows: hints in the muted colour, then messages in the bad colour (their words say what went wrong). Empty lines are left out.
  private foot(hints: string[], messages: string[]): RowSpec[] {
    const out: RowSpec[] = [];
    const hintLines = hints.filter((t) => t !== "");
    const messageLines = messages.filter((t) => t !== "");
    if (hintLines.length + messageLines.length > 0) {
      out.push({ kind: "gap" });
    }
    out.push(...hintLines.map((text): RowSpec => ({ kind: "line", text, tone: "muted" })));
    out.push(...messageLines.map((text): RowSpec => ({ kind: "line", text, tone: "bad" })));
    return out;
  }

  // The whelp a seat shows in its preview box, in the colour of the seat's join slot, or an empty frame before it has chosen a clan.
  private lookOf(seat: SeatState, joinIndex: number): RowPreview {
    const shown = seatPreview(seat, this.characters ?? []);
    return shown ? { ...shown, outline: whelpColor(joinIndex) } : null;
  }
}

// The name a slot shows for a device.
function labelFor(device: DeviceId): string {
  if (device === KEYBOARD_DEVICE) {
    return "Keyboard";
  }
  return device === TOUCH_DEVICE ? "Touch" : "Joystick";
}
