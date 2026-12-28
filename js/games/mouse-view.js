/**
 * Everything Mousetrap draws: the room, the maze walls, cheese, characters,
 * camera, map and menus. The rules live in mouse-pacman.js.
 */
const MT_CATS = [
    { fur: 0xf08a28, dark: 0xa8480c, pale: 0xffe0b0, eye: 0x9cff3c, stripes: true, map: '#ff9a30' },
    { fur: 0x565c6c, dark: 0x2c303c, pale: 0x8a92a4, eye: 0xffe03c, stripes: false, map: '#aab4cc' },
    { fur: 0xe8d8bc, dark: 0x6a4630, pale: 0xfff6e4, eye: 0x5cd0ff, stripes: true, map: '#fff0c8' }
];
const MT_WALL = 1.3;

class MouseView {
    constructor(game) {
        this.game = game;
        this.graphics = game.graphics;
        this.t = 0;
        this.yaw = Math.PI;
        this.shake = 0;
        this.stage = new THREE.Vector3(400, 0, 0);

        const fx = this.graphics.getScreenEffects();
        if (fx) {
            fx.crtScanlineIntensity = 0.01;
            fx.crtCurvature = 0;
            fx.crtVignetteIntensity = 0.25;
        }
        ThreeKit.addBloom(this.graphics, 0.32, 0.5, 1);
        const { scene, lights, renderer } = this.graphics;
        renderer.toneMappingExposure = 1.05;
        lights.rim.intensity = 0;
        ThreeKit.setupShadows(this.graphics, lights.key, 17, 2048);
        lights.key.shadow.camera.near = 1;
        lights.key.shadow.camera.far = 80;
        lights.key.shadow.normalBias = 0.04;
        lights.key.shadow.camera.updateProjectionMatrix();
        scene.fog = new THREE.Fog(0x000000, 40, 150);

        this.actors = new THREE.Group();
        scene.add(this.actors);
        this.mouse = MouseModels.mouse();
        this.mouse.root.scale.setScalar(1.12);
        this.cats = MT_CATS.map((look) => MouseModels.cat(look));
        this.actors.add(this.mouse.root, ...this.cats.map((c) => c.root));
        this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: ThreeKit.glowTexture(), color: 0xffc040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        this.actors.add(this.halo);
        this.buildStage();
        this.dust = new SoftParticles(scene, 300, false);
        this.spark = new SoftParticles(scene, 500, true);
        this.art = this.takePortraits();
        this.overlay = new GameOverlay(game.canvas, 'mouse-overlay');
        this.map = document.createElement('canvas');
        this.map.width = 252;
        this.map.height = 279;
        this.map.className = 'mt-map';
        this.map.setAttribute('aria-label', 'Map of the room');
        this.overlay.root.appendChild(this.map);
        document.getElementById('game-stats-panel')?.classList.add('gone');
        this.build();
    }

    // ── Room and maze ───────────────────────────────────────────────

