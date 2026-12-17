import { HUD } from "./HUD.js";
import { GAME_MODES, MENU_MODES } from "./GameModes.js";

const TAU = Math.PI * 2;
const GAMEPLAY_MODES = new Set([
  GAME_MODES.PLAYING,
  GAME_MODES.PAUSED,
  GAME_MODES.LEVEL_COMPLETE,
  GAME_MODES.GAME_OVER,
  GAME_MODES.GAME_COMPLETE
]);

export class Renderer {
  constructor(ctx, menuSystem, options = {}) {
    this.ctx = ctx;
    this.hud = new HUD();
    this.menuSystem = menuSystem;
    this.reducedMotion = options.reducedMotion || false;
    this.backgroundCanvas = null;
    this.backgroundCtx = null;
    this.backgroundLevel = null;
    const surface = ctx.canvas;
    if (surface?.ownerDocument) {
      this.backgroundCanvas = surface.ownerDocument.createElement("canvas");
      this.backgroundCanvas.width = 960;
      this.backgroundCanvas.height = 600;
      this.backgroundCtx = this.backgroundCanvas.getContext("2d");
    }
    this.particles = Array.from({ length: 28 }, (_, index) => ({
      x: (index * 173 + 87) % 950,
      y: (index * 97 + 31) % 460,
      phase: index * 1.73,
      size: 0.7 + (index % 4) * 0.35
    }));
    this.elapsed = 0;
  }

  render(state, dt) {
    if (!this.reducedMotion) this.elapsed += dt;
    this.drawBackground(state.level);
    if (!this.reducedMotion) this.drawParticles();
    if (GAMEPLAY_MODES.has(state.mode)) {
      this.drawInkSpills(state.hazards);
      this.drawTargets(state.targets.targets, state.focusResult);
      this.drawAperture(state.player, state.aperture, state.feedback);
      this.drawCameraFlash(state.aperture.captureFlash);
      this.drawTimerUrgency(state.timer);
      this.hud.draw(this.ctx, state);
      state.effects.draw(this.ctx);
    }
    if (MENU_MODES.has(state.mode)) this.menuSystem.draw(this.ctx, state, this.elapsed);
  }

  drawBackground(level) {
    if (!this.backgroundCtx) {
      this.drawStudio(level);
      return;
    }
    if (this.backgroundLevel !== level.level) {
      const foreground = this.ctx;
      this.ctx = this.backgroundCtx;
      this.drawStudio(level);
      this.ctx = foreground;
      this.backgroundLevel = level.level;
    }
    this.ctx.drawImage(this.backgroundCanvas, 0, 0);
  }

  drawStudio(level) {
    const ctx = this.ctx;
    const paper = ctx.createLinearGradient(0, 0, 960, 600);
    paper.addColorStop(0, "#e5d3aa");
    paper.addColorStop(0.52, "#d5bd8d");
    paper.addColorStop(1, "#c8aa77");
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 960, 600);

    const light = ctx.createRadialGradient(473, 245, 12, 473, 245, 550);
    light.addColorStop(0, "rgba(255, 246, 216, .45)");
    light.addColorStop(1, "rgba(78, 48, 25, .19)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 960, 600);

    for (let i = 0; i < 145; i += 1) {
      const x = (i * 193 + 37) % 960;
      const y = (i * 127 + 21) % 600;
      const length = 4 + (i % 7) * 2;
      ctx.strokeStyle = i % 3 === 0 ? "rgba(92, 63, 37, .075)" : "rgba(255, 249, 226, .12)";
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + length, y + ((i % 5) - 2) * 0.5);
      ctx.stroke();
    }

    this.drawLaneLayout(level);
    this.drawStain(122, 161, 52, 0.15);
    this.drawStain(833, 352, 70, 0.09);
    ctx.strokeStyle = "rgba(111, 76, 43, .22)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(38, 111);
    ctx.lineTo(922, 111);
    ctx.stroke();
    ctx.strokeStyle = "rgba(111, 76, 43, .13)";
    ctx.beginPath();
    ctx.moveTo(42, 116);
    ctx.lineTo(918, 116);
    ctx.stroke();

