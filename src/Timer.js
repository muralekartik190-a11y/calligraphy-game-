export class Timer {
  constructor(duration = 75, maximum = 120) {
    this.duration = duration;
    this.maximum = maximum;
    this.remaining = duration;
  }

  reset(duration = this.duration, maximum = this.maximum) {
    this.duration = duration;
    this.maximum = maximum;
    this.remaining = duration;
  }

  extend(seconds) {
    const previous = this.remaining;
    this.remaining = Math.min(this.maximum, this.remaining + seconds);
    return this.remaining - previous;
  }

  update(dt, active) {
    if (active && this.remaining > 0) {
      this.remaining = Math.max(0, this.remaining - dt);
    }
  }

  get expired() {
    return this.remaining <= 0;
  }

  get display() {
    const seconds = Math.ceil(this.remaining);
    return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }
}
