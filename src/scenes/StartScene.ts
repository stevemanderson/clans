import Phaser from "phaser";
import { InputActions } from "../input/InputActions";
import { gameStore } from "../storage/gameStore";
import { SessionRecord } from "../state/save";
import { listSessionsIn, loadSessionFrom, removeFrom, saveSessionTo } from "../state/saveStore";
import { touchControls } from "../input/TouchControls";
import { quietUntil, withoutQuiet } from "../state/quiet";
import { setSaveNotice } from "../state/saveNotice";
import { newestFirst, renamed, sessionRowText, START_STATE, StartState, startListActions, startListHint, stepStart } from "../state/session";
import { menuPanel, windowLines } from "../state/menuPanel";
import { drawPanel } from "../entities/drawPanel";
import { CSS, FONT_FAMILY } from "../config/theme";

// The start screen (Persistence 02, REQ-PER-7, REQ-PER-10): New game, then the saved sessions newest first. Choosing a saved one opens the
// lobby with its seats waiting. A group that has saved nothing never sees it: it goes straight to the lobby, as before. Any device's
// presses move the cursor. The previous-tab press renames the session under the cursor, and the next-tab press deletes it after a confirm.
export class StartScene extends Phaser.Scene {
  private actions!: InputActions;
  private text!: Phaser.GameObjects.Text;
  private backdrop!: Phaser.GameObjects.Graphics;
  private inner = { width: 100, height: 100 };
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
    this.backdrop = this.add.graphics();
    this.text = this.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: CSS.text, align: "left", wordWrap: { width: 100 } }).setOrigin(0, 0).setDepth(1);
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
    // The panel is one size, so a list longer than it scrolls inside it: the rows around the cursor, with a line each for what is above and below.
    const full = [...head, ...rows.map((row, i) => `${i === this.state.cursor ? ">" : " "} ${row}`), ...foot];
    const key = `${full.join("\n")}\u0000${this.state.cursor}`;
    if (key === this.lastText) {
      return;
    }
    this.lastText = key;
    const fits = (shown: string[]): boolean => this.text.setText(shown.join("\n")).height <= this.inner.height;
    const lines = windowLines(full, { pinHead: head.length, pinTail: foot.length, focus: head.length + this.state.cursor, fits });
    this.text.setText(lines.join("\n"));
  }

  // The panel and the text size come from the viewport alone, so the menu keeps one size whatever it shows (UI theme 01, REQ-10).
  private layout(width: number, height: number): void {
    const p = menuPanel(width, height);
    this.inner = p.inner;
    this.backdrop.clear();
    drawPanel(this.backdrop, p.panel.x, p.panel.y, p.panel.width, p.panel.height);
    this.text.setFontSize(p.fontPx).setWordWrapWidth(p.inner.width).setPosition(p.inner.x, p.inner.y);
    this.lastText = "";
  }
}
