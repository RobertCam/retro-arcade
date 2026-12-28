// The lobby as a walk-in arcade: ten upright cabinets in a dark, neon-lit room.
// The .game-tile elements in index.html stay the source of truth for games, focus and launching.

// marquee: crop [x, y, w] of the cover when its title is right, or lettering drawn over its art.
// side: [center x, top, bottom] of the cover strip printed on the cabinet, as fractions.
const ROOM_CABINETS = {
    'breakout':        { trim: '#2f7bff', body: '#0b0d2c', marquee: [0, 45, 1024], side: [0.5, 0.3, 1] },
    'rivet-rage':      { trim: '#ff5a1f', body: '#2a0c06', side: [0.45, 0.28, 1],
        letters: { font: '900 118px "Bungee"', top: '#ffe02e', bottom: '#ff4208', edge: '#3a0500', art: [0, 560, 1024] } },
    'tetris':          { trim: '#9a4dff', body: '#0d0a30', side: [0.5, 0.26, 0.98],
        letters: { font: 'italic 900 112px "Orbitron"', top: '#c9f1ff', bottom: '#1f86ff', edge: '#0a0a4a', art: [0, 420, 1024] } },
    'mouse-pacman':    { trim: '#ffb01f', body: '#3a1404', marquee: [0, 22, 1024], side: [0.52, 0.3, 1] },
    'minigolf':        { trim: '#5be04a', body: '#0c3014', side: [0.45, 0.24, 1],
        letters: { font: '400 178px "Bangers"', top: '#ffe94a', bottom: '#ff9500', edge: '#5a1500', art: [0, 330, 1024] } },
    'marble-noble':    { trim: '#ffcf6a', body: '#2c100c', side: [0.5, 0.08, 0.72],
        letters: { font: '400 128px "Limelight"', top: '#ffe2a0', bottom: '#d08a24', edge: '#2a0a05', art: [160, 330, 704] } },
    'space-invaders':  { trim: '#ff3fd0', body: '#14062c', marquee: [120, 18, 1296], side: [0.52, 0.3, 1] },
    'circuit-breaker': { trim: '#4dff5e', body: '#04200e', marquee: [235, 0, 1015], side: [0.5, 0.28, 1] },
    'jezzball':        { trim: '#39c8ff', body: '#06183a', side: [0.5, 0.2, 1],
        letters: { font: '400 92px "Bungee"', top: '#fff04a', bottom: '#ff9a12', edge: '#3a1500', art: [0, 330, 1024], lines: ['CONTAINMENT', 'GRID'] } },
    'tidehold':        { trim: '#4fe0d0', body: '#06242a', marquee: [0, 0, 864], side: [0.62, 0.24, 1] }
};

// Cabinet positions in tile order: left bank front to back, back wall, right bank back to front.
const ROOM_SLOTS = [
    [-2.72, 0.62, 56], [-2.42, -0.3, 49], [-1.98, -1.12, 38],
    [-1.16, -1.62, 10], [-0.39, -1.74, 3], [0.39, -1.74, -3], [1.16, -1.62, -10],
    [1.98, -1.12, -38], [2.42, -0.3, -49], [2.72, 0.62, -56]
];

const CAB_WIDTH = 0.62;
const CAB_HEIGHT = 1.86;
const CAB_DEPTH = 0.8;
// Side silhouette as [depth, height], from the back bottom corner round the front.
const CAB_PROFILE = [
    [0, 0], [0.62, 0], [0.62, 0.8], [0.8, 0.88], [0.8, 0.96], [0.5, 1.05],
    [0.36, 1.48], [0.6, 1.55], [0.64, 1.8], [0.58, 1.86], [0.12, 1.86], [0, 1.7]
];
const MARQUEE_ASPECT = 2.56;

class ArcadeRoom {
    constructor(host, tiles) {
        this.host = host;
        this.tiles = tiles;
        this.cabinets = [];
        this.selected = -1;
        this.walking = false;
        this.time = 0;
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.pointer = { x: 0, y: 0 };
        this.focus = 0;
        this.roomLights = [];
        this.maxRatio = (typeof isTouchPlay === 'function' && isTouchPlay()) ? 1.35 : 1.75;
        this.slowTime = this.slowFrames = 0;
        this.homeZ = 4; // until the first resize; the lobby is hidden when a link opens a game directly

        this.renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
        this.renderer.toneMapping = THREE.NeutralToneMapping;
        this.canvas = this.renderer.domElement;
        this.canvas.setAttribute('aria-hidden', 'true');
        host.appendChild(this.canvas);

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color('#05030d');
        this.scene.fog = new THREE.Fog('#0a0420', 6, 15);
        this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 40);
        this.eye = new THREE.Vector3();
        this.target = new THREE.Vector3();

