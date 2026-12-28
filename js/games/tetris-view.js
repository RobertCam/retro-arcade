/**
 * Everything Tetra Stack draws: the machine around the well, the blocks, the
 * sky behind it, effects and the picture HUD. The rules live in tetris.js.
 * One unit is one cell, y is up, and the well is centred on the origin.
 */
const TS_WORLDS = [
    { name: 'Horizon', top: 0x04041a, mid: 0x2a1580, glow: 0x2f8bff, ray: 0xff5a28, grid: 0x2f9bff, metal: 0x8ea4e0 },
    { name: 'Ember', top: 0x140308, mid: 0x7a1c14, glow: 0xff7a22, ray: 0xffd046, grid: 0xff6a2a, metal: 0xd08a70 },
    { name: 'Reef', top: 0x02121a, mid: 0x0a5a68, glow: 0x22e6c8, ray: 0x4a8cff, grid: 0x20d8c0, metal: 0x74b8bc },
    { name: 'Orchid', top: 0x12041e, mid: 0x6a1a80, glow: 0xff4ad0, ray: 0x7a5cff, grid: 0xe04aff, metal: 0xb486d8 },
    { name: 'Aurora', top: 0x020e14, mid: 0x145a3a, glow: 0x5cff8a, ray: 0x3ad0ff, grid: 0x4aff9a, metal: 0x7cc09c },
    { name: 'Eclipse', top: 0x060608, mid: 0x3a3448, glow: 0xffe2a8, ray: 0xff4a5a, grid: 0xd8c8ff, metal: 0xa8a8bc }
];

const TS_COLORS = { I: 0x18c8f0, O: 0xffb80c, T: 0xa032e8, S: 0x22b43c, Z: 0xe0261e, J: 0x2458e8, L: 0xff6a10 };

/** A raised mark on every block, so pieces differ by shape as well as colour. */
const TS_MARKS = {
    I: (c) => { c.fillRect(56, 26, 16, 76); },
    O: (c) => { c.strokeRect(42, 42, 44, 44); },
    T: (c) => { c.moveTo(64, 34); c.lineTo(96, 90); c.lineTo(32, 90); c.closePath(); c.stroke(); },
    S: (c) => { c.moveTo(36, 78); c.lineTo(64, 46); c.lineTo(92, 78); c.stroke(); },
    Z: (c) => { c.moveTo(38, 40); c.lineTo(90, 40); c.lineTo(38, 88); c.lineTo(90, 88); c.stroke(); },
    J: (c) => { c.arc(64, 64, 25, 0, 7); c.stroke(); },
    L: (c) => { c.moveTo(64, 32); c.lineTo(96, 64); c.lineTo(64, 96); c.lineTo(32, 64); c.closePath(); c.stroke(); }
};

class TetraView {
    constructor(game) {
        this.game = game;
        this.graphics = game.graphics;
        this.t = 0;
        this.kick = 0;
        this.chips = [];
        this.drops = new Array(game.rows).fill(0);
        this.shown = null;
        this.flash = new Map();
        this.wave = 0;
        this.worldIndex = -1;
        this.tmp = new THREE.Object3D();
        this.tint = new THREE.Color();

        const fx = this.graphics.getScreenEffects();
        if (fx) {
            fx.crtScanlineIntensity = 0.01;
            fx.crtCurvature = 0;
            fx.crtVignetteIntensity = 0.25;
        }
        ThreeKit.addBloom(this.graphics, 0.45, 0.5, 1);
        this.root = new THREE.Group();
        this.graphics.scene.add(this.root);
        this.setupLights();
        this.buildSky();
        this.buildShards();
        this.buildBlocks();
        this.well = new THREE.Group();
        this.root.add(this.well);
        this.buildMachine();
        this.sparks = new SoftParticles(this.root, 900, true);
        this.art = this.takePortraits();
        this.buildTitle();
        this.overlay = new GameOverlay(game.canvas, 'tetra-overlay');
        document.getElementById('game-stats-panel')?.classList.add('gone');
        this.setWorld(0, true);
    }

