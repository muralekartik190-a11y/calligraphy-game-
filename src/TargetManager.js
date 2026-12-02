import { Target } from "./Target.js";

export class TargetManager {
  constructor(level) {
    this.targets = [];
    this.nextId = 1;
    this.currentLevel = level.level;
    this.fill(level);
  }

  update(dt, level) {
    this.targets.forEach((target) => target.update(dt, level));
  }

  despawn(targetId) {
    const index = this.targets.findIndex((target) => target.id === targetId);
    if (index < 0) return null;
    const [target] = this.targets.splice(index, 1);
    this.targets.forEach((remaining, slot) => {
      remaining.slot = slot;
    });
    return target;
  }

  fill(level) {
    while (this.targets.length < level.difficulty.targetCount) {
      const target = new Target(this.nextId, this.targets.length, level);
      this.nextId += 1;
      this.targets.push(target);
    }
  }

  syncLevel(level) {
    if (level.level !== this.currentLevel) {
      this.currentLevel = level.level;
      this.targets.forEach((target, index) => {
        target.slot = index;
        target.configure(level);
        target.update(0, level);
      });
    }
    this.fill(level);
  }

  reset(level) {
    this.targets = [];
    this.nextId = 1;
    this.currentLevel = level.level;
    this.fill(level);
  }
}
