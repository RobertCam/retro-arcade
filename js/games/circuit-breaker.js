/**
 * Circuit Breaker — close a load-center circuit before the throw timer hits zero.
 */
const CB_TILE_MASKS = {
    straight: 0b0101,
    corner: 0b0011,
    source: 0b0010,
    sink: 0b0010,
    component: 0
};
const CB_DIR = { N: 1, E: 2, S: 4, W: 8 };

class CircuitBreakerGame {
    constructor(canvas) {
        this.canvas = canvas;
        this.width = 800;
        this.height = 600;
        this.isPreview = canvas.width < 400;
        this.onReady = null;
        this.isReady = false;

        if (this.isPreview) {
            this.ctx = canvas.getContext('2d');
            this.graphics = null;
        } else {
            this.ctx = null;
            this.graphics = new ThreeGraphicsCore(canvas, {
                width: this.width,
                height: this.height,
                backgroundColor: 0x121418,
                pixelPerfect: true,
                cameraMode: 'playfield2d'
            });
        }

        this.gameState = 'menu';
        this.score = 0;
        this.lives = 2;
        this.levelIndex = 0;
        this.loopCount = 0;
        this.movesUsed = 0;
        this.parMoves = 0;
        this.levelTime = 22;
        this.timeLeft = 22;
        this.energyLock = false;
        this.circuitLive = false;
        this.circuitClosed = false;
        this._lastTickSec = null;
        this._advanceTimer = null;

        this.gridCols = 6;
        this.gridRows = 6;
        this.grid = [];
        this.selCol = 0;
        this.selRow = 0;
        this.powered = new Set();

        this.boardX = 0;
        this.boardY = 0;
        this.tileSize = 48;

        this.keys = {};
        this.lastTime = 0;
        this.tickerCallback = null;
        this.rafId = null;

        this.view = null;

        this.setupInput();
        if (this.isPreview) {
            this.gameLoop();
        } else {
            this.initGraphics();
        }
    }

    markReady() {
        this.isReady = true;
        queueMicrotask(() => {
            if (typeof this.onReady === 'function') this.onReady();
        });
    }

    async initGraphics() {
        if (this.isPreview) return;
        try {
            await this.graphics.init();
            if (!this.graphics?.isInitialized) {
                this.startFallbackLoop();
                this.markReady();
                return;
            }
            await this.finishGraphicsInit();
        } catch (err) {
            console.error('Circuit Breaker init failed:', err);
            this.startFallbackLoop();
            this.markReady();
        }
    }

    async finishGraphicsInit() {
        try {
            this.view = new CircuitView(this);
            this.showDemo();
            this.startGameLoop();
            this.graphics.start?.();
        } catch (err) {
            console.error('Circuit Breaker finishGraphicsInit failed:', err);
            this.startFallbackLoop();
        } finally {
            this.markReady();
        }
    }

    /** A solved board with current running, shown behind the title. */
    showDemo() {
        this.levelIndex = 0;
        this.loadLevel(4);
        this.grid.flat().forEach((tile) => { if (tile) tile.rotation = tile.solutionRotation; });
        this.view.tiles.flat().forEach((v) => {
            v.angle = v.target = (-this.grid[v.r][v.c].rotation * Math.PI) / 2;
        });
        this.view.showcase(this.traceCurrent().chain);
    }

