/**
 * Helpers for building detailed low-poly models cheaply.
 * A ModelKit collects coloured primitives and bakes them into one mesh, so a
 * character or building made of forty parts still costs a single draw call.
 */
class ModelKit {
    /** @param {'y'|'z'} up axis that cylinders, cones and tori stand along */
    constructor(up = 'y') {
        this.up = up;
        this.parts = [];
        this.stack = [new THREE.Matrix4()];
    }

    /** Run fn with every part placed relative to a moved / turned / scaled frame. */
    at(x, y, z, fn, { rx = 0, ry = 0, rz = 0, s = 1 } = {}) {
        const m = new THREE.Matrix4().compose(
            new THREE.Vector3(x, y, z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
            new THREE.Vector3(s, s, s)
        );
        this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
        fn(this);
        this.stack.pop();
        return this;
    }

    add(geo, color, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, flat = false } = {}) {
        const m = new THREE.Matrix4().compose(
            new THREE.Vector3(x, y, z),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
            new THREE.Vector3(sx, sy, sz)
        );
        const g = geo.index ? geo.toNonIndexed() : geo;
        g.applyMatrix4(this.stack[this.stack.length - 1].clone().multiply(m));
        if (flat) g.computeVertexNormals();
        this.parts.push({ g, color: new THREE.Color(color) });
        return this;
    }

    stand(geo) {
        if (this.up === 'z') geo.rotateX(Math.PI / 2);
        return geo;
    }

    box(w, h, d, color, x, y, z, o) {
        return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, o);
    }

    cyl(rTop, rBottom, h, color, x, y, z, o = {}) {
        return this.add(this.stand(new THREE.CylinderGeometry(rTop, rBottom, h, o.seg || 12, 1, !!o.open)), color, x, y, z, o);
    }

    ball(r, color, x, y, z, o = {}) {
        return this.add(new THREE.SphereGeometry(r, o.seg || 12, Math.round((o.seg || 12) * 0.7)), color, x, y, z, o);
    }

    rock(r, color, x, y, z, o = {}) {
        return this.add(new THREE.DodecahedronGeometry(r, 0), color, x, y, z, { flat: true, ...o });
    }

    gem(r, color, x, y, z, o = {}) {
        return this.add(new THREE.OctahedronGeometry(r, 0), color, x, y, z, { flat: true, ...o });
    }

    ring(r, tube, color, x, y, z, o = {}) {
        const g = new THREE.TorusGeometry(r, tube, o.tseg || 8, o.seg || 24, o.arc || Math.PI * 2);
        if (this.up === 'y') g.rotateX(Math.PI / 2);
        return this.add(g, color, x, y, z, o);
    }

    /** Merge everything added so far. Lower vertices are darkened slightly for grounding. */
    geometry({ shade = 0.25 } = {}) {
        const total = this.parts.reduce((n, p) => n + p.g.attributes.position.count, 0);
        const pos = new Float32Array(total * 3);
        const nor = new Float32Array(total * 3);
        const col = new Float32Array(total * 3);
        const axis = this.up === 'z' ? 2 : 1;
        let o = 0;
        let lo = Infinity;
        let hi = -Infinity;
        this.parts.forEach(({ g, color }) => {
            pos.set(g.attributes.position.array, o * 3);
            nor.set(g.attributes.normal.array, o * 3);
            for (let i = 0; i < g.attributes.position.count; i++) {
                col[(o + i) * 3] = color.r;
                col[(o + i) * 3 + 1] = color.g;
                col[(o + i) * 3 + 2] = color.b;
                const h = pos[(o + i) * 3 + axis];
                lo = Math.min(lo, h);
                hi = Math.max(hi, h);
            }
            o += g.attributes.position.count;
            g.dispose();
        });
        const reach = Math.min(hi - lo, 60) || 1;
        for (let i = 0; i < total; i++) {
            const k = 1 - shade + shade * Math.min(1, (pos[i * 3 + axis] - lo) / reach);
            col[i * 3] *= k;
            col[i * 3 + 1] *= k;
            col[i * 3 + 2] *= k;
        }
        const out = new THREE.BufferGeometry();
        out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        out.setAttribute('color', new THREE.BufferAttribute(col, 3));
        this.parts = [];
        return out;
    }

    mesh(opts = {}) {
        const m = new THREE.Mesh(this.geometry(opts), ModelKit.material(opts));
        m.castShadow = opts.cast !== false;
        m.receiveShadow = opts.receive !== false;
        return m;
    }

    static material({ roughness = 0.7, metalness = 0.1, glow = 0, transparent = false, opacity = 1 } = {}) {
        if (glow) {
            const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent, opacity, toneMapped: false });
            m.color.setScalar(glow);
            return m;
        }
        return new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness, transparent, opacity });
    }
}

