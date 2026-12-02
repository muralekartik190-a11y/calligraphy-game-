export class InputManager {
  constructor(canvas, onCapture, onRestart, onPause) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pointer = { x: 480, y: 300 };
    this.aiming = false;
    this.onCapture = onCapture;
    this.onRestart = onRestart;
    this.onPause = onPause;
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handleWheel = this.handleWheel.bind(this);

    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.aiming = false;
    });
    canvas.addEventListener("pointermove", this.handlePointerMove);
    canvas.addEventListener("pointerdown", this.handlePointerDown);
    canvas.addEventListener("pointerup", this.handlePointerUp);
    canvas.addEventListener("pointercancel", this.handlePointerUp);
    canvas.addEventListener("wheel", this.handleWheel, { passive: false });
    canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  handleKeyDown(event) {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      event.preventDefault();
    }
    if (key === "r" && !event.repeat) this.onRestart();
    if (key === "escape" && !event.repeat) this.onPause();
    this.keys.add(key);
  }

  handleKeyUp(event) {
    this.keys.delete(event.key.toLowerCase());
  }

  handlePointerMove(event) {
    const bounds = this.canvas.getBoundingClientRect();
    this.pointer = {
      x: (event.clientX - bounds.left) * (this.canvas.width / bounds.width),
      y: (event.clientY - bounds.top) * (this.canvas.height / bounds.height)
    };
  }

  handlePointerDown(event) {
    this.canvas.focus({ preventScroll: true });
    if (event.button === 0) this.onCapture();
    if (event.button === 2) {
      this.aiming = true;
      this.canvas.setPointerCapture(event.pointerId);
    }
  }

  handlePointerUp(event) {
    if (event.button === 2) {
      this.aiming = false;
      if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
    }
  }

  handleWheel(event) {
    event.preventDefault();
    this.adjustRadius(event.deltaY < 0 ? 4 : -4);
  }

  adjustRadius(amount) {
    if (this.onAdjustRadius) this.onAdjustRadius(amount);
  }

  get movementInput() {
    const x = Number(this.keys.has("d") || this.keys.has("arrowright")) -
      Number(this.keys.has("a") || this.keys.has("arrowleft"));
    const y = Number(this.keys.has("s") || this.keys.has("arrowdown")) -
      Number(this.keys.has("w") || this.keys.has("arrowup"));
    const length = Math.hypot(x, y) || 1;
    return { x: x / length, y: y / length };
  }

  get focusInput() {
    return Number(this.keys.has("e")) - Number(this.keys.has("q"));
  }

  get radiusInput() {
    return Number(this.keys.has("=") || this.keys.has("+")) -
      Number(this.keys.has("-") || this.keys.has("_"));
  }

  get capturePressed() {
    return this.keys.has(" ");
  }

  get movement() {
    return this.movementInput;
  }
}
