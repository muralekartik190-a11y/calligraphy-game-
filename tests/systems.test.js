import assert from "node:assert/strict";
import test from "node:test";
import { Aperture } from "../src/Aperture.js";
import { ComboSystem } from "../src/ComboSystem.js";
import { FocusSystem } from "../src/FocusSystem.js";
import { Game } from "../src/Game.js";
import { InkSpillSystem } from "../src/InkSpillSystem.js";
import { LevelManager } from "../src/LevelManager.js";
import { Player } from "../src/Player.js";
import { ScoringSystem } from "../src/ScoringSystem.js";
import { TargetManager } from "../src/TargetManager.js";
import { Timer } from "../src/Timer.js";

function createGame() {
  globalThis.window = { addEventListener() {} };
  return new Game({
    getContext: () => ({}),
    addEventListener() {}
  });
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

  targets.despawn(targets.targets[0].id);
  targets.fill(level);
  assert.equal(targets.targets.length, 1);

  for (let capture = 0; capture < level.capturesToAdvance; capture += 1) level.capture();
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

test("scoring tracks level rewards, misses, and capture accuracy", () => {
  const scoring = new ScoringSystem();
  assert.equal(scoring.award("perfect", 1, 2).points, 450);
  assert.equal(scoring.award("clean", 2, 1).points, 160);
  assert.equal(scoring.penalize("blurry"), 10);
  assert.equal(scoring.total, 600);
  assert.equal(scoring.successfulCaptures, 2);
  assert.equal(scoring.missedCaptures, 1);
  assert.ok(Math.abs(scoring.accuracy - 200 / 3) < 1e-10);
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
  for (let capture = 0; capture < level.capturesToAdvance; capture += 1) level.capture();
  const hazards = new InkSpillSystem();
  hazards.update(1, level);
  assert.equal(hazards.phaseName, "warning");
  assert.equal(hazards.activeSpills.length, 0);
  hazards.update(2, level);
  assert.equal(hazards.phaseName, "active");
  assert.equal(hazards.activeSpills.length, 1);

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
  game.state.paused = true;
  game.update(5);
  assert.equal(game.timer.remaining, pausedTime);
  game.state.paused = false;
  game.state.gameOver = true;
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
  assert.equal(game.level.capturesToAdvance, 6);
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
  assert.equal(game.state.gameOver, true);
  assert.equal(game.timer.remaining, 0);
  game.update(5);
  assert.equal(game.timer.remaining, 0);
});
