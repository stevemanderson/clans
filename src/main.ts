import Phaser from "phaser";
import { AcademyScene } from "./scenes/AcademyScene";
import { RemoteScene } from "./scenes/RemoteScene";
import { StartScene } from "./scenes/StartScene";
import { ModeScene } from "./scenes/ModeScene";
import { HostScene } from "./scenes/HostScene";
import { JoinScene } from "./scenes/JoinScene";
import { LobbyScene } from "./scenes/LobbyScene";
import { startTouchControls } from "./input/TouchControls";
import { CSS, FONT_FAMILY } from "./config/theme";
import { loadGearSheets } from "./art/loadGearSheets";
import { loadWhelpSheets } from "./art/loadWhelpSheets";
import { loadPropArt } from "./art/loadPropArt";
import { loadGroundArt } from "./art/loadGroundArt";
import { loadMonsterSheets } from "./art/loadMonsterSheets";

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
    scene: [ModeScene, HostScene, JoinScene, StartScene, LobbyScene, AcademyScene, RemoteScene],
  });
}

// The whelp's sheets load before the first scene (Whelp art 01, REQ-WA-2). A missing or wrong one stops the game and says which.
async function start(): Promise<void> {
  await loadFont();
  try {
    await Promise.all([loadWhelpSheets(import.meta.env.BASE_URL), loadMonsterSheets(import.meta.env.BASE_URL), loadGearSheets(import.meta.env.BASE_URL), loadPropArt(import.meta.env.BASE_URL), loadGroundArt(import.meta.env.BASE_URL)]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const box = document.getElementById("game") ?? document.body;
    box.textContent = message;
    box.style.cssText += "color:#ffb4b4;font:16px monospace;padding:16px;white-space:pre-wrap;";
    throw error;
  }
  startGame();
}

void start();
