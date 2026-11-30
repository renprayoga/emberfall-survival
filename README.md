# EMBERFALL — Survive the Long Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/renprayoga/emberfall-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/renprayoga/emberfall-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Entry for [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200) ($100, 50 places paid).**

A complete, original top-down 2D survival game that runs offline in a desktop
browser from static files. You are the last ember-keeper of a valley: gather
wood, stone and berries by day, build a campfire and spike walls before dark,
and survive the wolves that hunt when the sun goes down. Hunger drains, health
follows, and the fire is the only thing the night fears.

## How to play

Open `game/index.html` (or run `node serve.ts` and open http://localhost:8080),
click to start, then survive:

| Key | What it does |
| --- | --- |
| WASD / arrows | Move |
| Mouse click | Chop / mine / pick what you face, or swing your axe |
| E | Gather the resource in front of you |
| Space | Swing your axe at wolves |
| F | Eat the selected food (berries, or meat — cooked by the fire) |
| B then 1 / 2 / 3 | Build: campfire (5 wood + 3 stone), spike wall (4 wood), torch (2 wood) |
| 1–5 | Select inventory slot |
| P | Pause · M mute · R restart after falling |

## Survive the night

- **Day** (150 s): gather wood from pines, stone from boulders, berries from
  bushes. A full belly keeps you strong.
- **Dusk**: build. A campfire heals you, lights the dark and keeps wolves at
  bay; spike walls block them; torches mark safe ground.
- **Night**: wolves spawn at the treeline and hunt you. Your axe answers.
  A wolf drops raw meat — eat it raw and it hurts, eat it by the fire and it
  feeds you properly.
- **Dawn**: count another day survived. Rain comes and goes; the fire never
  lies about how long you have left.

## Tech

- Canvas 2D, no libraries, no network requests, no assets — every sprite is
  drawn in code, every sound is synthesised with WebAudio.
- Deterministic world: one seed grows the whole valley, so every screenshot
  is a real render of the same rules a player meets.
- Screenshots are staged by `game/src/shots.js`, which plays the real
  simulation forward from a fresh world with a scripted survivor.
