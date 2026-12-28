// Containment Grid — wall off the plasma. Rules and input; drawing is in jezzball-view.js

// Balls advance in fixed steps, so their speed does not depend on the screen's refresh rate
const JEZZ_STEP = 1000 / 120;

class JezzballGame {
    constructor(canvas) {
        this.canvas = canvas;
        this.width = 800;
        this.height = 600;
        this.onReady = null;
        this.isReady = false;
        this.isDestroyed = false;

        this.gameState = 'menu'; // menu, playing, cleared, ready, paused, gameOver
        this.score = 0;
        this.lives = 3;
        this.level = 1;
        this.timeLeft = 60; // seconds per level

        this.balls = [];
        this.walls = []; // completed walls
        this.currentWall = null;
        this.isDrawing = false;
        this.wallDirection = 'horizontal';
        this.capturedArea = 0;
        this.capturedRegions = [];
        this.totalArea = this.width * this.height;
        this.clearedTimer = 0;
        this.stepTime = 0;

        this.keys = {};
        this.mouse = { x: -1, y: -1 };
        this.view = null;
        this.setupInput();
        this.createLevel();

        this.graphics = new ThreeGraphicsCore(canvas, {
            width: this.width,
            height: this.height,
            backgroundColor: 0x02040c,
            cameraMode: 'world3d'
        });
        this.initGraphics();
    }

    async initGraphics() {
        try {
            await this.graphics.init();
            if (this.isDestroyed || !this.graphics.isInitialized) return;
            this.view = new ContainmentView(this);
            this.tickerCallback = ({ deltaTime }) => this.gameLoop(deltaTime * 16.67);
            this.graphics.getTicker().add(this.tickerCallback);
            this.graphics.start();
        } catch (err) {
            console.error('Containment Grid init failed:', err);
        } finally {
            this.isReady = true;
            queueMicrotask(() => this.onReady?.());
        }
    }

    createLevel() {
        this.balls = [];
        this.walls = [];
        this.currentWall = null;
        this.isDrawing = false;
        this.capturedArea = 0;
        this.capturedRegions = [];

        // Two balls on level 1, one more per level, 50 at most
        const ballCount = Math.min(50, this.level + 1);

        // Lives are set once per game: one more than the first level's balls
        if (this.level === 1) this.lives = ballCount + 1;

        const ballSpeed = this.getBallSpeed();
        for (let i = 0; i < ballCount; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = ballSpeed * (0.92 + Math.random() * 0.16);
            this.balls.push({
                x: 50 + Math.random() * (this.width - 100),
                y: 50 + Math.random() * (this.height - 100),
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                radius: 8
            });
        }

        this.timeLeft = 60;
        this.view?.newLevel();
    }

    // ── Input ───────────────────────────────────────────────────────

    isActive() {
        if (arcadeDialogOpen()) return false;
        return document.getElementById('game-canvas') === this.canvas;
    }

    setupInput() {
        this.keydownHandler = (e) => {
            if (!this.isActive()) return;
            this.keys[e.code] = true;

            if (e.code === 'Space') {
                e.preventDefault();
                if (!e.repeat) this.advance();
            }
            if (e.code === 'KeyP' && !e.repeat) this.togglePause();
            if (e.code === 'KeyR' && !e.repeat && this.gameState !== 'menu') this.startGame();

            // Control changes the line direction once per press
            if ((e.code === 'ControlLeft' || e.code === 'ControlRight') && !e.repeat) {
                e.preventDefault();
                this.flipDirection();
            }
        };
        this.keyupHandler = (e) => { this.keys[e.code] = false; };

        const track = (e) => {
            const p = this.view?.pointer(e.clientX, e.clientY);
            if (p) this.mouse = p;
        };
        this.pointerMoveHandler = track;
        this.pointerDownHandler = (e) => {
            if (!this.isActive()) return;
            if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
            track(e);
            if (this.gameState === 'paused') {
                this.togglePause();
                return;
            }
            // A Mac control-click arrives as a left press too, but Control already flips the line
            if (e.button === 2) {
                if (this.gameState === 'playing') this.flipDirection();
                return;
            }
            if (e.ctrlKey) return;
            if (this.gameState !== 'playing') this.advance();
            else if (!this.isDrawing) this.startWall(this.mouse.x, this.mouse.y);
        };
        this.contextmenuHandler = (e) => e.preventDefault();

        document.addEventListener('keydown', this.keydownHandler);
        document.addEventListener('keyup', this.keyupHandler);
        this.canvas.addEventListener('pointermove', this.pointerMoveHandler);
        this.canvas.addEventListener('pointerdown', this.pointerDownHandler);
        this.canvas.addEventListener('contextmenu', this.contextmenuHandler);
        this.canvas.style.touchAction = 'none';
    }

