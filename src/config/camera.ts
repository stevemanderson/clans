// Shared camera for same-screen multiplayer (PRD same-screen-multiplayer-02). No Phaser import.

// The smallest zoom the shared camera goes to when the whelps spread apart. Placeholder until a playtest with four whelps (PRD 02, open question).
export const CAMERA_MIN_ZOOM = 0.5;

// Empty margin kept around the living whelps, in world pixels, so none sits on the edge of the screen.
export const CAMERA_PAD_PX = 32;

// How quickly the zoom eases toward its target, per second. Higher is quicker. Placeholder, tuned by eye.
export const CAMERA_ZOOM_EASE_PER_SEC = 4;
