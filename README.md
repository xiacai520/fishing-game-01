# Tideledger — a fishing game of four waters

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/xiacai520/fishing-game-01/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/xiacai520/fishing-game-01/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

An original, complete fishing game that runs offline in a desktop browser
from plain static files — no build step, no network requests, no external
fonts, images or sounds. Every scene, fish and sound is procedural:
canvas-painted water and weather, species drawn from body plans, and a
WebAudio synth for splashes, reel clicks and catch jingles.

![Fighting a Gale Runner at dusk on the Brinewood Coast](screenshots/1-fight-at-dusk.jpg)
![Charging a cast over Mistmere Pond at dawn](screenshots/2-cast-at-dawn.jpg)
![A Phoenix Koi landed at Ember Reef](screenshots/3-phoenix-koi.jpg)
![The tackle shop and creel at Moonfall Lake](screenshots/4-shop-and-creel.jpg)

## How to play

Open `game/index.html` through any static server (for example
`node serve.ts`, then http://localhost:8080) at 1280×800 or larger.

- **Aim and cast** — move the mouse over the water, press and hold to
  charge the cast, and release on the gold mark to land on your aim.
  Deeper casts meet bigger, rarer fish. One bait is spent per cast.
- **Hook the bite** — nibbles dip the bobber and lie; when it plunges and
  the BITE ring flashes, click or tap Space at once. A fast strike is a
  perfect hook.
- **Reel the fight** — hold mouse or Space to reel. The tension bar is
  your line's temper: reeling through a surge spikes it toward a snap,
  so ease off and let the fish run, then reel while it cruises or tires.
  Drain its stamina and it comes in easy; give it too much line and it
  escapes.
- **Grow the ledger** — sell your creel for coins (streak bonus
  included), buy rods, bait and lures, finish three daily goals, and
  level up to unlock new waters. Progress saves in `localStorage`.

Keys: mouse/Space cast-hook-reel, arrows or WASD nudge aim, 1–4 travel,
B shop, J journal, H help, M mute, Esc closes panels.

## What's inside

- **Four locations**, each with its own palette, scenery and species
  table: Mistmere Pond (heron, lily pads), Brinewood Coast (lighthouse,
  gulls), Ember Reef (volcano, coral), Moonfall Lake (snow peaks,
  fireflies). Later waters unlock by level and cost a travel fee.
- **24 original species** across five rarities, each with a weight
  range, coin value, fight profile (strength, stamina, temper), feeding
  hours and a journal note — from the Pale Dace to the Lunar Leviathan.
- **A living day**: a clock with dawn/day/dusk/night light, sun and moon
  arcs, stars, and rotating weather (clear, breeze, rain, fog) that
  changes bite rates and rare-fish pull. Species feed at their own
  hours, so the table changes through the day.
- **Economy and progression**: 4 rods (tension/reel/cast stats), 4
  consumable baits, 3 permanent lures, a creel you sell with a streak
  bonus, XP and levels, three rotating daily goals with coin rewards,
  and a species journal recording counts and personal-best weights.
- **Feel**: animated water with light paths, fish shadows that circle
  your bobber, splash particles, ripples, a bending rod, leaping fish,
  catch cards, toasts, and synthesized sound with a mute toggle.

## Layout

- `game/` — the static game (`index.html`, `style.css`, `src/` modules:
  `data.js` tables, `engine.js` rules, `art.js` procedural painting,
  `audio.js` synth, `ui.js` panels, `main.js` loop and input).
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — four real 1280×800 renders of the game running.
- `serve.ts` — a tiny local static server for playing it.

## Verification

- All game modules pass `node --check`; the game loads with zero console
  errors and makes zero external requests (every asset is a local file
  or drawn/synthesized at runtime).
- A built-in auto-player (`game/index.html?auto=1&speed=6`) plays the
  real loop through the same actions a person uses — aiming, charging,
  hooking on the bite ring, easing off during surges, selling the creel —
  and was run headlessly to confirm catches, coins, XP and journal
  records accumulate with no errors.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` produces `out/game`,
  `out/screenshots` and a `dossier.json` within the competition caps
  (160 KiB text, 4 screenshots of at most 256 KiB).