    flipDirection() {
        this.wallDirection = this.wallDirection === 'horizontal' ? 'vertical' : 'horizontal';
    }

    /** Space or a click on any screen that is waiting for the player. */
    advance() {
        if (this.gameState === 'menu' || this.gameState === 'gameOver') this.startGame();
        else if (this.gameState === 'ready') this.gameState = 'playing';
    }

    startWall(x, y) {
        if (this.isPointCaptured(x, y)) return;

        this.isDrawing = true;
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('jezzball', 'draw');
        this.currentWall = {
            clickX: x, // Store original click point
            clickY: y,
            startX: x,
            startY: y,
            endX: x,
            endY: y,
            direction: this.wallDirection,
            extending: true
        };
    }

    startGame() {
        this.gameState = 'playing';
        this.score = 0;
        this.level = 1;
        this.createLevel();
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('jezzball', 'start');
    }

    togglePause() {
        if (this.gameState === 'playing') this.gameState = 'paused';
        else if (this.gameState === 'paused') this.gameState = 'playing';
    }

    // ── Simulation ──────────────────────────────────────────────────

    gameLoop(deltaTime) {
        if (this.isDestroyed) return;
        this.update(deltaTime);
        this.view?.update(deltaTime);
    }

    update(deltaTime) {
        if (this.gameState === 'cleared') {
            this.clearedTimer += deltaTime;
            if (this.clearedTimer >= 1700) {
                this.createLevel();
                this.gameState = 'ready';
            }
            return;
        }
        if (this.gameState !== 'playing') return;

        const prevSecond = Math.ceil(this.timeLeft);
        this.timeLeft -= deltaTime / 1000;
        if (this.timeLeft <= 0) {
            this.timeUp();
            return;
        }
        if (Math.ceil(this.timeLeft) < prevSecond && Math.ceil(this.timeLeft) <= 10) {
            if (typeof audioManager !== 'undefined') audioManager.playGameSfx('jezzball', 'tick');
        }

        this.stepTime += deltaTime;
        while (this.stepTime >= JEZZ_STEP && this.gameState === 'playing') {
            this.stepTime -= JEZZ_STEP;
            if (this.isDrawing && this.currentWall) this.updateWall(JEZZ_STEP);
            if (this.gameState === 'playing') this.moveBalls();
        }
    }

    moveBalls() {
        for (const ball of this.balls) {
            ball.x += ball.vx;
            ball.y += ball.vy;

            if (ball.x - ball.radius <= 0 || ball.x + ball.radius >= this.width) {
                ball.vx = -ball.vx;
                ball.x = Math.max(ball.radius, Math.min(this.width - ball.radius, ball.x));
                this.view?.bounce(ball);
            }
            if (ball.y - ball.radius <= 0 || ball.y + ball.radius >= this.height) {
                ball.vy = -ball.vy;
                ball.y = Math.max(ball.radius, Math.min(this.height - ball.radius, ball.y));
                this.view?.bounce(ball);
            }

            for (const wall of this.walls) {
                if (this.checkBallWallCollision(ball, wall)) this.reflectBall(ball, wall);
            }

            // Filled-in territory is solid, so a ball that clips a corner bounces back out
            this.resolveBallAgainstCaptured(ball);

            if (this.currentWall?.extending && this.checkBallWallCollision(ball, this.currentWall)) {
                this.cancelWall(ball.x, ball.y);
                this.lives--;
                if (this.lives <= 0) {
                    this.gameOver();
                    return;
                }
            }
        }
    }

    getBallSpeed() {
        // Level 1 stays readable for a first run; later levels still ramp up.
        const baseSpeed = 4.4;
        const ramp = 1 + (this.level - 1) * 0.14;
        return Math.min(13.5, baseSpeed * ramp);
    }

