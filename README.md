# Starlight Drift

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sina22331/starlight-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sina22331/starlight-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A quiet space exploration game for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200). Fly a small survey ship across the Vella Reach, a hand-placed star chart of six sites worth reaching: the ember world Emberfall, the glass seas of Tideglass, the silent arches of the Hollow Choir, the derelict Long Relay, the frost gardens of Pale Garden, and the drifting Cinder Reef. Scan them, gather ore and relics, upgrade your engine, tank and scanner at Harborlight Station — and when the chart is complete, fly on into endless deep space, where new signals keep answering.

There is no game over here. Fuel is a decision, not a punishment: run dry and Harborlight sends a tug to tow you home, gently.

## Run it

Serve `game/` with any static server and open it in a desktop browser:

```sh
node serve.ts
# then open http://localhost:8080
```

or, with no Node at all:

```sh
python3 -m http.server --directory game 8080
```

No build step, no network requests: every script, image and sound is a file under `game/` (the music is synthesized live with WebAudio).

## Play

- **W / ↑** — thrust (burns fuel)
- **A / D** — steer, **S** — brake
- **E** or the **SCAN** button — scan the nearest site in range
- **Click a site** (on the chart or in the star-chart list) — set a navigation beacon
- **DOCK** — berth at Harborlight Station to refuel, sell ore and buy upgrades
- **M** — toggle the ambient music

The star chart (top left) lists every site and its distance. The discovery log (bottom left) records everything you find. Scan all six charted sites to complete the chart, then press **ENTER DEEP SPACE** — new sites keep appearing, further and further out.

## Layout

- `game/index.html` — the page, HUD and panels
- `game/src/main.js` — bootstrap, game state and the game loop
- `game/src/world.js` — the star chart, sites, nebulae and deep-space generation
- `game/src/ship.js` — ship physics, fuel and the rescue tow
- `game/src/scan.js` — scanning, discoveries and reef mining
- `game/src/render.js` — all canvas painting: planets, ruins, ship, particles
- `game/src/audio.js` — synthesized ambient music and chimes (WebAudio, no files)
- `game/src/ui.js` — HUD, discovery log, dock and upgrade panel
- `game/src/input.js` — keyboard and mouse input
- `game/src/shots.js` — deterministic `?shot=` scenes used for the screenshots
- `game/src/random.js` — seeded random numbers
- `main.ts` — the make.fun entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — real renders of the game in a browser

## License

MIT — see [LICENSE](LICENSE).
