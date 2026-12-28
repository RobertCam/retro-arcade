/**
 * Draws Tidehold: the sea, causeways, towers, creatures, effects and the
 * picture-based interface. Combat and economy stay in tidehold.js.
 * World space is x/z on the ground with y up; the deck surface is y = 0.
 */
const TH_HALF = 1.3;
const TH_FIELD = 26;

const TH_LOOK = {
    open: { sky: 0x0c2a36, deep: 0x04303c, mid: 0x0c6070, foam: 0xd6f4f2, key: 0xffe6bf, keyPower: 3.1, ambient: 0x86b4c4, ambientPower: 1.35, cobble: [0x9aa09c, 0x868e8e, 0xa9aca3, 0x757f82, 0x8f918a] },
    kelp: { sky: 0x0b2a22, deep: 0x053028, mid: 0x0f5e48, foam: 0xd3f2dc, key: 0xf3f2b4, keyPower: 2.9, ambient: 0x86b89e, ambientPower: 1.3, cobble: [0x8f9a86, 0x7d8a7a, 0xa0a78f, 0x6f7c70, 0x8a9078] },
    abyss: { sky: 0x0b1830, deep: 0x04162e, mid: 0x103a66, foam: 0xc7dcf4, key: 0xbcd2ff, keyPower: 2.9, ambient: 0x8397c4, ambientPower: 1.45, cobble: [0x8b93a4, 0x767f92, 0x9da4b0, 0x687186, 0x81879a] }
};

const TH_SPRAY = [[0.75, 0.95, 0.95, 0, 0.18], [0.8, 1, 1, 0.8, 0.3], [0.6, 0.9, 0.95, 0, 0.42]];
const TH_DUST = [[0.6, 0.72, 0.74, 0, 0.7], [0.6, 0.72, 0.74, 0.3, 1.3], [0.6, 0.72, 0.74, 0, 2.1]];

class TideholdView {
    constructor(game) {
        this.game = game;
        this.graphics = game.graphics;
        this.time = 0;
        this.kick = 0;
        this.beams = [];
        this.rings = [];
        this.shards = [];

        const fx = this.graphics.getScreenEffects();
        if (fx) {
            fx.crtScanlineIntensity = 0.01;
            fx.crtCurvature = 0;
            fx.crtVignetteIntensity = 0.3;
        }
        ThreeKit.addBloom(this.graphics, 0.5, 0.5, 1.05);
        this.setupLights();
        this.map = new THREE.Group();
        this.live = new THREE.Group();
        this.graphics.scene.add(this.map, this.live);
        this.mist = new SoftParticles(this.live, 260, false);
        this.sparks = new SoftParticles(this.live, 900, true);
        this.art = this.takePortraits();
        this.overlay = new GameOverlay(game.canvas, 'tidehold-overlay');
    }

    setupLights() {
        const { lights, renderer, scene } = this.graphics;
        renderer.toneMappingExposure = 1.2;
        lights.fill.intensity = 0;
        lights.rim.position.set(-20, 14, -26);
        lights.rim.color.set(0x6fe0e0);
        lights.rim.intensity = 1.1;
        lights.key.position.set(-15, 26, 9);
        lights.key.target.position.set(0, 0, 0);
        ThreeKit.setupShadows(this.graphics, lights.key, 20, 2048);
        lights.key.shadow.camera.near = 4;
        lights.key.shadow.camera.far = 70;
        lights.key.shadow.normalBias = 0.04;
        lights.key.shadow.camera.updateProjectionMatrix();
        scene.environment = ThreeKit.studioEnvironment(renderer, 0x24414c, [
            [9, 4, -5, 7, 5, 2.4, 0xffe9c4], [4, 9, 8, 1, -4, 1.4, 0x7fe6e0], [10, 3, 0, 5, -8, 1.2, 0xbfe4ff]
        ]);
        scene.environmentIntensity = 0.55;
        // A fixed set of lamps, moved from map to map, so shaders never recompile mid-game
        this.lamps = Array.from({ length: 5 }, () => new THREE.PointLight(0xffa24a, 14, 7, 1.6));
        this.gemLight = new THREE.PointLight(0x4affdf, 16, 9, 1.6);
        this.portalLight = new THREE.PointLight(0x2ff0d0, 16, 9, 1.6);
        this.flash = new THREE.PointLight(0xffffff, 0, 9, 1.5);
        scene.add(...this.lamps, this.gemLight, this.portalLight, this.flash);
    }

    // ── Pictures for the interface ──────────────────────────────────

