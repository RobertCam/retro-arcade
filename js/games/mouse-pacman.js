// Mousetrap — third-person maze chase. Rules and input; drawing is in mouse-view.js
class MousePacmanGame {
    constructor(canvas) {
        this.canvas = canvas;
        this.width = canvas.width || 800;
        this.height = canvas.height || 600;
        this.isPreview = this.width < 400;
        this.onReady = null;
        this.isReady = false;
        this.isDestroyed = false;

        this.gameState = 'menu';
        this.score = 0;
        this.lives = 3;
        this.level = 1;
        this.highScore = 0;

        // Classic Pac-Man proportions: loop corridors, no plazas / cul-de-sacs
        this.mazeCols = 28;
        this.mazeRows = 31;
        this.cellSize = 1.85;

        this.maze = [];
        this.tunnelRow = 14;
        this.mouseStartPos = { x: 14, y: 23 };
        this.cheeseCount = 0;
        this.powerPelletCount = 0;
        this.initialCheeseCount = 0;
        this.initialPowerPelletCount = 0;

        // Baselines — mouse stays deliberate; tension comes from routing
        this.baseMouseDelay = 165;
        this.baseCatDelay = 310;
        this.powerModeDuration = 8000;

        this.mouse = {
            x: 14,
            y: 23,
            direction: 3, // start facing up the opening straight
            nextDirection: 3,
            moveTimer: 0,
            moveDelay: this.baseMouseDelay,
            mouthFrame: 0,
            mouthFrameTime: 0,
            worldX: 0,
            worldZ: 0,
            facing: 0
        };

        this.cats = [];
        this.powerModeActive = false;
        this.powerModeTimer = 0;
        this.catsEatenThisPower = 0;

        this.lastTime = 0;
        this.readyTimer = 0;
        this.readyDuration = 1800;
        this.animationTime = 0;

        this.keys = {};
        this.graphics = null;
        this.view = null;
        this.tickerCallback = null;
        this.animationFrameId = null;

        this.initializeMaze();
        this.initializeCats();
        this.mouse.x = this.mouseStartPos.x;
        this.mouse.y = this.mouseStartPos.y;
        this.syncWorldFromGrid(this.mouse);

        this.setupInput();

        if (this.isPreview) {
            this.ctx = canvas.getContext('2d');
            this.drawPreview();
            this.markReady();
            return;
        }

        this.ctx = null;
        this.graphics = new ThreeGraphicsCore(canvas, {
            width: this.width,
            height: this.height,
            backgroundColor: 0x0b0d14,
            cameraMode: 'world3d'
        });

        this.initGraphics();
    }

    markReady() {
        this.isReady = true;
        queueMicrotask(() => {
            if (typeof this.onReady === 'function') this.onReady();
        });
    }

    async initGraphics() {
        try {
            await this.graphics.init();
            if (!this.graphics?.isInitialized || !window.THREE) {
                console.error('Mousetrap: Three.js init failed');
                this.markReady();
                return;
            }
            await this.finishGraphicsInit();
        } catch (err) {
            console.error('Mousetrap init failed:', err);
            this.markReady();
        }
    }

    async finishGraphicsInit() {
        this.view = new MouseView(this);
        this.startGameLoop();
        this.markReady();
    }

    startGameLoop() {
        const ticker = this.graphics.getTicker();
        if (!ticker) return;
        this.tickerCallback = (tickerObj) => {
            if (this.isDestroyed) return;
            const deltaMs = Math.min(Math.max(tickerObj.deltaTime * 16.67, 1), 100);
            this.gameLoop(deltaMs);
        };
        ticker.add(this.tickerCallback);
        this.graphics.start();
    }

    // --- Maze data ---------------------------------------------------------

    initializeMaze() {
        const mazeLayout = this.getClassicMazeLayout();
        this.maze = [];
        this.cheeseCount = 0;
        this.powerPelletCount = 0;

        for (let row = 0; row < this.mazeRows; row++) {
            this.maze[row] = [];
            const line = mazeLayout[row] || '#'.repeat(this.mazeCols);
            for (let col = 0; col < this.mazeCols; col++) {
                const char = line[col] || '#';
                let cellType = 0;
                if (char === '#' || char === '=') {
                    cellType = 1;
                } else if (char === '.') {
                    cellType = 2;
                    this.cheeseCount++;
                } else if (char === 'o' || char === 'O') {
                    cellType = 3;
                    this.powerPelletCount++;
                } else {
                    cellType = 0;
                }
                this.maze[row][col] = cellType;
            }
        }

        this.initialCheeseCount = this.cheeseCount;
        this.initialPowerPelletCount = this.powerPelletCount;
        this.detectTunnelRow();
        this.findMouseStartPosition();
    }

