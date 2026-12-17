# G1197: Calligraphy Aperture

A calligraphy-inspired canvas game about framing moving ink silhouettes, tuning
focus, and capturing clean studies. It runs in a modern browser without a build
step or third-party runtime dependencies.

## Run locally

From the project directory:

```sh
npm start
```

Open [http://localhost:4173](http://localhost:4173). The start script uses
Python's built-in HTTP server to serve the ES modules.

Run the automated gameplay tests with:

```sh
node --test
```

## Controls

- **Move:** WASD or arrow keys; use the on-screen directional pad on touch devices.
- **Gamepad:** left stick or D-pad to move; D-pad navigates menus; A selects or captures; bumpers to focus; triggers to adjust the iris; Start to pause.
- **Aim:** right-click and drag, or drag on the canvas with touch.
- **Adjust the iris:** mouse wheel or the touch controls.
- **Adjust focus:** Q / E.
- **Capture:** click, tap, or Space.
- **Pause / resume:** Escape or the touch pause button.
- **Restart the current level:** R.

The in-game instructions and HUD also show the relevant controls.
Screen readers receive polite announcements for menu selections, level changes,
pauses, captures, misses, and end-of-game results.
Decorative background motion follows the operating system's reduced-motion
preference.

## Levels

- **Level I — The First Stroke:** a single moving target introduces framing,
  focus, clean captures, combos, and the countdown.
- **Level II — The Deeper Study:** two lanes require alternating captures;
  ink-spill warnings precede temporary movement and capture hazards.

Accurate captures award points and add time. Perfect captures and sustained
combos improve rewards. The game tracks accuracy and shows the all-time high
score.

## Saved data

The high score, completed-level markers, and audio preferences are stored in
browser `localStorage` on the current device and browser profile. Cleared levels
are marked in level selection. If browser storage is unavailable or disabled,
the game remains playable but progress and preferences will not persist.