    takePortraits() {
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x0f3540);
        scene.environment = this.graphics.scene.environment;
        scene.environmentIntensity = 0.7;
        const key = new THREE.DirectionalLight(0xffedd0, 3.4);
        key.position.set(-4, 7, 6);
        const rim = new THREE.DirectionalLight(0x5fffe8, 2.2);
        rim.position.set(5, 3, -6);
        scene.add(key, rim, new THREE.AmbientLight(0x9cc4cc, 1.5));
        const floor = new THREE.Mesh(new THREE.CircleGeometry(2.6, 40), new THREE.MeshStandardMaterial({ color: 0x24505a, roughness: 0.5 }));
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = -0.01;
        scene.add(floor);
        const camera = new THREE.PerspectiveCamera(30, 4 / 3, 0.1, 60);
        const shoot = (model, height, reach) => {
            scene.add(model);
            const d = reach / Math.tan((15 * Math.PI) / 180);
            camera.position.set(d * 0.32, height + d * 0.36, d * 0.88);
            camera.lookAt(0, height, 0);
            const url = ThreeKit.snapshot(this.graphics, scene, camera, 220);
            scene.remove(model);
            ThreeKit.dispose(model);
            return url;
        };
        const art = { towers: {}, branches: {}, enemies: {} };
        const frame = { beacon: [1.95, 2.5], mortar: [0.95, 1.5], whirlpool: [0.4, 1.5] };
        for (const [type, def] of Object.entries(TIDEHOLD_TOWERS)) {
            art.towers[type] = shoot(TH_MODELS.tower(type, 1, def.emissive), ...frame[type]);
            for (const b of Object.values(def.branches)) {
                art.branches[b.id] = shoot(TH_MODELS.tower(type, 3, b.accent), frame[type][0] * 1.12, frame[type][1] * 1.16);
            }
        }
        const poses = { sailor: [0.95, 1.12, 0.5], crab: [0.45, 0.85, 0.5], leviathan: [0.85, 1.35, 0.7] };
        for (const [type, [h, reach, turn]] of Object.entries(poses)) {
            const m = TH_MODELS.enemy(type);
            m.scale.setScalar(1);
            m.rotation.y = turn;
            m.userData.segments?.forEach((s, i) => s.position.set(Math.sin(i * 0.7) * 0.34, 0.62 - i * 0.03, -0.28 - i * 0.24));
            art.enemies[type] = shoot(m, h, reach);
        }
        ThreeKit.dispose(floor);
        return art;
    }

    // ── Map ─────────────────────────────────────────────────────────

    /** Signed distance from the walkable stone: negative on the deck. */
    shore(x, z) {
        let d = Infinity;
        for (const [px, pz, r] of this.solids) d = Math.min(d, Math.hypot(x - px, z - pz) - r);
        return d;
    }

    buildMap() {
        const g = this.game;
        [...this.map.children].forEach((c) => ThreeKit.dispose(c));
        // Effects still playing belong to the old map
        [...(this.beams || []).map((b) => b.root), ...(this.rings || []).map((r) => r.m), ...(this.shards || []).map((q) => q.m)].forEach((m) => ThreeKit.dispose(m));
        this.mist.list = [];
        this.sparks.list = [];
        this.beams = [];
        this.rings = [];
        this.shards = [];
        this.look = TH_LOOK[g.map.atmosphere];
        this.rand = ThreeKit.random(g.mapIndex * 101 + 17);
        const { lights, scene, renderer } = this.graphics;
        const L = this.look;
        scene.background = new THREE.Color(L.sky);
        renderer.setClearColor(L.sky, 1);
        scene.fog = new THREE.Fog(L.sky, 34, 74);
        lights.key.color.setHex(L.key);
        lights.key.intensity = L.keyPower;
        lights.ambient.color.setHex(L.ambient);
        lights.ambient.intensity = L.ambientPower;

        this.start = g.paths[0][0];
        this.end = g.paths[0][g.paths[0].length - 1];
        this.solids = [];
        g.paths.forEach((path) => path.forEach((p) => this.solids.push([p.x, p.z, TH_HALF])));
        g.pads.forEach((p) => this.solids.push([p.x, p.z, 1.78]));
        this.solids.push([this.end.x, this.end.z, 2.3], [this.start.x, this.start.z, 2.0]);

        this.buildSea();
        this.buildDeck();
        this.buildCliffs();
        this.buildLandmarks();
        this.buildPads();
        if (g.map.atmosphere === 'kelp') this.plantKelp();
        if (g.map.atmosphere === 'abyss') this.raiseCliffs();
        if (g.map.atmosphere === 'open') this.scatterStacks();
        this.placeProp();
        this.fitCamera();
        this.wake();
    }

    buildSea() {
        const n = 208;
        const data = new Uint8Array(n * n * 4);
        for (let j = 0; j < n; j++) {
            for (let i = 0; i < n; i++) {
                const x = ((i + 0.5) / n) * TH_FIELD * 2 - TH_FIELD;
                const z = ((j + 0.5) / n) * TH_FIELD * 2 - TH_FIELD;
                data[(j * n + i) * 4] = Math.max(0, Math.min(255, (this.shore(x, z) / 6) * 255));
                data[(j * n + i) * 4 + 3] = 255;
            }
        }
        this.shoreData = { data, n };
        const tex = new THREE.DataTexture(data, n, n);
        tex.magFilter = THREE.LinearFilter;
        tex.minFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        const c = (hex) => new THREE.Color(hex);
        this.sea = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.ShaderMaterial({
            uniforms: {
                uShore: { value: tex }, uTime: { value: 0 }, uField: { value: TH_FIELD },
                uDeep: { value: c(this.look.deep) }, uMid: { value: c(this.look.mid) }, uFoam: { value: c(this.look.foam) }, uSky: { value: c(this.look.sky) }
            },
            vertexShader: 'varying vec3 vPos; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
            fragmentShader: `
                varying vec3 vPos;
                uniform sampler2D uShore; uniform float uTime, uField; uniform vec3 uDeep, uMid, uFoam, uSky;
                float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
                float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
                    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
                float swell(vec2 p) {
                    return n(p * 0.33 + uTime * vec2(0.16, 0.1)) * 1.0 + n(p * 0.8 - uTime * vec2(0.14, 0.24)) * 0.5 + n(p * 1.9 + uTime * vec2(0.3, -0.2)) * 0.22;
                }
                float web(vec2 p) {
                    float a = 1.0 - abs(2.0 * n(p) - 1.0);
                    float b = 1.0 - abs(2.0 * n(p * 2.1 + 7.0) - 1.0);
                    return pow(a, 9.0) + pow(b, 11.0) * 0.55;
                }
                void main() {
                    vec2 p = vPos.xz;
                    float s0 = swell(p);
                    float e = 0.12;
                    vec3 nor = normalize(vec3(s0 - swell(p + vec2(e, 0.0)), 0.2, s0 - swell(p + vec2(0.0, e))));
                    float d = texture2D(uShore, p / (2.0 * uField) + 0.5).r * 6.0;
                    vec3 v = normalize(cameraPosition - vPos);
                    float fres = pow(1.0 - max(dot(nor, v), 0.0), 3.0);
                    vec3 c = mix(uDeep, uMid, smoothstep(0.45, 1.35, s0));
                    c = mix(c, uMid * 1.35, smoothstep(2.6, 0.1, d) * 0.6);
                    c += uMid * fres * 0.8;
                    vec3 l = normalize(vec3(-0.5, 0.75, -0.5));
                    // Small broken glints, never a sheet of white
                    vec2 r = p * 5.0 + uTime * vec2(0.5, -0.4);
                    float n0 = n(r);
                    vec3 fine = normalize(nor + vec3(n0 - n(r + vec2(0.4, 0.0)), 0.0, n0 - n(r + vec2(0.0, 0.4))) * 1.3);
                    float spec = pow(max(dot(reflect(-l, fine), v), 0.0), 90.0);
                    c += (uMid * 1.6 + vec3(0.16, 0.15, 0.12)) * spec * 0.6;
                    // Loose foam on the swell, dense lace where it meets rock
                    vec2 q = p + vec2(n(p * 0.7 + uTime * 0.2), n(p * 0.7 - uTime * 0.17)) * 1.1;
                    float lace = web(q * 0.85 + uTime * 0.05);
                    float open = lace * smoothstep(1.0, 1.45, s0) * 0.26;
                    float beat = sin(uTime * 0.9 + n(p * 0.4) * 6.0) * 0.22;
                    float near = smoothstep(1.75 + beat, 0.2, d + (n(p * 1.5 + uTime * 0.15) - 0.5) * 1.3);
                    float foam = clamp(open + near * (0.2 + lace * 1.1) + smoothstep(0.5, 0.05, d + (n(p * 3.0 - uTime * 0.3) - 0.5) * 0.5) * 0.75, 0.0, 0.95);
                    c = mix(c, uFoam * 0.82, foam);
                    float far = distance(cameraPosition, vPos);
                    gl_FragColor = vec4(mix(c, uSky, smoothstep(38.0, 74.0, far)), 1.0);
                }`
        }));
        this.sea.rotation.x = -Math.PI / 2;
        this.sea.position.y = TH_SEA_LEVEL;
        this.map.add(this.sea);
        this.seaTex = tex;
    }

    /** Stone laid along each path, over a solid core that meets the water. */
    buildDeck() {
        const g = this.game;
        const core = new THREE.MeshStandardMaterial({ color: 0x39434a, roughness: 0.9 });
        g.paths.forEach((path) => {
            const pos = [];
            const idx = [];
            path.forEach((p, i) => {
                const t = this.tangent(path, i);
                [[-1, -0.09], [1, -0.09], [-1, -3], [1, -3]].forEach(([s, y]) => pos.push(p.x + t.z * s * (TH_HALF + 0.12), y, p.z - t.x * s * (TH_HALF + 0.12)));
                if (i) {
                    const a = (i - 1) * 4;
                    const b = i * 4;
                    idx.push(a, a + 1, b, b, a + 1, b + 1, a, b, a + 2, a + 2, b, b + 2, a + 1, a + 3, b + 1, b + 1, a + 3, b + 3);
                }
            });
            const geo = new THREE.BufferGeometry();
            geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
            geo.setIndex(idx);
            geo.computeVertexNormals();
            const m = new THREE.Mesh(geo, core);
            core.side = THREE.DoubleSide;
            m.receiveShadow = true;
            this.map.add(m);
        });
        const discs = [...g.pads.map((p) => [p, 1.7]), [this.end, 2.25], [this.start, 1.95]];
        discs.forEach(([p, r]) => {
            const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.15, 2.9, 24), core);
            m.position.set(p.x, -1.54, p.z);
            m.receiveShadow = true;
            this.map.add(m);
        });

        const stones = [];
        const { rand } = this;
        const lay = (x, z, w, l, yaw, lift = 0) => stones.push({ x, y: lift + (rand() - 0.5) * 0.05, z, sx: w, sy: 1, sz: l, yaw, tint: Math.floor(rand() * 5), wet: rand() });
        const onDisc = (x, z) => discs.some(([p, r]) => Math.hypot(x - p.x, z - p.z) < r - 0.05);
        const earlier = [];
        g.paths.forEach((path) => {
            const len = g.pathLength(path);
            const row = 0.44;
            for (let s = 0; s < len; s += row) {
                const p = g.pointOnPath(path, s / len);
                const q = g.pointOnPath(path, Math.min(1, (s + 0.3) / len));
                const o = g.pointOnPath(path, Math.max(0, (s - 0.3) / len));
                const dx = q.x - o.x;
                const dz = q.z - o.z;
                const m = Math.hypot(dx, dz) || 1;
                const tx = dx / m;
                const tz = dz / m;
                const yaw = Math.atan2(dx, dz);
                let at = -TH_HALF - rand() * 0.12;
                while (at < TH_HALF) {
                    const w = 0.36 + rand() * 0.3;
                    const c = at + w / 2;
                    const x = p.x + tz * c;
                    const z = p.z - tx * c;
                    at += w;
                    if (onDisc(x, z) || earlier.some((e) => Math.hypot(e.x - x, e.z - z) < TH_HALF - 0.05)) continue;
                    const edge = Math.abs(c) > TH_HALF - 0.42;
                    lay(x + (rand() - 0.5) * 0.03, z + (rand() - 0.5) * 0.03, w * 0.95, row * (0.9 + rand() * 0.06), yaw + (rand() - 0.5) * 0.1, edge ? 0.07 : 0);
                }
            }
            earlier.push(...path);
        });
        [[this.end, 2.25], [this.start, 1.95]].forEach(([p, r]) => {
            for (let ring = 0.3; ring < r; ring += 0.42) {
                const n = Math.max(3, Math.round((ring * 6.28) / 0.5));
                for (let i = 0; i < n; i++) {
                    const a = ((i + (ring * 7) % 1) / n) * Math.PI * 2;
                    lay(p.x + Math.sin(a) * ring, p.z + Math.cos(a) * ring, ((ring * 6.28) / n) * 0.95, 0.4, a);
                }
            }
        });
        const tint = this.look.cobble.map((c) => new THREE.Color(c));
        const moss = new THREE.Color(0x5f7a3c);
        this.instances(this.slabGeometry(), stones, (s, c) => {
            c.copy(tint[s.tint]).multiplyScalar(0.78 + s.wet * 0.34);
            if (s.wet > 0.9) c.lerp(moss, 0.45);
        }, { roughness: 0.5 });
    }

    /** Slab with chamfered, slightly uneven edges. Top at y = 0. */
    slabGeometry() {
        const g = new THREE.BoxGeometry(1, 0.32, 1, 2, 1, 2).toNonIndexed();
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
            const top = p.getY(i) > 0;
            const x = p.getX(i);
            const z = p.getZ(i);
            const mid = Math.abs(x) < 0.1 && Math.abs(z) < 0.1;
            p.setXYZ(i, x * (top ? 0.84 : 1), top ? (mid ? 0.02 : -0.02 + 0.02 * Math.sin(x * 9 + z * 5)) : -0.3, z * (top ? 0.84 : 1));
        }
        g.computeVertexNormals();
        return g;
    }

    /** Craggy column. Top at y = 0, reaching one unit down. */
    crag(seed) {
        const rand = ThreeKit.random(seed);
        const g = new THREE.CylinderGeometry(0.78, 1, 1, 7, 2);
        const p = g.attributes.position;
        const jitter = {};
        for (let i = 0; i < p.count; i++) {
            const key = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
            const j = jitter[key] || (jitter[key] = [(rand() - 0.5) * 0.3, (rand() - 0.5) * 0.1, (rand() - 0.5) * 0.3]);
            p.setXYZ(i, p.getX(i) + j[0], p.getY(i) - 0.5 + j[1], p.getZ(i) + j[2]);
        }
        const out = g.toNonIndexed();
        out.computeVertexNormals();
        return out;
    }

    instances(geometry, list, paint, { roughness = 0.7, cast = true } = {}) {
        const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ roughness, metalness: 0.03 }), list.length);
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const e = new THREE.Euler();
        const c = new THREE.Color();
        list.forEach((s, i) => {
            q.setFromEuler(e.set(s.rx || 0, s.yaw || 0, s.rz || 0));
            mesh.setMatrixAt(i, m.compose(new THREE.Vector3(s.x, s.y, s.z), q, new THREE.Vector3(s.sx, s.sy, s.sz)));
            paint(s, c, i);
            mesh.setColorAt(i, c);
        });
        mesh.castShadow = cast;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        this.map.add(mesh);
        return mesh;
    }

    /** Stacked rock around every edge of the deck, stepping down to the water. */
    buildCliffs() {
        const { rand } = this;
        const g = this.game;
        const rocks = [];
        const place = (x, z, nx, nz) => {
            for (const [out, top, spread, size] of [[0.2, 0.02, 0.16, 0.34], [0.62, -0.62, 0.42, 0.42], [1.08, -1.24, 0.3, 0.4]]) {
                if (out > 1 && rand() < 0.35) continue;
                const px = x + nx * (out + rand() * 0.16);
                const pz = z + nz * (out + rand() * 0.16);
                if (this.shore(px, pz) < out * 0.55) continue;
                const r = size * (0.8 + rand() * 0.6);
                rocks.push({ x: px, y: top + (rand() - 0.5) * spread, z: pz, sx: r, sy: 2.6, sz: r, yaw: rand() * 7, rx: (rand() - 0.5) * 0.2, rz: (rand() - 0.5) * 0.2, kind: rand(), level: out });
            }
        };
        g.paths.forEach((path) => {
            const len = g.pathLength(path);
            for (let s = 0; s < len; s += 0.5) {
                const p = g.pointOnPath(path, s / len);
                const q = g.pointOnPath(path, Math.min(1, (s + 0.2) / len));
                const m = Math.hypot(q.x - p.x, q.z - p.z);
                if (m < 1e-4) continue;
                const nx = (q.z - p.z) / m;
                const nz = -(q.x - p.x) / m;
                [-1, 1].forEach((side) => place(p.x + nx * side * TH_HALF, p.z + nz * side * TH_HALF, nx * side, nz * side));
            }
        });
        [...g.pads.map((p) => [p, 1.78]), [this.end, 2.3], [this.start, 2.0]].forEach(([p, r]) => {
            const n = Math.round(r * 13);
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2;
                place(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, Math.sin(a), Math.cos(a));
            }
        });
        this.rockTints = [0x6a747b, 0x59636b, 0x7b8388, 0x4d575f].map((h) => new THREE.Color(h).lerp(new THREE.Color(this.look.mid), 0.12));
        this.paintRock = (s, c) => {
            c.copy(this.rockTints[Math.floor(s.kind * 4)]);
            if (s.kind * 10 % 1 > 0.84) c.lerp(new THREE.Color(0x5c7a38), 0.5);
            if (s.level > 0.5) c.multiplyScalar(s.level > 1 ? 0.62 : 0.8);
        };
        [0, 1, 2].forEach((v) => {
            const part = rocks.filter((_, i) => i % 3 === v);
            this.instances(this.crag(v * 7 + 3), part, this.paintRock);
        });
    }

    tangent(path, i) {
        const a = path[Math.max(0, i - 1)];
        const b = path[Math.min(path.length - 1, i + 1)];
        const m = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        return { x: (b.x - a.x) / m, z: (b.z - a.z) / m };
    }

    buildLandmarks() {
        const g = this.game;
        this.gate = TH_MODELS.gate();
        const next = g.paths[0][3];
        this.gate.position.set(this.start.x, 0, this.start.z);
        this.gate.rotation.y = Math.atan2(next.x - this.start.x, next.z - this.start.z);
        this.shrine = TH_MODELS.shrine();
        this.shrine.position.set(this.end.x, 0, this.end.z);
        this.map.add(this.gate, this.shrine);
        this.gemLight.position.set(this.end.x, 2.2, this.end.z + 0.8);
        this.portalLight.position.set(this.start.x, 1.8, this.start.z + 1.3);

        // Lanterns stand on the kerb nearest their spot on the map
        this.lanterns = (g.map.lanterns || []).map((spot) => {
            let best = null;
            g.paths.forEach((path) => path.forEach((p, i) => {
                const d = Math.hypot(p.x - spot.x, p.z - spot.z);
                if (!best || d < best.d) best = { d, p, t: this.tangent(path, i) };
            }));
            const side = (spot.x - best.p.x) * best.t.z - (spot.z - best.p.z) * best.t.x >= 0 ? 1 : -1;
            const tries = [side, -side].map((s) => [best.p.x + best.t.z * s * (TH_HALF - 0.1), best.p.z - best.t.x * s * (TH_HALF - 0.1)]);
            const at = tries.find(([x, z]) => g.pads.every((p) => Math.hypot(p.x - x, p.z - z) > 1.8)) || tries[0];
            const lamp = TH_MODELS.lantern();
            lamp.scale.setScalar(1.15);
            lamp.position.set(at[0], 0, at[1]);
            lamp.rotation.y = this.rand() * 6;
            this.map.add(lamp);
            return lamp;
        });
        this.lamps.forEach((l, i) => {
            const lamp = this.lanterns[i];
            l.visible = !!lamp;
            if (lamp) l.position.set(lamp.position.x, 1.5, lamp.position.z);
        });
    }

    buildPads() {
        const marker = ThreeKit.canvasTexture(128, 128, (ctx) => {
            ctx.fillStyle = 'rgba(10,28,32,0.82)';
            ctx.strokeStyle = '#ffd166';
            ctx.lineWidth = 9;
            ctx.beginPath();
            ctx.arc(64, 64, 52, 0, 7);
            ctx.fill();
            ctx.stroke();
            ctx.lineWidth = 15;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(64, 38);
            ctx.lineTo(64, 90);
            ctx.moveTo(38, 64);
            ctx.lineTo(90, 64);
            ctx.stroke();
        });
        this.pads = this.game.pads.map((p, i) => {
            const pad = TH_MODELS.pad();
            pad.position.set(p.x, 0, p.z);
            const light = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: ThreeKit.glowTexture(), color: 0xffb347, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
            light.rotation.x = -Math.PI / 2;
            light.position.y = 0.16;
            const plus = new THREE.Sprite(new THREE.SpriteMaterial({ map: marker, transparent: true, depthWrite: false }));
            plus.scale.setScalar(0.95);
            pad.add(light, plus);
            this.map.add(pad);
            return { pad, light, plus, i };
        });
    }

    /** Sampled shore distance, cheap enough for scattering. */
    openWater(x, z) {
        const { data, n } = this.shoreData;
        const i = Math.floor(((x + TH_FIELD) / (TH_FIELD * 2)) * n);
        const j = Math.floor(((z + TH_FIELD) / (TH_FIELD * 2)) * n);
        if (i < 0 || j < 0 || i >= n || j >= n) return 6;
        return (data[(j * n + i) * 4] / 255) * 6;
    }

    /** Tallest thing that can stand here without hiding the deck behind it. */
    headroom(x, z, want) {
        for (let h = 0.5; h <= want; h += 0.5) {
            const back = z - (h + TH_SEA_LEVEL) * 0.95;
            if (h > 1.4 && this.openWater(x, back) < 0.35) return h - 0.5;
        }
        return want;
    }

    plantKelp() {
        const { rand } = this;
        const beds = [[], [], []];
        for (let i = 0; i < 1500 && beds.flat().length < 330; i++) {
            const x = (rand() - 0.5) * 40;
            const z = (rand() - 0.5) * 36;
            const d = this.openWater(x, z);
            if (d < 0.9) continue;
            // Kelp grows in clumps
            if (Math.sin(x * 0.7 + 2) * Math.cos(z * 0.6) < -0.05) continue;
            const h = this.headroom(x, z, 3 + rand() * 3.6);
            if (h < 1.2) continue;
            beds[i % 3].push({ x, y: TH_SEA_LEVEL - 0.3, z, sx: h * 0.62, sy: h, sz: h * 0.62, yaw: rand() * 7, kind: rand() });
        }
        this.sway = { value: 0 };
        beds.forEach((list, v) => {
            const src = TH_MODELS.kelp(v).children[0];
            const mesh = this.instances(src.geometry, list, (s, c) => c.setScalar(0.75 + s.kind * 0.5), { roughness: 0.65 });
            mesh.material.vertexColors = true;
            mesh.material.onBeforeCompile = (sh) => {
                sh.uniforms.uSway = this.sway;
                sh.vertexShader = `uniform float uSway;\n${sh.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
                    float bend = position.y * position.y;
                    float phase = instanceMatrix[3].x * 0.5 + instanceMatrix[3].z * 0.35;
                    transformed.x += sin(uSway * 1.3 + phase + position.y * 2.2) * 0.13 * bend;
                    transformed.z += cos(uSway * 1.0 + phase + position.y * 1.7) * 0.1 * bend;`);
            };
        });
    }

    raiseCliffs() {
        const { rand } = this;
        const rocks = [];
        for (let ring = 0; ring < 4; ring++) {
            for (let a = 0; a < Math.PI * 2; a += 0.075) {
                const r = 14.4 + ring * 1.25 + rand() * 0.8 + Math.sin(a * 5) * 0.9;
                const x = Math.cos(a) * r * 1.12;
                const z = Math.sin(a) * r * 0.98;
                if (this.openWater(x, z) < 1.5) continue;
                const want = (z > 6 ? 0.9 : 2.8) + ring * 1.05 + Math.sin(a * 7) * 0.7 + rand() * 1.1;
                const h = this.headroom(x, z, want);
                const size = 0.7 + rand() * 0.55;
                rocks.push({ x, y: TH_SEA_LEVEL + h, z, sx: size, sy: h + 2, sz: size, yaw: rand() * 7, rx: (rand() - 0.5) * 0.12, rz: (rand() - 0.5) * 0.12, kind: rand(), level: 0 });
            }
        }
        [0, 1, 2].forEach((v) => this.instances(this.crag(v * 11 + 5), rocks.filter((_, i) => i % 3 === v), this.paintRock));
    }

    scatterStacks() {
        const { rand } = this;
        const rocks = [];
        for (let i = 0; i < 500 && rocks.length < 120; i++) {
            const x = (rand() - 0.5) * 40;
            const z = (rand() - 0.5) * 34;
            if (this.openWater(x, z) < 1.4) continue;
            const n = 3 + Math.floor(rand() * 5);
            const tall = rand() < 0.3 ? 2.6 : 0.9;
            for (let j = 0; j < n; j++) {
                const px = x + (rand() - 0.5) * 1.7;
                const pz = z + (rand() - 0.5) * 1.7;
                if (this.openWater(px, pz) < 0.9) continue;
                const h = this.headroom(px, pz, 0.35 + rand() * tall);
                const size = 0.3 + rand() * 0.5;
                rocks.push({ x: px, y: TH_SEA_LEVEL + h, z: pz, sx: size, sy: h + 1.4, sz: size, yaw: rand() * 7, rx: (rand() - 0.5) * 0.3, rz: (rand() - 0.5) * 0.3, kind: rand(), level: j ? 0.8 : 0 });
            }
        }
        [0, 1].forEach((v) => this.instances(this.crag(v * 13 + 2), rocks.filter((_, i) => i % 2 === v), this.paintRock));
    }

    /** One large set piece per map, in the widest gap of open water. */
    placeProp() {
        const kind = this.game.map.atmosphere;
        let best = null;
        for (let x = -11; x <= 11; x += 1) {
            for (let z = -9; z <= 11; z += 1) {
                const d = Math.min(4, this.openWater(x, z)) - Math.hypot(x, z - 3) * 0.05;
                if (!best || d > best.d) best = { d, x, z };
            }
        }
        const prop = kind === 'open' ? TH_MODELS.wreck() : TH_MODELS.ribs();
        prop.position.set(best.x, TH_SEA_LEVEL - 0.25, best.z);
        prop.rotation.set(0.1, 0.9, kind === 'open' ? 0.16 : 0);
        prop.scale.setScalar(kind === 'open' ? 1.05 : 0.95);
        this.map.add(prop);
    }

    /** Pull back until every path, pad and tower top is comfortably in frame. */
    fitCamera() {
        const cam = this.graphics.camera;
        const g = this.game;
        cam.fov = 36;
        cam.near = 1;
        cam.far = 160;
        cam.updateProjectionMatrix();
        const pts = [];
        g.paths.forEach((path) => path.forEach((p, i) => { if (i % 3 === 0) pts.push([p.x - TH_HALF, 0, p.z], [p.x + TH_HALF, 0, p.z], [p.x, -0.8, p.z + TH_HALF + 0.5]); }));
        g.pads.forEach((p) => pts.push([p.x, 4, p.z], [p.x, -0.5, p.z + 1.6], [p.x - 1.6, 0, p.z], [p.x + 1.6, 0, p.z]));
        pts.push([this.start.x, 3.6, this.start.z], [this.start.x - 1.8, 1, this.start.z], [this.end.x, -0.6, this.end.z + 2.2]);
        const v = new THREE.Vector3();
        const place = (dist, cx, cz) => {
            cam.position.set(cx, dist * 0.77, cz + dist * 0.64);
            cam.lookAt(cx, 0, cz);
            cam.updateMatrixWorld();
            const box = { x0: 9, x1: -9, y0: 9, y1: -9 };
            pts.forEach((p) => {
                v.set(...p).project(cam);
                box.x0 = Math.min(box.x0, v.x);
                box.x1 = Math.max(box.x1, v.x);
                box.y0 = Math.min(box.y0, v.y);
                box.y1 = Math.max(box.y1, v.y);
            });
            return box;
        };
        let cx = 0;
        let cz = 0;
        let dist = 26;
        for (let i = 0; i < 60; i++) {
            const b = place(dist, cx, cz);
            cx += ((b.x0 + b.x1) / 2) * dist * 0.2;
            cz -= ((b.y0 + b.y1) / 2 - -0.05) * dist * 0.25;
            const over = Math.max((b.x1 - b.x0) / 1.9, (b.y1 - b.y0) / 1.74);
            dist *= 1 + (over - 1) * 0.35;
        }
        place(dist, cx, cz);
        this.camHome = cam.position.clone();
        this.camLook = new THREE.Vector3(cx, 0, cz);
    }

    /** Settle light and markers once a map is up. */
    wake() {
        for (let i = 0; i < 26; i++) this.addMist(Math.random() * 6000);
    }

    addMist(age = 0) {
        const a = Math.random() * 7;
        const r = 5 + Math.random() * 14;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        if (this.openWater(x, z) < 1.6) return;
        const tint = new THREE.Color(this.look.foam).lerp(new THREE.Color(this.look.mid), 0.45);
        const c = [tint.r, tint.g, tint.b];
        this.mist.add({ x, y: TH_SEA_LEVEL + 0.6, z, vx: 0.004 + Math.random() * 0.006, age, life: 9000, ramp: [[...c, 0, 3], [...c, 0.13, 5.5], [...c, 0, 8]] });
    }

    // ── Towers and creatures ────────────────────────────────────────

    makeTower(type, level, branchId) {
        const def = TIDEHOLD_TOWERS[type];
        const accent = def.branches[branchId]?.accent ?? def.emissive;
        const mesh = TH_MODELS.tower(type, level, accent);
        mesh.userData.rise = 0;
        mesh.userData.accent = accent;
        mesh.userData.aim = Math.random() * 6;
        return mesh;
    }

    makeEnemy(type) {
        const mesh = TH_MODELS.enemy(type);
        const size = type === 'leviathan' ? 1.5 : 0.9;
        const bar = (color, order) => {
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ color, depthTest: false, transparent: true, sizeAttenuation: true }));
            s.renderOrder = order;
            s.position.y = mesh.userData.barY;
            s.visible = false;
            mesh.add(s);
            return s;
        };
        mesh.userData.back = bar(0x0a1416, 30);
        mesh.userData.bar = bar(0x49f0a8, 31);
        mesh.userData.barSize = size / TIDEHOLD_ENEMIES[type].scale;
        mesh.userData.phase = Math.random() * 6;
        return mesh;
    }

    animateEnemy(e, dt) {
        const u = e.mesh.userData;
        const g = this.game;
        u.phase += dt * (e.speed / e.baseSpeed) * (e.type === 'leviathan' ? 1 : e.baseSpeed / 2.4);
        u.walk(u.phase);
        if (u.segments) {
            const path = g.paths[e.pathIndex];
            const len = g.pathLength(path);
            const s = e.mesh.scale.x;
            const c = Math.cos(e.mesh.rotation.y);
            const n = Math.sin(e.mesh.rotation.y);
            u.segments.forEach((seg, i) => {
                const at = Math.max(0, e.pathProgress - ((i + 0.7) * u.gap * s) / len);
                const p = g.pointOnPath(path, at);
                const q = g.pointOnPath(path, Math.min(1, at + 0.004));
                const dx = (p.x - e.mesh.position.x) / s;
                const dz = (p.z - e.mesh.position.z) / s;
                const wave = Math.sin(u.phase * 3.4 - i * 0.75);
                seg.position.set(dx * c - dz * n, 0.42 - i * 0.022 + wave * 0.1, dx * n + dz * c);
                seg.rotation.y = Math.atan2(q.x - p.x, q.z - p.z) - e.mesh.rotation.y + wave * 0.16;
                seg.visible = at > 0;
            });
        }
        const pct = Math.max(0.001, e.hp / e.maxHp);
        const shown = pct < 0.999;
        u.bar.visible = shown;
        u.back.visible = shown;
        if (shown) {
            const w = u.barSize;
            u.back.scale.set(w * 1.08, w * 0.17, 1);
            u.bar.scale.set(w * pct, w * 0.1, 1);
            u.bar.center.set(0.5 / pct, 0.5);
            u.bar.material.color.setHex(pct > 0.5 ? 0x49f0a8 : pct > 0.25 ? 0xffc23a : 0xff5040);
        }
        // Slowed or held enemies shed water
        if ((e.slowTimer > 0 || e.holdTimer > 0) && Math.random() < 0.16) {
            this.sparks.add({ x: e.mesh.position.x + (Math.random() - 0.5) * 0.7, y: 0.3 + Math.random() * 0.8, z: e.mesh.position.z + (Math.random() - 0.5) * 0.7, vy: 0.02, life: 500, ramp: [[0.1, 0.8, 0.8, 0, 0.1], [0.2, 0.9, 0.9, 0.7, 0.2], [0.1, 0.5, 0.6, 0, 0.1]] });
        }
    }

    // ── Effects ─────────────────────────────────────────────────────

    tint(hex, k = 1) {
        const c = new THREE.Color(hex);
        return [c.r * k, c.g * k, c.b * k];
    }

    burst(x, y, z, n, speed, up, ramp, life = 600, gravity = 0.006) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const v = speed * (0.3 + Math.random());
            this.sparks.add({ x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: up * (0.3 + Math.random()), gravity, life: life * (0.6 + Math.random() * 0.8), ramp });
        }
    }

    flare(x, y, z, hex, power) {
        this.flash.color.setHex(hex);
        this.flash.position.set(x, y, z);
        this.flash.intensity = power;
    }

    ring(x, z, radius, hex, life) {
        const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), new THREE.MeshBasicMaterial({ color: hex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.22, z);
        this.live.add(m);
        this.rings.push({ m, radius, t: 0, life });
    }

    beam(tower, enemy, accent) {
        const from = new THREE.Vector3(tower.x, tower.mesh.userData.muzzleY, tower.z);
        const to = new THREE.Vector3(enemy.mesh.position.x, 0.75, enemy.mesh.position.z);
        const len = from.distanceTo(to);
        const root = new THREE.Group();
        [[0.05, 0xffffff, 1], [0.17, accent, 0.65], [0.4, accent, 0.2]].forEach(([r, color, opacity]) => {
            const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, len, 10, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
            m.userData.opacity = opacity;
            root.add(m);
        });
        root.position.copy(from).add(to).multiplyScalar(0.5);
        root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
        this.live.add(root);
        this.beams.push({ root, t: 0, life: 260 });
        tower.mesh.userData.aim = Math.atan2(to.x - from.x, to.z - from.z);
        tower.mesh.userData.hold = 420;
        this.flare(to.x, 1.4, to.z, accent, 46);
        this.hit(to.x, to.z, accent);
        this.sparks.add({ x: from.x, y: from.y, z: from.z, life: 220, ramp: [[...this.tint(accent, 1.4), 0.9, 1.4], [...this.tint(accent, 0.6), 0, 2.8]] });
    }

    hit(x, z, accent) {
        const c = this.tint(accent);
        this.burst(x, 0.75, z, 12, 0.055, 0.1, [[...c.map((v) => v * 2), 1, 0.2], [...c, 0.9, 0.14], [c[0], c[1] * 0.4, 0, 0, 0.04]], 420);
        this.sparks.add({ x, y: 0.75, z, life: 180, ramp: [[1, 1, 0.9, 0.9, 0.7], [...c, 0, 1.9]] });
    }

    makeShot(tower, accent) {
        const mesh = new THREE.Group();
        const core = new THREE.Mesh(TH_MODELS.geo.orb, new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).lerp(new THREE.Color(0xffffff), 0.35).multiplyScalar(1.5) }));
        core.scale.setScalar(0.24);
        mesh.add(core, TH_MODELS.halo(accent, 1.9, 0.9));
        mesh.position.set(tower.x, tower.mesh.userData.muzzleY, tower.z);
        this.live.add(mesh);
        tower.mesh.userData.recoil = 1;
        this.burst(tower.x, tower.mesh.userData.muzzleY, tower.z, 10, 0.03, 0.09, [[...this.tint(accent, 1.3), 0.9, 0.22], [...this.tint(accent, 0.5), 0, 0.05]], 420);
        return mesh;
    }

    trail(p, accent) {
        this.sparks.add({ x: p.x, y: p.y, z: p.z, vx: (Math.random() - 0.5) * 0.01, vz: (Math.random() - 0.5) * 0.01, life: 420, ramp: [[...this.tint(accent, 1.1), 0.9, 0.4], [...this.tint(accent, 0.5), 0, 0.08]] });
    }

    splash(x, z, radius, accent) {
        this.ring(x, z, radius, accent, 480);
        this.ring(x, z, radius * 0.62, 0xffffff, 340);
        this.flare(x, 1.2, z, accent, 40);
        this.burst(x, 0.3, z, 30, 0.06, 0.15, TH_SPRAY, 700, 0.0085);
        for (let i = 0; i < 7; i++) {
            const a = Math.random() * 7;
            this.mist.add({ x: x + Math.cos(a) * radius * 0.4, y: 0.4, z: z + Math.sin(a) * radius * 0.4, vx: Math.cos(a) * 0.012, vz: Math.sin(a) * 0.012, life: 1000, ramp: TH_DUST });
        }
        // Crystals punch up through the deck
        const n = 6 + Math.round(radius);
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
            const r = radius * (0.12 + Math.random() * 0.36);
            const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.55, roughness: 0.15, flatShading: true, transparent: true, opacity: 0.92 }));
            m.position.set(x + Math.cos(a) * r, 0, z + Math.sin(a) * r);
            m.rotation.set(Math.sin(a) * 0.5, a, -Math.cos(a) * 0.5);
            this.live.add(m);
            this.shards.push({ m, t: -i * 12, life: 620, tall: 1.6 + Math.random() * 2.6 });
        }
    }

    whirl(tower, range, accent) {
        const u = tower.mesh.userData;
        u.fast = 1;
        for (let i = 0; i < 2; i++) {
            const a = Math.random() * 7;
            const r = range * (0.35 + Math.random() * 0.6);
            const v = 0.075;
            this.sparks.add({ x: tower.x + Math.cos(a) * r, y: 0.25, z: tower.z + Math.sin(a) * r, orbit: { x: tower.x, z: tower.z, a, r, spin: 0.0045 + v * 0.02, pull: r / 1050 }, vy: 0.008, life: 950, ramp: [[...this.tint(accent, 0.6), 0, 0.2], [...this.tint(accent, 0.9), 0.75, 0.34], [0.8, 1, 0.95, 0, 0.16]] });
        }
    }

    kill(x, z, big) {
        const k = big ? 2.4 : 1;
        this.burst(x, 0.7, z, 20 * k, 0.05 * Math.sqrt(k), 0.13, TH_SPRAY, 800, 0.008);
        // Bubbles drift up, scraps of weed fall away
        for (let i = 0; i < 9 * k; i++) {
            this.sparks.add({ x: x + (Math.random() - 0.5) * 0.9 * k, y: 0.4 + Math.random() * 0.6, z: z + (Math.random() - 0.5) * 0.9, vy: 0.016 + Math.random() * 0.022, sway: 0.006, life: 900 + Math.random() * 600, ramp: [[0.2, 0.9, 0.75, 0, 0.1], [0.25, 0.95, 0.8, 0.8, 0.26], [0.2, 0.8, 0.8, 0, 0.36]] });
        }
        this.burst(x, 0.8, z, 9 * k, 0.045, 0.1, [[0.3, 0.42, 0.1, 0.9, 0.22], [0.16, 0.24, 0.05, 0, 0.12]], 900, 0.006);
        for (let i = 0; i < 4 * k; i++) this.mist.add({ x, y: 0.7, z, vx: (Math.random() - 0.5) * 0.03, vz: (Math.random() - 0.5) * 0.03, life: 700, ramp: TH_DUST });
        if (big) this.kick = 0.35;
    }

    leak(x, z) {
        this.kick = 0.5;
        this.ring(x, z, 4.5, 0xff5038, 620);
        this.flare(x, 2, z, 0xff4a30, 90);
        this.burst(x, 1.2, z, 40, 0.08, 0.14, [[2, 0.7, 0.4, 1, 0.3], [1.4, 0.2, 0.08, 0, 0.08]], 800);
        this.hurt = 420;
    }

    raise(tower) {
        tower.mesh.userData.rise = 0.001;
        this.ring(tower.x, tower.z, 2.6, 0xffd166, 460);
        this.burst(tower.x, 0.3, tower.z, 26, 0.05, 0.12, [[1.6, 1.1, 0.4, 1, 0.24], [0.9, 0.4, 0.05, 0, 0.06]], 700);
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * 6.28;
            this.mist.add({ x: tower.x + Math.cos(a), y: 0.2, z: tower.z + Math.sin(a), vx: Math.cos(a) * 0.02, vz: Math.sin(a) * 0.02, life: 800, ramp: TH_DUST });
        }
    }

    /** Reach of the selected or hovered build, drawn on the ground. */
    setRange(spot) {
        const key = spot ? `${spot.x},${spot.z},${spot.range},${spot.ghost || ''}` : '';
        if (key === this.rangeKey) return;
        this.rangeKey = key;
        if (this.range) {
            ThreeKit.dispose(this.range);
            this.range = null;
        }
        if (!spot) return;
        this.range = new THREE.Group();
        const flat = (geo, opacity) => {
            const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: spot.accent, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
            m.rotation.x = -Math.PI / 2;
            this.range.add(m);
        };
        flat(new THREE.CircleGeometry(spot.range, 64), 0.07);
        flat(new THREE.RingGeometry(spot.range - 0.09, spot.range, 72), 0.65);
        this.range.position.set(spot.x, 0.24, spot.z);
        if (spot.ghost) {
            const ghost = TH_MODELS.tower(spot.ghost, 1, spot.accent);
            const mat = new THREE.MeshStandardMaterial({ color: spot.ok ? 0x9ffff0 : 0xff7060, emissive: spot.ok ? 0x1f7f78 : 0x7a1a10, transparent: true, opacity: 0.5, depthWrite: false });
            ghost.traverse((o) => {
                if (o.isMesh) {
                    if (!o.material.userData.shared) o.material.dispose();
                    o.material = mat;
                    o.castShadow = false;
                }
            });
            ghost.userData.ray?.removeFromParent();
            ghost.position.y = -0.24;
            this.range.add(ghost);
        }
        this.graphics.scene.add(this.range);
    }

    // ── Frame ───────────────────────────────────────────────────────

    update(dt) {
        const ms = dt * 1000;
        this.time += dt;
        const t = this.time;
        const g = this.game;
        this.sea.material.uniforms.uTime.value = t;
        if (this.sway) this.sway.value = t;
        this.gate.userData.swirl.material.uniforms.uTime.value = t * 1.2;
        const gem = this.shrine.userData.gem;
        gem.rotation.y = t * 0.9;
        gem.position.y = 1.8 + Math.sin(t * 1.8) * 0.09;
        this.lanterns.forEach((l, i) => {
            const f = 0.85 + Math.sin(t * 9 + i * 3) * 0.05 + Math.sin(t * 23 + i) * 0.05;
            l.userData.halo.material.opacity = 0.75 * f;
            if (this.lamps[i]) this.lamps[i].intensity = 15 * f;
        });
        if (Math.random() < dt * 3) this.addMist();
        // Spray where the swell breaks on the rocks
        if (Math.random() < dt * 9) {
            const s = this.solids[Math.floor(Math.random() * this.solids.length)];
            const a = Math.random() * 7;
            const x = s[0] + Math.cos(a) * (s[2] + 1);
            const z = s[1] + Math.sin(a) * (s[2] + 1);
            if (this.openWater(x, z) > 0.5) for (let i = 0; i < 7; i++) this.mist.add({ x: x + (Math.random() - 0.5) * 0.6, y: TH_SEA_LEVEL + 0.1, z: z + (Math.random() - 0.5) * 0.6, vy: 0.025 + Math.random() * 0.025, vx: (Math.random() - 0.5) * 0.02, gravity: 0.0014, life: 700, ramp: [[0.85, 0.95, 0.95, 0, 0.2], [0.85, 0.95, 0.95, 0.45, 0.42], [0.85, 0.95, 0.95, 0, 0.7]] });
        }

        g.towers.forEach((tower) => this.animateTower(tower, ms, t));
        const building = g.gameState === 'playing' || g.gameState === 'waveClear';
        this.pads.forEach(({ pad, light, plus, i }) => {
            const used = g.towers.some((x) => x.padIndex === i);
            const hot = building && !used && g._hoverPadIndex === i;
            const can = g.gold >= TIDEHOLD_TOWERS[g.selectedTowerType].cost;
            plus.visible = !used && building && !hot;
            plus.position.y = 0.95 + Math.sin(t * 2.6 + i) * 0.1;
            plus.material.opacity = can ? 1 : 0.35;
            light.material.opacity = used ? 0.08 : (can ? 0.4 : 0.16) + Math.sin(t * 2.6 + i) * 0.08 + (hot ? 0.3 : 0);
            pad.scale.setScalar(1);
        });

        this.beams = this.beams.filter((b) => {
            b.t += ms;
            const k = 1 - b.t / b.life;
            if (k <= 0) { ThreeKit.dispose(b.root); return false; }
            b.root.children.forEach((m) => { m.material.opacity = m.userData.opacity * k; });
            b.root.scale.x = b.root.scale.z = 0.4 + k * 0.6;
            return true;
        });
        this.rings = this.rings.filter((r) => {
            r.t += ms;
            const k = r.t / r.life;
            if (k >= 1) { ThreeKit.dispose(r.m); return false; }
            r.m.scale.setScalar(Math.max(0.05, r.radius * (1 - Math.pow(1 - k, 2.4))));
            r.m.material.opacity = 0.9 * (1 - k);
            return true;
        });
        this.shards = this.shards.filter((s) => {
            s.t += ms;
            const k = Math.max(0, s.t / s.life);
            if (k >= 1) { ThreeKit.dispose(s.m); return false; }
            const grow = Math.min(1, k * 7) * (1 - Math.max(0, k - 0.6) * 2.4);
            s.m.scale.set(1, Math.max(0.01, s.tall * grow), 1);
            s.m.position.y = 0.16 * s.tall * grow;
            s.m.material.opacity = 0.92 * Math.min(1, (1 - k) * 2.5);
            return true;
        });
        this.flash.intensity *= Math.pow(0.86, ms / 16.67);
        const cam = this.graphics.camera;
        this.kick *= Math.pow(0.88, ms / 16.67);
        cam.position.copy(this.camHome);
        cam.position.x += Math.sin(t * 0.22) * 0.35 + (Math.random() - 0.5) * this.kick;
        cam.position.y += (Math.random() - 0.5) * this.kick;
        cam.lookAt(this.camLook);
        const scale = this.graphics.renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360));
        this.sparks.setScale(scale);
        this.mist.setScale(scale);
        this.sparks.update(ms);
        this.mist.update(ms);
        if (this.hurt > 0) this.hurt -= ms;
        this.updateHud();
    }

    animateTower(tower, ms, t) {
        const m = tower.mesh;
        const u = m.userData;
        if (u.rise < 1) {
            u.rise = Math.min(1, u.rise + ms / 420);
            const k = 1 - Math.pow(1 - u.rise, 3);
            m.scale.set(1, k * (1 + Math.sin(u.rise * Math.PI) * 0.14), 1);
        }
        if (u.ray) {
            if (u.hold > 0) u.hold -= ms;
            else u.aim += ms * 0.0006;
            const off = Math.atan2(Math.sin(u.aim - u.ray.rotation.y), Math.cos(u.aim - u.ray.rotation.y));
            u.ray.rotation.y += off * Math.min(1, ms / 90);
        }
        if (u.orbs) {
            u.recoil = Math.max(0, (u.recoil || 0) - ms / 380);
            u.orbs.position.y = u.muzzleY - 0.05 + Math.sin(t * 2.4 + tower.x) * 0.05 - u.recoil * 0.25;
            u.orbs.rotation.y = t * 0.5;
        }
        if (u.swirl) {
            u.fast = Math.max(0, (u.fast || 0) - ms / 500);
            const n = u.swirl.material.uniforms;
            u.turn = (u.turn || 0) + (ms / 1000) * (1 + u.fast * 1.6);
            n.uTime.value = u.turn;
            n.uFast.value = u.fast * 0.6;
        }
    }

    // ── Interface ───────────────────────────────────────────────────

    updateHud() {
        const g = this.game;
        const s = g.gameState;
        const o = this.overlay;
        const inRun = s === 'playing' || s === 'waveClear' || s === 'paused';
        const wave = Math.min(g.waveIndex + 1, g.waves.length);
        o.set('top', inRun ? `
            <div class="th-purse">${TH_ICONS.coin}<b>${g.gold}</b></div>
            <div class="th-lives ${this.hurt > 0 ? 'hurt' : ''}">${TH_ICONS.heart}<b>${g.lives}</b></div>
            <div class="th-waves"><small>${g.map.name}</small><span>${g.waves.map((_, i) => `<i class="${i < g.waveIndex ? 'done' : i === g.waveIndex ? 'now' : ''}"></i>`).join('')}</span></div>` : '', 'th-top');

        let mid = '';
        if (s === 'waveClear' && !g.mapTransition) {
            const foes = {};
            g.waves[g.waveIndex]?.groups.forEach((q) => { foes[q.type] = (foes[q.type] || 0) + q.count; });
            const left = Math.max(0, g.intermissionTimer);
            mid = `<div class="th-next">
                <div class="th-dial" style="--k:${Math.round((left / g.intermissionDuration) * 40) * 9}deg"><b>${Math.ceil(left)}</b></div>
                ${Object.entries(foes).map(([type, n]) => `<div class="th-foe"><img src="${this.art.enemies[type]}"><b>${n}</b></div>`).join('')}
                <kbd>${isTouchPlay() ? 'TAP' : 'SPACE'}</kbd></div>`;
        }
        o.set('mid', mid, 'th-mid');

        let full = '';
        if (s === 'menu') {
            full = `<h1>TIDEHOLD</h1>
                <div class="th-trio">${Object.keys(TIDEHOLD_TOWERS).map((k) => `<img src="${this.art.towers[k]}">`).join('')}</div>
                <div class="go-click go-start">${startLabel()}</div><small>BEST ${Utils.formatScore(highScoreManager.getTopScore('tidehold'))}</small>`;
        } else if (s === 'paused') {
            full = '<h2>PAUSED</h2>';
        } else if (s === 'victory' || s === 'gameOver') {
            full = `<h2 class="${s}">${s === 'victory' ? 'THE TIDE IS HELD' : 'SWEPT AWAY'}</h2><h3>${Utils.formatScore(g.score)}</h3><div class="go-click go-start">${startLabel()}</div>`;
        } else if (g.mapTransition) {
            full = `<h2 class="victory">${g.map.name.toUpperCase()} HELD</h2><h3>${TIDEHOLD_MAPS[g.mapIndex + 1]?.name || ''}</h3>`;
        }
        o.set('full', full, full ? `th-full ${s}` : '');
    }

    /** Side panel: pictures of the towers, with what each one does and what an upgrade changes. */
    panelHtml() {
        const g = this.game;
        const card = (attr, img, name, cost, { on = false, key = '', role = '', stats = '', hint = '' } = {}) => `
            <button ${attr} title="${hint}" class="th-card ${on ? 'on' : ''} ${g.gold < cost ? 'poor' : ''}">
                <img src="${img}" alt="">${key ? `<kbd>${key}</kbd>` : ''}
                <span><b>${name}</b>${role ? `<small>${role}</small>` : ''}<i>${stats}</i><em>${TH_ICONS.coin}${cost}</em></span>
            </button>`;
        const pick = Object.values(TIDEHOLD_TOWERS).map((d, i) => {
            const st = tideholdGetTowerStats({ type: d.id, level: 1 });
            return card(`data-th-tower="${d.id}"`, this.art.towers[d.id], d.name.replace('Coral ', ''), d.cost, {
                on: g.selectedTowerType === d.id, key: i + 1, role: d.blurb, stats: thStatLine(d.id, st), hint: `${d.name}. ${d.blurb}. ${thStatLine(d.id, st)}`
            });
        }).join('');
        const tower = g.towers.find((t) => t.id === g.selectedTowerId);
        let detail = '';
        if (tower) {
            const def = TIDEHOLD_TOWERS[tower.type];
            const st = tideholdGetTowerStats(tower);
            const cost = def.upgradeCost * tower.level;
            const list = tower.level >= 3 ? [] : tower.branch ? [def.branches[tower.branch]] : Object.values(def.branches);
            const nextLevel = tower.level + 1;
            detail = `<div class="th-detail">
                <img src="${tower.branch ? this.art.branches[tower.branch] : this.art.towers[tower.type]}" alt="">
                <div><b>${tower.branch ? def.branches[tower.branch].name : def.name}</b>
                <s>${[1, 2, 3].map((n) => `<i class="${n <= tower.level ? 'on' : ''}"></i>`).join('')}</s>
                <small>${tower.branch ? def.branches[tower.branch].blurb : def.blurb}</small>
                ${thStatRows(tower.type, st)}</div></div>
                ${list.length ? `<div class="th-ups">${list.map((b) => {
                    const next = tideholdGetTowerStats({ type: tower.type, level: nextLevel, branch: b.id });
                    return card(`data-th-branch="${b.id}"`, this.art.branches[b.id], b.name, cost, {
                        role: b.blurb, stats: thUpgradeLine(tower.type, st, next), hint: `${b.name}. ${b.blurb}. ${thUpgradeLine(tower.type, st, next)}`
                    });
                }).join('')}</div>` : '<p class="th-max">Fully upgraded</p>'}`;
        }
        return `<div class="th-panel"><div class="th-build">${pick}</div>${detail}</div>`;
    }

    destroy() {
        this.overlay.destroy();
        this.setRange(null);
        this.seaTex?.dispose();
        this.graphics.scene.environment?.dispose();
        this.graphics.scene.environment = null;
        ThreeKit.dispose(this.map);
        ThreeKit.dispose(this.live);
    }
}

