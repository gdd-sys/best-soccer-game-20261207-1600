# Ember Foxes vs Tide Sharks — Five-a-side Soccer

[![best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/gdd-sys/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/gdd-sys/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

An original five-a-side soccer game, built for the [make.fun bounty "Make the best soccer game"](https://make.fun/bounty/best-soccer-game-20261207-1600) ($100 prize pool, top 50 split it).

## The game

Under the floodlights, the **Ember Foxes** (orange) take on the **Tide Sharks** (teal) in a two-minute five-a-side match. You control the Fox nearest the ball — the white ring marks your player — and the game switches control to whoever is closest as play moves.

- **A complete match**: striped pitch with marked boxes, arcs and spots, two goals with nets, two teams of five, a ball, a scoreboard and a clock — and a match that ends at full time, with a result and a restart.
- **Passing, pressing and shooting**: click to pass to the teammate nearest your click (or play a through ball into space), hold Space to charge a shot and aim it with the mouse, sprint with Shift. Every player has stamina: sprinting drains it, jogging gets it back, and a tired player runs slower.
- **Keepers that work**: they shuffle along the line, track the ball and rush out when it gets close.
- **Feel**: shots rise off the grass with a shadow trailing below, the ball pings off the boards around the pitch, and the crowd in the stands jumps to its feet when the ball crosses the line, with a synthesised cheer and whistle (WebAudio, no sound files).
- **Deterministic**: a fixed 1/60 s step and a seeded generator drive the match — no wall clock, no `Math.random` — so the same inputs always play the same way.

## Play it

Serve `game/` with any static server and open `index.html` in desktop Chrome. No network requests, no build step, no libraries — just the files under `game/`.

```sh
node serve.ts   # serves game/ at http://localhost:8080 (serve.ts is a helper, not part of the entry)
```

Controls: WASD / arrow keys move, Shift sprints, Space shoots (hold to charge, aim with the mouse), click passes, R restarts after full time.

Screenshot scenes (`?shot=start|play|goal|end`) render frozen, deterministic moments of a match — kick-off, an attack, a goal and full time — for the screenshots in `screenshots/`.

## How it is built

- `game/index.html` — the page and its canvas.
- `game/src/main.js` — boot, the fixed-step loop, and the human's orders.
- `game/src/config.js` — every fixed number: pitch, goals, teams, stamina, clock.
- `game/src/world.js` — the match: players, ball physics, goals, kick-offs, the clock.
- `game/src/ai.js` — the other nine players: keepers, pressing, shape, passes, shots.
- `game/src/input.js` — keyboard and mouse.
- `game/src/render.js` — stands, crowd, pitch, goals, players, ball, scoreboard, overlays.
- `game/src/audio.js` — synthesised whistle, kick and crowd (WebAudio, no files).
- `game/src/random.js` — the seeded generator behind every AI choice.
- `game/src/shots.js` — deterministic scenes for the screenshots (`?shot=start|play|goal|end`).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with `vendor/makefun-game.ts`.

## Screenshots

Four real renders of the game's own code in a desktop browser: kick-off, a Foxes attack, a goal with the crowd up, and full time. The first by name is the cover.
