# Smoke Test Checklist

Run `npm run dev` and open http://localhost:8000 before testing.

## Lobby

- [ ] All cabinet cover images display (no broken images)
- [ ] High score displays show for each cabinet
- [ ] SCORES button opens modal with scores (or "No scores yet")
- [ ] Mute button toggles audio on/off and persists after reload
- [ ] In-game header also shows music and sound mute buttons
- [ ] After first click, lobby chiptune music plays (unless muted)
- [ ] Opening a game switches to a different theme; Back restores lobby music
- [ ] Each lobby game reads as an upright cabinet (marquee, CRT, control deck, coin doors)
- [ ] Arrow keys / dock ◀ ▶ walk the floor and update the selected cabinet
- [ ] START on the control dock or clicking a cabinet opens the game
- [ ] In-game actions produce clearer SFX (shoot/hit/break/etc., not flat beeps)

## Per Game (repeat for each game)

- [ ] Game canvas renders (not blank)
- [ ] Space starts the game from menu
- [ ] Core gameplay responds to controls for ~30 seconds
- [ ] P or Space pauses (where applicable)
- [ ] Game over triggers correctly
- [ ] High score modal appears on new record (optional: skip with SKIP)
- [ ] Back button or ESC returns to lobby
- [ ] High score on cabinet updates after a scored game

## Games

1. Neon Shards (breakout) — paddle moves, ball breaks bricks, labeled power-ups work
2. Containment Grid (jezzball) — mouse draws lines, balls bounce
3. Hyper Runners (micro-racing) — car steers and accelerates
4. Rivet Rage (rivet-rage) — move, auto-fire, level-up cards, endless waves
5. Tetra Stack (tetris) — pieces fall and lock
6. Mousetrap (mouse-pacman) — 3D third-person maze + mini-map; navigation works
7. Mini Putt (minigolf) — drag to aim and shoot
8. Star Siege / Circuit Breaker — as applicable
9. Tidehold — Three.js TD; 1-3 map select, build on pads, Space waves, enemies follow path
10. Marble Noble — 3D marbles; choose the opening well, click jump, undo, three boards, solve or get stuck

## Mobile (optional)

- [ ] Lobby layout readable on narrow viewport
- [ ] Breakout touch buttons move paddle
- [ ] Tetris touch buttons move/rotate pieces

## Asset fallback

- [ ] Games run without any PNG files in `assets/` (procedural graphics)
