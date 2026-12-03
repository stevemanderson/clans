import Phaser from "phaser";
import { InputActions } from "../input/InputActions";
import { gameStore } from "../storage/gameStore";
import { SessionRecord } from "../state/save";
import { listSessionsIn, loadSessionFrom, removeFrom, saveSessionTo } from "../state/saveStore";
import { touchControls } from "../input/TouchControls";
import { quietUntil, withoutQuiet } from "../state/quiet";
import { setSaveNotice } from "../state/saveNotice";
import { newestFirst, renamed, sessionRowText, START_STATE, StartState, startListActions, startListHint, stepStart, visibleWindow } from "../state/session";
import { CHAR_WIDTH_EM, CSS, FONT_FAMILY } from "../config/theme";

// The start screen (Persistence 02, REQ-PER-7, REQ-PER-10): New game, then the saved sessions newest first. Choosing a saved one opens the
// lobby with its seats waiting. A group that has saved nothing never sees it: it goes straight to the lobby, as before. Any device's
// presses move the cursor. The previous-tab press renames the session under the cursor, and the next-tab press deletes it after a confirm.
export class StartScene extends Phaser.Scene {
  private actions!: InputActions;
  private text!: Phaser.GameObjects.Text;
  // Null while the list is loading.
  private saved: SessionRecord[] | null = null;
  private state: StartState = START_STATE;
  private message = "";
  private busy = false;
  // Confirm and cancel are not taken until this time (performance.now), set when a browser prompt closes (state/quiet.ts).
  private quietUntil = 0;
  private lastText = "";

  constructor() {
    super("StartScene");
  }

