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
    this.completedLevels = [];
    this.settings = { volume: 0.35, muted: false };
    if (!storage) return;

    try {
      const saved = JSON.parse(storage.getItem(STORAGE_KEY) || "{}");
      if (Number.isSafeInteger(saved.highScore) && saved.highScore >= 0) {
        this.highScore = saved.highScore;
      }
      if (Array.isArray(saved.completedLevels)) {
        this.completedLevels = [...new Set(
          saved.completedLevels.filter((level) => level === 1 || level === 2)
        )].sort();
      }
      if (saved.settings && typeof saved.settings === "object") {
        if (Number.isFinite(saved.settings.volume) &&
          saved.settings.volume >= 0 && saved.settings.volume <= 1) {
          this.settings.volume = saved.settings.volume;
        }
        if (typeof saved.settings.muted === "boolean") {
          this.settings.muted = saved.settings.muted;
        }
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
    this.save();
    return true;
  }

  completeLevel(level) {
    if (level !== 1 && level !== 2) {
      throw new RangeError(`Unsupported completed level: ${level}`);
    }
    if (this.completedLevels.includes(level)) return false;
    this.completedLevels.push(level);
    this.completedLevels.sort();
    this.save();
    return true;
  }

  setAudioSettings(volume, muted) {
    if (!Number.isFinite(volume) || volume < 0 || volume > 1 || typeof muted !== "boolean") {
      throw new RangeError("Audio settings must use a volume from 0 to 1 and a boolean mute state.");
    }
    if (this.settings.volume === volume && this.settings.muted === muted) return false;
    this.settings = { volume, muted };
    this.save();
    return true;
  }

  save() {
    if (!this.storage) return;
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify({
        highScore: this.highScore,
        completedLevels: this.completedLevels,
        settings: this.settings
      }));
    } catch (error) {
      console.warn("Game progress could not be saved.", error);
    }
  }
}