    startFallbackLoop() {
        if (this.rafId) return;
        const tick = (now) => {
            if (this.lastTime === 0) this.lastTime = now;
            const deltaMs = Math.min(now - this.lastTime, 50);
            this.lastTime = now;
            this.gameLoop(deltaMs);
            this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
    }

    startGameLoop() {
        const ticker = this.graphics?.getTicker();
        if (ticker) {
            this.tickerCallback = (tickerObj) => {
                const deltaMs = Math.min(Math.max((tickerObj.deltaTime ?? 1) * 16.67, 1), 50);
                this.gameLoop(deltaMs);
            };
            ticker.add(this.tickerCallback);
        } else {
            this.startFallbackLoop();
        }
    }

    gameLoop(deltaMs = 16.67) {
        if (this.isPreview) {
            const now = performance.now();
            if (this.lastTime === 0) this.lastTime = now;
            deltaMs = Math.min(now - this.lastTime, 50);
            this.lastTime = now;
            this.drawPreviewFrame();
            requestAnimationFrame(() => this.gameLoop());
            return;
        }
        if (!(deltaMs > 0)) return;
        if (this.gameState !== 'paused') this.tickThrowTimer(deltaMs);
        this.view?.update(this.gameState === 'paused' ? 0 : deltaMs);
        this.updateStatsPanel();
    }

    tickThrowTimer(deltaMs) {
        if (this.gameState !== 'playing' || this.energyLock) return;
        this.timeLeft = Math.max(0, this.timeLeft - deltaMs / 1000);
        const sec = Math.ceil(this.timeLeft);
        if (sec <= 5 && sec >= 0 && sec !== this._lastTickSec) {
            this._lastTickSec = sec;
            if (typeof audioManager !== 'undefined') {
                audioManager.playGameSfx('circuit-breaker', 'tick');
            }
        }
        if (this.timeLeft <= 0) {
            this.timeLeft = 0;
            this.energize();
        }
    }

    getTileMask(tile) {
        if (!tile) return 0;
        const base = (typeof CB_GEN_MASKS !== 'undefined' ? CB_GEN_MASKS[tile.type] : CB_TILE_MASKS[tile.type]) ?? 0;
        if (typeof cbRotMask === 'function') return cbRotMask(base, tile.rotation ?? 0);
        return CircuitBreakerGame.rotateMask(base, tile.rotation ?? 0);
    }

    static rotateMask(mask, rot) {
        let m = mask;
        for (let i = 0; i < ((rot % 4) + 4) % 4; i++) {
            let next = 0;
            if (m & 1) next |= 2;
            if (m & 2) next |= 4;
            if (m & 4) next |= 8;
            if (m & 8) next |= 1;
            m = next;
        }
        return m;
    }

    levelSeed(index) {
        return (index + 1) * 9973 + this.loopCount * 104729;
    }

    loadLevel(index) {
        const levels = CIRCUIT_BREAKER_LEVELS;
        const idx = index % levels.length;
        const spec = levels[idx];
        const data = typeof generateCircuitLevel === 'function'
            ? generateCircuitLevel(spec, this.levelSeed(idx))
            : spec;

        this.gridCols = data.cols;
        this.gridRows = data.rows;
        this.parMoves = data.parMoves ?? 0;
        this.movesUsed = 0;
        this.levelTime = Math.max(12, Math.round(spec.time * Math.pow(0.85, this.loopCount)));
        this.timeLeft = this.levelTime;
        this.energyLock = false;
        this.circuitLive = false;
        this.circuitClosed = false;
        this._lastTickSec = null;

        this.grid = Array.from({ length: this.gridRows }, () =>
            Array.from({ length: this.gridCols }, () => null)
        );

        for (const cell of data.cells) {
            this.grid[cell.row][cell.col] = {
                type: cell.type,
                rotation: cell.rotation ?? 0,
                fixed: !!cell.fixed || cell.type === 'source' || cell.type === 'sink' || cell.type === 'component',
                kind: cell.kind || null,
                solutionRotation: cell.solutionRotation ?? cell.rotation ?? 0
            };
        }

        // The board is drawn 800x600, with this much room for the grid itself
        this.tileSize = Math.floor(Math.min(472 / this.gridRows, 480 / this.gridCols));
        this.boardX = (this.width - this.gridCols * this.tileSize) / 2;
        this.boardY = 90 + (468 - this.gridRows * this.tileSize) / 2;

        this.selCol = 0;
        this.selRow = 0;
        for (let r = 0; r < this.gridRows; r++) {
            for (let c = 0; c < this.gridCols; c++) {
                if (this.grid[r][c]?.type === 'source') {
                    this.selCol = c;
                    this.selRow = r;
                }
            }
        }

        this.powered = new Set();
        this.view?.build();
    }

    evaluateBoard() {
        if (typeof evaluateClosedCircuit === 'function') {
            const result = evaluateClosedCircuit(this.grid, this.gridCols, this.gridRows);
            this.powered = result.powered;
            this.circuitClosed = !!result.ok;
            return result;
        }
        this.powered = new Set();
        this.circuitClosed = false;
        return { ok: false, powered: this.powered };
    }

    rotateTile(col, row, dir) {
        if (this.energyLock || this.gameState !== 'playing') return;
        const tile = this.grid[row]?.[col];
        if (!tile || tile.fixed || tile.type === 'source' || tile.type === 'sink' || tile.type === 'component') return;
        tile.rotation = (tile.rotation + (dir > 0 ? 1 : 3)) % 4;
        this.movesUsed++;
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('circuit-breaker', 'rotate');
        this.view?.turn(col, row, dir);
    }

    energize() {
        if (this.gameState !== 'playing' || this.energyLock) return;
        this.energyLock = true;
        this.circuitLive = true;
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('circuit-breaker', 'energize');

        const result = this.evaluateBoard();
        const { chain, leak } = this.traceCurrent();
        const show = this.view?.energize(chain, result.ok, leak) ?? 1000;

        if (result.ok) {
            const timeBonus = Math.max(0, Math.floor(this.timeLeft * 40));
            const levelBase = 500 + this.levelIndex * 100 + this.loopCount * 250;
            const parBonus = Math.max(0, this.parMoves - this.movesUsed) * 30;
            this.gained = levelBase + parBonus + timeBonus;
            this.score += this.gained;
            const nextLevel = this.levelIndex + 1;
            this._advanceTimer = setTimeout(() => {
                if (this.gameState !== 'playing') return;
                if (nextLevel >= CIRCUIT_BREAKER_LEVELS.length) {
                    this.loopCount++;
                    this.levelIndex = 0;
                } else {
                    this.levelIndex = nextLevel;
                }
                this.loadLevel(this.levelIndex);
            }, show);
        } else {
            this.lives--;
            this._advanceTimer = setTimeout(() => {
                if (this.gameState !== 'playing') return;
                if (this.lives <= 0) {
                    this.gameOver();
                    return;
                }
                this.energyLock = false;
                this.circuitLive = false;
                this.circuitClosed = false;
                this.powered = new Set();
                this.timeLeft = this.levelTime;
                this._lastTickSec = null;
                this.view?.endEffects();
            }, show);
        }
    }

    /**
     * Follow the wire from START. Every tile has at most two arms, so the
     * current takes a single route until it reaches END or an open edge.
     */
    traceCurrent() {
        const D = CB_GEN_DELTA;
        const back = { N: 'S', S: 'N', E: 'W', W: 'E' };
        const armsOf = (c, r) => ['N', 'E', 'S', 'W'].filter((d) => this.getTileMask(this.grid[r][c]) & D[d].out);
        let c = 0;
        let r = 0;
        this.grid.forEach((row, y) => row.forEach((tile, x) => { if (tile?.type === 'source') [c, r] = [x, y]; }));
        const chain = [];
        let from = null;
        for (let guard = 0; guard < 400; guard++) {
            const tile = this.grid[r][c];
            // Traces are drawn starting from their unrotated north arm
            const first = 'NESW'[tile.rotation % 4];
            chain.push({ c, r, forward: tile.type === 'source' || (tile.type !== 'sink' && from === first) });
            const out = armsOf(c, r).find((d) => d !== from);
            if (tile.type === 'sink' || !out) return { chain, leak: null };
            const nc = c + D[out].dc;
            const nr = r + D[out].dr;
            const next = this.grid[nr]?.[nc];
            if (!next || !(this.getTileMask(next) & D[out].in)) {
                const ts = this.tileSize;
                return {
                    chain,
                    leak: { x: this.boardX + (c + 0.5 + D[out].dc * 0.5) * ts, y: this.boardY + (r + 0.5 + D[out].dr * 0.5) * ts }
                };
            }
            c = nc;
            r = nr;
            from = back[out];
        }
        return { chain, leak: null };
    }

    /** The current has reached the bulb. */
    onPowerArrived() {
        this.view.popup = { text: `+${Utils.formatScore(this.gained)}`, tone: 'good', life: 1100 };
        this.sfx('powerOn');
        this.sfx('levelClear');
    }

    /** The current has reached an open end. */
    onShortCircuit() {
        this.sfx('fuseBlow');
    }

    sfx(name) {
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('circuit-breaker', name);
    }

    setupInput() {
        this.keydownHandler = (e) => {
            if (arcadeDialogOpen()) return;
            if (document.getElementById('game-canvas') !== this.canvas) return;

            this.keys[e.code] = true;

            if (this.gameState === 'menu' || this.gameState === 'gameOver') {
                if (e.code === 'Space' || e.code === 'Enter') {
                    e.preventDefault();
                    this.startGame();
                }
                return;
            }

            if (this.gameState === 'paused') {
                if (e.code === 'KeyP' || e.code === 'Space') this.togglePause();
                return;
            }

            if (e.code === 'KeyP') {
                this.togglePause();
                return;
            }
            if (e.code === 'Enter' || e.code === 'Space') {
                e.preventDefault();
                this.energize();
                return;
            }
            if (e.code === 'KeyR') {
                this.rotateTile(this.selCol, this.selRow, -1);
                return;
            }
            if (e.code === 'KeyX' || e.code === 'KeyZ') {
                this.rotateTile(this.selCol, this.selRow, 1);
                return;
            }
            if (e.code === 'ArrowLeft') {
                e.preventDefault();
                this.moveSelection(-1, 0);
            } else if (e.code === 'ArrowRight') {
                e.preventDefault();
                this.moveSelection(1, 0);
            } else if (e.code === 'ArrowUp') {
                e.preventDefault();
                this.moveSelection(0, -1);
            } else if (e.code === 'ArrowDown') {
                e.preventDefault();
                this.moveSelection(0, 1);
            }
        };

        this.keyupHandler = (e) => { this.keys[e.code] = false; };

        this.boardPoint = (e) => {
            const p = this.graphics?.screenToPlayfield?.(e.clientX, e.clientY);
            if (!p) return null;
            const col = Math.floor((p.x - this.boardX) / this.tileSize);
            const row = Math.floor((p.y - this.boardY) / this.tileSize);
            const tile = col >= 0 && row >= 0 ? this.grid[row]?.[col] : null;
            const lever = Math.abs(p.x - CB_LEVER.x) < CB_LEVER.w / 2 && Math.abs(p.y - CB_LEVER.y) < CB_LEVER.h / 2;
            return { col, row, tile, lever };
        };

        this.clickHandler = (e) => {
            if (document.getElementById('game-canvas') !== this.canvas) return;
            if (this.gameState === 'menu' || this.gameState === 'gameOver') {
                this.startGame();
                return;
            }
            if (this.gameState === 'paused') {
                this.togglePause();
                return;
            }
            if (this.gameState !== 'playing' || this.energyLock) return;
            const at = this.boardPoint(e);
            if (at?.lever) this.energize();
            if (!at?.tile) return;
            this.selCol = at.col;
            this.selRow = at.row;
            this.rotateTile(at.col, at.row, 1);
        };

        this.moveHandler = (e) => {
            if (this.gameState !== 'playing' || e.pointerType === 'touch') return;
            const at = this.boardPoint(e);
            this.canvas.style.cursor = at?.lever || (at?.tile && !at.tile.fixed) ? 'pointer' : '';
            if (at?.tile) {
                this.selCol = at.col;
                this.selRow = at.row;
            }
        };

        this.pointerHandler = (e) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            e.preventDefault();
            this.clickHandler(e);
        };

        document.addEventListener('keydown', this.keydownHandler);
        document.addEventListener('keyup', this.keyupHandler);
        this.canvas.addEventListener('pointerdown', this.pointerHandler);
        this.canvas.addEventListener('pointermove', this.moveHandler);
        this.canvas.style.touchAction = 'none';
    }

