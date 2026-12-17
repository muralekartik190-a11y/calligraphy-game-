import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { Aperture } from "../src/Aperture.js";
import { AudioSystem } from "../src/AudioSystem.js";
import { ComboSystem } from "../src/ComboSystem.js";
import { FocusSystem } from "../src/FocusSystem.js";
import { Game } from "../src/Game.js";
import { GAME_MODES } from "../src/GameModes.js";
import { HUD } from "../src/HUD.js";
import { InkSpillSystem } from "../src/InkSpillSystem.js";
import { InputManager } from "../src/InputManager.js";
import { LevelManager } from "../src/LevelManager.js";
import { MenuSystem } from "../src/MenuSystem.js";
import { Player } from "../src/Player.js";
import { ProgressStore } from "../src/ProgressStore.js";
import { Renderer } from "../src/Renderer.js";
import { ScoringSystem } from "../src/ScoringSystem.js";
import { TargetManager } from "../src/TargetManager.js";
import { Timer } from "../src/Timer.js";

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");

afterEach(() => {
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else delete globalThis.window;
  if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
  else delete globalThis.document;
});

function createGame({
  start = true,
  dpr = 1,
  coarse = false,
  anyCoarse = coarse,
  reducedMotion = false,
  gamepads = [],
  touchControls = null,
  storage,
  denyStorage = false,
  statusElement = null
} = {}) {
  const motionPreference = {
    matches: reducedMotion,
    addEventListener(_type, handler) {
      this.changeHandler = handler;
    },
    removeEventListener() {}
  };
  const mockWindow = {
    addEventListener() {},
    removeEventListener() {},
    devicePixelRatio: dpr,
    navigator: { getGamepads: () => gamepads },
    matchMedia: (query) => query.includes("prefers-reduced-motion")
      ? motionPreference
      : { matches: query.includes("any-pointer") ? anyCoarse : coarse }
  };
  if (denyStorage) {
    Object.defineProperty(mockWindow, "localStorage", {
      get() {
        throw new Error("storage denied");
      }
    });
  }
  globalThis.window = mockWindow;
  const canvas = {
    width: 960,
    height: 600,
    getContext: () => ({ setTransform() {} }),
    getBoundingClientRect: () => ({ left: 10, top: 20, width: 480, height: 300 }),
    focus() {},
    setPointerCapture() {},
    hasPointerCapture: () => false,
    addEventListener() {},
    removeEventListener() {}
  };
  const game = new Game(canvas, { touchControls, storage, statusElement });
  if (start) game.startLevel(1);
  return game;
}

test("target manager maintains multiple varied moving silhouette targets", () => {
  const level = new LevelManager();
  const targets = new TargetManager(level);
  assert.equal(targets.targets.length, 1);
  assert.equal(targets.targets[0].movementPattern, "gentle drift");

  const before = targets.targets[0].x;
  targets.update(0.5, level);
  assert.notEqual(targets.targets[0].x, before);
  assert.ok(Number.isFinite(targets.targets[0].vx));
  assert.ok(targets.targets[0].worldCaptureZone.length >= 8);
  targets.update(10000, level);
  assert.ok(targets.targets[0].phase >= 0 && targets.targets[0].phase < Math.PI * 2);

  const aperture = new Aperture();
  aperture.update(10000);
  assert.ok(aperture.rotation >= 0 && aperture.rotation < Math.PI * 2);

  targets.despawn(targets.targets[0].id);
  targets.fill(level);
  assert.equal(targets.targets.length, 1);

  for (let capture = 0; capture < level.capturesToAdvance; capture += 1) level.capture({ lane: null });
  targets.syncLevel(level);
  assert.equal(level.level, 2);
  assert.equal(targets.targets.length, 2);
  assert.deepEqual(targets.targets.map((target) => target.lane).sort(), [0, 1]);
  const left = targets.targets.find((target) => target.lane === 0);
  const right = targets.targets.find((target) => target.lane === 1);
  assert.equal(level.acceptsTarget(left), true);
  assert.equal(level.acceptsTarget(right), false);
  level.capture(left);
  assert.deepEqual(level.laneCaptures, [1, 0]);
  assert.equal(level.requiredLane, 1);
});

