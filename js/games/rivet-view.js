/**
 * Rivet Rage view: 3D world, following camera, HUD and menus.
 * Reads game state each frame and never changes the rules.
 * World space is (x, -y, height) for a game position (x, y).
 */
class RivetView {
    constructor(game) {
        this.game = game;
        this.graphics = game.graphics;
        this.t = 0;
        this.cam = { x: 0, y: 0 };
        this.root = new THREE.Group();
        this.graphics.scene.add(this.root);
        this.actors = new THREE.Group();
        this.root.add(this.actors);

        const fx = this.graphics.getScreenEffects();
        if (fx) {
            fx.crtScanlineIntensity = 0.015;
            fx.crtVignetteIntensity = 0.3;
            fx.crtCurvature = 0;
        }
        ThreeKit.addBloom(this.graphics, 0.55, 0.55, 1);
        this.setupLights();
        this.setupPools();
        this.portraits = this.makePortraits();
        this.overlay = new GameOverlay(game.canvas, 'rivet-overlay');
        this.onOverlayClick = (e) => {
            const run = e.target.closest('[data-run]');
            const card = e.target.closest('[data-card]');
            if (run) {
                game.selectedRun = Number(run.dataset.run);
                game.startGame(RR_RUNS[game.selectedRun].id);
            } else if (card) {
                game.pickCard(Number(card.dataset.card));
            }
        };
        this.overlay.root.addEventListener('click', this.onOverlayClick);
        this.buildSector();
    }

    setupLights() {
        const { lights, scene, renderer, camera } = this.graphics;
        renderer.toneMappingExposure = 1.45;
        lights.fill.intensity = 0;
        lights.rim.intensity = 0.5;
        lights.key.intensity = 3;
        lights.ambient.intensity = 1.5;
        ThreeKit.setupShadows(this.graphics, lights.key, 640);
        lights.key.shadow.camera.near = 100;
        lights.key.shadow.camera.far = 1700;
        lights.key.shadow.normalBias = 1;
        lights.key.shadow.camera.updateProjectionMatrix();
        this.lamp = new THREE.PointLight(0xffd9a0, 90, 330, 1.2);
        this.flash = new THREE.PointLight(0xff8a30, 0, 600, 1.1);
        this.accents = Array.from({ length: 3 }, () => new THREE.PointLight(0xffffff, 0, 460, 1.2));
        scene.add(this.lamp, this.flash, ...this.accents);
        camera.fov = 40;
        camera.near = 20;
        camera.far = 3000;
        camera.up.set(0, 0, 1);
        camera.updateProjectionMatrix();
    }

    flashLight(x, y) {
        this.flash.position.set(x, -y, 60);
        this.flash.intensity = 900;
    }

    // ── Pools of reusable meshes ────────────────────────────────────

