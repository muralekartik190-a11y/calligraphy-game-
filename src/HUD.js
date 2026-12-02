export class HUD {
  draw(ctx, state) {
    this.panel(ctx, 22, 18, 245, 80);
    ctx.fillStyle = "#72563a";
    ctx.font = "10px 'DM Mono', monospace";
    ctx.fillText(`STUDY 0${state.level.level}`, 39, 35);
    ctx.fillStyle = "#3e3024";
    ctx.font = "600 15px Georgia, serif";
    ctx.fillText(state.level.difficulty.label, 39, 54);
    ctx.fillStyle = "#816442";
    ctx.font = "9px 'DM Mono', monospace";
    ctx.fillText(`CAPTURES  ${state.level.capturesInLevel} / ${state.level.capturesToAdvance}`, 39, 71);
    const targetProgress = state.level.level === 1
      ? `TARGET ${state.targets.targets.length}  ·  R RESTART  ·  ESC PAUSE`
      : `L ${state.level.laneCaptures[0]}  R ${state.level.laneCaptures[1]} · NEXT ${state.level.requiredLaneLabel} · R/ESC`;
    ctx.font = "8px 'DM Mono', monospace";
    ctx.fillText(targetProgress, 39, 87);

    this.panel(ctx, 772, 18, 166, 80);
    if (state.timer.remaining <= 10) {
      ctx.save();
      const urgency = 0.06 + state.timer.warningPulse * 0.15;
      ctx.fillStyle = `rgba(157, 50, 37, ${urgency})`;
      ctx.fillRect(772, 18, 166, 80);
      ctx.strokeStyle = `rgba(157, 50, 37, ${0.35 + state.timer.warningPulse * 0.55})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(773, 19, 164, 78);
      ctx.restore();
    }
    ctx.fillStyle = "#72563a";
    ctx.font = "10px 'DM Mono', monospace";
    ctx.fillText("STUDIO CLOCK", 789, 37);
    ctx.fillStyle = state.timer.remaining < 15 ? "#9d3e2e" : "#3e3024";
    ctx.font = "600 21px 'DM Mono', monospace";
    if (state.timer.remaining <= 10) {
      ctx.shadowColor = "#b54734";
      ctx.shadowBlur = 4 + state.timer.warningPulse * 9;
    }
    ctx.fillText(state.timer.display, 789, 61);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#816442";
    ctx.font = "8px 'DM Mono', monospace";
    ctx.fillText(`SCORE ${String(state.score).padStart(4, "0")}  CAP ${state.scoring.successfulCaptures}`, 789, 76);
    ctx.fillText(`ACCURACY ${Math.round(state.scoring.accuracy)}%`, 789, 91);

    this.panel(ctx, 280, 18, 400, 80);
    ctx.textAlign = "center";
    ctx.fillStyle = "#72563a";
    ctx.font = "9px 'DM Mono', monospace";
    ctx.fillText("G1197 · CALLIGRAPHY APERTURE", 480, 35);
    ctx.fillStyle = "#3e3024";
    ctx.font = "9px 'DM Mono', monospace";
    ctx.fillText(state.tutorial, 480, 54);
    ctx.fillStyle = state.hazards.phaseName === "active" ? "#a43f2e" :
      state.hazards.phaseName === "warning" ? "#9a6b27" : "#80694a";
    ctx.font = "8px 'DM Mono', monospace";
    ctx.fillText(state.level.difficulty.activeHazards ? state.hazards.warning : "INK HAZARDS OFF · TUTORIAL STUDIO", 480, 85);
    ctx.textAlign = "start";

    this.panel(ctx, 22, 506, 916, 74, 0.9);
    this.drawReadout(ctx, 41, 530, "IRIS OPENING", `${Math.round(state.aperture.radius)} mm`, state.aperture.radius / state.aperture.maximumRadius);
    this.drawReadout(ctx, 261, 530, "OPTICAL FOCUS", `${state.aperture.focus.toFixed(2)} d`, state.aperture.focus / 1.35);
    this.drawReadout(ctx, 481, 530, "COMBO MULTIPLIER", `×${state.combo.multiplier}  ·  ${state.combo.count}`, Math.min(1, state.combo.count / 10));

    const feedback = state.feedback;
    ctx.fillStyle = feedback.aligned ? "#42715a" : "#72563a";
    ctx.font = "bold 9px 'DM Mono', monospace";
    ctx.fillText(
      `${feedback.classification.toUpperCase()} · FOCUS ${Math.round(state.focusResult.focusAccuracy * 100)}% · SHARP ${state.focusResult.sharpness}%`,
      701,
      529
    );
    ctx.fillStyle = "#8b765b";
    ctx.font = "8px 'DM Mono', monospace";
    ctx.fillText(feedback.text, 701, 542);
    ctx.fillText(`DIST ${Math.round(state.focusResult.distance)} px  ·  SIZE ${state.focusResult.sizeRatio.toFixed(2)}× IRIS`, 701, 554);
    ctx.fillText("MOVE WASD / ARROWS   ·   AIM RIGHT-DRAG", 701, 565);
    ctx.fillText("WHEEL IRIS · Q / E FOCUS · CLICK / SPACE CAPTURE", 701, 576);

    if (state.paused || state.gameOver || state.level.complete) {
      this.drawOverlay(ctx, state);
    }
  }

  panel(ctx, x, y, width, height, alpha = 0.86) {
    ctx.save();
    ctx.fillStyle = `rgba(239, 222, 187, ${alpha})`;
    ctx.strokeStyle = "rgba(108, 78, 48, .34)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawReadout(ctx, x, y, label, value, ratio) {
    ctx.fillStyle = "#866d4c";
    ctx.font = "9px 'DM Mono', monospace";
    ctx.fillText(label, x, y);
    ctx.fillStyle = "#3e3024";
    ctx.font = "15px 'DM Mono', monospace";
    ctx.fillText(value, x, y + 20);
    ctx.fillStyle = "rgba(110, 82, 52, .22)";
    ctx.fillRect(x, y + 27, 145, 3);
    ctx.fillStyle = "#8a5940";
    ctx.fillRect(x, y + 27, 145 * Math.max(0, Math.min(1, ratio)), 3);
  }

  drawOverlay(ctx, state) {
    ctx.save();
    ctx.fillStyle = "rgba(37, 27, 20, .58)";
    ctx.fillRect(0, 0, 960, 600);
    ctx.fillStyle = "#f0dfc0";
    ctx.textAlign = "center";
    ctx.font = "600 36px Georgia, serif";
    const title = state.paused ? "A Moment of Stillness" :
      state.level.complete ? "The Study is Complete" : "The Ink has Settled";
    ctx.fillText(title, 480, 263);
    ctx.font = "13px 'DM Mono', monospace";
    const detail = state.paused ? "Press ESC to return to the studio" :
      state.level.complete ? `Final score  ${state.score}  ·  Press R to begin again` : "Press R to begin a fresh study";
    ctx.fillText(detail, 480, 294);
    ctx.restore();
  }
}