const thNum = (n) => (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '');

/** One line of the numbers a tower actually uses. */
function thStatLine(type, st) {
    if (type === 'whirlpool') return `${thNum(st.damage * 3)} dmg/s · range ${thNum(st.range)} · hold ${thNum(st.hold)}s`;
    const bits = [`${thNum(st.damage)} dmg`, `range ${thNum(st.range)}`, `${st.fireRate.toFixed(2)}s`];
    if (st.splash) bits.push(`splash ${thNum(st.splash)}`);
    if (st.slow) bits.push(`slow ${Math.round(st.slow * 100)}%`);
    if (st.pierce) bits.push(`pierce ${st.pierce}`);
    if (st.chain) bits.push(`chain ${st.chain}`);
    return bits.join(' · ');
}

function thStatRows(type, st) {
    const row = (icon, label, value) => `<p>${TH_ICONS[icon]}<span>${label}</span><b>${value}</b></p>`;
    if (type === 'whirlpool') {
        return row('damage', 'Damage', `${thNum(st.damage * 3)}/s`) + row('range', 'Range', thNum(st.range)) + row('hold', 'Hold', `${thNum(st.hold)}s`)
            + (st.auraSlow ? row('slow', 'Slow', `${Math.round(st.auraSlow * 100)}%`) : '');
    }
    return row('damage', 'Damage', thNum(st.damage)) + row('range', 'Range', thNum(st.range)) + row('speed', 'Every', `${st.fireRate.toFixed(2)}s`)
        + (st.splash ? row('splash', 'Splash', thNum(st.splash)) : '')
        + (st.slow ? row('slow', 'Slow', `${Math.round(st.slow * 100)}% · ${thNum(st.slowDuration)}s`) : '')
        + (st.pierce ? row('pierce', 'Pierce', st.pierce) : '')
        + (st.chain ? row('chain', 'Chain', st.chain) : '');
}

