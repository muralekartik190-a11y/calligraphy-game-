import { GAME_MODES, MENU_MODES } from "./GameModes.js";

const makeButton = (id, label, y, x = 340, width = 280) => ({
  id,
  label,
  x,
  y,
  width,
  height: 44
});

const BUTTONS = {
  [GAME_MODES.MENU]: [
    makeButton("play", "BEGIN A STUDY", 286),
    makeButton("instructions", "HOW TO PLAY", 344),
    makeButton("settings", "SOUND & SETTINGS", 402)
  ],
  [GAME_MODES.LEVEL_SELECT]: [
    makeButton("level1", "LEVEL I  ·  TUTORIAL STUDIO", 270),
    makeButton("level2", "LEVEL II  ·  DUAL-TARGET STUDY", 330),
    makeButton("back", "BACK TO MENU", 414)
  ],
  [GAME_MODES.INSTRUCTIONS]: [
    makeButton("startTutorial", "BEGIN TUTORIAL", 397),
    makeButton("back", "BACK", 451)
  ],
  [GAME_MODES.SETTINGS]: [
    makeButton("mute", "SOUND: ON", 270),
    makeButton("volumeDown", "VOLUME −", 330, 340, 132),
    makeButton("volumeUp", "VOLUME +", 330, 488, 132),
    makeButton("back", "BACK", 402)
  ],
  [GAME_MODES.PAUSED]: [
    makeButton("resume", "RESUME", 278),
    makeButton("restart", "RESTART THIS LEVEL", 338),
    makeButton("menu", "RETURN TO MENU", 398)
  ],
  [GAME_MODES.LEVEL_COMPLETE]: [
    makeButton("continue", "BEGIN LEVEL II", 328),
    makeButton("menu", "RETURN TO MENU", 390)
  ],
  [GAME_MODES.GAME_OVER]: [
    makeButton("restart", "RETRY THIS LEVEL", 328),
    makeButton("menu", "RETURN TO MENU", 390)
  ],
  [GAME_MODES.GAME_COMPLETE]: [
    makeButton("replay", "PLAY AGAIN", 328),
    makeButton("menu", "RETURN TO MENU", 390)
  ]
};

const SCREEN_COPY = {
  [GAME_MODES.MENU]: ["G1197", "CALLIGRAPHY APERTURE · A STUDY IN INK & LIGHT"],
  [GAME_MODES.LEVEL_SELECT]: ["CHOOSE YOUR STUDY", "A gentle introduction or a two-lane ink challenge"],
  [GAME_MODES.INSTRUCTIONS]: ["THE WAY OF THE APERTURE", "Find the silhouette. Frame it. Bring it into focus."],
  [GAME_MODES.SETTINGS]: ["STUDIO SETTINGS", "Sound is synthesized locally with Web Audio."],
  [GAME_MODES.PAUSED]: ["A MOMENT OF STILLNESS", "The studio clock and ink have paused."],
  [GAME_MODES.LEVEL_COMPLETE]: ["TUTORIAL COMPLETE", "The dual-lane studio is ready. Alternate left and right."],
  [GAME_MODES.GAME_OVER]: ["THE INK HAS SETTLED", "Your study has ended. Return when you are ready."],
  [GAME_MODES.GAME_COMPLETE]: ["A COMPLETE STUDY", "Both levels are mastered. Your final score is shown below."]
};

const INSTRUCTION_LINES = [
  "WASD / ARROWS OR GAMEPAD MOVE · TOUCH D-PAD ON MOBILE",
  "Right-drag / touch-drag to aim",
  "Q / E OR BUMPERS FOCUS · WHEEL / TRIGGERS IRIS",
  "CLICK / SPACE / GAMEPAD A TO CAPTURE",
  "Clean strokes extend time and build a score-multiplying combo",
  "Level II requires alternating LEFT and RIGHT captures",
  "Ink warnings precede spills; active ink blocks movement and capture"
];

export class MenuSystem {
  constructor() {
    this.selectedIndex = new Map();
  }

  buttons(mode) {
    return BUTTONS[mode] || [];
  }

  buttonAt(mode, point) {
    return this.buttons(mode).find((button) =>
      point.x >= button.x &&
      point.x <= button.x + button.width &&
      point.y >= button.y &&
      point.y <= button.y + button.height
    ) || null;
  }

  moveSelection(mode, direction) {
    const buttons = this.buttons(mode);
    if (buttons.length === 0) return;
    const selected = this.selectedIndex.get(mode) || 0;
    this.selectedIndex.set(mode, (selected + direction + buttons.length) % buttons.length);
  }

  selectedButton(mode) {
    const buttons = this.buttons(mode);
    if (buttons.length === 0) return null;
    return buttons[this.selectedIndex.get(mode) || 0];
  }