test("focus system distinguishes sharp, blurry, and misaligned silhouettes", () => {
  const player = new Player();
  const aperture = new Aperture();
  const targets = new TargetManager(new LevelManager()).targets;
  const target = targets[0];
  target.x = player.x;
  target.y = player.y;
  target.rotation = 0;
  target.focus = aperture.focus;

  const focus = new FocusSystem();
  assert.equal(focus.evaluate(player, aperture, targets).classification, "perfect");

  target.focus = aperture.focus + 0.3;
  assert.equal(focus.evaluate(player, aperture, [target]).classification, "blurry");

  target.focus = aperture.focus;
  target.x = player.x + 150;
  assert.equal(focus.evaluate(player, aperture, [target]).classification, "missed");

  target.x = player.x;
  const inked = focus.evaluate(player, aperture, [target], [
    { x: target.x, y: target.y, radius: 30, state: "active" }
  ]);
  assert.equal(inked.reason, "ink");
  assert.equal(inked.valid, false);
});

test("aperture adjustments reject non-finite input without changing calibration", () => {
  const aperture = new Aperture();

  assert.throws(() => new Aperture(2), RangeError);
  assert.throws(() => new Aperture(3.5), RangeError);
  assert.throws(() => aperture.adjustRadius(Number.NaN), RangeError);
  assert.throws(() => aperture.adjustFocus(Number.POSITIVE_INFINITY), RangeError);
  assert.equal(aperture.targetRadius, 56);
  assert.equal(aperture.targetFocus, 0.82);
});

test("level progress cannot advance without a captured target", () => {
  const level = new LevelManager();

  assert.equal(level.acceptsTarget(null), false);
  assert.equal(level.capture(), false);
  assert.equal(level.capturesInLevel, 0);
});

test("scoring tracks level rewards, misses, and capture accuracy", () => {
  const scoring = new ScoringSystem();
  assert.equal(scoring.award("perfect", 1, 2).points, 450);
  assert.throws(() => scoring.award("clean", 1, Number.NaN), RangeError);
  assert.equal(scoring.award("clean", 2, 1).points, 160);
  assert.equal(scoring.penalize("blurry"), 10);
  assert.throws(() => scoring.penalize("unknown"), /invalid unknown capture/);
  assert.equal(scoring.total, 600);
  assert.equal(scoring.successfulCaptures, 2);
  assert.equal(scoring.missedCaptures, 1);
  assert.ok(Math.abs(scoring.accuracy - 200 / 3) < 1e-10);
});

test("high scores persist and never decrease", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value)
  };
  const progress = new ProgressStore(storage);

  assert.equal(progress.recordScore(120), true);
  assert.equal(progress.recordScore(80), false);
  progress.completeLevel(1);
  assert.deepEqual(new ProgressStore(storage).completedLevels, [1]);
  assert.equal(new ProgressStore(storage).highScore, 120);
});

test("audio preferences persist and are restored by a new game", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value)
  };
  const game = createGame({ start: false, storage });

  game.handleMenuAction("mute");
  game.handleMenuAction("volumeDown");

  const restored = createGame({ start: false, storage });
  assert.equal(restored.audio.muted, true);
  assert.ok(Math.abs(restored.audio.volume - 0.25) < 1e-10);
});

test("audio initialization failure does not interrupt gameplay input", () => {
  const originalWindow = globalThis.window;
  const originalWarn = console.warn;
  globalThis.window = {
    AudioContext: class {
      constructor() {
        throw new Error("audio device unavailable");
      }
    }
  };
  console.warn = () => {};

  try {
    const audio = new AudioSystem();
    assert.doesNotThrow(() => audio.play("shutter"));
    assert.equal(audio.context, null);
  } finally {
    globalThis.window = originalWindow;
    console.warn = originalWarn;
  }
});

test("audio controls reject invalid values without corrupting settings", () => {
  const audio = new AudioSystem();

  assert.throws(() => audio.setVolume(Number.NaN), RangeError);
  assert.throws(() => audio.setMuted("yes"), TypeError);
  assert.equal(audio.volume, 0.35);
  assert.equal(audio.muted, false);
  audio.setVolume(2);
  assert.equal(audio.volume, 1);
});

test("input disposal unregisters keyboard, pointer, and canvas listeners", () => {
  const registeredWindow = [];
  const removedWindow = [];
  const registeredCanvas = [];
  const removedCanvas = [];
  const originalWindow = globalThis.window;
  const eventTarget = {
    addEventListener: (type, handler) => registeredWindow.push([type, handler]),
    removeEventListener: (type, handler) => removedWindow.push([type, handler])
  };
  const canvas = {
    addEventListener: (type, handler) => registeredCanvas.push([type, handler]),
    removeEventListener: (type, handler) => removedCanvas.push([type, handler])
  };
  globalThis.window = eventTarget;

  try {
    const input = new InputManager(canvas, {
      onGesture() {},
      onMenuKey() { return false; },
      onRestart() {},
      onPause() {},
      onPointerClick() {},
      onAdjustRadius() {}
    });
    input.keys.add("w");
    input.dispose();

    assert.deepEqual(removedWindow, registeredWindow);
    assert.deepEqual(removedCanvas, registeredCanvas);
    assert.equal(input.keys.size, 0);
  } finally {
    globalThis.window = originalWindow;
  }
});