    updateWall(deltaTime) {
        if (!this.currentWall) return;

        const speed = 470; // pixels per second
        const dt = Number.isFinite(deltaTime) ? Math.min(Math.max(deltaTime, 0), 50) : 16;
        const moveDistance = speed * dt / 1000;

        if (this.currentWall.direction === 'horizontal') {
            const y = this.currentWall.clickY;
            const left = this.advanceWallEnd(this.currentWall.startX, this.currentWall.startX - moveDistance, y, 'horizontal');
            this.currentWall.startX = left.pos;
            const right = this.advanceWallEnd(this.currentWall.endX, this.currentWall.endX + moveDistance, y, 'horizontal');
            this.currentWall.endX = right.pos;
            if (left.stopped && right.stopped) {
                this.completeWall();
            }
        } else {
            const x = this.currentWall.clickX;
            const up = this.advanceWallEnd(this.currentWall.startY, this.currentWall.startY - moveDistance, x, 'vertical');
            this.currentWall.startY = up.pos;
            const down = this.advanceWallEnd(this.currentWall.endY, this.currentWall.endY + moveDistance, x, 'vertical');
            this.currentWall.endY = down.pos;
            if (up.stopped && down.stopped) {
                this.completeWall();
            }
        }
    }

    advanceWallEnd(from, to, fixed, orientation) {
        const increasing = to > from;
        const limit = orientation === 'horizontal'
            ? (increasing ? this.width : 0)
            : (increasing ? this.height : 0);
        let stop = to;
        let stopped = false;

        const consider = (value) => {
            if (increasing) {
                if (value >= from - 0.01 && value <= stop + 0.01) {
                    stop = Math.min(stop, value);
                    stopped = true;
                }
            } else if (value <= from + 0.01 && value >= stop - 0.01) {
                stop = Math.max(stop, value);
                stopped = true;
            }
        };

        if (increasing && to >= limit) consider(limit);
        if (!increasing && to <= limit) consider(limit);

        for (const wall of this.walls) {
            if (orientation === 'horizontal') {
                if (wall.direction === 'vertical') {
                    const yMin = Math.min(wall.startY, wall.endY);
                    const yMax = Math.max(wall.startY, wall.endY);
                    if (fixed >= yMin - 1 && fixed <= yMax + 1) consider(wall.startX);
                } else if (Math.abs(fixed - wall.startY) < 6) {
                    consider(increasing ? wall.startX : wall.endX);
                }
            } else if (wall.direction === 'horizontal') {
                const xMin = Math.min(wall.startX, wall.endX);
                const xMax = Math.max(wall.startX, wall.endX);
                if (fixed >= xMin - 1 && fixed <= xMax + 1) consider(wall.startY);
            } else if (Math.abs(fixed - wall.startX) < 6) {
                consider(increasing ? wall.startY : wall.endY);
            }
        }

        if (this.capturedRegions) {
            for (const area of this.capturedRegions) {
                if (orientation === 'horizontal') {
                    if (fixed < area.y || fixed > area.y + area.height) continue;
                    consider(increasing ? area.x : area.x + area.width);
                } else {
                    if (fixed < area.x || fixed > area.x + area.width) continue;
                    consider(increasing ? area.y : area.y + area.height);
                }
            }
        }

        if (!stopped) {
            stop = Math.max(0, Math.min(orientation === 'horizontal' ? this.width : this.height, to));
        }
        return { pos: stop, stopped };
    }

    completeWall() {
        if (!this.currentWall) return;

        // Add wall to completed walls
        this.walls.push({
            startX: this.currentWall.startX,
            startY: this.currentWall.startY,
            endX: this.currentWall.endX,
            endY: this.currentWall.endY,
            direction: this.currentWall.direction
        });

        // Calculate and fill captured areas
        this.calculateCapturedAreas();
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('jezzball', 'capture');

        this.currentWall = null;
        this.isDrawing = false;
    }