  create(): void {
    this.saved = null;
    this.state = START_STATE;
    this.message = "";
    this.busy = false;
    this.quietUntil = 0;
    this.lastText = "";
    this.actions = new InputActions(this);
    this.text = this.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: CSS.text, align: "left", wordWrap: { width: 100 } }).setOrigin(0.5);
    this.layout(this.scale.width, this.scale.height);
    const onResize = (size: Phaser.Structs.Size): void => this.layout(size.width, size.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.actions.destroy();
      touchControls()?.setListButtons(false);
    });
    void this.refresh(true);
  }

  // Reads the list. With nothing saved, or no store to read, the game goes on to the lobby.
  private async refresh(first: boolean): Promise<void> {
    const listed = await listSessionsIn(gameStore());
    if (!listed.ok) {
      // A store that cannot be read is said so, in the Academy for a first look and here after a change; the list shown stays as it was.
      if (first) {
        setSaveNotice(`Saved games could not be read, and this game may not save. ${listed.message}`);
        this.scene.start("LobbyScene");
        return;
      }
      this.message = listed.message;
      return;
    }
    const records = newestFirst(listed.value.records);
    if (first && records.length === 0) {
      if (listed.value.problems.length > 0) {
        setSaveNotice(`${listed.value.problems.length} saved game(s) could not be read and are not listed.`);
      }
      this.scene.start("LobbyScene");
      return;
    }
    this.saved = records;
    this.state = { ...this.state, cursor: Math.min(this.state.cursor, records.length) };
    if (listed.value.problems.length > 0) {
      this.message = `${listed.value.problems.length} saved game(s) could not be read and are not listed.`;
    }
  }

  update(): void {
    this.actions.update();
    if (this.saved && !this.busy) {
      const all = new Set<string>();
      for (const device of this.actions.devices()) {
        this.actions.frame(device)?.pressed.forEach((a) => all.add(a));
      }
      const pressed = withoutQuiet(all, performance.now(), this.quietUntil);
      const step = stepStart(this.state, pressed, this.saved.length);
      this.state = step.state;
      const action = step.action;
      if (action?.kind === "new") {
        this.scene.start("LobbyScene");
        return;
      }
      if (action?.kind === "resume") {
        void this.resume(this.saved[action.index]);
      } else if (action?.kind === "rename") {
        void this.rename(this.saved[action.index]);
      } else if (action?.kind === "delete") {
        void this.remove(this.saved[action.index]);
      }
    }
    touchControls()?.setListButtons(this.saved !== null && !this.busy && startListActions(this.state, this.saved.length));
    this.redraw();
  }

  // The record is read again from the store, so the lobby gets what would load now.
  private async resume(record: SessionRecord): Promise<void> {
    this.busy = true;
    const loaded = await loadSessionFrom(gameStore(), record.id);
    if (loaded.ok) {
      this.scene.start("LobbyScene", { resume: loaded.value });
      return;
    }
    this.message = loaded.message;
    this.busy = false;
  }

  // A browser prompt takes the new name: it works with a keyboard and on a phone, and the name is checked as a record's name is.
  private async rename(record: SessionRecord): Promise<void> {
    this.busy = true;
    const typed = window.prompt("Name for this saved game", record.name);
    this.quietUntil = quietUntil(performance.now());
    if (typed !== null) {
      // The stored record is renamed, not the list's copy, so a save made since the list loaded is not overwritten.
      const current = await loadSessionFrom(gameStore(), record.id);
      const next = current.ok ? renamed(current.value, typed) : null;
      if (!current.ok) {
        this.message = current.message;
      } else if (next && !next.ok) {
        this.message = `Not renamed. ${next.reason}.`;
      } else if (next?.ok) {
        const saved = await saveSessionTo(gameStore(), next.record);
        this.message = saved.ok ? "" : saved.message;
        await this.refresh(false);
      }
    }
    this.busy = false;
  }

  private async remove(record: SessionRecord): Promise<void> {
    this.busy = true;
    const done = await removeFrom(gameStore(), "session", record.id);
    this.message = done.ok ? "" : done.message;
    await this.refresh(false);
    this.busy = false;
  }

  // How many screen lines the text can hold, and how many characters fit on one, from the screen size (set in layout).
  private lineBudget = 20;
  private charsPerLine = 40;

  // Screen lines a string takes once wrapped.
  private wrapped(text: string): number {
    return text.split("\n").reduce((n, line) => n + Math.max(1, Math.ceil(line.length / this.charsPerLine)), 0);
  }

  private redraw(): void {
    const head = ["CLANS: THE ACADEMY", ""];
    const foot: string[] = [];
    const rows: string[] = [];
    if (!this.saved) {
      foot.push("Looking for saved games...");
    } else {
      rows.push("New game", ...this.saved.map(sessionRowText));
      foot.push("");
      if (this.state.mode === "delete") {
        foot.push(`Delete "${this.saved[this.state.cursor - 1]?.name ?? ""}"? Confirm to delete, cancel to keep it`);
      } else {
        foot.push("Up and down to choose, confirm to start");
        if (this.saved.length > 0) {
          foot.push(startListHint(touchControls() !== null));
        }
      }
    }
    if (this.message) {
      foot.push("", this.message);
    }
    // A list longer than the screen shows the rows around the cursor, with a line each for what is above and below.
    const rowLines = Math.max(1, ...rows.map((r) => this.wrapped(`> ${r}`)));
    const room = this.lineBudget - this.wrapped([...head, ...foot].join("\n")) - 2;
    const size = Math.max(1, Math.floor(room / rowLines));
    const view = visibleWindow(this.state.cursor, rows.length, size);
    const lines = [...head];
    if (view.start > 0) {
      lines.push(`  ... ${view.start} more above`);
    }
    rows.slice(view.start, view.end).forEach((row, i) => lines.push(`${view.start + i === this.state.cursor ? ">" : " "} ${row}`));
    if (view.end < rows.length) {
      lines.push(`  ... ${rows.length - view.end} more below`);
    }
    lines.push(...foot);
    const next = lines.join("\n");
    if (next !== this.lastText) {
      this.lastText = next;
      this.text.setText(next);
    }
  }

  // The text is wrapped to the screen's width and its list is cut to the screen's height, so it never runs outside the viewport.
  private layout(width: number, height: number): void {
    const fontPx = Math.max(10, Math.round(Math.min(width, height) * 0.035));
    const wrapWidth = Math.max(60, width - 32);
    this.charsPerLine = Math.max(10, Math.floor(wrapWidth / (fontPx * CHAR_WIDTH_EM)));
    this.lineBudget = Math.max(6, Math.floor((height - 32) / (fontPx * 1.3)));
    this.text.setFontSize(fontPx).setWordWrapWidth(wrapWidth).setPosition(Math.round(width / 2), Math.round(height / 2));
    this.lastText = "";
  }
}
