import Phaser from "phaser";
import { AcademyScene } from "./scenes/AcademyScene";
import { StartScene } from "./scenes/StartScene";
import { LobbyScene } from "./scenes/LobbyScene";
import { startTouchControls } from "./input/TouchControls";

// The on-screen controls exist before the first scene, so the touch device is there from the lobby on (mobile-touch-controls REQ-2).
startTouchControls();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: "#0b0d12",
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

export default game;
