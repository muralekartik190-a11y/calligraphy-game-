export class Target {
  constructor() {
    this.x = 690;
    this.y = 305;
    this.radius = 13;
    this.focus = 0.82;
    this.phase = 0;
    this.serial = 0;
  }

  configure(level) {
    const settings = level.difficulty;
    this.radius = settings.targetRadius;
    this.focus = settings.focus;
    this.phase = this.serial * 1.71;
    this.x = 690;
    this.y = 305;
  }

  update(dt, level) {
    const settings = level.difficulty;
    this.phase += dt * settings.speed;
    this.x = 495 + Math.sin(this.phase * 0.72) * 235;
    this.y = 310 + Math.sin(this.phase * 1.13) * 115;
  }

  respawn(level) {
    this.serial += 1;
    this.configure(level);
    this.phase += 0.8;
  }
}
