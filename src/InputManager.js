const GAME_WIDTH = 960;
const GAME_HEIGHT = 600;
const TOUCH_DIRECTIONS = new Set(["up", "down", "left", "right"]);

export class InputManager {
  constructor(canvas, handlers) {
    this.canvas = canvas;
    this.keys = new Set();
    this.touchMovement = new Set();
    this.gamepad = null;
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

  pollGamepad() {
    const pads = this.eventTarget.navigator?.getGamepads?.();
    this.gamepad = pads ? Array.from(pads).find((pad) => pad?.connected !== false) || null : null;
  }

  gamepadButtonPressed(index) {
    return Boolean(this.gamepad?.buttons[index]?.pressed);
  }

  gamepadAxis(index) {
    const axis = this.gamepad?.axes[index];
    return Number.isFinite(axis) ? axis : 0;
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
    const keyboardX = Number(this.keys.has("d") || this.keys.has("arrowright") || this.touchMovement.has("right")) -
      Number(this.keys.has("a") || this.keys.has("arrowleft") || this.touchMovement.has("left"));
    const keyboardY = Number(this.keys.has("s") || this.keys.has("arrowdown") || this.touchMovement.has("down")) -
      Number(this.keys.has("w") || this.keys.has("arrowup") || this.touchMovement.has("up"));
    const axisX = this.gamepadAxis(0);
    const axisY = this.gamepadAxis(1);
    const gamepadX = Math.abs(axisX) >= 0.18
      ? axisX
      : Number(this.gamepadButtonPressed(15)) - Number(this.gamepadButtonPressed(14));
    const gamepadY = Math.abs(axisY) >= 0.18
      ? axisY
      : Number(this.gamepadButtonPressed(13)) - Number(this.gamepadButtonPressed(12));
    const x = keyboardX + gamepadX;
    const y = keyboardY + gamepadY;
    const length = Math.hypot(x, y);
    const scale = length > 1 ? 1 / length : 1;
    this.movementState.x = x * scale;
    this.movementState.y = y * scale;
    return this.movementState;
  }

  get focusInput() {
    return Math.max(-1, Math.min(
      1,
      Number(this.keys.has("e")) - Number(this.keys.has("q")) +
        Number(this.gamepadButtonPressed(5)) - Number(this.gamepadButtonPressed(4))
    ));
  }

  get radiusInput() {
    return Math.max(-1, Math.min(
      1,
      Number(this.keys.has("=") || this.keys.has("+")) -
        Number(this.keys.has("-") || this.keys.has("_")) +
        Number(this.gamepadButtonPressed(7)) - Number(this.gamepadButtonPressed(6))
    ));
  }

  get capturePressed() {
    return this.keys.has(" ") || this.gamepadButtonPressed(0);
  }

  get pausePressed() {
    return this.gamepadButtonPressed(9);
  }

  get movement() {
    return this.movementInput;
  }
}