        this.buildRoom();
        this.buildLights();
        tiles.forEach((tile, i) => this.buildCabinet(tile, i));

        const { EffectComposer, RenderPass, UnrealBloomPass, OutputPass } = window.THREE_ADDONS;
        const buffer = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
        this.composer = new EffectComposer(this.renderer, buffer);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.55, 0.82);
        this.composer.addPass(this.bloom);
        this.composer.addPass(new OutputPass());

        this.buildTag();
        this.bindPointer();
        this.resize();
        new ResizeObserver(() => this.resize()).observe(host);
        this.placeCamera(1);

        this.last = performance.now();
        const loop = (now) => {
            requestAnimationFrame(loop);
            const dt = Math.min(0.05, (now - this.last) / 1000);
            this.last = now;
            const onScreen = this.host.getBoundingClientRect().bottom > 0;
            if (!isInGameView() && this.width && onScreen) this.update(dt);
        };
        requestAnimationFrame(loop);
    }

    // ---------- textures ----------

    canvasTexture(w, h, draw) {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        draw(canvas.getContext('2d'), w, h);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        return texture;
    }

    glowTexture() {
        this._glow ??= this.canvasTexture(128, 128, (g) => {
            const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
            r.addColorStop(0, 'rgba(255,255,255,1)');
            r.addColorStop(0.4, 'rgba(255,255,255,0.35)');
            r.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = r;
            g.fillRect(0, 0, 128, 128);
        });
        return this._glow;
    }

    carpetTexture() {
        const texture = this.canvasTexture(1024, 1024, (g, S) => {
            let seed = 11;
            const rnd = () => {
                seed = (seed * 16807) % 2147483647;
                return seed / 2147483647;
            };
            const neon = ['#ff2ea6', '#28e0ff', '#7dff4a', '#ffe93b', '#8a4dff', '#ff7a1f', '#2f6bff'];
            g.fillStyle = '#07050f';
            g.fillRect(0, 0, S, S);

            // Draw each motif at its wrapped positions so the carpet tiles without a seam.
            const wrapped = (x, y, draw) => {
                for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
                    g.save();
                    g.translate(x + ox, y + oy);
                    draw();
                    g.restore();
                }
            };
            const star = (points, outer, inner, stretch) => {
                g.beginPath();
                for (let i = 0; i < points * 2; i++) {
                    const a = (i * Math.PI) / points;
                    const r = i % 2 ? inner : outer * (i % 4 ? 0.62 : 1);
                    g.lineTo(Math.cos(a) * r * stretch, Math.sin(a) * r);
                }
                g.closePath();
            };
            for (let i = 0; i < 150; i++) {
                const c = neon[i % 7];
                const r = 2 + rnd() * 4;
                wrapped(rnd() * S, rnd() * S, () => {
                    g.fillStyle = c;
                    g.beginPath();
                    g.arc(0, 0, r, 0, 7);
                    g.fill();
                });
            }
            for (let i = 0; i < 18; i++) {
                const c = neon[(i * 3) % 7];
                const a = rnd() * 6.3;
                wrapped(rnd() * S, rnd() * S, () => {
                    g.rotate(a);
                    g.strokeStyle = c;
                    g.lineWidth = 6;
                    g.lineCap = 'round';
                    g.beginPath();
                    g.moveTo(-60, 0);
                    g.bezierCurveTo(-30, -44, -10, 44, 16, 0);
                    g.bezierCurveTo(30, -26, 46, 20, 62, -6);
                    g.stroke();
                });
            }
            for (let i = 0; i < 22; i++) {
                const c = neon[i % 7];
                const c2 = neon[(i + 3) % 7];
                const size = 36 + rnd() * 74;
                const a = rnd() * 6.3;
                const stretch = 1 + rnd() * 0.7;
                wrapped((i % 5) * 205 + rnd() * 120, Math.floor(i / 5) * 205 + rnd() * 120, () => {
                    g.rotate(a);
                    star(8, size, size * 0.3, stretch);
                    g.fillStyle = '#07050f';
                    g.fill();
                    g.strokeStyle = c;
                    g.lineWidth = 5;
                    g.stroke();
                    star(8, size * 0.55, size * 0.17, stretch);
                    g.fillStyle = c2;
                    g.fill();
                });
            }
        });
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(5.5, 5.5);
        return texture;
    }

    marqueeTexture(image, spec, title) {
        return this.canvasTexture(1024, 400, (g, W, H) => {
            const [x, y, w] = spec.marquee || spec.letters.art;
            g.drawImage(image, x, y, w, w / MARQUEE_ASPECT, 0, 0, W, H);
            if (spec.marquee) return;

            const { font, top, bottom, edge, lines } = spec.letters;
            const rows = lines || [title.toUpperCase()];
            const shade = g.createLinearGradient(0, 0, 0, H);
            shade.addColorStop(0, 'rgba(0,0,0,0.25)');
            shade.addColorStop(0.5, 'rgba(0,0,0,0.6)');
            shade.addColorStop(1, 'rgba(0,0,0,0.25)');
            g.fillStyle = shade;
            g.fillRect(0, 0, W, H);

            g.font = font;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.lineJoin = 'round';
            const size = parseInt(font.match(/(\d+)px/)[1], 10);
            // Letters fill the marquee: scale each block of text to a fixed width.
            const widest = Math.max(...rows.map((row) => g.measureText(row).width));
            const scale = Math.min((W * 0.88) / widest, (H * 0.84) / (rows.length * size));
            g.translate(W / 2, H / 2);
            g.scale(scale, scale);
            rows.forEach((row, i) => {
                const ry = (i - (rows.length - 1) / 2) * size * 1.02;
                const paint = g.createLinearGradient(0, ry - size * 0.42, 0, ry + size * 0.42);
                paint.addColorStop(0, top);
                paint.addColorStop(1, bottom);
                g.strokeStyle = edge;
                g.lineWidth = size * 0.24;
                g.strokeText(row, 0, ry + size * 0.05);
                g.fillStyle = paint;
                g.fillText(row, 0, ry);
            });
        });
    }

    sideTexture(image, spec, mirrored) {
        return this.canvasTexture(440, 1024, (g, W, H) => {
            const [cx, top, bottom] = spec.side;
            const h = (bottom - top) * image.naturalHeight;
            const w = Math.min(image.naturalWidth, (h * CAB_DEPTH) / CAB_HEIGHT);
            const x = Math.max(0, Math.min(image.naturalWidth - w, cx * image.naturalWidth - w / 2));
            if (mirrored) {
                g.translate(W, 0);
                g.scale(-1, 1);
            }
            g.drawImage(image, x, top * image.naturalHeight, w, h, 0, 0, W, H);
        });
    }

    bezelTexture(image, spec) {
        return this.canvasTexture(512, 370, (g, W, H) => {
            const [cx] = spec.side;
            const w = image.naturalWidth * 0.8;
            g.fillStyle = spec.body;
            g.fillRect(0, 0, W, H);
            g.globalAlpha = 0.55;
            g.drawImage(image, cx * image.naturalWidth - w / 2, image.naturalHeight * 0.4, w, w * (H / W), 0, 0, W, H);
            g.globalAlpha = 1;
            g.lineWidth = 7;
            g.strokeStyle = spec.trim;
            g.fillStyle = '#020204';
            g.beginPath();
            g.roundRect(38, 22, W - 76, H - 44, 26);
            g.fill();
            g.stroke();
        });
    }

    // Lower front: cover art fading into the cabinet color
    kickTexture(image, spec) {
        return this.canvasTexture(512, 660, (g, W, H) => {
            const [cx, top, bottom] = spec.side;
            const h = (bottom - top) * 0.72 * image.naturalHeight;
            const w = Math.min(image.naturalWidth, (h * W) / H);
            const x = Math.max(0, Math.min(image.naturalWidth - w, cx * image.naturalWidth - w / 2));
            g.drawImage(image, x, bottom * image.naturalHeight - h, w, h, 0, 0, W, H);
            const fade = g.createLinearGradient(0, 0, 0, H);
            fade.addColorStop(0, spec.body);
            fade.addColorStop(0.35, 'rgba(0,0,0,0)');
            fade.addColorStop(0.75, 'rgba(0,0,0,0.1)');
            fade.addColorStop(1, 'rgba(0,0,0,0.85)');
            g.fillStyle = fade;
            g.fillRect(0, 0, W, H);
        });
    }

    deckTexture(image, spec) {
        return this.canvasTexture(512, 256, (g, W, H) => {
            g.fillStyle = spec.body;
            g.fillRect(0, 0, W, H);
            // A wide strip from the lower half of the cover, darkened so the controls stand out
            const w = image.naturalWidth;
            g.globalAlpha = 0.7;
            g.drawImage(image, 0, image.naturalHeight * 0.52, w, w / 2, 0, 0, W, H);
            g.strokeStyle = spec.trim;
            g.lineWidth = 7;
            g.globalAlpha = 1;
            g.strokeRect(8, 8, W - 16, H - 16);
        });
    }

    // ---------- room ----------

    buildRoom() {
        const add = (geometry, material, x, y, z, rx = 0, ry = 0) => {
            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.set(x, y, z);
            mesh.rotation.set(rx, ry, 0);
            this.scene.add(mesh);
            return mesh;
        };

        const carpet = this.carpetTexture();
        add(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({
            map: carpet, emissiveMap: carpet, emissive: '#ffffff', emissiveIntensity: 0.16, roughness: 0.95
        }), 0, 0, 0.5, -Math.PI / 2);

        const wall = new THREE.MeshStandardMaterial({ color: '#2a1a66', roughness: 0.85 });
        add(new THREE.PlaneGeometry(12, 4), wall, 0, 2, -2.6);
        add(new THREE.PlaneGeometry(12, 4), wall, -3.9, 2, 0, 0, Math.PI / 2);
        add(new THREE.PlaneGeometry(12, 4), wall, 3.9, 2, 0, 0, -Math.PI / 2);
        add(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: '#0c0820', roughness: 1 }), 0, 3.05, 0, Math.PI / 2);

        // Light strips where the walls meet the ceiling
        const strip = (color) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.7) });
        add(new THREE.BoxGeometry(7.8, 0.03, 0.03), strip('#ff2fb0'), 0, 2.98, -2.56);
        add(new THREE.BoxGeometry(0.035, 0.035, 9), strip('#2f7bff'), -3.86, 2.98, 1.9);
        add(new THREE.BoxGeometry(0.035, 0.035, 9), strip('#2f7bff'), 3.86, 2.98, 1.9);

        this.buildSign();
        this.buildStringLights();
        this.buildPosters();
    }

    buildSign() {
        const texture = this.canvasTexture(2048, 340, (g, W, H) => {
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.font = '400 200px "Monoton"';
            const natural = g.measureText('RETRO').width + g.measureText('ARCADE').width;
            g.font = `400 ${Math.floor((200 * (W - 280)) / natural)}px "Monoton"`;
            const write = (text, x, color) => {
                g.shadowColor = color;
                g.fillStyle = color;
                for (const blur of [70, 30]) {
                    g.shadowBlur = blur;
                    g.fillText(text, x, H / 2);
                }
                g.shadowBlur = 0;
                g.globalAlpha = 0.55;
                g.fillStyle = '#ffffff';
                g.fillText(text, x, H / 2);
                g.globalAlpha = 1;
            };
            const a = g.measureText('RETRO').width;
            const b = g.measureText('ARCADE').width;
            const gap = 80;
            const left = (W - a - b - gap) / 2;
            write('RETRO', left + a / 2, '#ff2fa8');
            write('ARCADE', left + a + gap + b / 2, '#22d3ff');
        });
        this.sign = new THREE.Mesh(
            new THREE.PlaneGeometry(4.3, 4.3 * (340 / 2048)),
            new THREE.MeshBasicMaterial({ map: texture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
        );
        this.sign.position.set(0, 2.42, -2.52);
        this.scene.add(this.sign);
    }

    // Framed cover art along the side walls, above the machines
    buildPosters() {
        const frame = new THREE.MeshStandardMaterial({ color: '#08070d', roughness: 0.4 });
        const covers = ['tidehold', 'mouse-pacman', 'breakout', 'rivet-rage', 'tetris', 'minigolf'];
        covers.forEach((game, i) => {
            const image = this.tiles.find((tile) => tile.dataset.game === game).querySelector('img');
            const texture = this.canvasTexture(256, 384, (g, W, H) => g.drawImage(image, 0, 0, W, H));
            const side = i < 3 ? -1 : 1;
            const poster = new THREE.Group();
            poster.add(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.98, 0.03), frame));
            const print = new THREE.Mesh(new THREE.PlaneGeometry(0.61, 0.915), new THREE.MeshStandardMaterial({
                map: texture, emissiveMap: texture, emissive: '#ffffff', emissiveIntensity: 0.22, roughness: 0.6
            }));
            print.position.z = 0.018;
            poster.add(print);
            poster.position.set(side * 3.87, 2.2, -1.9 + (i % 3) * 1.15);
            poster.rotation.y = (-side * Math.PI) / 2;
            this.scene.add(poster);
        });
    }

    buildStringLights() {
        const colors = ['#ff3b5c', '#ffc53b', '#3bff8a', '#3bb8ff', '#c06bff'];
        const bulb = new THREE.SphereGeometry(0.028, 10, 8);
        const wire = new THREE.MeshBasicMaterial({ color: '#0a0812' });
        [[-3.7, 1.8, -0.2, -2.3], [3.7, 1.8, 0.2, -2.3]].forEach(([x1, z1, x2, z2], n) => {
            const points = [];
            for (let i = 0; i <= 48; i++) {
                const k = i / 48;
                const sag = Math.abs(Math.sin(k * Math.PI * 3)) * 0.14;
                points.push(new THREE.Vector3(x1 + (x2 - x1) * k, 2.98 - sag, z1 + (z2 - z1) * k));
            }
            this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 96, 0.006, 5), wire));
            points.forEach((p, i) => {
                if (i % 3) return;
                const color = new THREE.Color(colors[(i / 3 + n) % 5]).multiplyScalar(1.8);
                const mesh = new THREE.Mesh(bulb, new THREE.MeshBasicMaterial({ color }));
                mesh.position.copy(p);
                mesh.position.y -= 0.035;
                this.scene.add(mesh);
            });
        });
    }

    buildLights() {
        const ambient = new THREE.HemisphereLight('#6a5cff', '#ff3fb0', 0.8);
        this.scene.add(ambient);
        this.roomLights.push({ light: ambient, power: 0.8 });
        const point = (color, power, x, y, z) => {
            const light = new THREE.PointLight(color, power, 0, 2);
            light.position.set(x, y, z);
            this.scene.add(light);
            if (power) this.roomLights.push({ light, power });
            return light;
        };
        point('#ff2fb0', 7, 0, 2.7, -1.9);
        point('#2f6bff', 15, -2.9, 2.7, 1.6);
        point('#2f6bff', 15, 2.9, 2.7, 1.6);
        point('#d9c4ff', 16, 0, 2.5, 2.2);
        this.spot = point('#ffffff', 0, 0, 2, 0);
    }

    // ---------- cabinets ----------

    buildCabinet(tile, index) {
        const game = tile.dataset.game;
        const spec = ROOM_CABINETS[game];
        const image = tile.querySelector('img');
        const title = getGameTitle(game);
        const [x, z, degrees] = ROOM_SLOTS[index];
        const group = new THREE.Group();
        group.position.set(x, 0, z);
        group.rotation.y = THREE.MathUtils.degToRad(degrees);
        this.scene.add(group);

        const glowing = []; // materials that brighten when the cabinet is selected
        const lit = (texture, level, roughness = 0.45) => {
            const material = new THREE.MeshStandardMaterial({
                map: texture, emissiveMap: texture, emissive: '#ffffff', emissiveIntensity: level, roughness
            });
            glowing.push({ material, level });
            return material;
        };
        const black = new THREE.MeshStandardMaterial({ color: '#0b0b10', roughness: 0.5 });
        const add = (geometry, material, px, py, pz) => {
            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.set(px, py, pz);
            group.add(mesh);
            return mesh;
        };
        // A panel spanning the cabinet between two profile points, pushed out along its normal.
        const panel = (from, to, material, width = CAB_WIDTH, lift = 0, shrink = 0) => {
            const [z1, y1] = from;
            const [z2, y2] = to;
            const mesh = add(new THREE.PlaneGeometry(width, Math.hypot(z2 - z1, y2 - y1) - shrink), material, 0, 0, 0);
            const tilt = Math.atan2(z2 - z1, y2 - y1);
            mesh.rotation.x = tilt;
            mesh.position.set(0, (y1 + y2) / 2 - Math.sin(tilt) * lift, (z1 + z2) / 2 + Math.cos(tilt) * lift);
            return mesh;
        };
        const P = CAB_PROFILE;

        // Side panels carry the cover art; T-molding runs round the edge
        const shape = new THREE.Shape(P.map(([d, h]) => new THREE.Vector2(d, h)));
        const plate = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false });
        const trim = new THREE.MeshStandardMaterial({ color: spec.trim, emissive: spec.trim, emissiveIntensity: 0.16, roughness: 0.35 });
        glowing.push({ material: trim, level: 0.16 });
        const edge = new THREE.CurvePath();
        P.forEach(([d, h], i) => {
            const [d2, h2] = P[(i + 1) % P.length];
            edge.add(new THREE.LineCurve3(new THREE.Vector3(0, h, d), new THREE.Vector3(0, h2, d2)));
        });
        const molding = new THREE.TubeGeometry(edge, 260, 0.011, 6, true);
        [-1, 1].forEach((side) => {
            const art = this.sideTexture(image, spec, side > 0);
            art.repeat.set(1 / CAB_DEPTH, 1 / CAB_HEIGHT);
            const mesh = add(plate, [lit(art, 0.3), black], side > 0 ? 0.34 : -0.31, 0, 0);
            mesh.rotation.y = -Math.PI / 2;
            add(molding, trim, side * 0.327, 0, 0);
        });

        // Body
        const inside = new THREE.MeshStandardMaterial({ color: spec.body, roughness: 0.55 });
        panel(P[1], P[2], lit(this.kickTexture(image, spec), 0.3));
        panel(P[2], P[3], inside);
        panel(P[6], P[7], black);
        panel(P[8], P[9], black);
        panel(P[9], P[10], black);
        const deck = this.deckTexture(image, spec);
        panel(P[3], P[4], lit(deck, 0.35));
        panel(P[4], P[5], lit(deck, 0.3));

        // Marquee, bezel and screen
        const marquee = new THREE.MeshBasicMaterial({ map: this.marqueeTexture(image, spec, title) });
        panel(P[7], P[8], marquee);
        glowing.push({ material: marquee, level: 1.12, color: true });
        panel(P[5], P[6], lit(this.bezelTexture(image, spec), 0.4));

        const screenCanvas = document.createElement('canvas');
        screenCanvas.width = ATTRACT_W;
        screenCanvas.height = ATTRACT_H;
        const screenTexture = new THREE.CanvasTexture(screenCanvas);
        screenTexture.colorSpace = THREE.SRGBColorSpace;
        screenTexture.magFilter = THREE.NearestFilter;
        screenTexture.generateMipmaps = false;
        screenTexture.minFilter = THREE.LinearFilter;
        const screenMaterial = new THREE.MeshBasicMaterial({ map: screenTexture });
        glowing.push({ material: screenMaterial, level: 1.1, color: true });
        const screen = panel(P[5], P[6], screenMaterial, 0.49, 0.006, 0.085);

        // Joystick and buttons, standing on the sloped deck
        const controls = new THREE.Group();
        controls.position.set(0, (P[4][1] + P[5][1]) / 2, (P[4][0] + P[5][0]) / 2);
        controls.rotation.x = Math.atan2(P[5][1] - P[4][1], P[4][0] - P[5][0]);
        group.add(controls);
        const place = (geometry, material, cx, cy, cz) => {
            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.set(cx, cy, cz);
            controls.add(mesh);
        };
        const plastic = (color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.25 });
        place(new THREE.CylinderGeometry(0.04, 0.04, 0.006, 20), black, -0.15, 0.004, 0.02);
        place(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 8), new THREE.MeshStandardMaterial({ color: '#c8c8d0', metalness: 0.8, roughness: 0.3 }), -0.15, 0.04, 0.02);
        place(new THREE.SphereGeometry(0.026, 18, 14), plastic('#ff2a2a'), -0.15, 0.09, 0.02);
        ['#ffd22e', '#2fa8ff', '#ff3f7f'].forEach((color, i) => {
            place(new THREE.CylinderGeometry(0.02, 0.022, 0.016, 18), plastic(color), 0.05 + i * 0.075, 0.009, 0.02 - i * 0.018);
        });

        // Coin door
        const metal = new THREE.MeshStandardMaterial({ color: '#1b1b22', metalness: 0.35, roughness: 0.45 });
        const chrome = new THREE.MeshStandardMaterial({ color: '#8f8f9c', metalness: 0.7, roughness: 0.3 });
        const slot = new THREE.MeshBasicMaterial({ color: '#ff2a08' });
        add(new THREE.BoxGeometry(0.27, 0.36, 0.016), chrome, 0, 0.42, 0.622);
        add(new THREE.BoxGeometry(0.255, 0.345, 0.02), metal, 0, 0.42, 0.624);
        [-0.055, 0.055].forEach((sx) => {
            add(new THREE.BoxGeometry(0.066, 0.1, 0.01), black, sx, 0.52, 0.636);
            add(new THREE.BoxGeometry(0.036, 0.05, 0.01), slot, sx, 0.53, 0.64);
            add(new THREE.BoxGeometry(0.006, 0.03, 0.01), black, sx, 0.53, 0.643);
        });
        add(new THREE.BoxGeometry(0.17, 0.09, 0.01), black, 0, 0.32, 0.636);
        add(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 12), chrome, 0.1, 0.42, 0.637).rotation.x = Math.PI / 2;

        // Light the machine throws on the carpet
        const spill = add(new THREE.PlaneGeometry(1.7, 1.5), new THREE.MeshBasicMaterial({
            map: this.glowTexture(), color: spec.trim, transparent: true, opacity: 0.34,
            blending: THREE.AdditiveBlending, depthWrite: false
        }), 0, 0.012, 1.05);
        spill.rotation.x = -Math.PI / 2;

        const hit = add(new THREE.BoxGeometry(0.7, CAB_HEIGHT, 0.75), new THREE.MeshBasicMaterial({ visible: false }), 0, CAB_HEIGHT / 2, 0.38);
        hit.userData.index = index;

        group.updateMatrixWorld(true);
        this.cabinets.push({
            game, title, spec, group, hit, spill, glowing, screenTexture,
            context: screenCanvas.getContext('2d'),
            scoreEl: document.getElementById(`${game}-score`),
            offset: index * 3.7,
            level: 0,
            screenAt: screen.getWorldPosition(new THREE.Vector3()),
            facing: new THREE.Vector3(0, 0.33, 1).normalize().applyQuaternion(group.quaternion),
            tagAt: group.localToWorld(new THREE.Vector3(0, 0.62, 0.7))
        });
    }

    // ---------- interaction ----------

    buildTag() {
        this.tag = document.createElement('div');
        this.tag.className = 'room-tag';
        this.tag.innerHTML = '<button type="button" class="room-play" tabindex="-1">Play</button><button type="button" class="room-scores" tabindex="-1">Scores</button>';
        this.host.appendChild(this.tag);
        this.tag.querySelector('.room-play').addEventListener('click', () => this.launch(this.selected));
        this.tag.querySelector('.room-scores').addEventListener('click', () => {
            this.tiles[this.selected]?.querySelector('.scores-btn').click();
        });
    }

    bindPointer() {
        const ray = new THREE.Raycaster();
        const pick = (e) => {
            const r = this.canvas.getBoundingClientRect();
            const at = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
            ray.setFromCamera(at, this.camera);
            const found = ray.intersectObjects(this.cabinets.map((c) => c.hit))[0];
            return found ? found.object.userData.index : -1;
        };
        // With the mouse off every cabinet, the keyboard's choice stays lit.
        const focused = () => this.tiles.findIndex((tile) => tile.contains(document.activeElement));
        this.host.addEventListener('pointermove', (e) => {
            if (e.pointerType === 'touch') return;
            const r = this.host.getBoundingClientRect();
            this.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
            this.pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
            if (e.target !== this.canvas) return;
            const index = pick(e);
            this.canvas.style.cursor = index < 0 ? '' : 'pointer';
            this.select(index < 0 ? focused() : index);
        });
        this.host.addEventListener('pointerleave', () => {
            this.pointer.x = this.pointer.y = 0;
            this.select(focused());
        });
        this.canvas.addEventListener('click', (e) => {
            const index = pick(e);
            if (index < 0) return this.select(-1);
            // On a touch tablet the first tap picks a cabinet, so its buttons can be reached.
            const needsPick = e.pointerType === 'touch' && !this.compact && this.selected !== index;
            if (needsPick) this.select(index);
            else this.launch(index);
        });
    }

    select(index) {
        if (this.walking || index === this.selected) return;
        this.selected = index;
        if (index >= 0) lobbyFloor.index = index;
    }

    // Walk up to the cabinet's screen, then open its game.
    launch(index) {
        if (this.walking || index < 0 || isInGameView()) return;
        this.selected = index;
        const open = () => {
            this.walking = false;
            this.tiles[index].click();
            this.selected = -1;
        };
        if (this.reducedMotion) return open();
        this.walking = true;
        audioManager.unlock().then(() => audioManager.playSfx('click'));
        setTimeout(open, 620);
    }

    // ---------- frame ----------

    resize() {
        const width = this.host.clientWidth;
        const height = this.host.clientHeight;
        if (!width || !height) {
            this.width = 0;
            return;
        }
        this.width = width;
        this.height = height;
        this.compact = width <= 700;
        this.camera.aspect = width / height;
        // Keep both banks in frame: hold the horizontal view, and step back when the window is narrow.
        const half = Math.tan(THREE.MathUtils.degToRad(37.5));
        const vertical = THREE.MathUtils.radToDeg(Math.atan(half / this.camera.aspect)) * 2;
        this.camera.fov = THREE.MathUtils.clamp(vertical, 46, 62);
        const shown = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect;
        this.homeZ = 0.95 + 3.02 / Math.min(shown, half * 1.12);
        this.camera.updateProjectionMatrix();

        this.applyResolution();
    }

    applyResolution() {
        const ratio = Math.min(devicePixelRatio, this.maxRatio);
        this.renderer.setPixelRatio(ratio);
        this.renderer.setSize(this.width, this.height);
        this.composer.setPixelRatio(ratio);
        this.composer.setSize(this.width, this.height);
    }

    // When a stretch of frames averages under about 50fps, render at a lower resolution.
    watchSpeed(dt) {
        this.slowTime += dt;
        if (++this.slowFrames < 60) return;
        if (this.slowTime / 60 > 0.02 && Math.min(devicePixelRatio, this.maxRatio) > 1) {
            this.maxRatio = Math.max(1, Math.min(devicePixelRatio, this.maxRatio) - 0.25);
            this.applyResolution();
        }
        this.slowTime = this.slowFrames = 0;
    }

    placeCamera(ease) {
        const cabinet = this.cabinets[this.selected];
        const eye = new THREE.Vector3(this.pointer.x * 0.22, 1.62 - this.pointer.y * 0.08, this.homeZ);
        const target = new THREE.Vector3(this.pointer.x * 0.12, 1.22, -1.4);
        if (cabinet && this.walking) {
            eye.copy(cabinet.screenAt).addScaledVector(cabinet.facing, 0.42);
            target.copy(cabinet.screenAt);
        } else if (cabinet && !this.reducedMotion) {
            eye.lerp(cabinet.screenAt, 0.035);
            target.lerp(cabinet.screenAt, 0.025);
        }
        this.eye.lerp(eye, ease);
        this.target.lerp(target, ease);
        this.camera.position.copy(this.eye);
        this.camera.lookAt(this.target);
    }

    update(dt) {
        this.watchSpeed(dt);
        this.time += dt;
        const frame = Math.floor(this.time * 15);

        // The room dims around the selected cabinet
        this.focus += ((this.selected >= 0 ? 1 : 0) - this.focus) * Math.min(1, dt * 7);
        this.roomLights.forEach(({ light, power }) => { light.intensity = power * (1 - this.focus * 0.45); });

        this.cabinets.forEach((cabinet, i) => {
            const goal = this.selected === i ? 1 : 0;
            cabinet.level += (goal - cabinet.level) * Math.min(1, dt * 9);
            const dim = 1 - this.focus * (1 - cabinet.level) * 0.5;
            const boost = dim * (1 + cabinet.level * 0.25);
            cabinet.glowing.forEach(({ material, level, color }) => {
                if (color) material.color.setScalar(level * boost);
                else material.emissiveIntensity = level * dim * (1 + cabinet.level * 1.8);
            });
            cabinet.spill.material.opacity = 0.34 * dim + cabinet.level * 0.5;

            // Screens run at 15fps, a third of them per frame step
            if (frame !== this.frame && (this.reducedMotion ? cabinet.drawn === undefined : true)) {
                cabinet.drawn = frame;
                drawAttract(cabinet.context, cabinet.game, this.time + cabinet.offset, cabinet.title, cabinet.scoreEl?.textContent || '0');
                cabinet.screenTexture.needsUpdate = true;
            }
        });
        this.frame = frame;

        const picked = this.cabinets[this.selected];
        if (picked) {
            this.spot.position.copy(picked.screenAt).addScaledVector(picked.facing, 0.9);
            this.spot.color.set(picked.spec.trim).lerp(new THREE.Color('#ffffff'), 0.5);
        }
        this.spot.intensity += ((picked ? 2.6 : 0) - this.spot.intensity) * Math.min(1, dt * 8);

        this.placeCamera(1 - Math.exp(-dt * (this.walking ? 6.5 : 4)));
        this.placeTag(picked);
        this.composer.render(dt);
    }

    placeTag(picked) {
        const show = !!picked && !this.walking && !this.compact;
        this.tag.classList.toggle('active', show);
        if (!show) return;
        const p = picked.tagAt.clone().project(this.camera);
        const x = Math.max(90, Math.min(this.width - 90, ((p.x + 1) / 2) * this.width));
        const y = Math.max(40, Math.min(this.height - 40, ((1 - p.y) / 2) * this.height));
        this.tag.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
        this.tag.style.setProperty('--trim', picked.spec.trim);
    }
}

