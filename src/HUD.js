export class HUD {
  draw(ctx, state) {
    this.panel(ctx, 22, 18, 245, 76);
    ctx.fillStyle = "#72563a";
    ctx.font = "10px 'DM Mono', monospace";
    ctx.fillText(`STUDY 0${state.level.level}`, 39, 39);
    ctx.fillStyle = "#3e3024";
    ctx.font = "600 17px Georgia, serif";
    ctx.fillText(state.level.difficulty.label, 39, 62);
    ctx.fillStyle = "#816442";
    ctx.font = "10px 'DM Mono', monospace";
    ctx.fillText(`CAPTURES  ${state.level.capturesInLevel} / ${state.level.capturesToAdvance}`, 39, 80);

    this.panel(ctx, 772, 18, 166, 76);
    ctx.fillStyle = "#72563a";
    ctx.font = "10px 'DM Mono', monospace";
    ctx.fillText("STUDIO CLOCK", 789, 37);
    ctx.fillStyle = state.timer.remaining < 15 ? "#9d3e2e" : "#3e3024";
    ctx.font = "600 21px 'DM Mono', monospace";
    ctx.fillText(state.timer.display, 789, 61);
    ctx.fillStyle = "#816442";
    ctx.font = "8px 'DM Mono', monospace";
    ctx.fillText(`SCORE ${String(state.score).padStart(4, "0")}  CAP ${state.scoring.successfulCaptures}`, 789, 76);
    ctx.fillText(`ACCURACY ${Math.round(state.scoring.accuracy)}%`, 789, 88);

    this.panel(ctx, 22, 506, 916, 74, 0.9);
    this.drawReadout(ctx, 41, 530, "IRIS OPENING", `${Math.round(state.aperture.radius)} mm`, state.aperture.radius / state.aperture.maximumRadius);
    this.drawReadout(ctx, 261, 530, "OPTICAL FOCUS", `${state.aperture.focus.toFixed(2)} d`, state.aperture.focus / 1.35);
    this.drawReadout(ctx, 481, 530, "COMBO MULTIPLIER", `×${state.combo.multiplier}  ·  ${state.combo.count}`, Math.min(1, state.combo.count / 10));

    const feedback = state.feedback;
    ctx.fillStyle = feedback.aligned ? "#42715a" : "#72563a";
    ctx.font = "bold 9px 'DM Mono', monospace";
    ctx.fillText(`${feedback.text} · ${state.focusResult.sharpness}%`, 701, 529);
    ctx.fillStyle = "#8b765b";
    ctx.font = "8px 'DM Mono', monospace";
    ctx.fillText(`DIST ${Math.round(state.focusResult.distance)} px  ·  SILHOUETTE ${state.focusResult.sizeRatio.toFixed(2)}× IRIS`, 701, 542);
    ctx.fillText("WASD / ARROWS MOVE   ·   RIGHT-DRAG AIM", 701, 555);
    ctx.fillText("WHEEL / - + IRIS   ·   Q E FOCUS   ·   CLICK / SPACE CAPTURE", 701, 566);
    ctx.fillText("R RESTART   ·   ESC PAUSE", 701, 577);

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
