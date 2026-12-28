/**
 * Everything Circuit Breaker shows: a modelled circuit board with a socketed
 * grid of trace modules, working displays and fuses, flowing current and fire.
 * The rules live in circuit-breaker.js; this file only draws them.
 *
 * Board space is 800x600 with y down; Three.js space is (x, -y, z up).
 */
const CB_THEMES = [
    { name: 'green', mask: '#0e5636', lit: '#17794c', deep: '#07301e', tile: '#0f7040', tileEdge: 0x0c4a2d },
    { name: 'blue', mask: '#123c80', lit: '#1d57b0', deep: '#081f47', tile: '#184f9e', tileEdge: 0x0e2f66 },
    { name: 'black', mask: '#1b1f26', lit: '#333b47', deep: '#0b0d11', tile: '#2a323d', tileEdge: 0x14181e },
    { name: 'red', mask: '#7a1722', lit: '#a52836', deep: '#3c0910', tile: '#96222e', tileEdge: 0x4c0d15 },
    { name: 'purple', mask: '#43206e', lit: '#613297', deep: '#210e3a', tile: '#5a2f90', tileEdge: 0x2b1249 }
];
const CB_GOLD = 0xf2b84a;
const CB_SILVER = 0xd5dbe2;
const CB_LEVER = { x: 716, y: 306, w: 118, h: 176 };

/** Trace centre lines on a unit tile, y up. t runs from the first point to the last. */
const CB_PATHS = {
    straight: [[0, 0.5], [0, -0.5]],
    corner: [[0, 0.5], [0, 0.2], [0.2, 0], [0.5, 0]],
    source: [[0, 0], [0.5, 0]],
    sink: [[0, 0], [0.5, 0]]
};

const CbPaint = {
    /** Copper runs under the solder mask: bundles of lines with 45 degree bends. */
    routes(ctx, w, h, rand, color, count) {
        ctx.strokeStyle = color;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < count; i++) {
            const lines = 1 + Math.floor(rand() * 6);
            const gap = 9 + rand() * 5;
            const pts = [[rand() * w, rand() * h]];
            let dir = Math.floor(rand() * 4) * 2;
            for (let k = 0; k < 3 + rand() * 3; k++) {
                const a = (dir * Math.PI) / 4;
                const len = 50 + rand() * 240;
                const p = pts[pts.length - 1];
                pts.push([p[0] + Math.cos(a) * len, p[1] + Math.sin(a) * len]);
                dir += rand() < 0.5 ? 1 : -1;
            }
            ctx.lineWidth = 3 + rand() * 2;
            for (let l = 0; l < lines; l++) {
                const o = (l - lines / 2) * gap;
                ctx.beginPath();
                pts.forEach(([x, y], n) => {
                    const px = x + o;
                    const py = y + (n % 2 ? o : -o) * 0.42;
                    if (n) ctx.lineTo(px, py);
                    else ctx.moveTo(px, py);
                });
                ctx.stroke();
                const end = pts[pts.length - 1];
                this.via(ctx, end[0] + o, end[1] + (pts.length % 2 ? -o : o) * 0.42, 6);
                this.via(ctx, pts[0][0] + o, pts[0][1] - o * 0.42, 6);
            }
        }
    },

    via(ctx, x, y, r) {
        ctx.save();
        ctx.fillStyle = '#d9a441';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#0a0d0c';
        ctx.beginPath();
        ctx.arc(x, y, r * 0.48, 0, 7);
        ctx.fill();
        ctx.restore();
    },

    grain(ctx, w, h, rand, n) {
        for (let i = 0; i < n; i++) {
            ctx.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.045)';
            ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 5, 1 + rand() * 2);
        }
    },

    strip(ctx, pts, width, color, S) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width * S;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'butt';
        ctx.beginPath();
        pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo']((x + 0.5) * S, (0.5 - y) * S));
        ctx.stroke();
    },

    /** Seven-segment digits. Unlit segments stay faintly visible. */
    digits(ctx, text, x, y, h, on, off) {
        const w = h * 0.52;
        const t = h * 0.12;
        const map = {
            0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc',
            7: 'abc', 8: 'abcdefg', 9: 'abcdfg', L: 'fed', '-': 'g', ' ': ''
        };
        const seg = (sx, sy, len, flat) => {
            ctx.beginPath();
            const k = t / 2;
            const p = flat
                ? [[0, 0], [k, -k], [len - k, -k], [len, 0], [len - k, k], [k, k]]
                : [[0, 0], [k, k], [k, len - k], [0, len], [-k, len - k], [-k, k]];
            p.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](sx + a, sy + b));
            ctx.fill();
        };
        let cx = x;
        for (const ch of text) {
            if (ch === '.') {
                ctx.fillStyle = on;
                ctx.beginPath();
                ctx.arc(cx - h * 0.02, y + h, t * 0.7, 0, 7);
                ctx.fill();
                cx += h * 0.16;
                continue;
            }
            const lit = map[ch] ?? '';
            const parts = {
                a: [0, 0, w, 1], b: [w, 0, h / 2, 0], c: [w, h / 2, h / 2, 0], d: [0, h, w, 1],
                e: [0, h / 2, h / 2, 0], f: [0, 0, h / 2, 0], g: [0, h / 2, w, 1]
            };
            for (const [id, [sx, sy, len, flat]] of Object.entries(parts)) {
                const active = lit.includes(id);
                ctx.fillStyle = active ? on : off;
                ctx.shadowColor = on;
                ctx.shadowBlur = active ? h * 0.16 : 0;
                seg(cx + sx, y + sy, len, flat);
            }
            ctx.shadowBlur = 0;
            cx += w + h * 0.3;
        }
    }
};

const CB_FIRE = [[1.5, 1.0, 0.35, 0.0, 9], [1.3, 0.55, 0.07, 0.36, 20], [1.15, 0.24, 0.015, 0.4, 20], [0.75, 0.07, 0.01, 0.3, 13], [0.2, 0.01, 0, 0, 6]];
const CB_SMOKE = [[0.06, 0.055, 0.05, 0, 14], [0.09, 0.085, 0.08, 0.5, 34], [0.16, 0.16, 0.17, 0.32, 62], [0.2, 0.2, 0.22, 0, 92]];
const CB_SPARK = [[3, 2.6, 1.6, 1, 6], [2.6, 1.6, 0.5, 1, 5], [1.6, 0.5, 0.1, 0, 2]];
const CB_ZAP = [[1.4, 3, 2.6, 1, 8], [0.5, 2, 1.8, 0.9, 5], [0.1, 0.8, 0.9, 0, 2]];

class CircuitView {
    constructor(game) {
        this.game = game;
        this.graphics = game.graphics;
        this.time = 0;
        this.shake = 0;
        this.flow = null;
        this.blaze = null;
        this.lever = 0;
        this.fanSpeed = 0.12;
        this.popup = null;
        this.tiles = [];
        this.shared = {};

        const fx = this.graphics.getScreenEffects();
        if (fx) {
            fx.crtScanlineIntensity = 0.012;
            fx.crtVignetteIntensity = 0.22;
            fx.crtCurvature = 0;
        }
        ThreeKit.addBloom(this.graphics, 0.5, 0.45, 1.15);
        this.setupStage();
        this.root = new THREE.Group();
        this.graphics.playfield.add(this.root);
        this.fxRoot = new THREE.Group();
        this.graphics.playfield.add(this.fxRoot);
        this.smoke = new SoftParticles(this.fxRoot, 260, false, true);
        this.glow = new SoftParticles(this.fxRoot, 900, true, true);
        this.buildSharedParts();
        this.overlay = new GameOverlay(game.canvas, 'circuit-overlay');
    }

