import Phaser from "phaser";
import { AcademyScene } from "./scenes/AcademyScene";
import { StartScene } from "./scenes/StartScene";
import { LobbyScene } from "./scenes/LobbyScene";
import { startTouchControls } from "./input/TouchControls";
import { CSS, FONT_FAMILY } from "./config/theme";

// The on-screen controls exist before the first scene, so the touch device is there from the lobby on (mobile-touch-controls REQ-2).
startTouchControls();

// The pixel font loads before the first scene, so no screen draws in the fallback (UI theme 01, REQ-1). A failed or slow load
// (one second at most) starts the game in monospace.
async function loadFont(): Promise<void> {
  try {
    await Promise.race([document.fonts.load(`16px ${FONT_FAMILY}`), new Promise((resolve) => setTimeout(resolve, 1000))]);
  } catch {
    // The fallback is in the font stack.
  }
}

function startGame(): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game",
    backgroundColor: CSS.backdrop,
    pixelArt: true,
    input: {
      gamepad: true, // PRD 03: Phaser reads connected gamepads; InputActions turns them into named actions.
    },
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [StartScene, LobbyScene, AcademyScene],
  });
}

void loadFont().then(startGame);
