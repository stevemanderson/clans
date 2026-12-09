// Where the Skills tab draws a tree (Skill tree 02, REQ-TREE-7): a box per node in its row and column. Pure, so it is tested.
import type { TreeNode } from "../config/skill-trees";
import type { Rect } from "./menu";

export interface TreeLayout {
  // One box per node, in tree order, from the layout's own top left.
  rects: Rect[];
  width: number;
  height: number;
}

// The widest a box is, in text sizes: room for the longest skill name.
const BOX_MAX_EM = 9;

export function treeLayout(tree: readonly TreeNode[], maxWidth: number, fontPx: number): TreeLayout {
  if (tree.length === 0) {
    return { rects: [], width: 0, height: 0 };
  }
  // Empty columns to the left and right of the tree take no room.
  const firstCol = Math.min(...tree.map((n) => n.col));
  const cols = Math.max(...tree.map((n) => n.col)) - firstCol + 1;
  const rows = Math.max(...tree.map((n) => n.row));
  const gapX = Math.round(fontPx * 0.8);
  const gapY = Math.round(fontPx * 1.2);
  const boxW = Math.max(1, Math.min(Math.round(fontPx * BOX_MAX_EM), Math.floor((maxWidth - gapX * (cols - 1)) / cols)));
  const boxH = Math.round(fontPx * 2.2);
  const width = cols * boxW + (cols - 1) * gapX;
  // Centred in the room there is.
  const left = Math.max(0, Math.floor((maxWidth - width) / 2));
  const rects = tree.map((n) => ({ x: left + (n.col - firstCol) * (boxW + gapX), y: (n.row - 1) * (boxH + gapY), width: boxW, height: boxH }));
  return { rects, width: left + width, height: rows * boxH + (rows - 1) * gapY };
}