test("game starts when browser storage access is denied", () => {
  const originalWarn = console.warn;
  console.warn = () => {};

  try {
    const game = createGame({ denyStorage: true });
    assert.equal(game.state.highScore, 0);
  } finally {
    console.warn = originalWarn;
  }
});

test("accessible status announces mode and capture changes without repeating", () => {
  const statusElement = { textContent: "" };
  const game = createGame({ statusElement });
  game.announceStatus();
  assert.equal(statusElement.textContent, "Level 1 started.");

  const target = game.targets.targets[0];
  target.x = game.player.x;
  target.y = game.player.y;
  target.rotation = 0;
  target.focus = game.aperture.focus;
  game.capture();
  game.announceStatus();
  assert.match(statusElement.textContent, /capture\. Score/);

  const message = statusElement.textContent;
  game.announceStatus();
  assert.equal(statusElement.textContent, message);
});

test("accessible status announces keyboard menu selection changes", () => {
  const statusElement = { textContent: "" };
  const game = createGame({ start: false, statusElement });

  game.announceStatus();
  assert.match(statusElement.textContent, /Selected BEGIN A STUDY/);
  game.handleMenuKey({ key: "ArrowDown", shiftKey: false });
  game.announceStatus();
  assert.match(statusElement.textContent, /Selected HOW TO PLAY/);
});

test("accessible status announces audio setting changes", () => {
  const statusElement = { textContent: "" };
  const game = createGame({ start: false, statusElement });

  game.handleMenuAction("mute");

  assert.equal(statusElement.textContent, "Sound muted. Volume 35 percent.");
});

test("accessible status announces level two ink hazard changes", () => {
  const statusElement = { textContent: "" };
  const game = createGame({ start: false, statusElement });
  game.startLevel(2);
  game.lastAnnouncedMode = GAME_MODES.PLAYING;
  game.lastAnnouncedHazard = game.hazards.warning;
  game.hazards.update(3, game.level);

  game.announceStatus();

  assert.match(statusElement.textContent, /ACTIVE INK SPILL.*seconds/);
});

test("accessible status announces gamepad connection changes", () => {
  const gamepads = [];
  const statusElement = { textContent: "" };
  const game = createGame({ gamepads, statusElement });
  game.state.mode = GAME_MODES.PLAYING;
  game.lastAnnouncedMode = GAME_MODES.PLAYING;

  gamepads.push({ connected: true, axes: [0, 0], buttons: [] });
  game.update(0);
  game.announceStatus();
  assert.equal(statusElement.textContent, "Gamepad connected. Controller controls are available.");

  gamepads.length = 0;
  game.update(0);
  game.announceStatus();
  assert.equal(statusElement.textContent, "Gamepad disconnected.");
});

test("reduced-motion preference disables decorative renderer animation", () => {
  const game = createGame({ start: false, reducedMotion: true });
  game.renderer.drawBackground = () => {};
  game.renderer.drawParticles = () => {
    assert.fail("Decorative particles should be disabled.");
  };
  game.menu.draw = () => {};

  game.renderer.render(game.state, 0.5);

  assert.equal(game.renderer.reducedMotion, true);
  assert.equal(game.renderer.elapsed, 0);
});

test("renderer follows live reduced-motion preference changes", () => {
  const game = createGame({ start: false });

  game.motionPreference.changeHandler({ matches: true });

  assert.equal(game.reducedMotion, true);
  assert.equal(game.renderer.reducedMotion, true);
  assert.equal(game.effects.reducedMotion, true);
  game.effects.capture({ x: 0, y: 0, scale: 1 }, 100, "clean", 1, 1, 2);
  assert.equal(game.effects.particles.length, 0);
  assert.equal(game.effects.popups.length, 0);
});

test("background particles wrap correctly after long sessions", () => {
  const positions = [];
  const context = {
    beginPath() {},
    arc(_x, y) {
      positions.push(y);
    },
    fill() {}
  };
  const renderer = new Renderer(context, new MenuSystem());
  renderer.elapsed = 1000;

  renderer.drawParticles();

  assert.equal(positions.length, 28);
  assert.ok(positions.every((y) => y >= 0 && y < 470));
});

