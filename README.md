# Gobble Run — The Great Turkey Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/Indrawan89/makefun_turkey_game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/Indrawan89/makefun_turkey_game/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Thanksgiving is coming — and **you** are the main course. Outrun the farmer from
the farmyard, through the barn and the kitchen, all the way to the wild woods.
**1,500 metres to freedom.**

## Play

Serve `game/` with any static server (or run `node serve.ts`) and open
`http://localhost:8080` in desktop Chrome. No network requests, no build step.

| Key | Action |
| --- | --- |
| Space / ↑ / W / click | Jump |
| Shift / X | Dash straight through a hazard |
| ↓ / S (by a haystack) | Hide from the farmer |
| P / Esc | Pause |
| M | Mute |

## The escape

- **The farmer chases you.** He gains ground every second; every hit and every
  mud puddle lets him close in. Corn pulls you ahead, a dash buys room, and
  hiding in a haystack makes him stop and search.
- **Four stages, harder as you run:** the Farmyard (fences, hay bales, rolling
  pumpkins, mud), the Barn (pitchforks, haystacks to hide in, the farmer starts
  throwing carving knives), the Kitchen (ovens with timed flame jets, more
  knives), and a final sprint through the Woods.
- **Two endings:** get caught (or lose all 3 hearts) and you are Thanksgiving
  dinner; reach 1,500 m and you escape to the wild woods.
- **Score** from distance, corn (+10), golden feathers (+50) and pumpkin-pie
  slices (+1 life). Your best run is saved in the browser.
- **Sound:** a cheerful plucked farmyard melody and gobbles, whooshes and
  stings — all synthesised with WebAudio, no audio files.

## Structure

- `game/src/config.js` — every tuning number and colour
- `game/src/world.js` — the rules: the run, the farmer, stages, hazards, score
- `game/src/render.js` — all the drawing: turkey, farmer, farm, barn, kitchen, woods, HUD
- `game/src/input.js` — keyboard and pointer input
- `game/src/audio.js` — synthesised music and sound effects
- `game/src/shots.js` — the staged screenshot scenes (`?shot=title|play|kitchen|escaped`)
- `game/src/random.js` — seeded RNG, so a seed always replays the same escape
- `game/src/main.js` — boot and the fixed-step game loop

Screenshots are staged with `?shot=…&seed=1` and listed in `shots.json`.
`main.ts` copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the kit's `vendor/makefun-game.ts`.

## License

MIT — see [LICENSE](LICENSE).
