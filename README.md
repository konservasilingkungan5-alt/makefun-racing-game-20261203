# makefun-racing-game-20261203

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/konservasilingkungan5-alt/makefun-racing-game-20261203/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/konservasilingkungan5-alt/makefun-racing-game-20261203/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Senja Sprint** — a complete original top-down racing game for the make.fun "Make the best racing game" bounty. Drive the orange #7 car around Laguna Loop, a 12-corner circuit with a hairpin, an S-bend, a fast sweeper and a chicane, against three rivals (Ara, Bimo, Sari) over 3 laps.

## How it plays

- **Arrows / WASD** to drive, **Space** to drift, **P** to pause, **R** to restart, **Enter** to start.
- Corners reward braking early; the grass slows you down and the wall scrapes your speed off.
- The rivals rubber-band to stay close, so the field is a fight to the finish line.
- HUD: lap counter, race position, speed in km/h, race time, best lap, and a live minimap.
- 3–2–1 start lights, lap messages, a wrong-way warning, and a results table when the race ends.

## Run it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or open `game/index.html` from any static server. No network requests, no build step, no libraries — plain ES modules and one canvas.

## Layout

- `game/index.html` — the page, one canvas.
- `game/src/config.js` — every tuning number (track, cars, race).
- `game/src/track.js` — the circuit: a Catmull-Rom spline sampled into a racing line.
- `game/src/cars.js` — car physics and the rival drivers.
- `game/src/race.js` — the race: lights, laps, timing, standings.
- `game/src/autopilot.js` — the driver that stages the screenshots.
- `game/src/particles.js` — skid marks, sparks, dust, speed streaks.
- `game/src/render.js` — everything drawn: track, cars, HUD, minimap, screens.
- `game/src/input.js` — the keyboard.
- `game/src/shots.js` — the `?shot=start|play|end` screenshot scenes.
- `game/src/main.js` — the boot and the fixed-step loop.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