    detectTunnelRow() {
        for (let row = 0; row < this.mazeRows; row++) {
            if (!this.maze[row]) continue;
            let leftOpen = true;
            let rightOpen = true;
            for (let col = 0; col <= 5; col++) {
                if (this.maze[row][col] === 1) { leftOpen = false; break; }
            }
            for (let col = this.mazeCols - 6; col < this.mazeCols; col++) {
                if (this.maze[row][col] === 1) { rightOpen = false; break; }
            }
            let hasDots = false;
            for (let col = 6; col < this.mazeCols - 6; col++) {
                if (this.maze[row][col] === 2 || this.maze[row][col] === 3) {
                    hasDots = true;
                    break;
                }
            }
            if (leftOpen && rightOpen && hasDots) {
                this.tunnelRow = row;
                return;
            }
        }
        this.tunnelRow = 14;
    }

    findMouseStartPosition() {
        const candidates = [
            { x: 14, y: 23 }, { x: 13, y: 23 }, { x: 15, y: 23 },
            { x: 14, y: 22 }, { x: 14, y: 24 }, { x: 13, y: 24 }, { x: 15, y: 24 }
        ];
        for (const pos of candidates) {
            if (pos.y >= 0 && pos.y < this.mazeRows &&
                pos.x >= 0 && pos.x < this.mazeCols &&
                this.maze[pos.y] && this.maze[pos.y][pos.x] !== 1) {
                this.mouseStartPos = { x: pos.x, y: pos.y };
                return;
            }
        }
        for (let row = this.mazeRows - 2; row >= Math.floor(this.mazeRows / 2); row--) {
            for (let col = 12; col <= 16; col++) {
                if (this.maze[row] && this.maze[row][col] !== 1) {
                    this.mouseStartPos = { x: col, y: row };
                    return;
                }
            }
        }
        this.mouseStartPos = { x: 14, y: 23 };
    }

    getClassicMazeLayout() {
        return (this.level - 1) % 2 === 0 ? this.getMazeLayout1() : this.getMazeLayout2();
    }

    getMazeLayout1() {
        // Classic Pac-Man loop geometry (28x31): corridors only, escapes everywhere
        return [
            "############################",
            "#............##............#",
            "#.####.#####.##.#####.####.#",
            "#o####.#####.##.#####.####o#",
            "#.####.#####.##.#####.####.#",
            "#..........................#",
            "#.####.##.########.##.####.#",
            "#.####.##.########.##.####.#",
            "#......##....##....##......#",
            "######.##### ## #####.######",
            "     #.##### ## #####.#     ",
            "     #.##          ##.#     ",
            "     #.## ######## ##.#     ",
            "######.## ######## ##.######",
            "      .              .      ",
            "######.## ######## ##.######",
            "     #.## ######## ##.#     ",
            "     #.##          ##.#     ",
            "     #.## ######## ##.#     ",
            "######.## ######## ##.######",
            "#............##............#",
            "#.####.#####.##.#####.####.#",
            "#.####.#####.##.#####.####.#",
            "#o..##.......  .......##..o#",
            "###.##.##.########.##.##.###",
            "#......##....##....##......#",
            "#.##########.##.##########.#",
            "#.##########.##.##########.#",
            "#..........................#",
            "#.##########################",
            "############################"
        ];
    }