const ThreeKit = {
    canvasTexture(w, h, draw, { repeat = false, srgb = true } = {}) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        draw(c.getContext('2d'), w, h);
        const t = new THREE.CanvasTexture(c);
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        if (repeat) {
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
        }
        return t;
    },

    /** Soft round glow for sprites and light pools. */
    glowTexture() {
        if (!this._glow) {
            this._glow = this.canvasTexture(128, 128, (ctx) => {
                const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
                g.addColorStop(0, 'rgba(255,255,255,1)');
                g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
                g.addColorStop(1, 'rgba(255,255,255,0)');
                ctx.fillStyle = g;
                ctx.fillRect(0, 0, 128, 128);
            });
        }
        return this._glow;
    },

    random(seed) {
        let a = (seed * 48271) % 2147483647 || 1;
        return () => {
            a = (a * 16807) % 2147483647;
            return a / 2147483647;
        };
    },

    /** Insert a bloom pass ahead of the CRT pass so bright parts glow. */
    addBloom(graphics, strength = 0.5, radius = 0.5, threshold = 0.9) {
        const fx = graphics.getScreenEffects();
        const Bloom = window.THREE_ADDONS?.UnrealBloomPass;
        if (!fx?.composer || !Bloom || fx.bloomPass) return;
        const size = new THREE.Vector2(graphics.options.width, graphics.options.height);
        fx.bloomPass = new Bloom(size, strength, radius, threshold);
        fx.composer.insertPass(fx.bloomPass, 1);
    },

    setupShadows(graphics, light, half, mapSize = 2048) {
        const r = graphics.renderer;
        r.shadowMap.enabled = true;
        r.shadowMap.type = THREE.PCFSoftShadowMap;
        light.castShadow = true;
        light.shadow.mapSize.set(mapSize, mapSize);
        light.shadow.bias = -0.0006;
        Object.assign(light.shadow.camera, { left: -half, right: half, top: half, bottom: -half });
        light.shadow.camera.updateProjectionMatrix();
        graphics.scene.add(light.target);
    },

    /** Render a scene straight to an image, cropped to a centred square. */
    snapshot(graphics, scene, camera, size = 256) {
        const r = graphics.renderer;
        const { width, height } = graphics.options;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        r.setRenderTarget(null);
        r.render(scene, camera);
        const src = r.domElement;
        const out = document.createElement('canvas');
        out.width = size;
        out.height = size;
        const s = src.height;
        out.getContext('2d').drawImage(src, (src.width - s) / 2, 0, s, s, 0, 0, size, size);
        return out.toDataURL('image/jpeg', 0.92);
    },

    /** Reflections from a few bright panels: [w, h, x, y, z, power, tint]. */
    studioEnvironment(renderer, background, panels) {
        const room = new THREE.Scene();
        room.background = new THREE.Color(background);
        panels.forEach(([w, h, x, y, z, power, tint]) => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide }));
            m.position.set(x, y, z);
            m.lookAt(0, 0, 0);
            room.add(m);
        });
        const pm = new THREE.PMREMGenerator(renderer);
        const tex = pm.fromScene(room, 0.03).texture;
        pm.dispose();
        this.dispose(room);
        return tex;
    },

    dispose(root) {
        root.traverse((o) => {
            if (o.isInstancedMesh) o.dispose();
            if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
            const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
            mats.forEach((m) => {
                if (m.userData.shared) return;
                if (m.map && m.map !== this._glow && !m.map.userData.shared) m.map.dispose();
                m.dispose();
            });
        });
        root.removeFromParent();
    }
};