/** What the upgrade changes, compared with the tower as it stands. */
function thUpgradeLine(type, now, next) {
    const parts = [];
    const add = (label, a, b, suffix = '') => {
        if (Math.abs(b - a) < 0.05 && a === b) return;
        if (Math.abs(b - a) < 0.049) return;
        parts.push(`${label} ${thNum(a)}${suffix}→${thNum(b)}${suffix}`);
    };
    if (type === 'whirlpool') {
        add('dmg/s', now.damage * 3, next.damage * 3);
        add('range', now.range, next.range);
        add('hold', now.hold, next.hold, 's');
    } else {
        add('dmg', now.damage, next.damage);
        add('range', now.range, next.range);
        if (Math.abs(next.fireRate - now.fireRate) >= 0.01) parts.push(`every ${now.fireRate.toFixed(2)}s→${next.fireRate.toFixed(2)}s`);
        if (next.splash) add('splash', now.splash, next.splash);
    }
    if (next.pierce > (now.pierce || 0)) parts.push(`pierce ${next.pierce}`);
    if (next.chain > (now.chain || 0)) parts.push(`chain ${next.chain}`);
    if (next.slow > (now.slow || 0)) parts.push(`slow ${Math.round(next.slow * 100)}%`);
    if (next.slowDuration && Math.abs(next.slowDuration - (now.slowDuration || 0)) >= 0.05) {
        parts.push(`lasts ${thNum(now.slowDuration)}s→${thNum(next.slowDuration)}s`);
    }
    if (next.auraSlow) parts.push(`slow ${Math.round(next.auraSlow * 100)}%`);
    return parts.join(' · ');
}

