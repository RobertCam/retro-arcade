/**
 * Copy for the game pages, the homepage guide, llms.txt and structured data.
 * After editing, run: npm run build:seo
 *
 * id     data-game value in index.html, used by /?play=<id>
 * slug   page address (/games/<slug>) and cover file name
 * kind   short genre label
 */
const SITE = {
    url: 'https://www.retro-arcade.online',
    name: 'Retro Arcade',
    title: 'Retro Arcade: Free Online Arcade Games, No Download',
    description: 'Play 10 free retro arcade games in your browser: brick breaker, falling blocks, maze chase, mini golf, tower defense and more. No download or account.',
    intro: 'Retro Arcade is a free website with ten arcade games that run in your browser. There is nothing to download and no account to create. Pick a cabinet, press Play, and the top ten scores for each game are shared by everyone who plays.',
    faq: [
        ['Is Retro Arcade free?', 'Yes. All ten games are free to play in full, and you do not need an account.'],
        ['Do I need to download anything?', 'No. The games run in a web browser with WebGL, which current versions of Chrome, Safari, Firefox and Edge support.'],
        ['Which games work on a phone or tablet?', 'All ten games work on a phone or tablet. Drag, tap, swipe, or use the on-screen controls. Menus start with a tap, and a pause button sits in the game header.'],
        ['Are my high scores saved?', 'Yes. The top ten scores for each game are shared online, so every player sees the same leaderboard. Enter three initials when a run makes the board.'],
        ['Which game should I try first?', 'For quick action, try Neon Shards or Star Siege. For puzzles, try Tetra Stack, Circuit Breaker or Marble Noble. For a longer game with strategy, try Tidehold or Rivet Rage.']
    ]
};

