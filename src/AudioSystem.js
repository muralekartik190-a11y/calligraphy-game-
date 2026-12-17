const SOUNDS = {
  move: { frequency: 138, duration: 0.045, type: "triangle", end: 104 },
  focus: { frequency: 420, duration: 0.075, type: "sine", end: 560 },
  shutter: { frequency: 210, duration: 0.18, type: "sawtooth", end: 68 },
  combo: { frequency: 520, duration: 0.24, type: "triangle", end: 880 },
  hazard: { frequency: 115, duration: 0.28, type: "sawtooth", end: 78 },
  victory: { frequency: 440, duration: 0.46, type: "sine", end: 880 },
  failure: { frequency: 180, duration: 0.42, type: "triangle", end: 72 }
};

export class AudioSystem {
  constructor(settings = {}) {
    this.context = null;
    this.master = null;
    this.volume = settings.volume ?? 0.35;
    this.muted = settings.muted ?? false;
    this.lastPlayed = new Map();
  }

  unlock() {
    if (typeof window === "undefined") return;
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      try {
        const context = new AudioContext();
        const master = context.createGain();
        master.gain.value = this.muted ? 0 : this.volume;
        master.connect(context.destination);
        this.context = context;
        this.master = master;
      } catch (error) {
        console.warn("Web Audio could not be initialized; continuing without sound.", error);
        return;
      }
    }
    if (this.context.state === "suspended") {
      this.context.resume().catch((error) => {
        console.warn("Audio could not be resumed.", error);
      });
    }
  }

  play(name) {
    const preset = SOUNDS[name];
    if (!preset || this.muted || this.volume <= 0) return;
    const now = this.context?.currentTime || 0;
    const throttle = name === "move" ? 0.14 : name === "focus" ? 0.08 : 0;
    if (now - (this.lastPlayed.get(name) || -Infinity) < throttle) return;
    this.lastPlayed.set(name, now);
    this.unlock();
    if (!this.context || !this.master) return;

    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.type = preset.type;
    oscillator.frequency.setValueAtTime(preset.frequency, this.context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(preset.end, this.context.currentTime + preset.duration);
    envelope.gain.setValueAtTime(0.0001, this.context.currentTime);
    envelope.gain.exponentialRampToValueAtTime(this.volume * 0.22, this.context.currentTime + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, this.context.currentTime + preset.duration);
    oscillator.connect(envelope);
    envelope.connect(this.master);
    oscillator.start();
    oscillator.stop(this.context.currentTime + preset.duration + 0.02);
  }

  setMuted(muted) {
    if (typeof muted !== "boolean") {
      throw new TypeError("Mute state must be a boolean.");
    }
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : this.volume, this.context.currentTime, 0.025);
  }

  toggleMuted() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setVolume(volume) {
    if (!Number.isFinite(volume)) {
      throw new RangeError("Volume must be a finite number.");
    }
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.master && !this.muted) {
      this.master.gain.setTargetAtTime(this.volume, this.context.currentTime, 0.025);
    }
  }

  async close() {
    if (!this.context) return;
    const context = this.context;
    this.context = null;
    this.master = null;
    try {
      await context.close();
    } catch (error) {
      console.warn("Web Audio could not be closed cleanly.", error);
    }
  }
}
