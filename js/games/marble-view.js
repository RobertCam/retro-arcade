/**
 * Everything Marble Noble draws: glass marbles, the turned board, the study it
 * stands in, camera and picture menus. The rules live in marble-noble.js.
 * The board's top face is y = 0 and its centre is the origin.
 */
const MN_LIGHT = [-0.5, 0.78, 0.38];
const MN_GROOVE = 6.35;

/** kind: 0 cat's eye, 1 threaded swirl, 2 galaxy, 3 agate */
const MN_GLASS = [
    { kind: 0, a: 0xff0a1c, b: 0xffb400, tint: 0x5fae98 },
    { kind: 1, a: 0x0a3cff, b: 0xeaf4ff, tint: 0x1c50c8 },
    { kind: 0, a: 0x00a83c, b: 0xd8ff20, tint: 0x4fae78 },
    { kind: 3, a: 0xf09a08, b: 0x5a1c02, tint: 0xffe8b0 },
    { kind: 1, a: 0x8a14f0, b: 0xff9cf0, tint: 0x5a18a0 },
    { kind: 0, a: 0x00b4d0, b: 0x0a30d8, tint: 0x58a8b8 },
    { kind: 1, a: 0xff4a00, b: 0xffeaa0, tint: 0xb84a10 },
    { kind: 3, a: 0xf4f0e8, b: 0x4a5468, tint: 0xffffff },
    { kind: 2, a: 0x1030ff, b: 0xb020ff, tint: 0x080c30 },
    { kind: 0, a: 0xff1a80, b: 0xffffff, tint: 0xc07090 }
];

class MarbleView {
    constructor(game) {
        this.game = game;
        this.graphics = game.graphics;
        this.t = 0;
        this.radius = 0.52;
        this.restY = 0.22;
        this.marbles = new Map();
        this.taken = [];
        this.cam = { yaw: 0.2, pitch: 1.02, radius: 22 };
        this.view = { yaw: 0.2, pitch: 0.5, radius: 27, y: 1 };
        const { scene, lights, renderer, camera } = this.graphics;
        const fx = this.graphics.getScreenEffects();
        if (fx) {
            fx.crtScanlineIntensity = 0;
            fx.crtCurvature = 0;
            fx.crtVignetteIntensity = 0.35;
        }
        ThreeKit.addBloom(this.graphics, 0.28, 0.6, 1);
        renderer.toneMappingExposure = 1.05;
        scene.background = new THREE.Color(0x120806);
        scene.fog = new THREE.Fog(0x120806, 50, 120);
        scene.environment = ThreeKit.studioEnvironment(renderer, 0x2a1810, [
            [5, 7, -7, 8, 5, 9, 0xfff2dc], [5, 7, -1.5, 9, 6, 7, 0xfff2dc], [6, 4, 8, 3, -6, 4, 0xff8a34], [16, 6, 0, 2, -12, 0.7, 0xb0602c], [16, 6, 0, 2, 12, 0.6, 0x5a7ab8]
        ]);
        scene.environmentIntensity = 0.5;
        lights.ambient.color.setHex(0xffdcb8);
        lights.ambient.intensity = 0.55;
        lights.key.color.setHex(0xffecd0);
        lights.key.intensity = 2.6;
        lights.key.position.set(...MN_LIGHT).multiplyScalar(34);
        lights.fill.intensity = 0;
        lights.rim.color.setHex(0x6a8cff);
        lights.rim.intensity = 0.5;
        lights.rim.position.set(20, 12, -16);
        ThreeKit.setupShadows(this.graphics, lights.key, 18, 2048);
        Object.assign(lights.key.shadow.camera, { near: 5, far: 80 });
        lights.key.shadow.normalBias = 0.03;
        lights.key.shadow.camera.updateProjectionMatrix();
        camera.fov = 40;
        camera.near = 0.5;
        camera.far = 260;

        this.root = new THREE.Group();
        scene.add(this.root);
        this.ball = new THREE.SphereGeometry(this.radius, 40, 30);
        this.ball.userData.shared = true;
        this.glass = MN_GLASS.map((g) => this.glassMaterial(g));
        this.buildRoom();
        this.buildTable();
        this.balls = new THREE.Group();
        this.root.add(this.balls);
        this.buildMarks();
        this.sparks = new SoftParticles(this.root, 700, true);
        this.ray = new THREE.Raycaster();
        this.overlay = new GameOverlay(game.canvas, 'marble-overlay');
        this.onClick = (e) => this.click(e);
        this.overlay.root.addEventListener('click', this.onClick);
        document.getElementById('game-stats-panel')?.classList.add('gone');
        this.art = this.takePortraits();
    }

    // ── Glass ───────────────────────────────────────────────────────

