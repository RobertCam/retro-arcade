# Smoke Test Checklist

Run `npm run dev` and open http://localhost:8000 before testing.

## Lobby

- [ ] The 3D arcade room loads with all ten cabinets in view on one desktop screen
- [ ] With WebGL unavailable, the cover wall shows in its place
- [ ] Each game shows its high score under its name
- [ ] Clicking a high score opens the scores dialog (or "No scores yet")
- [ ] Mute button toggles audio on/off and persists after reload
- [ ] In-game header also shows music and sound mute buttons
- [ ] Playing a game sits inside cabinet chrome (marquee and CRT bezel)
- [ ] Opening a game updates the address bar to `/games/<slug>`
- [ ] The game footer shows the best score, opens the high score table, and shares that game URL
- [ ] Browser Back from a game returns to the lobby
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
- [ ] High scores opened from the game screen match the cabinet table

## Games

1. Neon Shards (breakout) — paddle moves, ball breaks bricks; brick layout changes each level and later layouts take more hits to clear; later levels add armored bricks, steel blocks and bumpers; fire, ice, magnet and multi-ball change the ball; every level waits for Space; losing a life shows one message
2. Containment Grid (jezzball) — click fires a wall both ways, right-click turns it, a ball hitting an unfinished wall costs a life, 75% clears the reactor, the next one waits for Space, P pauses and resumes
3. Rivet Rage (rivet-rage) — move, auto-fire, view scrolls across each sector, sectors look different, picture level-up cards, amber outline when hidden behind scenery
4. Tetra Stack (tetris) — pieces fall and lock, full rows burst, the world changes every two levels, P pauses and resumes
5. Mousetrap (mouse-pacman) — mouse stays visible behind walls, map matches the maze, cats hunt the mouse, four rooms in turn, each new room waits for Space
6. Mini Golf (minigolf) — drag to aim and shoot; ball never rests over the cup; water costs a stroke and returns the ball (`node scripts/validate-minigolf.js`)
7. Star Siege — shots reach the top; ships loop out and dive past the bunkers
8. Circuit Breaker — click tiles, pull the lever; current flows when closed, fire and a blown fuse when not (`node scripts/validate-circuit-levels.js`)
9. Tidehold — tower cards show role and stats, upgrade cards show what changes, 1-3 choose a tower, click a brass ring to build, click a tower to upgrade, Space calls the next wave, three maps in sequence
10. Marble Noble — pick a board from its picture, lift one marble, tap to jump, captured marbles roll into the groove, undo brings them back, solve or get stuck

## Mobile (optional)

- [ ] On a phone, the room sits above a two-column cover list with no sideways scroll
- [ ] Breakout touch buttons move paddle
- [ ] Tetris touch buttons move/rotate pieces

## Asset fallback

- [ ] Games run without any PNG files in `assets/` (procedural graphics)
