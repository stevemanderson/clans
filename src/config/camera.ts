// Shared camera for same-screen multiplayer (PRD same-screen-multiplayer-02). No Phaser import.

// The zoom for a lone player: close in on the whelp. A whole number keeps the pixels crisp. Placeholder, tuned by eye.
export const CAMERA_PLAYER_ZOOM = 2;

// The smallest zoom the shared camera goes to when several whelps spread apart. Low enough that four whelps at opposite corners
// still fit on a phone. Placeholder until a playtest (PRD 02, open question).
export const CAMERA_MIN_ZOOM = 0.25;

// Empty margin kept around the living whelps, in world pixels, so none sits on the edge of the screen.
export const CAMERA_PAD_PX = 32;

// How quickly the zoom eases toward its target, per second. Higher is quicker. Placeholder, tuned by eye.
export const CAMERA_ZOOM_EASE_PER_SEC = 4;
