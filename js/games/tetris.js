// Tetra Stack — classic tetromino puzzle. Rules and input; drawing is in tetris-view.js
class TetrisGame {
    constructor(canvas) {
        this.canvas = canvas;
        this.width = canvas.width;
        this.height = canvas.height;
        this.isPreview = this.width < 400;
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
                backgroundColor: 0x000011,
                cameraMode: 'world3d'
            });
        }

        this.gameState = 'menu';
        this.score = 0;
        this.level = 1;
        this.lines = 0;

        this.cols = 10;
        this.rows = 20;
        this.cellSize = this.isPreview ? 8 : 26;
        this.blockDepth = 16;
        this.ghostDepth = 4;

        if (this.isPreview) {
            this.boardX = (this.width - this.cols * this.cellSize) / 2;
            this.boardY = 10;
        } else {
            // Centered well with room for NEXT panel on the left
            this.boardX = 255;
            this.boardY = 36;
        }

        this.board = [];
        this.initializeBoard();

        this.currentPiece = null;
        this.currentX = 0;
        this.currentY = 0;
        this.currentRotation = 0;
        this.nextPiece = null;

        this.dropInterval = 1000;
        this.lastDropTime = 0;
        this.lockDelay = 500;
        this.lockTime = 0;
        this.isLocking = false;
        this.showGhost = true;

        this.linesClearing = [];
        this.lineClearAnimationTime = 0;
        this.lineClearTimeout = null;
        this.lastLineClearData = null;
        this.lineClearDisplayTime = 0;

        this.tetrominoes = {
            I: {
                shape: [
                    [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
                    [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0]],
                    [[0, 0, 0, 0], [0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0]],
                    [[0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0]]
                ],
                rotations: 4
            },
            O: {
                shape: [[[1, 1], [1, 1]]],
                rotations: 1
            },
            T: {
                shape: [
                    [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
                    [[0, 1, 0], [0, 1, 1], [0, 1, 0]],
                    [[0, 0, 0], [1, 1, 1], [0, 1, 0]],
                    [[0, 1, 0], [1, 1, 0], [0, 1, 0]]
                ],
                rotations: 4
            },
            S: {
                shape: [
                    [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
                    [[0, 1, 0], [0, 1, 1], [0, 0, 1]],
                    [[0, 0, 0], [0, 1, 1], [1, 1, 0]],
                    [[1, 0, 0], [1, 1, 0], [0, 1, 0]]
                ],
                rotations: 4
            },
            Z: {
                shape: [
                    [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
                    [[0, 0, 1], [0, 1, 1], [0, 1, 0]],
                    [[0, 0, 0], [1, 1, 0], [0, 1, 1]],
                    [[0, 1, 0], [1, 1, 0], [1, 0, 0]]
                ],
                rotations: 4
            },
            J: {
                shape: [
                    [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
                    [[0, 1, 1], [0, 1, 0], [0, 1, 0]],
                    [[0, 0, 0], [1, 1, 1], [0, 0, 1]],
                    [[0, 1, 0], [0, 1, 0], [1, 1, 0]]
                ],
                rotations: 4
            },
            L: {
                shape: [
                    [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
                    [[0, 1, 0], [0, 1, 0], [0, 1, 1]],
                    [[0, 0, 0], [1, 1, 1], [1, 0, 0]],
                    [[1, 1, 0], [0, 1, 0], [0, 1, 0]]
                ],
                rotations: 4
            }
        };

        this.pieceColors = {
            I: 0x00e0f0,
            O: 0xf0c000,
            T: 0xb030f0,
            S: 0x20d040,
            Z: 0xe02020,
            J: 0x2050e8,
            L: 0xf08010
        };
        this.pieceColorsCss = {
            I: '#00e8f0',
            O: '#f0d000',
            T: '#b040f0',
            S: '#20e040',
            Z: '#f02828',
            J: '#3060f0',
            L: '#f09020'
        };

        this.keys = {};
        this.keyRepeatDelay = 150;
        this.keyRepeatInterval = 50;
        this.lastKeyPress = {};
        this.lastKeyRepeatCount = {};
        this.setupInput();

        this.view = null;
        this.lastTime = 0;
        this.tickerCallback = null;
        this.animationFrameId = null;
        this._useRafLoop = false;
        this.isDestroyed = false;

        if (this.isPreview) {
            this.drawPreview();
            return;
        }

        this.initGraphics();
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
            console.error('Tetra Stack init failed:', err);
            this.startFallbackLoop();
            this.markReady();
        }
    }

    async finishGraphicsInit() {
        try {
            this.view = new TetraView(this);
            this.startGameLoop();
            this.graphics.start?.();
        } catch (err) {
            console.error('Tetra Stack finishGraphicsInit failed:', err);
            this.startFallbackLoop();
        } finally {
            this.markReady();
        }
    }

    startFallbackLoop() {
        this._useRafLoop = true;
        this.animationFrameId = requestAnimationFrame(this.gameLoop);
    }

    startGameLoop() {
        const ticker = this.graphics?.getTicker?.();
        if (ticker) {
            this._useRafLoop = false;
            this.tickerCallback = () => this.gameLoop(performance.now());
            ticker.add(this.tickerCallback);
        } else {
            this.startFallbackLoop();
        }
    }

    initializeBoard() {
        this.board = [];
        for (let row = 0; row < this.rows; row++) {
            this.board[row] = [];
            for (let col = 0; col < this.cols; col++) {
                this.board[row][col] = 0;
            }
        }
    }

    setupInput() {
        this.keydownHandler = (e) => {
            if (arcadeDialogOpen()) return;
            if (!this.isPreview) {
                const activeCanvas = document.getElementById('game-canvas');
                if (activeCanvas !== this.canvas) return;
            }

            this.keys[e.code] = true;
            this.lastKeyPress[e.code] = performance.now();

            if (e.code === 'Space') {
                if (this.gameState === 'menu' || this.gameState === 'gameOver') {
                    this.startGame();
                    e.preventDefault();
                } else if (this.gameState === 'playing') {
                    this.hardDrop();
                    e.preventDefault();
                }
            }

            if (e.code === 'KeyP' && !e.repeat && (this.gameState === 'playing' || this.gameState === 'paused')) {
                this.togglePause();
                e.preventDefault();
            }

            if (e.code === 'KeyR' && (this.gameState === 'playing' || this.gameState === 'paused' || this.gameState === 'gameOver')) {
                this.resetGame();
                e.preventDefault();
            }

            if (this.gameState !== 'playing') return;

            if (e.code === 'ArrowUp' || e.code === 'KeyZ') {
                this.rotatePiece(-1);
                e.preventDefault();
            }
            if (e.code === 'KeyX') {
                this.rotatePiece(1);
                e.preventDefault();
            }
            if (e.code === 'ArrowLeft') {
                this.movePiece(-1, 0);
                e.preventDefault();
            }
            if (e.code === 'ArrowRight') {
                this.movePiece(1, 0);
                e.preventDefault();
            }
            if (e.code === 'ArrowDown') {
                this.softDrop();
                e.preventDefault();
            }
        };

        this.keyupHandler = (e) => {
            if (!this.isPreview) {
                const activeCanvas = document.getElementById('game-canvas');
                if (activeCanvas !== this.canvas) return;
            }
            this.keys[e.code] = false;
            delete this.lastKeyPress[e.code];
        };

        document.addEventListener('keydown', this.keydownHandler);
        document.addEventListener('keyup', this.keyupHandler);

        if (this.isPreview) return;
        this.gesture = null;
        this.pointerDownHandler = (e) => {
            if (arcadeDialogOpen()) return;
            if (document.getElementById('game-canvas') !== this.canvas) return;
            if (this.gameState === 'menu' || this.gameState === 'gameOver') {
                this.startGame();
                return;
            }
            if (this.gameState === 'paused') {
                this.togglePause();
                return;
            }
            if (this.gameState !== 'playing') return;
            this.gesture = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
            this.canvas.setPointerCapture?.(e.pointerId);
        };
        this.pointerMoveHandler = (e) => {
            if (!this.gesture || this.gameState !== 'playing') return;
            const dx = e.clientX - this.gesture.x;
            const dy = e.clientY - this.gesture.y;
            if (Math.abs(dx) < 28 && Math.abs(dy) < 28) return;
            this.gesture.moved = true;
            if (Math.abs(dx) > Math.abs(dy)) {
                this.movePiece(dx > 0 ? 1 : -1, 0);
                this.gesture.x = e.clientX;
                this.gesture.y = e.clientY;
            } else if (dy > 36) {
                this.softDrop();
                this.gesture.y = e.clientY;
            }
        };
        this.pointerUpHandler = (e) => {
            const g = this.gesture;
            this.gesture = null;
            if (!g || this.gameState !== 'playing') return;
            const dx = e.clientX - g.x;
            const dy = e.clientY - g.y;
            const dt = performance.now() - g.t;
            if (!g.moved && Math.hypot(dx, dy) < 18) this.rotatePiece(1);
            else if (dy < -42 && dt < 280) this.hardDrop();
        };
        this.canvas.addEventListener('pointerdown', this.pointerDownHandler);
        this.canvas.addEventListener('pointermove', this.pointerMoveHandler);
        this.canvas.addEventListener('pointerup', this.pointerUpHandler);
        this.canvas.addEventListener('pointercancel', this.pointerUpHandler);
        this.canvas.style.touchAction = 'none';
    }

    getRandomPiece() {
        const pieces = Object.keys(this.tetrominoes);
        return pieces[Math.floor(Math.random() * pieces.length)];
    }

    spawnPiece(pieceType = null) {
        this.currentPiece = pieceType || this.getRandomPiece();
        this.currentRotation = 0;
        this.currentX = Math.floor(this.cols / 2) - 1;
        this.currentY = 0;
        this.isLocking = false;
        this.lockTime = 0;

        if (this.checkCollision(this.currentPiece, this.currentRotation, this.currentX, this.currentY)) {
            this.gameOver();
        }
    }

    getPieceShape(pieceType, rotation) {
        const piece = this.tetrominoes[pieceType];
        if (!piece) return null;
        const n = piece.rotations;
        const r = ((rotation % n) + n) % n;
        return piece.shape[r];
    }

    checkCollision(pieceType, rotation, x, y) {
        const shape = this.getPieceShape(pieceType, rotation);
        if (!shape) return true;

        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (!shape[row][col]) continue;
                const boardX = x + col;
                const boardY = y + row;
                if (boardX < 0 || boardX >= this.cols || boardY >= this.rows) return true;
                if (boardY >= 0 && this.board[boardY][boardX] !== 0) return true;
            }
        }
        return false;
    }

    movePiece(dx, dy) {
        if (this.gameState !== 'playing' || !this.currentPiece) return false;
        const newX = this.currentX + dx;
        const newY = this.currentY + dy;
        if (this.checkCollision(this.currentPiece, this.currentRotation, newX, newY)) return false;
        this.currentX = newX;
        this.currentY = newY;
        this.isLocking = false;
        this.lockTime = 0;
        return true;
    }

    rotatePiece(direction) {
        if (this.gameState !== 'playing' || !this.currentPiece) return false;
        const newRotation = this.currentRotation + direction;
        if (!this.checkCollision(this.currentPiece, newRotation, this.currentX, this.currentY)) {
            this.currentRotation = newRotation;
            this.isLocking = false;
            this.lockTime = 0;
            return true;
        }
        for (const offset of [-1, 1, -2, 2]) {
            if (!this.checkCollision(this.currentPiece, newRotation, this.currentX + offset, this.currentY)) {
                this.currentX += offset;
                this.currentRotation = newRotation;
                this.isLocking = false;
                this.lockTime = 0;
                return true;
            }
        }
        return false;
    }

    softDrop() {
        if (this.gameState !== 'playing' || !this.currentPiece) return;
        const currentTime = performance.now();
        if (this.movePiece(0, 1)) {
            this.score += 1;
            this.isLocking = false;
            this.lockTime = 0;
        } else if (!this.isLocking) {
            this.isLocking = true;
            this.lockTime = currentTime;
        } else if (currentTime - this.lockTime >= this.lockDelay) {
            this.lockPiece(currentTime);
        }
    }

    hardDrop() {
        if (this.gameState !== 'playing' || !this.currentPiece) return;
        let dropDistance = 0;
        while (this.movePiece(0, 1)) dropDistance++;
        this.score += dropDistance * 2;
        this.view?.slam(this.pieceCells(), dropDistance);
        this.lockPiece(performance.now());
    }

    /** Board cells covered by the falling piece, as [col, row]. */
    pieceCells() {
        const cells = [];
        this.getPieceShape(this.currentPiece, this.currentRotation)?.forEach((line, r) => line.forEach((on, c) => {
            if (on) cells.push([this.currentX + c, this.currentY + r]);
        }));
        return cells;
    }

    lockPiece(currentTime = null) {
        if (!this.currentPiece) return;
        if (!currentTime) currentTime = performance.now();

        const shape = this.getPieceShape(this.currentPiece, this.currentRotation);
        if (!shape) return;

        for (let row = 0; row < shape.length; row++) {
            for (let col = 0; col < shape[row].length; col++) {
                if (!shape[row][col]) continue;
                const boardX = this.currentX + col;
                const boardY = this.currentY + row;
                if (boardY >= 0 && boardY < this.rows && boardX >= 0 && boardX < this.cols) {
                    this.board[boardY][boardX] = this.currentPiece;
                }
            }
        }

        this.view?.lock(this.pieceCells());
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tetris', 'lock');

        this.clearLines();
        this.spawnPiece(this.nextPiece);
        this.nextPiece = this.getRandomPiece();
        this.lastDropTime = currentTime;
    }

    flushPendingLineClear() {
        if (this.lineClearTimeout) {
            clearTimeout(this.lineClearTimeout);
            this.lineClearTimeout = null;
        }
        if (this.linesClearing.length > 0) {
            this.removeClearedLines(this.linesClearing);
            this.linesClearing = [];
            this.lineClearAnimationTime = 0;
        }
    }

    removeClearedLines(linesToClear) {
        this.view?.collapse(linesToClear);
        const clearSet = new Set(linesToClear);
        this.board = this.board.filter((_, row) => !clearSet.has(row));
        while (this.board.length < this.rows) {
            this.board.unshift(new Array(this.cols).fill(0));
        }
    }

    clearLines() {
        this.flushPendingLineClear();

        const linesToClear = [];
        for (let row = this.rows - 1; row >= 0; row--) {
            let isFull = true;
            for (let col = 0; col < this.cols; col++) {
                if (this.board[row][col] === 0) {
                    isFull = false;
                    break;
                }
            }
            if (isFull) linesToClear.push(row);
        }
        if (linesToClear.length === 0) return;

        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tetris', 'lineClear');

        const lineScores = {
            1: { base: 100, bonus: 0, name: 'Single' },
            2: { base: 300, bonus: 100, name: 'Double' },
            3: { base: 500, bonus: 200, name: 'Triple' },
            4: { base: 800, bonus: 400, name: 'TETRIS!' }
        };
        const scoreData = lineScores[linesToClear.length] || { base: 0, bonus: 0, name: '' };
        const totalScore = (scoreData.base + scoreData.bonus) * this.level;
        this.score += totalScore;
        this.lines += linesToClear.length;
        this.lastLineClearData = {
            count: linesToClear.length,
            name: scoreData.name,
            score: totalScore,
            bonus: scoreData.bonus * this.level
        };

        const newLevel = Math.floor(this.lines / 10) + 1;
        if (newLevel > this.level) {
            this.level = newLevel;
            if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tetris', 'levelUp');
            this.dropInterval = Math.max(50, 1000 - (this.level - 1) * 50);
            this.view?.levelUp();
        }

        this.linesClearing = [...linesToClear];
        this.lineClearAnimationTime = performance.now();
        this.lineClearDisplayTime = performance.now();
        this.view?.clear(linesToClear, this.lastLineClearData);

        this.lineClearTimeout = setTimeout(() => {
            this.lineClearTimeout = null;
            this.removeClearedLines(linesToClear);
            this.linesClearing = [];
            this.lineClearAnimationTime = 0;
        }, 400);
    }

    getGhostY() {
        if (!this.currentPiece || !this.showGhost) return this.currentY;
        let ghostY = this.currentY;
        while (!this.checkCollision(this.currentPiece, this.currentRotation, this.currentX, ghostY + 1)) {
            ghostY++;
        }
        return ghostY;
    }

    update(currentTime) {
        if (this.isPreview || this.isDestroyed) return;

        this.lastTime = currentTime;
        if (this.gameState !== 'playing') return;

        for (const key in this.keys) {
            if (!this.keys[key]) continue;
            const lastPress = this.lastKeyPress[key] || 0;
            const timeSincePress = currentTime - lastPress;
            if (timeSincePress > this.keyRepeatDelay) {
                const repeatCount = Math.floor((timeSincePress - this.keyRepeatDelay) / this.keyRepeatInterval);
                const shouldRepeat = repeatCount > (this.lastKeyRepeatCount[key] || 0);
                if (shouldRepeat) {
                    if (key === 'ArrowLeft') this.movePiece(-1, 0);
                    else if (key === 'ArrowRight') this.movePiece(1, 0);
                    else if (key === 'ArrowDown') this.softDrop();
                    this.lastKeyRepeatCount[key] = repeatCount;
                }
            }
        }

        if (this.currentPiece) {
            if (this.isLocking) {
                if (currentTime - this.lockTime >= this.lockDelay) {
                    this.lockPiece(currentTime);
                }
            } else {
                const elapsed = currentTime - this.lastDropTime;
                if (elapsed >= this.dropInterval) {
                    if (this.movePiece(0, 1)) {
                        this.lastDropTime = currentTime;
                        this.isLocking = false;
                        this.lockTime = 0;
                    } else {
                        this.isLocking = true;
                        this.lockTime = currentTime;
                    }
                }
            }
        }
    }

    gameLoop = (currentTime) => {
        if (this.isDestroyed) return;
        const timestamp = currentTime || performance.now();
        const elapsed = Math.max(0, Math.min(50, timestamp - (this.lastFrame ?? timestamp)));
        this.lastFrame = timestamp;
        this.update(timestamp);
        this.view?.update(elapsed);
        if (this._useRafLoop) {
            this.animationFrameId = requestAnimationFrame(this.gameLoop);
        }
    };

    startGame() {
        this.gameState = 'playing';
        this.score = 0;
        this.level = 1;
        this.lines = 0;
        this.dropInterval = 1000;
        this.flushPendingLineClear();

        const now = performance.now();
        this.lastTime = now;
        this.lastDropTime = now;

        this.initializeBoard();
        this.spawnPiece();
        this.nextPiece = this.getRandomPiece();
        this.view?.reset();

        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tetris', 'start');
    }

    togglePause() {
        if (this.gameState === 'playing') {
            this.gameState = 'paused';
        } else if (this.gameState === 'paused') {
            this.gameState = 'playing';
            this.lastDropTime = performance.now();
        }
    }

    resetGame() {
        this.startGame();
    }

    gameOver() {
        if (this.isDestroyed) return;
        this.gameState = 'gameOver';
        if (typeof audioManager !== 'undefined') audioManager.playSfx('gameOver');

        const activeCanvas = document.getElementById('game-canvas');
        if (activeCanvas && activeCanvas === this.canvas) {
            if (highScoreManager.checkHighScore('tetris', this.score)) {
                highScoreManager.requestNameEntry('tetris', this.score);
            }
        }
    }

    cleanup() {
        this.isDestroyed = true;
        this.flushPendingLineClear();

        if (this.animationFrameId !== null) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
        if (this.graphics?.getTicker?.() && this.tickerCallback) {
            this.graphics.getTicker().remove(this.tickerCallback);
        }
        this.graphics?.stop?.();
        this.view?.destroy();
        this.view = null;
        this.graphics?.destroy?.();

        if (this.keydownHandler) document.removeEventListener('keydown', this.keydownHandler);
        if (this.keyupHandler) document.removeEventListener('keyup', this.keyupHandler);
        if (this.pointerDownHandler) this.canvas.removeEventListener('pointerdown', this.pointerDownHandler);
        if (this.pointerMoveHandler) this.canvas.removeEventListener('pointermove', this.pointerMoveHandler);
        if (this.pointerUpHandler) {
            this.canvas.removeEventListener('pointerup', this.pointerUpHandler);
            this.canvas.removeEventListener('pointercancel', this.pointerUpHandler);
        }
        if (this.touchControls) {
            this.touchControls.destroy();
            this.touchControls = null;
        }
    }

    drawPreview() {
        const ctx = this.ctx;
        if (!ctx) return;
        const previewPieces = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
        const previewX = this.width / 2;
        const previewY = this.height / 2;

        ctx.fillStyle = '#000011';
        ctx.fillRect(0, 0, this.width, this.height);

        previewPieces.forEach((piece, index) => {
            const shape = this.getPieceShape(piece, 0);
            const color = this.pieceColorsCss[piece];
            const x = previewX - 35 + (index % 4) * 18;
            const y = previewY - 30 + Math.floor(index / 4) * 20;
            if (!shape) return;
            for (let row = 0; row < shape.length; row++) {
                for (let col = 0; col < shape[row].length; col++) {
                    if (!shape[row][col]) continue;
                    ctx.fillStyle = color;
                    ctx.fillRect(x + col * 6, y + row * 6, 5, 5);
                }
            }
        });

        ctx.fillStyle = '#00e8f0';
        ctx.font = 'bold 18px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText('TETRA STACK', previewX, previewY + 50);
    }
}

function initTetris() {
    const canvas = document.getElementById('tetris-preview');
    if (canvas) {
        new TetrisGame(canvas);
    }
}