  draw(ctx, state, elapsed) {
    if (!MENU_MODES.has(state.mode)) return;
    const isInGame = state.mode === GAME_MODES.PAUSED ||
      state.mode === GAME_MODES.LEVEL_COMPLETE ||
      state.mode === GAME_MODES.GAME_OVER ||
      state.mode === GAME_MODES.GAME_COMPLETE;

    ctx.save();
    ctx.fillStyle = isInGame ? "rgba(35, 25, 18, .67)" : "rgba(35, 25, 18, .36)";
    ctx.fillRect(0, 0, 960, 600);
    const card = isInGame ? { x: 290, y: 120, width: 380, height: 365 } :
      { x: 240, y: 92, width: 480, height: 416 };
    ctx.shadowColor = "rgba(27, 19, 14, .3)";
    ctx.shadowBlur = 22;
    ctx.fillStyle = "rgba(235, 219, 185, .96)";
    ctx.strokeStyle = "rgba(143, 104, 64, .75)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.width, card.height, 5);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    this.drawSeal(ctx, elapsed, isInGame ? 480 : 480, isInGame ? 173 : 157);
    const [title, subtitle] = SCREEN_COPY[state.mode];
    ctx.textAlign = "center";
    ctx.fillStyle = "#34281f";
    ctx.font = state.mode === GAME_MODES.MENU ? "600 34px Georgia, serif" : "600 22px Georgia, serif";
    ctx.fillText(title, 480, state.mode === GAME_MODES.MENU ? 225 : 201);
    ctx.fillStyle = "#796246";
    ctx.font = "10px 'DM Mono', monospace";
    ctx.fillText(subtitle, 480, state.mode === GAME_MODES.MENU ? 249 : 224);

    if (state.mode === GAME_MODES.INSTRUCTIONS) this.drawInstructions(ctx);
    if (state.mode === GAME_MODES.SETTINGS) this.drawAudioSettings(ctx, state.audio);
    if (state.mode === GAME_MODES.LEVEL_COMPLETE || state.mode === GAME_MODES.GAME_OVER ||
      state.mode === GAME_MODES.GAME_COMPLETE) {
      ctx.fillStyle = "#6d5136";
      ctx.font = "11px 'DM Mono', monospace";
      const scoreLabel = state.mode === GAME_MODES.LEVEL_COMPLETE
        ? `STUDY ${state.score}  ·  BEST ${state.highScore}`
        : `FINAL ${state.score}  ·  BEST ${state.highScore}  ·  ${Math.round(state.scoring.accuracy)}% ACC`;
      ctx.fillText(scoreLabel, 480, 259);
    }

    this.drawButtons(ctx, state, elapsed, card);
    ctx.restore();
  }

  drawSeal(ctx, elapsed, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(elapsed * 0.35) * 0.035);
    ctx.strokeStyle = "rgba(154, 104, 59, .42)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 23 + Math.sin(elapsed * 1.2) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#8c5940";
    ctx.font = "25px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("墨", 0, 1);
    ctx.restore();
  }

  drawInstructions(ctx) {
    ctx.textAlign = "center";
    ctx.fillStyle = "#604a35";
    ctx.font = "9px 'DM Mono', monospace";
    INSTRUCTION_LINES.forEach((line, index) => {
      ctx.fillText(line, 480, 258 + index * 19);
    });
  }

  drawAudioSettings(ctx, audio) {
    ctx.textAlign = "center";
    ctx.fillStyle = "#786044";
    ctx.font = "10px 'DM Mono', monospace";
    ctx.fillText(`MASTER VOLUME  ${Math.round(audio.volume * 100)}%`, 480, 245);
    ctx.fillStyle = "rgba(109, 81, 53, .2)";
    ctx.fillRect(360, 255, 240, 4);
    ctx.fillStyle = "#986846";
    ctx.fillRect(360, 255, 240 * audio.volume, 4);
  }

  drawButtons(ctx, state, elapsed, card) {
    const buttons = this.buttons(state.mode);
    const selected = this.selectedButton(state.mode);
    buttons.forEach((button) => {
      const pointer = state.pointer;
      const hovered = pointer &&
        pointer.x >= button.x && pointer.x <= button.x + button.width &&
        pointer.y >= button.y && pointer.y <= button.y + button.height;
      const focused = selected?.id === button.id;
      const pulse = hovered || focused ? 0.06 + (Math.sin(elapsed * 4) + 1) * 0.025 : 0;
      ctx.fillStyle = hovered || focused ? `rgba(140, 91, 56, ${0.14 + pulse})` : "rgba(120, 84, 53, .07)";
      ctx.strokeStyle = hovered || focused ? "#9a6845" : "rgba(120, 84, 53, .45)";
      ctx.lineWidth = hovered || focused ? 1.5 : 1;
      ctx.beginPath();
      ctx.roundRect(button.x, button.y, button.width, button.height, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#433326";
      ctx.font = "10px 'DM Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.buttonLabel(button, state), button.x + button.width / 2, button.y + button.height / 2);
    });
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "rgba(98, 75, 51, .65)";
    ctx.font = "8px 'DM Mono', monospace";
    if (state.mode === GAME_MODES.MENU) ctx.fillText("A QUIET ARCADE STUDY IN LIGHT & INK", 480, card.y + card.height - 18);
  }

  buttonLabel(button, state) {
    if (button.id === "mute") return `SOUND: ${state.audio.muted ? "OFF" : "ON"}`;
    if (button.id === "volumeDown") return `VOLUME −`;
    if (button.id === "volumeUp") return `VOLUME +`;
    if (button.id === "level1" && state.completedLevels.includes(1)) return `${button.label} · CLEARED`;
    if (button.id === "level2" && state.completedLevels.includes(2)) return `${button.label} · CLEARED`;
    return button.label;
  }
}