test("pointer coordinates scale to the game and stay within the canvas", () => {
  const game = createGame({ start: false });

  game.input.updatePointer({ clientX: 250, clientY: 170 });
  assert.deepEqual(game.input.pointer, { x: 480, y: 300 });
  game.input.updatePointer({ clientX: 1000, clientY: -10 });
  assert.deepEqual(game.input.pointer, { x: 960, y: 0 });

  game.canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0 });
  game.input.updatePointer({ clientX: 1, clientY: 1 });
  assert.deepEqual(game.input.pointer, { x: 960, y: 0 });
});

test("canvas touch gesture ignores secondary pointers until the active touch ends", () => {
  const game = createGame({ start: false });
  let clicks = 0;
  game.input.handlers.onPointerClick = () => {
    clicks += 1;
  };
  const touch = (pointerId) => ({
    pointerId,
    pointerType: "touch",
    clientX: 100,
    clientY: 100
  });

  game.input.handlePointerDown(touch(1));
  game.input.handlePointerDown(touch(2));
  game.input.handlePointerUp(touch(2));
  assert.equal(game.input.touchPointerId, 1);
  assert.equal(clicks, 0);

  game.input.handlePointerUp(touch(1));
  assert.equal(game.input.touchPointerId, null);
  assert.equal(clicks, 1);
});

test("touch movement rejects unsupported directions", () => {
  const game = createGame({ start: false });

  assert.throws(() => game.input.setTouchMovement("diagonal", true), /Unsupported touch movement/);
  assert.equal(game.input.touchMovement.size, 0);
});

test("gamepad controls move, focus, adjust iris, capture, and pause", () => {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
  buttons[0].pressed = true;
  buttons[5].pressed = true;
  buttons[7].pressed = true;
  const pad = { connected: true, axes: [0.6, 0.8], buttons };
  const game = createGame({ gamepads: [pad] });

  game.input.pollGamepad();
  assert.deepEqual(game.input.movementInput, { x: 0.6, y: 0.8 });
  assert.equal(game.input.focusInput, 1);
  assert.equal(game.input.radiusInput, 1);
  assert.equal(game.input.capturePressed, true);

  buttons[9].pressed = true;
  game.update(0);
  assert.equal(game.state.mode, GAME_MODES.PAUSED);
  game.update(0);
  assert.equal(game.state.mode, GAME_MODES.PAUSED);
  buttons[9].pressed = false;
  game.update(0);
  buttons[9].pressed = true;
  game.update(0);
  assert.equal(game.state.mode, GAME_MODES.PLAYING);
});

test("gamepad D-pad navigates menus and A selects without repeating while held", () => {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false }));
  const game = createGame({ gamepads: [{ connected: true, axes: [0, 0], buttons }] });
  game.state.mode = GAME_MODES.MENU;

  buttons[13].pressed = true;
  game.update(0);
  assert.equal(game.menu.selectedButton(GAME_MODES.MENU).id, "instructions");
  game.update(0);
  assert.equal(game.menu.selectedButton(GAME_MODES.MENU).id, "instructions");

  buttons[13].pressed = false;
  game.update(0);
  buttons[0].pressed = true;
  game.update(0);
  assert.equal(game.state.mode, GAME_MODES.INSTRUCTIONS);
  game.update(0);
  assert.equal(game.state.mode, GAME_MODES.INSTRUCTIONS);
});

test("gamepad stick navigates menus on direction changes", () => {
  const axes = [0, 0];
  const game = createGame({
    gamepads: [{ connected: true, axes, buttons: [] }]
  });
  game.state.mode = GAME_MODES.MENU;

  axes[1] = 0.7;
  game.update(0);
  assert.equal(game.menu.selectedButton(GAME_MODES.MENU).id, "instructions");
  game.update(0);
  assert.equal(game.menu.selectedButton(GAME_MODES.MENU).id, "instructions");

  axes[1] = 0;
  game.update(0);
  axes[1] = 0.7;
  game.update(0);
  assert.equal(game.menu.selectedButton(GAME_MODES.MENU).id, "settings");
});

test("tutorial instructions explain gamepad gameplay controls", () => {
  const instructions = [];
  new MenuSystem().drawInstructions({
    fillText: (line) => instructions.push(line)
  });

  assert.ok(instructions.some((line) => line.includes("GAMEPAD MOVE")));
  assert.ok(instructions.some((line) => line.includes("BUMPERS FOCUS")));
  assert.ok(instructions.some((line) => line.includes("GAMEPAD A TO CAPTURE")));
});

test("aiming does not mutate the supplied movement vector", () => {
  const player = new Player();
  const movement = { x: 0, y: 1 };
  player.setAim({ x: 600, y: 330 });

  player.update(0.1, { movement });

  assert.deepEqual(movement, { x: 0, y: 1 });
  assert.ok(player.x > 480);
});

