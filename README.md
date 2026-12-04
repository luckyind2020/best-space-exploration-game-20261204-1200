[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/luckyind2020/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/luckyind2020/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Play the bounty: [make.fun — Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# Starlight Survey

[![make.fun](https://img.shields.io/badge/make.fun-bounty-ff7a1a)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node](https://img.shields.io/badge/Node-%3E%3D22-brightgreen)](https://nodejs.org/)

A space exploration game for the [make.fun "Make the best space exploration game" bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200). Pilot the survey ship **SS Wayfarer** across a seeded procedural star system — the Kepler Reach — scan all five planets, mine fifty ore, and make it home before your fuel runs out.

## The mission

Five worlds orbit the Kepler star, each with its own character: Verdant Prime (ocean), Emberfall (lava), Glacier Reach (ice), Dusthaven (desert) and Lumen Tide (gas giant). Fly close, hold **E** to scan a planet and chart it for credits, then drift in slow and let the drills mine its ore. Asteroids drift through the belt and the star itself burns — three hull hits and the Wayfarer is lost. Fuel cells and ore crystals float between the orbits; grab them, because thrust is the one thing you cannot get back.

Win by charting all five planets **and** filling the hold with 50 ore. Run dry or lose the hull and the mission fails.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network request: `game/` is plain static files, and every sound is a synthesized WebAudio bleep. `?seed=N` fixes the star system (the same seed always builds the same Reach); `?shot=start|play|end&seed=N` stages the screenshot scenes.

## Controls

| Input | Action |
| --- | --- |
| W / ↑ | Main engine thrust |
| A D / ← → | Steer |
| S / ↓ | Retro-brakes (slow down to mine) |
| E (hold) | Scan a nearby planet |
| Click | Set a nav waypoint — the ship steers itself there |
| P / Esc | Pause |
| Space / Enter | Start / restart |

## Screenshots

`1-start.jpg` is the title screen, `2-play.jpg` the survey in progress, `3-end.jpg` the mission-complete screen — all real renders of the game, staged by `game/src/stage.js` playing the real rules forward with an autopilot.
