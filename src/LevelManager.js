export class LevelManager {
  constructor() {
    this.level = 1;
    this.capturesInLevel = 0;
    this.capturesToAdvance = 4;
    this.complete = false;
  }

  capture() {
    if (this.complete) return false;
    this.capturesInLevel += 1;
    if (this.capturesInLevel < this.capturesToAdvance) return false;
    if (this.level === 1) {
      this.level = 2;
      this.capturesInLevel = 0;
      return true;
    }
    this.complete = true;
    return true;
  }

  reset() {
    this.level = 1;
    this.capturesInLevel = 0;
    this.complete = false;
  }

  get difficulty() {
    return this.level === 1
      ? { speed: 1, targetCount: 2, targetScale: 16, focus: 0.82, label: "THE FIRST STROKE" }
      : { speed: 1.35, targetCount: 3, targetScale: 19, focus: 1.12, label: "THE DEEPER STUDY" };
  }
}
