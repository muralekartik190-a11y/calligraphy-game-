import { Aperture } from "./Aperture.js";
import { AudioSystem } from "./AudioSystem.js";
import { ComboSystem } from "./ComboSystem.js";
import { FocusSystem } from "./FocusSystem.js";
import { GAME_MODES, MENU_MODES } from "./GameModes.js";
import { InputManager } from "./InputManager.js";
import { InkSpillSystem } from "./InkSpillSystem.js";
import { LevelManager } from "./LevelManager.js";
import { MenuSystem } from "./MenuSystem.js";
import { Player } from "./Player.js";
import { getBrowserStorage, ProgressStore } from "./ProgressStore.js";
import { Renderer } from "./Renderer.js";
import { ScoringSystem } from "./ScoringSystem.js";
import { TargetManager } from "./TargetManager.js";
import { Timer } from "./Timer.js";
import { TutorialSystem } from "./TutorialSystem.js";
import { VisualEffects } from "./VisualEffects.js";

const GAME_WIDTH = 960;
const GAME_HEIGHT = 600;

export class Game {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    if (!this.ctx) throw new Error("Canvas 2D rendering is unavailable.");
    this.resizeCanvas();
    this.resizeHandler = () => this.resizeCanvas();
    window.addEventListener("resize", this.resizeHandler);
    this.visibilityHandler = () => this.handleVisibilityChange();
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this.visibilityHandler);
    }

    this.player = new Player();
    this.aperture = new Aperture();
    this.level = new LevelManager();
    this.timer = new Timer(this.level.difficulty.timeLimit, this.level.difficulty.maxTime);
    this.combo = new ComboSystem();
    this.targets = new TargetManager(this.level);
    this.focusSystem = new FocusSystem();
    this.scoring = new ScoringSystem();
    this.progress = new ProgressStore(options.storage ?? getBrowserStorage());
    this.effects = new VisualEffects();
    this.hazards = new InkSpillSystem();
    this.hazards.update(0, this.level);
    this.tutorialSystem = new TutorialSystem();
    this.menu = new MenuSystem();
    this.audio = new AudioSystem(this.progress.settings);
    this.touchControls = options.touchControls || null;
    this.statusElement = options.statusElement || null;
    this.touchEnabled = Boolean(
      window.matchMedia?.("(any-pointer: coarse)").matches || "ontouchstart" in window
    );
    this.motionPreference = window.matchMedia?.("(prefers-reduced-motion: reduce)") || null;
    this.reducedMotion = Boolean(this.motionPreference?.matches);
    this.renderer = new Renderer(this.ctx, this.menu, { reducedMotion: this.reducedMotion });
    this.motionPreferenceHandler = (event) => {
      this.reducedMotion = event.matches;
      this.renderer.reducedMotion = this.reducedMotion;
      this.effects.reducedMotion = this.reducedMotion;
    };
    this.motionPreference?.addEventListener?.("change", this.motionPreferenceHandler);
    this.effects.reducedMotion = this.reducedMotion;
    const focusResult = this.withCapturePermission(this.focusSystem.evaluate(
      this.player,
      this.aperture,
      this.targets.targets,
      this.hazards.activeSpills
    ));
    this.state = {
      mode: GAME_MODES.MENU,
      selectedLevel: 1,
      score: 0,
      highScore: this.progress.highScore,
      completedLevels: [...this.progress.completedLevels],
      feedback: {
        aligned: false,
        classification: focusResult.classification,
        text: this.focusSystem.describe(focusResult)
      },
      focusResult,
      tutorial: this.tutorialSystem.getMessage(this.level, focusResult),
      pointer: { x: 480, y: 300 },
      player: this.player,
      aperture: this.aperture,
      targets: this.targets,
      timer: this.timer,
      combo: this.combo,
      level: this.level,
      scoring: this.scoring,
      effects: this.effects,
      hazards: this.hazards,
      audio: this.audio,
      gamepadConnected: false,
      touchEnabled: this.touchEnabled
    };
    this.input = new InputManager(canvas, {
      onPointerClick: (point) => this.handlePointerClick(point),
      onRestart: () => this.restart(),
      onPause: () => this.handleEscape(),
      onMenuKey: (event) => this.handleMenuKey(event),
      onGesture: () => this.audio.unlock(),
      onAdjustRadius: (amount) => {
        this.aperture.adjustRadius(amount);
        this.audio.play("focus");
      }
    });
    this.previousTime = null;
    this.gameTime = 0;
    this.lastMoveSound = -Infinity;
    this.lastFocusSound = -Infinity;
    this.lastHazardMessage = this.hazards.warning;
    this.lastAnnouncedHazard = this.hazards.warning;
    this.captureLatch = false;
    this.visibilityPaused = false;
    this.lastAnnouncedMode = null;
    this.lastAnnouncedSelection = null;
    this.lastAnnouncedCaptures = 0;
    this.lastAnnouncedMisses = 0;
    this.lastAnnouncedGamepadConnected = false;
    this.gamepadPauseLatch = false;
    this.gamepadMenuInput = { up: false, down: false, left: false, right: false, select: false };
    this.running = false;
    this.destroyed = false;
    this.frameRequest = null;
    this.frame = this.frame.bind(this);
  }

  resizeCanvas() {
    const ratio = Math.min(2, Math.max(0.75, window.devicePixelRatio || 1));
    const width = Math.round(GAME_WIDTH * ratio);
    const height = Math.round(GAME_HEIGHT * ratio);
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.pixelRatio = ratio;
  }

  start() {
    if (this.destroyed) throw new Error("Cannot start a destroyed game.");
    if (this.running) return;
    this.running = true;
    this.frameRequest = requestAnimationFrame(this.frame);
  }

  frame(timestamp) {
    if (!this.running) return;
    const elapsedTime = this.previousTime === null
      ? 0
      : Math.max(0, (timestamp - this.previousTime) / 1000);
    const dt = Math.min(elapsedTime, 0.05);
    this.previousTime = timestamp;
    this.update(dt, elapsedTime);
    this.state.pointer = this.input.pointer;
    this.updateTouchControls();
    this.announceStatus();
    this.renderer.render(this.state, dt);
    if (this.running) this.frameRequest = requestAnimationFrame(this.frame);
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    if (this.frameRequest !== null) cancelAnimationFrame(this.frameRequest);
    this.frameRequest = null;
    this.previousTime = null;
  }

  async destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stop();
    window.removeEventListener?.("resize", this.resizeHandler);
    if (typeof document !== "undefined") {
      document.removeEventListener?.("visibilitychange", this.visibilityHandler);
    }
    this.motionPreference?.removeEventListener?.("change", this.motionPreferenceHandler);
    this.input.dispose();
    await this.audio.close();
  }

  update(dt, elapsedTime = dt) {
    this.input.pollGamepad();
    this.state.gamepadConnected = Boolean(this.input.gamepad);
    const modeAtStart = this.state.mode;
    const pausePressed = this.input.pausePressed;
    if (pausePressed && !this.gamepadPauseLatch) this.handleEscape();
    this.gamepadPauseLatch = pausePressed;
    const axisX = this.input.gamepadAxis(0);
    const axisY = this.input.gamepadAxis(1);
    const menuInput = {
      up: this.input.gamepadButtonPressed(12) || axisY < -0.5,
      down: this.input.gamepadButtonPressed(13) || axisY > 0.5,
      left: this.input.gamepadButtonPressed(14) || axisX < -0.5,
      right: this.input.gamepadButtonPressed(15) || axisX > 0.5,
      select: this.input.gamepadButtonPressed(0)
    };
    if (this.state.mode === modeAtStart && MENU_MODES.has(modeAtStart)) {
      let direction = 0;
      if (
        menuInput.up && !this.gamepadMenuInput.up ||
        menuInput.left && !this.gamepadMenuInput.left
      ) direction = -1;
      else if (
        menuInput.down && !this.gamepadMenuInput.down ||
        menuInput.right && !this.gamepadMenuInput.right
      ) direction = 1;
      if (direction) this.menu.moveSelection(this.state.mode, direction);
      if (menuInput.select && !this.gamepadMenuInput.select) {
        const selectedButton = this.menu.selectedButton(this.state.mode);
        if (selectedButton) this.handleMenuAction(selectedButton.id);
      }
    }
    this.gamepadMenuInput = menuInput;
    if (this.state.mode !== GAME_MODES.PLAYING) return;
    this.gameTime += dt;
    this.hazards.update(dt, this.level);
    if (this.hazards.warning !== this.lastHazardMessage) {
      if (this.hazards.phaseName !== "clear") this.audio.play("hazard");
      this.lastHazardMessage = this.hazards.warning;
    }

    const focusInput = this.input.focusInput;
    const radiusInput = this.input.radiusInput;
    this.aperture.adjustRadius(radiusInput * dt * 28);
    this.aperture.adjustFocus(focusInput * dt * 0.55);
    if ((focusInput || radiusInput) && this.gameTime - this.lastFocusSound > 0.16) {
      this.audio.play("focus");
      this.lastFocusSound = this.gameTime;
    }
    this.aperture.update(dt);

    const movement = this.input.movement;
    if ((movement.x || movement.y) && this.gameTime - this.lastMoveSound > 0.3) {
      this.audio.play("move");
      this.lastMoveSound = this.gameTime;
    }
    this.player.setAim(this.input.aiming ? this.input.pointer : null);
    this.player.update(dt, { movement }, this.hazards.activeSpills);
    this.targets.update(dt, this.level);
    this.timer.update(elapsedTime, true);
    this.effects.update(dt);

    if (this.timer.expired) {
      this.combo.miss();
      this.state.mode = GAME_MODES.GAME_OVER;
      this.audio.play("failure");
      return;
    }

    this.refreshFocus();
    if (this.player.blockedByInk) {
      this.state.feedback.aligned = false;
      this.state.feedback.text = "INK SPILL BLOCKS YOUR ROUTE";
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
    const feedback = this.state.feedback;
    feedback.aligned = result.valid && result.captureAllowed;
    feedback.classification = result.valid && !result.captureAllowed ? "missed" : result.classification;
    feedback.text = result.valid && !result.captureAllowed
        ? `ALTERNATE TARGET · CAPTURE ${this.level.requiredLaneLabel} LANE`
        : this.focusSystem.describe(result);
    this.state.tutorial = this.tutorialSystem.getMessage(this.level, result);
  }

  capture() {
    if (this.state.mode !== GAME_MODES.PLAYING || this.timer.expired) return;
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
    this.progress.recordScore(this.state.score);
    this.state.highScore = this.progress.highScore;
    this.aperture.flash();
    this.audio.play("shutter");
    if (result.classification === "perfect" || this.combo.count >= 3) this.audio.play("combo");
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
      this.progress.completeLevel(2);
      this.state.completedLevels = [...this.progress.completedLevels];
      this.state.feedback = { aligned: true, classification: "perfect", text: "A COMPLETE STUDY" };
      this.state.mode = GAME_MODES.GAME_COMPLETE;
      this.audio.play("victory");
      return;
    }
    if (levelChanged) {
      this.progress.completeLevel(1);
      this.state.completedLevels = [...this.progress.completedLevels];
      this.targets.syncLevel(this.level);
      this.timer.configureLevel(this.level.difficulty.timeLimit, this.level.difficulty.maxTime);
      this.hazards.update(0, this.level);
      this.lastHazardMessage = this.hazards.warning;
      this.state.mode = GAME_MODES.LEVEL_COMPLETE;
    } else {
      this.targets.fill(this.level);
    }
    this.refreshFocus();
  }

  rejectCapture(classification, message) {
    this.scoring.penalize(classification);
    this.state.score = this.scoring.total;
    this.progress.recordScore(this.state.score);
    this.state.highScore = this.progress.highScore;
    this.combo.miss();
    this.state.feedback = { aligned: false, classification, text: message };
  }

  withCapturePermission(result) {
    result.captureAllowed = this.level.acceptsTarget(result.target);
    return result;
  }

  handlePointerClick(point) {
    this.audio.unlock();
    if (this.state.mode === GAME_MODES.PLAYING) {
      this.capture();
      return;
    }
    const button = this.menu.buttonAt(this.state.mode, point);
    if (button) this.handleMenuAction(button.id);
  }

  handleMenuKey(event) {
    if (!MENU_MODES.has(this.state.mode)) return false;
    const key = event.key.toLowerCase();
    if (key === "escape") {
      if (this.state.mode === GAME_MODES.PAUSED) this.handleEscape();
      else if (this.state.mode !== GAME_MODES.MENU) this.state.mode = GAME_MODES.MENU;
      return true;
    }
    if (["arrowdown", "arrowright", "tab"].includes(key)) {
      this.menu.moveSelection(this.state.mode, event.shiftKey ? -1 : 1);
      return true;
    }
    if (["arrowup", "arrowleft"].includes(key)) {
      this.menu.moveSelection(this.state.mode, -1);
      return true;
    }
    if (key === "enter" || key === " ") {
      const selected = this.menu.selectedButton(this.state.mode);
      if (selected) this.handleMenuAction(selected.id);
      return true;
    }
    return false;
  }

  handleMenuAction(action) {
    switch (action) {
      case "play":
        this.state.mode = GAME_MODES.LEVEL_SELECT;
        break;
      case "instructions":
        this.state.mode = GAME_MODES.INSTRUCTIONS;
        break;
      case "settings":
        this.state.mode = GAME_MODES.SETTINGS;
        break;
      case "level1":
      case "startTutorial":
        this.startLevel(1);
        break;
      case "level2":
        this.startLevel(2);
        break;
      case "back":
        this.state.mode = GAME_MODES.MENU;
        break;
      case "resume":
      case "continue":
        this.input.clear();
        this.state.mode = GAME_MODES.PLAYING;
        this.visibilityPaused = false;
        break;
      case "restart":
        this.startLevel(this.level.level);
        break;
      case "menu":
        this.state.mode = GAME_MODES.MENU;
        this.input.clear();
        break;
      case "replay":
        this.startLevel(1);
        break;
      case "mute":
        this.audio.toggleMuted();
        this.persistAudioSettings();
        this.announceAudioSettings();
        break;
      case "volumeDown":
        this.audio.setVolume(this.audio.volume - 0.1);
        this.persistAudioSettings();
        this.announceAudioSettings();
        break;
      case "volumeUp":
        this.audio.setVolume(this.audio.volume + 0.1);
        this.persistAudioSettings();
        this.announceAudioSettings();
        break;
      default:
        throw new Error(`Unknown menu action: ${action}`);
    }
  }

  persistAudioSettings() {
    this.progress.setAudioSettings(this.audio.volume, this.audio.muted);
  }

  announceAudioSettings() {
    if (this.statusElement) {
      const state = this.audio.muted ? "muted" : "on";
      this.statusElement.textContent = `Sound ${state}. Volume ${Math.round(this.audio.volume * 100)} percent.`;
    }
  }

  startLevel(levelNumber) {
    this.level.begin(levelNumber);
    this.player.reset();
    this.aperture.reset();
    this.timer.reset(this.level.difficulty.timeLimit, this.level.difficulty.maxTime);
    this.combo.reset();
    this.scoring.reset();
    this.effects.reset();
    this.targets.reset(this.level);
    this.hazards.reset(this.level.level);
    this.hazards.update(0, this.level);
    this.state.selectedLevel = levelNumber;
    this.state.score = 0;
    this.state.mode = GAME_MODES.PLAYING;
    this.state.feedback = { aligned: false, classification: "missed", text: "ALIGN THE SILHOUETTE" };
    this.refreshFocus();
    this.lastHazardMessage = this.hazards.warning;
    this.captureLatch = false;
    this.input.clear();
    this.gameTime = 0;
    if (levelNumber === 2) this.audio.play("hazard");
  }

  restart() {
    if ([GAME_MODES.MENU, GAME_MODES.LEVEL_SELECT, GAME_MODES.INSTRUCTIONS, GAME_MODES.SETTINGS].includes(this.state.mode)) return;
    this.startLevel(this.level.level);
  }

  handleEscape() {
    if (this.state.mode === GAME_MODES.PLAYING) {
      this.state.mode = GAME_MODES.PAUSED;
      this.visibilityPaused = false;
      this.input.clear();
    } else if (this.state.mode === GAME_MODES.PAUSED) {
      this.input.clear();
      this.state.mode = GAME_MODES.PLAYING;
      this.visibilityPaused = false;
    }
  }

  togglePause() {
    this.handleEscape();
  }

  handleTouchAction(action) {
    if (this.state.mode !== GAME_MODES.PLAYING) return;
    this.audio.unlock();
    switch (action) {
      case "capture":
        this.capture();
        break;
      case "pause":
        this.handleEscape();
        break;
      case "iris-down":
        this.aperture.adjustRadius(-5);
        this.audio.play("focus");
        break;
      case "iris-up":
        this.aperture.adjustRadius(5);
        this.audio.play("focus");
        break;
      case "focus-down":
        this.aperture.adjustFocus(-0.06);
        this.audio.play("focus");
        break;
      case "focus-up":
        this.aperture.adjustFocus(0.06);
        this.audio.play("focus");
        break;
      default:
        throw new Error(`Unknown touch action: ${action}`);
    }
  }

  handleTouchMovement(direction, pressed) {
    if (pressed && this.state.mode !== GAME_MODES.PLAYING) return;
    this.input.setTouchMovement(direction, pressed);
  }

  updateTouchControls() {
    if (this.touchControls) {
      const hidden = !this.touchEnabled || this.state.mode !== GAME_MODES.PLAYING;
      if (this.touchControls.hidden !== hidden) this.touchControls.hidden = hidden;
    }
  }

  announceStatus() {
    if (!this.statusElement) return;

    let message = "";
    if (this.state.mode !== this.lastAnnouncedMode) {
      const previousMode = this.lastAnnouncedMode;
      this.lastAnnouncedMode = this.state.mode;
      const selectedButton = this.menu.selectedButton(this.state.mode);
      this.lastAnnouncedSelection = selectedButton?.id || null;
      this.lastAnnouncedHazard = this.hazards.warning;
      this.lastAnnouncedCaptures = this.scoring.successfulCaptures;
      this.lastAnnouncedMisses = this.scoring.missedCaptures;
      switch (this.state.mode) {
        case GAME_MODES.PLAYING:
          message = previousMode === GAME_MODES.PAUSED
            ? "Game resumed."
            : `Level ${this.level.level} started.`;
          break;
        case GAME_MODES.PAUSED:
          message = "Game paused.";
          break;
        case GAME_MODES.LEVEL_COMPLETE:
          message = `Level 1 complete. Score ${this.state.score}.`;
          break;
        case GAME_MODES.GAME_OVER:
          message = `Time is up. Final score ${this.state.score}.`;
          break;
        case GAME_MODES.GAME_COMPLETE:
          message = `Both levels complete. Final score ${this.state.score}.`;
          break;
        case GAME_MODES.LEVEL_SELECT:
          message = "Choose a level.";
          break;
        case GAME_MODES.INSTRUCTIONS:
          message = "Game instructions.";
          break;
        case GAME_MODES.SETTINGS:
          message = "Game settings.";
          break;
        default:
          message = "Main menu.";
      }
      if (MENU_MODES.has(this.state.mode) && selectedButton) {
        message += ` Selected ${this.menu.buttonLabel(selectedButton, this.state)}.`;
      }
    } else if (MENU_MODES.has(this.state.mode)) {
      const selectedButton = this.menu.selectedButton(this.state.mode);
      const selection = selectedButton?.id || null;
      if (selection !== this.lastAnnouncedSelection) {
        this.lastAnnouncedSelection = selection;
        if (selectedButton) message = `Selected ${this.menu.buttonLabel(selectedButton, this.state)}.`;
      }
    } else if (this.state.gamepadConnected !== this.lastAnnouncedGamepadConnected) {
      this.lastAnnouncedGamepadConnected = this.state.gamepadConnected;
      message = this.state.gamepadConnected
        ? "Gamepad connected. Controller controls are available."
        : "Gamepad disconnected.";
    } else if (
      this.level.difficulty.activeHazards &&
      this.hazards.warning !== this.lastAnnouncedHazard
    ) {
      this.lastAnnouncedHazard = this.hazards.warning;
      message = `${this.hazards.warning}. ${Math.ceil(this.hazards.phaseRemaining)} seconds.`;
    } else if (this.scoring.successfulCaptures !== this.lastAnnouncedCaptures) {
      this.lastAnnouncedCaptures = this.scoring.successfulCaptures;
      message = `${this.state.feedback.classification} capture. Score ${this.state.score}.`;
    } else if (this.scoring.missedCaptures !== this.lastAnnouncedMisses) {
      this.lastAnnouncedMisses = this.scoring.missedCaptures;
      message = `Capture missed. ${this.state.feedback.text}.`;
    }

    if (message) this.statusElement.textContent = message;
  }

  handleVisibilityChange() {
    if (document.hidden && this.state.mode === GAME_MODES.PLAYING) {
      this.state.mode = GAME_MODES.PAUSED;
      this.visibilityPaused = true;
      this.previousTime = null;
      this.input.clear();
    } else if (!document.hidden && this.visibilityPaused && this.state.mode === GAME_MODES.PAUSED) {
      this.state.mode = GAME_MODES.PLAYING;
      this.visibilityPaused = false;
      this.previousTime = null;
    }
  }

  get renderState() {
    return { ...this.state };
  }
}