    setupLights() {
        const { lights, renderer, scene } = this.graphics;
        renderer.toneMappingExposure = 1.1;
        lights.ambient.color.setHex(0x8c9cd8);
        lights.ambient.intensity = 0.8;
        lights.fill.intensity = 0;
        lights.key.color.setHex(0xfff2e0);
        lights.key.intensity = 2.6;
        lights.key.position.set(-9, 15, 22);
        lights.key.target.position.set(0, 0, 0);
        lights.rim.position.set(14, 4, 8);
        lights.rim.intensity = 1.1;
        ThreeKit.setupShadows(this.graphics, lights.key, 14, 2048);
        lights.key.shadow.camera.near = 2;
        lights.key.shadow.camera.far = 60;
        lights.key.shadow.normalBias = 0.03;
        lights.key.shadow.camera.updateProjectionMatrix();
        scene.environment = ThreeKit.studioEnvironment(renderer, 0x1a2040, [
            [8, 5, -5, 7, 6, 2.6, 0xfff0dc], [4, 10, 9, 1, 3, 1.6, 0x7fb4ff], [12, 2, 0, -7, 6, 1, 0xff9a6a]
        ]);
        scene.environmentIntensity = 0.6;
        this.burstLight = new THREE.PointLight(0xffffff, 0, 16, 1.4);
        scene.add(this.burstLight);
    }

    // ── Scenery ─────────────────────────────────────────────────────

