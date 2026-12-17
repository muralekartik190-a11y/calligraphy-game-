const CYCLE_LENGTH = 22;
const WARNING_LENGTH = 2.5;
const ACTIVE_LENGTH = 7;

export class InkSpillSystem {
  constructor() {
    this.elapsed = 0;
    this.currentLevel = 1;
    this.active = [];
    this.spills = [
      { lane: 0, x: 300, y: 308, baseRadius: 44, radius: 0, state: "inactive" },
      { lane: 1, x: 660, y: 308, baseRadius: 44, radius: 0, state: "inactive" }
    ];
    this.warning = "";
    this.phaseName = "clear";
  }

  update(dt, level) {
    if (!level.difficulty.activeHazards) {
      this.reset(level.level);
      return;
    }
    if (level.level !== this.currentLevel) this.reset(level.level);

    this.elapsed += dt;
    const phase = this.elapsed % CYCLE_LENGTH;
    this.spills.forEach((spill) => {
      spill.state = "inactive";
      spill.radius = 0;
    });
    this.active.length = 0;

    let warningLane = null;
    let activeLane = null;
    let activeElapsed = 0;
    if (phase < WARNING_LENGTH) {
      warningLane = 0;
    } else if (phase < WARNING_LENGTH + ACTIVE_LENGTH) {
      activeLane = 0;
      activeElapsed = phase - WARNING_LENGTH;
    } else if (phase < WARNING_LENGTH * 2 + ACTIVE_LENGTH) {
      warningLane = 1;
    } else if (phase < WARNING_LENGTH * 2 + ACTIVE_LENGTH * 2) {
      activeLane = 1;
      activeElapsed = phase - WARNING_LENGTH * 2 - ACTIVE_LENGTH;
    }

    if (warningLane !== null) {
      const spill = this.spills[warningLane];
      spill.state = "warning";
      spill.radius = 24 + Math.sin(this.elapsed * 8) * 3;
      this.phaseName = "warning";
      this.warning = `INK SPILL WARNING · ${warningLane === 0 ? "LEFT" : "RIGHT"} LANE`;
    } else if (activeLane !== null) {
      const spill = this.spills[activeLane];
      spill.state = "active";
      const spread = Math.min(1, activeElapsed / 0.9);
      const shrink = Math.min(1, (ACTIVE_LENGTH - activeElapsed) / 1.1);
      const eased = Math.min(spread, shrink);
      spill.radius = spill.baseRadius * eased;
      if (spill.radius > 0) this.active.push(spill);
      this.phaseName = "active";
      this.warning = `ACTIVE INK SPILL · ${activeLane === 0 ? "LEFT" : "RIGHT"} LANE`;
    } else {
      this.phaseName = "clear";
      this.warning = "INK SPILLS CLEAR · STUDIO BREATHING";
    }
  }

  get activeSpills() {
    return this.active;
  }

  get phaseRemaining() {
    const phase = this.elapsed % CYCLE_LENGTH;
    if (phase < WARNING_LENGTH) return WARNING_LENGTH - phase;
    if (phase < WARNING_LENGTH + ACTIVE_LENGTH) return WARNING_LENGTH + ACTIVE_LENGTH - phase;
    if (phase < WARNING_LENGTH * 2 + ACTIVE_LENGTH) {
      return WARNING_LENGTH * 2 + ACTIVE_LENGTH - phase;
    }
    if (phase < WARNING_LENGTH * 2 + ACTIVE_LENGTH * 2) {
      return WARNING_LENGTH * 2 + ACTIVE_LENGTH * 2 - phase;
    }
    return CYCLE_LENGTH - phase;
  }

  blocksPoint(x, y, padding = 0) {
    return this.activeSpills.some((spill) =>
      Math.hypot(x - spill.x, y - spill.y) < spill.radius + padding
    );
  }

  reset(level = this.currentLevel) {
    this.elapsed = 0;
    this.currentLevel = level;
    this.warning = "";
    this.phaseName = "clear";
    this.spills.forEach((spill) => {
      spill.state = "inactive";
      spill.radius = 0;
    });
    this.active.length = 0;
  }
}
