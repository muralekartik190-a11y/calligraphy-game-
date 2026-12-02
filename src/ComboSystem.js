export class ComboSystem {
  constructor() {
    this.count = 0;
    this.best = 0;
  }

  hit() {
    this.count += 1;
    this.best = Math.max(this.best, this.count);
    return this.multiplier;
  }

  capture(classification) {
    if (classification !== "clean" && classification !== "perfect") {
      throw new Error(`Cannot build a combo from a ${classification} capture.`);
    }
    const multiplier = this.hit();
    const baseTime = classification === "perfect" ? 5 : 2;
    const streakBonus = this.count > 0 && this.count % 5 === 0 ? 2 : 0;
    return { multiplier, timeBonus: baseTime + streakBonus, streakBonus };
  }

  miss() {
    this.count = 0;
  }

  reset() {
    this.count = 0;
    this.best = 0;
  }

  get multiplier() {
    return Math.min(5, 1 + Math.floor(this.count / 3));
  }
}