/**
 * One draw call of soft round particles.
 * Positions are world space with y up, or board space (y down, z up) when flat.
 */
class SoftParticles {
    constructor(parent, max, additive, flat = false) {
        this.flat = flat;
        this.max = max;
        this.list = [];
        const g = new THREE.BufferGeometry();
        this.pos = new THREE.BufferAttribute(new Float32Array(max * 3), 3);
        this.col = new THREE.BufferAttribute(new Float32Array(max * 4), 4);
        this.size = new THREE.BufferAttribute(new Float32Array(max), 1);
        g.setAttribute('position', this.pos);
        g.setAttribute('tint', this.col);
        g.setAttribute('size', this.size);
        this.material = new THREE.ShaderMaterial({
            uniforms: { map: { value: ThreeKit.glowTexture() }, scale: { value: 900 } },
            vertexShader: `
                attribute vec4 tint; attribute float size; varying vec4 vTint; uniform float scale;
                void main() {
                    vTint = tint;
                    vec4 mv = modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = size * scale / -mv.z;
                    gl_Position = projectionMatrix * mv;
                }`,
            fragmentShader: `
                uniform sampler2D map; varying vec4 vTint;
                void main() { gl_FragColor = vec4(vTint.rgb, vTint.a * texture2D(map, gl_PointCoord).a); }`,
            transparent: true,
            depthWrite: false,
            depthTest: !flat,
            blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
        });
        this.points = new THREE.Points(g, this.material);
        this.points.frustumCulled = false;
        this.points.renderOrder = additive ? 21 : 20;
        parent.add(this.points);
    }

    /** ramp is a list of [r, g, b, a, size] stops spread over the particle's life. */
    add(p) {
        if (this.list.length < this.max) this.list.push({ age: 0, vx: 0, vy: 0, vz: 0, drag: 0, gravity: 0, sway: 0, ...p });
    }

    update(dt) {
        let n = 0;
        this.list = this.list.filter((p) => (p.age += dt) < p.life);
        for (const p of this.list) {
            const k = dt / 16.67;
            const drag = Math.pow(1 - p.drag, k);
            p.vx *= drag;
            p.vy *= drag;
            p.vz *= drag;
            p[this.flat ? 'vz' : 'vy'] -= p.gravity * k;
            p.x += (p.vx + Math.sin(p.age * 0.012 + p.sway * 40) * p.sway) * k;
            p.y += p.vy * k;
            p.z += p.vz * k;
            if (this.flat) p.z = Math.max(2, p.z);
            if (p.orbit) {
                const o = p.orbit;
                o.a += o.spin * dt;
                o.r = Math.max(0.1, o.r - o.pull * dt);
                p.x = o.x + Math.cos(o.a) * o.r;
                p.z = o.z + Math.sin(o.a) * o.r;
            }
            const f = (p.age / p.life) * (p.ramp.length - 1);
            const i = Math.min(p.ramp.length - 2, Math.floor(f));
            const a = p.ramp[i];
            const b = p.ramp[i + 1];
            const m = f - i;
            this.pos.setXYZ(n, p.x, this.flat ? -p.y : p.y, p.z);
            this.col.setXYZW(n, a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m, a[2] + (b[2] - a[2]) * m, a[3] + (b[3] - a[3]) * m);
            this.size.setX(n, (a[4] + (b[4] - a[4]) * m) * (p.scale || 1));
            n++;
        }
        this.points.geometry.setDrawRange(0, n);
        this.pos.needsUpdate = true;
        this.col.needsUpdate = true;
        this.size.needsUpdate = true;
    }

    setScale(pixels) {
        this.material.uniforms.scale.value = pixels;
    }
}
