const GAME_WIDTH = 960;
const GAME_HEIGHT = 600;
const TOUCH_DIRECTIONS = new Set(["up", "down", "left", "right"]);

export class InputManager {
  constructor(canvas, handlers) {
    this.canvas = canvas;
    this.keys = new Set();
    this.touchMovement = new Set();
    this.movementState = { x: 0, y: 0 };
    this.pointer = { x: 480, y: 300 };
    this.aiming = false;
    this.touchOrigin = null;
    this.touchPointerId = null;
    this.touchDragged = false;
    this.handlers = handlers;
    this.eventTarget = window;
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handleWindowBlur = () => this.clear();
    this.handleContextMenu = (event) => event.preventDefault();
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handlePointerCancel = this.handlePointerCancel.bind(this);
    this.handleWheel = this.handleWheel.bind(this);

    this.eventTarget.addEventListener("keydown", this.handleKeyDown);
    this.eventTarget.addEventListener("keyup", this.handleKeyUp);
    this.eventTarget.addEventListener("blur", this.handleWindowBlur);
    canvas.addEventListener("pointermove", this.handlePointerMove);
    canvas.addEventListener("pointerdown", this.handlePointerDown);
    canvas.addEventListener("pointerup", this.handlePointerUp);
    canvas.addEventListener("pointercancel", this.handlePointerCancel);
    canvas.addEventListener("wheel", this.handleWheel, { passive: false });
    canvas.addEventListener("contextmenu", this.handleContextMenu);
  }

  handleKeyDown(event) {
    this.handlers.onGesture();
    if (this.handlers.onMenuKey(event)) {
      event.preventDefault();
      return;
    }

    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      event.preventDefault();
    }
    if (key === "r" && !event.repeat) this.handlers.onRestart();
    if (key === "escape" && !event.repeat) this.handlers.onPause();
    this.keys.add(key);
  }

  handleKeyUp(event) {
    this.keys.delete(event.key.toLowerCase());
  }

  setTouchMovement(direction, pressed) {
    if (!TOUCH_DIRECTIONS.has(direction)) {
      throw new RangeError(`Unsupported touch movement direction: ${direction}`);
    }
    if (pressed) this.touchMovement.add(direction);
    else this.touchMovement.delete(direction);
  }

  clear() {
    this.keys.clear();
    this.touchMovement.clear();
    this.aiming = false;
    this.touchOrigin = null;
    this.touchPointerId = null;
    this.touchDragged = false;
  }

  dispose() {
    this.eventTarget.removeEventListener("keydown", this.handleKeyDown);
    this.eventTarget.removeEventListener("keyup", this.handleKeyUp);
    this.eventTarget.removeEventListener("blur", this.handleWindowBlur);
    this.canvas.removeEventListener("pointermove", this.handlePointerMove);
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
    this.canvas.removeEventListener("pointerup", this.handlePointerUp);
    this.canvas.removeEventListener("pointercancel", this.handlePointerCancel);
    this.canvas.removeEventListener("wheel", this.handleWheel);
    this.canvas.removeEventListener("contextmenu", this.handleContextMenu);
    this.clear();
  }

  updatePointer(event) {
    const bounds = this.canvas.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return;
    this.pointer.x = Math.max(0, Math.min(
      GAME_WIDTH,
      (event.clientX - bounds.left) * (GAME_WIDTH / bounds.width)
    ));
    this.pointer.y = Math.max(0, Math.min(
      GAME_HEIGHT,
      (event.clientY - bounds.top) * (GAME_HEIGHT / bounds.height)
    ));
  }

  handlePointerMove(event) {
    if (event.pointerType === "touch" && event.pointerId !== this.touchPointerId) return;
    this.updatePointer(event);
    if (this.touchOrigin && event.pointerType === "touch") {
      const distance = Math.hypot(
        this.pointer.x - this.touchOrigin.x,
        this.pointer.y - this.touchOrigin.y
      );
      if (distance > 10) {
        this.touchDragged = true;
        this.aiming = true;
      }
    }
  }

  handlePointerDown(event) {
    if (event.pointerType === "touch" && this.touchPointerId !== null) return;
    this.updatePointer(event);
    this.handlers.onGesture();
    this.canvas.focus({ preventScroll: true });

    if (event.pointerType === "touch") {
      this.touchPointerId = event.pointerId;
      this.touchOrigin = { x: this.pointer.x, y: this.pointer.y };
      this.touchDragged = false;
      this.canvas.setPointerCapture(event.pointerId);
      return;
    }
    if (event.button === 0) this.handlers.onPointerClick(this.pointer);
    if (event.button === 2) {
      this.aiming = true;
      this.canvas.setPointerCapture(event.pointerId);
    }
  }

  handlePointerUp(event) {
    if (event.pointerType === "touch") {
      if (event.pointerId !== this.touchPointerId || !this.touchOrigin) return;
      this.updatePointer(event);
      if (!this.touchDragged) this.handlers.onPointerClick(this.pointer);
      this.aiming = false;
      this.touchOrigin = null;
      this.touchPointerId = null;
      this.touchDragged = false;
      if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
      return;
    }
    if (event.button === 2) {
      this.aiming = false;
      if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
    }
  }

  handlePointerCancel(event) {
    if (event.pointerType === "touch") {
      if (event.pointerId !== this.touchPointerId) return;
      this.aiming = false;
      this.touchOrigin = null;
      this.touchPointerId = null;
      this.touchDragged = false;
      return;
    }
    if (event.button === 2) this.aiming = false;
  }

  handleWheel(event) {
    event.preventDefault();
    this.handlers.onAdjustRadius(event.deltaY < 0 ? 4 : -4);
  }

  get movementInput() {
    const x = Number(this.keys.has("d") || this.keys.has("arrowright") || this.touchMovement.has("right")) -
      Number(this.keys.has("a") || this.keys.has("arrowleft") || this.touchMovement.has("left"));
    const y = Number(this.keys.has("s") || this.keys.has("arrowdown") || this.touchMovement.has("down")) -
      Number(this.keys.has("w") || this.keys.has("arrowup") || this.touchMovement.has("up"));
    const length = Math.hypot(x, y) || 1;
    this.movementState.x = x / length;
    this.movementState.y = y / length;
    return this.movementState;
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
