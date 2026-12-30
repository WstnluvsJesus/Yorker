# YORKER — Arcade Cricket

A free browser cricket game. No download, no sign-in. Time your shots, bowl express yorkers, chase totals, and lift the trophy.

**Play:** open `index.html` in any modern browser, or serve the folder (`python -m http.server`).

## Features

- **Batting** — 8 shots (Drive, Flick, Pull, Cut, Sweep, Slog, Uppercut, Leave) against a timing meter. Perfect timing + right shot for the length = boundaries.
- **Bowling** — 6 delivery types (Fast, Swing, Spin, Bouncer, Slower ball, Cutter) with line/length locking meters. The AI batter adapts to your patterns.
- **DRS** — one review per innings. Marginal decisions have better overturn rates.
- **Tournament** — 8-team knockout with a live bracket and trophy case.
- **Season** — 7-week round-robin league with standings, NRR, and leadboards.
- **Career** — 5-season player career with salaries, morale, transfers, and season history.
- **Online** — room-code multiplayer over BroadcastChannel.
- **3D broadcast camera** — perspective-projected rendering with a sweeping TV camera, plus the classic top-down view.
- **Form meter, achievements, career stats, uniforms** — all persisted locally.

## Tech

Three files, zero dependencies, ~130KB total. Vanilla JS + Canvas 2D + WebAudio. Works on phone, tablet, and desktop with touch, keyboard, and gamepad-style controls.

## Files

- `index.html` — markup and screens
- `style.css` — styling
- `game.js` — engine, rendering, audio, all game modes