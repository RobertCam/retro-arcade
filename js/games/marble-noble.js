// Marble Noble — peg solitaire on three boards. Rules and input; drawing is in marble-view.js
class MarbleNobleGame {
    constructor(canvas) {
        this.canvas = canvas;
        this.width = 800;
        this.height = 600;
        this.onReady = null;
        this.isReady = false;
        this.isDestroyed = false;

        this.gameState = 'menu'; // menu, setup, playing, paused, won, stuck
        this.score = 0;
        this.variantId = 'english';
        this.moves = 0;
        this.undos = 0;
        this.remaining = 0;
        this.startCount = 0;
        this.startHole = null;
        this.centerKey = null;

        this.cells = [];
        this.occupied = new Map();
        this.selectedKey = null;
        this.hintMove = null;
        this.undoStack = [];
        this.legalFromSelected = [];

        this.spacing = 1.42;
        this.moving = false; // a marble is in the air

        this.orbiting = false;
        this.pointer = { x: 0, y: 0, downX: 0, downY: 0, dragging: false };
        this.pointers = new Map();
        this.pinchDist = 0;
        this.keys = {};

        this.graphics = null;
        this.view = null;
        this.tickerCallback = null;

        this.setupInput();

        this.graphics = new ThreeGraphicsCore(canvas, {
            width: this.width,
            height: this.height,
            backgroundColor: 0x140e0a,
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
                console.error('Marble Noble: Three.js init failed');
                this.markReady();
                return;
            }
            this.finishGraphicsInit();
        } catch (err) {
            console.error('Marble Noble init failed:', err);
            this.markReady();
        }
    }

    finishGraphicsInit() {
        this.view = new MarbleView(this);
        this.loadVariant('english');
        this.tickerCallback = ({ deltaTime }) => {
            if (!this.isDestroyed) this.view.update(this.gameState === 'paused' ? 0 : deltaTime * 16.67);
        };
        this.graphics.getTicker().add(this.tickerCallback);
        this.graphics.start();
        requestAnimationFrame(() => this.markReady());
    }

    // --- Board definitions -------------------------------------------------

    variants() {
        return {
            english: {
                id: 'english',
                name: 'Classic Cross',
                kind: 'ortho',
                startEmpty: { r: 3, c: 3 },
                center: { r: 3, c: 3 }
            },
            triangle: {
                id: 'triangle',
                name: 'Tavern Triangle',
                kind: 'tri',
                startEmpty: { r: 0, c: 0 },
                center: { r: 2, c: 1 }
            },
            french: {
                id: 'french',
                name: 'French Court',
                kind: 'ortho',
                startEmpty: { r: 1, c: 3 },
                center: { r: 3, c: 3 }
            }
        };
    }

    isEnglishCell(r, c) {
        if (r < 0 || c < 0 || r > 6 || c > 6) return false;
        const inCorner = (r < 2 || r > 4) && (c < 2 || c > 4);
        return !inCorner;
    }

    isFrenchCell(r, c) {
        if (r < 0 || c < 0 || r > 6 || c > 6) return false;
        if (r === 0 || r === 6) return c >= 2 && c <= 4;
        if (r === 1 || r === 5) return c >= 1 && c <= 5;
        return true;
    }

    isTriangleCell(r, c) {
        return r >= 0 && r <= 4 && c >= 0 && c <= r;
    }

    keyOf(r, c) {
        return `${r},${c}`;
    }

    parseKey(key) {
        const [r, c] = key.split(',').map(Number);
        return { r, c };
    }

    cellWorld(r, c, board = this.variantId) {
        const s = this.spacing;
        if (board === 'triangle') {
            const rowH = s * Math.sqrt(3) / 2;
            const x = (c - r / 2) * s;
            const z = (r - 2) * rowH;
            return { x, z };
        }
        return { x: (c - 3) * s, z: (r - 3) * s };
    }

    jumpDirs() {
        if (this.variantId === 'triangle') {
            return [
                { dr: 0, dc: 2 }, { dr: 0, dc: -2 },
                { dr: 2, dc: 2 }, { dr: -2, dc: -2 },
                { dr: 2, dc: 0 }, { dr: -2, dc: 0 }
            ];
        }
        return [
            { dr: 0, dc: 2 }, { dr: 0, dc: -2 },
            { dr: 2, dc: 0 }, { dr: -2, dc: 0 }
        ];
    }