    /** Physical glass outside; the swirl inside is traced along the bent ray. */
    glassMaterial({ kind, a, b, tint }) {
        const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.15 });
        m.userData.shared = true;
        const u = {
            uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uTint: { value: new THREE.Color(tint) },
            uR: { value: this.radius }, uSun: { value: new THREE.Vector3(...MN_LIGHT).normalize() }
        };
        m.onBeforeCompile = (s) => {
            Object.assign(s.uniforms, u);
            s.vertexShader = s.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vO, vEyeO, vSunO; uniform vec3 uSun; uniform float uR;')
                .replace('#include <begin_vertex>', `#include <begin_vertex>
                    vO = position / uR;
                    vEyeO = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz / uR;
                    vSunO = normalize(transpose(mat3(modelMatrix)) * uSun);`);
            s.fragmentShader = s.fragmentShader
                .replace('#include <common>', `#include <common>
                    varying vec3 vO, vEyeO, vSunO; uniform vec3 uA, uB, uTint;
                    float mh(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
                    float mn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
                        return mix(mix(mix(mh(i), mh(i + vec3(1,0,0)), f.x), mix(mh(i + vec3(0,1,0)), mh(i + vec3(1,1,0)), f.x), f.y),
                            mix(mix(mh(i + vec3(0,0,1)), mh(i + vec3(1,0,1)), f.x), mix(mh(i + vec3(0,1,1)), mh(i + vec3(1,1,1)), f.x), f.y), f.z); }
                    vec4 stuff(vec3 p) {
                        float r = length(p.xz);
                        float a = atan(p.z, p.x) + p.y * 1.9;
                        #if ${kind} == 0
                            // Three twisted vanes
                            float q = abs(sin(a * 1.5)) * r;
                            float d = smoothstep(0.13, 0.03, q) * smoothstep(0.74, 0.6, length(p * vec3(1.0, 0.85, 1.0)));
                            return vec4(mix(uA, uB, smoothstep(0.25, 0.6, r)), d * 0.75);
                        #elif ${kind} == 1
                            // Solid core wrapped in outer threads
                            float core = smoothstep(0.34, 0.26, r) * smoothstep(0.9, 0.7, abs(p.y));
                            float thread = smoothstep(0.3, 0.12, abs(sin(a * 3.0))) * smoothstep(0.1, 0.03, abs(r - 0.72 * sqrt(max(0.0, 1.0 - p.y * p.y * 0.9))));
                            return vec4(mix(uA, uB, thread), max(core * 0.8, thread * 0.8));
                        #else
                            float c = mn(p * 3.2 + mn(p * 2.0) * 3.0);
                            vec3 cell = floor(p * 7.0); float star = step(0.88, mh(cell + 0.5)) * smoothstep(0.3, 0.12, length(fract(p * 7.0) - 0.5));
                            return vec4(mix(uA, uB, smoothstep(0.35, 0.65, c)) + star * 1.6, smoothstep(0.5, 0.85, c) * 0.16 + star * 0.7);
                        #endif
                    }`)
                .replace('#include <color_fragment>', `#include <color_fragment>
                    vec3 inside;
                    {
                        vec3 nO = normalize(vO);
                        vec3 rd = refract(normalize(vO - vEyeO), nO, 0.68);
                        float len = -2.0 * dot(nO, rd);
                        #if ${kind} == 3
                            float band = mn(nO * 1.6 + mn(nO * 2.4) * 1.8);
                            band = smoothstep(0.2, 0.8, 0.5 + 0.5 * sin(band * 22.0));
                            inside = mix(uB, uA, band * 0.85 + 0.12);
                        #else
                            vec3 sum = vec3(0.0); float al = 0.0;
                            for (int i = 0; i < 18; i++) {
                                vec4 s = stuff(nO + rd * len * (float(i) + 0.5) / 18.0);
                                sum += (1.0 - al) * s.rgb * s.a; al += (1.0 - al) * s.a;
                            }
                            // Light gathers on the side facing away from the lamp
                            float gather = pow(max(0.0, dot(nO + rd * len, -vSunO) * 0.5 + 0.5), 3.0);
                            inside = sum + (1.0 - al) * uTint * (0.05 + 0.6 * gather);
                        #endif
                    }
                    diffuseColor.rgb = inside;`)
                .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += inside * ${kind === 3 ? '0.03' : '0.2'};`);
        };
        m.customProgramCacheKey = () => `marble${kind}`;
        return m;
    }

    marble(index) {
        const m = new THREE.Mesh(this.ball, this.glass[index % this.glass.length]);
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData.look = index % this.glass.length;
        const r = ThreeKit.random(index * 13 + 7);
        m.rotation.set(r() * 6, r() * 6, r() * 6);
        return m;
    }

    // ── The study ───────────────────────────────────────────────────

    buildRoom() {
        this.room = new THREE.Group();
        this.root.add(this.room);
        const Y = -24;
        const wood = MouseModels.floorTexture('walnut');
        wood.repeat.set(7, 7);
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(170, 170), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.6 }));
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = Y;
        const rug = new THREE.Mesh(new THREE.CircleGeometry(38, 64), new THREE.MeshStandardMaterial({
            roughness: 1,
            map: ThreeKit.canvasTexture(1024, 1024, (c) => {
                c.translate(512, 512);
                [[512, '#3a0c10'], [490, '#c89a48'], [478, '#6a1418'], [410, '#143a2c'], [396, '#c89a48'], [388, '#7a1c20'], [210, '#c89a48'], [202, '#143a2c']].forEach(([r, color]) => { c.fillStyle = color; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); });
                for (let i = 0; i < 36; i++) {
                    c.save();
                    c.rotate((i / 36) * Math.PI * 2);
                    c.fillStyle = i % 2 ? '#e0b868' : '#2f6a50';
                    c.beginPath();
                    c.ellipse(444, 0, 22, 12, 0, 0, 7);
                    c.fill();
                    if (i % 3 === 0) {
                        c.fillStyle = '#d8a850';
                        c.beginPath();
                        c.ellipse(300, 0, 58, 17, 0, 0, 7);
                        c.fill();
                        c.fillStyle = '#7a1c20';
                        c.beginPath();
                        c.ellipse(300, 0, 36, 9, 0, 0, 7);
                        c.fill();
                    }
                    c.restore();
                }
            })
        }));
        rug.rotation.x = -Math.PI / 2;
        rug.position.y = Y + 0.05;
        this.room.add(floor, rug);

        const paper = ThreeKit.canvasTexture(256, 256, (c) => {
            c.fillStyle = '#17382c';
            c.fillRect(0, 0, 256, 256);
            c.fillStyle = '#1e4636';
            c.fillRect(0, 0, 128, 256);
            c.fillStyle = '#a8853e';
            [[64, 64], [192, 192]].forEach(([x, y]) => {
                c.save();
                c.translate(x, y);
                [0, 0.6, -0.6].forEach((a) => { c.save(); c.rotate(a); c.beginPath(); c.ellipse(0, -20, 7, 24, 0, 0, 7); c.fill(); c.restore(); });
                c.fillRect(-15, 4, 30, 5);
                c.restore();
            });
        }, { repeat: true });
        paper.repeat.set(14, 6);
        const k = new ModelKit('y');
        const glow = new ModelKit('y');
        [[0, -62, 0], [0, 62, Math.PI], [-62, 0, Math.PI / 2], [62, 0, -Math.PI / 2]].forEach(([x, z, ry]) => {
            const wall = new THREE.Mesh(new THREE.PlaneGeometry(130, 60), new THREE.MeshStandardMaterial({ map: paper, roughness: 0.9 }));
            wall.position.set(x, Y + 30, z);
            wall.rotation.y = ry;
            this.room.add(wall);
            k.at(x, Y, z, (w) => {
                w.box(130, 15, 1, 0x4a2412, 0, 7.5, 0.5);
                w.box(130, 1.2, 2, 0x7a4220, 0, 15.4, 0.8);
                for (let i = 0; i < 12; i++) w.box(8, 10, 0.5, 0x5c3018, -58 + i * 10.6, 7.4, 1.1);
            }, { ry });
        });
        const S = 1.65;
        [['fireplace', 0, -56, 0], ['bookcase', -36, -57, 0], ['bookcase', 36, -57, 0], ['armchair', -34, -26, 0.8], ['armchair', 36, -24, -0.9], ['lamp', 52, -46, 0], ['clock', -56, -40, 0.7], ['bookcase', -57, 14, 1.57], ['bookcase', 57, 14, -1.57], ['table', 0, 54, 3.14]].forEach(([name, x, z, ry]) => {
            glow.stack.push(new THREE.Matrix4().makeRotationY(ry).scale(new THREE.Vector3(S, S, S)).setPosition(x, Y, z));
            k.at(x, Y, z, (f) => MouseModels.furniture[name](f, glow), { ry, s: S });
            glow.stack.pop();
        });
        this.room.add(k.mesh({ roughness: 0.65, shade: 0, cast: false }), glow.mesh({ glow: 1.7, shade: 0, cast: false }));
        this.fire = new THREE.PointLight(0xff7a2a, 1600, 90, 1.5);
        this.fire.position.set(0, Y + 9, -47);
        this.room.add(this.fire);
    }

    buildTable() {
        const g = new THREE.Group();
        this.table = g;
        this.root.add(g);
        const map = ThreeKit.canvasTexture(2048, 2048, (c, w) => {
            this.grain(c, w, '#4a2110', 26, 5);
            c.translate(w / 2, w / 2);
            const leather = c.createRadialGradient(0, 0, 100, 0, 0, 790);
            leather.addColorStop(0, '#1f5a40');
            leather.addColorStop(1, '#0e3424');
            c.fillStyle = leather;
            c.beginPath();
            c.arc(0, 0, 790, 0, 7);
            c.fill();
            const r = ThreeKit.random(5);
            for (let i = 0; i < 9000; i++) {
                const a = r() * 6.3;
                const d = Math.sqrt(r()) * 786;
                c.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.13)' : 'rgba(150,230,190,0.05)';
                c.fillRect(Math.cos(a) * d, Math.sin(a) * d, 3, 3);
            }
            c.strokeStyle = '#d8a848';
            [[790, 9], [768, 3], [716, 3]].forEach(([d, lw]) => { c.lineWidth = lw; c.beginPath(); c.arc(0, 0, d, 0, 7); c.stroke(); });
            c.fillStyle = '#d8a848';
            for (let i = 0; i < 60; i++) {
                c.save();
                c.rotate((i / 60) * Math.PI * 2);
                c.translate(742, 0);
                c.beginPath();
                c.moveTo(-15, 0);
                c.lineTo(0, -9);
                c.lineTo(15, 0);
                c.lineTo(0, 9);
                c.fill();
                c.restore();
            }
        });
        const R = 17;
        const top = new THREE.LatheGeometry([[0, 0], [16.4, 0], [16.8, -0.1], [17, -0.35], [16.9, -0.7], [16.5, -0.8], [16.6, -1.2], [16, -1.5], [2.4, -1.7], [1.6, -5], [2.2, -9], [1.5, -14], [3, -20], [7, -22.4], [0, -22.4]].map(([x, y]) => new THREE.Vector2(x, y)), 96);
        this.planar(top, R);
        const table = new THREE.Mesh(top, new THREE.MeshStandardMaterial({ map, roughness: 0.5, side: THREE.DoubleSide }));
        table.position.y = -1.3;
        table.receiveShadow = true;
        g.add(table);

        const k = new ModelKit('y');
        const glow = new ModelKit('y');
        const T = -1.3;
        // Candlestick
        k.at(-13.2, T, -2.6, (c) => {
            c.cyl(1.5, 1.7, 0.25, 0xd8a840, 0, 0.13, 0, { seg: 32 });
            c.cyl(0.35, 0.8, 0.7, 0xd8a840, 0, 0.6, 0, { seg: 24 });
            c.ball(0.5, 0xe8bc58, 0, 1.2, 0, { seg: 20 });
            c.cyl(0.75, 0.4, 0.5, 0xd8a840, 0, 1.75, 0, { seg: 24 });
            c.cyl(0.48, 0.5, 2.8, 0xf8ecd0, 0, 3.3, 0, { seg: 22 });
            c.ball(0.17, 0xf8ecd0, 0.46, 3.9, 0.1, { sy: 2.6 });
            c.cyl(0.04, 0.04, 0.35, 0x201410, 0, 4.85, 0);
            c.ring(0.6, 0.13, 0xd8a840, 1.9, 0.5, 0, { rx: Math.PI / 2 });
        });
        // Open book
        k.at(10.9, T, -5.6, (b) => {
            b.box(5.6, 0.14, 3.9, 0x7a1c20, 0, 0.07, 0);
            [-1, 1].forEach((s) => {
                b.box(2.6, 0.36, 3.6, 0xf4e8c8, s * 1.34, 0.3, 0, { rz: s * 0.05 });
                for (let i = 0; i < 9; i++) if (!(s > 0 && i < 4)) b.box(i % 4 === 3 ? 1.3 : 2, 0.02, 0.07, 0x5a4a3a, s * 1.34, 0.5 + s * 0.0, -1.3 + i * 0.32, { rz: s * 0.05 });
            });
            b.gem(0.75, 0xa83a2a, 1.34, 0.5, -0.8, { sy: 0.02 });
            b.box(0.24, 0.03, 4.8, 0xc83038, 0.1, 0.52, 0.5);
        }, { ry: -0.55 });
        // Pocket watch and chain
        k.at(10.8, T, 5.2, (w) => {
            w.cyl(1.15, 1.15, 0.3, 0xe0b048, 0, 0.18, 0, { seg: 40 });
            w.cyl(0.98, 0.98, 0.04, 0xfff8e4, 0, 0.35, 0, { seg: 40 });
            w.ring(1.08, 0.1, 0xf0c860, 0, 0.34, 0, { seg: 40 });
            for (let i = 0; i < 12; i++) w.box(0.05, 0.02, i % 3 ? 0.13 : 0.24, 0x20140c, Math.sin(i * 0.5236) * 0.8, 0.38, Math.cos(i * 0.5236) * 0.8, { ry: i * 0.5236 });
            w.box(0.06, 0.02, 0.7, 0x20140c, 0.12, 0.39, -0.3, { ry: -0.4 });
            w.box(0.08, 0.02, 0.48, 0x20140c, 0.18, 0.39, 0.1, { ry: 1.1 });
            w.ring(0.28, 0.07, 0xe0b048, 0, 0.18, -1.4);
            for (let i = 0; i < 16; i++) w.ring(0.16, 0.045, 0xe0b048, Math.sin(i * 0.33) * 1.5, 0.08, -1.8 - i * 0.2, { sx: 0.7, rz: i % 2 ? 0.7 : 0 });
        }, { ry: 0.5 });
        // Spectacles
        k.at(4.4, T, -11.6, (s) => {
            [-1, 1].forEach((d) => {
                s.ring(0.75, 0.07, 0xd8b050, d * 0.95, 0.75, 0, { rx: Math.PI / 2 - 0.2, seg: 30 });
                s.cyl(0.05, 0.05, 3, 0xd8b050, d * 1.7, 0.5, -1.5, { rx: Math.PI / 2 + 0.24 });
            });
            s.ring(0.24, 0.06, 0xd8b050, 0, 0.9, 0, { rx: Math.PI / 2, arc: Math.PI });
        }, { ry: 0.3 });
        // Velvet pouch the marbles came in
        k.at(-10.9, T, 5, (p) => {
            p.ball(1.7, 0x6a1a5a, 0, 1, 0, { seg: 26, sy: 0.68, sz: 1.1 });
            p.cyl(0.95, 0.55, 0.9, 0x7a2468, 0.9, 1.75, 0.7, { rz: -0.7, rx: 0.5, seg: 14 });
            p.ring(0.6, 0.1, 0xe8b850, 0.65, 1.5, 0.5, { rz: -0.7, rx: 0.5 });
            for (let i = 0; i < 8; i++) p.ball(0.4, 0x742064, Math.cos(i * 0.785) * 1.35, 0.6, Math.sin(i * 0.785) * 1.45, { sy: 1.5 });
        });
        // Cup and saucer
        k.at(-8.2, T, -10.6, (c) => {
            c.cyl(1.7, 1.1, 0.24, 0xf4ece0, 0, 0.14, 0, { seg: 36 });
            c.ring(1.62, 0.06, 0xd8a840, 0, 0.27, 0, { seg: 36 });
            c.cyl(1.05, 0.62, 1.15, 0xf4ece0, 0, 0.85, 0, { seg: 32 });
            c.ring(1.05, 0.07, 0xd8a840, 0, 1.43, 0, { seg: 32 });
            c.cyl(0.96, 0.96, 0.02, 0x7a3a10, 0, 1.4, 0, { seg: 32 });
            c.ring(0.36, 0.09, 0xf4ece0, 1.15, 0.9, 0, { rx: Math.PI / 2, seg: 20 });
        });
        glow.ball(0.26, 0xffc050, -13.2, T + 5.25, -2.6, { sy: 2.2 });
        const things = k.mesh({ roughness: 0.36, metalness: 0.12, shade: 0 });
        this.flame = glow.mesh({ glow: 1.8, shade: 0, cast: false });
        g.add(things, this.flame);
        [[-8.7, 7.2, 1], [-9.6, 7.9, 4], [-7.9, 8.3, 2], [-12.4, 7.6, 8], [9.4, 8.2, 6]].forEach(([x, z, i]) => {
            const m = this.marble(i);
            m.position.set(x, T + this.radius, z);
            g.add(m);
        });
        this.candle = new THREE.PointLight(0xffa040, 90, 26, 1.6);
        this.candle.position.set(-13.2, T + 5.8, -2.6);
        this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: ThreeKit.glowTexture(), color: 0xff9a30, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
        this.halo.position.copy(this.candle.position);
        this.halo.scale.setScalar(6);
        g.add(this.candle, this.halo);
    }

    /** Lay a texture flat across a shape of the given radius. */
    planar(geo, R) {
        const p = geo.attributes.position;
        const uv = geo.attributes.uv;
        for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * R) + 0.5, 0.5 - p.getZ(i) / (2 * R));
    }

    grain(c, w, base, light, seed) {
        const r = ThreeKit.random(seed);
        c.fillStyle = base;
        c.fillRect(0, 0, w, w);
        for (let i = 0; i < 520; i++) {
            const y = r() * w;
            c.strokeStyle = r() < 0.55 ? `rgba(24,8,2,${0.05 + r() * 0.2})` : `rgba(255,190,110,${(0.02 + r() * 0.1) * (light / 26)})`;
            c.lineWidth = 1 + r() * r() * 9;
            c.beginPath();
            c.moveTo(0, y);
            const bend = (r() - 0.5) * 70;
            c.bezierCurveTo(w * 0.3, y + bend, w * 0.65, y - bend, w, y + (r() - 0.5) * 40);
            c.stroke();
        }
    }

    // ── The board ───────────────────────────────────────────────────

    outline(c, id, px, grow) {
        const s = this.game.spacing;
        c.beginPath();
        if (id === 'triangle') {
            const h = (s * Math.sqrt(3)) / 2;
            const d = 0.95 + grow;
            [[0, -2 * h - d * 1.75], [2 * s + d * 1.6, 2 * h + d * 0.85], [-2 * s - d * 1.6, 2 * h + d * 0.85]].forEach(([x, z]) => c.lineTo(x * px, z * px));
        } else {
            const a = 1.5 * s + grow;
            const b = 3.5 * s + grow;
            const m = 2.5 * s + grow;
            const path = id === 'french'
                ? [[-a, -b], [a, -b], [a, -m], [m, -m], [m, -a], [b, -a], [b, a], [m, a], [m, m], [a, m], [a, b], [-a, b], [-a, m], [-m, m], [-m, a], [-b, a], [-b, -a], [-m, -a], [-m, -m], [-a, -m]]
                : [[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]];
            path.forEach(([x, z]) => c.lineTo(x * px, z * px));
        }
        c.closePath();
    }

    boardMesh(id, cells) {
        const g = new THREE.Group();
        const R = 7.7;
        const map = ThreeKit.canvasTexture(2048, 2048, (c, w) => {
            const px = w / (2 * R);
            this.grain(c, w, '#8a4a20', 40, 11);
            c.translate(w / 2, w / 2);
            // Pale inlay in the shape of the puzzle, edged in brass
            c.save();
            c.beginPath();
            c.arc(0, 0, 5.52 * px, 0, 7);
            c.clip();
            this.outline(c, id, px, 0.06);
            c.save();
            c.clip();
            c.translate(-w / 2, -w / 2);
            this.grain(c, w, '#d89a54', 40, 23);
            c.restore();
            [[0.06, 15, '#2a1006'], [0.06, 8, '#f0c868'], [-0.12, 3, '#7a4418']].forEach(([grow, lw, color]) => {
                this.outline(c, id, px, grow);
                c.lineWidth = lw;
                c.strokeStyle = color;
                c.stroke();
            });
            c.restore();
            const star = (x, z, r, turn) => {
                c.save();
                c.translate(x * px, z * px);
                c.rotate(turn);
                for (let i = 0; i < 16; i++) {
                    c.rotate(Math.PI / 8);
                    const len = r * px * (i % 2 ? 0.62 : 1);
                    c.fillStyle = i % 2 ? '#e8b85a' : '#2a1006';
                    c.beginPath();
                    c.moveTo(0, 0);
                    c.lineTo(len * 0.3, len * 0.11);
                    c.lineTo(len, 0);
                    c.fill();
                    c.fillStyle = i % 2 ? '#b07a28' : '#e8c078';
                    c.beginPath();
                    c.moveTo(0, 0);
                    c.lineTo(len * 0.3, -len * 0.11);
                    c.lineTo(len, 0);
                    c.fill();
                }
                c.restore();
            };
            if (id === 'english') [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([x, z]) => star(x * 3.42, z * 3.42, 0.95, 0.39));
            if (id === 'triangle') [[0, 3.85, 0.95], [3.55, -1.75, 1.15], [-3.55, -1.75, 1.15]].forEach(([x, z, r]) => star(x, z, r, 0));
            c.strokeStyle = '#f0c868';
            [[5.5, 6], [7.02, 5]].forEach(([r, lw]) => { c.lineWidth = lw; c.beginPath(); c.arc(0, 0, r * px, 0, 7); c.stroke(); });
        });
        const wood = new THREE.MeshPhysicalMaterial({ map, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.25 });
        const face = new THREE.Shape();
        face.absarc(0, 0, 5.62, 0, Math.PI * 2);
        const cup = new THREE.SphereGeometry(0.56, 30, 12, 0, Math.PI * 2, Math.PI * 0.63, Math.PI * 0.37);
        const cups = new THREE.InstancedMesh(cup, new THREE.MeshStandardMaterial({ color: 0x6a3414, roughness: 0.5, side: THREE.BackSide }), cells.length);
        const lips = new THREE.InstancedMesh(new THREE.TorusGeometry(0.53, 0.035, 8, 36).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe0b050, roughness: 0.25, metalness: 0.6 }), cells.length);
        cells.forEach((cell, i) => {
            const p = this.game.cellWorld(cell.r, cell.c, id);
            const hole = new THREE.Path();
            hole.absarc(p.x, -p.z, 0.515, 0, Math.PI * 2, true);
            face.holes.push(hole);
            cups.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, 0.22, p.z));
            lips.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, 0.005, p.z));
        });
        const top = new THREE.ShapeGeometry(face, 40);
        top.rotateX(-Math.PI / 2);
        this.planar(top, R);
        const rim = new THREE.LatheGeometry([[5.6, 0], [5.72, 0], [5.8, -0.03], [5.92, -0.2], [6.1, -0.36], [6.35, -0.42], [6.6, -0.36], [6.78, -0.2], [6.9, -0.03], [6.98, 0.04], [7.15, 0.06], [7.35, 0], [7.5, -0.15], [7.47, -0.38], [7.3, -0.5], [7.48, -0.66], [7.6, -0.85], [7.45, -1.05], [7.1, -1.12], [6.4, -1.12]].map(([x, y]) => new THREE.Vector2(x, y)), 120);
        this.planar(rim, R);
        [new THREE.Mesh(top, wood), new THREE.Mesh(rim, wood)].forEach((m) => { m.castShadow = true; m.receiveShadow = true; g.add(m); });
        wood.side = THREE.DoubleSide;
        cups.receiveShadow = true;
        g.add(cups, lips);
        const feet = new ModelKit('y');
        for (let i = 0; i < 4; i++) feet.ball(0.6, 0xd8a840, Math.cos(i * 1.571 + 0.785) * 5.6, -1.2, Math.sin(i * 1.571 + 0.785) * 5.6, { sy: 0.5 });
        g.add(feet.mesh({ roughness: 0.3, metalness: 0.5 }));
        return g;
    }

    setBoard() {
        if (this.board) ThreeKit.dispose(this.board);
        this.board = this.boardMesh(this.game.variantId, this.game.cells);
        this.root.add(this.board);
    }

    /** Small pictures of the three boards for the menu. */
    takePortraits() {
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x123626);
        scene.environment = this.graphics.scene.environment;
        scene.environmentIntensity = 0.6;
        const key = new THREE.DirectionalLight(0xffecd0, 2.8);
        key.position.set(-8, 14, 7);
        scene.add(key, new THREE.AmbientLight(0xffdcb8, 0.8));
        const camera = new THREE.PerspectiveCamera(36, 4 / 3, 0.5, 100);
        camera.position.set(0, 21, 13);
        camera.lookAt(0, -0.3, 0.25);
        const art = {};
        Object.values(this.game.variants()).forEach((spec) => {
            const cells = this.game.collectCells(spec.id);
            const g = this.boardMesh(spec.id, cells);
            cells.forEach((cell, i) => {
                if (cell.r === spec.startEmpty.r && cell.c === spec.startEmpty.c) return;
                const m = this.marble(i);
                const p = this.game.cellWorld(cell.r, cell.c, spec.id);
                m.position.set(p.x, this.restY, p.z);
                g.add(m);
            });
            scene.add(g);
            art[spec.id] = ThreeKit.snapshot(this.graphics, scene, camera, 320);
            ThreeKit.dispose(g);
        });
        return art;
    }

    // ── Marbles on the board ────────────────────────────────────────

    buildMarks() {
        const ring = new THREE.TorusGeometry(0.64, 0.07, 10, 44);
        ring.rotateX(Math.PI / 2);
        ring.userData.shared = true;
        const mat = (c) => Object.assign(new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(1.25), transparent: true, toneMapped: false, depthWrite: false }), { userData: { shared: true } });
        this.markMats = { pick: mat(0xffd060), goal: mat(0x18f070), can: mat(0x18a0ff), home: mat(0xe8b050) };
        this.marks = Array.from({ length: 44 }, () => {
            const m = new THREE.Mesh(ring, this.markMats.pick);
            m.visible = false;
            this.root.add(m);
            return m;
        });
        // Coloured light thrown through each marble
        const spot = new THREE.PlaneGeometry(1, 1);
        spot.rotateX(-Math.PI / 2);
        this.spots = new THREE.InstancedMesh(spot, new THREE.MeshBasicMaterial({ map: ThreeKit.glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.42 }), 60);
        this.spots.setColorAt(0, new THREE.Color(1, 1, 1));
        this.spots.frustumCulled = false;
        this.root.add(this.spots);
        this.tmp = new THREE.Object3D();
    }

    home(key) {
        const { r, c } = this.game.parseKey(key);
        const p = this.game.cellWorld(r, c);
        return new THREE.Vector3(p.x, this.restY, p.z);
    }

    /** Place number n in the groove, filling from the front. */
    groove(n) {
        const count = this.game.cells.length;
        const side = n % 2 ? 1 : -1;
        const a = Math.PI / 2 + side * Math.ceil(n / 2) * ((Math.PI * 2) / Math.max(38, count));
        return new THREE.Vector3(Math.cos(a) * MN_GROOVE, 0.12, Math.sin(a) * MN_GROOVE);
    }

    fill() {
        [...this.marbles.values(), ...this.taken].forEach((m) => m.removeFromParent());
        this.marbles.clear();
        this.taken = [];
        this.moving = null;
        this.game.cells.forEach((cell, i) => {
            const m = this.marble(i);
            m.position.copy(this.home(cell.key));
            m.userData.key = cell.key;
            m.userData.drop = 1 + i * 0.045;
            this.balls.add(m);
            this.marbles.set(cell.key, m);
        });
    }

    /** Animations: { u, ms, parts: [{ m, from, to, hop, late }] } */
    animate(ms, parts, done) {
        this.moving = { t: 0, ms, done, parts: parts.map((p) => ({ late: 0, ...p, from: p.m.position.clone() })) };
    }

    lift(key, done) {
        const m = this.marbles.get(key);
        this.marbles.delete(key);
        this.taken.push(m);
        this.animate(620, [{ m, to: this.groove(0), hop: 2.6 }], done);
    }

    jump(jump, done) {
        const m = this.marbles.get(jump.from);
        const over = this.marbles.get(jump.over);
        this.marbles.delete(jump.from);
        this.marbles.delete(jump.over);
        this.marbles.set(jump.to, m);
        m.userData.key = jump.to;
        const slot = this.groove(this.taken.length);
        this.taken.push(over);
        this.animate(640, [{ m, to: this.home(jump.to), hop: 1.5, span: 0.6 }, { m: over, to: slot, hop: 2.4, late: 0.25 }], done);
    }

    undo(jump, done) {
        const m = this.marbles.get(jump.to);
        const back = this.taken.pop();
        this.marbles.delete(jump.to);
        this.marbles.set(jump.from, m);
        this.marbles.set(jump.over, back);
        m.userData.key = jump.from;
        back.userData.key = jump.over;
        this.animate(420, [{ m, to: this.home(jump.from), hop: 1.3 }, { m: back, to: this.home(jump.over), hop: 2, late: 0.15 }], done);
    }

    sparkle(p, n, power) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * 6.3;
            const v = power * (0.3 + Math.random());
            this.sparks.add({ x: p.x, y: p.y + 0.2, z: p.z, vx: Math.cos(a) * v, vy: v * (0.5 + Math.random()), vz: Math.sin(a) * v, gravity: 0.004, life: 500 + Math.random() * 500, ramp: [[1, 0.95, 0.7, 1, 0.34], [1, 0.7, 0.2, 0.8, 0.22], [1, 0.4, 0, 0, 0.05]] });
        }
    }

    // ── Picking ─────────────────────────────────────────────────────

    pick(clientX, clientY) {
        const rect = this.graphics.canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        this.ray.setFromCamera(new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2), this.graphics.camera);
        const hits = this.ray.intersectObjects([...this.marbles.values()], false);
        if (hits.length) return { marbleKey: hits[0].object.userData.key };
        const at = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
        if (!at) return null;
        let best = null;
        let dist = isTouchPlay() ? 0.98 : 0.72;
        this.game.cells.forEach((cell) => {
            const p = this.game.cellWorld(cell.r, cell.c);
            const d = Math.hypot(at.x - p.x, at.z - p.z);
            if (d < dist) { dist = d; best = cell.key; }
        });
        return best ? { holeKey: best } : null;
    }

    // ── Per frame ───────────────────────────────────────────────────

    update(dt) {
        const g = this.game;
        this.t += dt;
        const t = this.t / 1000;
        const flick = 0.85 + Math.sin(t * 11) * 0.07 + Math.sin(t * 23 + 1) * 0.06;
        this.candle.intensity = 90 * flick;
        this.halo.scale.setScalar(5.4 + flick);
        this.flame.material.color.setScalar(1.3 + flick * 0.6);
        this.fire.intensity = 1600 * (0.85 + Math.sin(t * 7) * 0.1 + Math.sin(t * 17) * 0.06);

        if (this.moving) {
            const a = this.moving;
            a.t += dt;
            const u = Math.min(1, a.t / a.ms);
            a.parts.forEach((p) => {
                const k = Math.max(0, Math.min(1, (u - p.late) / ((p.span || 1 - p.late) || 1)));
                const e = k * k * (3 - 2 * k);
                p.m.position.lerpVectors(p.from, p.to, e);
                p.m.position.y += Math.sin(Math.PI * k) * p.hop;
                if (k > 0 && k < 1) {
                    p.m.rotation.x += dt * 0.012;
                    p.m.rotation.z += dt * 0.007;
                }
                if (k >= 1 && !p.landed) {
                    p.landed = true;
                    this.sparkle(p.to, 9, 0.05);
                }
            });
            if (u >= 1) {
                this.moving = null;
                a.done?.();
            }
        }

        // Marbles drop in when a board is filled; the chosen one lifts out
        const busy = new Set(this.moving ? this.moving.parts.map((p) => p.m) : []);
        this.marbles.forEach((m, key) => {
            if (busy.has(m)) return;
            if (m.userData.drop > 0) m.userData.drop = Math.max(0, m.userData.drop - dt / 420);
            const d = Math.min(1, m.userData.drop || 0);
            const up = key === g.selectedKey ? 0.5 + Math.sin(t * 4) * 0.05 : 0;
            const want = this.restY + up;
            m.position.y += (want - m.position.y) * (1 - Math.pow(0.78, dt / 16.67));
            if (d > 0) m.position.y = this.restY + d * d * 7;
            if (up) m.rotation.y += dt * 0.0016;
        });
        this.drawMarks(t);
        this.drawSpots();

        const won = g.gameState === 'won';
        if (won && Math.random() < 0.35) {
            const last = [...this.marbles.values()][0];
            if (last) this.sparkle(last.position, 2, 0.07);
        }
        this.moveCamera(dt, t);
        this.sparks.setScale(this.graphics.renderer.domElement.height / (2 * Math.tan((40 * Math.PI) / 360)));
        this.sparks.update(dt);
        this.updateHud();
    }

    drawMarks(t) {
        const g = this.game;
        let n = 0;
        const mark = (key, mat, size = 1) => {
            const m = this.marks[n++];
            if (!m) return;
            const p = this.home(key);
            m.visible = true;
            m.material = this.markMats[mat];
            m.position.set(p.x, 0.05, p.z);
            m.scale.setScalar(size);
        };
        const pulse = 0.5 + 0.5 * Math.sin(t * 5);
        this.markMats.goal.opacity = 0.6 + pulse * 0.4;
        this.markMats.can.opacity = 0.65 + pulse * 0.35;
        this.markMats.home.opacity = 0.7;
        if (g.gameState === 'playing' && !this.moving) {
            if (g.selectedKey) mark(g.selectedKey, 'pick');
            const goals = new Set(g.legalFromSelected.map((j) => j.to));
            if (g.hintMove) goals.add(g.hintMove.to);
            goals.forEach((key) => mark(key, 'goal', 0.92 + pulse * 0.14));
            if (g.moves === 0 && !g.selectedKey) g.allLegalJumps().forEach((j) => mark(j.from, 'can'));
            if (g.startHole && !goals.has(g.startHole) && g.startHole !== g.selectedKey) mark(g.startHole, 'home');
        }
        for (; n < this.marks.length; n++) this.marks[n].visible = false;
    }

    drawSpots() {
        const o = this.tmp;
        const c = new THREE.Color();
        let n = 0;
        [...this.marbles.values(), ...this.taken].forEach((m) => {
            const h = Math.max(0, m.position.y - this.restY);
            const reach = 0.62 + h * 0.64;
            o.position.set(m.position.x + reach * 0.79, 0.03, m.position.z - reach * 0.6);
            o.rotation.set(0, 0, 0);
            o.scale.setScalar(1.05 + h * 0.3);
            o.updateMatrix();
            this.spots.setMatrixAt(n, o.matrix);
            this.spots.setColorAt(n++, c.setHex(MN_GLASS[m.userData.look].a).multiplyScalar(1 / (1 + h)));
        });
        this.spots.count = n;
        this.spots.instanceMatrix.needsUpdate = true;
        this.spots.instanceColor.needsUpdate = true;
    }

    moveCamera(dt, t) {
        const s = this.game.gameState;
        const v = this.view;
        const want = { ...this.cam, y: -0.3 };
        if (s === 'menu') Object.assign(want, { yaw: Math.sin(t * 0.12) * 0.55, pitch: 0.52, radius: 26, y: -1.6 });
        if (s === 'won') Object.assign(want, { yaw: this.cam.yaw + Math.sin(t * 0.3) * 0.7, pitch: 0.62, radius: 17 });
        const k = 1 - Math.pow(0.9, dt / 16.67);
        ['yaw', 'pitch', 'radius', 'y'].forEach((n) => { v[n] += (want[n] - v[n]) * k; });
        const flat = Math.cos(v.pitch) * v.radius;
        const cam = this.graphics.camera;
        cam.position.set(Math.sin(v.yaw) * flat, Math.sin(v.pitch) * v.radius, Math.cos(v.yaw) * flat);
        cam.lookAt(0, v.y, 0);
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
    }

    // ── Interface ───────────────────────────────────────────────────

    click(e) {
        const g = this.game;
        const card = e.target.closest('[data-board]');
        if (card) return g.startGame(card.dataset.board);
        const act = e.target.closest('[data-act]')?.dataset.act;
        if (act === 'undo') g.undo();
        else if (act === 'hint') g.showHint();
        else if (act === 'again') g.startGame(g.variantId);
        else if (act === 'boards') g.showMenu();
        else if (act === 'classic') g.beginOpening(g.classicOpeningKey());
        else if (act === 'resume') g.togglePause();
        return undefined;
    }

    icon(act, label) {
        const path = {
            undo: '<path d="M9 5 3 11l6 6M4 11h10a6 6 0 0 1 0 12h-3"/>',
            hint: '<path d="M9 21h8M10 25h6M13 3a8 8 0 0 0-4.500 14.500c1 .8 1 2 1 3.500h7c0-1.500 0-2.700 1-3.500A8 8 0 0 0 13 3z"/>',
            again: '<path d="M21 6v6h-6M20.500 12A8.500 8.500 0 1 0 21 17"/>',
            boards: '<path d="M10 3h6v7h7v6h-7v7h-6v-7H3v-6h7z"/>'
        }[act];
        return `<button class="go-click mn-icon" data-act="${act}" aria-label="${label}" title="${label}"><svg viewBox="0 0 26 28">${path}</svg></button>`;
    }

    updateHud() {
        const g = this.game;
        const s = g.gameState;
        const o = this.overlay;
        const play = s === 'playing' || s === 'paused' || s === 'stuck';
        o.set('left', play || s === 'setup' ? `<div class="mn-left"><i></i><b>${g.remaining}</b></div>` : '', 'mn-count');
        o.set('score', play ? `<div class="mn-score">${Utils.formatScore(g.score)}</div>` : '', 'mn-top');
        o.set('tools', play || s === 'won' ? `${this.icon('undo', 'Undo')}${s === 'playing' ? this.icon('hint', 'Hint') : ''}${this.icon('again', 'New opening')}${this.icon('boards', 'Boards')}` : s === 'setup' ? this.icon('boards', 'Boards') : '', 'mn-tools');
        const dead = s === 'playing' && g.moves === 0 && !g.openingCanFinish();
        o.set('note', dead ? '<div class="mn-note">This opening can\'t end with one</div>' : '', 'mn-low');
        let full = '';
        const next = `<button class="go-click go-start" data-act="again">${startLabel()}</button>`;
        if (s === 'menu') {
            const cards = Object.values(g.variants()).map((v, i) => `
                <button class="go-click mn-card ${v.id === g.variantId ? 'on' : ''}" data-board="${v.id}"><img src="${this.art[v.id]}" alt=""><b>${v.name}</b><span>${i + 1}</span></button>`).join('');
            full = `<h1>MARBLE NOBLE</h1><div class="mn-cards">${cards}</div>`;
        } else if (s === 'setup') full = '<h3>Lift out one marble</h3><button class="go-click go-start" data-act="classic">CLASSIC START</button>';
        else if (s === 'paused') full = `<h2>PAUSED</h2><button class="go-click go-start" data-act="resume">${isTouchPlay() ? 'TAP TO RESUME' : 'P'}</button>`;
        else if (s === 'won') full = `<h2>SOLVED!</h2><h4>${Utils.formatScore(g.score)}</h4>${next}`;
        else if (s === 'stuck') full = `<h2>${g.remaining} LEFT</h2>${next}`;
        o.set('full', full, full ? `mn-full ${s}` : '');
    }

    destroy() {
        this.overlay.root.removeEventListener('click', this.onClick);
        this.overlay.destroy();
        this.graphics.canvas.style.cursor = '';
        this.graphics.scene.environment?.dispose();
        this.graphics.scene.environment = null;
        ThreeKit.dispose(this.root);
        this.ball.dispose();
        this.glass.forEach((m) => m.dispose());
        Object.values(this.markMats).forEach((m) => m.dispose());
    }
}
