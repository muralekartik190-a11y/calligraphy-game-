const validateDuration = (duration, maximum) => {
  if (!Number.isFinite(duration) || duration < 0 ||
    !Number.isFinite(maximum) || maximum < duration) {
    throw new RangeError("Timer duration and maximum must be finite, non-negative, and ordered.");
  }
};

export class Timer {
  constructor(duration = 75, maximum = 120) {
    validateDuration(duration, maximum);
    this.duration = duration;
    this.maximum = maximum;
    this.remaining = duration;
    this.warningPhase = 0;
  }

  reset(duration = this.duration, maximum = this.maximum) {
    validateDuration(duration, maximum);
    this.duration = duration;
    this.maximum = maximum;
    this.remaining = duration;
    this.warningPhase = 0;
  }

  configureLevel(duration, maximum) {
    validateDuration(duration, maximum);
    this.duration = duration;
    this.maximum = maximum;
    this.remaining = Math.min(this.remaining, maximum, duration);
    this.warningPhase = 0;
  }

  extend(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) {
      throw new RangeError("Timer extensions must be finite and non-negative.");
    }
    const previous = this.remaining;
    this.remaining = Math.min(this.maximum, this.remaining + seconds);
    return this.remaining - previous;
  }

  update(dt, active) {
    if (!active || this.remaining <= 0) return;
    const step = Math.max(0, dt);
    this.remaining = Math.max(0, this.remaining - step);
    if (this.remaining < 15) this.warningPhase += step * (this.remaining < 10 ? 11 : 5);
    else this.warningPhase = 0;
  }

  get expired() {
    return this.remaining <= 0;
  }

  get warningPulse() {
    return (Math.sin(this.warningPhase) + 1) / 2;
  }

  get display() {
    const seconds = Math.ceil(this.remaining);
    return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }
}
