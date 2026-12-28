/**
 * Everything Containment Grid draws: the reactor under the glass, the plasma
 * balls, energy walls, armour plates, lab and instruments. The rules live in
 * jezzball.js, in an 800 x 600 field. Here 20 field pixels are one unit, the
 * field is centred on the origin and z points at the player.
 */
const CG_REACTORS = [
    { name: 'FUSION', cage: 0x35c8ff, core: [0xff8a1c, 0x7a1ccc], ball: [0xffd060, 0xff4a10], plate: 0x4a6288, deep: 0x04102c },
    { name: 'TOXIN', cage: 0x4cff7a, core: [0xd8ff30, 0x0c7a3c], ball: [0xffc0f4, 0xf024c0], plate: 0x4c6a4e, deep: 0x03180e },
    { name: 'CRYO', cage: 0xa8ecff, core: [0xf0fcff, 0x2a70e0], ball: [0xffe0a0, 0xff6a20], plate: 0x7a90a4, deep: 0x06182a },
    { name: 'INFERNO', cage: 0xffa838, core: [0xfff080, 0xd01c08], ball: [0xc8f8ff, 0x1c9cff], plate: 0x8a5a40, deep: 0x1c0804 },
    { name: 'VOID', cage: 0xc88aff, core: [0x60f0ff, 0xb014c0], ball: [0xe0ffa0, 0x48d010], plate: 0x60547e, deep: 0x0e0420 }
];

const CG_NOISE = `
    float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }`;

/** Jagged glowing arcs, rebuilt whenever they change. */
class BoltSet {
    constructor(parent, max) {
        this.max = max;
        const g = new THREE.BufferGeometry();
        this.pos = new THREE.BufferAttribute(new Float32Array(max * 18), 3);
        this.side = new THREE.BufferAttribute(new Float32Array(max * 6), 1);
        this.col = new THREE.BufferAttribute(new Float32Array(max * 24), 4);
        g.setAttribute('position', this.pos);
        g.setAttribute('side', this.side);
        g.setAttribute('tint', this.col);
        this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
            vertexShader: 'attribute float side; attribute vec4 tint; varying float vS; varying vec4 vT; void main() { vS = side; vT = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: 'varying float vS; varying vec4 vT; void main() { float d = 1.0 - abs(vS); float core = smoothstep(0.72, 0.95, d); gl_FragColor = vec4(vT.rgb * (d * d * 1.1 + core * 0.9) + core * 0.3, vT.a * (d * d + core)); }'
        }));
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 15;
        parent.add(this.mesh);
        this.n = 0;
        this.c = new THREE.Color();
    }

    begin() {
        this.n = 0;
    }

    /** a and b are [x, y, z]. jag is how far the arc strays from a straight line. */
    add(a, b, width, jag, color, alpha = 1, taper = 0) {
        const c = this.c.set(color);
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const len = Math.hypot(dx, dy) || 0.001;
        const nx = -dy / len;
        const ny = dx / len;
        const parts = Math.max(3, Math.min(48, Math.round(len * 1.7)));
        let last = null;
        for (let i = 0; i <= parts; i++) {
            const k = i / parts;
            const off = i && i < parts ? (Math.random() - 0.5) * 2 * jag : 0;
            const w = (width / 2) * (1 - taper * k);
            const x = a[0] + dx * k + nx * off;
            const y = a[1] + dy * k + ny * off;
            const z = a[2] + (b[2] - a[2]) * k;
            const here = [x + nx * w, y + ny * w, x - nx * w, y - ny * w, z];
            if (last && this.n < this.max) {
                const v = this.n * 6;
                [[last, 0, 1], [last, 2, -1], [here, 0, 1], [here, 0, 1], [last, 2, -1], [here, 2, -1]].forEach(([p, o, s], j) => {
                    this.pos.setXYZ(v + j, p[o], p[o + 1], p[4]);
                    this.side.setX(v + j, s);
                    this.col.setXYZW(v + j, c.r, c.g, c.b, alpha);
                });
                this.n++;
            }
            last = here;
        }
    }

    end() {
        this.mesh.geometry.setDrawRange(0, this.n * 6);
        this.pos.needsUpdate = true;
        this.side.needsUpdate = true;
        this.col.needsUpdate = true;
    }
}

class ContainmentView {
    constructor(game) {
        this.game = game;
        this.graphics = game.graphics;
        this.t = 0;
        this.shake = 0;
        this.alarm = 0;
        this.reveal = 1;
        this.boltClock = 0;
        this.tmp = new THREE.Object3D();
        const { lights, renderer, scene, camera } = this.graphics;
        const fx = this.graphics.getScreenEffects();
        if (fx) {
            fx.crtScanlineIntensity = 0.01;
            fx.crtCurvature = 0;
            fx.crtVignetteIntensity = 0.3;
        }
        ThreeKit.addBloom(this.graphics, 0.5, 0.55, 0.95);
        renderer.toneMappingExposure = 1.1;
        lights.ambient.color.setHex(0x8aa4e0);
        lights.ambient.intensity = 0.9;
        lights.key.color.setHex(0xdfeaff);
        lights.key.intensity = 2;
        lights.key.position.set(-14, 20, 26);
        lights.fill.intensity = 0;
        lights.rim.intensity = 0;
        this.coreLight = new THREE.PointLight(0xff9040, 300, 60, 1.5);
        scene.add(this.coreLight);
        camera.near = 1;
        camera.far = 200;
        camera.fov = 40;

        this.root = new THREE.Group();
        scene.add(this.root);
        this.play = new THREE.Group();
        this.root.add(this.play);
        this.buildReactor();
        this.buildField();
        this.buildFrame();
        this.buildLab();
        this.bolts = new BoltSet(this.root, 1500);
        this.arcs = new BoltSet(this.root, 900);
        this.sparks = new SoftParticles(this.root, 2200, true);
        this.overlay = new GameOverlay(game.canvas, 'grid-overlay');
        document.getElementById('game-stats-panel')?.classList.add('gone');
        this.setReactor(1);
        this.aimCamera(0);
    }