    /** Cells the mouse can never reach, so clutter can stand in them. */
    reachable() {
        const g = this.game;
        const seen = new Set();
        const queue = [[g.mouseStartPos.x, g.mouseStartPos.y]];
        while (queue.length) {
            const [x, y] = queue.pop();
            const key = `${x},${y}`;
            if (seen.has(key) || !g.isValidCell(x, y)) continue;
            seen.add(key);
            [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
                const nx = (x + dx + g.mazeCols) % g.mazeCols;
                if (Math.abs(nx - x) > 1 && y !== g.tunnelRow) return;
                queue.push([nx, y + dy]);
            });
        }
        return seen;
    }

    build() {
        const g = this.game;
        const T = THREE;
        if (this.room) ThreeKit.dispose(this.room);
        this.room = new T.Group();
        this.graphics.scene.add(this.room);
        const theme = MouseModels.themes[(g.level - 1) % MouseModels.themes.length];
        this.theme = theme;
        const cs = g.cellSize;
        const rand = ThreeKit.random(g.level * 97 + 5);
        this.graphics.scene.background = new T.Color(theme.sky);
        this.graphics.scene.fog.color.setHex(theme.sky);

        const floorMap = MouseModels.floorTexture(theme.floor);
        const W = 128;
        const D = 128;
        floorMap.repeat.set(W / cs / 4, D / cs / 4);
        // Line tiles up with the maze grid
        floorMap.offset.set(((-W / 2 + (g.mazeCols / 2) * cs) / cs / 4) % 1, ((-D / 2 + (g.mazeRows / 2) * cs) / cs / 4) % 1);
        const floor = new T.Mesh(new T.PlaneGeometry(W, D), new T.MeshStandardMaterial({ map: floorMap, roughness: 0.62, metalness: 0.02 }));
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        this.room.add(floor);
        this.buildRoomShell(theme, W, D);

        // Maze walls: four textured variants, instanced
        const walls = [];
        const edges = [];
        const open = (x, y) => x < 0 || y < 0 || x >= g.mazeCols || y >= g.mazeRows || g.maze[y][x] !== 1;
        for (let y = 0; y < g.mazeRows; y++) {
            for (let x = 0; x < g.mazeCols; x++) {
                if (g.maze[y][x] !== 1) continue;
                const p = g.cellToWorld(x, y);
                walls.push({ x, y, p });
                [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([dx, dy], i) => { if (open(x + dx, y + dy)) edges.push({ x: p.x + (dx * cs) / 2, z: p.z + (dy * cs) / 2, turn: i % 2 === 0 }); });
            }
        }
        const o = new T.Object3D();
        const variants = MouseModels.wallTextures(theme, g.level * 31 + 7);
        const box = new T.BoxGeometry(cs, MT_WALL, cs);
        variants.forEach(([side, top], v) => {
            const mine = walls.filter((w, i) => (i * 7 + w.y * 3) % 4 === v);
            const s = new T.MeshStandardMaterial({ map: side, roughness: 0.6 });
            const t = new T.MeshStandardMaterial({ map: top, roughness: 0.55 });
            const mesh = new T.InstancedMesh(box.clone(), [s, s, t, t, s, s], mine.length);
            mine.forEach((w, i) => {
                o.position.set(w.p.x, MT_WALL / 2, w.p.z);
                o.rotation.set(0, 0, 0);
                o.updateMatrix();
                mesh.setMatrixAt(i, o.matrix);
            });
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.frustumCulled = false;
            this.room.add(mesh);
        });
        box.dispose();
        [[0.13, 0.16, MT_WALL + 0.02, theme.trim], [0.16, 0.1, 0.08, theme.base]].forEach(([h, d, y, color]) => {
            const mesh = new T.InstancedMesh(new T.BoxGeometry(cs + d, h, d), new T.MeshStandardMaterial({ color, roughness: 0.45 }), edges.length);
            edges.forEach((e, i) => {
                o.position.set(e.x, y, e.z);
                o.rotation.set(0, e.turn ? Math.PI / 2 : 0, 0);
                o.updateMatrix();
                mesh.setMatrixAt(i, o.matrix);
            });
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.frustumCulled = false;
            this.room.add(mesh);
        });

        // Clutter on top of the walls, traps in the sealed-off corners
        const solid = new ModelKit('y');
        const glow = new ModelKit('y');
        walls.forEach((w) => {
            if (rand() > 0.17) return;
            const name = theme.prop[Math.floor(rand() * theme.prop.length)];
            const turn = { ry: name === 'books' || name === 'dice' ? 0 : rand() * 6 };
            glow.stack.push(glow.stack[0].clone().multiply(new T.Matrix4().makeTranslation(w.p.x, MT_WALL, w.p.z)));
            solid.at(w.p.x, MT_WALL, w.p.z, (k) => MouseModels.prop(name, k, glow, rand), turn);
            glow.stack.pop();
        });
        const live = this.reachable();
        [[2, 11], [2, 17], [25, 11], [25, 17], [2, 7.5], [2, 14], [25, 8], [25, 14]].forEach(([x, y]) => {
            const cell = [Math.round(x), Math.round(y)];
            if (y === g.tunnelRow || g.maze[cell[1]][cell[0]] === 1 || live.has(cell.join(','))) return;
            const p = g.cellToWorld(cell[0], cell[1]);
            solid.at(p.x, 0, p.z, (k) => MouseModels.trap(k), { ry: x < 14 ? 1.3 : -1.4 });
        });
        this.buildHoles(solid, glow, theme);
        this.addKits(solid, glow);

        this.buildCheese();
        this.applyLight(theme);
    }

    addKits(solid, glow) {
        this.room.add(solid.mesh({ roughness: 0.5, shade: 0 }));
        if (glow.parts.length) this.room.add(glow.mesh({ glow: 1.6, shade: 0, cast: false, receive: false }));
    }

    /** Arched mouse holes at both ends of the tunnel. */
    buildHoles(k, glow, theme) {
        const g = this.game;
        const p = g.cellToWorld(0, g.tunnelRow);
        [-1, 1].forEach((s) => {
            const x = s * ((g.mazeCols * g.cellSize) / 2 + 0.5);
            k.at(x, 0, p.z, (h) => {
                h.box(1, 3.4, 1.5, theme.skirt, 0, 1.7, -1.75);
                h.box(1, 3.4, 1.5, theme.skirt, 0, 1.7, 1.75);
                h.box(1, 1.3, 5, theme.skirt, 0, 3.1, 0);
                h.box(1.2, 0.3, 5.3, theme.trim, 0, 3.85, 0);
                h.ring(1.02, 0.16, theme.trim, -s * 0.5, 1.45, 0, { rz: Math.PI / 2, rx: 0, seg: 28 });
                h.box(0.2, 3, 2, 0x0a0606, s * 0.42, 1.4, 0);
            });
        });
    }

    buildRoomShell(theme, W, D) {
        const paper = ThreeKit.canvasTexture(256, 256, (c) => {
            const [a, b, d] = theme.paper;
            c.fillStyle = a;
            c.fillRect(0, 0, 256, 256);
            c.fillStyle = b;
            c.fillRect(0, 0, 64, 256);
            c.fillRect(128, 0, 64, 256);
            c.fillStyle = d;
            [[32, 64], [96, 192], [160, 64], [224, 192]].forEach(([x, y]) => {
                for (let i = 0; i < 5; i++) {
                    const r = (i * Math.PI * 2) / 5;
                    c.beginPath();
                    c.arc(x + Math.cos(r) * 11, y + Math.sin(r) * 11, 8, 0, 7);
                    c.fill();
                }
            });
        }, { repeat: true });
        paper.repeat.set(12, 4);
        const k = new ModelKit('y');
        const glow = new ModelKit('y');
        [[0, -D / 2, 0, W], [0, D / 2, Math.PI, W], [-W / 2, 0, Math.PI / 2, D], [W / 2, 0, -Math.PI / 2, D]].forEach(([x, z, ry, len], side) => {
            const wall = new THREE.Mesh(new THREE.PlaneGeometry(len, 44), new THREE.MeshStandardMaterial({ map: paper, roughness: 0.9 }));
            wall.position.set(x, 22, z);
            wall.rotation.y = ry;
            this.room.add(wall);
            k.at(x, 0, z, (w) => {
                w.box(len, 5, 1, theme.skirt, 0, 2.5, 0.5);
                w.box(len, 0.7, 1.6, theme.skirt, 0, 5.2, 0.6);
                // A tall window on two sides
                if (side % 2 === 0) {
                    glow.stack.push(w.stack[w.stack.length - 1]);
                    glow.box(17, 22, 0.2, theme.key[0], 0, 23, 0.5);
                    glow.stack.pop();
                    [-9, 0, 9].forEach((a) => w.box(0.9, 23, 1, 0xf4ead8, a, 23, 0.8));
                    [11.6, 23, 34.4].forEach((b) => w.box(19, 0.9, 1, 0xf4ead8, 0, b, 0.8));
                    [-1, 1].forEach((s) => { for (let i = 0; i < 5; i++) w.cyl(0.9, 1.1, 27, i % 2 ? 0xb83a44 : 0xa03038, s * (10.5 + i * 1.3), 22, 1.6, { seg: 10 }); });
                }
            }, { ry });
        });
        // Furniture around the edge, far enough out for the camera to pass
        const spots = [[-28, -47, 0], [26, -48, 0], [-46, -18, 1.57], [46, -14, -1.57], [-46, 20, 1.57], [46, 22, -1.57], [-22, 48, 3.14], [28, 47, 3.14]];
        spots.forEach(([x, z, ry], i) => {
            const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z);
            glow.stack.push(m);
            k.at(x, 0, z, (f) => MouseModels.furniture[theme.furniture[i]](f, glow), { ry });
            glow.stack.pop();
        });
        this.addKits(k, glow);
    }

    buildCheese() {
        const g = this.game;
        const make = (size) => {
            const k = new ModelKit('y');
            MouseModels.cheese(k, size);
            return k.geometry({ shade: 0.1 });
        };
        const cells = { 2: [], 3: [] };
        g.maze.forEach((row, y) => row.forEach((c, x) => { if (cells[c]) cells[c].push([x, y]); }));
        this.slots = new Map();
        this.dots = new THREE.InstancedMesh(make(0.62), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, emissive: 0x6a3a00, emissiveIntensity: 0.5 }), Math.max(1, cells[2].length));
        this.big = new THREE.InstancedMesh(make(1.75), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: 0xa86000, emissiveIntensity: 0.7 }), Math.max(1, cells[3].length));
        this.big.count = cells[3].length;
        [[this.dots, cells[2]], [this.big, cells[3]]].forEach(([mesh, list]) => {
            list.forEach(([x, y], i) => this.slots.set(`${x},${y}`, { mesh, i, p: g.cellToWorld(x, y) }));
            mesh.frustumCulled = false;
            mesh.castShadow = true;
            this.room.add(mesh);
        });
        this.place = new THREE.Object3D();
        this.glows = cells[3].map(([x, y]) => {
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ThreeKit.glowTexture(), color: 0xffb030, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 }));
            const p = g.cellToWorld(x, y);
            s.position.set(p.x, 0.7, p.z);
            s.scale.setScalar(3.2);
            this.room.add(s);
            s.userData.key = `${x},${y}`;
            return s;
        });
    }

    applyLight(theme) {
        const { lights } = this.graphics;
        lights.ambient.color.setHex(theme.ambient[0]);
        lights.ambient.intensity = theme.ambient[1];
        lights.key.color.setHex(theme.key[0]);
        lights.key.intensity = theme.key[1];
        lights.fill.color.setHex(theme.fill);
        lights.fill.intensity = 0.7;
        lights.fill.position.set(-20, 14, -30);
    }

    // ── Title set, modelled on the cabinet art ──────────────────────

    buildStage() {
        this.set = new THREE.Group();
        this.set.position.copy(this.stage);
        this.graphics.scene.add(this.set);
        const map = MouseModels.floorTexture('parquet');
        map.repeat.set(3, 2);
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 16), new THREE.MeshStandardMaterial({ map, roughness: 0.55 }));
        floor.rotation.x = -Math.PI / 2;
        floor.position.z = 1;
        floor.receiveShadow = true;
        this.set.add(floor);
        const k = new ModelKit('y');
        k.box(30, 14, 0.4, 0x5a54c8, 0, 6, -6.4);
        const rand = ThreeKit.random(12);
        [-1, 1].forEach((s) => {
            k.at(s * 6.4, 0, -4, (c) => {
                [0.2, 2.6, 5].forEach((y) => c.box(6.4, 0.3, 3, 0xd8782a, 0, y, 0));
                [-3.1, 0, 3.1].forEach((x) => c.box(0.3, 5, 3, 0xb85c1c, x, 2.6, 0));
                c.box(6.4, 5, 0.2, 0x7a3410, 0, 2.6, -1.4);
                for (let x = -2.7; x < -0.4;) {
                    const w = 0.22 + rand() * 0.22;
                    const h = 1.1 + rand() * 0.8;
                    c.box(w * 0.92, h, 1.5, [0xb8322a, 0x2a6a8c, 0xe0a030, 0x3a7a44][Math.floor(rand() * 4)], x, 0.35 + h / 2, 0.2);
                    x += w;
                }
            }, { ry: -s * 0.3 });
        });
        k.box(12, 0.7, 1.4, 0xc86a24, 3, 0.35, 5.6, { ry: 0.12 });
        this.set.add(k.mesh({ roughness: 0.6, shade: 0 }));
        const cheese = new ModelKit('y');
        MouseModels.cheese(cheese, 2.6);
        this.setCheese = cheese.mesh({ roughness: 0.4 });
        this.setCheese.position.set(-2.5, 0, 3.3);
        this.setCheese.rotation.y = 2.5;
        this.set.add(this.setCheese);
    }

    takePortraits() {
        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0xf0a040);
        const key = new THREE.DirectionalLight(0xffffff, 2.6);
        key.position.set(-3, 5, 6);
        scene.add(key, new THREE.AmbientLight(0xffe8d0, 1.5));
        const camera = new THREE.PerspectiveCamera(30, 4 / 3, 0.1, 50);
        camera.position.set(0.7, 1.35, 3.4);
        camera.lookAt(0, 0.95, 0.3);
        const m = MouseModels.mouse();
        scene.add(m.root);
        const mouse = ThreeKit.snapshot(this.graphics, scene, camera, 128);
        ThreeKit.dispose(m.root);
        const cheese = new ModelKit('y');
        MouseModels.cheese(cheese, 1);
        const c = cheese.mesh({ roughness: 0.4 });
        c.rotation.y = 2.4;
        scene.background.setHex(0x5a2010);
        scene.add(c);
        camera.position.set(0, 1.4, 1.9);
        camera.lookAt(0, 0.13, 0);
        const wedge = ThreeKit.snapshot(this.graphics, scene, camera, 128);
        ThreeKit.dispose(c);
        return { mouse, cheese: wedge };
    }

    // ── Events from the rules ───────────────────────────────────────

    eat(col, row, big) {
        const s = this.slots.get(`${col},${row}`);
        if (!s) return;
        this.slots.delete(`${col},${row}`);
        this.place.scale.setScalar(0);
        this.place.updateMatrix();
        s.mesh.setMatrixAt(s.i, this.place.matrix);
        s.mesh.instanceMatrix.needsUpdate = true;
        const n = big ? 40 : 7;
        for (let i = 0; i < n; i++) {
            const a = Math.random() * 6.3;
            const v = (big ? 0.14 : 0.05) * (0.4 + Math.random());
            this.spark.add({ x: s.p.x, y: 0.5, z: s.p.z, vx: Math.cos(a) * v, vy: 0.05 + Math.random() * 0.08, vz: Math.sin(a) * v, gravity: 0.006, life: big ? 800 : 420, ramp: [[1, 0.85, 0.3, 0.9, big ? 0.35 : 0.2], [1, 0.6, 0.1, 0, 0.05]] });
        }
        if (big) this.shake = 0.12;
    }

    puff(entity, color, n = 34) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * 6.3;
            const v = 0.03 + Math.random() * 0.09;
            this.dust.add({ x: entity.worldX, y: 0.5 + Math.random() * 0.7, z: entity.worldZ, vx: Math.cos(a) * v, vy: Math.random() * 0.06, vz: Math.sin(a) * v, drag: 0.05, life: 700 + Math.random() * 400, ramp: [[...color, 0.9, 0.5], [...color, 0.5, 1.3], [...color, 0, 1.6]] });
        }
    }

    catBeaten(cat) {
        this.puff(cat, [0.75, 0.85, 1]);
        this.pop = { text: `+${Utils.formatScore(200 * Math.pow(2, this.game.catsEatenThisPower - 1))}`, life: 900 };
    }

    caught() {
        this.puff(this.game.mouse, [1, 0.85, 0.75], 24);
        this.shake = 0.4;
    }

    snap() {
        this.yaw = this.game.dirToYaw(this.game.mouse.direction);
    }

    // ── Per frame ───────────────────────────────────────────────────

    pose(rig, moving, rate, swing, phase = 0) {
        const t = (this.t / 1000) * rate + phase;
        const k = moving ? 1 : 0.06;
        rig.legs[0].rotation.x = Math.sin(t) * swing * k;
        rig.legs[1].rotation.x = Math.sin(t + 0.6) * swing * k;
        rig.legs[2].rotation.x = Math.sin(t + Math.PI) * swing * k;
        rig.legs[3].rotation.x = Math.sin(t + Math.PI + 0.6) * swing * k;
        rig.body.position.y = moving ? Math.abs(Math.sin(t)) * 0.09 : Math.sin(this.t / 400) * 0.012;
        rig.body.rotation.x = moving ? Math.sin(t + 0.8) * 0.07 : 0;
        rig.head.rotation.x = moving ? -Math.sin(t + 0.8) * 0.06 : Math.sin(this.t / 700) * 0.04;
        rig.tail.forEach((j, i) => {
            j.rotation.x = j.userData.lift * (i < 5 ? 1 : -0.7);
            j.rotation.y = Math.sin(t * 0.55 - i * 0.55) * 0.2;
        });
    }

    update(ms) {
        const g = this.game;
        const s = g.gameState;
        const dt = s === 'paused' ? 0 : ms;
        this.t += dt;
        const menu = s === 'menu';
        this.room.visible = !menu;
        this.set.visible = menu;
        this.map.hidden = menu || s === 'gameOver' || s === 'intro';
        const cam = this.graphics.camera;
        cam.near = 0.3;
        cam.far = 220;
        if (menu) this.updateTitle(cam);
        else this.updatePlay(cam, dt);
        cam.updateProjectionMatrix();
        const px = this.graphics.renderer.domElement.height / (2 * Math.tan((cam.fov * Math.PI) / 360));
        [this.dust, this.spark].forEach((p) => { p.setScale(px); p.update(dt); });
        if (this.pop && (this.pop.life -= dt) <= 0) this.pop = null;
        if (!this.map.hidden) this.drawMap();
        this.updateHud();
    }

    updateTitle(cam) {
        const t = this.t / 1000;
        const { x, z } = this.stage;
        this.graphics.scene.background.setHex(0x2a2468);
        this.graphics.scene.fog.color.setHex(0x2a2468);
        const m = this.mouse;
        m.root.position.set(x + 0.4 + Math.sin(t * 1.3) * 0.25, 0, z + 2.7);
        m.root.rotation.y = -0.45;
        this.pose(m, true, 13, 0.9);
        m.root.scale.setScalar(1.75);
        const spots = [[3.9, 0, -0.6, -0.55, 1.75], [-5.4, 2.78, -3.2, 0.6, 1.2], [-4.9, 0.36, -3, 0.5, 1.05]];
        this.cats.forEach((c, i) => {
            const [cx, cy, cz, ry, size] = spots[i];
            c.root.visible = true;
            c.root.position.set(x + cx + (i ? 0 : Math.sin(t * 1.3 - 0.6) * 0.3), cy, z + cz);
            c.root.rotation.y = ry;
            c.root.scale.setScalar(size);
            c.material.color.setHex(0xffffff);
            c.material.emissive.setHex(0);
            c.eyes.scale.setScalar(1);
            this.pose(c, i === 0, 9, 0.7, i);
        });
        this.setCheese.position.y = Math.abs(Math.sin(t * 2.2)) * 0.12;
        this.halo.visible = false;
        cam.fov = 38;
        cam.position.set(x + Math.sin(t * 0.3) * 0.7, 2.7, z + 12.4);
        cam.lookAt(x, 2.5, z);
        this.aimLight(x, z);
    }

    aimLight(x, z) {
        const key = this.graphics.lights.key;
        key.position.set(x - 11, 24, z + 9);
        key.target.position.set(x, 0, z);
        key.target.updateMatrixWorld();
    }

    updatePlay(cam, dt) {
        const g = this.game;
        const t = this.t / 1000;
        const m = g.mouse;
        const scene = this.graphics.scene;
        scene.background.setHex(this.theme.sky);
        scene.fog.color.setHex(this.theme.sky);
        const intro = g.gameState === 'intro';
        const caught = g.gameState === 'caught' || g.gameState === 'gameOver';
        const running = g.gameState === 'playing' && Math.hypot(m.worldX - (this.lastX ?? 0), m.worldZ - (this.lastZ ?? 0)) > 0.004;
        this.lastX = m.worldX;
        this.lastZ = m.worldZ;

        const rig = this.mouse;
        rig.root.scale.setScalar(1.12);
        rig.root.position.set(m.worldX, 0, m.worldZ);
        rig.root.rotation.set(0, m.facing, 0);
        this.pose(rig, running, 21, 0.95);
        if (caught) {
            rig.root.rotation.z = Math.min(1.5, ((g.caughtTimer || 900) / 300) * 1.5);
            rig.root.position.y = 0.25;
        }
        if (running && Math.random() < 0.3) this.dust.add({ x: m.worldX, y: 0.1, z: m.worldZ, vy: 0.012, life: 420, ramp: [[0.95, 0.85, 0.7, 0.35, 0.25], [0.95, 0.85, 0.7, 0, 0.7]] });

        const left = g.powerModeDuration - g.powerModeTimer;
        const power = g.powerModeActive;
        this.halo.visible = power;
        if (power) {
            this.halo.position.set(m.worldX, 0.7, m.worldZ);
            this.halo.scale.setScalar(3.4 + Math.sin(t * 9) * 0.4);
            this.halo.material.opacity = left < 2000 ? 0.25 + 0.3 * Math.abs(Math.sin(t * 7)) : 0.6;
            if (Math.random() < 0.4) this.spark.add({ x: m.worldX + (Math.random() - 0.5), y: 0.3, z: m.worldZ + (Math.random() - 0.5), vy: 0.03, life: 600, ramp: [[1, 0.8, 0.2, 1, 0.22], [1, 0.5, 0, 0, 0.05]] });
        }

        this.cats.forEach((c, i) => {
            const cat = g.cats[i];
            c.root.visible = !!cat && cat.state !== 'eaten';
            if (!c.root.visible) return;
            const scared = cat.state === 'frightened';
            c.root.scale.setScalar(scared ? 0.86 : 0.98);
            c.root.position.set(cat.worldX + (scared ? Math.sin(t * 40 + i) * 0.03 : 0), 0, cat.worldZ);
            c.root.rotation.y = cat.facing;
            const blink = scared && left < 2000 && Math.floor(t * 6) % 2 === 0;
            c.material.color.setHex(scared && !blink ? 0x6a8cff : 0xffffff);
            c.material.emissive.setHex(scared ? (blink ? 0x666666 : 0x101c70) : 0);
            c.eyes.scale.setScalar(scared ? 1.16 : 1);
            this.pose(c, g.gameState === 'playing', scared ? 16 : 11, 0.7, i * 2);
        });

        // Cheese turns on the spot
        const o = this.place;
        this.slots.forEach((slot) => {
            const big = slot.mesh === this.big;
            o.scale.setScalar(big ? 1 + Math.sin(t * 5) * 0.06 : 1);
            o.position.set(slot.p.x, big ? 0.2 + Math.sin(t * 3) * 0.1 : 0.1 + Math.sin(t * 3 + slot.p.x + slot.p.z) * 0.05, slot.p.z);
            o.rotation.set(big ? 0 : 0.25, t * 1.1 + slot.p.x * 0.3, 0);
            o.updateMatrix();
            slot.mesh.setMatrixAt(slot.i, o.matrix);
        });
        this.dots.instanceMatrix.needsUpdate = true;
        this.big.instanceMatrix.needsUpdate = true;
        this.glows.forEach((s) => { s.visible = this.slots.has(s.userData.key); });

        this.shake *= Math.pow(0.88, dt / 16.67);
        if (intro) {
            // Fly round the new room while the player gets ready
            const a = t * 0.22;
            cam.fov = 50;
            cam.position.set(Math.sin(a) * 30, 23, Math.cos(a) * 32);
            cam.lookAt(0, 0, 0);
            this.aimLight(0, 0);
            return;
        }
        this.yaw = g.lerpAngle(this.yaw, g.dirToYaw(m.direction), 1 - Math.pow(0.89, dt / 16.67));
        const dx = Math.sin(this.yaw);
        const dz = Math.cos(this.yaw);
        const jolt = () => (Math.random() - 0.5) * this.shake;
        cam.fov = 64;
        // High enough to see the mouse over a wall right behind it
        cam.position.set(m.worldX - dx * 4 + jolt(), 6 + jolt(), m.worldZ - dz * 4 + jolt());
        cam.lookAt(m.worldX + dx * 6.4, 0.4, m.worldZ + dz * 6.4);
        this.aimLight(m.worldX + dx * 5, m.worldZ + dz * 5);
    }

    // ── Interface ───────────────────────────────────────────────────

    drawMap() {
        const g = this.game;
        const c = this.map.getContext('2d');
        const u = 9;
        c.clearRect(0, 0, 252, 279);
        for (let y = 0; y < g.mazeRows; y++) {
            for (let x = 0; x < g.mazeCols; x++) {
                const cell = g.maze[y][x];
                if (cell === 1) {
                    c.fillStyle = '#c8702c';
                    c.fillRect(x * u, y * u, u, u);
                } else if (cell === 2) {
                    c.fillStyle = '#ffd860';
                    c.fillRect(x * u + 3, y * u + 3, 3, 3);
                } else if (cell === 3) {
                    c.fillStyle = '#ffc020';
                    c.beginPath();
                    c.arc((x + 0.5) * u, (y + 0.5) * u, 4 + Math.sin(this.t / 150), 0, 7);
                    c.fill();
                }
            }
        }
        g.cats.forEach((cat, i) => {
            if (cat.state === 'eaten') return;
            const x = (cat.x + 0.5) * u;
            const y = (cat.y + 0.5) * u;
            c.fillStyle = cat.state === 'frightened' ? '#5a80ff' : MT_CATS[i].map;
            c.strokeStyle = '#200c04';
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(x - 9, y - 11);
            c.lineTo(x - 3, y - 7);
            c.lineTo(x + 3, y - 7);
            c.lineTo(x + 9, y - 11);
            c.lineTo(x + 9, y + 3);
            c.quadraticCurveTo(x, y + 13, x - 9, y + 3);
            c.closePath();
            c.fill();
            c.stroke();
            c.fillStyle = '#200c04';
            c.fillRect(x - 5, y - 2, 3, 4);
            c.fillRect(x + 2, y - 2, 3, 4);
        });
        // Mouse head, pointing the way it runs
        const m = g.mouse;
        c.save();
        c.translate((m.x + 0.5) * u, (m.y + 0.5) * u);
        c.rotate(-g.dirToYaw(m.direction));
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2;
        c.fillStyle = '#8c94a4';
        [[-7, -4, 5], [7, -4, 5], [0, 0, 7]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.fill(); });
        c.fillStyle = '#ff4030';
        c.beginPath();
        c.moveTo(-5, 5);
        c.lineTo(0, 15);
        c.lineTo(5, 5);
        c.fill();
        c.restore();
    }

    updateHud() {
        const g = this.game;
        const s = g.gameState;
        const o = this.overlay;
        const run = ['playing', 'ready', 'paused', 'caught'].includes(s);
        const total = g.initialCheeseCount + g.initialPowerPelletCount;
        const left = g.cheeseCount + g.powerPelletCount;
        o.set('left', run ? `
            <div class="mt-score"><img src="${this.art.cheese}" alt="">${Utils.formatScore(g.score)}</div>
            <div class="mt-lives">${`<img src="${this.art.mouse}" alt="life">`.repeat(Math.max(0, g.lives))}</div>` : '', 'mt-left');
        o.set('wheel', run ? `<div class="mt-wheel" style="--k:${Math.round((left / total) * 360)}deg"><b>${left}</b></div>` : '', 'mt-count');
        const power = g.powerModeActive ? Math.ceil((1 - g.powerModeTimer / g.powerModeDuration) * 40) * 2.5 : 0;
        o.set('power', run && power > 0 ? `<div class="mt-power"><i style="width:${power}%"></i></div>` : '', 'mt-top');
        o.set('pop', run && this.pop ? `<div class="mt-pop">${this.pop.text}</div>` : '', 'mt-mid');
        let full = '';
        if (s === 'menu') full = `<h1>MOUSETRAP</h1><div class="go-start">${startLabel()}</div>`;
        else if (s === 'ready') full = '<h2>READY!</h2>';
        else if (s === 'intro') full = `<h2>${this.theme.name}</h2><div class="go-start">${startLabel()}</div>`;
        else if (s === 'paused') full = '<h2>PAUSED</h2><kbd>P</kbd>';
        else if (s === 'gameOver') full = `<h2>CAUGHT!</h2><h3>${Utils.formatScore(g.score)}</h3><div class="go-start">${startLabel()}</div>`;
        o.set('full', full, full ? `mt-full ${s}` : '');
    }

    destroy() {
        this.overlay.destroy();
        ThreeKit.dispose(this.room);
        ThreeKit.dispose(this.set);
        ThreeKit.dispose(this.actors);
    }
}