// Builds the room once Three.js, the cover art and the sign lettering are ready.
// Returns null when the browser can't run it, and the plain cover wall stays up.
async function createArcadeRoom(tiles) {
    const lobby = document.querySelector('.arcade-lobby');
    lobby.classList.add('room-pending');
    try {
        await window.__threeReadyPromise;
        if (!window.THREE || !window.THREE_ADDONS) throw new Error('Three.js unavailable');
        const fonts = ['400 40px "Monoton"', '400 40px "Bungee"', '400 40px "Bangers"', '400 40px "Limelight"', 'italic 900 40px "Orbitron"', '8px "Press Start 2P"'];
        await Promise.all([
            ...tiles.map((tile) => tile.querySelector('img').decode()),
            ...fonts.map((font) => document.fonts.load(font).catch(() => null))
        ]);
        const host = document.createElement('div');
        host.className = 'arcade-room';
        lobby.prepend(host);
        lobby.classList.add('room-on');
        try {
            return new ArcadeRoom(host, tiles);
        } catch (err) {
            host.remove();
            lobby.classList.remove('room-on');
            throw err;
        }
    } catch (err) {
        console.warn('Arcade room unavailable, showing the cover wall:', err);
        return null;
    } finally {
        lobby.classList.remove('room-pending');
    }
}
