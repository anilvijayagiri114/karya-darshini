# Anil Kumar Vijayagiri — Portfolio

Responsive single-page portfolio with light and dark themes, opt-in tactile interface sounds, the original Signal Hunt mini-game, and a ten-game Playground.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (by default, `http://127.0.0.1:5173/`).

## Production build

```bash
npm run build
npm run preview
```

The downloadable resume is served from `public/Anil-Kumar-Vijayagiri-CV.pdf`. Contact information and resume details are included in the site.

## Sound and Playground

Interface sounds are off until enabled with the sound button in the navigation. The preference is saved in `localStorage`; all effects are generated with one lazily created Web Audio context. There are no audio files, background music, or scroll sounds.

Open **The Playground** from the navigation, choose **Play Now**, then start the game. Best scores are saved in the current browser.

| Game | How to play |
| --- | --- |
| Reflex Rush | Tap only after the signal turns green; complete five rounds. |
| Memory Matrix | Flip tiles to match all eight pairs. |
| Type Blitz | Type the displayed phrase before the timer ends. |
| Number Ninja | Remember each number string and submit it. |
| Sequence Sync | Repeat the light pattern with the pads or keys `1`–`4`. |
| Maze Runner | Find the exit with arrow keys, `WASD`, or the touch D-pad. |
| Pixel Pop | Tap bright targets and avoid outlined decoys. |
| Merge Lab | Merge equal tiles with arrow keys, `WASD`, or swipe. |
| Color Trap | Select the ink color, not the word; keyboard focus works on each answer. |
| Orbit Escape | Dodge debris with arrows, `A`/`D`, the touch controls, or by dragging. |