    getMazeLayout2() {
        return [
            "############################",
            "#............##............#",
            "#.####.#####.##.#####.####.#",
            "#o####.#####.##.#####.####o#",
            "#.####.#####.##.#####.####.#",
            "#......##....##....##......#",
            "######.##### ## #####.######",
            "     #.##### ## #####.#     ",
            "     #.##          ##.#     ",
            "     #.## ######## ##.#     ",
            "######.## ######## ##.######",
            "      .              .      ",
            "######.## ######## ##.######",
            "     #.## ######## ##.#     ",
            "     #.##          ##.#     ",
            "     #.## ######## ##.#     ",
            "######.## ######## ##.######",
            "#............##............#",
            "#.####.#####.##.#####.####.#",
            "#.####.#####.##.#####.####.#",
            "#o..##.......  .......##..o#",
            "###.##.##.########.##.##.###",
            "#......##....##....##......#",
            "#.##########.##.##########.#",
            "#.##########.##.##########.#",
            "#..........................#",
            "#.##########################",
            "############################",
            "############################",
            "############################",
            "############################"
        ];
    }

    getDifficulty() {
        const level = this.level || 1;
        if (level <= 1) {
            return {
                catCount: 2,
                catDelay: 340,
                mouseDelay: 170,
                powerMs: 8500,
                introScatterMs: 4500,
                scatterMs: 3000,
                chaseMs: 3800,
                wanderBonus: 0.12
            };
        }
        if (level === 2) {
            return {
                catCount: 3,
                catDelay: 315,
                mouseDelay: 160,
                powerMs: 8000,
                introScatterMs: 3200,
                scatterMs: 2400,
                chaseMs: 4200,
                wanderBonus: 0.05
            };
        }
        return {
            catCount: 3,
            catDelay: Math.max(250, this.baseCatDelay),
            mouseDelay: Math.max(145, this.baseMouseDelay - (level - 3) * 5),
            powerMs: 7500,
            introScatterMs: 2400,
            scatterMs: 2000,
            chaseMs: 4800,
            wanderBonus: 0
        };
    }

    initializeCats() {
        const diff = this.getDifficulty();
        this.powerModeDuration = diff.powerMs;

        // Near ghost-house / top lanes — far from bottom start
        const roster = [
            {
                x: 1, y: 1, dir: 0,
                personality: this.level <= 1 ? 'roam' : 'chase',
                color: '#ff5555', name: 'Blinky'
            },
            { x: 26, y: 1, dir: 2, personality: 'flank', color: '#ffb8ff', name: 'Pinky' },
            { x: 14, y: 11, dir: 1, personality: 'roam', color: '#55ffff', name: 'Inky' }
        ];

        this.cats = roster.slice(0, diff.catCount).map((pos, index) => ({
            x: pos.x,
            y: pos.y,
            direction: pos.dir,
            moveTimer: 400 + index * 180,
            moveDelay: diff.catDelay + index * 40,
            color: pos.color,
            name: pos.name,
            personality: pos.personality,
            state: 'scatter',
            scatterTimer: diff.introScatterMs + index * 500,
            respawnTimer: null,
            worldX: 0,
            worldZ: 0,
            facing: this.dirToYaw(pos.dir)
        }));

        this.cats.forEach((cat) => this.syncWorldFromGrid(cat));
    }

    // --- World helpers -----------------------------------------------------

    cellToWorld(col, row) {
        const cs = this.cellSize;
        return {
            x: (col - this.mazeCols / 2 + 0.5) * cs,
            z: (row - this.mazeRows / 2 + 0.5) * cs
        };
    }

    syncWorldFromGrid(entity) {
        const w = this.cellToWorld(entity.x, entity.y);
        entity.worldX = w.x;
        entity.worldZ = w.z;
        entity.fromX = w.x;
        entity.fromZ = w.z;
        entity.facing = this.dirToYaw(entity.direction);
    }

    /** Glide at a steady pace from where the last step began to the current cell. */
    glide(entity) {
        const target = this.cellToWorld(entity.x, entity.y);
        // Through the tunnel: appear at the far side
        if (Math.abs(target.x - entity.fromX) > this.cellSize * 3) entity.fromX = target.x;
        const k = Math.min(1, entity.moveTimer / entity.moveDelay);
        entity.worldX = entity.fromX + (target.x - entity.fromX) * k;
        entity.worldZ = entity.fromZ + (target.z - entity.fromZ) * k;
    }

    beginStep(entity) {
        entity.fromX = entity.worldX;
        entity.fromZ = entity.worldZ;
    }