    buildSky() {
        const c = () => ({ value: new THREE.Color() });
        this.sky = new THREE.Mesh(new THREE.PlaneGeometry(96, 66), new THREE.ShaderMaterial({
            depthWrite: false,
            uniforms: { uTime: { value: 0 }, uPulse: { value: 0 }, uTop: c(), uMid: c(), uGlow: c(), uRay: c(), uGrid: c() },
            vertexShader: 'varying vec2 vP; void main() { vP = position.xy / 20.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `
                varying vec2 vP; uniform float uTime, uPulse; uniform vec3 uTop, uMid, uGlow, uRay, uGrid;
                float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
                float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
                    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
                float fbm(vec2 p) { return n(p) * 0.5 + n(p * 2.1 + 3.0) * 0.28 + n(p * 4.3 + 9.0) * 0.15 + n(p * 9.0) * 0.07; }
                void main() {
                    vec2 d = vP - vec2(0.0, -0.42);
                    float r = length(d);
                    vec3 c;
                    if (d.y > 0.0) {
                        c = mix(uMid * 0.75, uTop, smoothstep(0.0, 1.15, d.y));
                        float cloud = fbm(vP * 2.4 + vec2(uTime * 0.02, -uTime * 0.012));
                        c += mix(uGlow, uRay, n(vP * 1.3 + 5.0)) * pow(cloud, 3.0) * 1.1;
                        // Beams thrown out of the horizon, as on the cabinet art
                        float a = atan(d.y, d.x);
                        float beam = pow(n(vec2(a * 6.0 + 2.0, uTime * 0.12)), 4.0) * smoothstep(1.9, 0.1, r);
                        c += mix(uGlow, uRay, step(0.5, n(vec2(a * 2.6 + 8.0, 1.0)))) * beam * (0.9 + uPulse);
                        vec2 cell = floor(vP * 34.0);
                        float star = step(0.965, h(cell)) * smoothstep(0.32, 0.0, length(fract(vP * 34.0) - 0.5));
                        c += star * (0.4 + 0.6 * sin(uTime * 2.0 + h(cell + 3.0) * 40.0)) * smoothstep(0.05, 0.5, d.y);
                    } else {
                        float z = 0.26 / max(-d.y, 0.003);
                        float x = d.x * z * 5.0;
                        float w = 0.035 + z * 0.018;
                        float g = max(smoothstep(w, 0.0, abs(fract(x) - 0.5)), smoothstep(w * 1.4, 0.0, abs(fract(z * 2.4 + uTime * 0.35) - 0.5)));
                        c = uTop * 0.7 + uMid * 0.18;
                        c += uGrid * g * exp(-z * 0.16) * (0.75 + uPulse);
                    }
                    c += uGlow * 0.035 / (r + 0.05) * (1.0 + uPulse);
                    c += uGlow * smoothstep(0.05, 0.0, abs(d.y)) * 0.55;
                    gl_FragColor = vec4(c, 1.0);
                }`
        }));
        this.sky.position.set(0, 0, -26);
        this.root.add(this.sky);
    }

    /** Broken crystal drifting up either side of the machine. */
    buildShards() {
        const rand = ThreeKit.random(41);
        const geo = new THREE.OctahedronGeometry(1, 0);
        this.shardMat = new THREE.MeshStandardMaterial({ color: 0x8fb4ff, roughness: 0.12, metalness: 0.35, flatShading: true, emissive: 0x2040a0, emissiveIntensity: 0.4 });
        this.shards = Array.from({ length: 54 }, () => ({
            side: rand() < 0.5 ? -1 : 1, x: 8 + rand() * 13, y: rand() * 34, z: -16 + rand() * 13,
            s: 0.12 + rand() * rand() * 0.75, v: 0.15 + rand() * 0.45, a: rand() * 6, spin: (rand() - 0.5) * 0.9
        }));
        this.shardMesh = new THREE.InstancedMesh(geo, this.shardMat, this.shards.length);
        this.shardMesh.frustumCulled = false;
        this.root.add(this.shardMesh);
    }

    buildBlocks() {
        const r = 0.09;
        const e = 0.4;
        const s = new THREE.Shape();
        s.moveTo(-e + r, -e);
        s.lineTo(e - r, -e); s.quadraticCurveTo(e, -e, e, -e + r);
        s.lineTo(e, e - r); s.quadraticCurveTo(e, e, e - r, e);
        s.lineTo(-e + r, e); s.quadraticCurveTo(-e, e, -e, e - r);
        s.lineTo(-e, -e + r); s.quadraticCurveTo(-e, -e, -e + r, -e);
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.62, bevelEnabled: true, bevelSize: 0.075, bevelThickness: 0.1, bevelSegments: 3, curveSegments: 4 });
        g.translate(0, 0, -0.31);
        const p = g.attributes.position;
        const uv = g.attributes.uv;
        for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + 0.5, p.getY(i) + 0.5);
        this.blockGeo = g;
        this.blockMats = {};
        this.blocks = {};
        Object.keys(TS_COLORS).forEach((type) => {
            const face = ThreeKit.canvasTexture(128, 128, (c) => {
                c.fillStyle = '#ffffff';
                c.fillRect(0, 0, 128, 128);
                const sheen = c.createLinearGradient(0, 14, 0, 114);
                sheen.addColorStop(0, '#f2f2f2');
                sheen.addColorStop(1, '#a4a4a4');
                c.fillStyle = sheen;
                c.fillRect(17, 17, 94, 94);
                c.strokeStyle = 'rgba(0,0,0,0.35)';
                c.lineWidth = 3;
                c.strokeRect(18, 18, 92, 92);
                [[24, 24], [104, 24], [24, 104], [104, 104]].forEach(([x, y]) => { c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); });
                c.strokeStyle = '#ffffff';
                c.fillStyle = '#ffffff';
                c.lineWidth = 11;
                c.lineJoin = 'round';
                c.lineCap = 'round';
                c.beginPath();
                TS_MARKS[type](c);
            });
            const glow = ThreeKit.canvasTexture(128, 128, (c) => {
                c.fillStyle = '#000000';
                c.fillRect(0, 0, 128, 128);
                c.strokeStyle = '#ffffff';
                c.fillStyle = '#ffffff';
                c.lineWidth = 9;
                c.lineJoin = 'round';
                c.beginPath();
                TS_MARKS[type](c);
            });
            const mat = new THREE.MeshStandardMaterial({ color: TS_COLORS[type], map: face, emissive: TS_COLORS[type], emissiveMap: glow, emissiveIntensity: 0.9, roughness: 0.26, metalness: 0.12 });
            const mesh = new THREE.InstancedMesh(g, mat, 220);
            mesh.setColorAt(0, new THREE.Color(1, 1, 1));
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.frustumCulled = false;
            this.blockMats[type] = mat;
            this.blocks[type] = mesh;
            this.root.add(mesh);
        });

        const edge = ThreeKit.canvasTexture(128, 128, (c) => {
            c.clearRect(0, 0, 128, 128);
            c.fillStyle = 'rgba(255,255,255,0.16)';
            c.fillRect(10, 10, 108, 108);
            c.strokeStyle = '#ffffff';
            c.lineWidth = 8;
            c.strokeRect(10, 10, 108, 108);
        });
        this.ghost = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: edge, transparent: true, opacity: 0.75, depthWrite: false }), 4);
        this.ghost.frustumCulled = false;
        this.root.add(this.ghost);

        this.chipMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.2 }), 260);
        this.chipMesh.setColorAt(0, new THREE.Color(1, 1, 1));
        this.chipMesh.frustumCulled = false;
        this.root.add(this.chipMesh);
    }

    /** The press that holds the well: columns, pipes, bolts, vents and lamps. */
    buildMachine() {
        const k = new ModelKit('y');
        const steel = 0xd8dcea;
        const dark = 0x4a4e60;
        [-1, 1].forEach((s) => {
            k.box(1.1, 21.6, 1.5, 0x9aa0b4, s * 5.72, 0, 0);
            k.box(0.5, 21.6, 0.3, steel, s * 5.72, 0, 0.82);
            k.box(0.16, 21, 1.1, dark, s * 5.1, 0, 0.1);
            for (let i = 0; i < 11; i++) {
                const y = -10 + i * 2;
                k.cyl(0.11, 0.11, 0.12, steel, s * 6.1, y, 0.8, { rx: Math.PI / 2, seg: 6 });
                k.cyl(0.11, 0.11, 0.12, steel, s * 5.34, y, 0.8, { rx: Math.PI / 2, seg: 6 });
                if (i % 2) k.box(1.24, 0.34, 1.62, dark, s * 5.72, y + 1, 0);
            }
            // Coolant pipes running up the outside
            [[6.75, 0.24, 0xc88a4a], [7.35, 0.17, 0x8e94a8]].forEach(([x, r, color], j) => {
                k.cyl(r, r, 19 - j * 3, color, s * x, -0.6, -0.2, { seg: 14 });
                for (let i = 0; i < 5; i++) k.cyl(r * 1.45, r * 1.45, 0.34, dark, s * x, -8 + i * 3.6, -0.2, { seg: 14 });
                k.ball(r * 1.3, color, s * x, 8.9 - j * 1.5, -0.2);
                k.cyl(r, r, x - 6, color, s * (x + 6) / 2, 8.9 - j * 1.5, -0.2, { rz: Math.PI / 2, seg: 14 });
            });
            // Piston heads
            k.cyl(0.75, 0.85, 0.7, 0x9aa0b4, s * 5.72, 11.1, 0, { seg: 20 });
            k.cyl(0.42, 0.42, 1, steel, s * 5.72, 11.7, 0, { seg: 20 });
        });
        k.box(12.6, 0.9, 1.9, 0x9aa0b4, 0, -10.62, 0);
        k.box(14.6, 0.8, 2.6, dark, 0, -11.4, 0);
        for (let i = 0; i < 17; i++) k.box(0.3, 0.42, 0.1, 0x20222c, -4.8 + i * 0.6, -10.62, 0.98);
        for (let i = 0; i < 12; i++) k.cyl(0.13, 0.13, 0.14, steel, -6.6 + i * 1.2, -11.4, 1.32, { rx: Math.PI / 2, seg: 6 });
        this.frameMat = ModelKit.material({ roughness: 0.4, metalness: 0.35 });
        const frame = new THREE.Mesh(k.geometry({ shade: 0.15 }), this.frameMat);
        frame.castShadow = true;
        frame.receiveShadow = true;
        this.well.add(frame);

        const back = ThreeKit.canvasTexture(512, 1024, (c, w, h) => {
            const g = c.createLinearGradient(0, 0, 0, h);
            g.addColorStop(0, '#141a34');
            g.addColorStop(1, '#090c1c');
            c.fillStyle = g;
            c.fillRect(0, 0, w, h);
            const u = w / 10;
            for (let y = 0; y < 20; y++) {
                for (let x = 0; x < 10; x++) {
                    c.fillStyle = (x + y) % 2 ? 'rgba(140,170,255,0.035)' : 'rgba(0,0,0,0.16)';
                    c.fillRect(x * u + 2, y * u + 2, u - 4, u - 4);
                }
            }
            c.strokeStyle = 'rgba(130,165,255,0.2)';
            c.lineWidth = 1.5;
            for (let x = 0; x <= 10; x++) { c.beginPath(); c.moveTo(x * u, 0); c.lineTo(x * u, h); c.stroke(); }
            for (let y = 0; y <= 20; y++) { c.beginPath(); c.moveTo(0, y * u); c.lineTo(w, y * u); c.stroke(); }
        });
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(10, 20), new THREE.MeshStandardMaterial({ map: back, roughness: 0.4, metalness: 0.3 }));
        plate.position.z = -0.5;
        plate.receiveShadow = true;
        this.well.add(plate);

        // Neon tubes along the inner edge
        this.neon = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
        [[-5.04, 0, 0.09, 20.2], [5.04, 0, 0.09, 20.2], [0, -10.06, 10.2, 0.09]].forEach(([x, y, w, h]) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), this.neon);
            m.position.set(x, y, 0.62);
            this.well.add(m);
        });

        // Ten lamps: one lights for every line towards the next level
        this.lamps = [];
        for (let i = 0; i < 10; i++) {
            const y = -9 + i * 2;
            [-1, 1].forEach((s) => {
                const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshBasicMaterial({ color: 0x222630, toneMapped: false }));
                m.position.set(s * 5.72, y, 1);
                this.well.add(m);
                (this.lamps[i] = this.lamps[i] || []).push(m);
            });
        }
    }

    pieceModel(type) {
        const g = new THREE.Group();
        const shape = this.game.getPieceShape(type, 0);
        const cells = [];
        shape.forEach((row, y) => row.forEach((on, x) => { if (on) cells.push([x, -y]); }));
        const cx = cells.reduce((n, c) => n + c[0], 0) / 4;
        const cy = cells.reduce((n, c) => n + c[1], 0) / 4;
        cells.forEach(([x, y]) => {
            const m = new THREE.Mesh(this.blockGeo, this.blockMats[type]);
            m.position.set(x - cx, y - cy, 0);
            m.castShadow = true;
            g.add(m);
        });
        return g;
    }

    takePortraits() {
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x0c1230);
        scene.environment = this.graphics.scene.environment;
        const key = new THREE.DirectionalLight(0xfff2e0, 3);
        key.position.set(-4, 6, 8);
        scene.add(key, new THREE.AmbientLight(0x9ab0ff, 1.2));
        const camera = new THREE.PerspectiveCamera(26, 4 / 3, 0.1, 60);
        camera.position.set(2.6, 2.2, 10);
        camera.lookAt(0, 0, 0);
        const art = {};
        Object.keys(TS_COLORS).forEach((type) => {
            const m = this.pieceModel(type);
            scene.add(m);
            art[type] = ThreeKit.snapshot(this.graphics, scene, camera, 220);
            scene.remove(m);
        });
        return art;
    }

    /** Title scene: pieces hurled out of the horizon. */
    buildTitle() {
        this.title = new THREE.Group();
        this.root.add(this.title);
        const spots = [['Z', -9.5, 4.5, 4], ['L', 9.5, 5, 3], ['J', -10.5, -3.5, 6], ['S', 10.5, -2.5, 5], ['T', -4.6, -7.4, 8], ['O', 5.4, -7.6, 7], ['I', 0, 9.4, -2]];
        this.tumblers = spots.map(([type, x, y, z], i) => {
            const m = this.pieceModel(type);
            m.scale.setScalar(1.5);
            this.title.add(m);
            return { m, x, y, z, i };
        });
    }

    setWorld(index, now = false) {
        if (index === this.worldIndex) return;
        this.worldIndex = index;
        const w = TS_WORLDS[index];
        this.target = { uTop: new THREE.Color(w.top), uMid: new THREE.Color(w.mid), uGlow: new THREE.Color(w.glow), uRay: new THREE.Color(w.ray), uGrid: new THREE.Color(w.grid), metal: new THREE.Color(w.metal) };
        if (now) this.blendWorld(1);
    }

    blendWorld(k) {
        const u = this.sky.material.uniforms;
        ['uTop', 'uMid', 'uGlow', 'uRay', 'uGrid'].forEach((n) => u[n].value.lerp(this.target[n], k));
        this.frameMat.color.lerp(this.target.metal, k);
        this.shardMat.color.copy(u.uGlow.value).lerp(this.tint.setHex(0xffffff), 0.45);
        this.shardMat.emissive.copy(u.uGlow.value).multiplyScalar(0.5);
        this.graphics.lights.rim.color.copy(u.uGlow.value);
    }

    // ── Events from the rules ───────────────────────────────────────

    at(col, row) {
        return [col - 4.5, 9.5 - row];
    }

    reset() {
        this.drops.fill(0);
        this.flash.clear();
        this.chips = [];
        this.shown = null;
        this.wave = 0;
    }

    /** Streaks left behind by a hard drop. */
    slam(cells, distance) {
        if (distance < 1) return;
        const c = this.tint.setHex(TS_COLORS[this.game.currentPiece]);
        cells.forEach(([col, row]) => {
            const [x, y] = this.at(col, row);
            for (let i = 0; i < Math.min(16, distance * 2); i++) {
                this.sparks.add({ x: x + (Math.random() - 0.5) * 0.7, y: y + Math.random() * distance, z: 0.5, vy: 0.03, life: 200 + Math.random() * 200, ramp: [[c.r, c.g, c.b, 0.6, 0.5], [c.r, c.g, c.b, 0, 0.12]] });
            }
        });
        this.kick = Math.min(0.5, 0.12 + distance * 0.02);
    }

    lock(cells) {
        this.shown = null;
        cells.forEach(([col, row]) => {
            this.flash.set(`${col},${row}`, 1);
            const [x, y] = this.at(col, row);
            for (let i = 0; i < 3; i++) this.sparks.add({ x: x + (Math.random() - 0.5), y: y - 0.45, z: 0.5, vx: (Math.random() - 0.5) * 0.09, vy: 0.03 + Math.random() * 0.05, gravity: 0.004, life: 380, ramp: [[1, 0.9, 0.7, 0.9, 0.2], [1, 0.4, 0.1, 0, 0.05]] });
        });
    }

    clear(rows, data) {
        this.flash.clear();
        this.banner = { text: ['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'TETRA!'][data.count], score: data.score, count: data.count, life: 1100 };
        this.wave = 0.35 + data.count * 0.25;
        this.kick = 0.12 + data.count * 0.12;
        const mid = rows.reduce((a, b) => a + b, 0) / rows.length;
        this.burstLight.position.set(0, this.at(0, mid)[1], 3);
        this.burstLight.color.copy(this.target.uGlow);
        this.burstLight.intensity = 60 + data.count * 50;
        rows.forEach((row) => {
            for (let col = 0; col < 10; col++) {
                const type = this.game.board[row][col];
                if (!type) continue;
                const [x, y] = this.at(col, row);
                const c = new THREE.Color(TS_COLORS[type]);
                for (let i = 0; i < 3 + data.count; i++) {
                    if (this.chips.length < 260) this.chips.push({ x: x + (Math.random() - 0.5) * 0.8, y: y + (Math.random() - 0.5) * 0.8, z: 0.4, vx: (Math.random() - 0.5) * 0.22 + x * 0.012, vy: 0.05 + Math.random() * 0.2, vz: 0.05 + Math.random() * 0.2, a: Math.random() * 6, s: 0.5 + Math.random(), wait: Math.abs(x) * 28, life: 1300, c });
                }
                for (let i = 0; i < 5; i++) this.sparks.add({ x, y, z: 0.6, vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.2, vz: Math.random() * 0.12, life: 500 + Math.random() * 300, ramp: [[1, 1, 1, 1, 0.5], [c.r, c.g, c.b, 0.8, 0.3], [c.r, c.g, c.b, 0, 0.08]] });
            }
        });
    }

    /** Rows above a cleared line slide down instead of jumping. */
    collapse(rows) {
        const gone = new Set(rows);
        const next = new Array(this.game.rows).fill(0);
        let fall = 0;
        for (let row = this.game.rows - 1; row >= 0; row--) {
            if (gone.has(row)) fall++;
            else next[row + fall] = this.drops[row] + fall;
        }
        this.drops = next;
    }

    levelUp() {
        this.wave = 1.6;
        this.notice = { life: 1500, level: this.game.level };
    }

    // ── Per frame ───────────────────────────────────────────────────

    put(mesh, i, x, y, z, s, color, rot = 0) {
        const o = this.tmp;
        o.position.set(x, y, z);
        o.rotation.set(rot, rot * 0.7, rot * 0.4);
        o.scale.setScalar(s);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        if (color) mesh.setColorAt(i, color);
    }

    update(ms) {
        const g = this.game;
        const paused = g.gameState === 'paused';
        const dt = paused ? 0 : ms;
        this.t += dt;
        const t = this.t / 1000;
        const menu = g.gameState === 'menu';
        this.well.visible = !menu;
        this.title.visible = menu;

        this.setWorld(Math.floor((g.level - 1) / 2) % TS_WORLDS.length);
        this.blendWorld(Math.min(1, dt / 500));
        const u = this.sky.material.uniforms;
        u.uTime.value = t;
        this.wave *= Math.pow(0.94, dt / 16.67);
        u.uPulse.value = this.wave;
        this.burstLight.intensity *= Math.pow(0.9, dt / 16.67);

        this.shards.forEach((s, i) => {
            s.y += (s.v * dt) / 1000;
            s.a += (s.spin * dt) / 1000;
            this.put(this.shardMesh, i, s.side * s.x, (s.y % 34) - 17, s.z, s.s, null, s.a);
        });
        this.shardMesh.instanceMatrix.needsUpdate = true;

        this.drawBlocks(dt, menu);
        this.drawChips(dt);
        this.tumblers.forEach(({ m, x, y, z, i }) => {
            m.position.set(x + Math.sin(t * 0.5 + i) * 0.5, y + Math.sin(t * 0.8 + i * 2) * 0.6, z);
            m.rotation.set(0.5 + Math.sin(t * 0.4 + i) * 0.5, t * 0.35 * (i % 2 ? -1 : 1) + i, Math.sin(t * 0.3 + i * 3) * 0.6);
        });

        const top = g.board.findIndex((row) => row.some(Boolean));
        const danger = g.gameState === 'playing' && top >= 0 && top < 5;
        const beat = 0.5 + 0.5 * Math.sin(t * 9);
        if (danger) this.neon.color.setRGB(1.6 + beat, 0.12, 0.08);
        else this.neon.color.copy(u.uGlow.value).multiplyScalar(1.5 + this.wave);
        this.lamps.forEach((pair, i) => pair.forEach((m) => {
            if (i < g.lines % 10) m.material.color.copy(u.uRay.value).multiplyScalar(2);
            else m.material.color.setHex(0x1c2030);
        }));

        this.kick *= Math.pow(0.86, dt / 16.67);
        const cam = this.graphics.camera;
        cam.fov = 36;
        cam.near = 1;
        cam.far = 160;
        cam.position.set(Math.sin(t * 0.25) * (menu ? 2.4 : 0.7) + (Math.random() - 0.5) * this.kick, 1.4 - this.kick, 37.4);
        cam.lookAt(0, -0.35, 0);
        cam.updateProjectionMatrix();
        this.sparks.setScale(this.graphics.renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360)));
        this.sparks.update(dt);
        if (this.banner && (this.banner.life -= dt) <= 0) this.banner = null;
        if (this.notice && (this.notice.life -= dt) <= 0) this.notice = null;
        this.updateHud(danger);
    }

    drawBlocks(dt, menu) {
        const g = this.game;
        const n = {};
        Object.keys(this.blocks).forEach((k) => { n[k] = 0; });
        const white = new THREE.Color();
        const over = g.gameState === 'gameOver';
        const clearing = new Set(g.linesClearing);
        const progress = Math.min(1, (performance.now() - g.lineClearAnimationTime) / 400);
        this.flash.forEach((v, key) => {
            const next = v - dt / 260;
            if (next <= 0) this.flash.delete(key);
            else this.flash.set(key, next);
        });
        for (let row = 0; row < g.rows && !menu; row++) {
            const speed = Math.pow(0.8, dt / 16.67);
            this.drops[row] = this.drops[row] < 0.02 ? 0 : this.drops[row] * speed;
            for (let col = 0; col < g.cols; col++) {
                const type = g.board[row][col];
                if (!type) continue;
                const [x, y] = this.at(col, row);
                let s = 1;
                let light = over ? 0.32 : 1 + (this.flash.get(`${col},${row}`) || 0) * 1.6;
                if (clearing.has(row)) {
                    // The line burns outwards from the middle
                    const k = Math.max(0, Math.min(1, progress * 2 - Math.abs(x) / 5));
                    light = 1 + Math.sin(Math.min(1, progress * 1.6) * Math.PI) * 3;
                    s = 1 - k;
                    if (s <= 0.02) continue;
                }
                this.put(this.blocks[type], n[type]++, x, y + this.drops[row], 0, s, white.setScalar(light));
            }
        }

        let ghosts = 0;
        const live = (g.gameState === 'playing' || g.gameState === 'paused') && g.currentPiece;
        if (live) {
            const want = [g.currentX, g.currentY];
            if (!this.shown) this.shown = [...want];
            const k = 1 - Math.pow(0.62, dt / 16.67);
            this.shown[0] += (want[0] - this.shown[0]) * k;
            this.shown[1] += (want[1] - this.shown[1]) * k;
            const ghostY = g.getGhostY();
            const shape = g.getPieceShape(g.currentPiece, g.currentRotation);
            this.ghost.material.color.setHex(TS_COLORS[g.currentPiece]).lerp(this.tint.setHex(0xffffff), 0.35);
            shape.forEach((line, r) => line.forEach((on, c) => {
                if (!on) return;
                const [x, y] = this.at(this.shown[0] + c, this.shown[1] + r);
                const type = g.currentPiece;
                this.put(this.blocks[type], n[type]++, x, y, 0.06, 1, white.setScalar(1.25));
                if (ghostY !== g.currentY) {
                    const [gx, gy] = this.at(g.currentX + c, ghostY + r);
                    this.put(this.ghost, ghosts++, gx, gy, 0.05, 0.96);
                }
            }));
        }
        this.ghost.count = ghosts;
        this.ghost.instanceMatrix.needsUpdate = true;
        Object.entries(this.blocks).forEach(([type, mesh]) => {
            mesh.count = n[type];
            mesh.instanceMatrix.needsUpdate = true;
            mesh.instanceColor.needsUpdate = true;
        });
    }

    drawChips(dt) {
        const k = dt / 16.67;
        this.chips = this.chips.filter((c) => (c.wait > 0 ? (c.wait -= dt) || true : (c.life -= dt) > 0));
        let i = 0;
        this.chips.forEach((c) => {
            if (c.wait > 0) return;
            c.vy -= 0.011 * k;
            c.x += c.vx * k;
            c.y += c.vy * k;
            c.z += c.vz * k;
            c.a += 0.12 * k;
            this.put(this.chipMesh, i++, c.x, c.y, c.z, c.s * Math.min(1, c.life / 400), c.c, c.a);
        });
        this.chipMesh.count = i;
        this.chipMesh.instanceMatrix.needsUpdate = true;
        this.chipMesh.instanceColor.needsUpdate = true;
    }

    // ── Interface ───────────────────────────────────────────────────

    updateHud(danger) {
        const g = this.game;
        const o = this.overlay;
        const s = g.gameState;
        const run = s === 'playing' || s === 'paused';
        o.set('left', run ? `
            <div class="ts-next ${danger ? 'hot' : ''}"><small>NEXT</small><img src="${this.art[g.nextPiece] || ''}" alt="${g.nextPiece}"></div>` : '', 'ts-left');
        const turn = (g.lines % 10) * 36;
        o.set('right', run ? `
            <div class="ts-score">${Utils.formatScore(g.score)}</div>
            <div class="ts-dial" style="--k:${turn}deg"><b>${g.level}</b></div>
            <div class="ts-lines"><i></i><i></i><i></i><b>${g.lines}</b></div>` : '', 'ts-right');
        o.set('banner', this.banner && run ? `<div class="ts-banner n${this.banner.count}"><b>${this.banner.text}</b><span>+${Utils.formatScore(this.banner.score)}</span></div>` : '', 'ts-mid');
        o.set('notice', this.notice && run ? `<div class="ts-notice"><small>LEVEL</small><b>${this.notice.level}</b></div>` : '', 'ts-low');
        let full = '';
        if (s === 'menu') full = `<h1>TETRA<br>STACK</h1><div class="go-start">${startLabel()}</div>`;
        else if (s === 'paused') full = '<h2>PAUSED</h2><kbd>P</kbd>';
        else if (s === 'gameOver') full = `<h2 class="over">STACKED OUT</h2><h3>${Utils.formatScore(g.score)}</h3><div class="go-start">${startLabel()}</div>`;
        o.set('full', full, full ? `ts-full ${s}` : '');
    }

    destroy() {
        this.overlay.destroy();
        this.graphics.scene.environment?.dispose();
        this.graphics.scene.environment = null;
        Object.values(this.blockMats).forEach((m) => { m.map.dispose(); m.emissiveMap.dispose(); });
        ThreeKit.dispose(this.root);
    }
}