test("game updates its displayed high score when a capture beats the record", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value)
  };
  const game = createGame({ storage });
  const target = game.targets.targets[0];
  target.x = game.player.x;
  target.y = game.player.y;
  target.rotation = 0;
  target.focus = game.aperture.focus;

  game.capture();

  assert.equal(game.state.highScore, game.state.score);
  assert.equal(new ProgressStore(storage).highScore, game.state.score);
});

test("active HUD shows the current score alongside the persisted best", () => {
  const game = createGame();
  game.state.highScore = 1234;
  const labels = [];
  const context = {
    save() {},
    restore() {},
    beginPath() {},
    roundRect() {},
    fill() {},
    stroke() {},
    fillRect() {},
    fillText: (text) => labels.push(text)
  };

  new HUD().draw(context, game.state);

  assert.ok(labels.includes("SCORE 0000  ·  BEST 1234"));
});

test("active HUD switches to controller hints when a gamepad is connected", () => {
  const game = createGame({
    gamepads: [{ connected: true, axes: [0, 0], buttons: [] }]
  });
  game.update(0);
  const labels = [];
  const context = {
    save() {},
    restore() {},
    beginPath() {},
    roundRect() {},
    fill() {},
    stroke() {},
    fillRect() {},
    fillText: (text) => labels.push(text)
  };

  new HUD().draw(context, game.state);

  assert.ok(labels.includes("PAD MOVE · A CAPTURE · LB/RB FOCUS"));
  assert.ok(labels.includes("LT/RT IRIS · START PAUSE · AIM RIGHT-DRAG"));
});

test("combo multiplier resets and timer extensions obey the cap", () => {
  const combo = new ComboSystem();
  combo.hit();
  combo.hit();
  combo.hit();
  assert.equal(combo.multiplier, 2);
  combo.miss();
  assert.equal(combo.count, 0);
  assert.equal(combo.multiplier, 1);

  const timer = new Timer(75, 120);
  assert.equal(timer.extend(100), 45);
  assert.equal(timer.remaining, 120);
  timer.update(120, true);
  assert.equal(timer.expired, true);

  const guardedTimer = new Timer(20, 30);
  assert.throws(() => guardedTimer.extend(Number.NaN), RangeError);
  assert.throws(() => guardedTimer.extend(-1), RangeError);
  assert.equal(guardedTimer.remaining, 20);
});

test("countdown warnings animate only while the timer is active", () => {
  const timer = new Timer(12, 120);
  timer.update(2, true);
  assert.equal(timer.remaining, 10);
  const warningPhase = timer.warningPhase;
  assert.ok(warningPhase > 0);
  timer.update(1, false);
  assert.equal(timer.warningPhase, warningPhase);
  timer.update(1, true);
  assert.equal(timer.remaining, 9);
  assert.notEqual(timer.warningPhase, warningPhase);
});

test("timer rejects invalid duration configurations without changing its state", () => {
  const timer = new Timer(20, 30);

  assert.throws(() => new Timer(31, 30), RangeError);
  assert.throws(() => timer.reset(Number.NaN, 30), RangeError);
  assert.throws(() => timer.configureLevel(20, 10), RangeError);
  assert.equal(timer.duration, 20);
  assert.equal(timer.maximum, 30);
  assert.equal(timer.remaining, 20);
});

test("combo supplies clean and perfect time bonuses", () => {
  const combo = new ComboSystem();
  assert.deepEqual(combo.capture("clean"), { multiplier: 1, timeBonus: 2, streakBonus: 0 });
  combo.capture("clean");
  combo.capture("clean");
  combo.capture("clean");
  assert.deepEqual(combo.capture("perfect"), { multiplier: 2, timeBonus: 7, streakBonus: 2 });
});

test("ink spills warn, cycle active, and block player movement", () => {
  const level = new LevelManager();
  for (let capture = 0; capture < level.capturesToAdvance; capture += 1) level.capture({ lane: null });
  const hazards = new InkSpillSystem();
  hazards.update(1, level);
  assert.equal(hazards.phaseName, "warning");
  assert.equal(hazards.activeSpills.length, 0);
  assert.equal(hazards.phaseRemaining, 1.5);
  hazards.update(2, level);
  assert.equal(hazards.phaseName, "active");
  assert.equal(hazards.activeSpills.length, 1);
  assert.equal(hazards.phaseRemaining, 6.5);

  const spill = hazards.activeSpills[0];
  const player = new Player();
  player.x = spill.x - spill.radius - 19;
  player.y = spill.y;
  for (let step = 0; step < 20; step += 1) {
    player.update(0.05, { movement: { x: 1, y: 0 } }, hazards.activeSpills);
  }
  assert.equal(player.blockedByInk, true);
  assert.ok(player.x <= spill.x - spill.radius - 18);

  hazards.update(9, level);
  hazards.update(0.5, level);
  assert.equal(hazards.activeSpills.length, 1);
  assert.equal(hazards.activeSpills[0].lane, 1);
});

