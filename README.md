# Retro Arcade

A lightweight, performant online retro arcade featuring classic games with modern web technologies.

## Games

- **Neon Shards** (Breakout) — Smash themed brick fields with power-ups
- **Containment Grid** (Jezzball) — Draw lines to trap bouncing balls
- **Hyper Runners** (Micro Racing) — Pseudo-3D Out Run–style racing
- **Rivet Rage** — Endless top-down auto-aim arena shooter with weapon leveling
- **Tetra Stack** (Tetris) — Classic tetromino puzzle action
- **Mousetrap** (Mouse Pac-Man) — 3D third-person maze chase with cats, cheese, and a classic mini-map
- **Mini Putt** (Mini Golf) — 18-hole mouse-aim golf
- **Tidehold** — Three.js coastal tower defense across Breakwater, Kelp Gate, and Abyssal Stair
- **Marble Noble** — 3D glass-marble peg solitaire on cross, triangle, and French boards

## Features

- No accounts required
- Local high score tracking (top 10 per game)
- Playable on phones and tablets, with tap, drag, swipe, and on-screen controls
- PixiJS / Three.js WebGL rendering with procedural graphics and optional illustrated assets
- Particle effects, screen shake, CRT overlay, and theme support
- Procedural chiptune music + layered SFX via Web Audio API with mute toggle in the lobby and in-game header

## Tech Stack

- **Frontend**: Vanilla JavaScript, HTML5 Canvas, CSS3, PixiJS (CDN)
- **Graphics**: Custom sprite system, asset loader with procedural fallback
- **Audio**: Procedural music themes per game + richer synthesized SFX
- **Storage**: LocalStorage for high scores and settings
- **Deployment**: Vercel

## Local Development

A local web server is required for asset loading (CORS). Use either:

```bash
npm run dev
```

Or manually:

```bash
python -m http.server 8000
# or
npx serve .
```

Then open `http://localhost:8000` (or the port shown).

## Deployment

Deploy to Vercel with one click:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/yourusername/retro-arcade)

Or manually:

```bash
npm i -g vercel
vercel
```

## Game Controls

On a phone or tablet, tap menus to start, use the pause button in the header, and play with drag, tap, swipe, or the on-screen controls.

### Neon Shards (Breakout)
- **Arrow Keys** or **drag**: Move paddle
- **Space** or **tap**: Start / launch
- **P**: Pause

### Containment Grid (Jezzball)
- **Mouse / tap**: Fire a wall
- **Control** or **TURN**: Change line direction
- **Space** or **tap**: Start
- **R**: Reset

### Hyper Runners (Micro Racing)
- **Arrow Keys**: Steer
- **Space**: Accelerate
- **R**: Reset

### Rivet Rage
- **Arrow Keys / WASD** or **on-screen stick**: Move
- **Auto-aim**: Weapons fire at nearest enemies
- **1 / 2 / 3** (or tap): Pick level-up upgrade
- **DASH**: Dash, once you have Jet Boots
- **Space / P**: Pause
- **R**: Reset

### Tetra Stack (Tetris)
- **Arrow Keys**, **swipe**, or **buttons**: Move
- **Down** or **swipe down**: Soft drop
- **Space**, **swipe up**, or **drop button**: Hard drop
- **X**, **tap**, or **rotate button**: Rotate
- **P**: Pause

### Mousetrap (Mouse Pac-Man)
- **← → / A D**, **swipe**, or **turn buttons**: Turn left/right (camera-relative); you always run forward
- **↓ / S**, **swipe down**, or **reverse**: Reverse immediately
- **↑ / W**: Cancel a buffered turn / keep lane
- **Space** or **tap**: Start / Pause
- **P**: Pause
- **Mini-map**: Classic top-down view of you, cats, and cheese

### Mini Putt (Mini Golf)
- **Mouse / finger**: Drag from ball to aim and set power
- **Space** or **tap**: Start
- **P**: Pause

### Tidehold
- **Space**: Start campaign (Breakwater → Kelp Gate → Abyssal Stair) or skip wave countdown
- **1 / 2 / 3**: Tower type (Beacon / Coral Mortar / Whirlpool)
- **Click gold pad**: Build selected tower
- **Select a tower**: Choose a specialize path (3 branches each), then empower that path
- Waves auto-advance; maps chain after each shore is held
- **P**: Pause
- **R**: Return to menu

### Marble Noble
- **Click** a marble to lift it and choose the opening well, then jump marbles over a neighbor into an empty well
- Cross and French boards jump straight up, down, left, or right. The triangle also jumps along its slopes
- On the French Court, leaving the center empty cannot finish with one marble
- **Drag** the table to orbit · **Scroll** or **pinch** to zoom
- **1 / 2 / 3**: Classic Cross / Tavern Triangle / French Court
- **Z**: Undo · **H**: Hint
- **Space**: Classic opening / Pause
- **P**: Pause · **R**: Choose a new opening

## Asset Pipeline

Illustrated sprites can be dropped into `assets/games/[game-name]/` following the per-game README specs. Games fall back to procedural graphics when assets are missing. See `ASSET_SPECIFICATION.md` and `assets/ASSET_INTEGRATION.md`.

## Testing

See `SMOKE_TEST.md` for a manual smoke-test checklist.

## Contributing

Feel free to contribute new games, improvements, or bug fixes! See `ADDING_NEW_GAMES.md`.

## License

MIT License — feel free to use this project for your own arcade!
