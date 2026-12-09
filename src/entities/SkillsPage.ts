import Phaser from "phaser";
import { SKILL_TREES, TreeNode } from "../config/skill-trees";
import { CLANS } from "../config/clans";
import { CSS, FONT_FAMILY, PALETTE } from "../config/theme";
import { nearestInDirection, Point, tabAt, Rect } from "../state/menu";
import type { RowSpec } from "../state/menuRows";
import { findSkill } from "../state/skill";
import { refreshPassives, whelpClan } from "../state/passives";
import { nodeName, nodeState, nodeStatusText, skillBalance, treeFor, unlockNode } from "../state/skillTree";
import { treeLayout, TreeLayout } from "../state/skillTreeLayout";
import { CURSOR_PX, EDGE_COLOR, FILLED_COLOR } from "./CellGrid";
import { MENU_DEPTH, MENU_TEXT_DEPTH, MenuContext, MenuPage, MenuSize } from "./MenuPage";
import { RowList } from "./RowList";

// The most nodes any clan's tree has.
const MAX_NODES = Math.max(1, ...CLANS.map((clan) => treeFor(clan, SKILL_TREES).length));

// The Skills tab (Skill tree 02, REQ-TREE-7): the opener's clan tree as a grid of boxes joined by their requirements, and below it
// the points left and the node the cursor is on. Unlocked boxes are filled, available ones outlined in the accent colour, locked
// ones dim, and the equipped skill's name carries a mark, so colour is never the only sign. Confirm unlocks an available node or
// equips an unlocked skill; the scene applies the equipped skill when the menu closes.
export class SkillsPage implements MenuPage {
  readonly objects: Phaser.GameObjects.GameObject[];
  private readonly context: MenuContext;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly rows: RowList;
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private tree: readonly TreeNode[] = [];
  private layout: TreeLayout = { rects: [], width: 0, height: 0 };
  private rects: Rect[] = [];
  private cursor = 0;
  // The node last clicked or tapped. Only a second click on it confirms, so a thumb never unlocks by accident.
  private armed = -1;
  private hoverNode = -1;
  private shown = false;
  private gap = 0;

  constructor(scene: Phaser.Scene, context: MenuContext) {
    this.context = context;
    this.g = scene.add.graphics().setDepth(MENU_DEPTH + 0.5).setVisible(false);
    this.rows = new RowList(scene, 8);
    // The menu reads `objects` once, so labels enough for the largest tree are made now.
    for (let i = 0; i < MAX_NODES; i++) {
      this.labels.push(scene.add.text(0, 0, "", { fontFamily: FONT_FAMILY, color: CSS.text, align: "center" }).setOrigin(0.5, 0.5).setDepth(MENU_TEXT_DEPTH).setVisible(false));
    }
    this.objects = [this.g, ...this.labels, ...this.rows.objects];
  }

  open(): void {
    this.cursor = 0;
    this.armed = -1;
    this.hoverNode = -1;
  }

  measure(maxWidth: number, fontPx: number): MenuSize {
    this.tree = treeFor(this.context.clan);
    this.cursor = Math.max(0, Math.min(this.cursor, this.tree.length - 1));
    this.layout = treeLayout(this.tree, maxWidth, fontPx);
    this.gap = Math.round(fontPx * 0.8);
    const member = this.context.member;
    const equipped = this.context.skill?.id ?? null;
    this.labels.forEach((label, i) => {
      const node = this.tree[i];
      if (!node) {
        label.setText("");
        return;
      }
      const state = nodeState(member, node, this.tree);
      const name = nodeName(node);
      label.setFontSize(fontPx).setText(node.kind === "skill" && node.skill === equipped ? `* ${name}` : name);
      label.setColor(state === "locked" ? CSS.muted : CSS.text).setAlpha(state === "locked" ? 0.6 : 1);
      // A name wider than its box is squeezed to fit.
      label.setScale(Math.min(1, (this.layout.rects[i].width - 4) / Math.max(1, label.width)));
    });
    const balance = skillBalance(member, this.tree);
    const specs: RowSpec[] = [{ kind: "row", label: "Skill points", value: `${balance}`, tone: balance > 0 ? "accent" : "text" }, { kind: "rule" }];
    const node = this.tree[this.cursor];
    if (node) {
      specs.push({ kind: "line", text: nodeName(node), tone: "accent" });
      if (node.does) {
        specs.push({ kind: "line", text: node.does, tone: "muted" });
      }
      specs.push({ kind: "line", text: nodeStatusText(member, node, this.tree, equipped, (id) => { const needed = this.tree.find((n) => n.id === id); return needed ? nodeName(needed) : id; }) });
    } else {
      specs.push({ kind: "line", text: "This clan has no skills.", tone: "muted" });
    }
    const detail = this.rows.set(specs, -1, maxWidth, fontPx);
    return { width: Math.max(this.layout.width, detail.width), height: this.layout.height + this.gap + detail.height };
  }

