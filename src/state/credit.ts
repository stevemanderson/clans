// Kill credit within one frame (same-screen-multiplayer-03, REQ-32). Pure functions with no Phaser import, so they can be checked without a renderer.

export interface FrameHit<T> {
  // Index of the creature that was hit.
  creature: number;
  // Whoever landed the hit.
  by: T;
}

// When several whelps hit the same creature in one frame, the one whose hit came first in frame order gets the credit (a fixed rule, not random).
// `hits` must be in frame order. Returns the credited hitter for each creature hit this frame.
export function firstHitPerCreature<T>(hits: readonly FrameHit<T>[]): Map<number, T> {
  const credited = new Map<number, T>();
  for (const hit of hits) {
    if (!credited.has(hit.creature)) {
      credited.set(hit.creature, hit.by);
    }
  }
  return credited;
}