    dirToYaw(dir) {
        // 0 right (+X), 1 down (+Z), 2 left (-X), 3 up (-Z)
        if (dir === 0) return Math.PI / 2;
        if (dir === 1) return 0;
        if (dir === 2) return -Math.PI / 2;
        return Math.PI;
    }

    dirVector(dir) {
        if (dir === 0) return { x: 1, z: 0 };
        if (dir === 1) return { x: 0, z: 1 };
        if (dir === 2) return { x: -1, z: 0 };
        return { x: 0, z: -1 };
    }

    // --- Input / game flow -------------------------------------------------

    setupInput() {
        this.keydownHandler = (e) => {
            const nameEntryModal = document.getElementById('name-entry-modal');
            if (nameEntryModal && nameEntryModal.classList.contains('active')) return;
            if (!this.isPreview) {
                const activeCanvas = document.getElementById('game-canvas');
                if (activeCanvas !== this.canvas) return;
            }

            this.keys[e.code] = true;

            if (e.code === 'Space') {
                if (this.gameState === 'menu' || this.gameState === 'gameOver') {
                    this.startGame();
                    e.preventDefault();
                } else if (this.gameState === 'intro') {
                    this.gameState = 'ready';
                    this.readyTimer = 0;
                    this.view?.snap();
                    e.preventDefault();
                } else if (this.gameState === 'playing' || this.gameState === 'ready' || this.gameState === 'paused') {
                    this.togglePause();
                    e.preventDefault();
                }
            }

            if (e.code === 'KeyP' &&
                (this.gameState === 'playing' || this.gameState === 'ready' || this.gameState === 'paused')) {
                this.togglePause();
                e.preventDefault();
            }

            if (e.code === 'KeyR' && this.gameState !== 'menu') {
                this.resetGame();
                e.preventDefault();
            }

            if (this.gameState !== 'playing' && this.gameState !== 'ready') return;

            // Camera-relative tank: always run forward; turn / reverse
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
                this.turnMouse(-1);
                e.preventDefault();
            } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
                this.turnMouse(1);
                e.preventDefault();
            } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
                this.turnMouse(2);
                e.preventDefault();
            } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
                // Keep forward intent (cancel a pending side turn)
                this.mouse.nextDirection = this.mouse.direction;
                e.preventDefault();
            }
        };

        this.keyupHandler = (e) => {
            if (!this.isPreview) {
                const activeCanvas = document.getElementById('game-canvas');
                if (activeCanvas !== this.canvas) return;
            }
            this.keys[e.code] = false;
        };

        document.addEventListener('keydown', this.keydownHandler);
        document.addEventListener('keyup', this.keyupHandler);
    }

    /**
     * Turns are relative to where the mouse is actually facing (camera-forward).
     * Reverse applies immediately. Side turns apply now if open, else buffer.
     * @param {number} side -1 left, +1 right, +2 reverse
     */
    turnMouse(side) {
        const mouse = this.mouse;
        const basis = mouse.direction;

        if (side === 2 || side === -2) {
            const rev = (basis + 2) % 4;
            mouse.direction = rev;
            mouse.nextDirection = rev;
            return;
        }

        const desired = (basis + (side === -1 ? 3 : 1)) % 4;
        mouse.nextDirection = desired;
        if (this.canMoveInDirection(mouse.x, mouse.y, desired)) {
            mouse.direction = desired;
        }
    }

    startGame() {
        this.gameState = 'ready';
        this.score = 0;
        this.lives = 3;
        this.level = 1;
        this.readyTimer = 0;
        this.powerModeActive = false;
        this.powerModeTimer = 0;
        this.baseCatDelay = 310;
        const diff = this.getDifficulty();
        this.mouse.moveDelay = diff.mouseDelay;
        this.powerModeDuration = diff.powerMs;

        this.initializeMaze();
        this.mouse.x = this.mouseStartPos.x;
        this.mouse.y = this.mouseStartPos.y;
        this.mouse.direction = 3;
        this.mouse.nextDirection = 3;
        this.mouse.moveTimer = 0;
        this.syncWorldFromGrid(this.mouse);

        this.initializeCats();
        this.view?.build();
        this.view?.snap();

        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('mouse-pacman', 'start');
    }

    resetGame() {
        this.startGame();
    }

    togglePause() {
        if (this.gameState === 'playing' || this.gameState === 'ready') {
            this.gameState = 'paused';
        } else if (this.gameState === 'paused') {
            this.gameState = 'playing';
        }
    }

    gameOver() {
        if (this.isDestroyed) return;
        this.gameState = 'gameOver';
        if (typeof audioManager !== 'undefined') audioManager.playSfx('gameOver');

        const activeCanvas = document.getElementById('game-canvas');
        if (activeCanvas && activeCanvas === this.canvas) {
            if (highScoreManager.checkHighScore('mouse-pacman', this.score)) {
                highScoreManager.requestNameEntry('mouse-pacman', this.score);
            }
        }
    }

    // --- Loop / update -----------------------------------------------------

    gameLoop(deltaTime) {
        if (this.isDestroyed) return;
        this.animationTime += deltaTime;

        try {
            if (this.gameState === 'playing') {
                this.update(deltaTime);
            } else if (this.gameState === 'ready') {
                this.readyTimer += deltaTime;
                if (this.readyTimer >= this.readyDuration) {
                    this.gameState = 'playing';
                    this.readyTimer = 0;
                            }
            }

            if (this.gameState === 'caught') {
                this.caughtTimer += deltaTime;
                if (this.caughtTimer >= 1100) this.afterCaught();
            }

            this.view?.update(deltaTime);
        } catch (err) {
            console.error('Mousetrap loop error:', err);
            if (this.gameState === 'playing') this.gameState = 'ready';
        }
    }

    update(deltaTime) {
        if (!deltaTime || isNaN(deltaTime) || deltaTime <= 0) deltaTime = 16.67;

        if (this.powerModeActive) {
            this.powerModeTimer += deltaTime;
            if (this.powerModeTimer >= this.powerModeDuration) {
                this.powerModeActive = false;
                this.powerModeTimer = 0;
                if (typeof audioManager !== 'undefined') audioManager.playGameSfx('mouse-pacman', 'alert');
                this.cats.forEach((cat) => {
                    if (cat && cat.state === 'frightened') cat.state = 'chase';
                });
            }
        }

        this.updateMouse(deltaTime);
        this.updateCats(deltaTime);
        this.checkCollisions();

        if (this.cheeseCount === 0 && this.powerPelletCount === 0) {
            this.nextLevel();
        }
    }

    updateMouse(deltaTime) {
        const mouse = this.mouse;
        mouse.moveTimer += deltaTime;

        // Re-try buffered side turn every frame (intersection / opening)
        if (mouse.nextDirection !== mouse.direction) {
            if (this.canMoveInDirection(mouse.x, mouse.y, mouse.nextDirection)) {
                mouse.direction = mouse.nextDirection;
            }
        }

        if (mouse.moveTimer >= mouse.moveDelay) {
            mouse.moveTimer = mouse.moveDelay;
            this.glide(mouse);
            this.beginStep(mouse);
            mouse.moveTimer = 0;

            // Prefer buffered turn at the moment of stepping
            if (mouse.nextDirection !== mouse.direction &&
                this.canMoveInDirection(mouse.x, mouse.y, mouse.nextDirection)) {
                mouse.direction = mouse.nextDirection;
            }

            let nextX = mouse.x;
            let nextY = mouse.y;
            if (mouse.direction === 0) nextX++;
            else if (mouse.direction === 1) nextY++;
            else if (mouse.direction === 2) nextX--;
            else if (mouse.direction === 3) nextY--;

            if (mouse.y === this.tunnelRow) {
                if (mouse.direction === 2 && nextX < 0) nextX = this.mazeCols - 1;
                else if (mouse.direction === 0 && nextX >= this.mazeCols) nextX = 0;
            }

            if (this.isValidCell(nextX, nextY)) {
                mouse.x = nextX;
                mouse.y = nextY;
                this.checkCheeseCollection(mouse.x, mouse.y);
            }
            // Hit a wall: stay put and keep facing — reverse/turn still work
        }

        mouse.mouthFrameTime += deltaTime;
        if (mouse.mouthFrameTime > 150) {
            mouse.mouthFrame = (mouse.mouthFrame + 1) % 2;
            mouse.mouthFrameTime = 0;
        }

        this.glide(mouse);
        const yawTarget = this.dirToYaw(mouse.direction);
        mouse.facing = this.lerpAngle(mouse.facing, yawTarget, 0.28);
    }

    updateCats(deltaTime) {
        this.cats.forEach((cat, index) => {
            if (!cat) return;

            if (cat.state === 'eaten') {
                if (cat.respawnTimer == null) cat.respawnTimer = 2800;
                cat.respawnTimer -= deltaTime;
                if (cat.respawnTimer <= 0) {
                    const starts = [
                        { x: 1, y: 1 }, { x: 26, y: 1 }, { x: 14, y: 11 }
                    ];
                    const pos = starts[index] || { x: 14, y: 11 };
                    cat.x = pos.x;
                    cat.y = pos.y;
                    cat.state = 'scatter';
                    cat.scatterTimer = this.getDifficulty().introScatterMs;
                    cat.respawnTimer = null;
                    cat.moveTimer = 0;
                    this.syncWorldFromGrid(cat);
                }
                return;
            }

            // Scatter ↔ chase cadence (gives the player breathing room)
            if (cat.state === 'scatter' || cat.state === 'chase') {
                const diff = this.getDifficulty();
                cat.scatterTimer = (cat.scatterTimer || 0) - deltaTime;
                if (cat.scatterTimer <= 0) {
                    if (cat.state === 'scatter') {
                        cat.state = 'chase';
                        cat.scatterTimer = diff.chaseMs + index * 400;
                    } else {
                        cat.state = 'scatter';
                        cat.scatterTimer = diff.scatterMs + index * 300;
                    }
                }
            }

            cat.moveTimer += deltaTime;
            if (cat.moveTimer >= cat.moveDelay) {
                cat.moveTimer = cat.moveDelay;
                this.glide(cat);
                this.beginStep(cat);
                cat.moveTimer = 0;
                if (cat.state === 'frightened') this.chooseFleeDirection(cat);
                else this.chooseCatDirection(cat, index);

                let nextX = cat.x;
                let nextY = cat.y;
                if (cat.direction === 0) nextX++;
                else if (cat.direction === 1) nextY++;
                else if (cat.direction === 2) nextX--;
                else if (cat.direction === 3) nextY--;

                if (cat.y === this.tunnelRow) {
                    if (cat.direction === 2 && cat.x === 0) nextX = this.mazeCols - 1;
                    else if (cat.direction === 0 && cat.x === this.mazeCols - 1) nextX = 0;
                }

                if (this.isValidCell(nextX, nextY)) {
                    cat.x = nextX;
                    cat.y = nextY;
                }
            }

            this.glide(cat);
            cat.facing = this.lerpAngle(cat.facing, this.dirToYaw(cat.direction), 0.15);
        });
    }

    lerpAngle(a, b, t) {
        let diff = b - a;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        return a + diff * t;
    }

    isValidCell(x, y) {
        if (!this.maze || !Array.isArray(this.maze)) return false;
        if (y < 0 || y >= this.mazeRows) return false;
        const isTunnelRow = y === this.tunnelRow;
        let actualX = x;
        if (x < 0) {
            if (!isTunnelRow) return false;
            actualX = this.mazeCols - 1;
        } else if (x >= this.mazeCols) {
            if (!isTunnelRow) return false;
            actualX = 0;
        }
        if (!this.maze[y] || this.maze[y][actualX] === undefined) return false;
        return this.maze[y][actualX] !== 1;
    }

    canMoveInDirection(x, y, direction) {
        if (x < 0) x = this.mazeCols - 1;
        if (x >= this.mazeCols) x = 0;
        if (y < 0 || y >= this.mazeRows) return false;

        let targetX = x;
        let targetY = y;
        if (direction === 0) targetX = x + 1;
        else if (direction === 1) targetY = y + 1;
        else if (direction === 2) targetX = x - 1;
        else if (direction === 3) targetY = y - 1;

        if (y === this.tunnelRow && direction === 2 && targetX < 0) return true;
        if (y === this.tunnelRow && direction === 0 && targetX >= this.mazeCols) return true;
        return this.isValidCell(targetX, targetY);
    }

    checkCheeseCollection(x, y) {
        if (x < 0) x = this.mazeCols - 1;
        if (x >= this.mazeCols) x = 0;
        if (y < 0 || y >= this.mazeRows) return;
        if (!this.maze[y] || this.maze[y][x] === undefined) return;

        const cell = this.maze[y][x];
        if (cell === 2) {
            this.maze[y][x] = 0;
            this.cheeseCount--;
            this.score += 10;
            this.view?.eat(x, y, false);
            if (typeof audioManager !== 'undefined') audioManager.playGameSfx('mouse-pacman', 'chomp');
        } else if (cell === 3) {
            this.maze[y][x] = 0;
            this.powerPelletCount--;
            this.score += 50;
            this.view?.eat(x, y, true);
            this.activatePowerMode();
        }
    }

    activatePowerMode() {
        this.powerModeActive = true;
        this.powerModeTimer = 0;
        this.catsEatenThisPower = 0;
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('mouse-pacman', 'power');
        this.cats.forEach((cat) => {
            if (cat && cat.state !== 'eaten') {
                cat.state = 'frightened';
                cat.direction = (cat.direction + 2) % 4;
            }
        });
    }

    getCatTarget(cat, index) {
        const scatterCorners = [
            { x: this.mazeCols - 2, y: 1 },
            { x: 1, y: 1 },
            { x: this.mazeCols - 2, y: this.mazeRows - 2 }
        ];

        if (cat.state === 'scatter') {
            return scatterCorners[index % scatterCorners.length];
        }

        const mx = this.mouse.x;
        const my = this.mouse.y;
        const dv = this.dirVector(this.mouse.direction);

        if (cat.personality === 'flank') {
            // Aim a few tiles ahead of the mouse
            return {
                x: mx + dv.x * 4,
                y: my + dv.z * 4
            };
        }
        if (cat.personality === 'roam') {
            // Loose pull toward mouse with noise — feels like patrolling
            return {
                x: mx + (Math.random() < 0.5 ? -5 : 5),
                y: my + (Math.random() < 0.5 ? -3 : 3)
            };
        }
        // chase personality: direct
        return { x: mx, y: my };
    }

    chooseCatDirection(cat, index) {
        const possibleDirs = [];
        const reverse = (cat.direction + 2) % 4;
        for (let dir = 0; dir < 4; dir++) {
            if (dir === reverse) continue;
            if (this.canMoveInDirection(cat.x, cat.y, dir)) possibleDirs.push(dir);
        }
        if (possibleDirs.length === 0) {
            for (let dir = 0; dir < 4; dir++) {
                if (this.canMoveInDirection(cat.x, cat.y, dir)) possibleDirs.push(dir);
            }
        }
        if (possibleDirs.length === 0) return;
        if (possibleDirs.length === 1) {
            cat.direction = possibleDirs[0];
            return;
        }

        // Roamers often pick randomly so they don't dogpile
        const bonus = this.getDifficulty().wanderBonus || 0;
        const wanderChance = (cat.personality === 'roam' ? 0.55
            : cat.personality === 'flank' ? 0.28
            : 0.18) + bonus;
        if (Math.random() < wanderChance) {
            cat.direction = possibleDirs[Math.floor(Math.random() * possibleDirs.length)];
            return;
        }

        const target = this.getCatTarget(cat, index);
        let bestDir = possibleDirs[0];
        let bestDist = Infinity;
        possibleDirs.forEach((dir) => {
            let tx = cat.x;
            let ty = cat.y;
            if (dir === 0) tx++;
            else if (dir === 1) ty++;
            else if (dir === 2) tx--;
            else if (dir === 3) ty--;
            const dist = Math.abs(tx - target.x) + Math.abs(ty - target.y);
            const prefer = dir === cat.direction ? dist * 0.82 : dist;
            if (prefer < bestDist) {
                bestDist = prefer;
                bestDir = dir;
            }
        });
        cat.direction = bestDir;
    }

    chooseFleeDirection(cat) {
        const possibleDirs = [];
        for (let dir = 0; dir < 4; dir++) {
            if (this.canMoveInDirection(cat.x, cat.y, dir)) possibleDirs.push(dir);
        }
        if (possibleDirs.length === 0) return;

        let bestDir = possibleDirs[0];
        let bestDist = -1;
        possibleDirs.forEach((dir) => {
            let tx = cat.x;
            let ty = cat.y;
            if (dir === 0) tx++;
            else if (dir === 1) ty++;
            else if (dir === 2) tx--;
            else if (dir === 3) ty--;
            const dist = Math.abs(tx - this.mouse.x) + Math.abs(ty - this.mouse.y);
            if (dist > bestDist) {
                bestDist = dist;
                bestDir = dir;
            }
        });
        // Occasional random flee so power mode isn't trivial
        cat.direction = Math.random() < 0.25
            ? possibleDirs[Math.floor(Math.random() * possibleDirs.length)]
            : bestDir;
    }

    checkCollisions() {
        if (!this.mouse || !this.cats) return;
        this.cats.forEach((cat) => {
            if (!cat || cat.state === 'eaten' || this.gameState !== 'playing') return;
            if (cat.x === this.mouse.x && cat.y === this.mouse.y) {
                if (cat.state === 'frightened') {
                    cat.state = 'eaten';
                    this.catsEatenThisPower = (this.catsEatenThisPower || 0) + 1;
                    this.score += 200 * Math.pow(2, this.catsEatenThisPower - 1);
                    this.view?.catBeaten(cat);
                    if (typeof audioManager !== 'undefined') audioManager.playGameSfx('mouse-pacman', 'chomp');
                } else {
                    this.loseLife();
                }
            }
        });
    }

    loseLife() {
        this.lives--;
        this.gameState = 'caught';
        this.caughtTimer = 0;
        this.view?.caught();
        if (typeof audioManager !== 'undefined') audioManager.playSfx('hit');
    }

    /** After the tumble: back to the start, or the end of the game. */
    afterCaught() {
        if (this.lives <= 0) {
            this.gameOver();
            return;
        }

        this.mouse.x = this.mouseStartPos.x;
        this.mouse.y = this.mouseStartPos.y;
        this.mouse.direction = 3;
        this.mouse.nextDirection = 3;
        this.mouse.moveTimer = 0;
        this.syncWorldFromGrid(this.mouse);
        this.initializeCats();
        this.powerModeActive = false;
        this.powerModeTimer = 0;
        this.gameState = 'ready';
        this.readyTimer = 0;
        this.view?.snap();
    }

    nextLevel() {
        this.level++;
        this.score += 1000;
        this.initializeMaze();
        this.mouse.x = this.mouseStartPos.x;
        this.mouse.y = this.mouseStartPos.y;
        this.mouse.direction = 3;
        this.mouse.nextDirection = 3;
        this.mouse.moveTimer = 0;
        const diff = this.getDifficulty();
        this.mouse.moveDelay = diff.mouseDelay;
        this.baseCatDelay = Math.max(220, diff.catDelay);
        this.syncWorldFromGrid(this.mouse);

        this.initializeCats();
        this.powerModeActive = false;
        this.powerModeTimer = 0;
        // Show the new room and wait for the player
        this.gameState = 'intro';
        this.readyTimer = 0;
        if (typeof audioManager !== 'undefined') audioManager.playSfx('lineClear');
        this.view?.build();
        this.view?.snap();
    }

    drawPreview() {
        if (!this.ctx) return;
        const ctx = this.ctx;
        ctx.fillStyle = '#000011';
        ctx.fillRect(0, 0, this.width, this.height);

        ctx.fillStyle = '#ffff00';
        ctx.font = 'bold 14px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText('MOUSETRAP', this.width / 2, this.height / 2 - 8);
        ctx.fillStyle = '#88aaff';
        ctx.font = '10px Courier New';
        ctx.fillText('3D Maze Chase', this.width / 2, this.height / 2 + 10);
    }

    cleanup() {
        this.isDestroyed = true;

        if (this.graphics) {
            const ticker = this.graphics.getTicker();
            if (ticker && this.tickerCallback) ticker.remove(this.tickerCallback);
            this.view?.destroy();
            this.view = null;
            this.graphics.destroy();
            this.graphics = null;
        }

        if (this.animationFrameId !== null) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }

        if (this.keydownHandler) document.removeEventListener('keydown', this.keydownHandler);
        if (this.keyupHandler) document.removeEventListener('keyup', this.keyupHandler);
    }
}

function initMousePacman() {
    // Lobby uses cover art — no live preview canvas needed
}