    setupStage() {
        const { lights, scene, renderer, camera } = this.graphics;
        renderer.toneMappingExposure = 1.15;
        lights.ambient.intensity = 0.55;
        lights.fill.intensity = 0;
        lights.rim.intensity = 0.5;
        lights.rim.position.set(1000, -700, 500);
        lights.key.color.set(0xfff1dc);
        lights.key.intensity = 2.1;
        lights.key.position.set(60, 190, 620);
        lights.key.target.position.set(400, -300, 0);
        ThreeKit.setupShadows(this.graphics, lights.key, 480);
        lights.key.shadow.camera.near = 100;
        lights.key.shadow.camera.far = 1400;
        lights.key.shadow.normalBias = 0.6;
        lights.key.shadow.radius = 3;
        lights.key.shadow.camera.updateProjectionMatrix();

        // Studio panels for the metal to reflect
        this.env = ThreeKit.studioEnvironment(renderer, 0x56606c, [
            [9, 4, -4, 6, 7, 2.6, 0xfff0d8], [4, 9, 8, 0, 5, 1.8, 0xa8d0ff], [10, 3, 0, -8, 4, 1.9, 0xffffff], [3, 3, 2, -1, 9, 2, 0xffffff]
        ]);
        scene.environment = this.env;
        scene.environmentIntensity = 0.75;

        this.blast = new THREE.PointLight(0xff7a20, 0, 520, 1.3);
        this.bulbLight = new THREE.PointLight(0xfff0b0, 0, 620, 1.2);
        scene.add(this.blast, this.bulbLight);

        camera.fov = 35.5;
        camera.near = 50;
        camera.far = 3000;
        camera.up.set(0, 1, 0);
        this.aimCamera(0, 0);
        camera.updateProjectionMatrix();
    }

    aimCamera(dx, dy) {
        const cam = this.graphics.camera;
        cam.position.set(400 + dx, -300 - 235 + dy, 935);
        cam.lookAt(400 + dx, -304 + dy, 0);
    }

    // ── Reusable tile parts ─────────────────────────────────────────

    /** Offset both sides of a centre line, with mitred bends. */
    static sides(pts, width) {
        const L = [];
        const R = [];
        pts.forEach((p, i) => {
            const a = pts[Math.max(0, i - 1)];
            const b = pts[Math.min(pts.length - 1, i + 1)];
            const n1 = i ? CircuitView.normal(a, p) : CircuitView.normal(p, b);
            const n2 = i < pts.length - 1 ? CircuitView.normal(p, b) : n1;
            const m = [n1[0] + n2[0], n1[1] + n2[1]];
            const k = (width / 2) * (2 / (m[0] * m[0] + m[1] * m[1]));
            L.push([p[0] + m[0] * k, p[1] + m[1] * k]);
            R.push([p[0] - m[0] * k, p[1] - m[1] * k]);
        });
        return { L, R };
    }

    static normal(a, b) {
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
    }

    traceGeometry(pts, width, depth) {
        const { L, R } = CircuitView.sides(pts, width);
        const shape = new THREE.Shape();
        [...L, ...R.reverse()].forEach(([x, y], i) => shape[i ? 'lineTo' : 'moveTo'](x, y));
        const g = new THREE.ExtrudeGeometry(shape, {
            depth, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelOffset: -0.016, bevelSegments: 3
        });
        g.userData.shared = true;
        return g;
    }

    ribbonGeometry(pts, width) {
        const { L, R } = CircuitView.sides(pts, width);
        let run = 0;
        const at = pts.map((p, i) => (run += i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0));
        const pos = [];
        const uv = [];
        const idx = [];
        pts.forEach((_, i) => {
            pos.push(L[i][0], L[i][1], 0, R[i][0], R[i][1], 0);
            uv.push(at[i] / run, 0, at[i] / run, 1);
            if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx);
        g.userData.shared = true;
        return g;
    }

    smd(kit, metal, x, y, turned, body, k = 1) {
        const o = { rz: turned ? Math.PI / 2 : 0 };
        kit.box(0.085 * k, 0.06 * k, 0.04 * k, body, x, y, 0.02 * k, o);
        const d = 0.052 * k;
        [-1, 1].forEach((s) => metal.box(0.026 * k, 0.064 * k, 0.044 * k, CB_SILVER, x + (turned ? 0 : s * d), y + (turned ? s * d : 0), 0.021 * k, o));
    }

    microchip(kit, metal, x, y, w, h, pins, k = 1) {
        kit.box(w, h, 0.055 * k, 0x15181d, x, y, 0.036 * k);
        kit.cyl(0.012 * k, 0.012 * k, 0.004, 0x9aa3ad, x - w * 0.34, y + h * 0.3, 0.065 * k);
        for (let i = 0; i < pins; i++) {
            const px = x - w / 2 + (w * (i + 0.5)) / pins;
            [-1, 1].forEach((s) => {
                metal.box((w / pins) * 0.5, 0.036 * k, 0.012 * k, CB_SILVER, px, y + s * (h / 2 + 0.016 * k), 0.014 * k);
                metal.box((w / pins) * 0.5, 0.012 * k, 0.026 * k, CB_SILVER, px, y + s * (h / 2 + 0.004 * k), 0.026 * k);
            });
        }
    }

    buildSharedParts() {
        const s = this.shared;
        s.gold = new THREE.MeshStandardMaterial({ color: CB_GOLD, metalness: 1, roughness: 0.36, envMapIntensity: 1.35 });
        s.plastic = ModelKit.material({ roughness: 0.45, metalness: 0.05 });
        s.metal = ModelKit.material({ roughness: 0.42, metalness: 0.9 });
        s.glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.24, roughness: 0.04, metalness: 0, clearcoat: 1, envMapIntensity: 2.2, depthWrite: false });
        Object.values(s).forEach((m) => { m.userData.shared = true; });

        s.trace = {};
        s.ribbon = {};
        for (const [type, pts] of Object.entries(CB_PATHS)) {
            s.trace[type] = this.traceGeometry(pts, 0.17, 0.03);
            s.ribbon[type] = this.ribbonGeometry(pts, 0.44);
        }

