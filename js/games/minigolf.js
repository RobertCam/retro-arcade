/**
 * Mini Golf — Three.js rendering, input and scoring.
 * Ball behaviour lives in minigolf-physics.js, courses in minigolf-holes.js.
 */
const MG_THEMES = {
    wood: {
        turf: ['#3f9b4b', '#358841'], blade: ['#2a7236', '#67bb63'], ground: 'meadow',
        wall: { base: '#9a6236', dark: '#6b3f1f', light: '#c98e58', kind: 'planks' }, trim: 0xe0b27c,
        props: ['tree', 'tree', 'bush', 'flowers', 'rock'], sky: 0x274a30
    },
    brick: {
        turf: ['#3f9a58', '#34874c'], blade: ['#276b3b', '#6cc27d'], ground: 'meadow',
        wall: { base: '#a8493a', dark: '#5f241c', light: '#cf7560', kind: 'bricks' }, trim: 0xefe3cf,
        props: ['tree', 'pine', 'bush', 'flowers', 'flowers'], sky: 0x274a30
    },
    stone: {
        turf: ['#38945f', '#2e8252'], blade: ['#226b41', '#66bd8a'], ground: 'sea',
        wall: { base: '#8d959b', dark: '#525a61', light: '#bcc4c9', kind: 'bricks' }, trim: 0xd6dce0,
        props: ['rock', 'rock', 'reeds', 'lily'], sky: 0x0f4660
    },
    candy: {
        turf: ['#4fcfae', '#3fbd9c'], blade: ['#2f9f82', '#93ecd4'], ground: 'candy',
        wall: { base: '#ffffff', dark: '#e8375f', light: '#ffffff', kind: 'stripes' }, trim: 0xffd1e3,
        props: ['lolly', 'lolly', 'gumdrop', 'gumdrop'], sky: 0xc46a98
    },
    lava: {
        turf: ['#5a6b4a', '#4c5c3e'], blade: ['#36452b', '#8a9a62'], ground: 'lava',
        wall: { base: '#4b3a36', dark: '#1f1615', light: '#76574e', kind: 'bricks' }, trim: 0xff7a2e,
        props: ['spike', 'spike', 'rock', 'ember'], sky: 0x1c0d0b
    },
    brass: {
        turf: ['#2e8a7c', '#267a6d'], blade: ['#1a5f55', '#5fbdae'], ground: 'workshop',
        wall: { base: '#b58a3c', dark: '#6b4a17', light: '#ecc877', kind: 'planks' }, trim: 0xffe09a,
        props: ['gear', 'gear', 'gear', 'bolt'], sky: 0x2a1c12
    },
    castle: {
        turf: ['#4c9546', '#40843b'], blade: ['#2f692c', '#83c472'], ground: 'cobble',
        wall: { base: '#8b8578', dark: '#4a463d', light: '#b9b2a2', kind: 'bricks' }, trim: 0xcfc7b4,
        props: ['turret', 'barrel', 'bush', 'pine'], sky: 0x3a3a34
    },
    road: {
        turf: ['#50565f', '#4a5059'], blade: ['#3f444c', '#686e78'], ground: 'city',
        wall: { base: '#f0c419', dark: '#22262c', light: '#ffe27a', kind: 'stripes' }, trim: 0xe9edf2,
        props: ['block', 'block', 'cone', 'tree'], sky: 0x23303a
    }
};

class MinigolfGame {
    constructor(canvas) {
        this.canvas = canvas;
        this.width = canvas.width;
        this.height = canvas.height;
        this.isPreview = this.width < 400;
        this.onReady = null;
        this.isReady = false;
        this.isDestroyed = false;

        this.gameState = 'menu'; // menu, playing, holeDone, paused, gameOver
        this.score = 0;
        this.currentHole = 0;
        this.strokesOnHole = 0;
        this.card = [];
        this.time = 0;
        this.holeDoneTimer = 0;

        this.ball = { x: 0, y: 0, radius: MinigolfPhysics.GOLF.BALL_R, vx: 0, vy: 0, isMoving: false };
        this.aiming = { isAiming: false, currentX: 0, currentY: 0 };
        this.sinking = { isActive: false, t: 0, fromX: 0, fromY: 0 };
        this.flashes = [];
        this.particles = [];

        this.holes = [];
        for (let i = 0; i < MINIGOLF_HOLE_COUNT; i++) this.holes.push(buildMinigolfHole(i));
        this.currentHoleData = null;

        if (this.isPreview) {
            this.ctx = canvas.getContext('2d');
            this.drawPreview();
            return;
        }

        this.graphics = new ThreeGraphicsCore(canvas, {
            width: this.width, height: this.height, backgroundColor: 0x1a3d28, cameraMode: 'playfield2d'
        });
        this.setupInput();
        this.initGraphics();
    }

