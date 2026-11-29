import Phaser from "phaser";
import { AcademyScene } from "./scenes/AcademyScene";
import { LobbyScene } from "./scenes/LobbyScene";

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
  scene: [LobbyScene, AcademyScene],
});

export default game;