test("ink collision blocks crossing its center but permits escape", () => {
  const player = new Player();
  player.x = 0;
  player.y = 0;
  const spill = { x: 4, y: 0, radius: 20 };

  assert.equal(player.canMoveTo(10, 0, [spill]), false);
  assert.equal(player.canMoveTo(-10, 0, [{ x: 20, y: 0, radius: 20 }]), true);
});

test("only a valid capture scores and extends the countdown", () => {
  const game = createGame();
  const target = game.targets.targets[0];
  target.x = game.player.x;
  target.y = game.player.y;
  target.rotation = 0;
  target.focus = game.aperture.focus;
  const initialTime = game.timer.remaining;

  game.capture();

  assert.equal(game.scoring.successfulCaptures, 1);
  assert.equal(game.state.score, 225);
  assert.equal(game.combo.count, 1);
  assert.equal(game.timer.remaining, initialTime + 5);
  assert.equal(game.targets.targets.length, 1);
  assert.equal(game.effects.particles.length, 22);

  const nextTarget = game.targets.targets[0];
  nextTarget.x = game.player.x;
  nextTarget.y = game.player.y;
  nextTarget.rotation = 0;
  nextTarget.focus = game.aperture.focus + 0.3;
  game.capture();

  assert.equal(game.scoring.successfulCaptures, 1);
  assert.equal(game.scoring.missedCaptures, 1);
  assert.equal(game.combo.count, 0);
  assert.equal(game.state.score, 215);

  const pausedTime = game.timer.remaining;
  game.state.mode = GAME_MODES.PAUSED;
  game.update(5);
  assert.equal(game.timer.remaining, pausedTime);
  game.state.mode = GAME_MODES.GAME_OVER;
  game.update(5);
  assert.equal(game.timer.remaining, pausedTime);
});

test("four tutorial captures unlock the alternating split-lane challenge", () => {
  const game = createGame();
  for (let capture = 0; capture < 4; capture += 1) {
    const target = game.targets.targets[0];
    target.x = game.player.x;
    target.y = game.player.y;
    target.rotation = 0;
    target.focus = game.aperture.focus;
    game.capture();
  }

  assert.equal(game.level.level, 2);
  assert.equal(game.state.mode, GAME_MODES.LEVEL_COMPLETE);
  assert.equal(game.level.capturesToAdvance, 6);
  game.handleMenuAction("continue");
  assert.equal(game.state.mode, GAME_MODES.PLAYING);
  assert.equal(game.timer.duration, 65);
  assert.equal(game.timer.remaining, 65);
  assert.deepEqual(game.targets.targets.map((target) => target.lane).sort(), [0, 1]);
  assert.equal(game.hazards.phaseName, "warning");

  const wrongLane = game.targets.targets.find((target) => target.lane === 1);
  game.player.x = wrongLane.x;
  game.player.y = wrongLane.y;
  wrongLane.focus = game.aperture.focus;
  game.capture();
  assert.deepEqual(game.level.laneCaptures, [0, 0]);

  const requiredTarget = game.targets.targets.find((target) => target.lane === 0);
  game.player.x = requiredTarget.x;
  game.player.y = requiredTarget.y;
  requiredTarget.focus = game.aperture.focus;
  game.capture();
  assert.deepEqual(game.level.laneCaptures, [1, 0]);
  assert.equal(game.level.requiredLane, 1);
});

test("countdown expiry ends play and freezes subsequent updates", () => {
  const game = createGame();
  game.timer.remaining = 0.02;
  game.update(0.05);
  assert.equal(game.state.mode, GAME_MODES.GAME_OVER);
  assert.equal(game.timer.remaining, 0);
  game.update(5);
  assert.equal(game.timer.remaining, 0);
});

test("countdown uses elapsed time when simulation frames are capped", () => {
  const game = createGame();
  const initialTime = game.timer.remaining;
  const requestFrame = globalThis.requestAnimationFrame;
  const cancelFrame = globalThis.cancelAnimationFrame;
  const callbacks = [];
  game.renderer.render = () => {};
  globalThis.requestAnimationFrame = (callback) => {
    callbacks.push(callback);
    return callbacks.length;
  };
  globalThis.cancelAnimationFrame = () => {};

  try {
    game.start();
    callbacks.shift()(1000);
    callbacks.shift()(1100);
    game.stop();
  } finally {
    globalThis.requestAnimationFrame = requestFrame;
    globalThis.cancelAnimationFrame = cancelFrame;
  }

  assert.ok(Math.abs(game.timer.remaining - (initialTime - 0.1)) < 1e-10);
});

