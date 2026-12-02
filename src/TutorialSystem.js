export class TutorialSystem {
  getMessage(level, focusResult) {
    if (level.level === 2) {
      return `ALTERNATE ${level.requiredLaneLabel} / ${level.requiredLaneLabel === "LEFT" ? "RIGHT" : "LEFT"} · AVOID THE INK SPILLS`;
    }
    if (level.capturesInLevel > 0) {
      return "CLEAN CAPTURES EXTEND TIME · KEEP YOUR COMBO ALIVE";
    }
    if (focusResult.valid) {
      return "SHARP ALIGNMENT · CLICK OR PRESS SPACE TO CAPTURE";
    }
    if (focusResult.reason === "focus") {
      return "TUNE FOCUS WITH Q / E · MATCH THE SILHOUETTE";
    }
    return "RIGHT-DRAG TO AIM · USE THE WHEEL TO ADJUST THE IRIS";
  }
}
