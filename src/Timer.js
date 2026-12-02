export class Timer {
  constructor(duration = 75) {
    this.duration = duration;
    this.remaining = duration;
  }

  reset(duration = this.duration) {
    this.duration = duration;
    this.remaining = duration;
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