test("animation loop start and stop are idempotent", () => {
  const game = createGame();
  const requestFrame = globalThis.requestAnimationFrame;
  const cancelFrame = globalThis.cancelAnimationFrame;
  const callbacks = [];
  const cancelled = [];
  globalThis.requestAnimationFrame = (callback) => {
    callbacks.push(callback);
    return callbacks.length;
  };
  globalThis.cancelAnimationFrame = (id) => cancelled.push(id);

  try {
    game.start();
    game.start();
    assert.equal(callbacks.length, 1);
    game.stop();
    game.stop();
    assert.deepEqual(cancelled, [1]);
    assert.equal(game.running, false);
  } finally {
    globalThis.requestAnimationFrame = requestFrame;
    globalThis.cancelAnimationFrame = cancelFrame;
  }
});

test("restarting a stopped loop does not count the stopped interval", () => {
  const game = createGame();
  const requestFrame = globalThis.requestAnimationFrame;
  const cancelFrame = globalThis.cancelAnimationFrame;
  game.renderer.render = () => {};
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};

  try {
    game.start();
    game.frame(1000);
    const remaining = game.timer.remaining;
    game.stop();
    game.start();
    game.frame(10000);
    assert.equal(game.timer.remaining, remaining);
    game.stop();
  } finally {
    globalThis.requestAnimationFrame = requestFrame;
    globalThis.cancelAnimationFrame = cancelFrame;
  }
});

test("destroyed games cannot restart their animation loop", async () => {
  const game = createGame();

  await game.destroy();
  await game.destroy();

  assert.equal(game.destroyed, true);
  assert.throws(() => game.start(), /destroyed game/);
});

test("menu navigation, settings, pause, restart, and level selection work", () => {
  const game = createGame({ start: false });
  assert.equal(game.state.mode, GAME_MODES.MENU);
  game.handleMenuKey({ key: "Enter", shiftKey: false });
  assert.equal(game.state.mode, GAME_MODES.LEVEL_SELECT);
  game.menu.moveSelection(GAME_MODES.LEVEL_SELECT, 1);
  game.handleMenuKey({ key: "Enter", shiftKey: false });
  assert.equal(game.state.mode, GAME_MODES.PLAYING);
  assert.equal(game.level.level, 2);
  assert.equal(game.targets.targets.length, 2);

  const score = game.state.score;
  game.handleEscape();
  assert.equal(game.state.mode, GAME_MODES.PAUSED);
  const frozenTime = game.timer.remaining;
  game.update(3);
  assert.equal(game.timer.remaining, frozenTime);
  game.handleMenuAction("resume");
  assert.equal(game.state.mode, GAME_MODES.PLAYING);
  game.handleMenuAction("restart");
  assert.equal(game.state.mode, GAME_MODES.PLAYING);
  assert.equal(game.timer.remaining, 65);
  assert.equal(game.state.score, 0);
  assert.equal(score, 0);

  game.handleMenuAction("menu");
  game.handleMenuAction("settings");
  const initialVolume = game.audio.volume;
  game.handleMenuAction("mute");
  assert.equal(game.audio.muted, true);
  game.handleMenuAction("volumeUp");
  assert.equal(game.audio.volume, initialVolume + 0.1);
  game.handleMenuAction("volumeDown");
  assert.ok(Math.abs(game.audio.volume - initialVolume) < 1e-10);
  game.handleMenuAction("mute");
  game.handleMenuAction("back");
  game.handleMenuAction("instructions");
  assert.equal(game.state.mode, GAME_MODES.INSTRUCTIONS);
  game.handleMenuAction("startTutorial");
  assert.equal(game.state.mode, GAME_MODES.PLAYING);
  assert.equal(game.level.level, 1);
});

test("resuming from pause clears movement keys pressed in the pause menu", () => {
  const game = createGame();
  game.handleEscape();
  game.input.keys.add("w");
  game.handleMenuAction("resume");
  assert.equal(game.input.keys.has("w"), false);

  game.handleEscape();
  game.input.keys.add("d");
  game.handleEscape();
  assert.equal(game.input.keys.has("d"), false);
});

