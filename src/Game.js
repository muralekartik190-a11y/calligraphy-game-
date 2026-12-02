import { Aperture } from "./Aperture.js";
import { Collision } from "./Collision.js";
import { ComboSystem } from "./ComboSystem.js";
import { InputManager } from "./InputManager.js";
import { LevelManager } from "./LevelManager.js";
import { Player } from "./Player.js";
import { Renderer } from "./Renderer.js";
import { Target } from "./Target.js";
import { Timer } from "./Timer.js";

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    if (!this.ctx) throw new Error("Canvas 2D rendering is unavailable.");
    this.player = new Player();
    this.aperture = new Aperture();
    this.target = new Target();
    this.timer = new Timer(75);
    this.combo = new ComboSystem();
    this.level = new LevelManager();
    this.renderer = new Renderer(this.ctx);
    this.state = {
      paused: false,
      gameOver: false,
      score: 0,
      feedback: { aligned: false, text: "ALIGN THE STROKE" },
      player: this.player,
      aperture: this.aperture,
      target: this.target,
      timer: this.timer,
      combo: this.combo,
      level: this.level
    };
    this.input = new InputManager(
      canvas,
      () => this.capture(),
      () => this.restart(),
      () => this.togglePause()
    );
    this.input.onAdjustRadius = (amount) => this.aperture.adjustRadius(amount);
    this.previousTime = 0;
    this.captureLatch = false;
    this.frame = this.frame.bind(this);
  }

  start() {
    requestAnimationFrame(this.frame);
  }

  frame(timestamp) {
    const dt = this.previousTime === 0 ? 0 : Math.min((timestamp - this.previousTime) / 1000, 0.05);
    this.previousTime = timestamp;
    this.update(dt);
    this.renderer.render(this.renderState, dt);
    requestAnimationFrame(this.frame);
  }

  update(dt) {
    if (this.state.paused || this.state.gameOver || this.level.complete) return;

    this.aperture.adjustRadius(this.input.radiusInput * dt * 28);
    this.aperture.adjustFocus(this.input.focusInput * dt * 0.55);
    this.aperture.update(dt);
    if (this.input.aiming) this.player.setAim(this.input.pointer);
    else this.player.setAim(null);
    this.player.update(dt, { movement: this.input.movement });
    this.target.update(dt, this.level);
    this.timer.update(dt, true);

    const result = Collision.evaluate(this.player, this.aperture, this.target);
    this.state.feedback.aligned = result.aligned;
    this.state.feedback.text = result.aligned ? "FOCUS LOCKED · CAPTURE READY" :
      result.fits ? "IRIS FITS · REFINE FOCUS" :
        result.focusDelta <= 0.16 ? "FOCUS SET · CLOSE THE IRIS" : "ALIGN THE STROKE";

    if (this.input.capturePressed && !this.captureLatch) this.capture();
    this.captureLatch = this.input.capturePressed;
    if (this.timer.expired) {
      this.state.gameOver = true;
      this.combo.miss();
    }
  }

  capture() {
    if (this.state.paused || this.state.gameOver || this.level.complete) return;
    const result = Collision.evaluate(this.player, this.aperture, this.target);
    if (!result.aligned) {
      this.combo.miss();
      this.state.feedback.text = result.fits ? "FOCUS MISSED · TRY AGAIN" : "TARGET OUTSIDE THE IRIS";
      return;
    }
    const multiplier = this.combo.hit();
    this.state.score += 100 * multiplier;
    this.aperture.flash();
    const levelChanged = this.level.capture();
    if (levelChanged && this.level.complete) {
      this.state.feedback.text = "A COMPLETE STUDY";
      return;
    }
    if (levelChanged) this.target.configure(this.level);
    else this.target.respawn(this.level);
  }

  togglePause() {
    if (!this.state.gameOver && !this.level.complete) this.state.paused = !this.state.paused;
  }

  restart() {
    this.player.reset();
    this.aperture.reset();
    this.target = new Target();
    this.state.target = this.target;
    this.timer.reset(75);
    this.combo.reset();
    this.level.reset();
    this.state.paused = false;
    this.state.gameOver = false;
    this.state.score = 0;
    this.state.feedback = { aligned: false, text: "ALIGN THE STROKE" };
    this.captureLatch = false;
  }

  get renderState() {
    return {
      ...this.state,
    };
  }
}
