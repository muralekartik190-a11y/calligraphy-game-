const STORAGE_KEY = "g1197.calligraphy-aperture.progress";

export function getBrowserStorage() {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch (error) {
    console.warn("Browser storage is unavailable; progress will not persist.", error);
    return undefined;
  }
}

export class ProgressStore {
  constructor(storage) {
    this.storage = storage;
    this.highScore = 0;
    if (!storage) return;

    try {
      const saved = JSON.parse(storage.getItem(STORAGE_KEY) || "{}");
      if (Number.isSafeInteger(saved.highScore) && saved.highScore >= 0) {
        this.highScore = saved.highScore;
      }
    } catch (error) {
      console.warn("Saved game progress could not be loaded.", error);
    }
  }

  recordScore(score) {
    if (!Number.isSafeInteger(score) || score < 0) {
      throw new RangeError("A saved high score must be a non-negative safe integer.");
    }
    if (score <= this.highScore) return false;

    this.highScore = score;
    if (this.storage) {
      try {
        this.storage.setItem(STORAGE_KEY, JSON.stringify({ highScore: score }));
      } catch (error) {
        console.warn("Game progress could not be saved.", error);
      }
    }
    return true;
  }
}