test("every menu button has a clickable hit area and level one starts from its button", () => {
  const menu = new MenuSystem();
  for (const mode of Object.values(GAME_MODES)) {
    if (mode === GAME_MODES.PLAYING) continue;
    const buttons = menu.buttons(mode);
    assert.ok(buttons.length > 0, `${mode} should have buttons`);
    for (const button of buttons) {
      assert.equal(
        menu.buttonAt(mode, { x: button.x + button.width / 2, y: button.y + button.height / 2 }),
        button
      );
    }
  }
  const completedLevel = menu.buttons(GAME_MODES.LEVEL_SELECT)
    .find((button) => button.id === "level2");
  assert.match(menu.buttonLabel(completedLevel, { completedLevels: [2] }), /CLEARED$/);

  const game = createGame({ start: false });
  game.handleMenuAction("play");
  const button = game.menu.buttons(game.state.mode).find((candidate) => candidate.id === "level1");
  game.handlePointerClick({ x: button.x + button.width / 2, y: button.y + button.height / 2 });
  assert.equal(game.state.mode, GAME_MODES.PLAYING);
  assert.equal(game.level.level, 1);
});

test("level completion, game completion, retry, and replay screens have working actions", () => {
  const game = createGame();
  for (let capture = 0; capture < 4; capture += 1) {
    const target = game.targets.targets[0];
    target.x = game.player.x;
    target.y = game.player.y;
    target.rotation = 0;
    target.focus = game.aperture.focus;
    game.capture();
  }
  assert.equal(game.state.mode, GAME_MODES.LEVEL_COMPLETE);
  assert.deepEqual(game.state.completedLevels, [1]);
  game.handleMenuAction("continue");

  for (let capture = 0; capture < 6; capture += 1) {
    const target = game.targets.targets.find((candidate) => candidate.lane === game.level.requiredLane);
    game.player.x = target.x;
    game.player.y = target.y;
    target.focus = game.aperture.focus;
    game.capture();
  }
  assert.equal(game.state.mode, GAME_MODES.GAME_COMPLETE);
  assert.deepEqual(game.state.completedLevels, [1, 2]);
  game.handleMenuAction("replay");
  assert.equal(game.state.mode, GAME_MODES.PLAYING);
  assert.equal(game.level.level, 1);

  game.timer.remaining = 0;
  game.update(0.01);
  assert.equal(game.state.mode, GAME_MODES.GAME_OVER);
  game.handleMenuAction("restart");
  assert.equal(game.state.mode, GAME_MODES.PLAYING);
  assert.equal(game.timer.remaining, 100);
});

test("high-DPI sizing, touch controls, and visibility pause preserve game state", () => {
  const controls = { hidden: true };
  const game = createGame({ dpr: 2, coarse: true, touchControls: controls });
  assert.equal(game.canvas.width, 1920);
  assert.equal(game.canvas.height, 1200);
  assert.equal(game.touchEnabled, true);
  game.updateTouchControls();
  assert.equal(controls.hidden, false);
  const startX = game.player.x;
  game.handleTouchMovement("right", true);
  game.update(0.25);
  assert.ok(game.player.x > startX);
  game.handleTouchMovement("right", false);
  game.handleTouchAction("iris-up");
  assert.ok(game.aperture.radius > 44);

  globalThis.document = { hidden: true };
  game.handleVisibilityChange();
  assert.equal(game.state.mode, GAME_MODES.PAUSED);
  const time = game.timer.remaining;
  game.update(2);
  assert.equal(game.timer.remaining, time);
  globalThis.document.hidden = false;
  game.handleVisibilityChange();
  assert.equal(game.state.mode, GAME_MODES.PLAYING);
});

test("touch controls are enabled when a hybrid device has any coarse pointer", () => {
  const game = createGame({ coarse: false, anyCoarse: true });

  assert.equal(game.touchEnabled, true);
});

test("visibility resume does not charge hidden-tab time to the countdown", () => {
  const originalDocument = globalThis.document;
  globalThis.document = {
    hidden: false,
    addEventListener() {},
    removeEventListener() {}
  };
  const game = createGame();
  const initialTime = game.timer.remaining;
  const requestFrame = globalThis.requestAnimationFrame;
  const cancelFrame = globalThis.cancelAnimationFrame;
  game.renderer.render = () => {};
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};

  try {
    game.start();
    game.frame(1000);
    globalThis.document.hidden = true;
    game.handleVisibilityChange();
    globalThis.document.hidden = false;
    game.handleVisibilityChange();
    game.frame(100000);
    assert.equal(game.timer.remaining, initialTime);
    game.stop();
  } finally {
    globalThis.requestAnimationFrame = requestFrame;
    globalThis.cancelAnimationFrame = cancelFrame;
    globalThis.document = originalDocument;
  }
});
