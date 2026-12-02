import assert from "node:assert/strict";
import test from "node:test";
import { Aperture } from "../src/Aperture.js";
import { ComboSystem } from "../src/ComboSystem.js";
import { FocusSystem } from "../src/FocusSystem.js";
import { Game } from "../src/Game.js";
import { LevelManager } from "../src/LevelManager.js";
import { Player } from "../src/Player.js";
import { ScoringSystem } from "../src/ScoringSystem.js";
import { TargetManager } from "../src/TargetManager.js";
import { Timer } from "../src/Timer.js";

test("target manager maintains multiple varied moving silhouette targets", () => {
  const level = new LevelManager();
  const targets = new TargetManager(level);
  assert.equal(targets.targets.length, 2);
  assert.notEqual(targets.targets[0].shape.name, targets.targets[1].shape.name);
  assert.notEqual(targets.targets[0].movementPattern, targets.targets[1].movementPattern);

  const before = targets.targets[0].x;
  targets.update(0.5, level);
  assert.notEqual(targets.targets[0].x, before);
  assert.ok(Number.isFinite(targets.targets[0].vx));
  assert.ok(targets.targets[0].worldCaptureZone.length >= 8);

  targets.despawn(targets.targets[0].id);
  targets.fill(level);
  assert.equal(targets.targets.length, 2);

  for (let capture = 0; capture < level.capturesToAdvance; capture += 1) level.capture();
  targets.syncLevel(level);
  assert.equal(level.level, 2);
  assert.equal(targets.targets.length, 3);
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

test("only a valid capture scores and extends the countdown", () => {
  globalThis.window = { addEventListener() {} };
  const canvas = {
    getContext: () => ({}),
    addEventListener() {}
  };
  const game = new Game(canvas);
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
  assert.equal(game.targets.targets.length, 2);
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
});
