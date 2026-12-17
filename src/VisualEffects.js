export class VisualEffects {
  constructor() {
    this.particles = [];
    this.popups = [];
    this.comboNotice = null;
    this.reducedMotion = false;
  }

  capture(target, points, classification, comboCount, multiplier, secondsAdded) {
    if (this.reducedMotion) return;
    for (let index = 0; index < 22; index += 1) {
      const angle = (Math.PI * 2 * index) / 22 + Math.random() * 0.18;
      const speed = 34 + Math.random() * 108;
      this.particles.push({
        x: target.x,
        y: target.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        size: 1.2 + Math.random() * 2.5
      });
    }

    this.popups.push({
      x: target.x,
      y: target.y - target.scale,
      points,
      classification,
      life: 1.15
    });
    this.comboNotice = {
      text: `${comboCount} STROKE STREAK  ·  ×${multiplier}  ·  +${secondsAdded.toFixed(1)}s`,
      life: 1.25
    };
  }

  update(dt) {
    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index];
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= Math.exp(-2.2 * dt);
      particle.vy *= Math.exp(-2.2 * dt);
      particle.life -= dt;
      if (particle.life <= 0) this.particles.splice(index, 1);
    }

    for (let index = this.popups.length - 1; index >= 0; index -= 1) {
      const popup = this.popups[index];
      popup.y -= 24 * dt;
      popup.life -= dt;
      if (popup.life <= 0) this.popups.splice(index, 1);
    }
    if (this.comboNotice) {
      this.comboNotice.life -= dt;
      if (this.comboNotice.life <= 0) this.comboNotice = null;
    }
  }

  draw(ctx) {
    this.particles.forEach((particle) => {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = "#34251d";
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    this.popups.forEach((popup) => {
      ctx.globalAlpha = Math.min(1, popup.life * 1.8);
      ctx.fillStyle = popup.classification === "perfect" ? "#a64c32" : "#413126";
      ctx.font = "bold 12px 'DM Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(`+${popup.points}  ${popup.classification.toUpperCase()}`, popup.x, popup.y);
    });
    ctx.globalAlpha = 1;

    if (this.comboNotice) {
      ctx.globalAlpha = Math.min(1, this.comboNotice.life * 1.8);
      ctx.fillStyle = "#4a3525";
      ctx.font = "bold 12px 'DM Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(this.comboNotice.text, 480, 145);
      ctx.globalAlpha = 1;
    }
  }

  reset() {
    this.particles = [];
    this.popups = [];
    this.comboNotice = null;
  }
}
