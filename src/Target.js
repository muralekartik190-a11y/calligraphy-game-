const TAU = Math.PI * 2;

const SILHOUETTES = [
  {
    name: "ink bloom",
    vertices: [[0, -1], [0.48, -0.78], [0.9, -0.25], [0.72, 0.38], [0.22, 0.88], [-0.38, 0.78], [-0.92, 0.18], [-0.62, -0.55]],
    marks: [[[-0.38, -0.34], [-0.08, 0.02], [0.3, 0.34]], [[0.35, -0.46], [0.05, -0.08], [-0.24, 0.36]]]
  },
  {
    name: "brush slash",
    vertices: [[-0.98, 0.34], [-0.72, -0.18], [-0.35, -0.48], [0.72, -0.86], [0.98, -0.61], [0.68, -0.16], [-0.38, 0.56], [-0.82, 0.72]],
    marks: [[[-0.72, 0.3], [-0.16, -0.06], [0.52, -0.48]]]
  },
  {
    name: "crescent",
    vertices: [[0.18, -1], [0.76, -0.72], [0.95, -0.14], [0.71, 0.5], [0.18, 0.92], [-0.48, 0.78], [-0.86, 0.28], [-0.8, -0.36], [-0.32, -0.84], [-0.08, -0.55], [-0.37, -0.18], [-0.4, 0.2], [-0.08, 0.48], [0.32, 0.44], [0.56, 0.12], [0.53, -0.26], [0.3, -0.54]]
  },
  {
    name: "seal mark",
    vertices: [[-0.72, -0.86], [0.08, -0.92], [0.84, -0.62], [0.92, 0.16], [0.62, 0.82], [-0.12, 0.94], [-0.84, 0.57], [-0.96, -0.12]],
    marks: [[[-0.46, -0.4], [0.38, -0.4], [0.38, 0.42], [-0.4, 0.42], [-0.4, -0.4]], [[-0.15, -0.55], [-0.15, 0.58]], [[0.12, -0.22], [0.48, 0.2]]]
  }
];

export class Target {
  constructor(id, slot, level) {
    this.id = id;
    this.slot = slot;
    this.x = 480;
    this.y = 305;
    this.vx = 0;
    this.vy = 0;
    this.scale = 16;
    this.baseScale = 16;
    this.rotation = 0;
    this.phase = 0;
    this.serial = id;
    this.shape = SILHOUETTES[(id - 1) % SILHOUETTES.length];
    this.normalizedRadius = 1;
    this.focus = 0.82;
    this.movementPattern = "sweep";
    this.configure(level);
    this.update(0, level);
  }

  configure(level) {
    const settings = level.difficulty;
    this.shape = SILHOUETTES[(this.id - 1) % SILHOUETTES.length];
    this.normalizedRadius = Math.max(...this.shape.vertices.map(([x, y]) => Math.hypot(x, y)));
    this.baseScale = settings.targetScale * (0.86 + ((this.id * 7) % 4) * 0.08);
    this.scale = this.baseScale;
    this.focus = settings.focus + [-0.035, 0.015, 0.05][this.id % 3];
    this.lane = level.level === 2 ? this.slot : null;
    this.movementPattern = level.level === 1
      ? "gentle drift"
      : ["sweep", "orbit"][(this.id - 1) % 2];
    this.phase = (this.id * 1.73 + this.slot * 2.21) % TAU;
    this.rotation = 0;
  }

  update(dt, level) {
    const speed = level.difficulty.speed;
    const levelOne = level.level === 1;
    const phaseRate = levelOne ? 0.52 : this.movementPattern === "orbit" ? 0.72 : 0.82;
    this.phase = (this.phase + dt * speed * phaseRate) % TAU;
    const phase = this.phase;
    const slotOffset = this.slot * 1.1;
    const laneCenter = this.lane === 0 ? 300 : this.lane === 1 ? 660 : 480;
    const horizontalRange = levelOne ? 175 : 78;
    const verticalRange = levelOne ? 52 : 70;

    if (this.movementPattern === "orbit") {
      const orbitX = levelOne ? 130 : 70;
      const orbitY = levelOne ? 45 : 62;
      this.x = laneCenter + Math.cos(phase) * orbitX;
      this.y = 308 + Math.sin(phase) * orbitY;
      this.vx = -Math.sin(phase) * orbitX * speed * phaseRate;
      this.vy = Math.cos(phase) * orbitY * speed * phaseRate;
    } else {
      const verticalRate = levelOne ? 0.62 : 0.76;
      this.x = laneCenter + Math.sin(phase) * horizontalRange;
      this.y = 308 + Math.sin(phase * verticalRate + slotOffset) * verticalRange;
      this.vx = Math.cos(phase) * horizontalRange * speed * phaseRate;
      this.vy = Math.cos(phase * verticalRate + slotOffset) * verticalRange * verticalRate * speed * phaseRate;
    }

    this.scale = this.baseScale * (1 + Math.sin(phase * 1.4 + this.id) * 0.045);
    this.rotation = Math.sin(phase * 0.55 + this.id) * 0.12;
  }

  get boundingRadius() {
    return this.normalizedRadius * this.scale;
  }

  farthestCapturePointDistance(x, y) {
    const cosine = Math.cos(this.rotation);
    const sine = Math.sin(this.rotation);
    let farthest = 0;
    for (const [localX, localY] of this.shape.vertices) {
      const worldX = this.x + (localX * cosine - localY * sine) * this.scale;
      const worldY = this.y + (localX * sine + localY * cosine) * this.scale;
      farthest = Math.max(farthest, Math.hypot(worldX - x, worldY - y));
    }
    return farthest;
  }

  get worldCaptureZone() {
    const cosine = Math.cos(this.rotation);
    const sine = Math.sin(this.rotation);
    return this.shape.vertices.map(([x, y]) => ({
      x: this.x + (x * cosine - y * sine) * this.scale,
      y: this.y + (x * sine + y * cosine) * this.scale
    }));
  }
}