    collectCells(board = this.variantId) {
        const cells = [];
        if (board === 'triangle') {
            for (let r = 0; r <= 4; r++) {
                for (let c = 0; c <= r; c++) cells.push({ r, c, key: this.keyOf(r, c) });
            }
            return cells;
        }
        const valid = board === 'french' ? this.isFrenchCell : this.isEnglishCell;
        for (let r = 0; r < 7; r++) {
            for (let c = 0; c < 7; c++) {
                if (valid.call(this, r, c)) cells.push({ r, c, key: this.keyOf(r, c) });
            }
        }
        return cells;
    }

    // --- Setting up --------------------------------------------------------

    loadVariant(variantId) {
        this.variantId = variantId;
        this.cells = this.collectCells();
        const spec = this.variants()[variantId];
        this.centerKey = this.keyOf(spec.center.r, spec.center.c);
        this.view.setBoard();
        this.fillBoard();
    }

    fillBoard() {
        this.occupied = new Map();
        this.undoStack = [];
        this.moves = 0;
        this.undos = 0;
        this.selectedKey = null;
        this.hintMove = null;
        this.legalFromSelected = [];
        this.score = 0;
        this.moving = false;
        this.startHole = null;

        this.cells.forEach((cell) => this.occupied.set(cell.key, true));
        this.startCount = this.cells.length;
        this.remaining = this.startCount;
        this.view.fill();
    }

    enterSetup() {
        this.fillBoard();
        this.gameState = 'setup';
    }

    showMenu() {
        this.fillBoard();
        this.gameState = 'menu';
        this.playSfx('select');
    }

    classicOpeningKey() {
        const spec = this.variants()[this.variantId];
        return this.keyOf(spec.startEmpty.r, spec.startEmpty.c);
    }

    frenchOpeningCanFinish(holeKey) {
        // The three non-congruent French openings that can leave one marble,
        // plus every rotation and reflection of those holes.
        return FRENCH_SOLVABLE_OPENINGS.has(holeKey);
    }

    openingCanFinish(holeKey = this.startHole) {
        if (!holeKey) return true;
        if (this.variantId === 'french') return this.frenchOpeningCanFinish(holeKey);
        return true;
    }

    beginOpening(holeKey) {
        if (this.moving || !holeKey || !this.isFilled(holeKey)) return;
        this.moving = true;
        this.view.lift(holeKey, () => { this.moving = false; });
        this.occupied.set(holeKey, false);
        this.startHole = holeKey;
        this.startCount = this.cells.length - 1;
        this.remaining = this.startCount;
        this.moves = 0;
        this.undos = 0;
        this.undoStack = [];
        this.selectedKey = null;
        this.legalFromSelected = [];
        this.hintMove = null;
        this.score = 0;
        this.gameState = 'playing';
        this.playSfx('start');
    }

    // --- Rules -------------------------------------------------------------

    isFilled(key) {
        return !!this.occupied.get(key);
    }

    findJump(fromKey, dir) {
        const from = this.parseKey(fromKey);
        const mid = { r: from.r + dir.dr / 2, c: from.c + dir.dc / 2 };
        const to = { r: from.r + dir.dr, c: from.c + dir.dc };
        const midKey = this.keyOf(mid.r, mid.c);
        const toKey = this.keyOf(to.r, to.c);
        if (!this.occupied.has(toKey) || !this.occupied.has(midKey)) return null;
        if (!this.isFilled(fromKey) || !this.isFilled(midKey) || this.isFilled(toKey)) return null;
        return { from: fromKey, over: midKey, to: toKey, dir };
    }

    legalJumpsFrom(key) {
        if (!key || !this.isFilled(key)) return [];
        const jumps = [];
        this.jumpDirs().forEach((dir) => {
            const jump = this.findJump(key, dir);
            if (jump) jumps.push(jump);
        });
        return jumps;
    }

