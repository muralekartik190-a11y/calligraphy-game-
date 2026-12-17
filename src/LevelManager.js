export class LevelManager {
  constructor() {
    this.level = 1;
    this.capturesInLevel = 0;
    this.capturesToAdvance = 4;
    this.laneCaptures = [0, 0];
    this.complete = false;
  }

  capture(target) {
    if (this.complete || !target || !this.acceptsTarget(target)) return false;
    if (this.level === 2) this.laneCaptures[target.lane] += 1;
    this.capturesInLevel += 1;
    if (this.capturesInLevel < this.capturesToAdvance) return false;
    if (this.level === 1) {
      this.level = 2;
      this.capturesInLevel = 0;
      this.capturesToAdvance = 6;
      this.laneCaptures = [0, 0];
      return true;
    }
    this.complete = true;
    return true;
  }

  reset() {
    this.level = 1;
    this.capturesInLevel = 0;
    this.capturesToAdvance = 4;
    this.laneCaptures = [0, 0];
    this.complete = false;
  }

  begin(levelNumber) {
    if (levelNumber !== 1 && levelNumber !== 2) {
      throw new RangeError(`Unsupported level: ${levelNumber}`);
    }
    this.reset();
    if (levelNumber === 2) {
      this.level = 2;
      this.capturesToAdvance = 6;
    }
  }

  acceptsTarget(target) {
    return Boolean(target) && (this.level === 1 || target.lane === this.requiredLane);
  }

  get requiredLane() {
    return this.level === 2 ? this.capturesInLevel % 2 : null;
  }

  get requiredLaneLabel() {
    return this.requiredLane === 0 ? "LEFT" : this.requiredLane === 1 ? "RIGHT" : "";
  }

  get difficulty() {
    return this.level === 1
      ? {
          speed: 0.72,
          targetCount: 1,
          targetScale: 16,
          focus: 0.82,
          timeLimit: 100,
          maxTime: 120,
          activeHazards: false,
          label: "THE FIRST STROKE"
        }
      : {
          speed: 1.35,
          targetCount: 2,
          targetScale: 19,
          focus: 1.12,
          timeLimit: 65,
          maxTime: 90,
          activeHazards: true,
          label: "THE DEEPER STUDY"
        };
  }
}
