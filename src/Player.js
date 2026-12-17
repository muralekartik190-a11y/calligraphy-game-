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
    this.blockedByInk = false;
  }

  setAim(point) {
    this.aim = point;
  }

  update(dt, input, activeSpills = []) {
    this.blockedByInk = false;
    const movement = { x: input.movement.x, y: input.movement.y };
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
    const nextX = clamp(this.x + this.vx * dt, 190, 790);
    if (this.canMoveTo(nextX, this.y, activeSpills)) this.x = nextX;
    else {
      this.vx = 0;
      this.blockedByInk = true;
    }

    const nextY = clamp(this.y + this.vy * dt, 175, 450);
    if (this.canMoveTo(this.x, nextY, activeSpills)) this.y = nextY;
    else {
      this.vy = 0;
      this.blockedByInk = true;
    }
  }

  canMoveTo(x, y, activeSpills) {
    const playerRadius = 18;
    for (const spill of activeSpills) {
      const clearance = spill.radius + playerRadius;
      const currentDistance = Math.hypot(this.x - spill.x, this.y - spill.y);
      const moveX = x - this.x;
      const moveY = y - this.y;
      const moveLengthSquared = moveX * moveX + moveY * moveY;
      const projection = moveLengthSquared === 0
        ? 0
        : Math.max(0, Math.min(
          1,
          ((spill.x - this.x) * moveX + (spill.y - this.y) * moveY) / moveLengthSquared
        ));
      const closestX = this.x + moveX * projection;
      const closestY = this.y + moveY * projection;
      const closestDistance = Math.hypot(closestX - spill.x, closestY - spill.y);
      if (currentDistance >= clearance && closestDistance < clearance) return false;
      if (currentDistance < clearance && closestDistance < currentDistance) return false;
    }
    return true;
  }

  reset() {
    this.x = 480;
    this.y = 330;
    this.vx = 0;
    this.vy = 0;
    this.aim = null;
    this.blockedByInk = false;
  }
}