    allLegalJumps() {
        const jumps = [];
        this.cells.forEach((cell) => {
            if (this.isFilled(cell.key)) jumps.push(...this.legalJumpsFrom(cell.key));
        });
        return jumps;
    }

    applyJump(jump, { record = true } = {}) {
        this.occupied.set(jump.from, false);
        this.occupied.set(jump.over, false);
        this.occupied.set(jump.to, true);
        this.remaining -= 1;
        this.moves += 1;
        this.hintMove = null;
        if (record) {
            this.undoStack.push({ ...jump, remaining: this.remaining + 1 });
        }
        this.score = this.computeLiveScore();
    }

    computeLiveScore() {
        const cleared = this.startCount - this.remaining;
        return cleared * 120;
    }

    computeFinalScore(won) {
        let score = this.computeLiveScore();
        if (won) {
            score += 2500;
            if (this.occupied.get(this.centerKey)) score += 800;
            if (this.occupied.get(this.startHole)) score += 1200;
            score = Math.max(0, score - this.undos * 40);
        } else {
            score = Math.max(0, score - this.remaining * 30);
        }
        return score;
    }

    undo() {
        if (this.moving) return;
        if (this.gameState === 'playing' && this.moves === 0) {
            this.enterSetup();
            this.playSfx('undo');
            return;
        }
        if (this.undoStack.length === 0) return;
        if (this.gameState !== 'playing' && this.gameState !== 'stuck' && this.gameState !== 'won') return;
        const jump = this.undoStack.pop();
        this.occupied.set(jump.from, true);
        this.occupied.set(jump.over, true);
        this.occupied.set(jump.to, false);
        this.remaining += 1;
        this.moves = Math.max(0, this.moves - 1);
        this.undos += 1;
        this.gameState = 'playing';
        this.hintMove = null;
        this.selectedKey = null;
        this.legalFromSelected = [];
        this.moving = true;
        this.view.undo(jump, () => {
            this.moving = false;
            this.selectedKey = jump.from;
            this.legalFromSelected = this.legalJumpsFrom(jump.from);
        });
        this.score = this.computeLiveScore();
        this.playSfx('undo');
    }

    showHint() {
        if (this.gameState !== 'playing' || this.moving) return;
        const jumps = this.allLegalJumps();
        if (!jumps.length) return;
        const pick = jumps[Math.floor(Math.random() * jumps.length)];
        this.hintMove = pick;
        this.selectedKey = pick.from;
        this.legalFromSelected = this.legalJumpsFrom(pick.from);
        this.playSfx('select');
    }

    checkEnd() {
        const jumps = this.allLegalJumps();
        if (jumps.length) return;
        const won = this.remaining === 1;
        this.gameState = won ? 'won' : 'stuck';
        this.score = this.computeFinalScore(won);
        this.selectedKey = null;
        this.playSfx(won ? 'win' : 'lose');
        if (typeof highScoreManager !== 'undefined' && highScoreManager.checkHighScore('marble-noble', this.score)) {
            highScoreManager.requestNameEntry('marble-noble', this.score);
        }
    }

    startJump(jump) {
        this.selectedKey = null;
        this.legalFromSelected = [];
        this.moving = true;
        this.playSfx('jump');
        this.view.jump(jump, () => {
            this.moving = false;
            this.applyJump(jump);
            this.playSfx('land');
            const follow = this.legalJumpsFrom(jump.to);
            if (follow.length) {
                this.selectedKey = jump.to;
                this.legalFromSelected = follow;
            }
            this.checkEnd();
        });
    }

    // --- Input -------------------------------------------------------------

