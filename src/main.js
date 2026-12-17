import { Game } from "./Game.js";

const canvas = document.querySelector("#game-canvas");
const touchControls = document.querySelector("#touch-controls");
const statusElement = document.querySelector("#game-status");

if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("The game canvas could not be found.");
}

const game = new Game(canvas, { touchControls, statusElement });
if (touchControls) {
  touchControls.addEventListener("click", (event) => {
    const button = event.target.closest("[data-touch-action]");
    if (button) game.handleTouchAction(button.dataset.touchAction);
  });
  touchControls.addEventListener("pointerdown", (event) => {
    const button = event.target.closest("[data-touch-movement]");
    if (!button) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    game.handleTouchMovement(button.dataset.touchMovement, true);
  });
  const releaseMovement = (event) => {
    const button = event.target.closest("[data-touch-movement]");
    if (button) game.handleTouchMovement(button.dataset.touchMovement, false);
  };
  touchControls.addEventListener("pointerup", releaseMovement);
  touchControls.addEventListener("pointercancel", releaseMovement);
  touchControls.addEventListener("lostpointercapture", releaseMovement);
}
game.start();
