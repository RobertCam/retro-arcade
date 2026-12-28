// Marble Noble — 3D glass-marble peg solitaire (English / triangle / French boards)
class MarbleNobleGame {
    constructor(canvas) {
        this.canvas = canvas;
        this.width = canvas.width || 800;
        this.height = canvas.height || 600;
        this.isPreview = this.width < 400;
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
        this.marbleRadius = 0.46;
        this.restY = 0.78;
        this.hopHeight = 1.15;

        this.world = null;
        this.boardRoot = null;
        this.marbleRoot = null;
        this.fxRoot = null;
        this.marbleMeshes = new Map();
        this.holeMeshes = new Map();
        this.destRings = [];
        this.selectRing = null;
        this.anim = null;
        this.capturedFx = [];

        this.cam = { yaw: 0.42, pitch: 0.98, radius: 13.2 };
        this.orbiting = false;
        this.pointer = { x: 0, y: 0, downX: 0, downY: 0, dragging: false };
        this.keys = {};

        this.graphics = null;
        this.overlayEl = null;
        this.setupEl = null;
        this.hudEl = null;
        this.stageEl = null;
        this.tickerCallback = null;
        this._raycaster = null;
        this._pointerNdc = null;
        this._hit = null;
        this._statsKey = '';

        this.setupInput();

        if (this.isPreview) {
            this.ctx = canvas.getContext('2d');
            this.drawPreview();
            this.markReady();
            return;
        }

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
        const T = window.THREE;
        const scene = this.graphics.scene;
        const renderer = this.graphics.renderer;

        if (this.graphics.screenEffects) {
            this.graphics.screenEffects.crtScanlineIntensity = 0.02;
            this.graphics.screenEffects.crtCurvature = 0;
            this.graphics.screenEffects.crtVignetteIntensity = 0.1;
        }

        if (renderer) {
            renderer.toneMappingExposure = 1.12;
            renderer.shadowMap.enabled = true;
            renderer.shadowMap.type = T.PCFSoftShadowMap;
        }

        const lights = this.graphics.lights || {};
        if (lights.ambient) {
            lights.ambient.color.setHex(0xffe6c8);
            lights.ambient.intensity = 0.55;
        }
        if (lights.key) {
            lights.key.color.setHex(0xfff1d6);
            lights.key.intensity = 1.85;
            lights.key.position.set(8, 18, 10);
            lights.key.castShadow = true;
            lights.key.shadow.mapSize.set(1024, 1024);
            lights.key.shadow.camera.near = 1;
            lights.key.shadow.camera.far = 40;
            lights.key.shadow.camera.left = -12;
            lights.key.shadow.camera.right = 12;
            lights.key.shadow.camera.top = 12;
            lights.key.shadow.camera.bottom = -12;
        }
        if (lights.fill) {
            lights.fill.color.setHex(0x88b4ff);
            lights.fill.intensity = 0.45;
            lights.fill.position.set(-8, 6, 8);
        }
        if (lights.rim) {
            lights.rim.color.setHex(0xffc078);
            lights.rim.intensity = 0.4;
            lights.rim.position.set(-6, 4, -8);
        }

        const hemi = new T.HemisphereLight(0xffe8cc, 0x2a1810, 0.42);
        scene.add(hemi);

        this.world = new T.Group();
        this.world.name = 'marble-noble-world';
        scene.add(this.world);

        this.boardRoot = new T.Group();
        this.marbleRoot = new T.Group();
        this.fxRoot = new T.Group();
        this.world.add(this.boardRoot, this.marbleRoot, this.fxRoot);

        this._raycaster = new T.Raycaster();
        this._pointerNdc = new T.Vector2();
        this._hit = new T.Vector3();
        this.canvas._marbleNobleGame = this;

        this.buildTable();
        this.loadVariant('english');
        this.createOverlay();
        this.updateOverlay();
        this.updateStatsPanel();
        this.updateCamera();

        this.tickerCallback = (payload) => {
            const dtMs = (payload?.deltaTime || 1) * 16.67;
            this.gameLoop(dtMs);
        };
        this.graphics.getTicker().add(this.tickerCallback);
        this.graphics.start();
        requestAnimationFrame(() => this.markReady());
    }

    gameLoop(deltaTime) {
        if (this.isDestroyed) return;
        const dt = deltaTime > 0 && deltaTime < 80 ? deltaTime : 16.67;
        this.update(dt);
    }

    update(dt) {
        this.updateAnims(dt);
        this.updateIdleBob(dt);
        this.updateCamera();
        if (this.hintMove) {
            this.hintMove.pulse = (this.hintMove.pulse || 0) + dt * 0.006;
        }
        this.syncHighlights();
    }

    // --- Board definitions -------------------------------------------------