    setupInput() {
        this.keydownHandler = (e) => {
            if (arcadeDialogOpen()) return;
            if (document.getElementById('game-canvas') !== this.canvas) return;

            this.keys[e.code] = true;

            if (e.code === 'Digit1' || e.code === 'Numpad1') this.chooseVariant('english');
            if (e.code === 'Digit2' || e.code === 'Numpad2') this.chooseVariant('triangle');
            if (e.code === 'Digit3' || e.code === 'Numpad3') this.chooseVariant('french');

            if (e.code === 'Space') {
                e.preventDefault();
                if (this.gameState === 'menu') this.startGame(this.variantId);
                else if (this.gameState === 'setup') this.beginOpening(this.classicOpeningKey());
                else if (this.gameState === 'won' || this.gameState === 'stuck') this.startGame(this.variantId);
                else if (this.gameState === 'playing' || this.gameState === 'paused') this.togglePause();
            }
            if (e.code === 'KeyP' && (this.gameState === 'playing' || this.gameState === 'paused')) {
                this.togglePause();
            }
            if (e.code === 'KeyR') {
                if (this.gameState === 'menu' || this.moving) return;
                this.enterSetup();
            }
            if ((e.code === 'KeyZ' || e.code === 'KeyU') && (e.metaKey || e.ctrlKey || e.code === 'KeyU')) {
                e.preventDefault();
                this.undo();
            }
            if (e.code === 'KeyZ' && !e.metaKey && !e.ctrlKey) this.undo();
            if (e.code === 'KeyH') this.showHint();
            if (e.code === 'Escape' && this.selectedKey) {
                this.selectedKey = null;
                this.legalFromSelected = [];
            }
        };

        this.keyupHandler = (e) => { this.keys[e.code] = false; };

        this.pointerDownHandler = (e) => {
            const activeCanvas = document.getElementById('game-canvas');
            if (!activeCanvas || activeCanvas !== this.canvas) return;
            this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
            this.canvas.setPointerCapture?.(e.pointerId);
            if (this.pointers.size === 2) {
                const pts = [...this.pointers.values()];
                this.pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                this.orbiting = false;
                this.pointer.dragging = true;
                return;
            }
            this.pointer.downX = e.clientX;
            this.pointer.downY = e.clientY;
            this.pointer.x = e.clientX;
            this.pointer.y = e.clientY;
            this.pointer.dragging = false;
            const hit = this.view?.pick(e.clientX, e.clientY);
            this.orbiting = !(hit && hit.marbleKey);
            this.pointer.hit = hit;
        };

        this.pointerMoveHandler = (e) => {
            if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (this.pointers.size === 2 && this.view?.cam) {
                const pts = [...this.pointers.values()];
                const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                if (this.pinchDist) {
                    this.view.cam.radius = Math.max(15, Math.min(34, this.view.cam.radius - (dist - this.pinchDist) * 0.04));
                }
                this.pinchDist = dist;
                this.pointer.dragging = true;
                return;
            }
            const dx = e.clientX - this.pointer.x;
            const dy = e.clientY - this.pointer.y;
            this.pointer.x = e.clientX;
            this.pointer.y = e.clientY;
            if ((e.buttons || e.pointerType === 'touch') && this.orbiting) {
                if (Math.hypot(e.clientX - this.pointer.downX, e.clientY - this.pointer.downY) > 4) {
                    this.pointer.dragging = true;
                }
                if (this.pointer.dragging) {
                    const cam = this.view.cam;
                    cam.yaw -= dx * 0.008;
                    cam.pitch = Math.max(0.3, Math.min(1.45, cam.pitch + dy * 0.006));
                }
            }
            const hit = this.view?.pick(e.clientX, e.clientY);
            this.canvas.style.cursor = hit?.marbleKey ? 'pointer' : (this.orbiting && e.buttons ? 'grabbing' : 'grab');
        };

        this.pointerUpHandler = (e) => {
            this.pointers.delete(e.pointerId);
            if (this.pointers.size < 2) this.pinchDist = 0;
            const wasDrag = this.pointer.dragging;
            this.orbiting = false;
            this.pointer.dragging = false;
            if (wasDrag) return;
            if (this.gameState === 'paused') {
                this.togglePause();
                return;
            }
            if (this.gameState === 'menu') return;
            if (this.gameState === 'setup') {
                if (this.moving) return;
                this.handleSetupClick(e.clientX, e.clientY, this.pointer.hit);
                return;
            }
            if (this.gameState !== 'playing' || this.moving) return;
            this.handleBoardClick(e.clientX, e.clientY, this.pointer.hit);
        };

        this.wheelHandler = (e) => {
            e.preventDefault();
            const cam = this.view?.cam;
            if (!cam) return;
            cam.radius = Math.max(15, Math.min(34, cam.radius + e.deltaY * 0.015));
        };

        this.contextHandler = (e) => e.preventDefault();

        document.addEventListener('keydown', this.keydownHandler);
        document.addEventListener('keyup', this.keyupHandler);
        this.canvas.addEventListener('pointerdown', this.pointerDownHandler);
        this.canvas.addEventListener('pointermove', this.pointerMoveHandler);
        this.canvas.addEventListener('pointerup', this.pointerUpHandler);
        this.canvas.addEventListener('pointercancel', this.pointerUpHandler);
        this.canvas.addEventListener('wheel', this.wheelHandler, { passive: false });
        this.canvas.addEventListener('contextmenu', this.contextHandler);
        this.canvas.style.touchAction = 'none';
    }