/** What each tower or upgrade is good at, shown as icons. */
const TH_TRAITS = {
    beacon: ['damage', 'range'], mortar: ['splash', 'slow'], whirlpool: ['hold', 'slow'],
    focus: ['damage', 'speed'], flood: ['range', 'pierce'], prism: ['chain'],
    tide: ['splash', 'slow'], spire: ['damage', 'range'], brine: ['speed'],
    maelstrom: ['range', 'hold'], riptide: ['damage'], undertow: ['slow', 'range']
};

const TH_ICONS = (() => {
    const svg = (body, view = 24) => `<svg viewBox="0 0 ${view} ${view}">${body}</svg>`;
    const line = (d, c = '#8ff5e2') => svg(`<path d="${d}" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`);
    return {
        coin: svg('<circle cx="12" cy="12" r="10" fill="#c98a1c"/><circle cx="12" cy="11.2" r="9" fill="#ffd257"/><path d="M12 5.5v11M8.5 9h7M7.5 13.5q4.500 5 9 0" fill="none" stroke="#a86c10" stroke-width="2"/>'),
        heart: svg('<path d="M12 21C3 14 2 10 2 7.500a5 5 0 0 1 10-1.500 5 5 0 0 1 10 1.500C22 10 21 14 12 21z" fill="#ff5a5f"/><path d="M6 6q2-2 4 0" stroke="#ffc0c0" stroke-width="1.800" fill="none"/>'),
        damage: svg('<path d="M12 1.500l2.600 6.600 7-1.400-4.500 5.500 4.500 5.500-7-1.400L12 22.900l-2.600-6.600-7 1.400 4.500-5.500-4.500-5.500 7 1.400z" fill="#ff9a4a"/>'),
        range: svg('<circle cx="12" cy="12" r="9" fill="none" stroke="#8ff5e2" stroke-width="2.200" stroke-dasharray="4 3"/><circle cx="12" cy="12" r="3" fill="#8ff5e2"/>'),
        speed: line('M4 5l7 7-7 7M12 5l7 7-7 7', '#ffe27a'),
        splash: svg('<path d="M12 2q6 8 6 12a6 6 0 0 1-12 0q0-4 6-12z" fill="#4fd8ff"/><path d="M2 21q10-5 20 0" stroke="#4fd8ff" stroke-width="2.200" fill="none"/>'),
        slow: line('M12 2v20M3.500 7l17 10M20.500 7l-17 10', '#a8dcff'),
        hold: line('M12 12a2 2 0 0 1 3 2 4.500 4.500 0 0 1-8 1 6 6 0 0 1 6-9 8 8 0 0 1 7 10'),
        pierce: line('M2 12h18M15 6l6 6-6 6M7 7v10', '#ffd257'),
        chain: line('M3 18l5-9 5 6 7-11', '#ff9ad8'),
        up: '<u>▲</u>'
    };
})();
