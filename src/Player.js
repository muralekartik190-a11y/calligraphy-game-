const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export class Player {
  constructor() {
    this.x = 480;
    this.y = 330;
    this.vx = 0;
    this.vy = 0;
    this.acceleration = 690;
    this.friction = 5.2;
    this.maxSpeed = 255;
    this.aim = null;
  }

  setAim(point) {
    this.aim = point;
  }

  update(dt, input) {
    const movement = input.movement;
    if (this.aim) {
      const dx = this.aim.x - this.x;
      const dy = this.aim.y - this.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 4) {
        movement.x = dx / distance;
        movement.y = dy / distance;
      } else {
        movement.x = 0;
        movement.y = 0;
      }
    }

    this.vx += movement.x * this.acceleration * dt;
    this.vy += movement.y * this.acceleration * dt;
    const drag = Math.exp(-this.friction * dt);
    this.vx *= drag;
    this.vy *= drag;
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > this.maxSpeed) {
      this.vx = (this.vx / speed) * this.maxSpeed;
      this.vy = (this.vy / speed) * this.maxSpeed;
    }
    this.x = clamp(this.x + this.vx * dt, 190, 790);
    this.y = clamp(this.y + this.vy * dt, 175, 450);
  }

  reset() {
    this.x = 480;
    this.y = 330;
    this.vx = 0;
    this.vy = 0;
    this.aim = null;
  }
}