    handleSetupClick(clientX, clientY, cachedHit) {
        const hit = cachedHit || this.view.pick(clientX, clientY);
        const holeKey = hit?.marbleKey || hit?.holeKey;
        if (!holeKey || !this.isFilled(holeKey)) {
            this.playSfx('deny');
            return;
        }
        this.beginOpening(holeKey);
    }

    handleBoardClick(clientX, clientY, cachedHit) {
        const hit = cachedHit || this.view.pick(clientX, clientY);
        if (!hit) {
            this.selectedKey = null;
            this.legalFromSelected = [];
            return;
        }

        if (hit.marbleKey) {
            if (this.selectedKey === hit.marbleKey) {
                this.selectedKey = null;
                this.legalFromSelected = [];
                return;
            }
            this.selectedKey = hit.marbleKey;
            this.legalFromSelected = this.legalJumpsFrom(hit.marbleKey);
            this.hintMove = null;
            this.playSfx(this.legalFromSelected.length ? 'select' : 'deny');
            return;
        }

        if (hit.holeKey && this.selectedKey) {
            const jump = this.legalFromSelected.find((j) => j.to === hit.holeKey);
            if (jump) {
                this.startJump(jump);
                return;
            }
            this.playSfx('deny');
        }
    }

    chooseVariant(id) {
        if (this.moving || (this.gameState === 'playing' && this.moves > 0)) return;
        if (!this.variants()[id]) return;
        this.loadVariant(id);
        if (this.gameState !== 'menu') this.gameState = 'setup';
        this.playSfx('select');
    }

    startGame(variantId) {
        if (this.moving) return;
        if (variantId && variantId !== this.variantId) this.loadVariant(variantId);
        this.enterSetup();
        this.playSfx('select');
    }

    togglePause() {
        if (this.gameState === 'playing') this.gameState = 'paused';
        else if (this.gameState === 'paused') this.gameState = 'playing';
    }

    playSfx(name) {
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('marble-noble', name);
    }

    cleanup() {
        this.isDestroyed = true;
        if (this.keydownHandler) document.removeEventListener('keydown', this.keydownHandler);
        if (this.keyupHandler) document.removeEventListener('keyup', this.keyupHandler);
        if (this.pointerDownHandler) this.canvas.removeEventListener('pointerdown', this.pointerDownHandler);
        if (this.pointerMoveHandler) this.canvas.removeEventListener('pointermove', this.pointerMoveHandler);
        if (this.pointerUpHandler) {
            this.canvas.removeEventListener('pointerup', this.pointerUpHandler);
            this.canvas.removeEventListener('pointercancel', this.pointerUpHandler);
        }
        if (this.wheelHandler) this.canvas.removeEventListener('wheel', this.wheelHandler);
        if (this.contextHandler) this.canvas.removeEventListener('contextmenu', this.contextHandler);

        if (this.graphics) {
            const ticker = this.graphics.getTicker();
            if (ticker && this.tickerCallback) ticker.remove(this.tickerCallback);
            this.graphics.stop();
            this.view?.destroy();
            this.view = null;
            this.graphics.destroy();
            this.graphics = null;
        }
    }
}

const FRENCH_SOLVABLE_OPENINGS = new Set([
    '1,3', '5,3', '3,1', '3,5',
    '2,3', '4,3', '3,2', '3,4',
    '0,2', '0,4', '6,2', '6,4',
    '2,0', '4,0', '2,6', '4,6'
]);

function initMarbleNoble() {
    // Lobby uses cover art
}
