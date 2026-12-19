# Node Navigator

[![Build check](https://github.com/beedicks/node-navigator/actions/workflows/check.yml/badge.svg)](https://github.com/beedicks/node-navigator/actions/workflows/check.yml) ![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)

A head-to-head circuit-board repair game. You and an AI solver get the same broken board. Place and rotate conduit pieces to route power from the source to every target, faster than the AI does. It was inspired by the circuit repair minigame in Marvel's *Spider-Man* (2018).

The boards are drawn on canvas and scale cleanly from a phone to a large display.

## How to play

- **Mouse or touch:** pick a piece from your tray, then tap an empty slot to place it. Tap a placed piece to rotate it. Right-click removes it.
- **Keyboard:** `1`–`6` picks a tray piece, `W A S D` moves the cursor, and `Space` places or rotates.
- Each restored circuit completes the stage and deals you a new board. Whoever has repaired more boards when the timer runs out wins.

## Match setup

Open **Setup** to change:

- **Opponent:** four AI speeds, from Script Kiddie (1.4 s per move) up to Overclocked (35 ms), or a second human player
- **Sprint length:** 60, 120, 180 or 300 seconds, or endless
- **Targets:** 1, 2 or 3 per board, or Escalate, which adds more as the stages go on
- **Modifiers:** voltage matching, diode gates and logic conduits, for harder boards

Every match uses a seeded generator, so the AI and you always solve the same board.

## Run it

You need [Node.js](https://nodejs.org/) 18 or newer.

```bash
npm install
npm run dev        # play at http://localhost:5173
```

To make a static build you can host anywhere:

```bash
npm run build      # output in dist/
npm run preview    # check the build locally
```

`dist/` uses relative paths, so it works from any folder on a web server, including GitHub Pages.

## How the AI works

The solver traces paths from the source with a constraint-satisfaction search. It picks pieces from its own tray and rotates them until every target is powered. Its moves stream into the reasoning log under its board, so you can watch it think. The code is in `src/engine/AIPathTraceSolver.js` and `src/engine/SignalPathFinder.js`.

```
src/
  main.js       game loop, match flow, setup drawer
  engine/       board generation, path finding, AI solver, match settings
  render/       canvas renderer, particles, viewport scaling
  input/        mouse, touch and keyboard controls
  audio/        sound effects synthesized with Web Audio (no audio files)
  styles/       layout and HUD
```

`CODEX.md` is the full design document.

## License

MIT. See [LICENSE](LICENSE). This is an unofficial fan project, not affiliated with Marvel, Sony or Insomniac Games.
