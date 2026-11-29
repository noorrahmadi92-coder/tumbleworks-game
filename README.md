# Tumbleworks — Crash Yard

[![make.fun bounty: best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Built for make.fun](https://make.fun/badge/makefun.svg)](https://make.fun)
[![Play on make.fun](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A complete 2D canvas physics sandbox game, built for the
[make.fun bounty "Make the best physics sandbox game"](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
($100, top 50 share the prize). Play it with keyboard and mouse in a desktop
browser — no install, no network, no account.

**Referral:** built with Muse — try it yourself: https://make.fun/r/ch0mnr4w

## The game

Tumbleworks is a demolition yard where everything is built from a Verlet
particle-and-stick engine: crates stack, beams snap to bolts and joints and
break when overstretched, wheels roll, iron balls smash, and bombs go off
with a real blast. All art is drawn on canvas and all sound is synthesized
with WebAudio — no images, audio files, libraries or network requests.

### Three modes

- **Tower Takedown** — knock the 14-crate tower and the gold star down.
  Every crate is worth 100 points, the star 500.
- **Bridge the Gap** — span the pit chasm with beams so the motorised wheel
  can roll to the flag (1,000 points).
- **Free Build** — build as tall as you can, then press Q and survive the
  quake. Your score is the height still standing.

### Tools (toolbar, keys 1–7)

Wood Block · Beam (drag A→B, snaps to joints) · Wheel · Iron Ball · Bomb ·
Anchor (a fixed bolt point) · Eraser. Space plays/pauses, R resets,
C clears your parts, Q quakes, M mutes, Esc returns to the title.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/index.html` + `game/src/` — the game: `config.js` (tunables),
  `random.js` (seeded RNG), `physics.js` (Verlet engine), `parts.js`
  (spawn/erase/snap), `levels.js` (the three modes + scoring), `input.js`,
  `audio.js`, `render.js`, `shots.js` (screenshot presets), `main.js`
  (loop, states, score).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with `buildDossier`.
- `screenshots/` — four real renders of the game's own code.
- `tools/` (outside the repo) — headless checks: `sim.mjs` (34 rules
  checks in plain Node), `playtest.mjs` (real clicks in headless Chromium),
  `shoot.mjs` (the four screenshots).

## License

MIT — see [LICENSE](LICENSE).