const GAMES = [
    {
        id: 'breakout', slug: 'neon-shards', name: 'Neon Shards', kind: 'Brick breaker', genre: ['Arcade', 'Action'], color: '#6f9bff',
        title: 'Neon Shards: Free Online Brick Breaker Game',
        description: 'Play Neon Shards free in your browser. A neon brick breaker with eight power-ups, including multi ball, fireball and a laser paddle. No download.',
        summary: 'Neon Shards is a free online brick breaker. Bounce the ball off your paddle, smash every brick, and catch power-ups as they fall.',
        play: 'You start with three lives. Launch the ball, keep it above the paddle, and clear the bricks to reach the next level. Each level uses a new brick layout. Later levels add armored bricks, steel blocks and bumpers. Some bricks drop a power-up capsule, which you collect by touching it with the paddle.',
        points: ['Brick layouts change every level', 'Armored bricks take more than one hit', 'Steel blocks and bumpers bounce the ball', 'Multi Ball adds two extra balls', 'Fireball burns through bricks', 'Laser Paddle fires shots upward', 'Catch holds the ball so you can aim', 'Floor Shield saves one missed ball'],
        controls: [['Left and right arrows, or drag', 'Move the paddle'], ['Space or tap', 'Start, or launch the ball'], ['P', 'Pause']],
        faq: [
            ['Is Neon Shards like Breakout?', 'Yes. It follows the same idea as Breakout and Arkanoid: a paddle, a ball and a wall of bricks. It adds eight power-ups.'],
            ['Can I play Neon Shards on a phone?', 'Yes. Drag your finger to move the paddle, then tap to launch the ball.']
        ]
    },
    {
        id: 'rivet-rage', slug: 'rivet-rage', name: 'Rivet Rage', kind: 'Arena survival shooter', genre: ['Action', 'Shooter'], color: '#ff7a45',
        title: 'Rivet Rage: Free Auto-Aim Survival Shooter',
        description: 'Play Rivet Rage free in your browser. An endless top-down survival shooter with automatic aiming, six characters and nine weapons to level up.',
        summary: 'Rivet Rage is a free top-down survival shooter. Your weapons aim and fire on their own, so you focus on moving, dodging and choosing upgrades.',
        play: 'Pick one of six workers, then survive waves of goons across six factory sectors. Defeated enemies give experience. Each time you level up, choose one of the upgrades on offer. After three waves a lift opens to the next sector.',
        points: ['Six starting characters with different strengths', 'Nine weapons, from the Rivet Gun to the Rail Riveter', 'Carry up to four weapons at once', 'Hazards include conveyor belts, molten channels, steam vents and explosive barrels'],
        controls: [['Arrow keys, WASD, or the on-screen stick', 'Move'], ['1, 2, 3 or tap a card', 'Choose an upgrade'], ['Shift, E, or DASH', 'Dash, once you have Jet Boots'], ['Space or P', 'Pause'], ['R', 'Restart']],
        faq: [
            ['Is Rivet Rage like Vampire Survivors?', 'Yes, in its basic loop. Weapons fire automatically and you build your character through level-up choices. Rivet Rage is smaller and runs in the browser.'],
            ['Does Rivet Rage end?', 'No. Runs are endless, and you play until you run out of health.']
        ]
    },
    {
        id: 'tetris', slug: 'tetra-stack', name: 'Tetra Stack', kind: 'Falling block puzzle', genre: ['Puzzle'], color: '#a78bff',
        title: 'Tetra Stack: Free Online Falling Block Puzzle',
        description: 'Play Tetra Stack free in your browser. A classic falling block puzzle with a landing guide, next piece preview and hard drop. No download needed.',
        summary: 'Tetra Stack is a free online falling block puzzle. Rotate and place four-square pieces to fill complete rows and clear them.',
        play: 'Pieces fall one at a time. Fill a row from edge to edge to clear it, and clear several rows at once for a higher score. The level goes up every ten lines, and the pieces fall faster. The game ends when the stack reaches the top.',
        points: ['A ghost piece shows where the current piece will land', 'The next piece is always visible', 'Speed increases every ten lines', 'The scenery changes as you level up'],
        controls: [['Left and right arrows, swipe, or buttons', 'Move the piece'], ['Up arrow, X, Z, tap, or rotate button', 'Rotate'], ['Down arrow, swipe down, or button', 'Soft drop'], ['Space, swipe up, or drop button', 'Hard drop'], ['P', 'Pause'], ['R', 'Restart']],
        faq: [
            ['Is Tetra Stack the same as Tetris?', 'No. It is an independent falling block game in the same style as Tetris, and is not affiliated with it.'],
            ['How do I score more in Tetra Stack?', 'Leave one column open and clear several rows at once. Clearing rows together is worth more than clearing them one at a time.']
        ]
    },
    {
        id: 'mouse-pacman', slug: 'mousetrap', name: 'Mousetrap', kind: '3D maze chase', genre: ['Arcade', 'Action'], color: '#ffa552',
        title: 'Mousetrap: Free 3D Maze Chase Game Online',
        description: 'Play Mousetrap free in your browser. Run a mouse through a 3D maze, eat all the cheese and turn the tables on the cats. No download or account.',
        summary: 'Mousetrap is a free 3D maze chase seen from behind the mouse. Eat all the cheese in the maze while the cats hunt you.',
        play: 'The mouse always runs forward, so you steer by choosing turns. Eat every piece of cheese to finish the level. Power pieces make the cats run from you for about eight seconds, and you can catch them for points. You have three lives.',
        points: ['Third-person 3D view with a top-down mini-map', 'Two cats on the first level and three after that', 'Two maze layouts that alternate', 'Rooms include a library, kitchen, toy room and attic'],
        controls: [['Left and right arrows, A and D, swipe, or buttons', 'Turn'], ['Down arrow, S, swipe down, or reverse button', 'Reverse'], ['Up arrow or W', 'Cancel a queued turn'], ['Space or tap', 'Start or pause'], ['P', 'Pause'], ['R', 'Restart']],
        faq: [
            ['Is Mousetrap like Pac-Man?', 'Yes. The rules are similar to Pac-Man, but you play in 3D from behind the mouse and use a mini-map to see the whole maze.'],
            ['Can I play Mousetrap on a phone?', 'Yes. Use the turn buttons, or swipe left, right, or down.']
        ]
    },
    {
        id: 'minigolf', slug: 'mini-golf', name: 'Mini Golf', kind: '18-hole mini golf', genre: ['Sports', 'Casual'], color: '#7fd46a',
        title: 'Mini Golf: Free 18-Hole Mini Golf Game Online',
        description: 'Play 18 holes of free mini golf in your browser. Drag to aim and putt past windmills, a volcano, a castle and moving traffic. No download.',
        summary: 'Mini Golf is a free 18-hole mini golf course in your browser. Drag back from the ball to aim, set your power and release to putt.',
        play: 'Play all 18 holes in as few strokes as you can. The course has a total par of 58. As in real golf, the lowest score wins, so the high score table shows your fewest strokes.',
        points: ['18 different holes, from The Dogleg to Grand Finale', 'Obstacles include a windmill, pipes, bumpers and a volcano', 'Holes range from par 2 to par 5'],
        controls: [['Drag from the ball', 'Aim and set power'], ['Release', 'Putt'], ['Space', 'Start'], ['P', 'Pause']],
        faq: [
            ['How many holes are there?', 'There are 18 holes, with a total par of 58.'],
            ['Can I play Mini Golf on a phone?', 'Yes. Aim by dragging your finger back from the ball, then let go to putt.']
        ]
    },
    {
        id: 'marble-noble', slug: 'marble-noble', name: 'Marble Noble', kind: 'Peg solitaire', genre: ['Puzzle', 'Board game'], color: '#e0a860',
        title: 'Marble Noble: Free Online Peg Solitaire in 3D',
        description: 'Play peg solitaire free in your browser with 3D glass marbles. Three boards: 33-hole cross, 15-hole triangle and 37-hole French. Undo and hints.',
        summary: 'Marble Noble is a free 3D peg solitaire game played with glass marbles. Jump marbles over each other until only one is left.',
        play: 'Choose a marble to remove, which leaves the first empty well. Then jump one marble over a neighbor into an empty well, and the marble you jumped is removed. The game ends when no jumps remain, and the goal is to finish with a single marble.',
        points: ['Classic Cross has 33 wells', 'Tavern Triangle has 15 wells and allows jumps along its slopes', 'French Court has 37 wells', 'Undo and hints are available'],
        controls: [['Click or tap', 'Choose a marble, then where it lands'], ['Drag', 'Rotate the table'], ['Scroll or pinch', 'Zoom'], ['1, 2, 3', 'Choose a board'], ['Z', 'Undo'], ['H', 'Hint'], ['P', 'Pause'], ['R', 'Choose a new opening']],
        faq: [
            ['Can peg solitaire always be finished with one marble?', 'It depends on the board and the opening. On the 33-hole cross, any opening can finish with one marble. On the 37-hole French board, starting with the center empty cannot.'],
            ['Which board is best for beginners?', 'Tavern Triangle. With only 15 wells, a game is short and easier to plan.']
        ]
    },
    {
        id: 'space-invaders', slug: 'star-siege', name: 'Star Siege', kind: 'Space shooter', genre: ['Arcade', 'Shooter'], color: '#d77bff',
        title: 'Star Siege: Free Online Retro Space Shooter',
        description: 'Play Star Siege free in your browser. Defend four bunkers against waves of 55 pixel-art aliens that march, speed up and dive. No download.',
        summary: 'Star Siege is a free retro space shooter. Hold the line against rows of marching aliens while they shoot back and dive at your ship.',
        play: 'Each wave has 55 aliens in five rows. Shoot them all before they reach you, and use the four bunkers as cover while they last. Aliens speed up as their numbers fall, and later waves are faster. You have three lives.',
        points: ['55 aliens in every wave', 'Some aliens leave formation and dive through the bunkers', 'Bunkers break apart as they are hit', 'A UFO crosses the top of the screen for bonus points'],
        controls: [['Left and right arrows, or drag', 'Move the ship'], ['Space, tap, or FIRE', 'Fire'], ['P', 'Pause'], ['R', 'Restart']],
        faq: [
            ['Is Star Siege like Space Invaders?', 'Yes. It keeps the marching rows, bunkers and UFO of Space Invaders, and adds aliens that break away and dive.'],
            ['Can I play Star Siege on a phone?', 'Yes. Drag to move the ship. Holding the screen or the FIRE button shoots.']
        ]
    },
    {
        id: 'circuit-breaker', slug: 'circuit-breaker', name: 'Circuit Breaker', kind: 'Timed circuit puzzle', genre: ['Puzzle'], color: '#6fe05c',
        title: 'Circuit Breaker: Free Timed Circuit Puzzle Game',
        description: 'Play Circuit Breaker free in your browser. Rotate tiles to connect the circuit before the timer runs out, across 15 levels. No download needed.',
        summary: 'Circuit Breaker is a free timed puzzle game. Rotate the tiles to build an unbroken path for the current, then throw the lever before time runs out.',
        play: 'Every tile carries a straight or corner trace. Turn them until a sealed path runs from the start to the end, then throw the lever. You do not need to use every tile. A failed attempt costs a fuse, and you begin with two.',
        points: ['15 levels, starting on a 4 by 4 grid', 'Grids grow and time gets tighter', 'Layouts are generated as you play, and every one can be solved'],
        controls: [['Click or tap a tile', 'Rotate it'], ['Lever, Enter or Space', 'Send the current'], ['Arrow keys', 'Select a tile'], ['X and R', 'Rotate the selected tile'], ['P', 'Pause']],
        faq: [
            ['Is every Circuit Breaker puzzle solvable?', 'Yes. The game builds a complete path first and then scrambles the tiles, so a solution always exists.'],
            ['Do I have to use every tile?', 'No. You only need a sealed path from start to end.']
        ]
    },
    {
        id: 'jezzball', slug: 'containment-grid', name: 'Containment Grid', kind: 'Wall-building arcade puzzle', genre: ['Arcade', 'Puzzle'], color: '#5fb8f5',
        title: 'Containment Grid: Free Ball-Trapping Arcade Game',
        description: 'Play Containment Grid free in your browser. Build walls to trap bouncing plasma balls and seal off 75% of the field in 60 seconds. No download.',
        summary: 'Containment Grid is a free arcade puzzle about trapping bouncing balls. Build walls to shrink the space they can move in.',
        play: 'Click to fire a wall across the field. If a ball hits the wall while it is still growing, you lose a life. Seal off 75% of the field within 60 seconds to clear the level. Each new level adds another ball.',
        points: ['Two balls on the first level, plus one more each level', '60 seconds per level', 'Start with three lives', 'Walls can run across or up and down'],
        controls: [['Click or tap', 'Fire a wall'], ['Right-click, Control, or TURN', 'Turn the wall'], ['Space or tap', 'Start'], ['P', 'Pause'], ['R', 'Restart']],
        faq: [
            ['Is Containment Grid like JezzBall?', 'Yes. It uses the same idea as JezzBall, the 1992 Windows game: build walls, avoid the balls and fill 75% of the field.'],
            ['What is a good strategy?', 'Fire walls when the balls are moving away, and close off small sections first so each wall finishes quickly.']
        ]
    },
    {
        id: 'tidehold', slug: 'tidehold', name: 'Tidehold', kind: '3D tower defense', genre: ['Strategy', 'Tower defense'], color: '#5cc9cf',
        title: 'Tidehold: Free 3D Tower Defense Game Online',
        description: 'Play Tidehold free in your browser. A 3D coastal tower defense campaign with three maps, 24 waves and nine tower specializations. No download.',
        summary: 'Tidehold is a free 3D tower defense game set on a storm-hit coast. Build and specialize towers to stop sea creatures from getting through.',
        play: 'Spend gold to build towers on the brass rings beside the path. Defeat each wave to earn more, then upgrade a tower along one of three paths. The campaign crosses three maps: Breakwater, Kelp Gate and Abyssal Stair.',
        points: ['Three maps with eight waves each', 'Beacon hits single targets from long range', 'Coral Mortar deals splash damage and slows enemies', 'Whirlpool holds and damages groups', 'Three specializations for each tower'],
        controls: [['Click or tap a ring', 'Build a tower'], ['1, 2, 3', 'Choose a tower type'], ['Click or tap a tower', 'Upgrade it'], ['Space', 'Start, or call the next wave'], ['P', 'Pause'], ['R', 'Return to the menu']],
        faq: [
            ['How long is the Tidehold campaign?', 'There are three maps with eight waves each, for 24 waves in total.'],
            ['Which tower should I build first?', 'The Beacon. It is the cheapest tower at 50 gold, and a new game starts with 132.']
        ]
    }
];

module.exports = { SITE, GAMES };