    calculateCapturedAreas() {
        // Flood-fill from every ball. Cells a ball can no longer reach are filled in.
        const cell = 2;
        const cols = Math.ceil(this.width / cell);
        const rows = Math.ceil(this.height / cell);
        const blocked = new Uint8Array(cols * rows);
        const reachable = new Uint8Array(cols * rows);
        const pad = 2;

        for (let i = 0; i < this.walls.length; i++) {
            const wall = this.walls[i];
            if (wall.direction === 'horizontal') {
                const y = wall.startY;
                this.markBlockedRect(blocked, cols, rows, cell, wall.startX, y - pad, wall.endX, y + pad);
            } else {
                const x = wall.startX;
                this.markBlockedRect(blocked, cols, rows, cell, x - pad, wall.startY, x + pad, wall.endY);
            }
        }

        const stack = [];
        const push = (x, y) => {
            if (x < 0 || y < 0 || x >= cols || y >= rows) return false;
            const index = y * cols + x;
            if (reachable[index] || blocked[index]) return false;
            reachable[index] = 1;
            stack.push(x, y);
            return true;
        };

        for (let i = 0; i < this.balls.length; i++) {
            const ball = this.balls[i];
            const gx = Math.floor(ball.x / cell);
            const gy = Math.floor(ball.y / cell);
            if (push(gx, gy)) continue;

            const maxR = Math.ceil((ball.radius + 6) / cell);
            let seeded = false;
            for (let r = 1; r <= maxR && !seeded; r++) {
                for (let dy = -r; dy <= r && !seeded; dy++) {
                    for (let dx = -r; dx <= r; dx++) {
                        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
                        if (push(gx + dx, gy + dy)) {
                            seeded = true;
                            break;
                        }
                    }
                }
            }
        }

        while (stack.length > 0) {
            const y = stack.pop();
            const x = stack.pop();
            push(x + 1, y);
            push(x - 1, y);
            push(x, y + 1);
            push(x, y - 1);
        }

        const consumed = new Uint8Array(cols * rows);
        const regions = [];
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; ) {
                const index = y * cols + x;
                if (consumed[index] || reachable[index] || blocked[index]) {
                    x++;
                    continue;
                }

                let w = 1;
                while (x + w < cols) {
                    const next = y * cols + x + w;
                    if (consumed[next] || reachable[next] || blocked[next]) break;
                    w++;
                }

                let h = 1;
                let growing = true;
                while (growing && y + h < rows) {
                    for (let k = 0; k < w; k++) {
                        const next = (y + h) * cols + x + k;
                        if (consumed[next] || reachable[next] || blocked[next]) {
                            growing = false;
                            break;
                        }
                    }
                    if (growing) h++;
                }

                for (let yy = 0; yy < h; yy++) {
                    const row = (y + yy) * cols + x;
                    for (let xx = 0; xx < w; xx++) consumed[row + xx] = 1;
                }

                let px = x * cell;
                let py = y * cell;
                let pw = w * cell;
                let ph = h * cell;
                if (px + pw > this.width) pw = this.width - px;
                if (py + ph > this.height) ph = this.height - py;
                if (pw > 0 && ph > 0) {
                    regions.push({ x: px, y: py, width: pw, height: ph });
                }
                x += w;
            }
        }

        let area = 0;
        for (let i = 0; i < regions.length; i++) {
            area += regions[i].width * regions[i].height;
        }

        this.capturedRegions = regions;
        const before = this.capturedArea;
        this.capturedArea = area;
        this.view?.captured(regions, before);

        if (this.totalArea > 0 && (area / this.totalArea) * 100 >= 75) {
            this.levelUp();
        }
    }

    markBlockedRect(blocked, cols, rows, cell, x0, y0, x1, y1) {
        const left = Math.min(x0, x1);
        const right = Math.max(x0, x1);
        const top = Math.min(y0, y1);
        const bottom = Math.max(y0, y1);
        const gx0 = Math.max(0, Math.floor(left / cell));
        const gy0 = Math.max(0, Math.floor(top / cell));
        const gx1 = Math.min(cols - 1, Math.floor((right - 1e-4) / cell));
        const gy1 = Math.min(rows - 1, Math.floor((bottom - 1e-4) / cell));
        if (gx1 < gx0 || gy1 < gy0) return;

        for (let y = gy0; y <= gy1; y++) {
            const row = y * cols;
            for (let x = gx0; x <= gx1; x++) blocked[row + x] = 1;
        }
    }

    isPointCaptured(x, y) {
        const regions = this.capturedRegions;
        if (!regions) return false;
        for (let i = 0; i < regions.length; i++) {
            const area = regions[i];
            if (x >= area.x && x < area.x + area.width && y >= area.y && y < area.y + area.height) {
                return true;
            }
        }
        return false;
    }

    resolveBallAgainstCaptured(ball) {
        const regions = this.capturedRegions;
        if (!regions || regions.length === 0) return;

        const radiusSq = ball.radius * ball.radius;
        for (let i = 0; i < regions.length; i++) {
            const area = regions[i];
            const nearestX = Math.max(area.x, Math.min(ball.x, area.x + area.width));
            const nearestY = Math.max(area.y, Math.min(ball.y, area.y + area.height));
            const dx = ball.x - nearestX;
            const dy = ball.y - nearestY;
            const distSq = dx * dx + dy * dy;
            if (distSq >= radiusSq) continue;

            if (distSq === 0) {
                const left = ball.x - area.x;
                const right = area.x + area.width - ball.x;
                const top = ball.y - area.y;
                const bottom = area.y + area.height - ball.y;
                const minPen = Math.min(left, right, top, bottom);
                if (minPen === left) {
                    ball.x = area.x - ball.radius;
                    ball.vx = -Math.abs(ball.vx);
                } else if (minPen === right) {
                    ball.x = area.x + area.width + ball.radius;
                    ball.vx = Math.abs(ball.vx);
                } else if (minPen === top) {
                    ball.y = area.y - ball.radius;
                    ball.vy = -Math.abs(ball.vy);
                } else {
                    ball.y = area.y + area.height + ball.radius;
                    ball.vy = Math.abs(ball.vy);
                }
                continue;
            }

            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = ball.radius - dist;
            ball.x += nx * overlap;
            ball.y += ny * overlap;
            const dot = ball.vx * nx + ball.vy * ny;
            if (dot < 0) {
                ball.vx -= 2 * dot * nx;
                ball.vy -= 2 * dot * ny;
            }
        }
    }

    cancelWall(hitX, hitY) {
        const wall = this.currentWall;
        this.currentWall = null;
        this.isDrawing = false;
        this.view?.broken(wall, hitX, hitY);
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('jezzball', 'fail');
    }

    checkBallWallCollision(ball, wall) {
        // Simple line-circle collision detection
        const dx = wall.endX - wall.startX;
        const dy = wall.endY - wall.startY;
        const length = Math.sqrt(dx * dx + dy * dy);

        if (length === 0) return false;

        const t = Math.max(0, Math.min(1,
            ((ball.x - wall.startX) * dx + (ball.y - wall.startY) * dy) / (length * length)
        ));

        const closestX = wall.startX + t * dx;
        const closestY = wall.startY + t * dy;

        const distance = Math.sqrt(
            (ball.x - closestX) * (ball.x - closestX) +
            (ball.y - closestY) * (ball.y - closestY)
        );

        return distance < ball.radius + 2; // Wall thickness
    }

    reflectBall(ball, wall) {
        // Calculate reflection off wall
        const dx = wall.endX - wall.startX;
        const dy = wall.endY - wall.startY;
        const length = Math.sqrt(dx * dx + dy * dy);

        if (length > 0) {
            const nx = -dy / length;
            const ny = dx / length;

            const dot = ball.vx * nx + ball.vy * ny;
            ball.vx -= 2 * dot * nx;
            ball.vy -= 2 * dot * ny;
            this.view?.bounce(ball);
        }
    }

    /** The finished grid seals shut, then the next reactor waits for the player. */
    levelUp() {
        this.level++;
        this.score += 500 * this.level; // bonus for completing the level
        this.gameState = 'cleared';
        this.clearedTimer = 0;
        if (typeof audioManager !== 'undefined') audioManager.playSfx('lineClear');
    }

    timeUp() {
        this.lives--;
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('jezzball', 'fail');
        if (this.lives <= 0) {
            this.gameOver();
        } else {
            this.retryLevel();
        }
    }

    /** Same level again with fresh balls. Level 1 keeps the lives already lost. */
    retryLevel() {
        const { lives } = this;
        this.createLevel();
        this.lives = lives;
        this.gameState = 'ready';
    }

    gameOver() {
        this.gameState = 'gameOver';
        if (typeof audioManager !== 'undefined') audioManager.playSfx('gameOver');
        if (highScoreManager.checkHighScore('jezzball', this.score)) {
            highScoreManager.requestNameEntry('jezzball', this.score);
        }
    }

    cleanup() {
        this.isDestroyed = true;
        document.removeEventListener('keydown', this.keydownHandler);
        document.removeEventListener('keyup', this.keyupHandler);
        this.canvas.removeEventListener('pointermove', this.pointerMoveHandler);
        this.canvas.removeEventListener('pointerdown', this.pointerDownHandler);
        this.canvas.removeEventListener('contextmenu', this.contextmenuHandler);
        if (this.touchControls) {
            this.touchControls.destroy();
            this.touchControls = null;
        }
        if (this.tickerCallback) this.graphics.getTicker().remove(this.tickerCallback);
        this.graphics.stop();
        this.view?.destroy();
        this.view = null;
        this.graphics.destroy();
    }
}

function initJezzball() {
    // Lobby uses cover art — no live preview canvas needed
}