  place(x: number, y: number): void {
    this.rects = this.layout.rects.map((r) => ({ ...r, x: x + r.x, y: y + r.y }));
    this.rows.place(x, y + this.layout.height + this.gap);
    this.draw();
  }

  setVisible(visible: boolean): void {
    this.shown = visible;
    if (!visible) {
      this.armed = -1;
    }
    this.g.setVisible(visible);
    this.rows.setVisible(visible);
    this.labels.forEach((label) => label.setVisible(visible && label.text !== ""));
  }

  private draw(): void {
    const g = this.g.clear();
    const member = this.context.member;
    // The requirement lines go under the boxes, lit once the node they come from is unlocked.
    this.tree.forEach((node, i) => {
      for (const id of node.needs) {
        const from = this.tree.findIndex((n) => n.id === id);
        const a = this.rects[from];
        const b = this.rects[i];
        if (a && b) {
          const lit = nodeState(member, this.tree[from], this.tree) === "unlocked";
          g.lineStyle(2, lit ? PALETTE.accent : EDGE_COLOR, 1).lineBetween(a.x + a.width / 2, a.y + a.height, b.x + b.width / 2, b.y);
        }
      }
    });
    this.rects.forEach((r, i) => {
      const state = nodeState(member, this.tree[i], this.tree);
      g.fillStyle(state === "unlocked" ? FILLED_COLOR : PALETTE.backdrop, 1).fillRect(r.x, r.y, r.width, r.height);
      g.lineStyle(state === "available" ? 2 : 1, state === "available" ? PALETTE.accent : EDGE_COLOR, 1).strokeRect(r.x, r.y, r.width, r.height);
      this.labels[i].setPosition(r.x + r.width / 2, r.y + r.height / 2).setVisible(this.shown);
    });
    const c = this.rects[this.cursor];
    if (c) {
      g.lineStyle(CURSOR_PX, PALETTE.highlight, 1).strokeRect(c.x - 3, c.y - 3, c.width + 6, c.height + 6);
    }
  }

  private move(dir: Point): void {
    this.armed = -1;
    if (this.tree.length > 0) {
      this.cursor = nearestInDirection(this.cursor, this.tree.map((n) => ({ x: n.col, y: n.row })), dir);
    }
  }

  up(): void {
    this.move({ x: 0, y: -1 });
  }

  down(): void {
    this.move({ x: 0, y: 1 });
  }

  left(): void {
    this.move({ x: -1, y: 0 });
  }

  right(): void {
    this.move({ x: 1, y: 0 });
  }

  confirm(): void {
    const node = this.tree[this.cursor];
    if (!node) {
      return;
    }
    if (nodeState(this.context.member, node, this.tree) === "unlocked") {
      // An upgrade is in force once unlocked, so confirming it does nothing more. A skill is equipped.
      if (node.kind === "skill") {
        this.context.skill = findSkill(node.skill);
      }
    } else {
      if (unlockNode(this.context.member, node.id, this.tree) && node.kind === "passive") {
        // A passive takes hold at once, so the Stats tab shows it. Max HP it adds raises current HP by the same, as a spent point does.
        const member = this.context.member;
        member.stats.hp += refreshPassives(member);
        this.context.clan = whelpClan(member);
      }
    }
  }

  click(x: number, y: number): boolean {
    const node = tabAt(x, y, this.rects);
    if (node < 0) {
      this.armed = -1;
      return false;
    }
    this.cursor = node;
    if (this.armed === node) {
      this.confirm();
    }
    this.armed = node;
    return true;
  }

  // The pointer entering a box moves the cursor there, and never confirms.
  hover(x: number, y: number): boolean {
    const node = tabAt(x, y, this.rects);
    if (node === this.hoverNode) {
      return false;
    }
    this.hoverNode = node;
    if (node < 0 || node === this.cursor) {
      return false;
    }
    this.cursor = node;
    this.armed = -1;
    return true;
  }

  cancel(): boolean {
    return false;
  }
}