    setupPools() {
        const solid = ModelKit.material({ roughness: 0.6, metalness: 0.15 });
        const hit = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const glow = ModelKit.material({ glow: 1.9 });
        this.mats = { solid, hit, glow };
        this.types = {};
        ['goon', 'bagger', 'bruiser', 'drone', 'tycoon'].forEach((t) => { this.types[t] = RR_MODELS[t](); });
        this.views = [];
        this.byEnemy = new Map();

        const G = (geo) => { geo.userData.shared = false; return geo; };
        const basic = (color, k = 1, extra = {}) => {
            const m = new THREE.MeshBasicMaterial({ color, toneMapped: false, ...extra });
            m.color.multiplyScalar(k);
            return m;
        };
        const kit = (fn, opts) => {
            const k = new ModelKit('z');
            fn(k);
            return [k.geometry({ shade: 0 }), ModelKit.material(opts)];
        };
        const P = Math.PI / 2;
        this.pools = {
            bolt: this.pool(G(new THREE.CapsuleGeometry(2.4, 13, 3, 8).rotateZ(P)), basic(0xffa030, 2.6)),
            nail: this.pool(G(new THREE.CapsuleGeometry(1.5, 9, 3, 6).rotateZ(P)), basic(0xffe08a, 2.2)),
            spike: this.pool(...kit((k) => k.cyl(0, 4.4, 26, 0xbdf4ff, 0, 0, 0, { ry: P }), { glow: 1.6 })),
            saw: this.pool(...kit((k) => {
                k.cyl(10, 10, 2, 0xd3dce4, 0, 0, 0, { seg: 24 }).cyl(4, 4, 3, 0xe8622a, 0, 0, 0);
                for (let i = 0; i < 12; i++) k.box(5, 2, 2, 0xffffff, Math.cos(i * 0.524) * 11, Math.sin(i * 0.524) * 11, 0, { rz: i * 0.524 + 0.5 });
            }, { metalness: 0.6, roughness: 0.3 })),
            coin: this.pool(...kit((k) => k.cyl(7, 7, 2.4, 0xffc21a, 0, 0, 0, { seg: 20 }).cyl(5, 5, 3, 0xffe98a, 0, 0, 0, { seg: 20 }), { glow: 1.25 })),
            hp: this.pool(...kit((k) => k.box(20, 15, 13, 0xf4f1ea, 0, 0, 0).box(20.6, 5, 5, 0xe8344a, 0, 0, 0).box(5, 5, 13.6, 0xe8344a, 0, -5.4, 0).box(5, 15.6, 5, 0xe8344a, 0, 0, 4.6).box(14, 5, 5, 0xe8344a, 0, 0, 4.7), { glow: 1 })),
            xp: this.pool(...kit((k) => k.gem(8, 0x37ff9a, 0, 0, 0, { sz: 1.4 }), { glow: 1.5 })),
            wrench: this.pool(...kit((k) => k.box(24, 4.4, 4, 0xe3eaf0, 0, 0, 0).ring(6, 2.6, 0xe3eaf0, 15, 0, 0, { arc: 4.6, rz: 0.84 }).cyl(5, 5, 4, 0xffb02e, -13, 0, 0), { metalness: 0.6, roughness: 0.3 })),
            ring: this.pool(G(new THREE.RingGeometry(15, 18, 40)), basic(0xffffff, 1.6, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), true),
            grease: this.pool(G(new THREE.CircleGeometry(1, 36)), new THREE.MeshStandardMaterial({ color: 0x1c1508, roughness: 0.08, metalness: 0.7, transparent: true, opacity: 0.85 })),
            barrel: this.pool(RR_MODELS.barrel().geometry(), ModelKit.material({ roughness: 0.4, metalness: 0.3 })),
            cache: this.pool(RR_MODELS.cache().geometry(), ModelKit.material({ roughness: 0.6 })),
            bar: this.pool(G(new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({ color: 0x15100c, depthTest: false }), true),
            glow: this.pool(null, null, true)
        };
        this.glowSprite = (color) => new THREE.SpriteMaterial({ map: ThreeKit.glowTexture(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

        this.sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(4, 2, 2), new THREE.MeshBasicMaterial({ toneMapped: false }), RIVET_RAGE.maxParticles + 8);
        this.sparks.frustumCulled = false;
        this.sparks.setColorAt(0, new THREE.Color(1, 1, 1));
        this.actors.add(this.sparks);
        this.dummy = new THREE.Object3D();

        this.fan = new THREE.Mesh(new THREE.BufferGeometry(), basic(0x4fd8ff, 1.2, { transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        this.arcs = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * 7 * 6), 3)), basic(0xd8fbff, 2.4));
        this.arcs.frustumCulled = false;
        this.rail = new THREE.Mesh(new THREE.BoxGeometry(1, 7, 7), basic(0x7affd8, 2.6, { transparent: true, blending: THREE.AdditiveBlending }));
        this.shield = new THREE.Mesh(new THREE.SphereGeometry(34, 24, 14), basic(0x5fcfff, 1, { transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false }));
        this.muzzle = new THREE.Sprite(this.glowSprite(0xffc060));
        this.muzzle.scale.setScalar(60);
        this.actors.add(this.fan, this.arcs, this.rail, this.shield, this.muzzle);

        this.steam = Array.from({ length: 64 }, () => {
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ThreeKit.glowTexture(), color: 0xe4e0f4, transparent: true, depthWrite: false }));
            s.visible = false;
            this.actors.add(s);
            return s;
        });
    }

    pool(geo, mat, noShadow = false) {
        return { geo, mat, noShadow, items: [], used: 0 };
    }

    take(name) {
        const p = this.pools[name];
        let m = p.items[p.used];
        if (!m) {
            // Rings and bars fade or recolour one by one, so they own their material
            const own = name === 'ring' || name === 'bar';
            m = new THREE.Mesh(p.geo, own ? p.mat.clone() : p.mat);
            m.castShadow = !p.noShadow;
            this.actors.add(m);
            p.items.push(m);
        }
        p.used++;
        m.visible = true;
        return m;
    }

    makeActor(parts, bodyMat) {
        const g = new THREE.Group();
        const inner = new THREE.Group();
        g.add(inner);
        const body = new THREE.Mesh(parts.body, bodyMat);
        body.castShadow = true;
        inner.add(body, new THREE.Mesh(parts.glow, this.mats.glow));
        const legs = [];
        if (parts.leg) {
            [1, -1].forEach((s) => {
                const l = new THREE.Mesh(parts.leg, this.mats.solid);
                l.castShadow = true;
                l.position.y = s * parts.stride;
                l.scale.setScalar(parts.legScale || 1);
                g.add(l);
                legs.push(l);
            });
        }
        g.scale.setScalar(parts.scale || 1);
        this.actors.add(g);
        return { g, inner, body, legs };
    }

    viewFor(e) {
        let v = this.byEnemy.get(e);
        if (!v) {
            v = this.views.find((o) => !o.busy && o.type === e.type);
            if (!v) {
                v = this.makeActor(this.types[e.type], this.mats.solid);
                v.type = e.type;
                this.views.push(v);
            }
            v.busy = true;
            v.phase = Math.random() * 6;
            v.g.visible = true;
            this.byEnemy.set(e, v);
        }
        return v;
    }

    poseActor(v, x, y, facing, walking, phase) {
        const step = walking ? Math.sin(phase) : 0;
        v.g.position.set(x, -y, 0);
        const target = -facing;
        let d = target - v.g.rotation.z;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        v.g.rotation.z += d * 0.25;
        v.inner.position.z = Math.abs(Math.cos(phase)) * (walking ? 2.4 : 0);
        v.inner.rotation.x = step * 0.07;
        v.inner.rotation.y = walking ? 0.09 : 0;
        v.legs.forEach((l, i) => {
            const s = i ? -step : step;
            l.position.x = s * 7;
            l.position.z = Math.max(0, i ? -Math.cos(phase) : Math.cos(phase)) * (walking ? 3.4 : 0);
            l.rotation.y = -s * 0.5;
        });
    }

    // ── Sector scenery ──────────────────────────────────────────────

    buildSector() {
        if (this.world) ThreeKit.dispose(this.world);
        const game = this.game;
        const map = game.map;
        const pal = map.palette;
        const rand = ThreeKit.random(game.sector * 77 + 5);
        this.world = new THREE.Group();
        this.root.add(this.world);
        this.anim = [];
        this.graphics.renderer.setClearColor(pal.fog, 1);
        this.graphics.scene.background = new THREE.Color(pal.fog);
        this.graphics.scene.fog = new THREE.Fog(pal.fog, 1050, 1750);
        this.graphics.lights.key.color.setHex(pal.key);
        this.graphics.lights.ambient.color.setHex(pal.ambient);

        this.buildFloor(map, rand);
        const k = new ModelKit('z');
        const g = new ModelKit('z');
        this.buildWalls(map, k, g, rand);
        map.solids.forEach((o) => RR_MODELS.solid(o, k, g, rand));
        this.world.add(k.mesh({ roughness: 0.66, metalness: 0.14, shade: 0.35 }));
        this.world.add(g.mesh({ glow: 1.7, shade: 0, cast: false, receive: false }));

        (map.belts || []).forEach((b) => this.buildBelt(b));
        (map.molten || []).forEach((m) => this.buildMolten(m));
        this.buildVents(map);
        this.buildLift(map);
        this.cam.x = game.player.x;
        this.cam.y = game.player.y;
        this.miniBase = null;
    }

    buildFloor(map, rand) {
        const pal = map.palette;
        const tile = ThreeKit.canvasTexture(512, 512, (ctx) => RR_FLOORS.tile(ctx, map.floor, pal, rand), { repeat: true });
        tile.repeat.set(map.w / 200, map.h / 200);
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(map.w, map.h), new THREE.MeshStandardMaterial({
            map: tile, roughness: map.floor === 'marble' ? 0.6 : 0.85, metalness: map.floor === 'plate' || map.floor === 'grate' ? 0.35 : 0.04
        }));
        floor.position.set(map.w / 2, -map.h / 2, 0);
        floor.receiveShadow = true;
        const decal = ThreeKit.canvasTexture(2048, Math.round((2048 * map.h) / map.w), (ctx, w) => {
            ctx.scale(w / map.w, w / map.w);
            RR_FLOORS.decals(ctx, map, rand);
        });
        const over = new THREE.Mesh(floor.geometry.clone(), new THREE.MeshStandardMaterial({ map: decal, transparent: true, roughness: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
        over.position.copy(floor.position);
        over.position.z = 0.4;
        over.receiveShadow = true;
        this.world.add(floor, over);
    }

    buildWalls(map, k, g, rand) {
        const pal = map.palette;
        const T = 44;
        const panel = (x, y, len, angle, h) => {
            k.at(x, -y, 0, () => g.at(x, -y, 0, () => {
                k.box(len, T, h, pal.wall, 0, T / 2, h / 2).box(len, 9, 6, pal.trim, 0, 2, h).box(len, 4, 12, 0x1a1c20, 0, -1, 6);
                for (let i = -len / 2 + 12; i < len / 2; i += 24) k.box(12, 5, 7, pal.trim, i, -1.4, 6, { ry: 0.5 });
                if (h < 40) return;
                k.cyl(4, 4, len, 0xa9713f, 0, -4, h - 16, { rz: Math.PI / 2, rx: 0, ry: 0, seg: 10 });
                k.box(10, 12, h + 8, pal.wall, -len / 2 + 5, -3, (h + 8) / 2).box(14, 16, 6, pal.trim, -len / 2 + 5, -3, h + 8);
                if (rand() > 0.35) {
                    k.box(54, 4, 28, 0x1a1c20, 14, -1, h * 0.52);
                    g.box(22, 2, 21, [0xffd58a, 0x8fd8ff, 0x9a8f7a][Math.floor(rand() * 3)], 1.500, -3.4, h * 0.52).box(22, 2, 21, 0xb89a6a, 27, -3.4, h * 0.52);
                } else {
                    k.cyl(15, 15, 5, 0x2b3036, 14, -2, h * 0.54, { rx: Math.PI / 2, seg: 20 });
                    for (let i = 0; i < 4; i++) k.box(26, 2, 5, 0x8b949c, 14, -5, h * 0.54, { ry: (i * Math.PI) / 4 });
                }
            }, { rz: angle }), { rz: angle });
        };
        if (map.round) {
            const n = 40;
            for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2;
                const x = map.w / 2 + Math.cos(a) * (map.w / 2);
                const y = map.h / 2 + Math.sin(a) * (map.h / 2);
                const tx = -Math.sin(a) * map.w;
                const ty = Math.cos(a) * map.h;
                const len = (Math.hypot(tx, ty) * Math.PI) / n + 8;
                panel(x, y, len, Math.atan2(-ty, tx) + Math.PI, Math.sin(a) > 0.25 ? 16 : 84);
            }
            return;
        }
        const run = (len, at) => {
            const n = Math.round(len / 160);
            for (let i = 0; i < n; i++) at(((i + 0.5) * len) / n, len / n);
        };
        run(map.w, (o, l) => panel(o, 0, l, 0, 88));
        run(map.w, (o, l) => panel(o, map.h, l, Math.PI, 14));
        run(map.h, (o, l) => panel(0, o, l, Math.PI / 2, 60));
        run(map.h, (o, l) => panel(map.w, o, l, -Math.PI / 2, 60));
    }

    buildBelt(b) {
        const along = b.vx !== 0;
        const tex = ThreeKit.canvasTexture(128, 128, (ctx) => {
            ctx.fillStyle = '#23282e';
            ctx.fillRect(0, 0, 128, 128);
            for (let y = 0; y < 128; y += 16) {
                ctx.fillStyle = '#2f363e';
                ctx.fillRect(0, y, 128, 12);
                ctx.fillStyle = '#464f59';
                ctx.fillRect(0, y, 128, 2);
            }
            ctx.strokeStyle = '#f2c230';
            ctx.lineWidth = 12;
            ctx.beginPath();
            ctx.moveTo(38, 84);
            ctx.lineTo(64, 48);
            ctx.lineTo(90, 84);
            ctx.stroke();
        }, { repeat: true });
        const L = along ? b.w : b.h;
        const W = along ? b.h : b.w;
        tex.repeat.set(1, L / 84);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
        m.position.set(b.x + b.w / 2, -(b.y + b.h / 2), 1.4);
        m.rotation.z = along ? (b.vx > 0 ? -Math.PI / 2 : Math.PI / 2) : b.vy > 0 ? Math.PI : 0;
        m.receiveShadow = true;
        this.world.add(m);
        const speed = Math.hypot(b.vx, b.vy) / 84;
        this.anim.push((dt) => { tex.offset.y -= speed * dt; });
        const k = new ModelKit('z');
        k.at(b.x + b.w / 2, -(b.y + b.h / 2), 0, () => {
            [-1, 1].forEach((s) => {
                if (along) k.box(b.w, 5, 7, 0xf0a020, 0, s * (b.h / 2 + 2), 3.5);
                else k.box(5, b.h, 7, 0xf0a020, s * (b.w / 2 + 2), 0, 3.5);
            });
            for (let o = -L / 2 + 20; o < L / 2; o += 60) [-1, 1].forEach((s) => k.box(9, 9, 9, 0x39454f, along ? o : s * (b.w / 2 + 2), along ? s * (b.h / 2 + 2) : o, 4.5));
        });
        this.world.add(k.mesh());
    }

    buildMolten(m) {
        const tex = ThreeKit.canvasTexture(256, 256, (ctx) => RR_FLOORS.lava(ctx, ThreeKit.random(9)), { repeat: true });
        tex.repeat.set(m.w / 130, m.h / 130);
        const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
        mat.color.setScalar(1.35);
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(m.w, m.h), mat);
        pool.position.set(m.x + m.w / 2, -(m.y + m.h / 2), 1);
        this.world.add(pool);
        this.anim.push((dt) => {
            tex.offset.x += 0.0016 * dt;
            tex.offset.y = Math.sin(this.t * 0.0006) * 0.06;
        });
        const k = new ModelKit('z');
        const rand = ThreeKit.random(Math.round(m.x + m.y));
        for (let x = m.x; x < m.x + m.w; x += 24) [m.y - 4, m.y + m.h + 4].forEach((y) => k.box(23, 13, 7 + rand() * 4, [0x4a3a36, 0x57443e][Math.floor(rand() * 2)], x + 12, -y, 4));
        for (let y = m.y; y < m.y + m.h; y += 24) [m.x - 4, m.x + m.w + 4].forEach((x) => k.box(13, 23, 7 + rand() * 4, [0x4a3a36, 0x57443e][Math.floor(rand() * 2)], x, -y - 12, 4));
        this.world.add(k.mesh());
    }

    buildVents(map) {
        this.ventViews = (map.vents || []).map((v) => {
            const k = new ModelKit('z');
            k.ring(v.r, 4, 0xd3b46a, 0, 0, 1.500, { seg: 40 });
            for (let i = -4; i <= 4; i++) {
                const half = Math.sqrt(Math.max(0, v.r * v.r - (i * 11) ** 2));
                k.box(half * 2, 4, 3, 0x7a86a0, 0, i * 11, 1.5);
            }
            const mesh = k.mesh({ metalness: 0.5 });
            mesh.position.set(v.x, -v.y, 0);
            const mat = new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0, toneMapped: false });
            const under = new THREE.Mesh(new THREE.CircleGeometry(v.r, 36), mat);
            under.position.set(v.x, -v.y, 0.8);
            this.world.add(mesh, under);
            return mat;
        });
    }

    buildLift(map) {
        const [x, y] = map.lift;
        const k = new ModelKit('z');
        const g = new ModelKit('z');
        k.box(104, 104, 5, 0x3a424c, 0, 0, 2.5).box(88, 88, 2, 0x59656e, 0, 0, 5.5);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => k.box(9, 9, 80, 0xf0a020, a * 47, b * 47, 40));
        k.box(104, 9, 9, 0xf0a020, 0, 47, 80).box(9, 104, 9, 0xf0a020, 47, 0, 80).box(9, 104, 9, 0xf0a020, -47, 0, 80);
        for (let i = -4; i <= 4; i++) k.box(1.8, 1.8, 74, 0x8b949c, i * 10, 47, 40);
        const m = k.mesh({ metalness: 0.3 });
        const arrow = new THREE.Shape([[0, 24], [22, 0], [9, 0], [9, -22], [-9, -22], [-9, 0], [-22, 0]].map(([a, b]) => new THREE.Vector2(a, b)));
        this.liftArrow = new THREE.Mesh(new THREE.ShapeGeometry(arrow), new THREE.MeshBasicMaterial({ color: 0xff4030, toneMapped: false }));
        this.liftArrow.position.z = 7;
        this.liftBeam = new THREE.Mesh(new THREE.CylinderGeometry(44, 44, 420, 28, 1, true).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({
            color: 0x49ff9a, transparent: true, opacity: 0.2, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
        }));
        this.liftBeam.position.z = 215;
        const group = new THREE.Group();
        group.position.set(x, -y, 0);
        group.add(m, this.liftArrow, this.liftBeam);
        this.world.add(group);
        g.parts = [];
    }

    // ── Portraits for the menu ──────────────────────────────────────

    makePortraits() {
        const out = {};
        const renderer = this.graphics.renderer;
        const cam = new THREE.PerspectiveCamera(30, 4 / 3, 1, 1000);
        cam.up.set(0, 0, 1);
        cam.position.set(128, -62, 58);
        cam.lookAt(6, 0, 30);
        const exposure = renderer.toneMappingExposure;
        renderer.toneMappingExposure = 1.2;
        RR_RUNS.forEach((run) => {
            const s = new THREE.Scene();
            s.background = new THREE.Color(run.color).multiplyScalar(0.2);
            s.add(new THREE.HemisphereLight(0xffffff, 0x554433, 1.6));
            const key = new THREE.DirectionalLight(0xfff0d8, 3);
            key.position.set(90, -70, 120);
            const rim = new THREE.DirectionalLight(run.color, 4);
            rim.position.set(-80, 60, 60);
            s.add(key, rim);
            const disc = new THREE.Mesh(new THREE.CircleGeometry(40, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(run.color).multiplyScalar(0.55) }));
            s.add(disc);
            const parts = RR_MODELS.worker(RR_LOOKS[run.id]);
            const g = new THREE.Group();
            g.add(new THREE.Mesh(parts.body, this.mats.solid), new THREE.Mesh(parts.glow, this.mats.glow));
            [1, -1].forEach((d) => {
                const l = new THREE.Mesh(parts.leg, this.mats.solid);
                l.position.y = d * 5.4;
                g.add(l);
            });
            g.rotation.z = -0.12;
            s.add(g);
            out[run.id] = ThreeKit.snapshot(this.graphics, s, cam, 320);
            [parts.body, parts.glow, parts.leg].forEach((x) => x.dispose());
        });
        renderer.toneMappingExposure = exposure;
        return out;
    }

    setHero(id) {
        if (this.heroId === id) return;
        this.heroId = id;
        if (this.hero) {
            this.hero.g.removeFromParent();
            this.hero.parts.forEach((g) => g.dispose());
        }
        const parts = RR_MODELS.worker(RR_LOOKS[id] || RR_LOOKS.riveter);
        this.heroMat = this.heroMat || ModelKit.material({ roughness: 0.55, metalness: 0.12 });
        this.hero = this.makeActor(parts, this.heroMat);
        this.hero.parts = [parts.body, parts.glow, parts.leg];
        // Flat shape drawn only where scenery hides the hero, so you never lose track of them
        this.ghostMat = this.ghostMat || new THREE.MeshBasicMaterial({ color: 0xffb52e, depthFunc: THREE.GreaterDepth, depthWrite: false });
        this.hero.g.traverse((o) => { o.renderOrder = 2; });
        const ghost = new THREE.Mesh(parts.body, this.ghostMat);
        ghost.renderOrder = 1;
        this.hero.inner.add(ghost);
    }

    // ── Per-frame sync ──────────────────────────────────────────────

    sync(deltaMs) {
        const game = this.game;
        const running = game.gameState === 'playing';
        const menu = game.gameState === 'menu' || game.gameState === 'pickrun';
        const dt = deltaMs / 16.67;
        if (running || menu) this.t += deltaMs;
        const p = game.player;
        Object.values(this.pools).forEach((o) => { o.used = 0; });

        this.setHero(menu ? RR_RUNS[game.selectedRun].id : p.runId);
        if (running || menu) this.anim.forEach((fn) => fn(dt));

        // Title scene: the hero sprinting ahead of an angry board meeting
        const demo = menu ? this.demo || (this.demo = [['goon', -150, -34], ['goon', -176, 44], ['bagger', -226, 4], ['drone', -132, -92], ['bruiser', -286, -56], ['tycoon', -340, 60], ['goon', -270, 116], ['goon', -236, -128]]
            .map(([type, x, y]) => ({ type, x: p.x + x, y: p.y + y, facing: 0, hp: 1, maxHp: 1 }))) : null;
        const crowd = demo || game.enemies;

        const target = running ? game.nearestEnemy(360) : null;
        const facing = menu ? 0 : target ? Math.atan2(target.y - p.y, target.x - p.x) : p.facing;
        this.poseActor(this.hero, p.x, p.y, facing, menu || p.moving, menu ? this.t / 90 : p.anim / 85);
        const blink = p.invincibleMs > 0 && running && Math.floor(p.invincibleMs / 70) % 2;
        this.hero.g.visible = !blink;
        this.heroMat.emissive.setHex(p.overclockActive > 0 ? 0x662200 : 0);
        this.lamp.position.set(p.x, -p.y - 30, 90);

        const seen = new Set();
        crowd.forEach((e) => {
            const v = this.viewFor(e);
            seen.add(e);
            if (running || menu) v.phase += (e.type === 'bruiser' || e.type === 'tycoon' ? 0.11 : 0.17) * dt * (e.slowMs > 0 ? 0.5 : 1);
            this.poseActor(v, e.x, e.y, e.facing || 0, true, v.phase);
            if (e.type === 'drone') v.inner.position.z = Math.sin(v.phase) * 5;
            v.body.material = e.flash > 0 ? this.mats.hit : this.mats.solid;
            if (e.hp < e.maxHp && e.hp > 0) this.drawBar(e.x, e.y, (e.type === 'tycoon' ? 112 : e.type === 'bruiser' ? 76 : 64), e.hp / e.maxHp, e.type === 'tycoon' ? 80 : 32);
        });
        this.byEnemy.forEach((v, e) => {
            if (seen.has(e)) return;
            v.busy = false;
            v.g.visible = false;
            this.byEnemy.delete(e);
        });
        if (!menu) this.demo = null;

        this.syncItems(p, dt);
        this.syncEffects(p, dt);
        Object.values(this.pools).forEach((o) => { for (let i = o.used; i < o.items.length; i++) o.items[i].visible = false; });
        this.syncCamera(p, menu, dt);
        this.syncOverlay();
    }

    drawBar(x, y, z, k, w) {
        const back = this.take('bar');
        back.position.set(x, -y, z);
        back.scale.set(w + 4, 8, 1);
        back.material.color.setHex(0x120d0a);
        back.renderOrder = 10;
        const fill = this.take('bar');
        fill.position.set(x - (w * (1 - k)) / 2, -y - 0.4, z + 0.6);
        fill.scale.set(w * k, 4.4, 1);
        fill.material.color.setHex(k > 0.5 ? 0x5cf08a : k > 0.25 ? 0xffc21a : 0xff4a3a);
        fill.renderOrder = 11;
        [back, fill].forEach((m) => m.quaternion.copy(this.graphics.camera.quaternion));
    }

    syncItems(p, dt) {
        const game = this.game;
        const spin = this.t * 0.003;
        game.barrels.forEach((b) => this.take('barrel').position.set(b.x, -b.y, 0));
        game.caches.forEach((c) => {
            this.take('cache').position.set(c.x, -c.y, 0);
            const r = this.take('ring');
            r.position.set(c.x, -c.y, 2);
            r.scale.setScalar(1.7 + Math.sin(this.t * 0.005) * 0.16);
            r.material.color.setHex(0xffd23f);
            r.material.opacity = 0.9;
        });
        game.pickups.forEach((o) => {
            const m = this.take(o.type === 'hp' ? 'hp' : 'xp');
            m.position.set(o.x, -o.y, 14 + Math.sin(this.t * 0.006 + o.x) * 4);
            m.rotation.z = spin + o.x;
        });
        game.projectiles.forEach((o) => {
            const m = this.take(o.kind === 'spike' || o.kind === 'nail' || o.kind === 'saw' ? o.kind : 'bolt');
            m.position.set(o.x, -o.y, o.kind === 'saw' ? 14 : 27);
            m.rotation.z = o.kind === 'saw' ? -(o.spin || 0) : -Math.atan2(o.vy, o.vx);
            if (!o.shown) {
                o.shown = true;
                const a = Math.atan2(o.vy, o.vx);
                this.muzzle.position.set(p.x + Math.cos(a) * 42, -p.y - Math.sin(a) * 42, 30);
                this.muzzleLife = 1;
            }
        });
        game.enemyBullets.forEach((o) => {
            const m = this.take('coin');
            m.position.set(o.x, -o.y, 26);
            m.rotation.set(Math.PI / 2, 0, 0);
            m.rotation.y = this.t * 0.014;
        });
        game.orbs.forEach((o) => {
            if (o.x == null) return;
            const m = this.take('wrench');
            m.position.set(o.x, -o.y, 24);
            m.rotation.z = -this.t * 0.016;
        });
        game.zones.forEach((z) => {
            const m = this.take('grease');
            m.position.set(z.x, -z.y, 1.2);
            m.scale.setScalar(z.radius * Math.min(1, z.life / 300));
        });
        this.muzzleLife = Math.max(0, (this.muzzleLife || 0) - 0.22 * dt);
        this.muzzle.visible = this.muzzleLife > 0;
        this.muzzle.material.opacity = this.muzzleLife;
        this.lamp.intensity = 90 + this.muzzleLife * 130;
    }

    syncEffects(p, dt) {
        const game = this.game;
        const c = new THREE.Color();
        let n = 0;
        game.particles.forEach((o) => {
            const k = Math.max(0, Math.min(1, o.life / (o.maxLife || 200)));
            if (o.kind === 'ring') {
                const r = this.take('ring');
                r.position.set(o.x, -o.y, 5);
                r.scale.setScalar(o.scale * 1.5);
                r.material.color.setHex(o.color).multiplyScalar(1.8);
                r.material.opacity = k;
                return;
            }
            if (n >= this.sparks.count && n >= RIVET_RAGE.maxParticles + 8) return;
            const d = this.dummy;
            d.position.set(o.x, -o.y, 8 + Math.sin(k * Math.PI) * 30);
            d.rotation.set(o.kind === 'debris' ? o.life * 0.02 : 0, 0, -Math.atan2(o.vy, o.vx));
            d.scale.setScalar(o.scale * (0.4 + k) * (o.kind === 'debris' ? 1.6 : 1));
            d.updateMatrix();
            this.sparks.setMatrixAt(n, d.matrix);
            c.setHex(o.color ?? 0xffaa33);
            if (o.kind !== 'debris') c.multiplyScalar(1 + k * 1.8);
            this.sparks.setColorAt(n, c);
            n++;
        });
        this.sparks.count = n;
        this.sparks.instanceMatrix.needsUpdate = true;
        this.sparks.instanceColor.needsUpdate = true;

        const w = game.welderFlash;
        this.fan.visible = !!w;
        this.arcs.visible = !!w;
        if (w) {
            this.fan.geometry.dispose();
            this.fan.geometry = new THREE.CircleGeometry(w.range, 14, -w.angle - w.arc / 2, w.arc);
            this.fan.position.set(p.x, -p.y, 22);
            const pos = this.arcs.geometry.attributes.position;
            let i = 0;
            for (let b = 0; b < 6; b++) {
                const a = -w.angle + (Math.random() - 0.5) * w.arc;
                let x = p.x + Math.cos(-w.angle) * 34;
                let y = -p.y + Math.sin(-w.angle) * 34;
                for (let s = 1; s <= 7; s++) {
                    const r = 34 + ((w.range - 34) * s) / 7;
                    const nx = p.x + Math.cos(a) * r + (Math.random() - 0.5) * 16;
                    const ny = -p.y + Math.sin(a) * r + (Math.random() - 0.5) * 16;
                    pos.setXYZ(i++, x, y, 28);
                    pos.setXYZ(i++, nx, ny, 28);
                    x = nx;
                    y = ny;
                }
            }
            pos.needsUpdate = true;
        }
        const r = game.railFlash;
        this.rail.visible = !!r;
        if (r) {
            const len = Math.hypot(r.x2 - r.x1, r.y2 - r.y1);
            this.rail.position.set((r.x1 + r.x2) / 2, -(r.y1 + r.y2) / 2, 29);
            this.rail.scale.x = len;
            this.rail.rotation.z = -Math.atan2(r.y2 - r.y1, r.x2 - r.x1);
        }
        if (game.hammerFlash > 0) {
            const h = game.weapons.find((o) => o.id === 'forgeHammer');
            const m = this.take('ring');
            const k = game.hammerFlash / 180;
            m.position.set(p.x, -p.y, 4);
            m.scale.setScalar(((h ? game.weaponStats(h).range : 70) / 17) * (1.15 - k * 0.6));
            m.material.color.setHex(0xff8a3a).multiplyScalar(2);
            m.material.opacity = k;
        }
        this.shield.visible = !!(p.powers.pulseShield && p.shieldActive);
        this.shield.position.set(p.x, -p.y, 26);
        this.shield.scale.setScalar(1 + Math.sin(this.t * 0.01) * 0.05);
        this.flash.intensity *= Math.pow(0.86, dt);

        // Steam columns
        let s = 0;
        game.vents.forEach((v, i) => {
            this.ventViews[i].opacity = v.on ? 0.5 : v.warn ? 0.35 + 0.35 * Math.sin(this.t * 0.03) : 0;
            if (!v.on) return;
            for (let j = 0; j < 8 && s < this.steam.length; j++) {
                const m = this.steam[s++];
                const k = (this.t * 0.0011 + j / 8) % 1;
                m.visible = true;
                m.position.set(v.x + Math.sin(j * 2.4) * v.r * 0.5, -v.y + Math.cos(j * 2.4) * v.r * 0.5, k * 150);
                m.scale.setScalar(44 + k * 90);
                m.material.opacity = 0.62 * (1 - k);
            }
        });
        for (; s < this.steam.length; s++) this.steam[s].visible = false;

        this.liftArrow.material.color.setHex(game.liftOpen ? 0x49ff9a : 0xc02a20);
        this.liftBeam.visible = game.liftOpen;
        this.liftBeam.material.opacity = 0.16 + Math.sin(this.t * 0.005) * 0.06;

        // Nearest molten pools and vents lend their light
        const spots = (game.map.molten || []).map((m) => [Math.max(m.x, Math.min(p.x, m.x + m.w)), Math.max(m.y, Math.min(p.y, m.y + m.h)), 0xff6a1a])
            .concat(game.map.solids.filter((o) => o.kind === 'furnace' || o.kind === 'boiler').map((o) => [o.x + o.w / 2, o.y + o.h + 40, 0xff7a2a]))
            .sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.y) - Math.hypot(b[0] - p.x, b[1] - p.y));
        this.accents.forEach((l, i) => {
            const o = spots[i];
            l.intensity = o ? 170 + Math.sin(this.t * 0.009 + i) * 22 : 0;
            if (o) {
                l.position.set(o[0], -o[1], 46);
                l.color.setHex(o[2]);
            }
        });
    }

    syncCamera(p, menu, dt) {
        const cam = this.graphics.camera;
        const key = this.graphics.lights.key;
        const { map } = this.game;
        if (menu) {
            const a = Math.sin(this.t * 0.0002) * 0.18;
            cam.position.set(p.x + 215 + a * 60, -p.y - 210 + a * 120, 112);
            cam.lookAt(p.x - 66, -p.y - 14, 42);
        } else {
            const lead = 34;
            const tx = Math.max(255, Math.min(map.w - 255, p.x + Math.cos(p.facing) * (p.moving ? lead : 0)));
            const ty = Math.max(165, Math.min(map.h - 190, p.y + Math.sin(p.facing) * (p.moving ? lead : 0)));
            const k = 1 - Math.pow(0.9, dt);
            this.cam.x += (tx - this.cam.x) * k;
            this.cam.y += (ty - this.cam.y) * k;
            const fx = this.graphics.getScreenEffects();
            const o = fx ? fx.getShakeOffset() : { x: 0, y: 0 };
            cam.position.set(this.cam.x + o.x, -this.cam.y - 385 + o.y, 545);
            cam.lookAt(this.cam.x + o.x, -this.cam.y - 14 + o.y, 0);
        }
        key.position.set(p.x - 330, -p.y + 260, 820);
        key.target.position.set(p.x, -p.y, 0);
    }

    // ── HUD and menus ───────────────────────────────────────────────

    syncOverlay() {
        const game = this.game;
        const o = this.overlay;
        const s = game.gameState;
        const p = game.player;
        const live = s === 'playing' || s === 'paused' || s === 'levelup';
        const hearts = Array.from({ length: p.maxHp }, (_, i) => `<i class="${i < p.hp ? '' : 'gone'}">${rrIcon('maxHp')}</i>`).join('');
        const powers = Object.entries(p.powers).filter(([, v]) => v > 0).map(([id]) => {
            const lit = (id === 'pulseShield' && p.shieldActive) || (id === 'dash' && p.dashCd <= 0) || (id === 'overclock' && p.overclockActive > 0) || (id === 'berserk' && p.hp / p.maxHp <= 0.4) || ['thorns', 'chainKill', 'ricochet', 'magnetPulse'].includes(id);
            return `<i class="${lit ? '' : 'dim'}">${rrIcon(id)}</i>`;
        }).join('');
        o.set('who', live ? `<img src="${this.portraits[p.runId]}" alt=""><b>${game.level}</b>
            <div><div class="rr-hats">${hearts}</div><div class="rr-xp"><u style="width:${Math.round((game.xp / game.xpToNext) * 100)}%"></u></div><div class="rr-pow">${powers}</div></div>` : '', live ? 'rr-who' : '');
        o.set('guns', live ? game.weapons.map((w) => `<div>${rrIcon(w.id)}<span>${Array.from({ length: RR_WEAPONS[w.id].maxLevel }, (_, i) => `<i class="${i < w.level ? 'on' : ''}"></i>`).join('')}</span></div>`).join('') : '', live ? 'rr-guns' : '');
        const pips = Array.from({ length: RIVET_RAGE.wavesPerSector }, (_, i) => {
            const k = i < game.sectorWaves ? 100 : i === game.sectorWaves ? Math.round((game.waveTimer / RIVET_RAGE.waveDurationMs) * 100) : 0;
            return `<i><u style="width:${k}%"></u></i>`;
        }).join('');
        o.set('wave', live ? `${pips}<em class="${game.liftOpen ? 'open' : ''}">${RivetView.liftIcon}</em>` : '', live ? 'rr-wave' : '');
        o.set('banner', s === 'playing' && game.bannerMs > 0 ? game.bannerName : '', s === 'playing' && game.bannerMs > 0 ? 'rr-banner' : '');
        if (o.set('map', live ? '<canvas width="220" height="170"></canvas>' : '', live ? 'rr-map' : '')) this.miniBase = null;
        if (live) this.drawMiniMap();
        this.syncPointer(live);

        let html = '';
        if (s === 'menu') {
            html = `<div class="rr-title"><h1><span>RIVET</span><span>RAGE</span></h1><div class="go-start">${startLabel()}</div></div>`;
        } else if (s === 'pickrun') {
            html = `<div class="rr-runs">${RR_RUNS.map((r, i) => {
                const powers2 = { sprinter: 'dash', foreman: 'pulseShield', sawbones: 'ricochet', loader: 'magnetPulse', sparkie: 'damage' }[r.id];
                return `<div class="go-click ${i === game.selectedRun ? 'sel' : ''}" data-run="${i}" style="--c:${this.hex(r.color)}">
                    <img src="${this.portraits[r.id]}" alt=""><h3>${r.name}</h3>
                    <p>${rrIcon(r.weapons[0])}${powers2 ? rrIcon(powers2) : ''}</p></div>`;
            }).join('')}</div>`;
        } else if (s === 'levelup') {
            html = `<div class="rr-up"><h2>LEVEL ${game.level}</h2><div>${game.levelUpCards.map((c, i) => this.card(c, i)).join('')}</div></div>`;
        } else if (s === 'paused') {
            html = '<div class="rr-over"><h2>PAUSED</h2></div>';
        } else if (s === 'gameOver') {
            html = `<div class="rr-over"><img src="${this.portraits[p.runId]}" alt=""><h2>SHIFT OVER</h2><h1>${Utils.formatScore(game.score)}</h1>
                <p>${rrIcon('berserk')}<b>${game.kills}</b>${rrIcon('fireRate')}<b>${game.wave}</b>${RivetView.liftIcon}<b>${game.sector + 1}</b></p>
                <div class="go-start">NEW RUN</div></div>`;
        }
        o.set('screen', html, html ? `rr-screen ${s}` : '');
    }

    hex(n) {
        return `#${n.toString(16).padStart(6, '0')}`;
    }

    card(c, i) {
        const weapon = c.type === 'weapon';
        const id = weapon ? c.weaponId : c.statId;
        const def = weapon ? RR_WEAPONS[id] : RR_STATS[id];
        const owned = weapon ? this.game.weapons.find((w) => w.id === id) : null;
        const next = owned ? owned.level + 1 : 1;
        const foot = weapon
            ? `<span>${Array.from({ length: def.maxLevel }, (_, n) => `<i class="${n < next - 1 ? 'on' : n === next - 1 ? 'new' : ''}"></i>`).join('')}</span>`
            : `<b>${RR_EFFECT[id] || (this.game.player.powers[id] ? 'UPGRADE' : 'NEW')}</b>`;
        return `<div class="go-click ${weapon ? 'weapon' : ''}" data-card="${i}"><kbd>${i + 1}</kbd>${rrIcon(id)}<h3>${def.name}</h3>${foot}${!weapon && RR_EFFECT[id] && id !== 'dash' ? '' : `<small>${def.desc}</small>`}</div>`;
    }

    /** Edge arrow towards the open lift. */
    syncPointer(live) {
        const game = this.game;
        const show = live && game.liftOpen && game.gameState === 'playing';
        let html = '';
        if (show) {
            const [lx, ly] = game.map.lift;
            const dx = lx - game.player.x;
            const dy = ly - game.player.y;
            if (Math.hypot(dx, dy) > 260) {
                const a = Math.atan2(dy, dx);
                const k = Math.min(43 / Math.max(0.01, Math.abs(Math.cos(a))), 38 / Math.max(0.01, Math.abs(Math.sin(a))));
                html = `<div style="left:${50 + Math.cos(a) * k}%;top:${52 + Math.sin(a) * k}%"><svg viewBox="0 0 48 48" style="transform:rotate(${Math.round((a * 180) / Math.PI)}deg)"><path d="M6 14h18V4l20 20-20 20V34H6z" fill="#49ff9a" stroke="#063" stroke-width="3"/></svg></div>`;
            }
        }
        this.overlay.set('pointer', html, html ? 'rr-pointer' : '');
    }

    drawMiniMap() {
        const canvas = this.overlay.part('map')?.querySelector('canvas');
        if (!canvas) return;
        const game = this.game;
        const map = game.map;
        const k = Math.min(canvas.width / map.w, canvas.height / map.h);
        const ox = (canvas.width - map.w * k) / 2;
        const oy = (canvas.height - map.h * k) / 2;
        if (!this.miniBase) {
            const b = document.createElement('canvas');
            b.width = canvas.width;
            b.height = canvas.height;
            const c = b.getContext('2d');
            c.translate(ox, oy);
            c.scale(k, k);
            c.fillStyle = 'rgba(255,240,215,0.16)';
            c.beginPath();
            if (map.round) c.ellipse(map.w / 2, map.h / 2, map.w / 2, map.h / 2, 0, 0, 7);
            else c.rect(0, 0, map.w, map.h);
            c.fill();
            c.fillStyle = '#ff7a22';
            (map.molten || []).forEach((m) => c.fillRect(m.x, m.y, m.w, m.h));
            c.fillStyle = 'rgba(240,160,32,0.5)';
            (map.belts || []).forEach((m) => c.fillRect(m.x, m.y, m.w, m.h));
            c.fillStyle = 'rgba(255,240,215,0.55)';
            map.solids.forEach((m) => c.fillRect(m.x, m.y, m.w, m.h));
            this.miniBase = b;
        }
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(this.miniBase, 0, 0);
        const dot = (x, y, r, color) => {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(ox + x * k, oy + y * k, r, 0, 7);
            ctx.fill();
        };
        game.caches.forEach((c) => dot(c.x, c.y, 4, '#ffd23f'));
        game.enemies.forEach((e) => dot(e.x, e.y, e.type === 'tycoon' ? 6 : 2.6, '#ff5b4a'));
        dot(map.lift[0], map.lift[1], game.liftOpen ? 6 + Math.sin(this.t * 0.01) * 2 : 5, game.liftOpen ? '#49ff9a' : '#8b949c');
        dot(game.player.x, game.player.y, 5, '#ffffff');
    }

    destroy() {
        this.overlay.root.removeEventListener('click', this.onOverlayClick);
        this.overlay.destroy();
        ThreeKit.dispose(this.root);
    }
}

