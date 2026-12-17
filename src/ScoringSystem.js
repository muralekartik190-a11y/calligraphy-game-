const REWARDS = {
  1: { clean: 100, perfect: 225 },
  2: { clean: 160, perfect: 360 }
};

const MISS_PENALTIES = { blurry: 10, missed: 20 };

export class ScoringSystem {
  constructor() {
    this.reset();
  }

  award(classification, level, multiplier) {
    const base = REWARDS[level]?.[classification];
    if (base === undefined) {
      throw new Error(`Cannot award points for an invalid ${classification} capture.`);
    }
    if (!Number.isSafeInteger(multiplier) || multiplier < 1) {
      throw new RangeError("Score multipliers must be positive safe integers.");
    }
    const points = base * multiplier;
    this.total += points;
    this.attempts += 1;
    this.successfulCaptures += 1;
    return { points, base, perfectBonus: classification === "perfect" ? base - REWARDS[level].clean : 0 };
  }

  penalize(classification) {
    const penalty = MISS_PENALTIES[classification];
    if (penalty === undefined) {
      throw new Error(`Cannot penalize an invalid ${classification} capture.`);
    }
    this.total = Math.max(0, this.total - penalty);
    this.attempts += 1;
    this.missedCaptures += 1;
    return penalty;
  }

  reset() {
    this.total = 0;
    this.attempts = 0;
    this.successfulCaptures = 0;
    this.missedCaptures = 0;
  }

  get accuracy() {
    return this.attempts === 0 ? 100 : (this.successfulCaptures / this.attempts) * 100;
  }
}