    moveSelection(dc, dr) {
        const nc = Utils.clamp(this.selCol + dc, 0, this.gridCols - 1);
        const nr = Utils.clamp(this.selRow + dr, 0, this.gridRows - 1);
        if (this.grid[nr][nc]) {
            this.selCol = nc;
            this.selRow = nr;
        }
    }

    togglePause() {
        if (this.gameState === 'playing') this.gameState = 'paused';
        else if (this.gameState === 'paused') this.gameState = 'playing';
    }

    startGame() {
        this.gameState = 'playing';
        this.score = 0;
        this.lives = 2;
        this.levelIndex = 0;
        this.loopCount = 0;
        if (this._advanceTimer) clearTimeout(this._advanceTimer);
        this.loadLevel(0);
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('circuit-breaker', 'start');
    }

    gameOver() {
        this.gameState = 'gameOver';
        this.energyLock = false;
        if (typeof audioManager !== 'undefined') audioManager.playSfx('gameOver');
        if (highScoreManager.checkHighScore('circuit-breaker', this.score)) {
            highScoreManager.requestNameEntry('circuit-breaker', this.score);
        }
    }

    formatTime(seconds) {
        const clamped = Math.max(0, seconds);
        if (clamped <= 5) return clamped.toFixed(1);
        return String(Math.ceil(clamped));
    }

