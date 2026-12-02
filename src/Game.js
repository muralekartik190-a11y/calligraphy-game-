import { Aperture } from "./Aperture.js";
import { ComboSystem } from "./ComboSystem.js";
import { FocusSystem } from "./FocusSystem.js";
import { InputManager } from "./InputManager.js";
import { InkSpillSystem } from "./InkSpillSystem.js";
import { LevelManager } from "./LevelManager.js";
import { Player } from "./Player.js";
import { Renderer } from "./Renderer.js";
import { ScoringSystem } from "./ScoringSystem.js";
import { TargetManager } from "./TargetManager.js";
import { Timer } from "./Timer.js";
import { TutorialSystem } from "./TutorialSystem.js";
import { VisualEffects } from "./VisualEffects.js";

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    if (!this.ctx) throw new Error("Canvas 2D rendering is unavailable.");
    this.player = new Player();
    this.aperture = new Aperture();
    this.level = new LevelManager();
    this.timer = new Timer(this.level.difficulty.timeLimit, this.level.difficulty.maxTime);
    this.combo = new ComboSystem();
    this.targets = new TargetManager(this.level);
    this.focusSystem = new FocusSystem();
    this.scoring = new ScoringSystem();
    this.effects = new VisualEffects();
    this.hazards = new InkSpillSystem();
    this.hazards.update(0, this.level);
    this.tutorialSystem = new TutorialSystem();
    this.renderer = new Renderer(this.ctx);
    const rawFocusResult = this.focusSystem.evaluate(
      this.player,
      this.aperture,
      this.targets.targets,
      this.hazards.activeSpills
    );
    const focusResult = this.withCapturePermission(rawFocusResult);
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
      tutorial: this.tutorialSystem.getMessage(this.level, focusResult),
      player: this.player,
      aperture: this.aperture,
      targets: this.targets,
      timer: this.timer,
      combo: this.combo,
      level: this.level,
      scoring: this.scoring,
      effects: this.effects,
      hazards: this.hazards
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

    this.hazards.update(dt, this.level);
    this.aperture.adjustRadius(this.input.radiusInput * dt * 28);
    this.aperture.adjustFocus(this.input.focusInput * dt * 0.55);
    this.aperture.update(dt);
    if (this.input.aiming) this.player.setAim(this.input.pointer);
    else this.player.setAim(null);
    this.player.update(dt, { movement: this.input.movement }, this.hazards.activeSpills);
    this.targets.update(dt, this.level);
    this.timer.update(dt, true);
    this.effects.update(dt);

    if (this.timer.expired) {
      this.state.gameOver = true;
      this.combo.miss();
      return;
    }

    this.refreshFocus();
    if (this.player.blockedByInk) {
      this.state.feedback = {
        ...this.state.feedback,
        aligned: false,
        text: "INK SPILL BLOCKS YOUR ROUTE"
      };
    }
    if (this.input.capturePressed && !this.captureLatch) this.capture();
    this.captureLatch = this.input.capturePressed;
  }

  refreshFocus() {
    const result = this.withCapturePermission(this.focusSystem.evaluate(
      this.player,
      this.aperture,
      this.targets.targets,
      this.hazards.activeSpills
    ));
    this.state.focusResult = result;
    this.state.feedback = {
      aligned: result.valid && result.captureAllowed,
      classification: result.valid && !result.captureAllowed ? "missed" : result.classification,
      text: result.valid && !result.captureAllowed
        ? `ALTERNATE TARGET · CAPTURE ${this.level.requiredLaneLabel} LANE`
        : this.focusSystem.describe(result)
    };
    this.state.tutorial = this.tutorialSystem.getMessage(this.level, result);
  }

  capture() {
    if (this.state.paused || this.state.gameOver || this.level.complete || this.timer.expired) return;
    const result = this.withCapturePermission(this.focusSystem.evaluate(
      this.player,
      this.aperture,
      this.targets.targets,
      this.hazards.activeSpills
    ));
    this.state.focusResult = result;
    if (!result.valid) {
      this.rejectCapture(
        result.classification,
        result.reason === "ink" ? "INK SPILL · ROUTE BLOCKED" :
          result.classification === "blurry" ? "BLURRY CAPTURE · FOCUS MISSED" : "MISSED · ALIGN THE SILHOUETTE"
      );
      return;
    }
    if (!result.captureAllowed) {
      this.rejectCapture("missed", `ALTERNATE TARGET · CAPTURE ${this.level.requiredLaneLabel} LANE`);
      return;
    }

    const comboReward = this.combo.capture(result.classification);
    const reward = this.scoring.award(result.classification, this.level.level, comboReward.multiplier);
    const secondsAdded = this.timer.extend(comboReward.timeBonus);
    this.state.score = this.scoring.total;
    this.aperture.flash();
    this.effects.capture(
      result.target,
      reward.points,
      result.classification,
      this.combo.count,
      comboReward.multiplier,
      secondsAdded
    );

    this.targets.despawn(result.target.id);
    const levelChanged = this.level.capture(result.target);
    if (this.level.complete) {
      this.state.feedback = { aligned: true, classification: "perfect", text: "A COMPLETE STUDY" };
      return;
    }
    if (levelChanged) {
      this.targets.syncLevel(this.level);
      this.timer.configureLevel(this.level.difficulty.timeLimit, this.level.difficulty.maxTime);
      this.hazards.update(0, this.level);
    }
    else this.targets.fill(this.level);
    this.refreshFocus();
  }

  rejectCapture(classification, message) {
    this.scoring.penalize(classification);
    this.state.score = this.scoring.total;
    this.combo.miss();
    this.state.feedback = { aligned: false, classification, text: message };
  }

  withCapturePermission(result) {
    return { ...result, captureAllowed: this.level.acceptsTarget(result.target) };
  }

  togglePause() {
    if (!this.state.gameOver && !this.level.complete) this.state.paused = !this.state.paused;
  }

  restart() {
    this.player.reset();
    this.aperture.reset();
    this.level.reset();
    this.timer.reset(this.level.difficulty.timeLimit, this.level.difficulty.maxTime);
    this.combo.reset();
    this.scoring.reset();
    this.effects.reset();
    this.targets.reset(this.level);
    this.hazards.reset(this.level.level);
    this.hazards.update(0, this.level);
    this.state.paused = false;
    this.state.gameOver = false;
    this.state.score = 0;
    this.state.feedback = { aligned: false, classification: "missed", text: "ALIGN THE SILHOUETTE" };
    this.state.focusResult = this.withCapturePermission(this.focusSystem.evaluate(
      this.player,
      this.aperture,
      this.targets.targets,
      this.hazards.activeSpills
    ));
    this.state.tutorial = this.tutorialSystem.getMessage(this.level, this.state.focusResult);
    this.captureLatch = false;
  }

  get renderState() {
    return { ...this.state };
  }
}