    this.drawWallScroll(784, 136);
    this.drawCalligraphy(166, 152);
    this.drawCalligraphy(744, 240);
    this.drawStudioTools();
    this.drawDesk();
    this.drawVignette();
  }

  drawLaneLayout(level) {
    if (level.level !== 2) return;
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(80, 57, 35, .035)";
    ctx.fillRect(72, 126, 400, 352);
    ctx.fillStyle = "rgba(255, 246, 220, .08)";
    ctx.fillRect(488, 126, 400, 352);
    ctx.strokeStyle = "rgba(91, 63, 39, .24)";
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(480, 126);
    ctx.lineTo(480, 478);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(91, 63, 39, .56)";
    ctx.font = "9px 'DM Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText("LEFT LANE", 272, 145);
    ctx.fillText("RIGHT LANE", 688, 145);
    ctx.textAlign = "start";
  }

  drawStain(x, y, radius, opacity) {
    const ctx = this.ctx;
    const gradient = ctx.createRadialGradient(x, y, 2, x, y, radius);
    gradient.addColorStop(0, `rgba(51, 35, 25, ${opacity})`);
    gradient.addColorStop(0.45, `rgba(69, 45, 28, ${opacity * 0.55})`);
    gradient.addColorStop(1, "rgba(69, 45, 28, 0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  }

  drawWallScroll(x, y) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = "rgba(54, 35, 21, .24)";
    ctx.shadowBlur = 9;
    ctx.fillStyle = "#a98152";
    ctx.fillRect(-5, 0, 103, 5);
    ctx.fillStyle = "#e8d8b5";
    ctx.fillRect(0, 5, 93, 101);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(91, 56, 35, .2)";
    ctx.strokeRect(4, 9, 85, 93);
    ctx.fillStyle = "rgba(36, 31, 26, .55)";
    ctx.font = "31px serif";
    ctx.fillText("静", 30, 48);
    ctx.font = "25px serif";
    ctx.fillText("墨", 34, 81);
    ctx.fillStyle = "#bd9865";
    ctx.fillRect(-5, 105, 103, 5);
    ctx.beginPath();
    ctx.moveTo(43, 110);
    ctx.lineTo(49, 122);
    ctx.lineTo(55, 110);
    ctx.fill();
    ctx.restore();
  }

  drawCalligraphy(x, y) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.08);
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = "#342c25";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.quadraticCurveTo(22, 12, 42, 0);
    ctx.moveTo(19, -10);
    ctx.quadraticCurveTo(12, 20, 7, 37);
    ctx.moveTo(8, 24);
    ctx.quadraticCurveTo(24, 31, 38, 24);
    ctx.moveTo(25, 4);
    ctx.quadraticCurveTo(38, 16, 48, 28);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, 43);
    ctx.quadraticCurveTo(32, 46, 44, 40);
    ctx.stroke();
    ctx.restore();
  }

  drawStudioTools() {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.88;
    // A slim brush resting across a carved wooden holder.
    ctx.translate(89, 458);
    ctx.rotate(-0.38);
    ctx.fillStyle = "#69462d";
    ctx.fillRect(-6, -8, 170, 12);
    ctx.fillStyle = "#c29a61";
    ctx.fillRect(116, -8, 12, 12);
    ctx.fillStyle = "#31251e";
    ctx.beginPath();
    ctx.moveTo(164, -8);
    ctx.lineTo(192, -2);
    ctx.lineTo(164, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(49, 37, 30, .65)";
    ctx.fillRect(-2, -8, 4, 12);
    ctx.restore();

    // Inkstone with a shallow pool and a few wet highlights.
    ctx.save();
    ctx.translate(833, 457);
    ctx.fillStyle = "#44352b";
    ctx.beginPath();
    ctx.ellipse(0, 8, 51, 25, -0.05, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#665141";
    ctx.beginPath();
    ctx.ellipse(0, 2, 45, 20, -0.05, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#201c19";
    ctx.beginPath();
    ctx.ellipse(-4, 0, 29, 11, -0.08, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(223, 195, 146, .45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(-4, -2, 21, 6, -0.08, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.restore();
    this.drawStain(815, 435, 29, 0.18);
  }

  drawDesk() {
    const ctx = this.ctx;
    const wood = ctx.createLinearGradient(0, 483, 0, 600);
    wood.addColorStop(0, "#826043");
    wood.addColorStop(0.12, "#68492f");
    wood.addColorStop(1, "#3b2b21");
    ctx.fillStyle = wood;
    ctx.fillRect(0, 486, 960, 114);
    ctx.fillStyle = "#a77a4b";
    ctx.fillRect(0, 486, 960, 5);
    ctx.fillStyle = "rgba(235, 196, 132, .18)";
    ctx.fillRect(0, 493, 960, 1);
    for (let i = 0; i < 14; i += 1) {
      const y = 503 + i * 7;
      ctx.strokeStyle = i % 2 ? "rgba(31, 22, 17, .14)" : "rgba(211, 165, 104, .12)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(210, y - 4, 560, y + 6, 960, y - 3);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(28, 21, 17, .25)";
    ctx.fillRect(0, 493, 960, 5);
  }

  drawVignette() {
    const ctx = this.ctx;
    const vignette = ctx.createRadialGradient(480, 270, 230, 480, 280, 620);
    vignette.addColorStop(0, "rgba(65, 42, 24, 0)");
    vignette.addColorStop(1, "rgba(48, 31, 19, .23)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, 960, 600);
  }

  drawParticles() {
    const ctx = this.ctx;
    this.particles.forEach((particle) => {
      const drift = this.elapsed * (5 + particle.size * 2);
      const y = ((particle.y - drift) % 470 + 470) % 470;
      const opacity = 0.14 + (Math.sin(this.elapsed * 1.5 + particle.phase) + 1) * 0.08;
      ctx.fillStyle = `rgba(42, 33, 25, ${opacity})`;
      ctx.beginPath();
      ctx.arc(particle.x + Math.sin(this.elapsed + particle.phase) * 3, y, particle.size, 0, TAU);
      ctx.fill();
    });
  }

  drawInkSpills(hazards) {
    const ctx = this.ctx;
    hazards.spills.forEach((spill) => {
      if (spill.state === "inactive" || spill.radius <= 0) return;
      ctx.save();
      ctx.translate(spill.x, spill.y);
      if (spill.state === "warning") {
        const pulse = 0.55 + (Math.sin(this.elapsed * 9) + 1) * 0.2;
        ctx.strokeStyle = `rgba(157, 76, 43, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, spill.radius + 5, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(157, 76, 43, ${pulse})`;
        ctx.font = "bold 16px 'DM Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("!", 0, 0);
      } else {
        const radius = spill.radius * (1 + Math.sin(this.elapsed * 3 + spill.lane) * 0.035);
        const ink = ctx.createRadialGradient(-radius * 0.2, -radius * 0.25, 2, 0, 0, radius);
        ink.addColorStop(0, "rgba(35, 29, 25, .92)");
        ink.addColorStop(0.65, "rgba(39, 31, 26, .86)");
        ink.addColorStop(1, "rgba(48, 34, 26, .14)");
        ctx.fillStyle = ink;
        ctx.beginPath();
        for (let index = 0; index < 12; index += 1) {
          const angle = (TAU * index) / 12;
          const irregularity = 0.88 + ((index * 7 + spill.lane * 3) % 5) * 0.035;
          const x = Math.cos(angle) * radius * irregularity;
          const y = Math.sin(angle) * radius * irregularity * 0.78;
          if (index === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "rgba(30, 25, 22, .58)";
        ctx.beginPath();
        ctx.ellipse(radius * 0.18, -radius * 0.1, radius * 0.25, radius * 0.13, -0.3, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "rgba(36, 28, 23, .6)";
        for (let index = 0; index < 4; index += 1) {
          const angle = this.elapsed * 0.2 + (TAU * index) / 4;
          ctx.beginPath();
          ctx.arc(Math.cos(angle) * radius * 0.9, Math.sin(angle) * radius * 0.7, 2.2, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    });
  }

  drawTargets(targets, focusResult) {
    for (const target of targets) this.drawTarget(target, focusResult);
  }

  drawTarget(target, focusResult) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(target.x, target.y);
    ctx.rotate(target.rotation);
    ctx.scale(target.scale, target.scale);
    const active = focusResult.target?.id === target.id;
    const ready = active && focusResult.valid && focusResult.captureAllowed !== false;
    ctx.strokeStyle = ready ? "rgba(65, 113, 90, .9)" : "rgba(64, 42, 29, .62)";
    ctx.lineWidth = 1 / target.scale;
    ctx.setLineDash([0.14, 0.22]);
    ctx.beginPath();
    ctx.arc(0, 0, 1.45, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    target.shape.vertices.forEach(([x, y], index) => {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = "rgba(39, 31, 25, .88)";
    ctx.fill();
    ctx.strokeStyle = "rgba(33, 26, 21, .5)";
    ctx.lineWidth = 0.025;
    ctx.stroke();
    ctx.strokeStyle = "rgba(232, 216, 184, .56)";
    ctx.lineWidth = 0.035;
    target.shape.marks?.forEach((mark) => {
      ctx.beginPath();
      mark.forEach(([x, y], index) => {
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    });
    ctx.fillStyle = ready ? "#6d9a74" : "#c99a61";
    ctx.beginPath();
    ctx.arc(0, -1.32, 0.055, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  drawAperture(player, aperture, feedback) {
    const ctx = this.ctx;
    const open = aperture.radius;
    const outer = 88;
    const focused = feedback.aligned;
    ctx.save();
    ctx.translate(player.x, player.y);

    ctx.shadowColor = "rgba(36, 27, 21, .32)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "rgba(58, 44, 34, .18)";
    ctx.beginPath();
    ctx.arc(0, 2, outer + 7, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle = "#48372b";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, outer - 3, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = "#b68a53";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, outer - 8, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = "rgba(231, 197, 138, .62)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, outer + 2, 0, TAU);
    ctx.stroke();

    aperture.blades.forEach((blade, index) => {
      const angle = blade.angle;
      const extent = (TAU / aperture.bladeCount) * 0.76;
      ctx.save();
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(open * Math.cos(-extent / 2), open * Math.sin(-extent / 2));
      ctx.quadraticCurveTo(open + 15, -12, outer - 14, -extent * 20);
      ctx.lineTo(outer - 10, extent * 23);
      ctx.quadraticCurveTo(open + 11, 13, open * Math.cos(extent / 2), open * Math.sin(extent / 2));
      ctx.closePath();
      const shade = 49 + (index % 3) * 8;
      ctx.fillStyle = `rgb(${shade}, ${shade - 9}, ${shade - 17})`;
      ctx.strokeStyle = "rgba(220, 184, 127, .46)";
      ctx.lineWidth = 1.2;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    ctx.strokeStyle = focused ? "rgba(90, 150, 112, .95)" : "rgba(188, 148, 92, .85)";
    ctx.lineWidth = focused ? 2.6 : 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, open, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = "rgba(39, 31, 25, .55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, open - 3, 0, TAU);
    ctx.stroke();

    if (aperture.shutterTimer > 0) {
      ctx.fillStyle = `rgba(27, 21, 17, ${aperture.shutterTimer * 0.72})`;
      ctx.beginPath();
      ctx.arc(0, 0, open * 0.58, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 242, 211, ${aperture.shutterTimer * 0.85})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, open * 0.68, 0, TAU);
      ctx.stroke();
    }

    for (let i = 0; i < 12; i += 1) {
      const angle = (TAU * i) / 12;
      const x = Math.cos(angle) * (outer + 1);
      const y = Math.sin(angle) * (outer + 1);
      ctx.fillStyle = i % 3 === 0 ? "#d4b47e" : "#352a23";
      ctx.beginPath();
      ctx.arc(x, y, i % 3 === 0 ? 3 : 2, 0, TAU);
      ctx.fill();
    }

    this.drawAdjuster(ctx, -outer - 12, -9);
    this.drawCaptureIndicator(ctx, outer - 3, aperture.captureFlash, focused);
    ctx.fillStyle = "rgba(242, 222, 183, .8)";
    ctx.font = "10px 'DM Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText(`F ${aperture.focus.toFixed(2)}`, 0, outer + 20);
    ctx.restore();
  }

  drawCameraFlash(opacity) {
    if (opacity <= 0) return;
    const ctx = this.ctx;
    ctx.fillStyle = `rgba(255, 245, 221, ${opacity * 0.28})`;
    ctx.fillRect(0, 0, 960, 600);
  }

  drawTimerUrgency(timer) {
    if (timer.remaining > 10) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = `rgba(151, 42, 34, ${0.12 + timer.warningPulse * 0.22})`;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 954, 594);
    ctx.restore();
  }

  drawAdjuster(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#604632";
    ctx.strokeStyle = "#c59b63";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-8, -16, 17, 33, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#d5b27b";
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(230, 196, 140, .8)";
    ctx.beginPath();
    ctx.moveTo(12, -7);
    ctx.lineTo(22, -7);
    ctx.lineTo(22, 7);
    ctx.lineTo(12, 7);
    ctx.stroke();
    ctx.restore();
  }

  drawCaptureIndicator(ctx, radius, flash, aligned) {
    const angle = -Math.PI / 2;
    ctx.save();
    ctx.fillStyle = flash > 0 ? `rgba(181, 70, 42, ${0.6 + flash * 0.4})` : aligned ? "#75a17d" : "#ae7650";
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 8 + flash * 12;
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * radius, Math.sin(angle) * radius, 4 + flash * 2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}