RivetView.liftIcon = '<svg viewBox="0 0 48 48"><path d="M6 4h36v40H6z" fill="none" stroke="currentColor" stroke-width="5"/><path d="M24 11l11 13h-6v13H19V24h-6z" fill="currentColor"/></svg>';

/** Painted floor surfaces. */
const RR_FLOORS = {
    tile(ctx, kind, pal, rand) {
        const S = 512;
        const speck = (n, a, size = 2) => {
            for (let i = 0; i < n; i++) {
                ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a * rand()})` : `rgba(0,0,0,${a * rand()})`;
                ctx.fillRect(rand() * S, rand() * S, size * rand() + 0.6, size * rand() + 0.6);
            }
        };
        const crack = (x, y, n) => {
            let a = rand() * 6.28;
            ctx.beginPath();
            ctx.moveTo(x, y);
            for (let i = 0; i < n; i++) {
                a += (rand() - 0.5) * 1.2;
                x += Math.cos(a) * 14;
                y += Math.sin(a) * 14;
                ctx.lineTo(x, y);
            }
            ctx.stroke();
        };
        ctx.fillStyle = pal.floor;
        ctx.fillRect(0, 0, S, S);
        if (kind === 'concrete') {
            speck(16000, 0.12, 3);
            for (let y = 0; y < 2; y++) {
                for (let x = 0; x < 2; x++) {
                    ctx.fillStyle = `rgba(${rand() > 0.5 ? '255,255,255' : '0,0,0'},0.05)`;
                    ctx.fillRect(x * 256, y * 256, 256, 256);
                    ctx.strokeStyle = 'rgba(0,0,0,0.42)';
                    ctx.lineWidth = 4;
                    ctx.strokeRect(x * 256, y * 256, 256, 256);
                    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(x * 256 + 4, y * 256 + 4, 249, 249);
                }
            }
            ctx.strokeStyle = 'rgba(0,0,0,0.35)';
            ctx.lineWidth = 1.6;
            for (let i = 0; i < 5; i++) crack(rand() * S, rand() * S, 10);
        } else if (kind === 'plate') {
            for (let y = 0; y < S; y += 32) {
                for (let x = 0; x < S; x += 32) {
                    const f = (x / 32 + y / 32) % 2;
                    ctx.save();
                    ctx.translate(x + 16, y + 16);
                    ctx.rotate(f ? Math.PI / 4 : -Math.PI / 4);
                    ctx.fillStyle = 'rgba(0,0,0,0.32)';
                    ctx.fillRect(-10, -2, 21, 6);
                    ctx.fillStyle = 'rgba(210,235,250,0.34)';
                    ctx.fillRect(-10, -3, 20, 4);
                    ctx.restore();
                }
            }
            ctx.strokeStyle = 'rgba(0,0,0,0.6)';
            ctx.lineWidth = 5;
            ctx.strokeRect(0, 0, S, S);
            for (let i = 0; i < 4; i++) {
                for (let j = 0; j < 4; j++) {
                    ctx.fillStyle = 'rgba(0,0,0,0.5)';
                    ctx.beginPath();
                    ctx.arc(20 + i * 157, 20 + j * 157, 7, 0, 7);
                    ctx.fill();
                    ctx.fillStyle = 'rgba(225,240,250,0.6)';
                    ctx.beginPath();
                    ctx.arc(19 + i * 157, 18 + j * 157, 4, 0, 7);
                    ctx.fill();
                }
            }
            speck(5000, 0.1);
        } else if (kind === 'brick') {
            for (let y = 0; y < S; y += 32) {
                for (let x = (y / 32) % 2 ? -32 : 0; x < S; x += 64) {
                    ctx.fillStyle = `rgba(${rand() > 0.5 ? '255,170,120' : '0,0,0'},${0.04 + rand() * 0.16})`;
                    ctx.fillRect(x + 2, y + 2, 60, 28);
                    ctx.fillStyle = 'rgba(255,210,180,0.14)';
                    ctx.fillRect(x + 2, y + 2, 60, 3);
                    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
                    ctx.lineWidth = 3;
                    ctx.strokeRect(x, y, 64, 32);
                }
            }
            speck(9000, 0.16);
        } else if (kind === 'grate') {
            for (let y = 0; y < S; y += 16) {
                for (let x = 0; x < S; x += 32) {
                    ctx.fillStyle = 'rgba(0,0,0,0.5)';
                    ctx.fillRect(x + 3, y + 4, 26, 9);
                    ctx.fillStyle = 'rgba(220,215,255,0.2)';
                    ctx.fillRect(x + 3, y + 2, 26, 2);
                }
            }
            ctx.strokeStyle = 'rgba(170,160,210,0.6)';
            ctx.lineWidth = 12;
            ctx.strokeRect(0, 0, S, S);
            ctx.strokeStyle = 'rgba(0,0,0,0.6)';
            ctx.lineWidth = 3;
            ctx.strokeRect(6, 6, S - 12, S - 12);
        } else if (kind === 'dirt') {
            for (let i = 0; i < 260; i++) {
                ctx.fillStyle = rand() > 0.5 ? 'rgba(255,220,160,0.07)' : 'rgba(30,15,0,0.09)';
                ctx.beginPath();
                ctx.ellipse(rand() * S, rand() * S, 14 + rand() * 46, 8 + rand() * 24, rand() * 3, 0, 7);
                ctx.fill();
            }
            for (let i = 0; i < 420; i++) {
                const x = rand() * S;
                const y = rand() * S;
                const r = 1.5 + rand() * 5;
                ctx.fillStyle = 'rgba(0,0,0,0.35)';
                ctx.beginPath();
                ctx.arc(x + 1.5, y + 1.5, r, 0, 7);
                ctx.fill();
                ctx.fillStyle = ['#9a8a6e', '#6f6250', '#b0a080'][Math.floor(rand() * 3)];
                ctx.beginPath();
                ctx.arc(x, y, r, 0, 7);
                ctx.fill();
            }
            speck(9000, 0.18);
        } else {
            for (let y = 0; y < 2; y++) {
                for (let x = 0; x < 2; x++) {
                    const dark = (x + y) % 2;
                    ctx.fillStyle = dark ? '#5d474d' : '#a89f92';
                    ctx.fillRect(x * 256, y * 256, 256, 256);
                    ctx.save();
                    ctx.beginPath();
                    ctx.rect(x * 256, y * 256, 256, 256);
                    ctx.clip();
                    for (let i = 0; i < 9; i++) {
                        ctx.strokeStyle = dark ? 'rgba(255,225,225,0.22)' : 'rgba(120,95,85,0.25)';
                        ctx.lineWidth = 1 + rand() * 2.4;
                        crack(x * 256 + rand() * 256, y * 256 + rand() * 256, 14);
                    }
                    ctx.restore();
                    ctx.strokeStyle = '#c99a3a';
                    ctx.lineWidth = 5;
                    ctx.strokeRect(x * 256, y * 256, 256, 256);
                }
            }
        }
    },

    stripes(ctx, x, y, w, h, color) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        ctx.fillStyle = '#191b1f';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = color;
        for (let i = -h; i < w + h; i += 28) {
            ctx.beginPath();
            ctx.moveTo(x + i, y + h);
            ctx.lineTo(x + i + 14, y + h);
            ctx.lineTo(x + i + 14 + h, y);
            ctx.lineTo(x + i + h, y);
            ctx.fill();
        }
        ctx.restore();
    },

    decals(ctx, map, rand) {
        const pal = map.palette;
        const marble = map.floor === 'marble';
        const [lx, ly] = map.lift;
        // Grime, tyre marks and scorch
        for (let i = 0; i < (marble ? 0 : 70); i++) {
            const x = rand() * map.w;
            const y = rand() * map.h;
            const r = 20 + rand() * 60;
            const g = ctx.createRadialGradient(x, y, 2, x, y, r);
            g.addColorStop(0, `rgba(15,10,5,${0.2 + rand() * 0.3})`);
            g.addColorStop(1, 'rgba(15,10,5,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.ellipse(x, y, r, r * (0.5 + rand() * 0.5), rand() * 3, 0, 7);
            ctx.fill();
        }
        if (map.name === 'LOADING YARD') {
            ctx.strokeStyle = 'rgba(255,255,255,0.62)';
            ctx.lineWidth = 7;
            [[240, 200, 520, 230], [1260, 220, 250, 230], [280, 1040, 520, 190], [1220, 1060, 510, 230]].forEach((r) => ctx.strokeRect(...r));
            ctx.strokeStyle = pal.line;
            ctx.setLineDash([44, 30]);
            ctx.lineWidth = 9;
            ctx.beginPath();
            ctx.moveTo(0, 500);
            ctx.lineTo(map.w, 500);
            ctx.moveTo(0, 930);
            ctx.lineTo(map.w, 930);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeStyle = 'rgba(12,12,14,0.35)';
            ctx.lineWidth = 13;
            for (let i = 0; i < 4; i++) {
                ctx.beginPath();
                ctx.moveTo(200, 560 + i * 26);
                ctx.bezierCurveTo(700, 560 + i * 26, 800, 860 + i * 18, 1800, 820 + i * 26);
                ctx.stroke();
            }
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.font = '900 150px Arial Black, Arial, sans-serif';
            ctx.fillText('A1', 420, 800);
            ctx.fillText('B2', 1320, 920);
        } else if (map.belts) {
            map.belts.forEach((b) => {
                ctx.strokeStyle = 'rgba(95,212,255,0.55)';
                ctx.lineWidth = 6;
                ctx.strokeRect(b.x - 26, b.y - 26, b.w + 52, b.h + 52);
            });
            map.solids.filter((o) => o.kind === 'robot').forEach((o) => this.stripes(ctx, o.x - 20, o.y - 20, o.w + 40, o.h + 40, pal.line));
        } else if (map.molten) {
            map.molten.forEach((m) => {
                const g = ctx.createRadialGradient(m.x + m.w / 2, m.y + m.h / 2, 10, m.x + m.w / 2, m.y + m.h / 2, m.w * 0.6);
                g.addColorStop(0, 'rgba(255,110,20,0.55)');
                g.addColorStop(1, 'rgba(255,80,0,0)');
                ctx.fillStyle = g;
                ctx.fillRect(m.x - 120, m.y - 120, m.w + 240, m.h + 240);
            });
            map.solids.filter((o) => o.kind === 'furnace').forEach((o) => this.stripes(ctx, o.x, o.y + o.h + 14, o.w, 18, pal.line));
        } else if (map.vents) {
            map.vents.forEach((v) => {
                ctx.strokeStyle = '#f2c230';
                ctx.lineWidth = 8;
                ctx.setLineDash([22, 14]);
                ctx.beginPath();
                ctx.arc(v.x, v.y, v.r + 16, 0, 7);
                ctx.stroke();
                ctx.setLineDash([]);
            });
        } else if (map.round) {
            ctx.strokeStyle = 'rgba(40,25,10,0.4)';
            ctx.lineWidth = 26;
            [0.62, 0.68].forEach((k) => {
                ctx.beginPath();
                ctx.ellipse(1000, 800, 1000 * k, 800 * k, 0, 0, 7);
                ctx.stroke();
            });
        } else if (marble) {
            const carpet = (x, y, w, h) => {
                ctx.fillStyle = '#7e1532';
                ctx.fillRect(x, y, w, h);
                ctx.strokeStyle = '#e0b040';
                ctx.lineWidth = 7;
                ctx.strokeRect(x + 12, y + 12, w - 24, h - 24);
                ctx.strokeStyle = 'rgba(255,220,180,0.12)';
                ctx.lineWidth = 3;
                for (let i = 30; i < Math.max(w, h); i += 26) {
                    ctx.beginPath();
                    if (h > w) {
                        ctx.moveTo(x + 24, y + i);
                        ctx.lineTo(x + w / 2, y + i + 13);
                        ctx.lineTo(x + w - 24, y + i);
                    } else {
                        ctx.moveTo(x + i, y + 24);
                        ctx.lineTo(x + i + 13, y + h / 2);
                        ctx.lineTo(x + i, y + h - 24);
                    }
                    ctx.stroke();
                }
            };
            carpet(40, 770, map.w - 80, 160);
            carpet(870, 190, 160, map.h - 230);
        }
        this.stripes(ctx, lx - 78, ly - 78, 156, 156, pal.line);
        // Shade gathering at the walls
        [[0, 0, map.w, 0, 0, 90], [0, map.h, map.w, 0, 0, -90]].forEach(([x, y, w, , , d]) => {
            const g = ctx.createLinearGradient(0, y, 0, y + d);
            g.addColorStop(0, 'rgba(0,0,0,0.5)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.fillRect(x, Math.min(y, y + d), w, Math.abs(d));
        });
    },

    /** Dark crust plates drifting on a glowing melt. */
    lava(ctx, rand) {
        const pts = Array.from({ length: 26 }, () => [rand() * 256, rand() * 256, rand()]);
        const img = ctx.createImageData(256, 256);
        for (let y = 0; y < 256; y++) {
            for (let x = 0; x < 256; x++) {
                const wx = x + Math.sin((y / 256) * Math.PI * 8) * 5;
                const wy = y + Math.sin((x / 256) * Math.PI * 6) * 6;
                let d1 = 1e9;
                let d2 = 1e9;
                let id = 0;
                for (const p of pts) {
                    let dx = Math.abs(wx - p[0]) % 256;
                    let dy = Math.abs(wy - p[1]) % 256;
                    if (dx > 128) dx = 256 - dx;
                    if (dy > 128) dy = 256 - dy;
                    const d = Math.hypot(dx, dy);
                    if (d < d1) { d2 = d1; d1 = d; id = p[2]; } else if (d < d2) d2 = d;
                }
                const heat = Math.max(0, 1 - (d2 - d1) / (9 + id * 12));
                const i = (y * 256 + x) * 4;
                img.data[i] = 105 + id * 60 + heat * 150;
                img.data[i + 1] = 14 + id * 14 + heat * heat * 165;
                img.data[i + 2] = 4 + heat * heat * heat * 60;
                img.data[i + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
    }
};
