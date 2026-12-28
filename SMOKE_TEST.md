# Smoke Test Checklist

Run `npm run dev` and open http://localhost:8000 before testing.

## Lobby

- [ ] The 3D arcade room loads with all ten cabinets in view on one desktop screen
- [ ] With WebGL unavailable, the cover wall shows in its place
- [ ] Each game shows its high score under its name
- [ ] Clicking a high score opens the scores dialog (or "No scores yet")
- [ ] Mute button toggles audio on/off and persists after reload
- [ ] In-game header also shows music and sound mute buttons
- [ ] Playing a game sits inside cabinet chrome (marquee, CRT bezel, control deck)
- [ ] After first click, lobby chiptune music plays (unless muted)
- [ ] Opening a game switches to a different theme; Back restores lobby music
- [ ] Arrow keys move between cabinets and light the selected one; Enter or Space opens it
- [ ] Hovering a cabinet lights it and shows Play and Scores; clicking it walks up and opens the game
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

1. Neon Shards (breakout) — paddle moves, ball breaks bricks; fire, ice, magnet and multi-ball change the ball; every level waits for Space; losing a life shows one message
2. Containment Grid (jezzball) — mouse draws lines, balls bounce
3. Hyper Runners (micro-racing) — car steers and accelerates
4. Rivet Rage (rivet-rage) — move, auto-fire, view scrolls across each sector, sectors look different, picture level-up cards, amber outline when hidden behind scenery
5. Tetra Stack (tetris) — pieces fall and lock
6. Mousetrap (mouse-pacman) — 3D third-person maze + mini-map; navigation works
7. Mini Golf (minigolf) — drag to aim and shoot; ball never rests over the cup; water costs a stroke and returns the ball (`node scripts/validate-minigolf.js`)
8. Star Siege — shots reach the top; ships loop out and dive past the bunkers
   Circuit Breaker — click tiles, pull the lever; current flows when closed, fire and a blown fuse when not (`node scripts/validate-circuit-levels.js`)
9. Tidehold — 1-3 choose a tower card, click a brass ring to build, click a tower for upgrade cards, Space calls the next wave, three maps in sequence
10. Marble Noble — 3D marbles; choose the opening well, click jump, undo, three boards, solve or get stuck

## Mobile (optional)

- [ ] On a phone, the room sits above a two-column cover list with no sideways scroll
- [ ] Breakout touch buttons move paddle
- [ ] Tetris touch buttons move/rotate pieces

## Asset fallback

- [ ] Games run without any PNG files in `assets/` (procedural graphics)
