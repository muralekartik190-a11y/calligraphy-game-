import { Aperture } from "./Aperture.js";
import { ComboSystem } from "./ComboSystem.js";
import { FocusSystem } from "./FocusSystem.js";
import { InputManager } from "./InputManager.js";
import { LevelManager } from "./LevelManager.js";
import { Player } from "./Player.js";
import { Renderer } from "./Renderer.js";
import { ScoringSystem } from "./ScoringSystem.js";
import { TargetManager } from "./TargetManager.js";
import { Timer } from "./Timer.js";
import { VisualEffects } from "./VisualEffects.js";

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    if (!this.ctx) throw new Error("Canvas 2D rendering is unavailable.");
    this.player = new Player();
    this.aperture = new Aperture();
    this.timer = new Timer(75, 120);
    this.combo = new ComboSystem();
    this.level = new LevelManager();
    this.targets = new TargetManager(this.level);
    this.focusSystem = new FocusSystem();
    this.scoring = new ScoringSystem();
    this.effects = new VisualEffects();
    this.renderer = new Renderer(this.ctx);
    const focusResult = this.focusSystem.evaluate(this.player, this.aperture, this.targets.targets);
    this.state = {
      paused: false,
      gameOver: false,
      score: 0,
      feedback: {
        aligned: focusResult.valid,
        classification: focusResult.classification,
        text: this.focusSystem.describe(focusResult)
      },
      focusResult,
      player: this.player,
      aperture: this.aperture,
      targets: this.targets,
      timer: this.timer,
      combo: this.combo,
      level: this.level,
      scoring: this.scoring,
      effects: this.effects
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
    this.targets.update(dt, this.level);
    this.timer.update(dt, true);
    this.effects.update(dt);

    if (this.timer.expired) {
      this.state.gameOver = true;
      this.combo.miss();
      return;
    }

    this.refreshFocus();
    if (this.input.capturePressed && !this.captureLatch) this.capture();
    this.captureLatch = this.input.capturePressed;
  }

  refreshFocus() {
    const result = this.focusSystem.evaluate(this.player, this.aperture, this.targets.targets);
    this.state.focusResult = result;
    this.state.feedback = {
      aligned: result.valid,
      classification: result.classification,
      text: this.focusSystem.describe(result)
    };
  }

  capture() {
    if (this.state.paused || this.state.gameOver || this.level.complete || this.timer.expired) return;
    const result = this.focusSystem.evaluate(this.player, this.aperture, this.targets.targets);
    this.state.focusResult = result;
    if (!result.valid) {
      this.scoring.penalize(result.classification);
      this.state.score = this.scoring.total;
      this.combo.miss();
      this.state.feedback = {
        aligned: false,
        classification: result.classification,
        text: result.classification === "blurry" ? "BLURRY CAPTURE · FOCUS MISSED" : "MISSED · ALIGN THE SILHOUETTE"
      };
      return;
    }

    const multiplier = this.combo.hit();
    const reward = this.scoring.award(result.classification, this.level.level, multiplier);
    const timeReward = result.classification === "perfect" ? 5 : 2;
    const secondsAdded = this.timer.extend(timeReward);
    this.state.score = this.scoring.total;
    this.aperture.flash();
    this.effects.capture(
      result.target,
      reward.points,
      result.classification,
      this.combo.count,
      multiplier,
      secondsAdded
    );

    this.targets.despawn(result.target.id);
    const levelChanged = this.level.capture();
    if (this.level.complete) {
      this.state.feedback = { aligned: true, classification: "perfect", text: "A COMPLETE STUDY" };
      return;
    }
    if (levelChanged) this.targets.syncLevel(this.level);
    else this.targets.fill(this.level);
    this.refreshFocus();
  }

  togglePause() {
    if (!this.state.gameOver && !this.level.complete) this.state.paused = !this.state.paused;
  }

  restart() {
    this.player.reset();
    this.aperture.reset();
    this.timer.reset(75, 120);
    this.combo.reset();
    this.scoring.reset();
    this.effects.reset();
    this.level.reset();
    this.targets.reset(this.level);
    this.state.paused = false;
    this.state.gameOver = false;
    this.state.score = 0;
    this.state.feedback = { aligned: false, classification: "missed", text: "ALIGN THE SILHOUETTE" };
    this.state.focusResult = this.focusSystem.evaluate(this.player, this.aperture, this.targets.targets);
    this.captureLatch = false;
  }

  get renderState() {
    return { ...this.state };
  }
}