        const r = 0.05;
        const e = 0.462;
        const shape = new THREE.Shape();
        shape.moveTo(-e + r, -e);
        shape.lineTo(e - r, -e);
        shape.absarc(e - r, -e + r, r, -Math.PI / 2, 0);
        shape.lineTo(e, e - r);
        shape.absarc(e - r, e - r, r, 0, Math.PI / 2);
        shape.lineTo(-e + r, e);
        shape.absarc(-e + r, e - r, r, Math.PI / 2, Math.PI);
        shape.lineTo(-e, -e + r);
        shape.absarc(-e + r, -e + r, r, Math.PI, Math.PI * 1.5);
        s.slab = new THREE.ExtrudeGeometry(shape, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 2, curveSegments: 5 });
        s.slab.userData.shared = true;

        // Small parts soldered beside each trace, in several arrangements
        const tan = [0xc9a06a, 0x1c1f24, 0x8a5a34, 0xb9a88a, 0x2b3d6b];
        const layouts = {
            corner: [
                (k, m) => { this.microchip(k, m, -0.22, -0.21, 0.26, 0.2, 5); this.smd(k, m, -0.28, 0.16, true, tan[0]); this.smd(k, m, -0.16, 0.3, true, tan[1]); this.smd(k, m, 0.26, -0.26, false, tan[2]); this.smd(k, m, 0.3, 0.3, false, tan[0]); },
                (k, m) => { k.cyl(0.115, 0.115, 0.15, 0x223252, -0.23, -0.21, 0.08, { seg: 24 }); k.cyl(0.1, 0.108, 0.02, 0x9aa4ad, -0.23, -0.21, 0.16, { seg: 24 }); this.smd(k, m, 0.1, -0.29, false, tan[1]); this.smd(k, m, 0.28, -0.29, false, tan[1]); this.smd(k, m, -0.3, 0.2, true, tan[4]); this.smd(k, m, 0.31, 0.29, true, tan[3]); },
                (k, m) => { [0, 1, 2, 3].forEach((i) => this.smd(k, m, -0.34 + i * 0.1, -0.15 - i * 0.05, true, tan[i % 2])); this.microchip(k, m, 0.2, -0.27, 0.2, 0.12, 4); this.smd(k, m, -0.22, 0.26, false, tan[2]); this.smd(k, m, 0.3, 0.31, false, tan[1]); },
                (k, m) => { m.box(0.26, 0.12, 0.09, 0xc7ced6, -0.2, -0.26, 0.05); this.smd(k, m, -0.3, 0.04, false, tan[0]); this.smd(k, m, -0.3, 0.16, false, tan[0]); this.smd(k, m, -0.3, 0.28, false, tan[0]); this.smd(k, m, 0.2, -0.24, true, tan[4]); this.smd(k, m, 0.32, -0.24, true, tan[4]); }
            ],
            straight: [
                (k, m) => { this.microchip(k, m, -0.28, 0.02, 0.2, 0.3, 4); [0.28, 0.12, -0.04, -0.2].forEach((y, i) => this.smd(k, m, 0.28, y, false, tan[i % 3])); },
                (k, m) => { [-0.28, 0.28].forEach((x) => { k.cyl(0.09, 0.09, 0.14, x < 0 ? 0x23262c : 0x2a4a80, x, 0.18, 0.075, { seg: 22 }); k.cyl(0.078, 0.085, 0.018, 0x9aa4ad, x, 0.18, 0.15, { seg: 22 }); }); this.smd(k, m, -0.28, -0.12, true, tan[0]); this.smd(k, m, -0.28, -0.3, true, tan[1]); this.smd(k, m, 0.28, -0.12, true, tan[2]); this.smd(k, m, 0.28, -0.3, true, tan[1]); },
                (k, m) => { [0.3, 0.2, 0.1, 0].forEach((y) => { this.smd(k, m, -0.27, y, false, tan[1]); }); this.microchip(k, m, 0.28, 0.16, 0.18, 0.22, 4); this.smd(k, m, 0.28, -0.22, false, tan[0]); m.box(0.12, 0.2, 0.07, 0xc7ced6, -0.28, -0.22, 0.04); }
            ]
        };
        s.parts = {};
        for (const [type, list] of Object.entries(layouts)) {
            s.parts[type] = list.map((build) => {
                const k = new ModelKit('z');
                const m = new ModelKit('z');
                build(k, m);
                const out = [k.geometry({ shade: 0.1 }), m.geometry({ shade: 0 })];
                out.forEach((g) => { g.userData.shared = true; });
                return out;
            });
        }
        this.faces = {};
    }

    /** Painted top of a trace module. */
    tileFace(theme, type, variant) {
        const key = `${theme.name}-${type}-${variant}`;
        if (this.faces[key]) return this.faces[key];
        const rand = ThreeKit.random(variant * 31 + type.length * 7 + 5);
        const pts = CB_PATHS[type];
        const tex = ThreeKit.canvasTexture(384, 384, (ctx, S) => {
            ctx.fillStyle = theme.tile;
            ctx.fillRect(0, 0, S, S);
            const g = ctx.createLinearGradient(0, 0, S, S);
            g.addColorStop(0, 'rgba(255,255,255,0.13)');
            g.addColorStop(1, 'rgba(0,0,0,0.2)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, S, S);
            ctx.globalAlpha = 0.5;
            CbPaint.routes(ctx, S, S, rand, theme.lit, 5);
            ctx.globalAlpha = 1;
            CbPaint.grain(ctx, S, S, rand, 500);
            ctx.strokeStyle = 'rgba(255,255,255,0.42)';
            ctx.lineWidth = 3;
            ctx.strokeRect(S * 0.065, S * 0.065, S * 0.87, S * 0.87);
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            ctx.font = `bold ${S * 0.055}px Menlo, monospace`;
            const code = ['R', 'C', 'U', 'Q'][variant % 4] + (10 + Math.floor(rand() * 88));
            ctx.fillText(code, S * 0.1, S * 0.91);
            // Clearance keeps the main trace readable against the small parts
            CbPaint.strip(ctx, pts, 0.31, theme.deep, S);
            CbPaint.strip(ctx, pts, 0.21, '#6b4a14', S);
            [pts[0], pts[pts.length - 1]].forEach(([x, y]) => {
                if (Math.max(Math.abs(x), Math.abs(y)) < 0.4) return;
                ctx.fillStyle = '#f0bd55';
                const px = (x * 0.9 + 0.5) * S;
                const py = (0.5 - y * 0.9) * S;
                ctx.fillRect(px - S * (y ? 0.14 : 0.04), py - S * (y ? 0.04 : 0.14), S * (y ? 0.28 : 0.08), S * (y ? 0.08 : 0.28));
            });
        });
        tex.offset.set(0.5, 0.5);
        tex.userData.shared = true;
        this.faces[key] = tex;
        return tex;
    }

    glowMaterial(color) {
        return new THREE.ShaderMaterial({
            uniforms: {
                uFill: { value: 0 }, uDir: { value: 1 }, uTime: { value: 0 }, uAt: { value: 0 }, uPower: { value: 1 },
                uColor: { value: new THREE.Color(...color) }
            },
            vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `
                varying vec2 vUv;
                uniform float uFill, uDir, uTime, uAt, uPower; uniform vec3 uColor;
                float h(float n) { return fract(sin(n) * 43758.5453); }
                float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h(i), h(i + 1.0), f); }
                void main() {
                    float t = uDir > 0.0 ? vUv.x : 1.0 - vUv.x;
                    if (t > uFill) discard;
                    float y = vUv.y * 2.0 - 1.0;
                    float s = uAt + t;
                    float edge = 1.0 - y * y;
                    float core = exp(-y * y * 9.0);
                    float tick = floor(uTime * 24.0);
                    float j1 = (n1(s * 9.0 + tick * 3.7) - 0.5) * 1.25;
                    float j2 = (n1(s * 13.0 - tick * 5.1 + 40.0) - 0.5) * 1.5;
                    float bolt = 0.05 / (abs(y - j1) + 0.05) + 0.6 * 0.04 / (abs(y - j2) + 0.04);
                    float pulse = pow(0.5 + 0.5 * sin(s * 4.2 - uTime * 15.0), 4.0);
                    float head = uFill < 0.999 ? smoothstep(0.4, 0.0, uFill - t) : 0.0;
                    vec3 c = uColor * (0.22 + core * (0.55 + 1.1 * pulse) + bolt * 0.7 + head * core * 2.0);
                    c += vec3(1.0) * pow(core, 3.0) * (0.12 + 0.75 * pulse + head);
                    float k = edge * uPower;
                    gl_FragColor = vec4(c * k, clamp(k * 1.5, 0.0, 0.92));
                }`,
            transparent: true,
            depthWrite: false,
            blending: THREE.CustomBlending,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneMinusSrcAlphaFactor
        });
    }

    // ── Board ───────────────────────────────────────────────────────

    build() {
        const g = this.game;
        this.endEffects();
        [...this.root.children].forEach((c) => ThreeKit.dispose(c));
        this.theme = CB_THEMES[Math.floor(g.levelIndex / 3) % CB_THEMES.length];
        this.rand = ThreeKit.random(g.levelIndex * 17 + g.loopCount * 5 + 3);
        this.gridW = g.gridCols * g.tileSize;
        this.gridH = g.gridRows * g.tileSize;
        this.leds = [];
        this.buildBench();
        this.buildBoard();
        this.buildHardware();
        this.buildDisplays();
        this.buildFuses();
        this.buildLever();
        this.buildTiles();
        this.buildCursor();
        this.lastTime = '';
        this.lastLevel = '';
    }

    buildBench() {
        const rand = this.rand;
        const tex = ThreeKit.canvasTexture(1024, 768, (ctx, w, h) => {
            ctx.fillStyle = '#2a3440';
            ctx.fillRect(0, 0, w, h);
            ctx.strokeStyle = 'rgba(150,190,220,0.18)';
            for (let x = 0; x < w; x += 32) { ctx.lineWidth = x % 160 ? 1 : 3; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
            for (let y = 0; y < h; y += 32) { ctx.lineWidth = y % 160 ? 1 : 3; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
            CbPaint.grain(ctx, w, h, rand, 5000);
        });
        const mat = new THREE.Mesh(new THREE.PlaneGeometry(1300, 1000), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
        mat.position.set(400, -300, -26);
        mat.receiveShadow = true;
        this.root.add(mat);
    }

    buildBoard() {
        const { rand, theme, game } = this;
        const K = 2.56;
        const x0 = 8;
        const y0 = 6;
        const W = 784;
        const H = 588;
        const face = ThreeKit.canvasTexture(Math.round(W * K), Math.round(H * K), (ctx, w, h) => {
            ctx.fillStyle = theme.mask;
            ctx.fillRect(0, 0, w, h);
            for (let i = 0; i < 9; i++) {
                ctx.fillStyle = i % 2 ? theme.deep : theme.lit;
                ctx.globalAlpha = 0.24;
                const px = rand() * w;
                const py = rand() * h;
                const s = 160 + rand() * 420;
                ctx.beginPath();
                ctx.moveTo(px, py);
                ctx.lineTo(px + s, py);
                ctx.lineTo(px + s * 1.3, py + s * 0.3);
                ctx.lineTo(px + s * 1.3, py + s * 0.8);
                ctx.lineTo(px, py + s * 0.8);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
            CbPaint.routes(ctx, w, h, rand, theme.lit, 80);
            CbPaint.grain(ctx, w, h, rand, 9000);
            for (let i = 0; i < 150; i++) CbPaint.via(ctx, rand() * w, rand() * h, 3.5 + rand() * 3);

            // From here on, work in board units
            ctx.setTransform(K, 0, 0, K, -x0 * K, -y0 * K);
            const ink = 'rgba(240,246,240,0.86)';
            const text = (t, x, y, size, align = 'center') => {
                ctx.font = `bold ${size}px Menlo, monospace`;
                ctx.textAlign = align;
                ctx.fillStyle = ink;
                ctx.fillText(t, x, y);
            };
            const frame = (x, y, fw, fh) => {
                ctx.strokeStyle = ink;
                ctx.lineWidth = 1.3;
                ctx.strokeRect(x - fw / 2, y - fh / 2, fw, fh);
            };

            // Grid well: dark recess with a gold contact at every joint
            const bx = game.boardX;
            const by = game.boardY;
            const ts = game.tileSize;
            ctx.fillStyle = theme.deep;
            ctx.beginPath();
            ctx.roundRect(bx - 9, by - 9, this.gridW + 18, this.gridH + 18, 8);
            ctx.fill();
            ctx.strokeStyle = '#d9a441';
            ctx.lineWidth = 2.4;
            ctx.stroke();
            ctx.strokeStyle = ink;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(bx - 13, by - 13, this.gridW + 26, this.gridH + 26, 10);
            ctx.stroke();
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            for (let r = 0; r < game.gridRows; r++) {
                for (let c = 0; c < game.gridCols; c++) ctx.fillRect(bx + c * ts + 1, by + r * ts + 1, ts - 2, ts - 2);
            }
            ctx.fillStyle = '#e0aa45';
            for (let r = 0; r <= game.gridRows; r++) {
                for (let c = 0; c <= game.gridCols; c++) {
                    if (c < game.gridCols && r > 0 && r < game.gridRows) ctx.fillRect(bx + (c + 0.4) * ts, by + r * ts - ts * 0.06, ts * 0.2, ts * 0.12);
                    if (r < game.gridRows && c > 0 && c < game.gridCols) ctx.fillRect(bx + c * ts - ts * 0.06, by + (r + 0.4) * ts, ts * 0.12, ts * 0.2);
                }
            }

            // Silkscreen for the fixed hardware
            frame(400, 45, 190, 66);
            text('U1', 74, 98, 8);
            text('C1', 46, 270, 8); text('C2', 92, 270, 8); text('C3', 132, 262, 8);
            text('L1', 56, 362, 8); text('K1', 118, 362, 8);
            text('Q1  HOT', 84, 456, 8);
            text('U4', 84, 520, 8);
            text('RAM', 716, 98, 8);
            text('FAN', 716, 541, 8);
            text('F1', 88, 78, 9); text('F2', 206, 78, 9);
            text('LEVEL', 612, 78, 9);
            frame(CB_LEVER.x, CB_LEVER.y, CB_LEVER.w, CB_LEVER.h);
            ctx.save();
            ctx.beginPath();
            ctx.rect(CB_LEVER.x - 57, CB_LEVER.y + 70, 114, 16);
            ctx.clip();
            for (let i = -2; i < 12; i++) {
                ctx.fillStyle = i % 2 ? '#15171a' : '#ffc928';
                ctx.beginPath();
                const hx = CB_LEVER.x - 66 + i * 13;
                ctx.moveTo(hx, CB_LEVER.y + 88);
                ctx.lineTo(hx + 13, CB_LEVER.y + 88);
                ctx.lineTo(hx + 26, CB_LEVER.y + 68);
                ctx.lineTo(hx + 13, CB_LEVER.y + 68);
                ctx.fill();
            }
            ctx.restore();
            text('RETRO ARCADE  RA-1987', 30, 566, 9, 'left');
            text(`REV ${'ABCDE'[Math.floor(game.levelIndex / 3) % 5]}`, 30, 578, 8, 'left');
            for (let i = 0; i < 26; i++) {
                ctx.fillStyle = ink;
                ctx.fillRect(664 + i * 3.2, 560, 0.8 + rand() * 1.8, 17);
            }
            // Edge connector
            for (let i = 0; i < 38; i++) {
                ctx.fillStyle = '#f0bd55';
                ctx.fillRect(248 + i * 8, 574, 5.4, 20);
            }
            [[24, 22], [776, 22], [24, 548], [776, 548]].forEach(([x, y]) => {
                ctx.fillStyle = '#e0aa45';
                ctx.beginPath();
                ctx.arc(x, y, 10, 0, 7);
                ctx.fill();
            });
        });
        const rim = new THREE.MeshStandardMaterial({ color: theme.tileEdge, roughness: 0.6 });
        const top = new THREE.MeshStandardMaterial({ map: face, roughness: 0.6, metalness: 0, envMapIntensity: 0.4 });
        const slab = new THREE.Mesh(new THREE.BoxGeometry(W, H, 9), [rim, rim, rim, rim, top, rim]);
        slab.position.set(x0 + W / 2, -(y0 + H / 2), -4.5);
        slab.castShadow = true;
        slab.receiveShadow = true;
        this.root.add(slab);
    }

    label(w, h, x, y, z, lines, ink = '#aeb7c0') {
        const tex = ThreeKit.canvasTexture(256, Math.round((256 * h) / w), (ctx, cw, ch) => {
            ctx.fillStyle = ink;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            lines.forEach((t, i) => {
                const size = Math.min(ch / (lines.length + 0.6), (cw * 1.5) / Math.max(4, t.length));
                ctx.font = `bold ${size}px Menlo, monospace`;
                ctx.fillText(t, cw / 2, (ch * (i + 0.7)) / (lines.length + 0.4));
            });
        });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, depthWrite: false }));
        m.position.set(x, -y, z);
        this.root.add(m);
    }

    addKits(k, m, parent = this.root) {
        const { plastic, metal } = this.shared;
        [[k, plastic, 0.2], [m, metal, 0]].forEach(([kit, mat, shade]) => {
            if (!kit.parts.length) return;
            const mesh = new THREE.Mesh(kit.geometry({ shade }), mat);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            parent.add(mesh);
        });
    }

    /** Fixed parts around the grid. */
    buildHardware() {
        const rand = this.rand;
        const k = new ModelKit('z');
        const m = new ModelKit('z');

        // Controller: quad flat pack
        k.box(72, 72, 9, 0x171a1f, 84, -146, 6.5);
        k.cyl(3, 3, 0.6, 0x7a838c, 56, -118, 11.2);
        for (let i = 0; i < 15; i++) {
            const o = -31.5 + i * 4.5;
            [[84 + o, -146 + 40, 2.2, 9], [84 + o, -146 - 40, 2.2, 9], [84 + 40, -146 + o, 9, 2.2], [84 - 40, -146 + o, 9, 2.2]]
                .forEach(([x, y, w, h]) => m.box(w, h, 1.6, CB_SILVER, x, y, 1.4));
        }
        this.label(60, 44, 84, 148, 11.3, ['RA-87', 'GRID CTRL', '8847 KOR']);

        // Electrolytic capacitors: sleeve, polarity stripe, scored aluminium top
        [[46, 232, 21, 46, 0x1f3f78], [92, 232, 21, 46, 0x1f3f78], [132, 232, 14, 32, 0x23262b]].forEach(([x, y, r, h, c]) => {
            k.cyl(r, r, h, c, x, -y, h / 2, { seg: 32 });
            k.cyl(r + 0.4, r + 0.4, h * 0.94, 0xc9d3dc, x, -y, h / 2, { seg: 8, sx: 0.32, sy: 1.001 });
            k.cyl(r * 0.86, r * 0.93, 2.4, 0x9aa4ad, x, -y, h + 0.8, { seg: 32 });
            k.box(r * 1.3, 1.2, 0.8, 0x4d545b, x, -y, h + 2);
            k.box(1.2, r * 1.3, 0.8, 0x4d545b, x, -y, h + 2);
        });

        // Toroidal inductor wound in enamelled copper
        k.ring(21, 8.5, 0x2d5a3a, 56, -322, 11, { seg: 32 });
        for (let i = 0; i < 26; i++) {
            const a = (i / 26) * Math.PI * 1.75 + 0.5;
            m.add(new THREE.TorusGeometry(10, 1.7, 6, 14), 0xd2692a, 56 + Math.cos(a) * 21, -322 + Math.sin(a) * 21, 11, { rx: Math.PI / 2, ry: a });
        }
        // Relay
        k.box(46, 60, 30, 0x2a6fd0, 118, -322, 15);
        k.box(42, 56, 1.4, 0x3f86ea, 118, -322, 30.6);
        this.label(40, 40, 118, 322, 31.6, ['RELAY', '12V 10A'], '#eaf3ff');

        // Finned heatsink over the power stage
        m.box(112, 64, 5, 0x8a949e, 84, -412, 4);
        for (let i = 0; i < 12; i++) m.box(4, 64, 25, 0xa7b1bb, 84 - 52 + i * 9.45, -412, 18);

        // DIP chips
        const dip = (x, y, w, h, pins) => {
            k.box(w, h, 9, 0x191c21, x, -y, 8);
            k.cyl(3.4, 3.4, 0.8, 0x0b0c0e, x - w / 2 + 3, -y, 12.4);
            for (let i = 0; i < pins; i++) {
                const px = x - w / 2 + (w * (i + 0.5)) / pins;
                [-1, 1].forEach((s) => {
                    m.box(3.2, 4, 1.8, CB_SILVER, px, -y + s * (h / 2 + 1.4), 8.5);
                    m.box(2.2, 1.8, 9, CB_SILVER, px, -y + s * (h / 2 + 3.2), 4.2);
                });
            }
        };
        dip(84, 492, 96, 26, 10);
        this.label(70, 20, 84, 492, 12.7, ['SN74LS138N', '8712']);
        dip(716, 124, 104, 26, 11);
        this.label(76, 20, 716, 124, 12.7, ['HM6264LP-12', '64K RAM']);
        dip(716, 172, 104, 26, 11);
        this.label(76, 20, 716, 172, 12.7, ['HM6264LP-12', '64K RAM']);

        // Axial resistors with colour bands
        [[258, 26], [258, 44], [258, 62], [548, 26], [548, 44], [548, 62]].forEach(([x, y], i) => {
            m.cyl(0.9, 0.9, 40, CB_SILVER, x, -y, 5, { rx: Math.PI / 2, rz: Math.PI / 2, seg: 6 });
            k.cyl(4.6, 4.6, 20, i % 2 ? 0xd9bd8c : 0x7fb6cf, x, -y, 5, { rx: Math.PI / 2, rz: Math.PI / 2, seg: 14 });
            [0x7a3b12, 0xc62f28, 0xf08a1c, 0xd6b04a].forEach((c, n) => {
                k.cyl(4.9, 4.9, 2, [c, 0x1c1c1c, 0x3a58c0, 0x2e9a4a][(n + i) % 4], x - 7 + n * 4.6, -y, 5, { rx: Math.PI / 2, rz: Math.PI / 2, seg: 14 });
            });
        });

        // Mounting screws
        [[24, 22], [776, 22], [24, 548], [776, 548]].forEach(([x, y]) => {
            m.cyl(7, 8, 4, 0xb9c1c9, x, -y, 2, { seg: 20 });
            k.box(9, 1.6, 0.6, 0x3a4047, x, -y, 4.2);
            k.box(1.6, 9, 0.6, 0x3a4047, x, -y, 4.2);
        });

        // Small surface parts fill whatever room the grid leaves
        const bodies = [0xc9a06a, 0x1c1f24, 0x8a5a34, 0xb9a88a, 0x2b3d6b];
        const left = this.game.boardX - 18;
        const right = this.game.boardX + this.gridW + 18;
        for (const [from, to] of [[152, left], [right, 650]]) {
            for (let y = 104; y < 548; y += 17) {
                for (let x = from + 9; x < to - 6; x += 21) {
                    const roll = rand();
                    if (roll < 0.32) continue;
                    if (roll > 0.94 && x + 22 < to) {
                        k.box(20, 13, 5, 0x15181d, x + 5, -y, 3.2);
                        for (let i = 0; i < 4; i++) [-1, 1].forEach((s) => m.box(2.2, 3.4, 1.2, CB_SILVER, x - 2.5 + i * 5, -y + s * 8, 1.2));
                        x += 14;
                        continue;
                    }
                    const turned = rand() < 0.5 ? Math.PI / 2 : 0;
                    k.box(8, 5.6, 3.8, bodies[Math.floor(rand() * 5)], x, -y, 2, { rz: turned });
                    [-1, 1].forEach((s) => m.box(2.4, 6, 4.1, CB_SILVER, x + (turned ? 0 : s * 5), -y + (turned ? s * 5 : 0), 2.1, { rz: turned }));
                }
            }
        }

        // Fan housing
        k.box(92, 92, 5, 0x15181c, 716, -484, 3);
        [[-41, -41], [41, -41], [-41, 41], [41, 41]].forEach(([dx, dy]) => {
            k.box(10, 10, 20, 0x22262c, 716 + dx, -484 + dy, 12);
            m.cyl(2.6, 2.6, 1, CB_SILVER, 716 + dx, -484 + dy, 22.4);
        });
        k.ring(41, 3.4, 0x2a2f36, 716, -484, 18, { seg: 40 });
        this.addKits(k, m);

        this.fan = new THREE.Group();
        this.fan.position.set(716, -484, 13);
        const f = new ModelKit('z');
        for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2;
            f.box(28, 17, 1.6, 0x3b434d, Math.cos(a) * 23, Math.sin(a) * 23, 0, { rz: a + 0.25, rx: 0.5 });
        }
        f.cyl(12, 12, 9, 0x2a3038, 0, 0, 2, { seg: 24 });
        f.cyl(8.5, 8.5, 0.8, 0xffc928, 0, 0, 7, { seg: 24 });
        this.addKits(f, new ModelKit('z'), this.fan);
        this.root.add(this.fan);

        // Status LEDs
        for (let i = 0; i < 5; i++) {
            const mesh = new THREE.Mesh(new THREE.SphereGeometry(4.6, 14, 10), new THREE.MeshBasicMaterial({ toneMapped: false }));
            mesh.position.set(690 + i * 16, -46, 5);
            mesh.scale.z = 1.3;
            this.root.add(mesh);
            this.leds.push({ mesh, color: new THREE.Color([0xff3a3a, 0xffa62a, 0xffe14a, 0x4aff7a, 0x4ac8ff][i]) });
        }
    }

    screen(x, y, w, h) {
        const k = new ModelKit('z');
        k.box(w + 12, h + 12, 15, 0x14171b, x, -y, 7.5);
        k.box(w + 5, h + 5, 1, 0x2b3038, x, -y, 15.2);
        this.addKits(k, new ModelKit('z'));
        const canvas = document.createElement('canvas');
        canvas.width = w * 4;
        canvas.height = h * 4;
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
        mesh.material.color.setScalar(1.35);
        mesh.position.set(x, -y, 16.2);
        this.root.add(mesh);
        return { canvas, tex, ctx: canvas.getContext('2d') };
    }

    buildDisplays() {
        this.clock = this.screen(400, 45, 166, 44);
        this.levelScreen = this.screen(612, 42, 62, 38);
    }

    updateDisplays() {
        const g = this.game;
        const demo = g.gameState === 'menu';
        const urgent = g.timeLeft <= 5 && !demo;
        const blink = urgent && !g.energyLock && Math.floor(this.time / 160) % 2 === 0;
        const t = demo ? '88.8' : g.timeLeft.toFixed(1).padStart(4, ' ');
        const color = this.flow?.ok ? '#5dffb0' : urgent ? '#ff3b30' : '#ffb21f';
        const key = `${t}${color}${blink}`;
        if (key !== this.lastTime) {
            this.lastTime = key;
            const { ctx, canvas, tex } = this.clock;
            ctx.fillStyle = blink ? '#3a0505' : '#0b0806';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            CbPaint.digits(ctx, t, 165, 32, 112, color, 'rgba(255,170,60,0.07)');
            // Time left as a bar of segments down the left
            const n = Math.ceil((g.timeLeft / g.levelTime) * 10);
            for (let i = 0; i < 10; i++) {
                ctx.fillStyle = i < n || demo ? color : 'rgba(255,170,60,0.09)';
                ctx.fillRect(24, 146 - i * 13.4, 78, 9);
            }
            tex.needsUpdate = true;
        }
        const lv = String(g.levelIndex + 1).padStart(2, '0');
        if (lv !== this.lastLevel) {
            this.lastLevel = lv;
            const { ctx, canvas, tex } = this.levelScreen;
            ctx.fillStyle = '#04100c';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            CbPaint.digits(ctx, lv, 52, 26, 100, '#58ffb4', 'rgba(90,255,180,0.07)');
            tex.needsUpdate = true;
        }
    }

    /** Lives are two glass fuses. A blown one is black with a broken wire. */
    buildFuses() {
        this.fuses = [88, 206].map((x) => {
            const base = new ModelKit('z');
            const metal = new ModelKit('z');
            base.box(98, 27, 5, 0x1a1d22, x, -46, 2.5);
            [-33, 33].forEach((o) => {
                metal.cyl(9, 9, 18, 0xe2b04c, x + o, -46, 14, { rx: Math.PI / 2, rz: Math.PI / 2, seg: 20 });
                metal.box(9, 23, 9, 0xb9883a, x + o, -46, 7);
            });
            this.addKits(base, metal);
            const tube = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 50, 20, 1, true), this.shared.glass.clone());
            tube.rotation.z = Math.PI / 2;
            tube.position.set(x, -46, 14);
            const wire = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 50, 8), new THREE.MeshBasicMaterial({ toneMapped: false }));
            wire.rotation.z = Math.PI / 2;
            wire.position.set(x, -46, 14);
            const soot = new THREE.Mesh(new THREE.CylinderGeometry(6.9, 6.9, 46, 16), new THREE.MeshStandardMaterial({ color: 0x120d0a, roughness: 1 }));
            soot.rotation.z = Math.PI / 2;
            soot.position.copy(wire.position);
            this.root.add(soot, wire, tube);
            return { x, wire, soot, tube };
        });
    }

    buildLever() {
        const { x, y } = CB_LEVER;
        const k = new ModelKit('z');
        const m = new ModelKit('z');
        k.box(82, 134, 8, 0x23272d, x, -y + 12, 4);
        k.box(72, 124, 2, 0x343a43, x, -y + 12, 8.6);
        [-20, 20].forEach((o) => {
            m.box(12, 16, 17, 0xd2843a, x + o, -y - 38, 16);
            m.box(10, 26, 5, 0xd2843a, x + o, -y + 58, 11);
            m.box(3, 18, 18, 0xe89a4a, x + o - 5.6, -y + 60, 18);
            m.box(3, 18, 18, 0xe89a4a, x + o + 5.6, -y + 60, 18);
        });
        this.addKits(k, m);
        this.arm = new THREE.Group();
        this.arm.position.set(x, -y - 38, 20);
        const ak = new ModelKit('z');
        const am = new ModelKit('z');
        [-20, 20].forEach((o) => am.box(4.6, 104, 11, 0xf0a050, o, 48, 0));
        am.cyl(4, 4, 52, 0xc9d0d7, 0, 0, 0, { rx: Math.PI / 2, rz: Math.PI / 2 });
        ak.box(62, 15, 14, 0xc41f28, 0, 80, 3);
        ak.box(15, 12, 13, 0xc41f28, 0, 92, 3);
        ak.ball(11, 0xef3038, 0, 107, 5, { seg: 20 });
        this.addKits(ak, am, this.arm);
        this.root.add(this.arm);
    }

    // ── Trace modules ───────────────────────────────────────────────

    buildTiles() {
        const { game: g, shared: s, theme, rand } = this;
        const ts = g.tileSize;
        const side = new THREE.MeshStandardMaterial({ color: theme.tileEdge, roughness: 0.55 });
        this.tiles = [];
        this.source = null;
        this.sink = null;
        for (let r = 0; r < g.gridRows; r++) {
            this.tiles[r] = [];
            for (let c = 0; c < g.gridCols; c++) {
                const tile = g.grid[r][c];
                if (!tile) continue;
                const group = new THREE.Group();
                group.position.set(g.boardX + (c + 0.5) * ts, -(g.boardY + (r + 0.5) * ts), 0.4);
                group.scale.setScalar(ts);
                const end = tile.type === 'source' || tile.type === 'sink';
                const variant = end ? 0 : Math.floor(rand() * s.parts[tile.type].length);
                const face = new THREE.MeshStandardMaterial({ map: this.tileFace(theme, tile.type, variant), roughness: 0.62, metalness: 0, envMapIntensity: 0.4 });
                const slab = new THREE.Mesh(s.slab, [face, side]);
                const trace = new THREE.Mesh(s.trace[tile.type], s.gold);
                trace.position.z = 0.07;
                const glow = new THREE.Mesh(s.ribbon[tile.type], this.glowMaterial([0.3, 1.2, 1]));
                glow.position.z = 0.135;
                glow.renderOrder = 5;
                glow.visible = false;
                group.add(slab, trace, glow);
                [slab, trace].forEach((o) => { o.castShadow = true; o.receiveShadow = true; });
                if (!end) {
                    s.parts[tile.type][variant].forEach((geo, i) => {
                        const part = new THREE.Mesh(geo, i ? s.metal : s.plastic);
                        part.position.z = 0.078;
                        part.castShadow = true;
                        group.add(part);
                    });
                }
                const view = { group, glow, face, c, r, angle: (-tile.rotation * Math.PI) / 2, target: (-tile.rotation * Math.PI) / 2, lift: 0, heat: 0 };
                group.rotation.z = view.angle;
                if (tile.type === 'source') this.buildSource(view);
                if (tile.type === 'sink') this.buildSink(view);
                this.root.add(group);
                this.tiles[r][c] = view;
            }
        }
    }

    ringOn(view, color) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.022, 10, 48), new THREE.MeshBasicMaterial({ toneMapped: false }));
        ring.position.z = 0.1;
        view.group.add(ring);
        return { mesh: ring, color: new THREE.Color(color) };
    }

    /** START: a coin cell in its clip. */
    buildSource(view) {
        const face = ThreeKit.canvasTexture(256, 256, (ctx) => {
            const g = ctx.createConicGradient(0.6, 128, 128);
            for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, i % 2 ? '#aeb6be' : '#f0f4f7');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 256, 256);
            ctx.strokeStyle = 'rgba(60,70,80,0.5)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(128, 128, 108, 0, 7);
            ctx.stroke();
            ctx.fillStyle = '#e02432';
            ctx.beginPath();
            [[146, 34], [82, 142], [120, 142], [104, 222], [176, 110], [134, 110]].forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
            ctx.fill();
        });
        const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.32, 0.13, 40), [
            this.shared.metal,
            new THREE.MeshStandardMaterial({ map: face, metalness: 0.55, roughness: 0.32 }),
            this.shared.metal
        ]);
        cell.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cell.geometry.attributes.position.count * 3).fill(0.8), 3));
        cell.rotation.x = Math.PI / 2;
        cell.position.z = 0.15;
        cell.castShadow = true;
        // Counter-turn so the bolt stands upright whichever way the trace leaves
        const upright = new THREE.Group();
        upright.rotation.z = -view.angle;
        upright.add(cell);
        view.group.add(upright);
        this.source = { view, ring: this.ringOn(view, 0xff3040), x: view.group.position.x, y: -view.group.position.y };
    }

    /** END: a glass bulb that lights when the circuit closes. */
    buildSink(view) {
        const k = new ModelKit('z');
        const m = new ModelKit('z');
        k.cyl(0.3, 0.33, 0.07, 0x1a1d22, 0, 0, 0.11, { seg: 32 });
        m.cyl(0.24, 0.24, 0.1, 0xd9a441, 0, 0, 0.17, { seg: 28 });
        m.ring(0.24, 0.018, 0xf0c060, 0, 0, 0.2);
        this.addKits(k, m, view.group);
        const glass = new THREE.Mesh(new THREE.SphereGeometry(0.27, 28, 20), this.shared.glass);
        glass.position.z = 0.4;
        glass.renderOrder = 4;
        const wire = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.017, 8, 24, Math.PI * 1.5), new THREE.MeshBasicMaterial({ toneMapped: false }));
        wire.position.z = 0.4;
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: ThreeKit.glowTexture(), color: 0xffe9a0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false }));
        halo.position.z = 0.45;
        halo.renderOrder = 19;
        view.group.add(wire, glass, halo);
        this.sink = { view, wire, halo, ring: this.ringOn(view, 0x3dff88), glow: 0, x: view.group.position.x, y: -view.group.position.y };
    }

    buildCursor() {
        const shape = [];
        const e = 0.5;
        const l = 0.2;
        const t = 0.045;
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sy]) => {
            shape.push([sx * (e - l / 2), sy * e, l + t, t], [sx * e, sy * (e - l / 2), t, l + t]);
        });
        const k = new ModelKit('z');
        shape.forEach(([x, y, w, h]) => k.box(w, h, 0.03, 0x6fffe0, x, y, 0));
        this.cursor = new THREE.Mesh(k.geometry({ shade: 0 }), ModelKit.material({ glow: 1.7 }));
        this.cursor.renderOrder = 6;
        this.root.add(this.cursor);
    }

    // ── Events from the game ────────────────────────────────────────

    turn(c, r, dir) {
        const v = this.tiles[r]?.[c];
        if (!v) return;
        v.target -= (dir * Math.PI) / 2;
        const x = v.group.position.x;
        const y = -v.group.position.y;
        for (let i = 0; i < 6; i++) {
            const a = Math.random() * 7;
            this.glow.add({ x: x + Math.cos(a) * this.game.tileSize * 0.45, y: y + Math.sin(a) * this.game.tileSize * 0.45, z: 8, vx: Math.cos(a) * 1.2, vy: Math.sin(a) * 1.2, life: 220, ramp: CB_SPARK, scale: 0.6 });
        }
    }

    /**
     * Send current down the chain of tiles. Returns how long the show lasts.
     * chain items: { c, r, forward }; leak is where the run breaks, if it does.
     */
    energize(chain, ok, leak) {
        const step = ok ? Math.max(24, Math.min(95, 1250 / chain.length)) : Math.max(18, Math.min(80, 650 / chain.length));
        this.lever = 1;
        this.flow = { chain, ok, leak, t: 0, step, done: false };
        chain.forEach((link, i) => {
            const u = this.tiles[link.r][link.c].glow.material.uniforms;
            u.uDir.value = link.forward ? 1 : -1;
            u.uAt.value = i;
            u.uColor.value.setRGB(...(ok ? [0.06, 0.85, 0.95] : [1.3, 0.32, 0.05]));
        });
        return chain.length * step + (ok ? 1150 : 1750);
    }

    /** Endless current for the title screen. */
    showcase(chain) {
        this.energize(chain, true, null);
        this.flow.loop = true;
        this.lever = 0;
    }

    explode(x, y) {
        this.shake = 15;
        this.blast.position.set(x, -y, 46);
        this.blaze = { x, y, t: 0, life: 1500 };
        const size = this.game.tileSize;
        for (let i = 0; i < 95; i++) {
            const a = Math.random() * Math.PI * 2;
            const v = 2 + Math.random() * 9;
            this.glow.add({ x, y, z: 12, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 2 + Math.random() * 7, gravity: 0.32, drag: 0.02, life: 450 + Math.random() * 650, ramp: CB_SPARK });
        }
        for (let i = 0; i < 26; i++) {
            const a = Math.random() * Math.PI * 2;
            const v = Math.random() * 3.6;
            this.glow.add({ x, y, z: 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1, drag: 0.06, life: 260 + Math.random() * 280, ramp: CB_FIRE, scale: 1.9 });
        }
        this.glow.add({ x, y, z: 20, life: 190, ramp: [[3, 2.4, 1.4, 1, 90], [1.6, 0.5, 0.05, 0, 230]] });
        const scorch = new THREE.Mesh(new THREE.PlaneGeometry(size * 1.9, size * 1.9), new THREE.MeshBasicMaterial({ map: this.scorchTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
        scorch.position.set(x, -y, size * 0.145);
        scorch.rotation.z = Math.random() * 7;
        scorch.renderOrder = 3;
        this.root.add(scorch);
    }

    scorchTexture() {
        if (!this.scorch) {
            const rand = ThreeKit.random(9);
            this.scorch = ThreeKit.canvasTexture(256, 256, (ctx) => {
                for (let i = 0; i < 90; i++) {
                    const a = rand() * 7;
                    const d = Math.pow(rand(), 1.6) * 92;
                    const r = 12 + rand() * 30 * (1 - d / 130);
                    const g = ctx.createRadialGradient(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 0, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, r);
                    g.addColorStop(0, 'rgba(12,8,5,0.4)');
                    g.addColorStop(1, 'rgba(12,8,5,0)');
                    ctx.fillStyle = g;
                    ctx.fillRect(0, 0, 256, 256);
                }
            });
            this.scorch.userData.shared = true;
        }
        return this.scorch;
    }

    endEffects() {
        this.flow = null;
        this.blaze = null;
        this.lever = 0;
        this.popup = null;
        if (this.sink) this.sink.glow = 0;
        this.tiles.flat().forEach((v) => { if (v) v.glow.visible = false; });
    }

    // ── Frame ───────────────────────────────────────────────────────

    update(dt) {
        this.time += dt;
        const g = this.game;
        const now = this.time / 1000;
        this.updateFlow(dt, now);
        this.updateBlaze(dt);

        const playing = g.gameState === 'playing';
        const ease = 1 - Math.pow(0.78, dt / 16.67);
        for (const v of this.tiles.flat()) {
            if (!v) continue;
            const tile = g.grid[v.r][v.c];
            const selected = playing && !g.energyLock && v.c === g.selCol && v.r === g.selRow && !tile.fixed;
            const off = v.target - v.angle;
            v.angle = Math.abs(off) < 0.004 ? v.target : v.angle + off * ease;
            v.lift += ((selected ? 0.05 : 0) + Math.min(0.16, Math.abs(off) * 0.16) - v.lift) * ease;
            v.group.rotation.z = v.angle;
            v.group.position.z = 0.4 + v.lift * g.tileSize;
            if (selected) this.cursor.position.set(v.group.position.x, v.group.position.y, v.group.position.z + g.tileSize * 0.09);
        }
        const cur = g.grid[g.selRow]?.[g.selCol];
        this.cursor.visible = playing && !g.energyLock && !!cur;
        if (cur?.fixed) this.cursor.position.set(g.boardX + (g.selCol + 0.5) * g.tileSize, -(g.boardY + (g.selRow + 0.5) * g.tileSize), g.tileSize * 0.09);
        this.cursor.scale.setScalar(g.tileSize * (1 + Math.sin(now * 6) * 0.015));

        const beat = 0.9 + 0.5 * Math.sin(now * 4);
        this.source.ring.mesh.material.color.copy(this.source.ring.color).multiplyScalar(1.1 + beat * 0.6);
        const s = this.sink;
        s.ring.mesh.material.color.copy(s.ring.color).multiplyScalar(0.7 + beat * 0.4 + s.glow * 1.5);
        s.wire.material.color.setRGB(0.5 + s.glow * 6, 0.3 + s.glow * 5, 0.15 + s.glow * 2.6);
        s.halo.material.opacity = s.glow * 0.8;
        s.halo.scale.setScalar(0.6 + s.glow * (2.4 + Math.sin(now * 21) * 0.08));
        this.bulbLight.position.set(s.x, -s.y, 70);
        this.bulbLight.intensity = s.glow * 520;

        const lit = this.flow?.ok && this.flow.done;
        this.leds.forEach(({ mesh, color }, i) => {
            const on = lit ? Math.floor(now * 14 + i) % 2 === 0 : this.blaze ? i === 0 && Math.floor(now * 10) % 2 : Math.floor(now * 2.5) % 5 === i;
            mesh.material.color.copy(color).multiplyScalar(on ? 2.2 : 0.22);
        });
        // The fuse goes when the current reaches the break, not when the lever drops
        const lives = g.gameState === 'menu' ? 2 : g.lives + (this.flow && !this.flow.ok && !this.flow.done ? 1 : 0);
        this.fuses.forEach((f, i) => {
            const alive = i < lives;
            f.wire.visible = alive;
            f.soot.visible = !alive;
            f.wire.material.color.setRGB(2.2 + beat * 0.4, 1.2 + beat * 0.2, 0.35);
        });
        this.fanSpeed += ((lit ? 0.55 : this.blaze ? 0.02 : 0.16) - this.fanSpeed) * 0.04;
        this.fan.rotation.z -= this.fanSpeed * (dt / 16.67);
        this.arm.rotation.x += ((this.lever ? 0 : 0.95) - this.arm.rotation.x) * (1 - Math.pow(0.7, dt / 16.67));

        this.shake *= Math.pow(0.9, dt / 16.67);
        const q = this.shake > 0.2 ? this.shake : 0;
        this.aimCamera((Math.random() - 0.5) * q, (Math.random() - 0.5) * q);
        const cam = this.graphics.camera;
        const scale = this.graphics.renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360));
        this.glow.setScale(scale);
        this.smoke.setScale(scale);
        this.glow.update(dt);
        this.smoke.update(dt);
        this.updateDisplays();
        this.updateOverlay(dt);
    }

    updateFlow(dt, now) {
        const f = this.flow;
        if (!f) return;
        f.t += dt;
        const head = f.t / f.step;
        f.chain.forEach((link, i) => {
            const v = this.tiles[link.r][link.c];
            const u = v.glow.material.uniforms;
            const fill = Math.min(1, head - i);
            v.glow.visible = fill > 0;
            u.uFill.value = fill;
            u.uTime.value = now;
            // A broken run flickers out once it has blown
            u.uPower.value = !f.ok && f.done ? Math.max(0, 1 - (f.t - f.doneAt) / 420) * (Math.random() < 0.7 ? 1 : 0.2) : 1;
        });
        const lead = f.chain[Math.min(f.chain.length - 1, Math.floor(head))];
        if (!f.done && lead) {
            const p = this.tiles[lead.r][lead.c].group.position;
            for (let i = 0; i < 2; i++) {
                const a = Math.random() * 7;
                this.glow.add({ x: p.x, y: -p.y, z: 12, vx: Math.cos(a) * 3.5, vy: Math.sin(a) * 3.5, vz: 2, gravity: 0.2, drag: 0.03, life: 300, ramp: f.ok ? CB_ZAP : CB_SPARK });
            }
        }
        if (f.done) {
            if (f.ok) this.sink.glow = Math.min(1, this.sink.glow + dt / 160) * (Math.random() < 0.04 ? 0.8 : 1);
            return;
        }
        if (head < f.chain.length) return;
        f.done = true;
        f.doneAt = f.t;
        if (f.ok) {
            if (f.loop) return;
            for (let i = 0; i < 70; i++) {
                const a = Math.random() * 7;
                const v = 2 + Math.random() * 7;
                this.glow.add({ x: this.sink.x, y: this.sink.y, z: 30, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: Math.random() * 5, gravity: 0.15, drag: 0.03, life: 500 + Math.random() * 500, ramp: i % 2 ? CB_ZAP : CB_SPARK });
            }
            this.game.onPowerArrived?.();
        } else {
            this.explode(f.leak.x, f.leak.y);
            this.game.onShortCircuit?.();
        }
    }

    updateBlaze(dt) {
        const b = this.blaze;
        this.blast.intensity *= Math.pow(0.86, dt / 16.67);
        if (!b) return;
        b.t += dt;
        const k = Math.max(0, 1 - Math.max(0, b.t - b.life * 0.65) / (b.life * 0.35));
        this.blast.intensity = Math.max(this.blast.intensity, (b.t < 120 ? 3000 : 620 * k) * (0.75 + Math.random() * 0.5));
        const spread = this.game.tileSize * (0.18 + Math.min(1, b.t / 500) * 0.32);
        const size = 0.75 + this.game.tileSize / 95;
        const rate = Math.ceil(5 * k * (dt / 16.67));
        for (let i = 0; i < rate; i++) {
            const o = (Math.random() + Math.random() - 1) * spread;
            this.glow.add({ x: b.x + o, y: b.y + 8 + (Math.random() - 0.5) * spread * 0.5, z: 14, vx: -o * 0.02, vy: -1.5 - Math.random() * 2.1, vz: 0.3, sway: 0.5 * Math.random(), life: 380 + Math.random() * 420, ramp: CB_FIRE, scale: size * (0.7 + Math.random() * 0.6) });
        }
        if (Math.random() < 0.5) this.smoke.add({ x: b.x + (Math.random() - 0.5) * spread, y: b.y - 34, z: 20, vx: 0.3 + Math.random() * 0.4, vy: -1.3 - Math.random(), sway: 0.4, life: 1300 + Math.random() * 700, ramp: CB_SMOKE, scale: size * 0.85 });
        if (Math.random() < 0.3 * k) {
            const a = Math.random() * 7;
            this.glow.add({ x: b.x, y: b.y, z: 12, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4 - 2, vz: 4, gravity: 0.3, life: 500, ramp: CB_SPARK });
        }
        if (b.t > b.life) this.blaze = null;
    }

    updateOverlay(dt) {
        const g = this.game;
        const s = g.gameState;
        let html = '';
        if (s === 'menu' || s === 'gameOver') {
            const best = Utils.formatScore(highScoreManager.getTopScore('circuit-breaker'));
            html = s === 'menu'
                ? `<h1><span>CIRCUIT</span><span>BREAKER</span></h1>
                   <div class="cb-how">
                       <div>${CB_ICONS.turn}<b>${isTouchPlay() ? 'TAP' : 'CLICK'}</b></div>
                       <i>${CB_ICONS.arrow}</i>
                       <div>${CB_ICONS.link}<b>CONNECT</b></div>
                       <i>${CB_ICONS.arrow}</i>
                       <div>${CB_ICONS.bulb}<b>THROW</b></div>
                   </div>`
                : `<h2>BURNED OUT</h2><h3>${Utils.formatScore(g.score)}</h3>`;
            html += `<div class="go-start">${startLabel()}</div><small>BEST ${best}</small>`;
        } else if (s === 'paused') {
            html = '<h2>PAUSED</h2>';
        }
        this.overlay.set('screen', html, html ? `cb-screen ${s}` : '');
        if (this.popup && (this.popup.life -= dt) <= 0) this.popup = null;
        this.overlay.set('popup', this.popup ? `<b>${this.popup.text}</b>` : '', `cb-popup ${this.popup?.tone || ''}`);
    }

    destroy() {
        this.overlay.destroy();
        this.graphics.scene.environment = null;
        this.env.dispose();
        ThreeKit.dispose(this.root);
        ThreeKit.dispose(this.fxRoot);
    }
}

const CB_ICONS = {
    turn: '<svg viewBox="0 0 48 48"><path d="M24 7v11q0 6 6 6h11" fill="none" stroke="#f2b84a" stroke-width="8"/><path d="M12 24a14 14 0 0 0 20 14" fill="none" stroke="#fff" stroke-width="4"/><path d="M30 31l8 5-7 7z" fill="#fff"/></svg>',
    link: '<svg viewBox="0 0 48 48"><path d="M8 10h14q6 0 6 6v16q0 6 6 6h6" fill="none" stroke="#5dffd0" stroke-width="7"/><circle cx="8" cy="10" r="6" fill="#ff4050"/><circle cx="41" cy="38" r="6" fill="#4dff90"/></svg>',
    bulb: '<svg viewBox="0 0 48 48"><path d="M24 5a14 14 0 0 0-8 25q2 2 2 5h12q0-3 2-5a14 14 0 0 0-8-25z" fill="#ffe27a"/><path d="M18 38h12M20 43h8" stroke="#c9d2da" stroke-width="4"/><path d="M26 12l-7 10h5l-2 8 8-11h-5z" fill="#e0861a"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="M4 12h12M11 5l7 7-7 7" fill="none" stroke="#fff" stroke-width="4"/></svg>'
};