    drawPreviewFrame() {
        const ctx = this.ctx;
        if (!ctx) return;
        ctx.fillStyle = '#1a1c20';
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.fillStyle = '#5a6068';
        ctx.fillRect(18, 16, this.width - 36, this.height - 32);
        ctx.fillStyle = '#2a2e32';
        ctx.fillRect(26, 28, this.width - 52, this.height - 56);
        ctx.fillStyle = '#e8a317';
        ctx.font = 'bold 12px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText('CIRCUIT', this.width / 2, this.height / 2 - 8);
        ctx.fillText('BREAKER', this.width / 2, this.height / 2 + 8);
        for (let i = 0; i < 6; i++) {
            ctx.fillStyle = '#0c0d10';
            ctx.fillRect(32 + i * 14, this.height - 28, 11, 14);
            ctx.fillStyle = i === 0 ? '#c41e3a' : i === 5 ? '#2e8b3a' : '#e8a317';
            ctx.fillRect(35 + i * 14, this.height - 24, 5, 8);
        }
    }

    updateStatsPanel() {
        const el = document.getElementById('game-stats-panel')?.querySelector('.stats-content');
        if (!el) return;
        const score = Number.isFinite(this.score) ? this.score : 0;
        const level = this.loopCount > 0
            ? `${this.levelIndex + 1}+${this.loopCount}`
            : String(this.levelIndex + 1);
        const lives = Number.isFinite(this.lives) ? this.lives : 0;
        const time = this.gameState === 'playing' ? this.formatTime(this.timeLeft) : '--';
        el.innerHTML = `
            <div class="stat-item"><div class="stat-label">Time</div><div class="stat-value">${time}</div></div>
            <div class="stat-item"><div class="stat-label">Score</div><div class="stat-value">${Utils.formatScore(score)}</div></div>
            <div class="stat-item"><div class="stat-label">Level</div><div class="stat-value">${level}</div></div>
            <div class="stat-item"><div class="stat-label">Moves</div><div class="stat-value">${this.movesUsed}/${this.parMoves}</div></div>
            <div class="stat-item"><div class="stat-label">Fuses</div><div class="stat-value">${lives}</div></div>
        `;
    }

    cleanup() {
        if (this._advanceTimer) {
            clearTimeout(this._advanceTimer);
            this._advanceTimer = null;
        }
        document.removeEventListener('keydown', this.keydownHandler);
        document.removeEventListener('keyup', this.keyupHandler);
        this.canvas.removeEventListener('pointerdown', this.pointerHandler);
        this.canvas.removeEventListener('pointermove', this.moveHandler);
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
        if (this.graphics?.getTicker() && this.tickerCallback) {
            this.graphics.getTicker().remove(this.tickerCallback);
        }
        this.graphics?.stop?.();
        this.view?.destroy();
        this.graphics?.destroy?.();
    }
}

function initCircuitBreaker() {
    // Lobby uses static cover art
}