    variants() {
        return {
            english: {
                id: 'english',
                name: 'Classic Cross',
                blurb: '33 wells · orthogonal jumps · any opening can finish with one',
                kind: 'ortho',
                startEmpty: { r: 3, c: 3 },
                center: { r: 3, c: 3 },
                classicLabel: 'Classic opening: center empty'
            },
            triangle: {
                id: 'triangle',
                name: 'Tavern Triangle',
                blurb: '15 wells · jumps along rows and both slopes',
                kind: 'tri',
                startEmpty: { r: 0, c: 0 },
                center: { r: 2, c: 1 },
                classicLabel: 'Classic opening: a corner empty'
            },
            french: {
                id: 'french',
                name: 'French Court',
                blurb: '37 wells · orthogonal jumps · center opening cannot finish with one',
                kind: 'ortho',
                startEmpty: { r: 1, c: 3 },
                center: { r: 3, c: 3 },
                classicLabel: 'Classic opening: the well above center'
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

    cellWorld(r, c) {
        const s = this.spacing;
        if (this.variantId === 'triangle') {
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

    collectCells() {
        const cells = [];
        if (this.variantId === 'triangle') {
            for (let r = 0; r <= 4; r++) {
                for (let c = 0; c <= r; c++) cells.push({ r, c, key: this.keyOf(r, c) });
            }
            return cells;
        }
        const valid = this.variantId === 'french' ? this.isFrenchCell : this.isEnglishCell;
        for (let r = 0; r < 7; r++) {
            for (let c = 0; c < 7; c++) {
                if (valid.call(this, r, c)) cells.push({ r, c, key: this.keyOf(r, c) });
            }
        }
        return cells;
    }

    // --- Scene -------------------------------------------------------------

    makeCanvasTexture(draw, size = 128) {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        draw(ctx, size);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 4;
        return tex;
    }

    woodTexture() {
        return this.makeCanvasTexture((ctx, s) => {
            ctx.fillStyle = '#7a4a28';
            ctx.fillRect(0, 0, s, s);
            for (let y = 0; y < s; y++) {
                const shade = 110 + Math.sin(y * 0.18) * 18 + (y % 7);
                ctx.fillStyle = `rgb(${shade + 20},${shade - 20},${shade - 55})`;
                ctx.fillRect(0, y, s, 1);
            }
            ctx.globalAlpha = 0.18;
            for (let i = 0; i < 18; i++) {
                ctx.strokeStyle = i % 2 ? '#3a2010' : '#c4884a';
                ctx.beginPath();
                ctx.moveTo(0, Math.random() * s);
                ctx.bezierCurveTo(s * 0.3, Math.random() * s, s * 0.7, Math.random() * s, s, Math.random() * s);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }, 256);
    }

    marbleTexture(base, swirl) {
        return this.makeCanvasTexture((ctx, s) => {
            const g = ctx.createRadialGradient(s * 0.35, s * 0.3, 4, s * 0.5, s * 0.5, s * 0.55);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(0.18, base);
            g.addColorStop(1, swirl);
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, s, s);
            ctx.strokeStyle = 'rgba(255,255,255,0.55)';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.moveTo(s * 0.1, s * 0.7);
            ctx.bezierCurveTo(s * 0.3, s * 0.2, s * 0.7, s * 0.85, s * 0.95, s * 0.3);
            ctx.stroke();
            ctx.strokeStyle = swirl;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(s * 0.05, s * 0.4);
            ctx.bezierCurveTo(s * 0.4, s * 0.9, s * 0.6, s * 0.1, s, s * 0.55);
            ctx.stroke();
        }, 128);
    }

    jewelPalette() {
        return [
            { base: '#d7263d', swirl: '#6a1020', hex: 0xd7263d },
            { base: '#1d6fe8', swirl: '#0b2a6a', hex: 0x1d6fe8 },
            { base: '#1faa59', swirl: '#0b4a28', hex: 0x1faa59 },
            { base: '#f0c040', swirl: '#8a6410', hex: 0xf0c040 },
            { base: '#9b4dca', swirl: '#3d1858', hex: 0x9b4dca },
            { base: '#1ec8c8', swirl: '#0a4e52', hex: 0x1ec8c8 },
            { base: '#ff7a30', swirl: '#7a3010', hex: 0xff7a30 },
            { base: '#f4f1ea', swirl: '#8a8478', hex: 0xf4f1ea },
            { base: '#2a2a32', swirl: '#6ad0ff', hex: 0x3a3a48 },
            { base: '#e85d9a', swirl: '#6a1840', hex: 0xe85d9a }
        ];
    }

    buildTable() {
        const T = window.THREE;
        const wood = this.woodTexture();
        wood.repeat.set(3, 3);
        const table = new T.Mesh(
            new T.CylinderGeometry(11.5, 12.2, 0.7, 48),
            new T.MeshStandardMaterial({ map: wood, roughness: 0.72, metalness: 0.05 })
        );
        table.position.y = -0.55;
        table.receiveShadow = true;
        table.castShadow = true;
        this.world.add(table);

        const rim = new T.Mesh(
            new T.TorusGeometry(11.55, 0.18, 10, 48),
            new T.MeshStandardMaterial({ color: 0x3a2214, roughness: 0.55 })
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.y = -0.18;
        this.world.add(rim);
    }

    loadVariant(variantId) {
        this.variantId = variantId;
        this.clearBoard();
        this.cells = this.collectCells();
        const spec = this.variants()[variantId];
        this.startHole = null;
        this.centerKey = this.keyOf(spec.center.r, spec.center.c);
        this.buildBoardMesh();
        this.buildHoles();
        if (this.gameState === 'menu') this.fillBoard();
        else this.enterSetup();
        this.updateOverlay();
        this.updateStatsPanel();
    }

    clearBoard() {
        this.disposeGroup(this.boardRoot);
        this.disposeGroup(this.marbleRoot);
        this.disposeGroup(this.fxRoot);
        this.marbleMeshes.clear();
        this.holeMeshes.clear();
        this.destRings = [];
        this.selectRing = null;
        this.anim = null;
        this.capturedFx = [];
        this.selectedKey = null;
        this.hintMove = null;
        this.undoStack = [];
    }

    disposeGroup(group) {
        if (!group) return;
        const items = [...group.children];
        items.forEach((child) => {
            group.remove(child);
            this.disposeObject(child);
        });
    }

    disposeObject(obj) {
        if (!obj) return;
        obj.traverse((node) => {
            if (node.geometry) node.geometry.dispose();
            if (node.material) {
                const mats = Array.isArray(node.material) ? node.material : [node.material];
                mats.forEach((m) => {
                    if (m.map) m.map.dispose();
                    m.dispose();
                });
            }
        });
    }

    boardOutlineShape() {
        const T = window.THREE;
        const s = this.spacing;
        const pad = 0.78;
        const shape = new T.Shape();

        if (this.variantId === 'triangle') {
            const pts = [];
            const corners = [
                this.cellWorld(0, 0),
                this.cellWorld(4, 0),
                this.cellWorld(4, 4)
            ];
            const cx = (corners[0].x + corners[1].x + corners[2].x) / 3;
            const cz = (corners[0].z + corners[1].z + corners[2].z) / 3;
            corners.forEach((p) => {
                const dx = p.x - cx;
                const dz = p.z - cz;
                const len = Math.hypot(dx, dz) || 1;
                pts.push({ x: p.x + (dx / len) * pad, y: -(p.z + (dz / len) * pad) });
            });
            shape.moveTo(pts[0].x, pts[0].y);
            shape.lineTo(pts[1].x, pts[1].y);
            shape.lineTo(pts[2].x, pts[2].y);
            shape.closePath();
            return shape;
        }

        const a = 1.5 * s + pad;
        const b = 3.5 * s + pad;
        const c5 = 2.5 * s + pad;

        if (this.variantId === 'french') {
            const path = [
                [-a, -b], [a, -b], [c5, -c5], [b, -a],
                [b, a], [c5, c5], [a, b], [-a, b],
                [-c5, c5], [-b, a], [-b, -a], [-c5, -c5]
            ];
            shape.moveTo(path[0][0], -path[0][1]);
            for (let i = 1; i < path.length; i++) shape.lineTo(path[i][0], -path[i][1]);
            shape.closePath();
            return shape;
        }

        const plus = [
            [-a, -b], [a, -b], [a, -a], [b, -a],
            [b, a], [a, a], [a, b], [-a, b],
            [-a, a], [-b, a], [-b, -a], [-a, -a]
        ];
        shape.moveTo(plus[0][0], -plus[0][1]);
        for (let i = 1; i < plus.length; i++) shape.lineTo(plus[i][0], -plus[i][1]);
        shape.closePath();
        return shape;
    }

    buildBoardMesh() {
        const T = window.THREE;
        const shape = this.boardOutlineShape();
        this.cells.forEach((cell) => {
            const p = this.cellWorld(cell.r, cell.c);
            const hole = new T.Path();
            hole.absarc(p.x, -p.z, 0.52, 0, Math.PI * 2, true);
            shape.holes.push(hole);
        });

        const wood = this.woodTexture();
        wood.repeat.set(2, 2);
        const geo = new T.ExtrudeGeometry(shape, {
            depth: 0.62,
            bevelEnabled: true,
            bevelThickness: 0.08,
            bevelSize: 0.08,
            bevelSegments: 2
        });
        geo.rotateX(-Math.PI / 2);
        const board = new T.Mesh(
            geo,
            new T.MeshStandardMaterial({ map: wood, roughness: 0.62, metalness: 0.04 })
        );
        board.castShadow = true;
        board.receiveShadow = true;
        board.position.y = 0;
        this.boardRoot.add(board);

        const underside = new T.Mesh(
            new T.ExtrudeGeometry(this.boardOutlineShape(), { depth: 0.08, bevelEnabled: false }),
            new T.MeshStandardMaterial({ color: 0x3a2214, roughness: 0.8 })
        );
        underside.geometry.rotateX(-Math.PI / 2);
        underside.position.y = -0.08;
        this.boardRoot.add(underside);
    }

    buildHoles() {
        const T = window.THREE;
        this.cells.forEach((cell) => {
            const p = this.cellWorld(cell.r, cell.c);
            const well = new T.Mesh(
                new T.CylinderGeometry(0.5, 0.42, 0.28, 24),
                new T.MeshStandardMaterial({ color: 0x1a100c, roughness: 0.9 })
            );
            well.position.set(p.x, 0.38, p.z);
            well.receiveShadow = true;
            this.boardRoot.add(well);

            const lip = new T.Mesh(
                new T.TorusGeometry(0.52, 0.045, 8, 24),
                new T.MeshStandardMaterial({ color: 0x5a341c, roughness: 0.5 })
            );
            lip.rotation.x = Math.PI / 2;
            lip.position.set(p.x, 0.64, p.z);
            this.boardRoot.add(lip);

            this.holeMeshes.set(cell.key, well);
        });
    }

    createMarbleMesh(cell, paletteIndex) {
        const T = window.THREE;
        const pal = this.jewelPalette()[paletteIndex % this.jewelPalette().length];
        const map = this.marbleTexture(pal.base, pal.swirl);
        const mat = new T.MeshPhysicalMaterial({
            map,
            color: 0xffffff,
            roughness: 0.12,
            metalness: 0.04,
            clearcoat: 1,
            clearcoatRoughness: 0.08,
            reflectivity: 0.7
        });
        const mesh = new T.Mesh(new T.SphereGeometry(this.marbleRadius, 28, 22), mat);
        const p = this.cellWorld(cell.r, cell.c);
        mesh.position.set(p.x, this.restY, p.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.key = cell.key;
        mesh.userData.baseY = this.restY;
        mesh.userData.bob = Math.random() * Math.PI * 2;
        this.marbleRoot.add(mesh);
        this.marbleMeshes.set(cell.key, mesh);
        return mesh;
    }

    resetPuzzle() {
        this.enterSetup();
    }

    fillBoard() {
        this.disposeGroup(this.marbleRoot);
        this.marbleMeshes.clear();
        this.occupied = new Map();
        this.undoStack = [];
        this.moves = 0;
        this.undos = 0;
        this.selectedKey = null;
        this.hintMove = null;
        this.legalFromSelected = [];
        this.score = 0;
        this.anim = null;
        this.startHole = null;

        this.cells.forEach((cell, i) => {
            this.occupied.set(cell.key, true);
            this.createMarbleMesh(cell, i);
        });
        this.startCount = this.cells.length;
        this.remaining = this.startCount;
        this.ensureSelectRing();
    }

    enterSetup() {
        this.fillBoard();
        this.gameState = 'setup';
        this.updateOverlay();
        this.updateStatsPanel();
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
        if (!holeKey || !this.isFilled(holeKey)) return;
        const mesh = this.marbleMeshes.get(holeKey);
        if (mesh) {
            this.marbleRoot.remove(mesh);
            this.disposeObject(mesh);
            this.marbleMeshes.delete(holeKey);
        }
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
        this.updateOverlay();
        this.updateStatsPanel();
    }

    ensureSelectRing() {
        if (this.selectRing) return;
        const T = window.THREE;
        this.selectRing = new T.Mesh(
            new T.TorusGeometry(0.58, 0.045, 8, 28),
            new T.MeshStandardMaterial({
                color: 0xffe08a,
                emissive: 0xaa7720,
                roughness: 0.35
            })
        );
        this.selectRing.rotation.x = Math.PI / 2;
        this.selectRing.visible = false;
        this.fxRoot.add(this.selectRing);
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
        if (this.anim) return;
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
        this.selectedKey = jump.from;
        this.rebuildMarblesFromState();
        this.score = this.computeLiveScore();
        this.playSfx('undo');
        this.updateOverlay();
        this.updateStatsPanel();
    }

    rebuildMarblesFromState() {
        this.disposeGroup(this.marbleRoot);
        this.marbleMeshes.clear();
        this.cells.forEach((cell, i) => {
            if (this.isFilled(cell.key)) this.createMarbleMesh(cell, i);
        });
    }

    showHint() {
        if (this.gameState !== 'playing' || this.anim) return;
        const jumps = this.allLegalJumps();
        if (!jumps.length) return;
        const pick = jumps[Math.floor(Math.random() * jumps.length)];
        this.hintMove = { ...pick, pulse: 0 };
        this.selectedKey = pick.from;
        this.legalFromSelected = this.legalJumpsFrom(pick.from);
        this.playSfx('select');
        this.updateStatsPanel();
    }

    checkEnd() {
        const jumps = this.allLegalJumps();
        if (jumps.length) return;
        const won = this.remaining === 1;
        this.gameState = won ? 'won' : 'stuck';
        this.score = this.computeFinalScore(won);
        this.selectedKey = null;
        this.playSfx(won ? 'win' : 'lose');
        this.updateOverlay();
        this.updateStatsPanel();
        if (typeof highScoreManager !== 'undefined' && highScoreManager.checkHighScore('marble-noble', this.score)) {
            highScoreManager.requestNameEntry('marble-noble', this.score);
        }
    }

    // --- Animation ---------------------------------------------------------

    startJumpAnim(jump) {
        const mover = this.marbleMeshes.get(jump.from);
        const victim = this.marbleMeshes.get(jump.over);
        if (!mover) return;
        const fromCell = this.parseKey(jump.from);
        const toCell = this.parseKey(jump.to);
        const from = this.cellWorld(fromCell.r, fromCell.c);
        const to = this.cellWorld(toCell.r, toCell.c);
        this.anim = {
            jump,
            mover,
            victim,
            t: 0,
            duration: 380,
            from,
            to
        };
        this.marbleMeshes.delete(jump.from);
        this.marbleMeshes.set(jump.to, mover);
        mover.userData.key = jump.to;
        this.selectedKey = null;
        this.legalFromSelected = [];
        this.playSfx('jump');
    }

    updateAnims(dt) {
        if (this.anim) {
            this.anim.t += dt;
            const u = Math.min(1, this.anim.t / this.anim.duration);
            const ease = u * u * (3 - 2 * u);
            const { from, to, mover, victim } = this.anim;
            mover.position.x = from.x + (to.x - from.x) * ease;
            mover.position.z = from.z + (to.z - from.z) * ease;
            mover.position.y = this.restY + Math.sin(Math.PI * u) * this.hopHeight;
            mover.rotation.x += dt * 0.01;
            if (victim) {
                const vt = Math.max(0, (u - 0.28) / 0.72);
                victim.position.y = this.restY + vt * 1.4;
                victim.scale.setScalar(Math.max(0.01, 1 - vt));
                if (victim.material) {
                    victim.material.transparent = true;
                    victim.material.opacity = 1 - vt;
                }
            }
            if (u >= 1) {
                mover.position.set(to.x, this.restY, to.z);
                mover.scale.setScalar(1);
                if (victim) {
                    this.marbleRoot.remove(victim);
                    this.disposeObject(victim);
                    this.marbleMeshes.delete(this.anim.jump.over);
                }
                const finished = this.anim.jump;
                this.anim = null;
                this.applyJump(finished);
                this.playSfx('land');
                const follow = this.legalJumpsFrom(finished.to);
                if (follow.length) {
                    this.selectedKey = finished.to;
                    this.legalFromSelected = follow;
                }
                this.checkEnd();
                this.updateStatsPanel();
                this.updateOverlay();
            }
        }

        for (let i = this.capturedFx.length - 1; i >= 0; i--) {
            const fx = this.capturedFx[i];
            fx.life -= dt;
            if (fx.life <= 0) this.capturedFx.splice(i, 1);
        }
    }

    updateIdleBob(dt) {
        if (this.gameState === 'paused') return;
        this.marbleMeshes.forEach((mesh) => {
            if (this.anim && mesh === this.anim.mover) return;
            mesh.userData.bob += dt * 0.0022;
            const selected = mesh.userData.key === this.selectedKey;
            const lift = selected ? 0.16 : 0;
            mesh.position.y = this.restY + lift + Math.sin(mesh.userData.bob) * 0.025;
        });
    }

    syncHighlights() {
        this.destRings.forEach((ring) => {
            this.fxRoot.remove(ring);
            this.disposeObject(ring);
        });
        this.destRings = [];

        const T = window.THREE;
        if (this.selectRing) {
            if (this.selectedKey && this.isFilled(this.selectedKey)) {
                const sel = this.parseKey(this.selectedKey);
                const p = this.cellWorld(sel.r, sel.c);
                this.selectRing.visible = true;
                this.selectRing.position.set(p.x, 0.68, p.z);
            } else {
                this.selectRing.visible = false;
            }
        }

        const dests = this.legalFromSelected.map((j) => j.to);
        if (this.gameState === 'playing' && this.moves === 0 && !this.selectedKey) {
            this.allLegalJumps().forEach((jump) => dests.push(jump.from));
        }
        if (this.startHole && this.gameState === 'playing') dests.push(this.startHole);
        if (this.hintMove) dests.push(this.hintMove.to, this.hintMove.from);
        dests.forEach((key, i) => {
            const dest = this.parseKey(key);
            const p = this.cellWorld(dest.r, dest.c);
            const hint = this.hintMove && (key === this.hintMove.to || key === this.hintMove.from);
            const pulse = hint ? 0.5 + Math.sin((this.hintMove.pulse || 0) * 6) * 0.5 : 1;
            const ring = new T.Mesh(
                new T.TorusGeometry(0.5, 0.04, 8, 24),
                new T.MeshStandardMaterial({
                    color: hint ? 0x7dffb0 : 0x7ec8ff,
                    emissive: hint ? 0x1a8844 : 0x1a4a88,
                    roughness: 0.3,
                    transparent: true,
                    opacity: 0.55 + pulse * 0.4
                })
            );
            ring.rotation.x = Math.PI / 2;
            ring.position.set(p.x, 0.69, p.z);
            this.fxRoot.add(ring);
            this.destRings.push(ring);
        });
    }

    updateCamera() {
        if (!this.graphics?.camera) return;
        const cam = this.graphics.camera;
        const { yaw, pitch, radius } = this.cam;
        const cp = Math.cos(pitch);
        cam.position.set(
            Math.sin(yaw) * radius * cp,
            Math.sin(pitch) * radius,
            Math.cos(yaw) * radius * cp
        );
        cam.lookAt(0, 0.4, 0);
        cam.updateProjectionMatrix();
    }

    // --- Input -------------------------------------------------------------

    setupInput() {
        this.keydownHandler = (e) => {
            const nameEntryModal = document.getElementById('name-entry-modal');
            if (nameEntryModal && nameEntryModal.classList.contains('active')) return;
            if (!this.isPreview) {
                const activeCanvas = document.getElementById('game-canvas');
                if (!activeCanvas || activeCanvas !== this.canvas) return;
            }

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
                if (this.gameState === 'menu') return;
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
            if (this.isPreview) return;
            const activeCanvas = document.getElementById('game-canvas');
            if (!activeCanvas || activeCanvas !== this.canvas) return;
            this.canvas.setPointerCapture?.(e.pointerId);
            this.pointer.downX = e.clientX;
            this.pointer.downY = e.clientY;
            this.pointer.x = e.clientX;
            this.pointer.y = e.clientY;
            this.pointer.dragging = false;
            const hit = this.pick(e.clientX, e.clientY);
            this.orbiting = !(hit && hit.marbleKey);
            this.pointer.hit = hit;
        };

        this.pointerMoveHandler = (e) => {
            if (this.isPreview) return;
            const dx = e.clientX - this.pointer.x;
            const dy = e.clientY - this.pointer.y;
            this.pointer.x = e.clientX;
            this.pointer.y = e.clientY;
            if (e.buttons && this.orbiting) {
                if (Math.hypot(e.clientX - this.pointer.downX, e.clientY - this.pointer.downY) > 4) {
                    this.pointer.dragging = true;
                }
                if (this.pointer.dragging) {
                    this.cam.yaw -= dx * 0.008;
                    this.cam.pitch = Math.max(0.42, Math.min(1.25, this.cam.pitch + dy * 0.006));
                }
            }
            const hit = this.pick(e.clientX, e.clientY);
            this.canvas.style.cursor = hit?.marbleKey ? 'pointer' : (this.orbiting && e.buttons ? 'grabbing' : 'grab');
        };

        this.pointerUpHandler = (e) => {
            if (this.isPreview) return;
            const wasDrag = this.pointer.dragging;
            this.orbiting = false;
            this.pointer.dragging = false;
            if (wasDrag) return;
            if (this.gameState === 'menu') return;
            if (this.gameState === 'setup') {
                if (this.anim) return;
                this.handleSetupClick(e.clientX, e.clientY, this.pointer.hit);
                return;
            }
            if (this.gameState !== 'playing' || this.anim) return;
            this.handleBoardClick(e.clientX, e.clientY, this.pointer.hit);
        };

        this.wheelHandler = (e) => {
            if (this.isPreview) return;
            e.preventDefault();
            this.cam.radius = Math.max(11, Math.min(24, this.cam.radius + e.deltaY * 0.01));
        };

        this.contextHandler = (e) => e.preventDefault();

        document.addEventListener('keydown', this.keydownHandler);
        document.addEventListener('keyup', this.keyupHandler);
        if (!this.isPreview) {
            this.canvas.addEventListener('pointerdown', this.pointerDownHandler);
            this.canvas.addEventListener('pointermove', this.pointerMoveHandler);
            this.canvas.addEventListener('pointerup', this.pointerUpHandler);
            this.canvas.addEventListener('wheel', this.wheelHandler, { passive: false });
            this.canvas.addEventListener('contextmenu', this.contextHandler);
            this.canvas.style.touchAction = 'none';
        }
    }

    pick(clientX, clientY) {
        if (!this.graphics?.camera || !this._raycaster) return null;
        const rect = this.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        this._pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        this._pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        this._raycaster.setFromCamera(this._pointerNdc, this.graphics.camera);

        const marbles = [...this.marbleMeshes.values()];
        const hits = this._raycaster.intersectObjects(marbles, false);
        if (hits.length) {
            return { marbleKey: hits[0].object.userData.key };
        }

        const plane = new window.THREE.Plane(new window.THREE.Vector3(0, 1, 0), -0.7);
        if (this._raycaster.ray.intersectPlane(plane, this._hit)) {
            let best = null;
            let bestDist = 0.72;
            this.cells.forEach((cell) => {
                const p = this.cellWorld(cell.r, cell.c);
                const d = Math.hypot(this._hit.x - p.x, this._hit.z - p.z);
                if (d < bestDist) {
                    bestDist = d;
                    best = cell.key;
                }
            });
            if (best) return { holeKey: best };
        }
        return null;
    }

    handleSetupClick(clientX, clientY, cachedHit) {
        const hit = cachedHit || this.pick(clientX, clientY);
        const holeKey = hit?.marbleKey || hit?.holeKey;
        if (!holeKey || !this.isFilled(holeKey)) {
            this.playSfx('deny');
            return;
        }
        this.beginOpening(holeKey);
    }

    handleBoardClick(clientX, clientY, cachedHit) {
        const hit = cachedHit || this.pick(clientX, clientY);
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
            this.updateStatsPanel();
            return;
        }

        if (hit.holeKey && this.selectedKey) {
            const jump = this.legalFromSelected.find((j) => j.to === hit.holeKey);
            if (jump) {
                this.startJumpAnim(jump);
                return;
            }
            this.playSfx('deny');
        }
    }

    chooseVariant(id) {
        if (this.gameState === 'playing' && this.moves > 0) return;
        if (!this.variants()[id]) return;
        if (this.gameState !== 'menu') this.gameState = 'setup';
        this.loadVariant(id);
        this.playSfx('select');
    }

    startGame(variantId) {
        if (variantId && variantId !== this.variantId) {
            this.gameState = 'setup';
            this.loadVariant(variantId);
        } else {
            this.enterSetup();
        }
        this.playSfx('select');
    }

    togglePause() {
        if (this.gameState === 'playing') this.gameState = 'paused';
        else if (this.gameState === 'paused') this.gameState = 'playing';
        this.updateOverlay();
    }

    playSfx(name) {
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('marble-noble', name);
    }

    // --- UI ----------------------------------------------------------------

    createOverlay() {
        const wrapper = this.canvas.parentElement;
        if (!wrapper) return;

        const stage = document.createElement('div');
        stage.className = 'marble-noble-stage';
        wrapper.insertBefore(stage, this.canvas);
        stage.appendChild(this.canvas);
        this.stageEl = stage;

        const hud = document.createElement('div');
        hud.className = 'marble-noble-hud';
        stage.appendChild(hud);
        this.hudEl = hud;

        const overlay = document.createElement('div');
        overlay.className = 'marble-noble-overlay';
        overlay.innerHTML = `
            <div class="marble-noble-card">
                <div class="marble-noble-title"></div>
                <div class="marble-noble-sub"></div>
                <div class="marble-noble-boards"></div>
            </div>
        `;
        overlay.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-board]');
            if (!btn) return;
            e.preventDefault();
            this.startGame(btn.getAttribute('data-board'));
        });
        stage.appendChild(overlay);
        this.overlayEl = overlay;

        const setup = document.createElement('div');
        setup.className = 'marble-noble-setup';
        setup.innerHTML = `
            <div class="marble-noble-setup-copy"></div>
            <div class="marble-noble-setup-actions">
                <button type="button" data-classic>Classic opening</button>
                <button type="button" data-boards>Boards</button>
            </div>
        `;
        setup.addEventListener('click', (e) => {
            if (e.target.closest('[data-classic]')) {
                e.preventDefault();
                this.beginOpening(this.classicOpeningKey());
            } else if (e.target.closest('[data-boards]')) {
                e.preventDefault();
                this.gameState = 'menu';
                this.fillBoard();
                this.updateOverlay();
                this.updateStatsPanel();
            }
        });
        stage.appendChild(setup);
        this.setupEl = setup;
    }

    updateOverlay() {
        if (this.hudEl) {
            if (this.gameState === 'setup' || this.gameState === 'playing' || this.gameState === 'paused') {
                const spec = this.variants()[this.variantId];
                this.hudEl.innerHTML = `
                    <div><span>Board</span>${spec.name}</div>
                    <div><span>Marbles</span>${this.remaining}</div>
                    <div><span>Moves</span>${this.moves}</div>
                `;
                this.hudEl.style.display = 'flex';
            } else {
                this.hudEl.style.display = 'none';
            }
        }

        if (this.setupEl) {
            const spec = this.variants()[this.variantId];
            const copy = this.setupEl.querySelector('.marble-noble-setup-copy');
            if (this.gameState === 'setup') {
                copy.textContent = `${spec.name}: click a marble to lift it. That well starts empty. Jumps go two wells in a straight line, over a neighbor, into the empty well.`;
                this.setupEl.classList.add('visible', 'choosing');
            } else if (this.gameState === 'playing' && this.moves === 0 && !this.openingCanFinish()) {
                copy.textContent = 'This opening cannot finish with one marble. Press Z or R to choose another well.';
                this.setupEl.classList.add('visible');
                this.setupEl.classList.remove('choosing');
            } else if (this.gameState === 'playing' && this.moves === 0) {
                copy.textContent = 'Jump a highlighted marble over its neighbor into the empty well.';
                this.setupEl.classList.add('visible');
                this.setupEl.classList.remove('choosing');
            } else {
                this.setupEl.classList.remove('visible', 'choosing');
            }
        }

        if (!this.overlayEl) return;
        const title = this.overlayEl.querySelector('.marble-noble-title');
        const sub = this.overlayEl.querySelector('.marble-noble-sub');
        const boards = this.overlayEl.querySelector('.marble-noble-boards');
        if (!title || !sub || !boards) return;

        let show = true;
        boards.innerHTML = '';
        if (this.gameState === 'menu') {
            title.textContent = 'MARBLE NOBLE';
            sub.textContent = 'Fill the board, lift one marble, then jump marbles over a neighbor into an empty well. Finish with one marble. On the French Court, a center opening cannot reach that finish.';
            Object.values(this.variants()).forEach((spec, i) => {
                const btn = document.createElement('button');
                btn.className = 'marble-noble-board-btn';
                btn.setAttribute('data-board', spec.id);
                btn.innerHTML = `<strong>${i + 1}. ${spec.name}</strong><em>${spec.blurb}</em>`;
                boards.appendChild(btn);
            });
        } else if (this.gameState === 'paused') {
            title.textContent = 'PAUSED';
            sub.textContent = 'Press P or SPACE to resume · Z undo · H hint';
        } else if (this.gameState === 'won') {
            title.textContent = 'SOLVED';
            const home = this.occupied.get(this.startHole) ? ' The last marble sits in the starting well.' : '';
            sub.textContent = `One marble remains.${home} Score ${Utils.formatScore(this.score)} · SPACE to play again`;
        } else if (this.gameState === 'stuck') {
            title.textContent = 'NO MORE JUMPS';
            sub.textContent = `${this.remaining} marbles left · Score ${Utils.formatScore(this.score)} · Z to undo · SPACE to choose a new opening`;
        } else {
            show = false;
        }
        this.overlayEl.classList.toggle('visible', show);
        this.overlayEl.classList.toggle('interactive', this.gameState === 'menu');
    }

    updateStatsPanel() {
        const statsPanel = document.getElementById('game-stats-panel');
        if (!statsPanel) return;
        const statsContent = statsPanel.querySelector('.stats-content');
        if (!statsContent) return;
        const spec = this.variants()[this.variantId];
        statsContent.innerHTML = `
            <div class="stat-item">
                <div class="stat-label">Board</div>
                <div class="stat-value">${spec.name}</div>
            </div>
            <div class="stat-item">
                <div class="stat-label">Marbles Left</div>
                <div class="stat-value">${this.remaining}</div>
            </div>
            <div class="stat-item">
                <div class="stat-label">Moves</div>
                <div class="stat-value">${this.moves}</div>
            </div>
            <div class="stat-item">
                <div class="stat-label">Score</div>
                <div class="stat-value">${Utils.formatScore(this.score)}</div>
            </div>
            <div class="stat-item">
                <div class="stat-label">Goal</div>
                <div class="stat-value">Leave 1</div>
            </div>
        `;
    }

    drawPreview() {
        if (!this.ctx) return;
        const ctx = this.ctx;
        ctx.fillStyle = '#1a100c';
        ctx.fillRect(0, 0, this.width, this.height);
        const cx = this.width / 2;
        const cy = this.height / 2 + 6;
        ctx.fillStyle = '#6a4024';
        ctx.fillRect(cx - 16, cy - 46, 32, 92);
        ctx.fillRect(cx - 46, cy - 16, 92, 32);
        ctx.fillStyle = '#c49258';
        ctx.fillRect(cx - 13, cy - 43, 26, 86);
        ctx.fillRect(cx - 43, cy - 13, 86, 26);
        for (let r = -3; r <= 3; r++) {
            for (let c = -3; c <= 3; c++) {
                if (Math.abs(r) > 1 && Math.abs(c) > 1) continue;
                const x = cx + c * 10;
                const y = cy + r * 10;
                ctx.fillStyle = '#24140c';
                ctx.beginPath();
                ctx.arc(x, y, 3.5, 0, Math.PI * 2);
                ctx.fill();
                if (c === 0 && r === 0) continue;
                ctx.fillStyle = ['#2eaa5c', '#246ec4', '#d64040', '#d6a430'][(c + r + 8) % 4];
                ctx.beginPath();
                ctx.arc(x, y - 0.6, 2.7, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.fillStyle = '#e8c878';
        ctx.font = 'bold 12px Georgia';
        ctx.textAlign = 'center';
        ctx.fillText('MARBLE NOBLE', this.width / 2, 16);
    }

    cleanup() {
        this.isDestroyed = true;
        if (this.keydownHandler) document.removeEventListener('keydown', this.keydownHandler);
        if (this.keyupHandler) document.removeEventListener('keyup', this.keyupHandler);
        if (this.pointerDownHandler) this.canvas.removeEventListener('pointerdown', this.pointerDownHandler);
        if (this.pointerMoveHandler) this.canvas.removeEventListener('pointermove', this.pointerMoveHandler);
        if (this.pointerUpHandler) this.canvas.removeEventListener('pointerup', this.pointerUpHandler);
        if (this.wheelHandler) this.canvas.removeEventListener('wheel', this.wheelHandler);
        if (this.contextHandler) this.canvas.removeEventListener('contextmenu', this.contextHandler);

        if (this.stageEl && this.stageEl.parentElement) {
            const parent = this.stageEl.parentElement;
            if (this.canvas && this.stageEl.contains(this.canvas)) {
                parent.insertBefore(this.canvas, this.stageEl);
            }
            parent.removeChild(this.stageEl);
        }
        this.stageEl = null;
        this.overlayEl = null;
        this.setupEl = null;
        this.hudEl = null;

        if (this.graphics) {
            const ticker = this.graphics.getTicker();
            if (ticker && this.tickerCallback) ticker.remove(this.tickerCallback);
            if (this.world && this.graphics.scene) {
                this.graphics.scene.remove(this.world);
                this.disposeObject(this.world);
            }
            this.graphics.destroy();
            this.graphics = null;
        }
        if (this.canvas) delete this.canvas._marbleNobleGame;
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
