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