    sfx(name) {
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('minigolf', name);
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
            if (!this.graphics.isInitialized || this.isDestroyed) return;
            const fx = this.graphics.getScreenEffects();
            if (fx) {
                fx.crtScanlineIntensity = 0.015;
                fx.crtVignetteIntensity = 0.12;
                fx.crtCurvature = 0;
            }
            this.effects = fx;
            this.setupLights();
            this.stage = new THREE.Group();
            this.graphics.playfield.add(this.stage);
            this.wallTextures = {};
            this.overlay = new GameOverlay(this.canvas, 'minigolf-overlay');
            this.loadHole(0);
            this.gameState = 'menu';
            this.tickerCallback = ({ deltaTime }) => this.gameLoop(deltaTime);
            this.graphics.getTicker().add(this.tickerCallback);
            this.graphics.start();
            this.sync();
        } catch (err) {
            console.error('Mini Golf init failed:', err);
        } finally {
            this.markReady();
        }
    }

    setupLights() {
        const { renderer, lights } = this.graphics;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMappingExposure = 1.02;
        lights.ambient.color.setHex(0xbfd4ff);
        lights.ambient.intensity = 1.15;
        lights.fill.intensity = 0;
        lights.rim.intensity = 0.35;
        const key = lights.key;
        key.color.setHex(0xfff0d0);
        key.intensity = 2.6;
        key.position.set(160, -80, 620);
        key.target.position.set(400, -300, 0);
        this.graphics.scene.add(key.target);
        key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048);
        key.shadow.bias = -0.0008;
        key.shadow.normalBias = 1.2;
        Object.assign(key.shadow.camera, { left: -560, right: 560, top: 460, bottom: -460, near: 50, far: 1300 });
        key.shadow.camera.updateProjectionMatrix();
    }

    // ── Building a hole ─────────────────────────────────────────────

    /** Visual ground height; the ball rides on it. */
    heightAt(x, y) {
        let h = 0;
        for (const m of this.currentHoleData.mounds) {
            const d = Math.hypot(x - m.x, y - m.y);
            const t = Math.max(0, Math.min(1, (m.r - d) / (m.r - (m.flat || 0))));
            h += Math.sign(m.force) * Math.min(24, Math.abs(m.force) * 320) * t * t * (3 - 2 * t) * (m.force < 0 ? 0.85 : 1);
        }
        return h;
    }

    disposeStage() {
        this.stage.traverse((o) => {
            o.geometry?.dispose();
            const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
            mats.forEach((m) => {
                if (m.map && !m.map.userData.shared) m.map.dispose();
                m.dispose();
            });
        });
        this.stage.clear();
    }

    mat(color, opts = {}) {
        return new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...opts });
    }

    mesh(geometry, material, x, y, z, parent = this.stage) {
        const m = new THREE.Mesh(geometry, material);
        m.position.set(x, -y, z);
        m.castShadow = true;
        m.receiveShadow = true;
        parent.add(m);
        return m;
    }

    /** Cylinder standing on the course (Three's cylinders point along Y). */
    post(rTop, rBottom, h, material, x, y, z, parent = this.stage, segments = 20) {
        const g = new THREE.CylinderGeometry(rTop, rBottom, h, segments);
        g.rotateX(Math.PI / 2);
        return this.mesh(g, material, x, y, z + h / 2, parent);
    }

    canvasTexture(w, h, draw) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        draw(c.getContext('2d'), w, h);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        return t;
    }

    random(seed) {
        let a = seed;
        return () => {
            a = (a * 16807) % 2147483647;
            return a / 2147483647;
        };
    }

    loadHole(index) {
        this.currentHole = index;
        this.currentHoleData = this.holes[index];
        const hole = this.currentHoleData;
        Object.assign(this.ball, {
            x: hole.startX, y: hole.startY, vx: 0, vy: 0, isMoving: false,
            lastX: hole.startX, lastY: hole.startY, safeX: hole.startX, safeY: hole.startY, inSand: false, lipped: false
        });
        this.strokesOnHole = 0;
        this.sinking.isActive = false;
        this.aiming.isAiming = false;
        this.message = null;
        this.particles = [];
        if (this.stage) this.buildHole();
    }

    buildHole() {
        this.disposeStage();
        const hole = this.currentHoleData;
        const theme = MG_THEMES[hole.theme];
        this.rand = this.random(991 + this.currentHole * 37);
        this.movers = [];
        this.bumperViews = new Map();
        this.spinning = [];

        const xs = hole.outline.map((p) => p[0]);
        const ys = hole.outline.map((p) => p[1]);
        this.bounds = { x1: Math.min(...xs), x2: Math.max(...xs), y1: Math.min(...ys), y2: Math.max(...ys) };
        const b = this.bounds;
        // Negative tilt looks from the player's side; the frame is then tightened
        this.graphics.framePlayfield(b.x1 - 30, b.y1 - 40, b.x2 - b.x1 + 60, b.y2 - b.y1 + 58, 0, -2.4);
        const cam = this.graphics.camera;
        cam.updateMatrixWorld();
        let reach = 0;
        hole.outline.forEach(([x, y]) => {
            const v = new THREE.Vector3(x, -y, 18).project(cam);
            reach = Math.max(reach, Math.abs(v.x), Math.abs(v.y));
        });
        const half = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * (reach / 0.9);
        cam.fov = THREE.MathUtils.radToDeg(Math.atan(half)) * 2;
        cam.updateProjectionMatrix();
        this.graphics.renderer.setClearColor(theme.sky, 1);

        this.buildGround(theme);
        this.buildGreen(hole, theme);
        this.buildWalls(hole, theme);
        this.buildWater(hole);
        this.buildCup(hole);
        this.buildParts(hole, theme);
        this.buildProps(hole, theme);
        this.buildBall();
    }

    buildGround(theme) {
        const tex = this.canvasTexture(1600, 1200, (ctx, w, h) => MG_PAINT.ground(ctx, w, h, theme.ground, this.rand));
        const ground = this.mesh(new THREE.PlaneGeometry(1600, 1200), this.mat(0xffffff, { map: tex, roughness: 0.95 }), 400, 300, -26);
        ground.castShadow = false;
        if (theme.ground === 'lava') {
            ground.material.emissive.setHex(0xffffff);
            ground.material.emissiveMap = tex;
            ground.material.emissiveIntensity = 0.55;
        }
    }

    buildGreen(hole, theme) {
        const S = 2;
        const tex = this.canvasTexture(800 * S, 600 * S, (ctx) => {
            ctx.scale(S, S);
            MG_PAINT.green(ctx, hole, theme, this.rand);
        });
        const geo = new THREE.PlaneGeometry(800, 600, 160, 120);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            pos.setZ(i, this.heightAt(pos.getX(i) + 400, 300 - pos.getY(i)));
        }
        geo.computeVertexNormals();
        const green = this.mesh(geo, this.mat(0xffffff, { map: tex, roughness: 0.92, alphaTest: 0.5 }), 400, 300, 0);
        green.castShadow = false;
    }

    wallTexture(name, spec) {
        if (!this.wallTextures[name]) {
            const t = this.canvasTexture(256, 128, (ctx, w, h) => MG_PAINT.wall(ctx, w, h, spec, this.random(7)));
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            t.userData.shared = true;
            this.wallTextures[name] = t;
        }
        return this.wallTextures[name];
    }

    buildWalls(hole, theme) {
        const side = this.mat(0xffffff, { map: this.wallTexture(hole.theme, theme.wall), roughness: 0.7 });
        const cap = this.mat(theme.trim, {
            roughness: 0.45, metalness: hole.theme === 'brass' ? 0.6 : 0.08,
            emissive: hole.theme === 'lava' ? 0xff4a10 : 0x000000, emissiveIntensity: 0.55
        });
        const half = MinigolfPhysics.GOLF.WALL_HALF;
        const outer = hole.outline.length;
        const joints = new Map();
        hole.walls.forEach(([x1, y1, x2, y2], i) => {
            const len = Math.hypot(x2 - x1, y2 - y1);
            const bottom = i < outer ? -26 : -2;
            const height = 15 - bottom;
            const geo = new THREE.BoxGeometry(len, half * 2, height);
            const uv = geo.attributes.uv;
            // Faces: 0-3 ends, 4-7 far/near sides follow; scale along the length
            for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * (len / 64), uv.getY(k) * (height / 32));
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            const rot = -Math.atan2(y2 - y1, x2 - x1);
            this.mesh(geo, side, mx, my, bottom + height / 2).rotation.z = rot;
            this.mesh(new THREE.BoxGeometry(len, half * 2 + 2, 3), cap, mx, my, 16.5).rotation.z = rot;
            [[x1, y1], [x2, y2]].forEach(([x, y]) => {
                const key = `${x},${y}`;
                if (!joints.has(key) || joints.get(key).bottom > bottom) joints.set(key, { x, y, bottom });
            });
        });
        const many = joints.size > 40;
        joints.forEach(({ x, y, bottom }) => {
            this.post(half, half, 15 - bottom, side, x, y, bottom, this.stage, 12);
            this.post(half + 1, half + 1, 3.2, cap, x, y, 15, this.stage, 12);
            if (!many) this.post(half + 2.5, half + 2.5, 3, cap, x, y, 18, this.stage, 14);
        });
        hole.islands.forEach((poly) => {
            const shape = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x, -y)));
            const tex = this.canvasTexture(1600, 1200, (ctx) => {
                ctx.scale(2, 2);
                MG_PAINT.infield(ctx, this.rand);
            });
            tex.repeat.set(1 / 800, 1 / 600);
            tex.wrapT = THREE.RepeatWrapping;
            this.mesh(new THREE.ShapeGeometry(shape), this.mat(0xffffff, { map: tex }), 0, 0, 13);
        });
    }

    buildWater(hole) {
        this.waterMats = [];
        hole.water.forEach((w) => {
            const tex = this.canvasTexture(256, 256, (ctx, a, b) => MG_PAINT.caustics(ctx, a, b, this.random(17)));
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            let geo;
            if (w.w) {
                geo = new THREE.PlaneGeometry(w.w - 6, w.h - 6);
                tex.repeat.set(w.w / 130, w.h / 130);
            } else {
                geo = new THREE.RingGeometry(w.inner ? w.inner + 3 : 0, w.r - 3, 72, 1);
                tex.repeat.set(w.r / 65, w.r / 65);
            }
            const mat = new THREE.MeshBasicMaterial({
                map: tex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false
            });
            const m = this.mesh(geo, mat, w.x, w.y, 0.6);
            m.castShadow = false;
            this.waterMats.push(mat);
        });
        hole.bridges.forEach((br) => {
            const along = br.w >= br.h;
            const plank = [this.mat(0xb07a48), this.mat(0x9a673a), this.mat(0xbf8a58)];
            const n = Math.round((along ? br.w : br.h) / 9);
            for (let i = 0; i < n; i++) {
                const o = ((i + 0.5) / n - 0.5) * (along ? br.w : br.h);
                const geo = along ? new THREE.BoxGeometry(br.w / n - 1, br.h, 2) : new THREE.BoxGeometry(br.w, br.h / n - 1, 2);
                this.mesh(geo, plank[i % 3], br.x + (along ? o : 0), br.y + (along ? 0 : o), 0.2);
            }
        });
    }

    buildCup(hole) {
        const R = MinigolfPhysics.GOLF.CUP_R;
        const z = this.heightAt(hole.holeX, hole.holeY);
        const tube = new THREE.CylinderGeometry(R, R, 24, 40, 1, true);
        tube.rotateX(Math.PI / 2);
        const inside = this.mesh(tube, this.mat(0x8b8f93, { side: THREE.BackSide, roughness: 0.4, metalness: 0.4 }), hole.holeX, hole.holeY, z - 12);
        inside.castShadow = false;
        this.mesh(new THREE.CircleGeometry(R, 40), new THREE.MeshBasicMaterial({ color: 0x050607 }), hole.holeX, hole.holeY, z - 23).castShadow = false;
        const lip = this.mesh(new THREE.RingGeometry(R - 0.6, R + 2.2, 48), new THREE.MeshBasicMaterial({ color: 0xffffff }), hole.holeX, hole.holeY, z + 0.5);
        lip.castShadow = false;

        this.flag = new THREE.Group();
        this.flag.position.set(hole.holeX, -hole.holeY, z);
        this.stage.add(this.flag);
        const pole = this.post(1.1, 1.1, 74, this.mat(0xf8f8f2, { roughness: 0.3, transparent: true }), 0, 0, -16, this.flag, 10);
        const cloth = new THREE.PlaneGeometry(30, 18, 10, 1);
        cloth.translate(16, 0, 0);
        this.cloth = this.mesh(cloth, this.mat(0xe5243f, { side: THREE.DoubleSide, roughness: 0.6, transparent: true }), 0, 0, 50, this.flag);
        this.cloth.rotation.x = 0.5;
        this.flagParts = [pole, this.cloth];
    }

    buildParts(hole, theme) {
        hole.bumpers.forEach((b) => {
            const g = new THREE.Group();
            g.position.set(b.x, -b.y, 0);
            this.stage.add(g);
            if (b.dead) {
                const stone = this.mat(0x9b9484);
                this.post(b.r, b.r + 1, 30, stone, 0, 0, 0, g);
                this.post(b.r + 3, b.r + 1, 6, stone, 0, 0, 30, g);
                this.post(0, b.r + 3, 18, this.mat(0xb3372f), 0, 0, 36, g);
                return;
            }
            const hue = [0xff3d6e, 0x35c6ff, 0xffc21a, 0x8f6bff][Math.floor(b.x + b.y) % 4];
            this.post(b.r * 0.82, b.r, 11, this.mat(0xf3f3f3, { roughness: 0.35 }), 0, 0, 0, g, 28);
            const glow = this.mat(hue, { emissive: hue, emissiveIntensity: 0.45, roughness: 0.3 });
            this.post(b.r * 1.02, b.r * 0.9, 5, glow, 0, 0, 11, g, 28);
            this.post(b.r * 0.62, b.r * 0.95, 4, this.mat(0xffffff, { roughness: 0.25 }), 0, 0, 16, g, 28);
            this.post(b.r * 0.3, b.r * 0.5, 2.5, glow, 0, 0, 20, g, 20);
            this.bumperViews.set(b, { g, glow, hit: 0 });
        });

        hole.pipes.forEach((p) => {
            const color = this.mat(p.color, { roughness: 0.28, metalness: 0.15, emissive: p.color, emissiveIntensity: 0.18 });
            const ring = (x, y, r) => {
                this.mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color: 0x08090c }), x, y, 0.8).castShadow = false;
                this.mesh(new THREE.TorusGeometry(r + 2, 3.6, 12, 36), color, x, y, 2);
            };
            ring(p.x, p.y, p.r - 1);
            ring(p.outX, p.outY, p.r - 3);
            const arrow = new THREE.Shape([[26, 0], [17, 8], [17, -8]].map(([x, y]) => new THREE.Vector2(x, y)));
            const a = this.mesh(new THREE.ShapeGeometry(arrow), new THREE.MeshBasicMaterial({ color: p.color }), p.outX, p.outY, 1.4);
            a.rotation.z = -p.outAngle;
            a.castShadow = false;
        });

        hole.boosts.forEach((b) => {
            const along = Math.abs(Math.cos(b.angle)) > 0.5 ? b.w : b.h;
            const across = Math.abs(Math.cos(b.angle)) > 0.5 ? b.h : b.w;
            for (let i = 0; i < 3; i++) {
                const s = across * 0.34;
                const shape = new THREE.Shape([[-6, -s], [4, -s], [14, 0], [4, s], [-6, s], [4, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
                const mat = new THREE.MeshBasicMaterial({ color: 0xffe14a, transparent: true });
                const o = (i - 1) * (along / 3);
                const m = this.mesh(new THREE.ShapeGeometry(shape), mat, b.x + Math.cos(b.angle) * o, b.y + Math.sin(b.angle) * o, 1);
                m.rotation.z = -b.angle;
                m.castShadow = false;
                this.spinning.push((t) => { mat.opacity = 0.3 + 0.7 * Math.max(0, Math.sin(t * 0.14 - i * 1.1)); });
            }
        });

        hole.spinners.forEach((s) => this.buildSpinner(s));
        hole.sliders.forEach((s) => this.buildSlider(s, theme));
    }

    buildSpinner(s) {
        const g = new THREE.Group();
        g.position.set(s.x, -s.y, 0);
        this.stage.add(g);
        const inner = s.inner || 0;
        const armLen = s.len - inner;
        for (let i = 0; i < s.arms; i++) {
            const arm = new THREE.Group();
            arm.rotation.z = -(i * Math.PI * 2) / s.arms;
            g.add(arm);
            const mid = inner + armLen / 2;
            if (s.look === 'sword') {
                this.mesh(new THREE.BoxGeometry(armLen, 7, 3), this.mat(0xdfe8f0, { metalness: 0.9, roughness: 0.2 }), mid, 0, 9, arm);
                this.mesh(new THREE.BoxGeometry(5, 22, 5), this.mat(0xe0b040, { metalness: 0.8, roughness: 0.3 }), inner + 4, 0, 9, arm);
            } else if (s.look === 'gear') {
                const brass = this.mat(0xd9a441, { metalness: 0.75, roughness: 0.3 });
                this.mesh(new THREE.BoxGeometry(armLen, 8, 8), brass, mid, 0, 9, arm);
                for (let k = 1; k < 5; k++) this.post(3, 3, 3, this.mat(0x7a5317, { metalness: 0.7 }), inner + (armLen * k) / 5, 0, 13, arm, 6);
            } else {
                this.mesh(new THREE.BoxGeometry(armLen, 7, 7), this.mat(0x7d5330), mid, 0, 9, arm);
                const cloth = this.mat(i % 2 ? 0xe04848 : 0xf7f1e2, { side: THREE.DoubleSide });
                this.mesh(new THREE.BoxGeometry(armLen * 0.66, 20, 1.5), cloth, inner + armLen * 0.62, 12, 13, arm);
                for (let k = 0; k < 5; k++) this.mesh(new THREE.BoxGeometry(1.8, 21, 2.4), this.mat(0x6a4526), inner + armLen * (0.34 + k * 0.145), 12, 14, arm);
            }
        }
        if (!inner) {
            const hub = s.look === 'gear' ? this.mat(0xb07d2a, { metalness: 0.75, roughness: 0.3 }) : this.mat(0xc8503c);
            this.post(13, 15, 18, hub, 0, 0, 0, g);
            this.post(4, 13, 12, this.mat(0xf2e6cc), 0, 0, 18, g);
            if (s.look === 'gear') {
                for (let k = 0; k < 12; k++) {
                    const a = (k / 12) * Math.PI * 2;
                    this.mesh(new THREE.BoxGeometry(7, 5, 10), hub, Math.cos(a) * 17, Math.sin(a) * 17, 9, g).rotation.z = -a;
                }
            }
        }
        this.movers.push((time) => { g.rotation.z = -((s.rot || 0) + s.speed * time); });
    }

    buildSlider(s, theme) {
        const g = new THREE.Group();
        this.stage.add(g);
        if (s.look === 'car' || s.look === 'truck') {
            const dir = Math.sign(s.x2 - s.x1) || 1;
            const paint = this.mat(s.look === 'truck' ? (s.w > 130 ? 0x2f7de1 : 0xe8a01c) : 0xe23b3b, { roughness: 0.3, metalness: 0.25 });
            const glass = this.mat(0x16222e, { roughness: 0.1, metalness: 0.4 });
            const tyre = this.mat(0x15171a);
            [-0.32, 0.32].forEach((fx) => [-1, 1].forEach((fy) => this.mesh(new THREE.BoxGeometry(15, 5, 10), tyre, fx * s.w, (fy * (s.h - 3)) / 2, 5, g)));
            if (s.look === 'truck') {
                this.mesh(new THREE.BoxGeometry(s.w * 0.7, s.h - 3, 26), this.mat(0xf2f4f6), -s.w * 0.14, 0, 18, g);
                for (let i = 0; i < 6; i++) this.mesh(new THREE.BoxGeometry(2, s.h - 2, 1), this.mat(0xc4cbd2), -s.w * 0.45 + i * s.w * 0.125, 0, 31.5, g);
                this.mesh(new THREE.BoxGeometry(s.w * 0.24, s.h - 2, 20), paint, s.w * 0.36, 0, 14, g);
                this.mesh(new THREE.BoxGeometry(6, s.h - 8, 9), glass, s.w * 0.45, 0, 20, g);
            } else {
                this.mesh(new THREE.BoxGeometry(s.w - 2, s.h - 4, 12), paint, 0, 0, 10, g);
                this.mesh(new THREE.BoxGeometry(s.w * 0.5, s.h - 9, 9), glass, -2, 0, 20, g);
                this.mesh(new THREE.BoxGeometry(s.w * 0.4, s.h - 11, 2), paint, -2, 0, 25, g);
            }
            [-0.3, 0.3].forEach((fy) => {
                this.mesh(new THREE.BoxGeometry(2, 6, 4), new THREE.MeshBasicMaterial({ color: 0xfff3b0 }), s.w / 2, fy * s.h, 10, g);
                this.mesh(new THREE.BoxGeometry(2, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2a2a }), -s.w / 2, fy * s.h, 10, g);
            });
            g.scale.x = dir;
        } else if (s.look === 'gate') {
            const iron = this.mat(0x4a4f57, { metalness: 0.7, roughness: 0.4 });
            const n = Math.round(s.h / 10);
            for (let i = 0; i <= n; i++) this.post(2.6, 2.6, 26, iron, 0, (i / n - 0.5) * (s.h - 6), 0, g, 8);
            [6, 20].forEach((z) => this.mesh(new THREE.BoxGeometry(s.w * 0.5, s.h, 4), iron, 0, 0, z, g));
        } else {
            this.mesh(new THREE.BoxGeometry(s.w, s.h, 18), this.mat(0xffffff, { map: this.wallTexture('hazard', { base: '#f4c21d', dark: '#20242a', light: '#ffe27a', kind: 'stripes' }) }), 0, 0, 9, g);
            this.mesh(new THREE.BoxGeometry(s.w - 6, s.h - 6, 4), this.mat(theme.trim), 0, 0, 20, g);
        }
        this.movers.push((time) => {
            const p = MinigolfPhysics.sliderPos(s, time);
            g.position.set(p.x, -p.y, 0);
        });
    }

    buildProps(hole, theme) {
        const b = this.bounds;
        const inside = (x, y) => {
            let r = false;
            const poly = hole.outline;
            for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
                const [xi, yi] = poly[i];
                const [xj, yj] = poly[j];
                if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) r = !r;
            }
            return r;
        };
        const clear = (x, y, gap) => !inside(x, y) && hole.outline.every(([x1, y1], i) => {
            const [x2, y2] = hole.outline[(i + 1) % hole.outline.length];
            const l = (x2 - x1) ** 2 + (y2 - y1) ** 2 || 1;
            const t = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / l));
            return Math.hypot(x - x1 - (x2 - x1) * t, y - y1 - (y2 - y1) * t) > gap;
        });
        const placed = [];
        for (let tries = 0; tries < 900 && placed.length < 46; tries++) {
            const x = b.x1 - 170 + this.rand() * (b.x2 - b.x1 + 340);
            const y = b.y1 - 110 + this.rand() * (b.y2 - b.y1 + 220);
            const kind = theme.props[Math.floor(this.rand() * theme.props.length)];
            const gap = kind === 'block' ? 52 : 34;
            if (!clear(x, y, gap) || placed.some((p) => Math.hypot(p.x - x, p.y - y) < gap + 4)) continue;
            placed.push({ x, y });
            this.buildProp(kind, x, y, 0.8 + this.rand() * 0.5);
        }
    }

    buildProp(kind, x, y, k) {
        const g = new THREE.Group();
        g.position.set(x, -y, -26);
        g.scale.setScalar(k);
        g.rotation.z = this.rand() * Math.PI * 2;
        this.stage.add(g);
        const flat = (color, o = {}) => this.mat(color, { flatShading: true, ...o });
        const blob = (r, color, px, py, pz) => this.mesh(new THREE.IcosahedronGeometry(r, 1), flat(color), px, py, pz, g);
        const r = this.rand;
        switch (kind) {
            case 'tree':
                this.post(4, 5, 22, flat(0x6b4526), 0, 0, 0, g, 7);
                blob(18, 0x2f8a3c, 0, 0, 30);
                blob(13, 0x3fa04a, 10, 6, 34);
                blob(12, 0x54b557, -8, -7, 40);
                break;
            case 'pine':
                this.post(3, 4, 12, flat(0x5b3a20), 0, 0, 0, g, 7);
                [[20, 10], [15, 24], [10, 37]].forEach(([rad, z], i) => this.post(1, rad, 20, flat([0x1f6b3a, 0x27794a, 0x33915a][i]), 0, 0, z, g, 9));
                break;
            case 'bush':
                blob(11, 0x3c9445, 0, 0, 6);
                blob(9, 0x55ad55, 10, 4, 6);
                blob(8, 0x2e7e3b, -7, 8, 5);
                break;
            case 'flowers':
                for (let i = 0; i < 7; i++) {
                    const c = [0xff6b8b, 0xffd23f, 0xffffff, 0xb77bff][Math.floor(r() * 4)];
                    const px = (r() - 0.5) * 36;
                    const py = (r() - 0.5) * 36;
                    this.post(0.8, 0.8, 7, flat(0x3c8c3c), px, py, 0, g, 5);
                    this.post(4, 2.5, 2, flat(c), px, py, 7, g, 6);
                    this.post(1.6, 1.6, 2.6, flat(0xffb300), px, py, 7.4, g, 6);
                }
                break;
            case 'rock':
                this.mesh(new THREE.DodecahedronGeometry(14, 0), flat(0x8b9298), 0, 0, 5, g).scale.set(1.2, 0.9, 0.8);
                this.mesh(new THREE.DodecahedronGeometry(8, 0), flat(0x737a80), 14, 6, 3, g);
                break;
            case 'reeds':
                for (let i = 0; i < 9; i++) {
                    const s = this.post(0.8, 1.6, 22 + r() * 16, flat(0x5c9a4a), (r() - 0.5) * 22, (r() - 0.5) * 22, 0, g, 5);
                    s.rotation.y = (r() - 0.5) * 0.4;
                }
                break;
            case 'lily':
                for (let i = 0; i < 3; i++) {
                    const px = (r() - 0.5) * 44;
                    const py = (r() - 0.5) * 44;
                    this.mesh(new THREE.CircleGeometry(10, 20, 0.3, 5.7), flat(0x3f9a56), px, py, 1.5, g);
                    if (i === 0) this.post(5, 1, 6, flat(0xffa9cf), px, py, 1.5, g, 8);
                }
                break;
            case 'lolly': {
                this.post(1.8, 1.8, 34, this.mat(0xffffff), 0, 0, 0, g, 8);
                const swirl = this.canvasTexture(128, 128, (ctx, w) => MG_PAINT.swirl(ctx, w, ['#ff3d7f', '#35c6ff', '#ffb01f'][Math.floor(r() * 3)]));
                this.mesh(new THREE.CylinderGeometry(17, 17, 6, 32).rotateX(Math.PI / 2), this.mat(0xffffff, { map: swirl, roughness: 0.2 }), 0, 0, 38, g).rotation.x = 0.35;
                break;
            }
            case 'gumdrop': {
                const c = [0xff5b8d, 0x5bd1ff, 0xffd23f, 0x9d7bff, 0x6fe08a][Math.floor(r() * 5)];
                this.mesh(new THREE.SphereGeometry(13, 20, 12), this.mat(c, { roughness: 0.25, emissive: c, emissiveIntensity: 0.12 }), 0, 0, 4, g).scale.z = 1.3;
                break;
            }
            case 'spike':
                this.post(1, 13, 44, flat(0x3a2c2a), 0, 0, 0, g, 6);
                this.post(1, 8, 24, flat(0x54403b), 13, 5, 0, g, 6);
                break;
            case 'ember':
                this.mesh(new THREE.DodecahedronGeometry(9, 0), flat(0xff6a1a, { emissive: 0xff4a00, emissiveIntensity: 1.1 }), 0, 0, 3, g);
                break;
            case 'gear': {
                const rad = 14 + r() * 14;
                const m = this.mat([0xc08c34, 0x8f6a2c, 0xa8a095][Math.floor(r() * 3)], { metalness: 0.75, roughness: 0.35 });
                this.post(rad, rad, 8, m, 0, 0, 0, g, 28);
                for (let i = 0; i < 12; i++) {
                    const a = (i / 12) * Math.PI * 2;
                    this.mesh(new THREE.BoxGeometry(8, 6, 8), m, Math.cos(a) * (rad + 3), Math.sin(a) * (rad + 3), 4, g).rotation.z = -a;
                }
                this.post(rad * 0.35, rad * 0.35, 12, this.mat(0x3c2a14, { metalness: 0.5 }), 0, 0, 0, g);
                const dir = r() > 0.5 ? 1 : -1;
                this.spinning.push((t) => { g.rotation.z = t * 0.008 * dir; });
                break;
            }
            case 'bolt':
                this.post(8, 8, 8, this.mat(0x9aa3ab, { metalness: 0.8, roughness: 0.3 }), 0, 0, 0, g, 6);
                this.post(4, 4, 18, this.mat(0xb9c1c8, { metalness: 0.8, roughness: 0.3 }), 0, 0, 8, g, 12);
                break;
            case 'turret':
                this.post(13, 15, 46, flat(0x99917f), 0, 0, 0, g, 14);
                this.post(17, 14, 8, flat(0xb0a896), 0, 0, 46, g, 14);
                this.post(0, 18, 26, flat(0x2f5aa8), 0, 0, 54, g, 14);
                break;
            case 'barrel':
                this.post(9, 8, 20, flat(0x8a5a2e), 0, 0, 0, g, 12);
                [4, 14].forEach((z) => this.post(9.6, 9.6, 2, this.mat(0x4d5257, { metalness: 0.6 }), 0, 0, z, g, 12));
                break;
            case 'block': {
                g.rotation.z = 0;
                const h = 34 + r() * 50;
                const tex = this.canvasTexture(64, 64, (ctx) => MG_PAINT.windows(ctx, r));
                const wall = this.mat([0xb8c4cf, 0xd8b48a, 0x9fb0a4][Math.floor(r() * 3)], { map: tex });
                this.mesh(new THREE.BoxGeometry(48, 44, h), wall, 0, 0, h / 2, g);
                this.mesh(new THREE.BoxGeometry(50, 46, 3), this.mat(0x59626b), 0, 0, h, g);
                this.mesh(new THREE.BoxGeometry(12, 10, 7), this.mat(0x8a939b), 8, 6, h + 4, g);
                break;
            }
            case 'cone':
                this.mesh(new THREE.BoxGeometry(16, 16, 2), this.mat(0xe8621a), 0, 0, 1, g);
                this.post(1.5, 6, 20, this.mat(0xff7a22), 0, 0, 2, g, 16);
                this.post(3.4, 4.6, 5, this.mat(0xffffff), 0, 0, 9, g, 16);
                break;
        }
    }

    buildBall() {
        const R = this.ball.radius;
        const bump = this.canvasTexture(256, 128, (ctx, w, h) => {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = '#c4c4bd';
            for (let y = 6; y < h; y += 13) {
                for (let x = (y % 26 < 13 ? 0 : 7); x < w; x += 14) {
                    ctx.beginPath();
                    ctx.arc(x, y, 4, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            ctx.fillStyle = '#e5243f';
            ctx.fillRect(0, h / 2 - 3, w, 6);
        });
        this.ballMesh = this.mesh(new THREE.SphereGeometry(R, 32, 20), this.mat(0xffffff, { map: bump, roughness: 0.25 }), 0, 0, R);
        this.halo = this.mesh(new THREE.RingGeometry(R + 4, R + 6.5, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }), 0, 0, 1.2);
        this.halo.castShadow = false;

        this.aimGroup = new THREE.Group();
        this.stage.add(this.aimGroup);
        this.aimDots = Array.from({ length: 14 }, (_, i) => {
            const d = this.mesh(new THREE.CircleGeometry(3.6 - i * 0.1, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }), 0, 0, 0, this.aimGroup);
            d.castShadow = false;
            return d;
        });
        this.sparks = Array.from({ length: 60 }, () => {
            const s = this.mesh(new THREE.SphereGeometry(2.2, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 0, 0);
            s.castShadow = false;
            s.visible = false;
            return s;
        });
    }

    burst(x, y, color, count, speed = 2.4, z = 6) {
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const v = speed * (0.4 + Math.random() * 0.8);
            this.particles.push({
                x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1.5 + Math.random() * speed,
                life: 26 + Math.random() * 18, color: Array.isArray(color) ? color[i % color.length] : color
            });
        }
        if (this.particles.length > 60) this.particles.splice(0, this.particles.length - 60);
    }

    // ── Update ──────────────────────────────────────────────────────

    gameLoop(deltaFrames) {
        if (this.isDestroyed) return;
        this.frameDebt = Math.min((this.frameDebt || 0) + deltaFrames, 4);
        while (this.frameDebt >= 1) {
            this.frameDebt -= 1;
            this.step();
        }
        this.sync();
    }

    step() {
        if (this.gameState === 'paused') return;
        this.time++;
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.z = Math.max(1, p.z + p.vz);
            p.vz -= 0.2;
            if (--p.life <= 0) this.particles.splice(i, 1);
        }
        if (this.message && --this.message.life <= 0) this.message = null;

        if (this.gameState === 'holeDone') {
            this.sinking.t = Math.min(1, this.sinking.t + 0.055);
            if (--this.holeDoneTimer <= 0) this.nextHole();
            return;
        }
        if (this.gameState !== 'playing') return;

        const ball = this.ball;
        const px = ball.x;
        const py = ball.y;
        const events = MinigolfPhysics.tick(ball, this.currentHoleData, this.time);
        this.rollBall(ball.x - px, ball.y - py);
        events.forEach((e) => this.onBallEvent(e));
    }

    rollBall(dx, dy) {
        const d = Math.hypot(dx, dy);
        if (d < 0.01 || d > 30 || !this.ballMesh) return;
        // Axis is perpendicular to travel in the course plane (Y is flipped)
        const axis = new THREE.Vector3(dy / d, dx / d, 0);
        this.ballMesh.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, d / this.ball.radius));
    }

    say(text, tone) {
        this.message = { text, tone, life: 75 };
    }

    onBallEvent(e) {
        switch (e.type) {
            case 'sink':
                this.finishHole();
                break;
            case 'bounce':
                if (e.power > 1) this.sfx('bounce');
                break;
            case 'bumper': {
                this.sfx('bounce');
                const v = this.bumperViews.get(e.bumper);
                if (v) v.hit = 1;
                this.burst(e.x, e.y, [0xffffff, 0xffd23f], 8, 2.2, 14);
                break;
            }
            case 'sand':
                this.sfx('sand');
                this.burst(e.x, e.y, [0xe9d39a, 0xcdb377], 12, 1.4);
                break;
            case 'water':
                this.sfx('water');
                this.strokesOnHole++;
                this.score++;
                this.burst(e.x, e.y, [0xffffff, 0x8fe0ff], 22, 2);
                this.say('SPLASH! +1', 'bad');
                break;
            case 'lip':
                this.say('TOO FAST!', 'bad');
                break;
            case 'pipe':
                this.sfx('bounce');
                this.burst(e.to.x, e.to.y, 0xffffff, 8, 1.6);
                break;
            case 'boost':
                this.burst(e.x, e.y, 0xffe14a, 10, 2);
                break;
        }
    }

    finishHole() {
        const hole = this.currentHoleData;
        this.sinking = { isActive: true, t: 0, fromX: this.ball.x, fromY: this.ball.y };
        this.card[this.currentHole] = this.strokesOnHole;
        this.gameState = 'holeDone';
        this.holeDoneTimer = 190;
        this.sfx('sink');
        this.burst(hole.holeX, hole.holeY, [0xffd23f, 0xff5b8d, 0x5bd1ff, 0xffffff, 0x6fe08a], 46, 3.4, this.heightAt(hole.holeX, hole.holeY) + 8);
    }

    resultName() {
        const s = this.strokesOnHole;
        const d = s - this.currentHoleData.par;
        if (s === 1) return 'HOLE IN ONE!';
        if (d <= -2) return 'EAGLE!';
        if (d === -1) return 'BIRDIE!';
        if (d === 0) return 'PAR';
        if (d === 1) return 'BOGEY';
        if (d === 2) return 'DOUBLE BOGEY';
        return `+${d}`;
    }

    togglePause() {
        if (this.gameState === 'playing') this.gameState = 'paused';
        else if (this.gameState === 'paused') this.gameState = 'playing';
    }

    startGame() {
        this.score = 0;
        this.card = [];
        this.loadHole(0);
        this.gameState = 'playing';
        this.sfx('start');
    }

    nextHole() {
        if (this.currentHole + 1 >= this.holes.length) {
            this.gameOver();
            return;
        }
        this.loadHole(this.currentHole + 1);
        this.gameState = 'playing';
    }

    gameOver() {
        this.gameState = 'gameOver';
        if (typeof audioManager !== 'undefined') audioManager.playSfx('gameOver');
        // Fewest strokes wins, so the shared "higher is better" check is bypassed
        if (!highScoreManager.scores['minigolf']) highScoreManager.scores['minigolf'] = [];
        const best = highScoreManager.scores['minigolf'];
        const worst = best.length ? Math.max(...best.map((s) => s.score)) : Infinity;
        if (best.length < 10 || this.score < worst) highScoreManager.requestNameEntry('minigolf', this.score);
    }

    // ── Input ───────────────────────────────────────────────────────

    inputBlocked() {
        return arcadeDialogOpen() || document.getElementById('game-canvas') !== this.canvas;
    }

    setupInput() {
        this.keydownHandler = (e) => {
            if (this.inputBlocked()) return;
            if (e.code === 'Space' || e.code === 'Enter') {
                e.preventDefault();
                if (this.gameState === 'menu' || this.gameState === 'gameOver') this.startGame();
                else if (this.gameState === 'holeDone') this.nextHole();
                else if (this.gameState === 'paused') this.gameState = 'playing';
                return;
            }
            if (e.code === 'KeyP') {
                this.togglePause();
                return;
            }
            const digit = /^Digit(\d)$/.exec(e.code);
            if (digit && this.gameState !== 'menu') {
                // Practice shortcut: 1-0 opens holes 1-10, Shift+1-8 opens 11-18
                const n = Number(digit[1]);
                const target = e.shiftKey ? n + 9 : (n + 9) % 10;
                if (target >= 0 && target < this.holes.length) {
                    this.score = 0;
                    this.card = [];
                    this.loadHole(target);
                    this.gameState = 'playing';
                }
            }
        };
        this.pointerDownHandler = (e) => {
            if (this.inputBlocked()) return;
            if (this.gameState === 'menu' || this.gameState === 'gameOver') {
                this.startGame();
                return;
            }
            if (this.gameState === 'holeDone') {
                if (this.sinking.t >= 1) this.nextHole();
                return;
            }
            if (this.gameState === 'paused') {
                this.togglePause();
                return;
            }
            if (this.gameState !== 'playing' || this.ball.isMoving) return;
            const p = this.graphics.screenToPlayfield(e.clientX, e.clientY);
            const grab = this.ball.radius + (isTouchPlay() ? 42 : 20);
            if (!p || Math.hypot(p.x - this.ball.x, p.y - this.ball.y) > grab) return;
            e.preventDefault();
            this.aiming = { isAiming: true, currentX: p.x, currentY: p.y };
        };
        this.pointerMoveHandler = (e) => {
            if (!this.aiming.isAiming) return;
            const p = this.graphics.screenToPlayfield(e.clientX, e.clientY);
            if (p) Object.assign(this.aiming, { currentX: p.x, currentY: p.y });
        };
        this.pointerUpHandler = (e) => {
            if (!this.aiming.isAiming) return;
            this.pointerMoveHandler(e);
            const shot = this.currentShot();
            this.aiming.isAiming = false;
            if (!shot || this.ball.isMoving || this.gameState !== 'playing') return;
            MinigolfPhysics.shoot(this.ball, shot.angle, shot.power);
            this.strokesOnHole++;
            this.score++;
            this.sfx('putt');
        };
        document.addEventListener('keydown', this.keydownHandler);
        this.canvas.addEventListener('pointerdown', this.pointerDownHandler);
        window.addEventListener('pointermove', this.pointerMoveHandler);
        window.addEventListener('pointerup', this.pointerUpHandler);
        this.canvas.style.touchAction = 'none';
    }

    currentShot() {
        const dx = this.ball.x - this.aiming.currentX;
        const dy = this.ball.y - this.aiming.currentY;
        const d = Math.hypot(dx, dy);
        if (d < 12) return null;
        const max = MinigolfPhysics.GOLF.MAX_POWER;
        return { angle: Math.atan2(dy, dx), power: Math.min(max, 1 + ((d - 12) / 190) * (max - 1)) };
    }

    // ── Rendering ───────────────────────────────────────────────────

    sync() {
        if (!this.ballMesh || this.isDestroyed) return;
        const ball = this.ball;
        const hole = this.currentHoleData;
        const R = ball.radius;
        const t = this.time;

        if (this.sinking.isActive) {
            const k = this.sinking.t;
            const slide = Math.min(1, k * 2.4);
            const x = this.sinking.fromX + (hole.holeX - this.sinking.fromX) * slide;
            const y = this.sinking.fromY + (hole.holeY - this.sinking.fromY) * slide;
            const drop = Math.max(0, (k - 0.15) / 0.85);
            this.ballMesh.position.set(x, -y, this.heightAt(hole.holeX, hole.holeY) + R - drop * drop * 23);
        } else {
            this.ballMesh.position.set(ball.x, -ball.y, this.heightAt(ball.x, ball.y) + R);
        }

        const canShoot = this.gameState === 'playing' && !ball.isMoving;
        this.halo.visible = canShoot;
        if (canShoot) {
            this.halo.position.set(ball.x, -ball.y, this.heightAt(ball.x, ball.y) + 1.4);
            this.halo.scale.setScalar(1 + 0.12 * Math.sin(t * 0.09));
            this.halo.material.opacity = this.aiming.isAiming ? 0.25 : 0.7;
        }

        const shot = this.aiming.isAiming && canShoot ? this.currentShot() : null;
        this.aimGroup.visible = !!shot;
        if (shot) {
            const f = shot.power / MinigolfPhysics.GOLF.MAX_POWER;
            const color = new THREE.Color().setHSL(0.36 * (1 - f), 0.95, 0.55);
            const reach = 30 + f * 170;
            this.aimDots.forEach((d, i) => {
                const o = 16 + (i / (this.aimDots.length - 1)) * reach;
                const x = ball.x + Math.cos(shot.angle) * o;
                const y = ball.y + Math.sin(shot.angle) * o;
                d.position.set(x, -y, this.heightAt(x, y) + 2);
                d.material.color.copy(color);
                d.material.opacity = 1 - i * 0.045;
            });
        }

        this.movers.forEach((fn) => fn(t));
        this.spinning.forEach((fn) => fn(t));
        this.waterMats.forEach((m) => {
            m.map.offset.set(t * 0.0007, Math.sin(t * 0.008) * 0.04);
        });
        this.bumperViews.forEach((v) => {
            v.hit = Math.max(0, v.hit - 0.06);
            v.g.scale.setScalar(1 + v.hit * 0.2);
            v.glow.emissiveIntensity = 0.45 + v.hit * 2;
        });

        const cloth = this.cloth.geometry.attributes.position;
        for (let i = 0; i < cloth.count; i++) {
            const x = cloth.getX(i);
            cloth.setZ(i, Math.sin(x * 0.28 - t * 0.12) * x * 0.09);
        }
        cloth.needsUpdate = true;
        const near = Math.hypot(ball.x - hole.holeX, ball.y - hole.holeY) < 46 || this.sinking.isActive;
        this.flagParts.forEach((m) => { m.material.opacity += ((near ? 0.12 : 1) - m.material.opacity) * 0.15; });

        this.sparks.forEach((s, i) => {
            const p = this.particles[i];
            s.visible = !!p;
            if (!p) return;
            s.position.set(p.x, -p.y, p.z);
            s.material.color.setHex(p.color);
            s.scale.setScalar(Math.min(1, p.life / 14));
        });

        this.syncOverlay();
    }

    holeIcon(i, cls = '') {
        const h = this.holes[i];
        const theme = MG_THEMES[h.theme];
        const poly = (pts) => pts.map((p) => p.join(',')).join(' ');
        return `<svg viewBox="50 40 700 520" class="${cls}">
            <polygon points="${poly(h.outline)}" fill="${theme.turf[0]}" stroke="${theme.wall.kind === 'stripes' ? theme.wall.dark : theme.wall.light}" stroke-width="22" stroke-linejoin="round"/>
            ${h.water.map((w) => (w.w
                ? `<rect x="${w.x - w.w / 2}" y="${w.y - w.h / 2}" width="${w.w}" height="${w.h}" fill="#3aa7dd"/>`
                : `<circle cx="${w.x}" cy="${w.y}" r="${(w.r + (w.inner || 0)) / 2}" fill="${w.inner ? 'none' : '#3aa7dd'}" stroke="#3aa7dd" stroke-width="${w.inner ? w.r - w.inner : 0}"/>`)).join('')}
            ${h.sand.map((s) => `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="#ecd596"/>`).join('')}
            ${h.bumpers.map((b) => `<circle cx="${b.x}" cy="${b.y}" r="${b.r}" fill="#ff5b8d"/>`).join('')}
            ${h.innerWalls.map((l) => `<polyline points="${poly(l)}" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round"/>`).join('')}
            <circle cx="${h.startX}" cy="${h.startY}" r="17" fill="#fff"/>
            <circle cx="${h.holeX}" cy="${h.holeY}" r="20" fill="#111"/>
            <path d="M${h.holeX} ${h.holeY} v-90 l60 24 l-60 24" fill="#ff2e4c" stroke="#fff" stroke-width="8"/>
        </svg>`;
    }

    syncOverlay() {
        const o = this.overlay;
        const s = this.gameState;
        const hole = this.currentHoleData;
        const playing = s === 'playing' || s === 'paused' || s === 'holeDone';
        const over = Math.max(0, this.strokesOnHole - hole.par);
        const balls = Array.from({ length: Math.max(hole.par, Math.min(this.strokesOnHole, 10)) }, (_, i) =>
            `<i class="${i < this.strokesOnHole ? (i >= hole.par ? 'over' : 'used') : ''}"></i>`).join('');
        o.set('hud', playing ? `
            <div class="mg-flag"><b>${this.currentHole + 1}</b></div>
            <div><h3>${hole.name}</h3><div class="mg-balls" title="Strokes against par">${balls}${over ? `<em>+${over}</em>` : ''}</div></div>` : '', playing ? 'mg-hud' : '');
        o.set('msg', this.message && playing ? this.message.text : '', this.message && playing ? 'mg-msg' : '');

        let card = '';
        if (s === 'holeDone' && this.sinking.t >= 0.9) {
            const d = this.strokesOnHole - hole.par;
            card = `<div class="mg-card ${d < 0 ? 'great' : d === 0 ? 'good' : 'meh'}">
                <h2>${this.resultName()}</h2>
                <div class="mg-row">${this.card.map((n, i) => `<span class="${n < this.holes[i].par ? 'great' : n === this.holes[i].par ? 'good' : 'meh'}">${n}</span>`).join('')}</div>
            </div>`;
        } else if (s === 'paused') {
            card = '<div class="mg-card good"><h2>PAUSED</h2></div>';
        } else if (s === 'menu') {
            card = `<div class="mg-menu"><h1>MINI <span>GOLF</span></h1>
                <div class="mg-course">${this.holes.map((_, i) => `<div>${this.holeIcon(i)}<b>${i + 1}</b></div>`).join('')}</div>
                <div class="go-start">${startLabel()}</div></div>`;
        } else if (s === 'gameOver') {
            const par = this.holes.reduce((n, h) => n + h.par, 0);
            card = `<div class="mg-menu"><h1>${this.score} <span>${this.score <= par ? `${par - this.score} UNDER` : `${this.score - par} OVER`}</span></h1>
                <div class="mg-course">${this.holes.map((h, i) => `<div>${this.holeIcon(i)}<b class="${(this.card[i] ?? 99) < h.par ? 'great' : this.card[i] === h.par ? 'good' : 'meh'}">${this.card[i] ?? '-'}</b></div>`).join('')}</div>
                <div class="go-start">${startLabel('again')}</div></div>`;
        }
        o.set('card', card, card ? 'go-center' : '');
        this.updateStatsPanel();
    }

    updateStatsPanel() {
        const el = document.getElementById('game-stats-panel')?.querySelector('.stats-content');
        const key = `${this.currentHole}|${this.strokesOnHole}|${this.score}`;
        if (!el || (key === this._statsKey && el.childElementCount)) return;
        this._statsKey = key;
        const row = (l, v) => `<div class="stat-item"><div class="stat-label">${l}</div><div class="stat-value">${v}</div></div>`;
        el.innerHTML = row('Hole', `${this.currentHole + 1}/${this.holes.length}`) + row('Par', this.currentHoleData.par) +
            row('Strokes', this.strokesOnHole) + row('Total', this.score);
    }

    drawPreview() {
        const ctx = this.ctx;
        const w = this.width;
        const h = this.height;
        ctx.fillStyle = '#2f8a45';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#111';
        ctx.beginPath();
        ctx.arc(w - 30, h / 2, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(30, h / 2, 6, 0, Math.PI * 2);
        ctx.fill();
    }

    cleanup() {
        this.isDestroyed = true;
        document.removeEventListener('keydown', this.keydownHandler);
        this.canvas.removeEventListener('pointerdown', this.pointerDownHandler);
        window.removeEventListener('pointermove', this.pointerMoveHandler);
        window.removeEventListener('pointerup', this.pointerUpHandler);
        this.overlay?.destroy();
        this.graphics?.getTicker?.().remove(this.tickerCallback);
        if (this.stage) this.disposeStage();
        this.graphics?.stop?.();
        this.graphics?.destroy?.();
    }
}

/** Canvas painting for course surfaces. */
const MG_PAINT = {
    path(ctx, pts) {
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
    },

    speckle(ctx, n, w, h, colors, rand, size = 2) {
        for (let i = 0; i < n; i++) {
            ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
            const s = size * (0.4 + rand());
            ctx.fillRect(rand() * w, rand() * h, s, s);
        }
    },

    blob(ctx, x, y, r, rand, wobble = 0.12) {
        const n = 14;
        const pts = Array.from({ length: n }, (_, i) => {
            const a = (i / n) * Math.PI * 2;
            const k = r * (1 - wobble / 2 + rand() * wobble);
            return [x + Math.cos(a) * k, y + Math.sin(a) * k];
        });
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
            const [x1, y1] = pts[i];
            const [x2, y2] = pts[(i + 1) % n];
            if (i === 0) ctx.moveTo((x1 + pts[n - 1][0]) / 2, (y1 + pts[n - 1][1]) / 2);
            ctx.quadraticCurveTo(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2);
        }
        ctx.closePath();
    },

    green(ctx, hole, theme, rand) {
        const road = hole.theme === 'road';
        ctx.save();
        this.path(ctx, hole.outline);
        ctx.clip();
        ctx.fillStyle = theme.turf[0];
        ctx.fillRect(0, 0, 800, 600);

        if (!road) {
            // Mown stripes on the diagonal
            ctx.save();
            ctx.translate(400, 300);
            ctx.rotate(-0.42);
            ctx.fillStyle = theme.turf[1];
            for (let x = -600; x < 600; x += 56) ctx.fillRect(x, -600, 28, 1200);
            ctx.restore();
        }
        for (let i = 0; i < (road ? 9000 : 26000); i++) {
            const x = rand() * 800;
            const y = rand() * 600;
            ctx.strokeStyle = theme.blade[rand() > 0.55 ? 1 : 0];
            ctx.globalAlpha = 0.16 + rand() * 0.22;
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + (rand() - 0.5) * 2, y - (road ? 0.8 : 2 + rand() * 2.5));
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
        if (hole.theme === 'lava') this.cracks(ctx, 800, 600, rand, 9, 'rgba(255,110,30,0.5)');
        if (road) this.lanes(ctx, hole);

        hole.slopes.forEach((s) => {
            const ang = Math.atan2(s.ay || 0, s.ax || 0);
            const reach = (Math.abs(Math.cos(ang)) * s.w + Math.abs(Math.sin(ang)) * s.h) / 2;
            const g = ctx.createLinearGradient(s.x - Math.cos(ang) * reach, s.y - Math.sin(ang) * reach, s.x + Math.cos(ang) * reach, s.y + Math.sin(ang) * reach);
            g.addColorStop(0, 'rgba(255,255,220,0.36)');
            g.addColorStop(1, 'rgba(0,25,20,0.42)');
            ctx.fillStyle = g;
            ctx.fillRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h);
            ctx.strokeStyle = 'rgba(255,255,255,0.5)';
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            for (let x = s.x - s.w / 2 + 34; x < s.x + s.w / 2 - 10; x += 64) {
                for (let y = s.y - s.h / 2 + 30; y < s.y + s.h / 2 - 10; y += 56) {
                    ctx.save();
                    ctx.translate(x, y);
                    ctx.rotate(ang);
                    ctx.beginPath();
                    ctx.moveTo(-5, -9);
                    ctx.lineTo(5, 0);
                    ctx.lineTo(-5, 9);
                    ctx.stroke();
                    ctx.restore();
                }
            }
        });

        hole.mounds.forEach((m) => {
            const hill = m.force > 0;
            for (let i = 1; i <= 6; i++) {
                ctx.strokeStyle = hill ? 'rgba(255,240,190,0.2)' : 'rgba(0,25,40,0.24)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(m.x, m.y, (m.flat || 0) + ((m.r - (m.flat || 0)) * i) / 6, 0, Math.PI * 2);
                ctx.stroke();
            }
            if (hole.theme === 'lava') {
                const g = ctx.createRadialGradient(m.x, m.y, m.flat, m.x, m.y, m.r);
                g.addColorStop(0, 'rgba(70,40,34,0.95)');
                g.addColorStop(0.75, 'rgba(88,58,46,0.8)');
                g.addColorStop(1, 'rgba(88,58,46,0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
                ctx.fill();
                for (let i = 0; i < 11; i++) {
                    let a = (i / 11) * Math.PI * 2 + rand() * 0.3;
                    let d = m.flat;
                    const len = m.flat + (m.r - m.flat) * (0.45 + rand() * 0.5);
                    ctx.beginPath();
                    ctx.moveTo(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d);
                    while (d < len) {
                        d += 7;
                        a += (rand() - 0.5) * 0.14;
                        ctx.lineTo(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d);
                    }
                    ctx.strokeStyle = 'rgba(255,90,10,0.85)';
                    ctx.lineWidth = 5;
                    ctx.stroke();
                    ctx.strokeStyle = '#ffd75e';
                    ctx.lineWidth = 2;
                    ctx.stroke();
                }
            }
        });

        hole.sand.forEach((s) => {
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.5)';
            ctx.shadowBlur = 8;
            this.blob(ctx, s.x, s.y, s.r + 3, rand);
            ctx.fillStyle = '#b99a5c';
            ctx.fill();
            ctx.restore();
            ctx.save();
            this.blob(ctx, s.x + 1, s.y + 2, s.r - 1, rand, 0.06);
            ctx.clip();
            const g = ctx.createRadialGradient(s.x - s.r * 0.3, s.y - s.r * 0.3, 2, s.x, s.y, s.r);
            g.addColorStop(0, '#f8e8b8');
            g.addColorStop(1, '#dcc07c');
            ctx.fillStyle = g;
            ctx.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
            ctx.strokeStyle = 'rgba(160,125,65,0.35)';
            ctx.lineWidth = 1.2;
            for (let r = 5; r < s.r * 1.6; r += 5) {
                ctx.beginPath();
                ctx.arc(s.x - s.r * 0.5, s.y + s.r * 0.4, r, 0, Math.PI * 2);
                ctx.stroke();
            }
            for (let i = 0; i < 160; i++) {
                ctx.fillStyle = rand() > 0.5 ? 'rgba(255,250,220,0.8)' : 'rgba(150,115,60,0.5)';
                ctx.fillRect(s.x + (rand() - 0.5) * s.r * 2, s.y + (rand() - 0.5) * s.r * 2, 1.1, 1.1);
            }
            ctx.restore();
        });

        hole.water.forEach((w) => {
            const shape = (grow) => {
                ctx.beginPath();
                if (w.w) ctx.rect(w.x - w.w / 2 - grow, w.y - w.h / 2 - grow, w.w + grow * 2, w.h + grow * 2);
                else {
                    ctx.arc(w.x, w.y, w.r + grow, 0, Math.PI * 2);
                    if (w.inner) ctx.arc(w.x, w.y, w.inner - grow, 0, Math.PI * 2, true);
                }
            };
            shape(4);
            ctx.fillStyle = '#cfc6ae';
            ctx.fill();
            shape(1);
            ctx.fillStyle = '#7d7664';
            ctx.fill();
            ctx.save();
            shape(-2);
            ctx.clip();
            ctx.fillStyle = '#1b7fb3';
            ctx.fillRect(0, 0, 800, 600);
            shape(-2);
            ctx.strokeStyle = 'rgba(120,225,245,0.55)';
            ctx.lineWidth = 18;
            ctx.stroke();
            ctx.strokeStyle = 'rgba(5,40,70,0.5)';
            ctx.lineWidth = 6;
            ctx.stroke();
            ctx.restore();
        });

        hole.boosts.forEach((b) => {
            ctx.fillStyle = '#23272f';
            ctx.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
            ctx.strokeStyle = '#ffe14a';
            ctx.lineWidth = 3;
            ctx.strokeRect(b.x - b.w / 2 + 2, b.y - b.h / 2 + 2, b.w - 4, b.h - 4);
        });

        // Tee mat
        ctx.save();
        ctx.translate(hole.startX, hole.startY);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(-20, -18, 44, 40);
        ctx.fillStyle = '#1d5b3a';
        ctx.fillRect(-22, -20, 44, 40);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 2;
        ctx.strokeRect(-19, -17, 38, 34);
        ctx.restore();

        // Contact shade along every wall
        ctx.lineJoin = 'round';
        for (let i = 5; i > 0; i--) {
            ctx.strokeStyle = 'rgba(0,18,10,0.11)';
            ctx.lineWidth = 12 + i * 5;
            hole.walls.forEach(([x1, y1, x2, y2]) => {
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
            });
        }
        ctx.restore();

        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(hole.holeX, hole.holeY, MinigolfPhysics.GOLF.CUP_R, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
    },

    lanes(ctx, hole) {
        ctx.lineWidth = 3;
        if (hole.sliders.length) {
            [367, 277, 455, 187].forEach((y, i) => {
                ctx.strokeStyle = i < 2 ? 'rgba(255,214,60,0.9)' : 'rgba(255,255,255,0.8)';
                ctx.setLineDash(i < 2 ? [22, 16] : []);
                ctx.beginPath();
                ctx.moveTo(170, y);
                ctx.lineTo(630, y);
                ctx.stroke();
            });
            ctx.setLineDash([]);
            ctx.fillStyle = '#4b9c52';
            ctx.fillRect(170, 60, 460, 122);
            ctx.fillRect(170, 460, 460, 80);
        } else {
            ctx.strokeStyle = 'rgba(255,255,255,0.75)';
            ctx.setLineDash([26, 20]);
            ctx.strokeRect(160, 136, 480, 330);
            ctx.setLineDash([]);
            for (let r = 0; r < 2; r++) {
                for (let c = 0; c < 9; c++) {
                    ctx.fillStyle = (r + c) % 2 ? '#fff' : '#15171a';
                    ctx.fillRect(86 + c * 17, 330 + r * 14, 17, 14);
                }
            }
        }
    },

    cracks(ctx, w, h, rand, n, color) {
        for (let i = 0; i < n; i++) {
            let x = rand() * w;
            let y = rand() * h;
            let a = rand() * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(x, y);
            for (let k = 0; k < 16; k++) {
                a += (rand() - 0.5) * 1.1;
                x += Math.cos(a) * 14;
                y += Math.sin(a) * 14;
                ctx.lineTo(x, y);
            }
            ctx.strokeStyle = color;
            ctx.lineWidth = 2.4;
            ctx.stroke();
        }
    },

    ground(ctx, w, h, kind, rand) {
        const fill = (c) => {
            ctx.fillStyle = c;
            ctx.fillRect(0, 0, w, h);
        };
        const cells = (size, colors, gap) => {
            for (let y = 0; y < h; y += size) {
                for (let x = (y / size) % 2 ? -size / 2 : 0; x < w; x += size) {
                    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
                    ctx.beginPath();
                    ctx.roundRect(x + gap / 2, y + gap / 2, size - gap, size - gap, size * 0.22);
                    ctx.fill();
                    ctx.fillStyle = 'rgba(255,255,255,0.1)';
                    ctx.fillRect(x + gap, y + gap, size - gap * 2, 2);
                }
            }
        };
        if (kind === 'meadow') {
            fill('#3a7d3c');
            for (let i = 0; i < 160; i++) {
                ctx.fillStyle = rand() > 0.5 ? 'rgba(90,160,70,0.25)' : 'rgba(25,70,35,0.25)';
                this.blob(ctx, rand() * w, rand() * h, 30 + rand() * 70, rand, 0.4);
                ctx.fill();
            }
            for (let i = 0; i < 22000; i++) {
                const x = rand() * w;
                const y = rand() * h;
                ctx.strokeStyle = ['#2c6a30', '#5aa04e', '#79bb5e'][Math.floor(rand() * 3)];
                ctx.globalAlpha = 0.5;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x + (rand() - 0.5) * 4, y - 3 - rand() * 5);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
            this.speckle(ctx, 500, w, h, ['#fff', '#ffe36b', '#ff9fc0'], rand, 3);
        } else if (kind === 'sea') {
            const g = ctx.createRadialGradient(w / 2, h / 2, 200, w / 2, h / 2, 800);
            g.addColorStop(0, '#3ab4c4');
            g.addColorStop(1, '#136a92');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
            for (let i = 0; i < 900; i++) {
                const x = rand() * w;
                const y = rand() * h;
                const l = 10 + rand() * 26;
                ctx.strokeStyle = rand() > 0.4 ? 'rgba(210,250,255,0.34)' : 'rgba(5,60,95,0.3)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.quadraticCurveTo(x + l / 2, y - 6, x + l, y);
                ctx.stroke();
            }
        } else if (kind === 'candy') {
            fill('#f79cc4');
            for (let i = 0; i < 26; i++) {
                const x = rand() * w;
                const y = rand() * h;
                ctx.strokeStyle = 'rgba(255,255,255,0.45)';
                ctx.lineWidth = 9;
                ctx.beginPath();
                for (let a = 0; a < 14; a += 0.25) ctx.lineTo(x + Math.cos(a) * a * 5, y + Math.sin(a) * a * 5);
                ctx.stroke();
            }
            for (let i = 0; i < 900; i++) {
                ctx.save();
                ctx.translate(rand() * w, rand() * h);
                ctx.rotate(rand() * 6);
                ctx.fillStyle = ['#ff3d7f', '#35c6ff', '#ffd23f', '#7be08a', '#fff'][Math.floor(rand() * 5)];
                ctx.fillRect(-6, -2, 12, 4);
                ctx.restore();
            }
        } else if (kind === 'lava') {
            fill('#ff7a1c');
            for (let i = 0; i < 260; i++) {
                ctx.fillStyle = rand() > 0.5 ? 'rgba(255,205,70,0.6)' : 'rgba(225,50,10,0.5)';
                this.blob(ctx, rand() * w, rand() * h, 12 + rand() * 34, rand, 0.5);
                ctx.fill();
            }
            for (let y = 0; y < h + 60; y += 58) {
                for (let x = 0; x < w + 60; x += 62) {
                    ctx.fillStyle = ['#2b1f1d', '#362724', '#221817'][Math.floor(rand() * 3)];
                    this.blob(ctx, x + (rand() - 0.5) * 22, y + (rand() - 0.5) * 22, 29 + rand() * 9, rand, 0.4);
                    ctx.fill();
                }
            }
        } else if (kind === 'workshop') {
            for (let y = 0; y < h; y += 40) {
                for (let x = -((y * 7) % 260); x < w; x += 260) {
                    ctx.fillStyle = ['#5d3f26', '#6a482c', '#533720'][Math.floor(rand() * 3)];
                    ctx.fillRect(x + 1, y + 1, 258, 38);
                    ctx.strokeStyle = 'rgba(30,16,6,0.35)';
                    for (let k = 0; k < 5; k++) {
                        const gy = y + 6 + rand() * 28;
                        ctx.beginPath();
                        ctx.moveTo(x + 4, gy);
                        ctx.bezierCurveTo(x + 80, gy - 5, x + 170, gy + 5, x + 254, gy);
                        ctx.stroke();
                    }
                }
            }
        } else if (kind === 'cobble') {
            fill('#3c3a33');
            cells(34, ['#77725f', '#857f6d', '#6a6656', '#8f8a78'], 5);
            this.speckle(ctx, 3000, w, h, ['rgba(80,120,60,0.5)', 'rgba(0,0,0,0.2)'], rand, 4);
        } else {
            fill('#59626b');
            cells(50, ['#9aa3aa', '#a5adb4', '#919aa1'], 3);
            this.speckle(ctx, 3000, w, h, ['rgba(0,0,0,0.15)', 'rgba(255,255,255,0.2)'], rand, 2);
        }
    },

    wall(ctx, w, h, spec, rand) {
        ctx.fillStyle = spec.dark;
        ctx.fillRect(0, 0, w, h);
        if (spec.kind === 'bricks') {
            for (let r = 0; r < 4; r++) {
                for (let c = -1; c < 4; c++) {
                    ctx.globalAlpha = 1;
                    ctx.fillStyle = spec.base;
                    const x = c * 64 + (r % 2 ? 32 : 0) + 2;
                    ctx.fillRect(x, r * 32 + 2, 60, 28);
                    ctx.globalAlpha = 0.12 + rand() * 0.3;
                    ctx.fillStyle = rand() > 0.5 ? spec.light : spec.dark;
                    ctx.fillRect(x, r * 32 + 2, 60, 28);
                    ctx.globalAlpha = 0.6;
                    ctx.fillStyle = spec.light;
                    ctx.fillRect(x, r * 32 + 2, 60, 3);
                }
            }
        } else if (spec.kind === 'stripes') {
            ctx.fillStyle = spec.base;
            for (let x = -h; x < w + h; x += 64) {
                ctx.beginPath();
                ctx.moveTo(x, h);
                ctx.lineTo(x + 32, h);
                ctx.lineTo(x + 32 + h, 0);
                ctx.lineTo(x + h, 0);
                ctx.fill();
            }
        } else {
            for (let r = 0; r < 4; r++) {
                ctx.fillStyle = spec.base;
                ctx.fillRect(0, r * 32 + 1, w, 30);
                for (let k = 0; k < 12; k++) {
                    ctx.strokeStyle = rand() > 0.5 ? spec.dark : spec.light;
                    ctx.globalAlpha = 0.35;
                    const y = r * 32 + 3 + rand() * 26;
                    ctx.beginPath();
                    ctx.moveTo(0, y);
                    ctx.bezierCurveTo(w * 0.3, y - 3, w * 0.6, y + 3, w, y);
                    ctx.stroke();
                }
                ctx.globalAlpha = 1;
            }
        }
        ctx.globalAlpha = 1;
    },

    caustics(ctx, w, h, rand) {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 46; i++) {
            const x = rand() * w;
            const y = rand() * h;
            const r = 14 + rand() * 22;
            ctx.strokeStyle = `rgba(120,215,240,${0.25 + rand() * 0.35})`;
            ctx.lineWidth = 1.5 + rand() * 2.5;
            for (const ox of [-w, 0, w]) {
                for (const oy of [-h, 0, h]) {
                    ctx.beginPath();
                    ctx.ellipse(x + ox, y + oy, r, r * 0.7, i, 0, Math.PI * 2);
                    ctx.stroke();
                }
            }
        }
    },

    infield(ctx, rand) {
        ctx.fillStyle = '#4a9b4c';
        ctx.fillRect(0, 0, 800, 600);
        this.speckle(ctx, 9000, 800, 600, ['#3b8540', '#66b45f', '#2f7437'], rand, 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 4;
        ctx.strokeRect(262, 212, 306, 176);
        ctx.fillStyle = '#fff';
        ctx.font = '900 54px "Arial Black", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SPEEDWAY', 415, 320, 280);
    },

    swirl(ctx, w, color) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w, w);
        ctx.strokeStyle = color;
        ctx.lineWidth = 9;
        ctx.beginPath();
        for (let a = 0; a < 26; a += 0.15) ctx.lineTo(w / 2 + Math.cos(a) * a * 2.7, w / 2 + Math.sin(a) * a * 2.7);
        ctx.stroke();
    },

    windows(ctx, rand) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, 64, 64);
        for (let y = 5; y < 60; y += 14) {
            for (let x = 5; x < 60; x += 14) {
                ctx.fillStyle = rand() > 0.6 ? '#ffe9a0' : '#3b5468';
                ctx.fillRect(x, y, 8, 9);
            }
        }
    }
};

function initMinigolf() {
    const canvas = document.getElementById('minigolf-preview');
    if (canvas) new MinigolfGame(canvas);
}