    px(x) {
        return x / 20 - 20;
    }

    py(y) {
        return 15 - y / 20;
    }

    // ── Set pieces ──────────────────────────────────────────────────

    /** The shaft, the wire cage and the burning core below the glass. */
    buildReactor() {
        const c = () => ({ value: new THREE.Color() });
        this.shaft = new THREE.Mesh(new THREE.PlaneGeometry(150, 110), new THREE.ShaderMaterial({
            uniforms: { uTime: { value: 0 }, uAlarm: { value: 0 }, uCage: c(), uDeep: c(), uHot: c() },
            vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `varying vec2 vP; uniform float uTime, uAlarm; uniform vec3 uCage, uDeep, uHot; ${CG_NOISE}
                void main() {
                    float r = length(vP);
                    float a = atan(vP.y, vP.x);
                    vec3 c = uDeep * (0.7 + 0.8 * n(vP * 0.12));
                    // Panelled wall of the shaft
                    vec2 cell = vec2(floor(a * 12.732), floor(r / 5.0 - 0.2));
                    float seam = min(abs(fract(a * 12.732) - 0.5), 0.5);
                    float ring = abs(fract(r / 5.0 - 0.2) - 0.5);
                    c *= 0.75 + 0.7 * h(cell);
                    c *= 1.0 - 0.6 * smoothstep(0.44, 0.5, max(seam, ring));
                    float lamp = step(0.8, h(cell + 7.0)) * smoothstep(0.16, 0.05, abs(fract(a * 12.732) - 0.5)) * smoothstep(0.1, 0.03, ring - 0.2);
                    c += uCage * lamp * (0.35 + 0.65 * step(0.4, fract(uTime * 0.6 + h(cell) * 9.0)));
                    // Light pulses running up the shaft
                    c += uCage * 0.35 * smoothstep(0.4, 0.5, ring) * pow(max(0.0, sin(r * 0.16 - uTime * 1.6)), 8.0);
                    c += uHot * 5.0 / (r * r * 0.35 + 18.0);
                    c = mix(c, vec3(0.7, 0.03, 0.02), uAlarm * (0.25 + 0.2 * sin(uTime * 9.0)));
                    gl_FragColor = vec4(c, 1.0);
                }`
        }));
        this.shaft.position.z = -34;
        this.root.add(this.shaft);

        this.reactor = new THREE.Group();
        this.root.add(this.reactor);
        const lines = [];
        const R = 10;
        const at = (u, v) => [R * Math.cos(v) * Math.cos(u), R * Math.sin(v), R * Math.cos(v) * Math.sin(u)];
        for (let i = 0; i < 14; i++) {
            for (let j = 0; j < 40; j++) {
                const u = (i / 14) * Math.PI * 2;
                const v = (j / 40 - 0.5) * Math.PI;
                lines.push([at(u, v), at(u, v + Math.PI / 40)]);
            }
        }
        for (let i = 1; i < 8; i++) {
            const v = (i / 8 - 0.5) * Math.PI;
            for (let j = 0; j < 64; j++) lines.push([at((j / 64) * Math.PI * 2, v), at(((j + 1) / 64) * Math.PI * 2, v)]);
        }
        const tube = new THREE.CylinderGeometry(0.045, 0.045, 1, 5, 1, true);
        tube.rotateX(Math.PI / 2);
        this.cageMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
        this.cage = new THREE.InstancedMesh(tube, this.cageMat, lines.length);
        lines.forEach(([a, b], i) => {
            const o = this.tmp;
            const p = new THREE.Vector3(...a);
            const q = new THREE.Vector3(...b);
            o.position.copy(p).add(q).multiplyScalar(0.5);
            o.scale.set(1, 1, p.distanceTo(q));
            o.lookAt(q);
            o.updateMatrix();
            this.cage.setMatrixAt(i, o.matrix);
        });
        this.reactor.add(this.cage);

        this.core = new THREE.Mesh(new THREE.SphereGeometry(3.5, 48, 36), this.plasma(1));
        this.reactor.add(this.core);
        this.coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: ThreeKit.glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.3 }));
        this.coreGlow.scale.setScalar(15);
        this.reactor.add(this.coreGlow);

        // Turbine ring that turns round the core
        const k = new ModelKit('z');
        k.ring(17, 1, 0x8a96b0, 0, 0, 0, { seg: 72 });
        k.ring(15.4, 0.35, 0xc8a050, 0, 0, 0.4, { seg: 72 });
        for (let i = 0; i < 24; i++) {
            k.at(0, 0, 0, (b) => {
                b.box(2.6, 1.3, 1.6, i % 6 ? 0x5a6478 : 0xd8a020, 18.4, 0, 0);
                b.box(1.2, 0.5, 2.2, 0xb8c2d6, 16.4, 0, 0);
            }, { rz: (i / 24) * Math.PI * 2 });
        }
        this.turbine = k.mesh({ roughness: 0.35, metalness: 0.45, shade: 0, cast: false });
        this.turbine.position.z = -20;
        this.root.add(this.turbine);
    }

    plasma(scale) {
        return new THREE.ShaderMaterial({
            uniforms: { uTime: { value: 0 }, uHot: { value: new THREE.Color() }, uCool: { value: new THREE.Color() }, uScale: { value: scale }, uDim: { value: 1 } },
            vertexShader: `varying vec3 vN, vO; varying float vI;
                void main() {
                    vec4 p = vec4(position, 1.0); vec3 nn = normal; vI = 0.0;
                    #ifdef USE_INSTANCING
                    p = instanceMatrix * p; nn = mat3(instanceMatrix) * nn; vI = float(gl_InstanceID);
                    #endif
                    vO = normal; vN = normalize(normalMatrix * nn);
                    gl_Position = projectionMatrix * modelViewMatrix * p;
                }`,
            fragmentShader: `varying vec3 vN, vO; varying float vI; uniform float uTime, uScale, uDim; uniform vec3 uHot, uCool; ${CG_NOISE}
                void main() {
                    float t = uTime * 0.7 + vI * 3.7;
                    vec2 p = vO.xy * 2.6 * uScale + vec2(vO.z * 1.7, t);
                    float w = n(p + n(p * 1.7 - t) * 2.2);
                    float vein = pow(1.0 - abs(w - 0.5) * 2.0, 6.0);
                    float rim = pow(1.0 - max(vN.z, 0.0), 2.2);
                    float mid = pow(max(vN.z, 0.0), 7.0);
                    vec3 c = mix(uCool, uHot, w * 0.7 + rim * 0.5) * 0.9;
                    c += uHot * (vein * 1.3 + rim * 1.4) + vec3(1.0) * mid * (vein * 0.6 + 0.12);
                    gl_FragColor = vec4(c * uDim, 1.0);
                }`
        });
    }

    buildField() {
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.ShaderMaterial({
            transparent: true, depthWrite: false,
            uniforms: { uTime: { value: 0 }, uCage: { value: new THREE.Color() } },
            vertexShader: 'varying vec2 vP; void main() { vP = position.xy + vec2(20.0, 15.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `varying vec2 vP; uniform float uTime; uniform vec3 uCage;
                void main() {
                    vec2 g = abs(fract(vP / 2.0 + 0.5) - 0.5) * 2.0;
                    float line = smoothstep(0.05, 0.0, min(g.x, g.y));
                    float node = smoothstep(0.2, 0.08, length(g));
                    float sweep = pow(max(0.0, sin((vP.x + vP.y) * 0.09 - uTime * 0.9)), 24.0);
                    vec3 c = vec3(0.008, 0.016, 0.05) + uCage * (line * (0.2 + sweep * 0.5) + node * 0.4 + sweep * 0.03);
                    gl_FragColor = vec4(c, 0.6 + line * 0.25);
                }`
        }));
        glass.position.z = -0.1;
        this.play.add(glass);
        this.glass = glass;

        // Armour plates, shown wherever the mask says ground is captured
        const { width, height } = this.game;
        this.maskW = width / 2;
        this.maskH = height / 2;
        this.maskData = new Uint8Array(this.maskW * this.maskH * 4);
        this.mask = new THREE.DataTexture(this.maskData, this.maskW, this.maskH);
        this.mask.magFilter = THREE.LinearFilter;
        this.mask.minFilter = THREE.LinearFilter;
        this.plates = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.ShaderMaterial({
            
            uniforms: { uMask: { value: this.mask }, uReveal: { value: 1 }, uTime: { value: 0 }, uSeal: { value: 0 }, uPlate: { value: new THREE.Color() }, uCage: { value: new THREE.Color() } },
            vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `varying vec2 vUv; uniform sampler2D uMask; uniform float uReveal, uTime, uSeal; uniform vec3 uPlate, uCage; ${CG_NOISE}
                vec4 hex(vec2 p) {
                    vec2 s = vec2(1.0, 1.7320508);
                    vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
                    vec4 q = vec4(p - c.xy * s, p - (c.zw + 0.5) * s);
                    return dot(q.xy, q.xy) < dot(q.zw, q.zw) ? vec4(q.xy, c.xy) : vec4(q.zw, c.zw + 0.5);
                }
                float filled(vec2 uv) { return texture2D(uMask, vec2(uv.x, 1.0 - uv.y)).r; }
                void main() {
                    vec2 m = texture2D(uMask, vec2(vUv.x, 1.0 - vUv.y)).rg;
                    vec2 p = vUv * vec2(40.0, 30.0) / 1.7;
                    vec4 x = hex(p);
                    float key = h(x.zw);
                    float age = max(clamp(uReveal * 1.7 - key * 0.7, 0.0, 1.0), step(0.5, m.g));
                    float own = step(0.5, m.r) * step(0.02, age);
                    float seal = clamp(uSeal * 2.0 - length(vUv - 0.5) * 1.1 - key * 0.25, 0.0, 1.0);
                    own = max(own, step(0.02, seal));
                    if (own < 0.5) discard;
                    float fresh = 1.0 - (seal > 0.02 && m.r < 0.5 ? seal : age);
                    vec2 a = abs(x.xy);
                    float e = 0.5 - max(a.x, dot(a, vec2(0.5, 0.8660254)));
                    vec3 c = uPlate * (0.42 + 0.22 * key + 0.1 * n(p * 9.0));
                    float bevel = smoothstep(0.1, 0.045, e);
                    c += bevel * uPlate * dot(normalize(x.xy + 0.0001), vec2(-0.55, 0.83)) * 0.6;
                    c *= 0.25 + 0.75 * smoothstep(0.0, 0.035, e);
                    float bolt = smoothstep(0.055, 0.035, length(vec2(abs(x.x) - 0.26, abs(x.y) - 0.15)));
                    c = mix(c, uPlate * 1.25, bolt * 0.8);
                    c += uCage * smoothstep(0.03, 0.0, e) * 0.22;
                    c += uCage * step(0.86, key) * smoothstep(0.12, 0.08, length(x.xy)) * (0.5 + 0.5 * sin(uTime * 3.0 + key * 40.0));
                    // Lit rim where the plates meet open ground
                    vec2 o = vec2(1.0 / 40.0, 1.0 / 30.0) * 0.22;
                    float edge = 4.0 - filled(vUv + vec2(o.x, 0)) - filled(vUv - vec2(o.x, 0)) - filled(vUv + vec2(0, o.y)) - filled(vUv - vec2(0, o.y));
                    c += uCage * clamp(edge, 0.0, 1.0) * 0.5 * (1.0 - uSeal);
                    c += (uCage + 0.15) * fresh * fresh * 0.9;
                    gl_FragColor = vec4(c, 1.0);
                }`
        }));
        this.plates.position.z = 0;
        this.play.add(this.plates);

        // Finished walls: a steel rail with a live strip on top
        this.railMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xaab6cc, roughness: 0.35, metalness: 0.4 }), 400);
        this.stripMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
        this.stripMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.stripMat, 400);
        this.ballMat = this.plasma(1);
        this.ballMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 24, 18), this.ballMat, 60);
        [this.railMesh, this.stripMesh, this.ballMesh].forEach((m) => { m.frustumCulled = false; m.count = 0; this.play.add(m); });

        // Aiming guide: dashes flow outwards to where each end would stop
        this.guide = [1, -1].map((dir) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.16), new THREE.ShaderMaterial({
                transparent: true, depthWrite: false,
                uniforms: { uTime: { value: 0 }, uLen: { value: 1 }, uDir: { value: dir }, uCage: { value: new THREE.Color() } },
                vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
                fragmentShader: `varying vec2 vUv; uniform float uTime, uLen, uDir; uniform vec3 uCage;
                    void main() { float d = (uDir > 0.0 ? vUv.x : 1.0 - vUv.x) * uLen; float dash = step(0.45, fract(d * 1.1 - uTime * 2.2)); gl_FragColor = vec4(mix(uCage, vec3(1.0, 0.95, 0.6), 0.7) * 1.2, dash * 0.75); }`
            }));
            m.position.z = 0.3;
            this.play.add(m);
            return m;
        });
        const k = new ModelKit('z');
        k.ring(0.72, 0.09, 0xffffff, 0, 0, 0, { seg: 36 });
        [1, -1].forEach((s) => {
            k.add(new THREE.ConeGeometry(0.34, 0.62, 4), 0xffe070, s * 1.35, 0, 0, { rz: (-s * Math.PI) / 2 });
            k.box(0.1, 0.34, 0.1, 0xffffff, 0, s * 0.72, 0);
        });
        this.cursor = k.mesh({ glow: 1.5, shade: 0, cast: false });
        this.cursor.position.z = 0.7;
        this.play.add(this.cursor);
    }

    /** Machinery around the field. */
    buildFrame() {
        const k = new ModelKit('z');
        const glow = new ModelKit('z');
        const steel = 0x66728c;
        const pale = 0xa8b4cc;
        [-1, 1].forEach((s) => {
            k.box(43, 1.1, 1.8, steel, 0, s * 15.65, 0);
            k.box(43, 0.35, 2.1, pale, 0, s * 15.35, 0);
            k.box(1.1, 32.4, 1.8, steel, s * 20.65, 0, 0);
            k.box(0.35, 30.8, 2.1, pale, s * 20.35, 0, 0);
            glow.box(40, 0.1, 0.1, 0xffffff, 0, s * 15.1, 0.55);
            glow.box(0.1, 30, 0.1, 0xffffff, s * 20.1, 0, 0.55);
            // Emitter coils on every side
            for (let i = 0; i < 9; i++) {
                k.at(-17.6 + i * 4.4, s * 15.9, 1, (c) => {
                    c.box(1.7, 0.9, 0.5, 0x3c4560, 0, 0, 0);
                    [-0.45, 0, 0.45].forEach((x) => c.cyl(0.17, 0.17, 0.5, 0xd08a40, x, 0, 0.4));
                });
            }
            for (let i = 0; i < 6; i++) {
                k.at(s * 20.9, -12.5 + i * 5, 1, (c) => {
                    c.box(0.9, 1.9, 0.5, 0x3c4560, 0, 0, 0);
                    [-0.5, 0, 0.5].forEach((y) => c.cyl(0.17, 0.17, 0.5, 0xd08a40, 0, y, 0.4));
                });
            }
            [-1, 1].forEach((v) => {
                k.cyl(1.7, 1.9, 2.6, 0x4a5470, s * 20.7, v * 15.7, 0.4, { seg: 8 });
                k.cyl(1.2, 1.2, 0.7, pale, s * 20.7, v * 15.7, 2, { seg: 24 });
                k.ring(1.45, 0.16, 0xd8a020, s * 20.7, v * 15.7, 1.8, { seg: 30 });
                glow.ball(0.75, 0xffffff, s * 20.7, v * 15.7, 2.4);
            });
            // Conduits and a walkway with hazard stripes beyond
            [22.4, 23.1].forEach((x, i) => k.cyl(0.26, 0.26, 36, i ? 0xb06a34 : 0x74809a, s * x, 0, -0.6, { rx: Math.PI / 2 }));
            for (let i = 0; i < 11; i++) k.box(1.9, 0.5, 0.8, 0x333b52, s * 22.8, -15 + i * 3, -0.5);
            for (let i = 0; i < 26; i++) k.box(0.8, 0.7, 0.2, i % 2 ? 0xe0a818 : 0x1c1e26, -20 + i * 1.6, s * 17.6, -0.4, { rz: 0 });
            k.box(48, 0.35, 0.6, steel, 0, s * 17, -0.4);
            k.box(48, 0.35, 0.6, steel, 0, s * 18.2, -0.4);
        });
        const frame = k.mesh({ roughness: 0.4, metalness: 0.3, shade: 0, cast: false });
        this.frameGlow = glow.mesh({ glow: 1.6, shade: 0, cast: false });
        this.play.add(frame, this.frameGlow);
    }

    /** Title foreground: two scientists at their consoles, as on the cabinet. */
    buildLab() {
        this.lab = new THREE.Group();
        this.root.add(this.lab);
        const screen = (text, color) => new THREE.MeshBasicMaterial({
            map: ThreeKit.canvasTexture(256, 160, (c) => {
                c.fillStyle = '#12060a';
                c.fillRect(0, 0, 256, 160);
                c.strokeStyle = `${color}44`;
                for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, 160); c.moveTo(0, i * 20); c.lineTo(256, i * 20); c.stroke(); }
                c.fillStyle = color;
                c.font = '900 48px "Trebuchet MS"';
                c.textAlign = 'center';
                c.fillText(text, 128, 66);
                c.strokeStyle = color;
                c.lineWidth = 5;
                c.beginPath();
                [0, 40, 70, 84, 100, 118, 132, 160, 200, 256].forEach((x, i) => c.lineTo(x, 118 + [0, 0, -4, -30, 26, -18, 8, 0, -8, 0][i]));
                c.stroke();
            })
        });
        this.screens = [];
        [[-1, 'WARNING', '#ff5a30', 0x7a4a26, 14], [1, 'ALERT', '#ff3040', 0x20262e, 13]].forEach(([s, text, color, hair]) => {
            const k = new ModelKit('y');
            const glow = new ModelKit('y');
            k.at(s * 9, -12.4, 9, (d) => {
                d.box(11, 1, 5, 0x3a4a5e, 0, 0, 0, { rx: 0.35 });
                d.box(11, 5, 4, 0x26323f, 0, -2.8, -0.4);
                for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) d.box(0.72, 0.2, 0.62, (i * r) % 5 === 3 ? 0xe8483a : 0xb8c4d4, -3.8 + i * 0.95, 0.72 - r * 0.34, 0.1 + r * 0.9, { rx: 0.35 });
                d.box(6.4, 4.6, 1.6, 0x2c3846, 0, 3, -1.6);
            });
            for (let i = 0; i < 5; i++) glow.box(0.5, 0.25, 0.2, [0x40ff70, 0xffc030, 0xff4030, 0x40ff70, 0x40c0ff][i], s * 13.2, -11 - i * 0.5, 11);
            // Seen from behind: lab coat, hair, glasses
            k.at(s * 13.2, -11.6, 14.4, (m) => {
                m.ball(3, 0xe8eef4, 0, -2, 0, { seg: 24, sy: 1.25, sz: 0.75 });
                m.ball(1.5, 0xe8eef4, -s * 2.3, -1.6, -0.6, { seg: 16, sy: 1.5 });
                m.cyl(0.62, 0.8, 1.6, 0xe0a884, 0, 1.6, -0.1);
                m.ball(1.25, 0xe8b48e, 0, 3, -0.2, { seg: 22, sy: 1.18 });
                m.ball(1.36, hair, s * 0.15, 3.4, 0.12, { seg: 20, sy: 1.02 });
                m.ball(0.3, 0xe0a080, -s * 0.9, 2.85, 0.45, { sy: 1.4 });
                m.box(0.9, 0.09, 0.09, 0x18181c, -s * 1.2, 3.15, 0.1, { ry: s * 1.1 });
                m.cyl(0.8, 0.7, 4.6, 0xdfe6ee, -s * 3, -1.8, -2.4, { rx: 1.25, rz: s * 0.25 });
                m.ball(0.55, 0xe8b48e, -s * 3.3, -1.1, -4.7);
            }, { ry: s * 0.35 });
            const mesh = k.mesh({ roughness: 0.65, shade: 0.1, cast: false });
            this.lab.add(mesh, glow.mesh({ glow: 1.5, shade: 0, cast: false }));
            const face = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.7), screen(text, color));
            face.position.set(s * 9, -9.4, 8.25);
            this.lab.add(face);
            this.screens.push(face.material);
        });
    }

    setReactor(level) {
        const r = CG_REACTORS[(level - 1) % CG_REACTORS.length];
        this.style = r;
        const cage = new THREE.Color(r.cage);
        const s = this.shaft.material.uniforms;
        s.uCage.value.copy(cage);
        s.uDeep.value.setHex(r.deep);
        s.uHot.value.setHex(r.core[0]);
        this.cageMat.color.copy(cage).multiplyScalar(1.15);
        const [hot, cool] = r.core;
        this.core.material.uniforms.uHot.value.setHex(hot);
        this.core.material.uniforms.uCool.value.setHex(cool);
        this.coreGlow.material.color.setHex(hot);
        this.coreLight.color.setHex(hot);
        this.ballMat.uniforms.uHot.value.setHex(r.ball[0]);
        this.ballMat.uniforms.uCool.value.setHex(r.ball[1]);
        this.glass.material.uniforms.uCage.value.copy(cage);
        this.plates.material.uniforms.uCage.value.copy(cage);
        this.plates.material.uniforms.uPlate.value.setHex(r.plate);
        this.stripMat.color.copy(cage).multiplyScalar(1.5);
        this.frameGlow.material.color.copy(cage).multiplyScalar(1.4);
        this.guide.forEach((g) => g.material.uniforms.uCage.value.copy(cage));
    }

    // ── Events from the rules ───────────────────────────────────────

    newLevel() {
        this.setReactor(this.game.level);
        this.maskData.fill(0);
        this.mask.needsUpdate = true;
        this.reveal = 1;
        this.gain = null;
    }

    /** Copy captured ground into the mask; the new part closes plate by plate. */
    captured(regions, before) {
        for (let i = 0; i < this.maskData.length; i += 4) this.maskData[i + 1] = this.maskData[i];
        const w = this.maskW;
        regions.forEach((r) => {
            for (let y = r.y / 2; y < (r.y + r.height) / 2; y++) {
                for (let x = r.x / 2; x < (r.x + r.width) / 2; x++) this.maskData[(y * w + x) * 4] = 255;
            }
        });
        this.mask.needsUpdate = true;
        const total = this.game.totalArea;
        const won = Math.round(((this.game.capturedArea - before) / total) * 100);
        if (won > 0) {
            this.reveal = 0;
            this.gain = { text: `+${won}%`, life: 900 };
        }
        const wall = this.game.walls[this.game.walls.length - 1];
        if (wall) this.sprayWall(wall, this.style.cage, 1.2);
    }

    sprayWall(w, color, power) {
        const c = new THREE.Color(color);
        const len = Math.hypot(w.endX - w.startX, w.endY - w.startY);
        for (let i = 0; i < len / 9; i++) {
            const k = Math.random();
            this.sparks.add({
                x: this.px(w.startX + (w.endX - w.startX) * k), y: this.py(w.startY + (w.endY - w.startY) * k), z: 0.6,
                vx: (Math.random() - 0.5) * 0.2 * power, vy: (Math.random() - 0.5) * 0.2 * power, vz: Math.random() * 0.12,
                drag: 0.04, life: 350 + Math.random() * 350, ramp: [[1, 1, 1, 1, 0.5], [c.r, c.g, c.b, 0.8, 0.35], [c.r, c.g, c.b, 0, 0.08]]
            });
        }
    }

    broken(wall, x, y) {
        this.sprayWall(wall, 0xff5a20, 2.6);
        this.blast(x, y, 60);
        this.shake = 0.7;
        this.alarm = 1;
        this.blow = { a: [this.px(wall.startX), this.py(wall.startY), 0.7], b: [this.px(wall.endX), this.py(wall.endY), 0.7], life: 260 };
    }

    blast(x, y, n) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * 6.3;
            const v = 0.05 + Math.random() * 0.4;
            this.sparks.add({ x: this.px(x), y: this.py(y), z: 0.7, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: Math.random() * 0.1, drag: 0.05, life: 350 + Math.random() * 500, ramp: [[1, 1, 0.9, 1, 0.8], [1, 0.6, 0.15, 0.9, 0.5], [1, 0.15, 0, 0, 0.1]] });
        }
        this.sparks.add({ x: this.px(x), y: this.py(y), z: 0.8, life: 300, ramp: [[1, 0.9, 0.6, 1, 3], [1, 0.4, 0.1, 0, 12]] });
    }

    bounce(ball) {
        if (this.sparks.list.length > 1200) return;
        for (let i = 0; i < 4; i++) this.sparks.add({ x: this.px(ball.x), y: this.py(ball.y), z: 0.5, vx: (Math.random() - 0.5) * 0.2, vy: (Math.random() - 0.5) * 0.2, life: 260, ramp: [[1, 1, 1, 1, 0.3], [1, 0.7, 0.3, 0, 0.06]] });
    }

    // ── Per frame ───────────────────────────────────────────────────

    aimCamera(k) {
        const cam = this.graphics.camera;
        const jolt = () => (Math.random() - 0.5) * this.shake;
        const menu = this.game.gameState === 'menu';
        const sway = menu ? Math.sin(this.t / 2600) * 2 : 0;
        cam.position.set(sway + jolt(), (menu ? -1 : -6.5) + jolt(), menu ? 47 : 53.5);
        cam.lookAt(jolt() * 0.4, menu ? 0.4 : 1.5, 0);
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
    }

    /** Field position under the pointer, or null outside the field. */
    pointer(clientX, clientY) {
        const rect = this.graphics.canvas.getBoundingClientRect();
        const ray = this.ray || (this.ray = new THREE.Raycaster());
        ray.setFromCamera(new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2), this.graphics.camera);
        const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.3), new THREE.Vector3());
        if (!hit) return null;
        return { x: (hit.x + 20) * 20, y: (15 - hit.y) * 20 };
    }

    update(ms) {
        const g = this.game;
        const s = g.gameState;
        const dt = s === 'paused' ? 0 : ms;
        this.t += dt;
        const t = this.t / 1000;
        const menu = s === 'menu';
        this.play.visible = !menu;
        this.lab.visible = menu;
        this.shake *= Math.pow(0.88, dt / 16.67);
        this.alarm = Math.max(0, this.alarm - dt / 700);
        const low = s === 'playing' && g.timeLeft < 10 ? 0.7 : 0;
        const shaft = this.shaft.material.uniforms;
        shaft.uTime.value = t;
        shaft.uAlarm.value = Math.max(this.alarm, low);
        this.core.material.uniforms.uTime.value = t;
        this.ballMat.uniforms.uTime.value = t * 2;
        this.glass.material.uniforms.uTime.value = t;
        this.stripMat.color.setHex(this.style.cage).multiplyScalar(1.4 + Math.sin(t * 5) * 0.2);
        this.frameGlow.material.color.setHex(this.alarm > 0.1 || low ? 0xff3018 : this.style.cage).multiplyScalar(1.4);

        this.reactor.position.set(0, menu ? -0.8 : 0, menu ? 0 : -17);
        this.reactor.scale.setScalar(menu ? 1.08 : 1.15);
        // Keep the reactor dim under the glass, so the balls stand out
        this.core.material.uniforms.uDim.value = menu ? 1 : 0.24;
        this.coreGlow.material.opacity = menu ? 0.3 : 0.1;
        this.cageMat.opacity = menu ? 0.85 : 0.4;
        this.cage.rotation.y = t * 0.18;
        this.cage.rotation.z = 0.12;
        this.core.scale.setScalar(1 + Math.sin(t * 2.4) * 0.03);
        this.coreLight.position.set(0, menu ? -0.8 : 0, menu ? 8 : -10);
        this.coreLight.intensity = (menu ? 420 : 160) * (0.9 + Math.sin(t * 13) * 0.1);
        this.turbine.rotation.z = t * 0.12;
        this.screens.forEach((m, i) => m.color.setScalar(0.75 + 0.5 * (Math.sin(t * 5 + i * 2) > 0)));

        this.reveal = Math.min(1, this.reveal + dt / 420);
        const p = this.plates.material.uniforms;
        p.uReveal.value = this.reveal;
        p.uTime.value = t;
        const sealing = s === 'cleared' ? Math.min(1, g.clearedTimer / 800) : 0;
        p.uSeal.value = sealing;
        if (!menu) this.drawPlay(dt, t, s, sealing);
        this.drawArcs(dt, menu);
        this.aimCamera();
        this.sparks.setScale(this.graphics.renderer.domElement.height / (2 * Math.tan((40 * Math.PI) / 360)));
        this.sparks.update(dt);
        if (this.gain && (this.gain.life -= dt) <= 0) this.gain = null;
        this.updateHud();
    }

    /** Lightning between the core and its cage. */
    drawArcs(dt, menu) {
        this.boltClock -= dt;
        if (this.boltClock > 0) return;
        this.boltClock = 70;
        this.arcs.begin();
        const { x, y, z } = this.reactor.position;
        const s = this.reactor.scale.x;
        const count = menu ? 13 : 5;
        for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2 + Math.random() * 0.45;
            const reach = (menu ? 12 + Math.random() * 9 : 10) * s;
            const from = [x + Math.cos(a) * 3.3 * s, y + Math.sin(a) * 3.3 * s, z + 1.2];
            const to = [x + Math.cos(a) * reach, y + Math.sin(a) * reach, z + 1.2];
            this.arcs.add(from, to, menu ? 1.1 : 0.6, 0.75, 0xffb020, menu ? 1 : 0.2, 0.7);
            const f = 0.35 + Math.random() * 0.4;
            const mid = [from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f, z + 1.2];
            const b = a + (Math.random() < 0.5 ? 0.5 : -0.5);
            this.arcs.add(mid, [mid[0] + Math.cos(b) * 4, mid[1] + Math.sin(b) * 4, z + 1.2], menu ? 0.6 : 0.35, 0.5, 0xff9018, menu ? 0.8 : 0.15, 0.8);
        }
        this.arcs.end();
    }

    drawPlay(dt, t, s, sealing) {
        const g = this.game;
        const o = this.tmp;
        const bar = (mesh, i, w, thick, z, depth) => {
            const flat = w.direction === 'horizontal';
            const len = (flat ? Math.abs(w.endX - w.startX) : Math.abs(w.endY - w.startY)) / 20;
            o.position.set(this.px((w.startX + w.endX) / 2), this.py((w.startY + w.endY) / 2), z);
            o.rotation.set(0, 0, 0);
            o.scale.set(flat ? len : thick, flat ? thick : len, depth);
            o.updateMatrix();
            mesh.setMatrixAt(i, o.matrix);
        };
        const walls = g.walls.slice(-400);
        walls.forEach((w, i) => {
            bar(this.railMesh, i, w, 0.36, 0.2, 0.4);
            bar(this.stripMesh, i, w, 0.12, 0.42, 0.1);
        });
        this.railMesh.count = walls.length;
        this.stripMesh.count = walls.length;
        this.railMesh.instanceMatrix.needsUpdate = true;
        this.stripMesh.instanceMatrix.needsUpdate = true;

        this.bolts.begin();
        const hot = new THREE.Color(this.style.ball[0]);
        const cool = new THREE.Color(this.style.ball[1]);
        const shrink = 1 - sealing;
        g.balls.forEach((b, i) => {
            const x = this.px(b.x);
            const y = this.py(b.y);
            o.position.set(x, y, 0.55);
            o.rotation.set(t * 1.5 + i, t + i * 2, 0);
            o.scale.setScalar(Math.max(0.001, shrink * (1 + Math.sin(t * 12 + i) * 0.05)));
            o.updateMatrix();
            this.ballMesh.setMatrixAt(i, o.matrix);
            if (dt && shrink > 0.1 && s !== 'gameOver') {
                this.sparks.add({ x, y, z: 0.4, life: 240, ramp: [[cool.r, cool.g, cool.b, 0.34, 2.3], [cool.r, cool.g, cool.b, 0, 0.5]] });
                if (g.balls.length < 16) {
                    const a = Math.random() * 6.3;
                    this.bolts.add([x, y, 0.8], [x + Math.cos(a) * 1.35, y + Math.sin(a) * 1.35, 0.8], 0.24, 0.2, hot, 0.8, 0.7);
                }
            }
        });
        this.ballMesh.count = g.balls.length;
        this.ballMesh.instanceMatrix.needsUpdate = true;

        const w = g.currentWall;
        if (w) {
            const a = [this.px(w.startX), this.py(w.startY), 0.6];
            const b = [this.px(w.endX), this.py(w.endY), 0.6];
            this.bolts.add(a, b, 1.1, 0.06, 0xffb428, 1);
            this.bolts.add(a, b, 0.5, 0.42, 0xffd860, 0.9);
            this.bolts.add(a, b, 0.4, 0.5, this.style.cage, 0.8);
            [a, b].forEach((e) => {
                this.sparks.add({ x: e[0], y: e[1], z: 0.8, life: 110, ramp: [[1, 0.95, 0.7, 1, 2.2], [1, 0.6, 0.1, 0, 0.8]] });
                for (let i = 0; i < 2; i++) this.sparks.add({ x: e[0], y: e[1], z: 0.7, vx: (Math.random() - 0.5) * 0.24, vy: (Math.random() - 0.5) * 0.24, life: 260, ramp: [[1, 1, 0.8, 1, 0.3], [1, 0.5, 0.1, 0, 0.06]] });
            });
        }
        if (this.blow) {
            this.blow.life -= dt;
            if (this.blow.life <= 0) this.blow = null;
            else this.bolts.add(this.blow.a, this.blow.b, 1.4, 1.1, 0xff4a18, this.blow.life / 260);
        }
        this.bolts.end();

        // Launcher under the pointer
        const m = g.mouse;
        const aim = s === 'playing' && !g.isDrawing && m.x > 0 && m.y > 0 && m.x < g.width && m.y < g.height && !g.isPointCaptured(m.x, m.y);
        this.cursor.visible = aim;
        this.guide.forEach((q) => { q.visible = aim; });
        this.graphics.canvas.style.cursor = aim ? 'none' : 'default';
        if (!aim) return;
        const flat = g.wallDirection === 'horizontal';
        this.cursor.position.set(this.px(m.x), this.py(m.y), 0.7);
        this.cursor.rotation.z = flat ? 0 : Math.PI / 2;
        this.guide.forEach((q, i) => {
            const far = i === 0 ? (flat ? g.width : 0) : (flat ? 0 : g.height);
            const end = g.advanceWallEnd(flat ? m.x : m.y, far, flat ? m.y : m.x, g.wallDirection).pos;
            const from = flat ? this.px(m.x) : this.py(m.y);
            const to = flat ? this.px(end) : this.py(end);
            const len = Math.max(0.01, Math.abs(to - from));
            q.position.set(flat ? (from + to) / 2 : this.px(m.x), flat ? this.py(m.y) : (from + to) / 2, 0.3);
            q.rotation.z = flat ? 0 : Math.PI / 2;
            q.scale.x = len;
            q.material.uniforms.uLen.value = len;
            q.material.uniforms.uTime.value = t;
        });
    }

    // ── Interface ───────────────────────────────────────────────────

    updateHud() {
        const g = this.game;
        const s = g.gameState;
        const o = this.overlay;
        const run = s !== 'menu' && s !== 'gameOver';
        const css = `--c:#${this.style.cage.toString(16).padStart(6, '0')};--b:#${this.style.ball[1].toString(16).padStart(6, '0')};--h:#${this.style.ball[0].toString(16).padStart(6, '0')}`;
        const pct = Math.min(100, Math.floor((g.capturedArea / g.totalArea) * 1000) / 10);
        const time = Math.max(0, Math.ceil(g.timeLeft));
        const cells = Math.min(12, Math.max(0, g.lives));
        o.set('top', run ? `
            <div class="cg-lives" style="${css}">${'<i></i>'.repeat(cells)}${g.lives > 12 ? `<b>${g.lives}</b>` : ''}</div>
            <div class="cg-score">${Utils.formatScore(g.score)}</div>
            <div class="cg-level" style="${css}"><b>${s === 'cleared' ? g.level - 1 : g.level}</b></div>` : '', 'cg-top');
        o.set('fill', run ? `<div class="cg-tube" style="${css}"><i style="height:${pct}%"></i><u></u></div><b>${Math.floor(pct)}%</b>` : '', 'cg-side cg-fill');
        o.set('time', run ? `<div class="cg-tube ${time <= 10 ? 'hot' : ''}" style="${css}"><i style="height:${Math.round((g.timeLeft / 60) * 200) / 2}%"></i></div><b class="${time <= 10 ? 'hot' : ''}">${time}</b>` : '', 'cg-side cg-time');
        o.set('gain', run && this.gain ? `<div class="cg-gain">${this.gain.text}</div>` : '', 'cg-mid');
        let full = '';
        if (s === 'menu') full = `<h1><span>CONTAINMENT</span>GRID</h1><div class="go-start">${startLabel()}</div>`;
        else if (s === 'ready') full = `<h2>${this.style.name}</h2><div class="cg-balls" style="${css}">${'<i></i>'.repeat(Math.min(24, g.balls.length))}</div><div class="go-start">${startLabel()}</div>`;
        else if (s === 'cleared') full = '<h2>CONTAINED!</h2>';
        else if (s === 'paused') full = '<h2>PAUSED</h2><kbd>P</kbd>';
        else if (s === 'gameOver') full = `<h2 class="over">MELTDOWN</h2><h3>${Utils.formatScore(g.score)}</h3><div class="go-start">${startLabel()}</div>`;
        o.set('full', full, full ? `cg-full ${s}` : '');
    }

    destroy() {
        this.graphics.canvas.style.cursor = '';
        this.overlay.destroy();
        this.mask.dispose();
        ThreeKit.dispose(this.root);
    }
}
