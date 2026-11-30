# EMBERFALL — Survive the Long Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/renprayoga/emberfall-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/renprayoga/emberfall-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Entry for [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200) ($100, 50 places paid).**

A self-contained top-down 2D survival game that runs offline in a desktop
browser, straight from static files. You are the last ember-keeper of a
valley: spend the daylight gathering wood, stone and berries, raise a
campfire and spike walls before dark, and hold out against the wolves that
come hunting once the sun is down. Hunger drains, health follows, and the
fire is the one thing the night is afraid of.

## Playing

Open `game/index.html` directly, or run `node serve.ts` and visit
http://localhost:8080. Click to start, then stay alive:

| Key | What happens |
| --- | --- |
| WASD / arrows | Move |
| Mouse click | Chop, mine or pick what you face — or swing your axe |
| E | Gather the resource in front of you |
| Space | Swing your axe at wolves |
| F | Eat the selected food (berries, or meat — the fire cooks it) |
| B then 1 / 2 / 3 | Build: campfire (5 wood + 3 stone), spike wall (4 wood), torch (2 wood) |
| 1–5 | Pick an inventory slot |
| P | Pause · M mute · R start over after falling |

## Getting through the night

- **Day** (150 s): cut wood from pines, break stone from boulders, pick
  berries from bushes. A full belly keeps you strong.
- **Dusk**: build. A campfire heals you, lights the dark and holds wolves
  off; spike walls block them; torches mark safe ground.
- **Night**: wolves come in from the treeline and hunt you. Your axe
  answers. A wolf leaves raw meat behind — eaten raw it hurts, eaten by
  the fire it feeds you properly.
- **Dawn**: another day survived, counted. Rain comes and goes; the fire
  never lies about how long you have left.

## How it is built

- Canvas 2D only — no libraries, no network, no assets. Every sprite is
  drawn in code and every sound is synthesised with WebAudio.
- One seed grows the whole valley, so the screenshots are real renders of
  the same rules a player meets, not staged pictures.
- The four screenshots are staged by `game/src/shots.js`, which plays the
  real simulation forward from a fresh world with a scripted survivor.
