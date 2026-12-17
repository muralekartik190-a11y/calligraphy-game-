const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export class Aperture {
  constructor(bladeCount = 8) {
    if (!Number.isSafeInteger(bladeCount) || bladeCount < 3) {
      throw new RangeError("An aperture requires at least three whole blades.");
    }
    this.bladeCount = bladeCount;
    this.minimumRadius = 30;
    this.maximumRadius = 73;
    this.radius = 56;
    this.targetRadius = 56;
    this.focus = 0.82;
    this.targetFocus = 0.82;
    this.rotation = 0;
    this.shutterTimer = 0;
    this.blades = Array.from({ length: bladeCount }, (_, index) => ({
      angle: (Math.PI * 2 * index) / bladeCount,
      phase: index * 0.19
    }));
    this.captureFlash = 0;
  }

  adjustRadius(amount) {
    if (!Number.isFinite(amount)) {
      throw new RangeError("Iris adjustments must be finite numbers.");
    }
    this.targetRadius = clamp(this.targetRadius + amount, this.minimumRadius, this.maximumRadius);
  }

  adjustFocus(amount) {
    if (!Number.isFinite(amount)) {
      throw new RangeError("Focus adjustments must be finite numbers.");
    }
    this.targetFocus = clamp(this.targetFocus + amount, 0.4, 1.35);
  }

  update(dt) {
    const blend = 1 - Math.exp(-dt * 8);
    this.radius += (this.targetRadius - this.radius) * blend;
    this.focus += (this.targetFocus - this.focus) * blend;
    this.rotation = (this.rotation + dt * 0.055) % (Math.PI * 2);
    this.captureFlash = Math.max(0, this.captureFlash - dt * 2.4);
    this.shutterTimer = Math.max(0, this.shutterTimer - dt * 5);
    this.blades.forEach((blade, index) => {
      blade.angle = (Math.PI * 2 * index) / this.bladeCount + this.rotation + Math.sin(this.rotation * 2 + blade.phase) * 0.012;
    });
  }

  flash() {
    this.captureFlash = 1;
    this.shutterTimer = 1;
  }

  reset() {
    this.radius = this.targetRadius = 56;
    this.focus = this.targetFocus = 0.82;
    this.rotation = 0;
    this.captureFlash = 0;
    this.shutterTimer = 0;
  }
}
