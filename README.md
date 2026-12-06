# space-exploration-game-entry

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/herlienn/space-exploration-game-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/herlienn/space-exploration-game-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starlight Survey — a deep-space expedition game. Fly the survey ship SSV Longlight across a hand-drawn star map, scan planets, survey discoveries, manage fuel, and bring the expedition home before the fleet recalls you.

Bounty: https://make.fun/bounty/best-space-exploration-game-20261204-1200

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser. No build step, no network — every file the game loads is under game/.

## The game

- **Fly:** WASD or arrow keys thrust the ship; it drifts, so every burn is a decision. Click a revealed site to plot a route with a fuel estimate.
- **Scan:** SPACE fires a scan pulse that reveals nearby sites and what they hold.
- **Survey:** press E near a site to survey it — discoveries land in the log, earn credits and data, and change the next move: a star chart reveals a hidden system, a relay lights up the whole sector, a helium bloom opens free fuel.
- **Fuel:** thrust burns fuel. Refuel at stations (10 CR = 25 fuel), scoop free at gas giants, or open the helium bloom at Ember Deep. Run dry and the ship drifts — a rescue costs 50 CR.
- **Win:** survey 10 sites including the 3 keystones, then dock at Meridian Station. **Lose:** stranded without rescue credits, or recalled at Sol 12.

## How it is made

`main.ts` (Node 22, standard library only, no network) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the kit's `buildDossier`. The game is plain vanilla JS + canvas, split into modules with one job each (`world.js`, `ship.js`, `scan.js`, `render.js`, `hud.js`, `audio.js`, `log.js`, `input.js`, `shots.js`).

## License

MIT — see LICENSE.

---

<sub>Entered on [make.fun](https://make.fun/?ref=4a84jcbk&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
