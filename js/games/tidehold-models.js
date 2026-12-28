/**
 * Tidehold models: towers, sea creatures and scenery.
 * Built from ModelKit parts, with y up and the deck surface at y = 0.
 * Every builder returns a THREE.Group. Geometry is cached and shared.
 */
const TH_SEA_LEVEL = -1.45;

const TH_MATS = {
    get(name) {
        if (!this.cache) this.cache = {};
        if (this.cache[name]) return this.cache[name];
        const make = {
            stone: () => ModelKit.material({ roughness: 0.62, metalness: 0.05 }),
            brass: () => ModelKit.material({ roughness: 0.34, metalness: 0.9 }),
            plant: () => ModelKit.material({ roughness: 0.7, metalness: 0 }),
            glow: () => ModelKit.material({ glow: 1.7 }),
            dim: () => ModelKit.material({ glow: 1 })
        }[name];
        const m = make();
        m.userData.shared = true;
        this.cache[name] = m;
        return m;
    }
};

const TH_STONE = [0x8a939a, 0x79828a, 0x99a1a4, 0x6d777e, 0x868a86];
const TH_BRASS = 0xe0ab4a;
const TH_KELP = [0x6f9a34, 0x55802a, 0x86ad42, 0x466f28];

const TH_MODELS = {
    geo: {},

    /** Build a set of kits once, then hand out meshes that share the result. */
    build(key, fn) {
        if (!this.geo[key]) {
            const kits = { stone: new ModelKit('y'), brass: new ModelKit('y'), plant: new ModelKit('y'), glow: new ModelKit('y'), dim: new ModelKit('y') };
            const extra = fn(kits, ThreeKit.random(key.length * 13 + 7)) || {};
            const parts = Object.entries(kits).filter(([, k]) => k.parts.length).map(([name, k]) => {
                const g = k.geometry({ shade: name === 'glow' || name === 'dim' ? 0 : 0.35 });
                g.userData.shared = true;
                return [name, g];
            });
            this.geo[key] = { parts, extra };
        }
        const group = new THREE.Group();
        this.geo[key].parts.forEach(([name, g]) => {
            const mesh = new THREE.Mesh(g, TH_MATS.get(name));
            mesh.castShadow = name !== 'glow' && name !== 'dim';
            mesh.receiveShadow = mesh.castShadow;
            group.add(mesh);
        });
        Object.assign(group.userData, this.geo[key].extra);
        return group;
    },

    halo(color, size, opacity = 0.7) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ThreeKit.glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
        s.scale.setScalar(size);
        return s;
    },

    /** Courses of separate blocks laid around a circle. */
    course(k, rand, { r, y, h, n, depth, turn = 0, colors = TH_STONE, gap = 0.96 }) {
        const w = ((Math.PI * 2 * (r + depth / 2)) / n) * gap;
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + turn;
            const push = (rand() - 0.5) * 0.045;
            k.box(w, h * (0.93 + rand() * 0.07), depth, colors[Math.floor(rand() * colors.length)], Math.sin(a) * (r + push), y, Math.cos(a) * (r + push), { ry: a, rz: (rand() - 0.5) * 0.03 });
        }
    },

    leaf(k, rand, x, y, z, a, size = 1) {
        k.ball(0.1 * size, TH_KELP[Math.floor(rand() * 4)], x, y, z, { seg: 6, sx: 0.75, sy: 1.7, sz: 0.28, ry: a + (rand() - 0.5) * 1.4, rz: (rand() - 0.5) * 1.1 });
    },

    tower(type, level, accent) {
        return this[type](level, accent);
    },

    beacon(level, accent) {
        const rows = 6 + level;
        const g = this.build(`beacon-${level}-${accent}`, ({ stone, brass, plant, glow, dim }, rand) => {
            const dark = [0x59636a, 0x4d575e, 0x667076];
            stone.cyl(1.24, 1.32, 0.2, 0x414b52, 0, 0.1, 0, { seg: 24 });
            this.course(stone, rand, { r: 1.08, y: 0.3, h: 0.24, n: 15, depth: 0.34, colors: dark });
            stone.cyl(0.95, 0.95, 0.4, 0x4a545b, 0, 0.3, 0, { seg: 20 });
            this.course(stone, rand, { r: 0.82, y: 0.52, h: 0.22, n: 12, depth: 0.3, turn: 0.2 });
            stone.cyl(0.72, 0.72, 0.3, 0x4a545b, 0, 0.52, 0, { seg: 20 });
            brass.cyl(0.74, 0.8, 0.09, TH_BRASS, 0, 0.68, 0, { seg: 28 });
            const base = 0.74;
            const step = 0.29;
            const rAt = (y) => 0.66 - y * 0.082;
            for (let i = 0; i < rows; i++) {
                const y = i * step;
                this.course(stone, rand, { r: rAt(y) - 0.09, y: base + y + step / 2, h: step * 0.95, n: 9, depth: 0.2, turn: (i % 2) * 0.35 });
            }
            const h = rows * step;
            stone.cyl(rAt(h) - 0.06, 0.6, h, 0x3c454b, 0, base + h / 2, 0, { seg: 16 });
            // Door and lit windows
            stone.box(0.36, 0.56, 0.12, 0x3a2716, 0, base + 0.26, 0.6);
            stone.cyl(0.18, 0.18, 0.12, 0x3a2716, 0, base + 0.54, 0.6, { rx: Math.PI / 2, seg: 16 });
            brass.ring(0.22, 0.03, TH_BRASS, 0, base + 0.54, 0.65, { rx: Math.PI / 2, seg: 16, arc: Math.PI * 2 });
            for (let i = 1; i < 2 + level; i++) {
                const a = i * 1.9 - 0.9;
                const y = 0.55 + i * 0.42;
                const r = rAt(y) + 0.02;
                dim.box(0.13, 0.24, 0.05, 0xffc55a, Math.sin(a) * r, base + y, Math.cos(a) * r, { ry: a });
                stone.box(0.2, 0.05, 0.1, 0x59636a, Math.sin(a) * r, base + y - 0.15, Math.cos(a) * r, { ry: a });
            }
            [0.34, 0.78].forEach((f) => brass.ring(rAt(h * f) + 0.035, 0.03, TH_BRASS, 0, base + h * f, 0, { seg: 28 }));

            // Gallery, lamp room and roof
            const t = base + h;
            const s = 1 + level * 0.07;
            brass.cyl(0.8 * s, 0.52, 0.17, 0xb98a3a, 0, t + 0.07, 0, { seg: 28 });
            brass.cyl(0.84 * s, 0.84 * s, 0.06, TH_BRASS, 0, t + 0.18, 0, { seg: 28 });
            for (let i = 0; i < 14; i++) {
                const a = (i / 14) * Math.PI * 2;
                brass.cyl(0.018, 0.018, 0.24, TH_BRASS, Math.sin(a) * 0.79 * s, t + 0.33, Math.cos(a) * 0.79 * s, { seg: 5 });
            }
            brass.ring(0.79 * s, 0.022, TH_BRASS, 0, t + 0.45, 0, { seg: 32 });
            brass.cyl(0.5 * s, 0.54 * s, 0.14, 0xb98a3a, 0, t + 0.28, 0, { seg: 20 });
            glow.cyl(0.33 * s, 0.33 * s, 0.56 * s, new THREE.Color(accent).lerp(new THREE.Color(0xffffff), 0.35), 0, t + 0.62 * s, 0, { seg: 12 });
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2 + 0.2;
                brass.box(0.045, 0.62 * s, 0.045, TH_BRASS, Math.sin(a) * 0.42 * s, t + 0.63 * s, Math.cos(a) * 0.42 * s, { ry: a });
            }
            brass.ring(0.42 * s, 0.022, TH_BRASS, 0, t + 0.62 * s, 0, { seg: 24 });
            const r0 = t + 0.94 * s;
            brass.cyl(0.52 * s, 0.6 * s, 0.09, TH_BRASS, 0, r0, 0, { seg: 24 });
            brass.cyl(0.13, 0.52 * s, 0.34 * s, 0xa87a30, 0, r0 + 0.2 * s, 0, { seg: 8, flat: true });
            brass.cyl(0.13, 0.13, 0.1, TH_BRASS, 0, r0 + 0.4 * s, 0);
            brass.ball(0.1, TH_BRASS, 0, r0 + 0.5 * s, 0);
            if (level > 1) {
                brass.cyl(0.015, 0.03, 0.4, TH_BRASS, 0, r0 + 0.72 * s, 0, { seg: 6 });
                brass.box(0.34, 0.12, 0.02, TH_BRASS, 0.1, r0 + 0.82 * s, 0);
            }
            // Kelp trailing from the gallery and heaped round the foot
            for (let i = 0; i < 9; i++) {
                const a = i * 0.7 + rand() * 0.4;
                const n = 5 + Math.floor(rand() * (rows - 1));
                for (let j = 0; j < n; j++) {
                    const y = t + 0.08 - j * 0.2;
                    const r = Math.max(rAt(Math.max(0, y - base)) + 0.1, 0.84 * s - j * 0.1) + (rand() - 0.5) * 0.05;
                    const b = a + Math.sin(j * 0.9 + i) * 0.09;
                    this.leaf(plant, rand, Math.sin(b) * r, y, Math.cos(b) * r, b, 1.05);
                }
            }
            for (let i = 0; i < 22; i++) {
                const a = rand() * 7;
                this.leaf(plant, rand, Math.sin(a) * (1.02 + rand() * 0.2), 0.42 - rand() * 0.24, Math.cos(a) * (1.02 + rand() * 0.2), a, 1.1);
            }
            return { muzzleY: t + 0.62 * s };
        });
        const halo = this.halo(accent, 2.1 + level * 0.3, 0.75);
        halo.position.y = g.userData.muzzleY;
        // Sweeping lamp beam
        const ray = new THREE.Group();
        const beamGeo = this.geo.beam || (this.geo.beam = this.beamGeometry());
        [0, Math.PI].forEach((a) => {
            const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: accent, vertexColors: true, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
            m.rotation.y = a;
            ray.add(m);
        });
        ray.position.y = g.userData.muzzleY;
        g.add(halo, ray);
        g.userData.ray = ray;
        return g;
    },

    beamGeometry() {
        const g = new THREE.CylinderGeometry(0.85, 0.16, 5, 14, 1, true);
        g.rotateX(Math.PI / 2);
        g.translate(0, 0, 2.7);
        const p = g.attributes.position;
        const c = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) c.fill(p.getZ(i) < 1 ? 1 : 0, i * 3, i * 3 + 3);
        g.setAttribute('color', new THREE.BufferAttribute(c, 3));
        g.userData.shared = true;
        return g;
    },

    /** One coral stem that forks as it grows. */
    coral(k, rand, len, r, depth, colors) {
        const c = colors[Math.floor(rand() * colors.length)];
        k.cyl(r * 0.8, r, len, c, 0, len / 2, 0, { seg: 7 });
        k.ball(r * 0.98, c, 0, len, 0, { seg: 7 });
        if (depth <= 0) {
            k.ball(r * 1.15, 0xffc3b4, 0, len + r * 0.35, 0, { seg: 7 });
            return;
        }
        const n = 2 + (rand() < 0.45 ? 1 : 0);
        for (let i = 0; i < n; i++) {
            k.at(0, len * (0.72 + rand() * 0.26), 0, () => this.coral(k, rand, len * (0.62 + rand() * 0.22), r * 0.8, depth - 1, colors), { ry: (i / n) * 6.28 + rand(), rz: 0.45 + rand() * 0.35 });
        }
    },

    mortar(level, accent) {
        const size = 0.94 + level * 0.08;
        const g = this.build(`mortar-${level}-${accent}`, ({ stone, plant, glow }, rand) => {
            const pinks = [0xf0806f, 0xe56a62, 0xf79a86];
            stone.cyl(1.2, 1.32, 0.2, 0x3f494f, 0, 0.1, 0, { seg: 20 });
            for (let i = 0; i < 16; i++) {
                const a = (i / 16) * Math.PI * 2;
                stone.rock(0.2 + rand() * 0.14, [0x6b5c52, 0x7d6a5c, 0x59605c][i % 3], Math.sin(a) * (0.95 + rand() * 0.2), 0.26, Math.cos(a) * (0.95 + rand() * 0.2), { ry: rand() * 6, sy: 0.75 });
            }
            // Reef trunk
            for (let i = 0; i < 26; i++) {
                const f = i / 26;
                const a = i * 2.4;
                const r = 0.62 - f * 0.3;
                stone.ball(0.24 - f * 0.05, [0x8c5b4c, 0xa56e5a, 0x76564a][i % 3], Math.sin(a) * r, 0.3 + f * 1.0 * size, Math.cos(a) * r, { seg: 8 });
            }
            const stems = 8 + level * 2;
            for (let i = 0; i < stems; i++) {
                const a = (i / stems) * Math.PI * 2 + rand() * 0.3;
                const r = 0.62 + rand() * 0.16;
                stone.at(Math.sin(a) * r, 0.24, Math.cos(a) * r, () => this.coral(stone, rand, (0.36 + rand() * 0.14) * size, 0.082, 2, pinks), { ry: a - Math.PI / 2, rz: -0.42 - rand() * 0.3 });
            }
            // Green anemones tucked between the stems
            for (let i = 0; i < 12; i++) {
                const a = i * 2.1;
                for (let j = 0; j < 5; j++) plant.at(Math.sin(a) * 0.86, 0.3, Math.cos(a) * 0.86, () => plant.cyl(0.012, 0.036, 0.3, j % 2 ? 0x2fa58c : 0x5fd0a0, 0, 0.14, 0, { seg: 5 }), { ry: j * 1.25, rz: 0.42 });
            }
            // Bowl
            const y = 1.28 * size;
            stone.cyl(0.74 * size, 0.38, 0.42, 0x9a6a58, 0, y + 0.1, 0, { seg: 18, open: true });
            stone.cyl(0.66 * size, 0.34, 0.36, 0x3c2a28, 0, y + 0.13, 0, { seg: 18 });
            for (let i = 0; i < 18; i++) {
                const a = (i / 18) * Math.PI * 2;
                stone.ball(0.115 + rand() * 0.05, pinks[i % 3], Math.sin(a) * 0.72 * size, y + 0.31 + rand() * 0.05, Math.cos(a) * 0.72 * size, { seg: 8 });
            }
            glow.cyl(0.6 * size, 0.6 * size, 0.02, new THREE.Color(accent).multiplyScalar(0.35), 0, y + 0.3, 0, { seg: 18 });
            return { muzzleY: y + 0.55 };
        });
        const orbs = new THREE.Group();
        const n = 2 + level;
        const base = new THREE.Color(accent);
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            const tint = base.clone().lerp(new THREE.Color(i % 2 ? 0x4aa8ff : 0xb8ffd8), i ? 0.4 : 0);
            const r = 0.25 + (i % 2) * 0.03;
            const orb = new THREE.Mesh(this.geo.orb || (this.geo.orb = Object.assign(new THREE.SphereGeometry(1, 18, 14), { userData: { shared: true } })), new THREE.MeshPhysicalMaterial({ color: tint, emissive: tint, emissiveIntensity: 0.75, roughness: 0.08, clearcoat: 1 }));
            orb.scale.setScalar(r * size);
            orb.position.set(Math.sin(a) * 0.3 * size, i === 0 ? 0.12 : 0, Math.cos(a) * 0.3 * size);
            orbs.add(orb);
        }
        const halo = this.halo(accent, 1.9, 0.5);
        orbs.add(halo);
        orbs.position.y = g.userData.muzzleY;
        g.userData.orbs = orbs;
        g.add(orbs);
        return g;
    },

    swirlMaterial(accent) {
        return new THREE.ShaderMaterial({
            uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(accent) }, uFast: { value: 0 } },
            vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `
                varying vec2 vUv; uniform float uTime, uFast; uniform vec3 uColor;
                float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
                float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
                    return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
                void main() {
                    float r = length(vUv);
                    float a = atan(vUv.y, vUv.x) + 3.2 * log(r + 0.12) + uTime * (1.3 + uFast);
                    vec2 q = vec2(cos(a), sin(a)) * 2.2;
                    float w = n(q * 1.4 + r * 5.0) * 0.6 + n(q * 3.0 - r * 9.0) * 0.4;
                    float arms = pow(0.5 + 0.5 * sin(a * 3.0 + w * 3.0), 3.0);
                    vec3 c = mix(uColor * 0.10, uColor * 0.62, w);
                    c += (uColor * 0.7 + 0.3) * arms * smoothstep(0.1, 0.65, r) * (0.55 + uFast * 0.4);
                    c *= smoothstep(0.02, 0.5, r);
                    c += vec3(0.8, 1.0, 0.95) * smoothstep(0.86, 0.99, r + w * 0.1) * 0.5;
                    gl_FragColor = vec4(c, 1.0);
                }`
        });
    },

    whirlpool(level, accent) {
        const g = this.build(`whirlpool-${level}-${accent}`, ({ stone, brass, glow, plant }, rand) => {
            const dark = [0x5c666d, 0x4f5960, 0x6b757b, 0x646a69];
            stone.cyl(1.52, 1.6, 0.14, 0x3c464c, 0, 0.07, 0, { seg: 28 });
            this.course(stone, rand, { r: 1.38, y: 0.17, h: 0.16, n: 20, depth: 0.32, colors: dark });
            this.course(stone, rand, { r: 1.14, y: 0.3, h: 0.44, n: 15, depth: 0.34, colors: dark, turn: 0.1, gap: 0.94 });
            brass.ring(0.97, 0.026, TH_BRASS, 0, 0.5, 0, { seg: 40 });
            // A rune of three strokes cut into every block
            for (let i = 0; i < 15; i++) {
                const a = (i / 15) * Math.PI * 2 + 0.1;
                glow.at(Math.sin(a) * 1.15, 0.535, Math.cos(a) * 1.15, () => {
                    glow.box(0.026, 0.012, 0.2, accent, 0, 0, 0);
                    glow.box(0.13, 0.012, 0.026, accent, 0.03, 0, -0.05 + (i % 3) * 0.05, { ry: 0.6 - (i % 4) * 0.4 });
                    glow.box(0.11, 0.012, 0.026, accent, -0.03, 0, 0.05 - (i % 2) * 0.09, { ry: -0.7 + (i % 3) * 0.5 });
                }, { ry: a });
            }
            // Standing stones mark each upgrade
            const pillars = level === 1 ? 0 : level === 2 ? 3 : 6;
            for (let i = 0; i < pillars; i++) {
                const a = (i / pillars) * Math.PI * 2 + Math.PI / 6;
                const x = Math.sin(a) * 1.42;
                const z = Math.cos(a) * 1.42;
                stone.box(0.24, 0.95, 0.2, dark[i % 4], x, 0.6, z, { ry: a, rz: 0.05 });
                stone.gem(0.17, 0x727c83, x, 1.1, z, { ry: a, sy: 1.1 });
                glow.box(0.05, 0.5, 0.012, accent, Math.sin(a) * 1.535, 0.65, Math.cos(a) * 1.535, { ry: a });
                glow.gem(0.1, accent, x, 1.42, z);
            }
            for (let i = 0; i < 16; i++) {
                const a = rand() * 7;
                this.leaf(plant, rand, Math.sin(a) * 1.5, 0.2, Math.cos(a) * 1.5, a, 1);
            }
            return { muzzleY: 0.6 };
        });
        const swirl = new THREE.Mesh(this.geo.disc || (this.geo.disc = this.funnel()), this.swirlMaterial(accent));
        swirl.position.y = 0.42;
        g.add(swirl);
        const halo = this.halo(accent, 2.6, 0.28);
        halo.position.y = 0.5;
        g.add(halo);
        g.userData.swirl = swirl;
        return g;
    },

    funnel() {
        const g = new THREE.RingGeometry(0.02, 0.98, 40, 10);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
            const r = Math.hypot(p.getX(i), p.getY(i));
            p.setZ(i, -0.3 * Math.pow(1 - r, 2.2));
        }
        g.rotateX(-Math.PI / 2);
        g.userData.shared = true;
        return g;
    },

    // ── Creatures. They face +z ─────────────────────────────────────

    enemy(type) {
        const g = this[type]();
        g.scale.setScalar(TIDEHOLD_ENEMIES[type].scale);
        return g;
    },

    limb(key, x, y, z, fn) {
        const part = this.build(key, fn);
        part.position.set(x, y, z);
        return part;
    },

    sailor() {
        const root = new THREE.Group();
        const barnacles = (k, rand, n, r, y0, y1) => {
            for (let i = 0; i < n; i++) {
                const a = rand() * 7;
                k.ball(0.028 + rand() * 0.024, [0xcfc8a8, 0xa9b08c, 0x8fbf9a][i % 3], Math.sin(a) * r, y0 + rand() * (y1 - y0), Math.cos(a) * r, { seg: 5 });
            }
        };
        const torso = this.build('sailor-torso', ({ stone, brass, glow, plant }, rand) => {
            stone.cyl(0.25, 0.33, 0.52, 0x2f6296, 0, 0.88, 0, { seg: 10 });
            for (let i = 0; i < 9; i++) {
                const a = (i / 9) * Math.PI * 2;
                stone.box(0.2, 0.26 + rand() * 0.12, 0.03, [0x28537f, 0x336ba4][i % 2], Math.sin(a) * 0.32, 0.55, Math.cos(a) * 0.32, { ry: a, rx: -0.14 });
            }
            stone.box(0.13, 0.42, 0.05, 0xd8d2b8, 0, 0.9, 0.265, { rx: -0.13 });
            [-0.11, 0.11].forEach((x) => [0.74, 0.88, 1.02].forEach((y) => brass.ball(0.024, 0xf2c14e, x, y, 0.29 - (y - 0.74) * 0.13, { seg: 6 })));
            stone.ball(0.15, 0x2a5887, -0.29, 1.1, 0, { seg: 8 });
            stone.ball(0.15, 0x2a5887, 0.29, 1.1, 0, { seg: 8 });
            stone.ring(0.17, 0.06, 0x234b73, 0, 1.17, 0, { seg: 12 });
            // Skull-like head and a peaked cap
            stone.ball(0.185, 0x9fc0a0, 0, 1.36, 0.04, { seg: 12, sy: 1.12 });
            stone.box(0.2, 0.09, 0.14, 0x86a78a, 0, 1.22, 0.1);
            [-0.07, 0.07].forEach((x) => {
                stone.ball(0.055, 0x14211f, x, 1.37, 0.185, { seg: 8 });
                glow.ball(0.034, 0x4dffd8, x, 1.37, 0.215, { seg: 8 });
            });
            stone.cyl(0.23, 0.19, 0.1, 0xe8e4d2, 0, 1.53, 0.02, { seg: 14 });
            stone.cyl(0.2, 0.2, 0.05, 0x1c3a5c, 0, 1.475, 0.02, { seg: 14 });
            stone.box(0.26, 0.02, 0.14, 0x15222f, 0, 1.46, 0.2);
            brass.ball(0.035, 0xf2c14e, 0, 1.49, 0.225, { seg: 6 });
            barnacles(stone, rand, 16, 0.3, 0.65, 1.15);
            for (let i = 0; i < 9; i++) this.leaf(plant, rand, -0.24 + rand() * 0.5, 0.75 + rand() * 0.4, 0.28 - rand() * 0.55, rand() * 6, 0.7);
        });
        const leg = (side) => this.limb('sailor-leg', side * 0.13, 0.56, 0, ({ stone }) => {
            stone.cyl(0.1, 0.09, 0.42, 0x3f4a52, 0, -0.2, 0, { seg: 8 });
            stone.box(0.17, 0.13, 0.27, 0x3a2a1e, 0, -0.48, 0.05);
        });
        const arm = (side) => this.limb(`sailor-arm${side}`, side * 0.32, 1.1, 0.02, ({ stone, brass, glow }) => {
            stone.at(0, 0, 0, () => {
                stone.cyl(0.075, 0.085, 0.42, 0x2a5887, 0, -0.2, 0, { seg: 8 });
                stone.cyl(0.095, 0.095, 0.07, 0xd9b24c, 0, -0.4, 0, { seg: 8 });
                stone.ball(0.075, 0x9fc0a0, 0, -0.48, 0, { seg: 8 });
            }, { rx: -1.05 });
            if (side > 0) {
                brass.box(0.035, 0.62, 0.075, 0xdfe6ea, 0, 0.1, 0.5, { rx: 0.35 });
                brass.box(0.16, 0.035, 0.09, 0xf2c14e, 0, -0.2, 0.4, { rx: 0.35 });
            } else {
                brass.box(0.17, 0.03, 0.17, 0xd9a648, 0, -0.36, 0.44);
                glow.box(0.12, 0.17, 0.12, 0x59ffd0, 0, -0.47, 0.44);
                brass.box(0.17, 0.03, 0.17, 0xd9a648, 0, -0.58, 0.44);
            }
        });
        const parts = { legs: [leg(-1), leg(1)], arms: [arm(-1), arm(1)], torso };
        root.add(torso, ...parts.legs, ...parts.arms);
        root.userData.walk = (t) => {
            const s = Math.sin(t * 7);
            parts.legs[0].rotation.x = s * 0.55;
            parts.legs[1].rotation.x = -s * 0.55;
            parts.arms[0].rotation.x = -s * 0.25;
            parts.arms[1].rotation.x = s * 0.35 - 0.2;
            torso.rotation.z = s * 0.07;
            torso.rotation.x = 0.13;
            root.children.forEach((c) => { c.position.y = (c.userData.baseY ??= c.position.y) + Math.abs(Math.cos(t * 7)) * 0.05; });
        };
        root.userData.barY = 1.85;
        return root;
    },

    crab() {
        const root = new THREE.Group();
        const body = this.build('crab-body', ({ stone, glow, plant }, rand) => {
            stone.ball(0.46, 0xd9562c, 0, 0.44, 0, { seg: 16, sx: 1.25, sy: 0.55, sz: 0.95 });
            stone.ball(0.42, 0xf0a060, 0, 0.36, 0.05, { seg: 14, sx: 1.2, sy: 0.4, sz: 0.95 });
            for (let i = 0; i < 24; i++) {
                const a = rand() * 7;
                const f = Math.sqrt(rand()) * 0.8;
                const x = Math.sin(a) * f * 0.55;
                const z = Math.cos(a) * f * 0.42;
                const y = 0.44 + 0.25 * Math.sqrt(1 - f * f * 0.9);
                if (i % 2) stone.cyl(0.005, 0.045, 0.14, 0x9a3018, x, y + 0.05, z, { seg: 5, rz: -x * 0.9, rx: z * 0.9 });
                else stone.ball(0.045, 0xe9dcbc, x, y, z, { seg: 6, sy: 0.7 });
            }
            [-0.15, 0.15].forEach((x) => {
                stone.cyl(0.025, 0.035, 0.2, 0xb8431f, x, 0.62, 0.36, { seg: 6, rx: 0.3 });
                glow.ball(0.052, 0xfff27a, x, 0.73, 0.4, { seg: 8 });
            });
            for (let i = 0; i < 7; i++) this.leaf(plant, rand, (rand() - 0.5) * 0.8, 0.62, (rand() - 0.7) * 0.4, rand() * 6, 0.7);
        });
        const legs = [0, 1].map((set) => this.build(`crab-legs${set}`, ({ stone }) => {
            [-1, 1].forEach((side) => {
                for (let i = set; i < 4; i += 2) {
                    const z = 0.24 - i * 0.19;
                    stone.at(side * 0.42, 0.4, z, () => {
                        stone.cyl(0.042, 0.055, 0.36, 0xc44c25, side * 0.16, 0.07, 0, { seg: 6, rz: -side * 1.15 });
                        stone.ball(0.056, 0xe5703f, side * 0.32, 0.14, 0, { seg: 6 });
                        stone.cyl(0.05, 0.012, 0.52, 0xa83c1c, side * 0.41, -0.12, 0, { seg: 6, rz: side * 0.33 });
                    }, { ry: side * (0.28 - i * 0.2) });
                }
            });
        }));
        const claws = [-1, 1].map((side) => this.limb(`crab-claw${side}`, side * 0.4, 0.4, 0.3, ({ stone }) => {
            stone.cyl(0.07, 0.07, 0.32, 0xc44c25, side * 0.1, 0.02, 0.13, { rx: 1.2, ry: side * 0.4, seg: 8 });
            stone.ball(0.18, 0xef7038, side * 0.16, 0.07, 0.36, { seg: 12, sx: 0.8, sy: 0.7, sz: 1.2 });
            stone.cyl(0.012, 0.09, 0.36, 0xffc58a, side * 0.22, 0.07, 0.64, { rx: Math.PI / 2, rz: side * 0.22, seg: 7 });
            stone.cyl(0.012, 0.075, 0.3, 0xffc58a, side * 0.06, 0.07, 0.6, { rx: Math.PI / 2, rz: -side * 0.3, seg: 7 });
        }));
        root.add(body, ...legs, ...claws);
        root.userData.walk = (t) => {
            const s = Math.sin(t * 16);
            legs[0].rotation.y = s * 0.17;
            legs[1].rotation.y = -s * 0.17;
            legs[0].position.y = Math.max(0, s) * 0.06;
            legs[1].position.y = Math.max(0, -s) * 0.06;
            claws[0].rotation.y = Math.sin(t * 5) * 0.2;
            claws[1].rotation.y = -Math.sin(t * 5 + 1) * 0.2;
            body.position.y = Math.abs(s) * 0.035;
        };
        root.userData.barY = 1.05;
        return root;
    },

    leviathan() {
        const root = new THREE.Group();
        const hide = [0x2c5266, 0x23455a, 0x37647a];
        const head = this.build('leviathan-head', ({ stone, glow }, rand) => {
            stone.ball(0.36, hide[0], 0, 0.72, 0.08, { seg: 14, sy: 0.82, sz: 1.35 });
            stone.cyl(0.16, 0.31, 0.56, hide[2], 0, 0.72, 0.6, { rx: Math.PI / 2, seg: 10, sx: 1.05 });
            stone.box(0.34, 0.09, 0.6, 0x6fb8a8, 0, 0.5, 0.52, { rx: 0.2 });
            for (let i = 0; i < 6; i++) [-1, 1].forEach((s) => {
                stone.cyl(0.026, 0.002, 0.13, 0xf3efd8, s * (0.2 - i * 0.012), 0.6, 0.4 + i * 0.085, { seg: 5 });
                stone.cyl(0.002, 0.024, 0.11, 0xf3efd8, s * (0.15 - i * 0.008), 0.56, 0.38 + i * 0.08, { seg: 5 });
            });
            [-1, 1].forEach((s) => {
                glow.ball(0.066, 0x5affe4, s * 0.25, 0.86, 0.34, { seg: 8 });
                stone.box(0.05, 0.05, 0.24, 0x16303f, s * 0.25, 0.94, 0.33, { rz: -s * 0.4 });
                for (let i = 0; i < 4; i++) stone.cyl(0.004, 0.055, 0.42, 0x4f8fa0, s * (0.32 + i * 0.03), 0.86 - i * 0.13, -0.22, { rx: -1.1, rz: -s * (0.6 + i * 0.12), seg: 5 });
            });
            for (let i = 0; i < 5; i++) stone.cyl(0.004, 0.06, 0.3 + i * 0.05, 0x7fd6cf, 0, 1.02, 0.3 - i * 0.15, { rx: -0.7, seg: 5 });
        });
        root.add(head);
        const segments = [];
        const n = 10;
        for (let i = 0; i < n; i++) {
            const r = 0.36 * (1 - Math.pow(i / n, 1.7) * 0.82) + 0.02;
            const seg = this.build(`leviathan-seg${i}`, ({ stone, glow }) => {
                stone.ball(r, hide[i % 3], 0, 0, 0, { seg: 12, sy: 0.92, sz: 1.15 });
                stone.ring(r * 0.93, r * 0.13, 0x18323f, 0, 0, 0.02, { rx: Math.PI / 2, seg: 14 });
                stone.cyl(0.004, r * 0.3, r * 1.25, 0x7fd6cf, 0, r * 1.25, -0.02, { rx: -0.55, seg: 5 });
                [-1, 1].forEach((s) => {
                    glow.ball(r * 0.15, 0x35e0cc, s * r * 0.88, -r * 0.1, 0, { seg: 6 });
                    stone.cyl(0.004, r * 0.2, r * 0.7, 0x4f8fa0, s * r * 1.05, r * 0.4, -0.04, { rz: -s * 1, rx: -0.4, seg: 5 });
                });
                if (i === n - 1) {
                    [-1, 1].forEach((s) => stone.box(0.3, 0.03, 0.34, 0x5fb8b0, s * 0.14, 0.02, -0.2, { ry: s * 0.7 }));
                }
            });
            segments.push(seg);
            root.add(seg);
        }
        root.userData.segments = segments;
        root.userData.gap = 0.36;
        root.userData.walk = (t) => {
            head.position.y = Math.sin(t * 2.6) * 0.09;
            head.rotation.y = Math.sin(t * 2.6) * 0.12;
        };
        root.userData.barY = 1.5;
        return root;
    },

    // ── Scenery ─────────────────────────────────────────────────────

    /** Where the tide comes ashore: a barnacled arch around a turning portal. */
    gate() {
        const g = this.build('gate', ({ stone, plant, glow }, rand) => {
            [-1, 1].forEach((s) => {
                for (let i = 0; i < 6; i++) stone.box(0.62 + rand() * 0.08, 0.42, 0.72, TH_STONE[Math.floor(rand() * 5)], s * 1.45, 0.2 + i * 0.42, 0, { ry: (rand() - 0.5) * 0.12 });
                stone.box(0.95, 0.22, 1, 0x59636a, s * 1.45, 0.08, 0);
            });
            for (let i = 0; i <= 8; i++) {
                const a = (i / 8) * Math.PI;
                stone.box(0.66, 0.5, 0.74, TH_STONE[i % 5], Math.cos(a) * 1.45, 2.52 + Math.sin(a) * 1.0, 0, { rz: a - Math.PI / 2 });
            }
            stone.ball(0.3, 0xe5dfc4, 0, 3.62, 0.36, { seg: 12, sy: 1.1 });
            [-0.1, 0.1].forEach((x) => glow.ball(0.075, 0x4dffd8, x, 3.64, 0.6, { seg: 8 }));
            for (let i = 0; i < 40; i++) {
                const a = rand() * Math.PI;
                this.leaf(plant, rand, Math.cos(a) * 1.4, 2.4 + Math.sin(a) * 1.0 - rand() * 0.9, 0.42, 0, 1.5);
            }
        });
        const portal = new THREE.Mesh(new THREE.CircleGeometry(1.22, 40), this.swirlMaterial(0x2ff0d0));
        portal.scale.y = 1.4;
        portal.position.set(0, 1.75, 0);
        portal.material.side = THREE.DoubleSide;
        const halo = this.halo(0x2ff0d0, 4.6, 0.42);
        halo.position.y = 1.8;
        g.add(portal, halo);
        g.userData.swirl = portal;
        return g;
    },

    /** What the player protects: a moonlit crystal on a stepped dais. */
    shrine() {
        const g = this.build('shrine', ({ stone, brass, glow }, rand) => {
            this.course(stone, rand, { r: 1.75, y: 0.1, h: 0.22, n: 22, depth: 0.4 });
            stone.cyl(1.7, 1.7, 0.2, 0x626c73, 0, 0.1, 0, { seg: 28 });
            this.course(stone, rand, { r: 1.25, y: 0.3, h: 0.22, n: 16, depth: 0.36 });
            stone.cyl(1.2, 1.2, 0.24, 0x727c82, 0, 0.3, 0, { seg: 24 });
            brass.ring(1.02, 0.035, TH_BRASS, 0, 0.44, 0, { seg: 36 });
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2 + 0.52;
                const x = Math.sin(a) * 1.5;
                const z = Math.cos(a) * 1.5;
                stone.cyl(0.13, 0.17, 1.5, 0xb7bdbb, x, 0.95, z, { seg: 10 });
                stone.box(0.42, 0.12, 0.42, 0x9aa3a5, x, 0.26, z, { ry: a });
                stone.box(0.4, 0.12, 0.4, 0xc4c9c5, x, 1.74, z, { ry: a });
                brass.ball(0.11, TH_BRASS, x, 1.9, z, { seg: 8 });
            }
            stone.cyl(0.36, 0.5, 0.55, 0x8d979c, 0, 0.66, 0, { seg: 8, flat: true });
            glow.ring(0.62, 0.02, 0x59ffe0, 0, 0.45, 0, { seg: 32 });
        });
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshPhysicalMaterial({ color: 0x7dffea, emissive: 0x18c8b0, emissiveIntensity: 1.1, roughness: 0.05, flatShading: true, clearcoat: 1 }));
        gem.scale.y = 1.55;
        gem.position.y = 1.75;
        gem.castShadow = true;
        const halo = this.halo(0x4affdf, 4, 0.55);
        halo.position.y = 1.75;
        g.add(gem, halo);
        g.userData.gem = gem;
        return g;
    },

    lantern() {
        const g = this.build('lantern', ({ stone, brass, dim }) => {
            stone.cyl(0.15, 0.22, 0.24, 0x59636a, 0, 0.12, 0, { seg: 8, flat: true });
            brass.cyl(0.035, 0.05, 1.25, 0x584a3a, 0, 0.8, 0, { seg: 8 });
            brass.box(0.34, 0.04, 0.04, 0x584a3a, 0.13, 1.4, 0);
            brass.cyl(0.11, 0.15, 0.05, TH_BRASS, 0.26, 1.0, 0, { seg: 8 });
            dim.cyl(0.09, 0.09, 0.22, 0xffd27a, 0.26, 1.13, 0, { seg: 8 });
            for (let i = 0; i < 4; i++) brass.box(0.02, 0.24, 0.02, TH_BRASS, 0.26 + Math.sin(i * 1.57 + 0.78) * 0.105, 1.13, Math.cos(i * 1.57 + 0.78) * 0.105);
            brass.cyl(0.03, 0.16, 0.12, TH_BRASS, 0.26, 1.3, 0, { seg: 8 });
        });
        const halo = this.halo(0xffa63a, 1.5, 0.8);
        halo.position.set(0.26, 1.13, 0);
        g.add(halo);
        g.userData.halo = halo;
        return g;
    },

    /** A build site: brass compass ring over a dark grille. */
    pad() {
        return this.build('pad', ({ stone, brass }, rand) => {
            this.course(stone, rand, { r: 1.5, y: 0.02, h: 0.16, n: 20, depth: 0.3, colors: [0x5c666d, 0x4f5960, 0x6b757b] });
            stone.cyl(1.38, 1.38, 0.1, 0x262f35, 0, 0.02, 0, { seg: 32 });
            brass.ring(1.3, 0.075, TH_BRASS, 0, 0.09, 0, { seg: 44 });
            brass.ring(0.92, 0.03, 0xb98a3a, 0, 0.08, 0, { seg: 36 });
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                const big = i % 2 === 0;
                brass.cyl(0.0, big ? 0.12 : 0.07, big ? 0.86 : 0.55, big ? TH_BRASS : 0xa87a30, Math.sin(a) * (big ? 0.42 : 0.3), 0.075, Math.cos(a) * (big ? 0.42 : 0.3), { rx: Math.PI / 2, rz: -a, seg: 4, sz: 0.3 });
            }
            brass.ball(0.13, TH_BRASS, 0, 0.09, 0, { sy: 0.5 });
        });
    },

    /** Broken hull run aground off the breakwater. */
    wreck() {
        return this.build('wreck', ({ stone, plant }, rand) => {
            const wood = [0x6a4a30, 0x7d5a3a, 0x573c27, 0x8a6844];
            for (let i = 0; i < 11; i++) {
                const z = -2.6 + i * 0.52;
                const w = 1.15 * Math.sin(((i + 1.6) / 13) * Math.PI);
                [-1, 1].forEach((s) => {
                    const broken = s > 0 && i > 6 ? 0.5 : 1;
                    for (let j = 0; j < 4 * broken; j++) stone.box(0.09, 0.34, 0.54, wood[(i + j) % 4], s * w * (0.62 + j * 0.13), 0.1 + j * 0.31, z, { rz: -s * (0.55 - j * 0.12) });
                    stone.box(0.12, 1.35 * broken, 0.09, 0x4a3320, s * w * 0.92, 0.66 * broken, z + 0.24, { rz: -s * 0.24 });
                });
                if (i % 2 && i < 8) stone.box(w * 1.8, 0.07, 0.4, wood[i % 4], 0, 0.92, z);
            }
            stone.cyl(0.07, 0.11, 3.2, 0x5b4128, 0.1, 2.2, -0.5, { rz: 0.22, seg: 8 });
            stone.cyl(0.04, 0.05, 1.7, 0x5b4128, -0.2, 2.9, -0.5, { rz: 1.75, seg: 6 });
            for (let i = 0; i < 6; i++) stone.box(0.28, 0.5 + rand() * 0.6, 0.02, 0xd2c8ac, -0.8 + i * 0.24, 2.5 - rand() * 0.2, -0.48, { rz: 0.15 });
            for (let i = 0; i < 26; i++) this.leaf(plant, rand, (rand() - 0.5) * 2, 0.4 + rand() * 0.7, (rand() - 0.5) * 4.6, rand() * 6, 1.4);
        });
    },

    ribs() {
        return this.build('ribs', ({ stone }) => {
            for (let i = 0; i < 7; i++) {
                const k = 1 - Math.abs(i - 2.6) * 0.13;
                [-1, 1].forEach((s) => {
                    for (let j = 0; j < 7; j++) {
                        const a = (j / 6) * 1.9 - 0.3;
                        stone.ball(0.12 - j * 0.009, j % 2 ? 0xe6dfc6 : 0xd3caad, s * Math.cos(a) * k * 0.95, Math.sin(a) * k * 1.5 + 0.3, i * 0.66 - 2, { seg: 7, sy: 1.9 });
                    }
                });
                stone.ball(0.17, 0xd8d0b4, 0, 0.02, i * 0.66 - 2, { seg: 8, sz: 1.4 });
            }
            stone.ball(0.52, 0xe6dfc6, 0, 0.3, 3.1, { seg: 12, sy: 0.75, sz: 1.5 });
            [-1, 1].forEach((s) => stone.ball(0.15, 0x24302f, s * 0.36, 0.42, 3.2, { seg: 8 }));
        });
    },

    /** Kelp plant about one unit tall, planted at the origin. */
    kelp(variant) {
        return this.build(`kelp-${variant}`, ({ plant }, rand) => {
            const lean = rand() * 6;
            for (let i = 0; i < 12; i++) {
                const y = i / 12;
                const r = Math.sin(y * 4 + variant) * 0.035;
                const x = Math.sin(lean) * r;
                const z = Math.cos(lean) * r;
                plant.cyl(0.012, 0.015, 0.095, 0x58752c, x, y + 0.045, z, { seg: 5 });
                for (let j = 0; j < 3; j++) {
                    const a = i * 2.4 + j * 2.1 + rand();
                    const len = 0.13 * (1.15 - y * 0.6);
                    plant.ball(len / 2, TH_KELP[(i + j) % 4], x + Math.sin(a) * len * 0.55, y + 0.06, z + Math.cos(a) * len * 0.55, { seg: 6, sx: 0.36, sy: 0.16, sz: 1.35, ry: a, rx: -0.75 });
                }
            }
        });
    }
};
