/**
 * Models and painted surfaces for Mousetrap: the mouse, the cats, the cheese,
 * four rooms of the house and the clutter in them. One unit is about 7 cm.
 */
const MouseModels = {
    // ── Characters (all face +z) ────────────────────────────────────

    /** Chain of short pieces that can be waved like a tail. */
    tail(parent, x, y, z, { count, length, r0, r1, colors, material, lift }) {
        const joints = [];
        let at = new THREE.Group();
        at.position.set(x, y, z);
        parent.add(at);
        for (let i = 0; i < count; i++) {
            const k = new ModelKit('y');
            const a = r0 + (r1 - r0) * (i / count);
            const b = r0 + (r1 - r0) * ((i + 1) / count);
            const color = colors[i % colors.length];
            k.cyl(a, b, length, color, 0, 0, -length / 2, { rx: Math.PI / 2, seg: 10 });
            k.ball(b, color, 0, 0, -length, { seg: 10 });
            const m = k.mesh({ shade: 0 });
            m.material = material;
            at.add(m);
            at.userData.lift = lift;
            joints.push(at);
            const next = new THREE.Group();
            next.position.z = -length;
            at.add(next);
            at = next;
        }
        return joints;
    },

    limb(parent, x, y, z, build, material) {
        const pivot = new THREE.Group();
        pivot.position.set(x, y, z);
        const k = new ModelKit('y');
        build(k);
        const m = k.mesh({ shade: 0.1 });
        m.material = material;
        pivot.add(m);
        parent.add(pivot);
        return pivot;
    },

    mouse() {
        const root = new THREE.Group();
        const material = ModelKit.material({ roughness: 0.78, metalness: 0 });
        const fur = 0x9aa0ac;
        const pale = 0xc9cdd6;
        const pink = 0xff8f86;
        const body = new THREE.Group();
        root.add(body);
        const part = (k, parent) => {
            const m = k.mesh({ shade: 0.12 });
            m.material = material;
            parent.add(m);
        };

        let k = new ModelKit('y');
        k.ball(0.4, fur, 0, 0.5, -0.12, { seg: 22, sx: 1.02, sy: 0.92, sz: 1.22 });
        k.ball(0.32, pale, 0, 0.42, 0.06, { seg: 18, sx: 0.95, sy: 0.9, sz: 1.05 });
        k.ball(0.24, fur, 0, 0.66, 0.24, { seg: 16 });
        [-1, 1].forEach((s) => k.ball(0.2, fur, s * 0.28, 0.4, -0.34, { seg: 14, sy: 1.15, sz: 1.2 }));
        part(k, body);

        const head = new THREE.Group();
        head.position.set(0, 0.86, 0.36);
        body.add(head);
        k = new ModelKit('y');
        k.ball(0.34, fur, 0, 0, 0, { seg: 24, sx: 1.05, sy: 0.95 });
        k.ball(0.21, pale, 0, -0.1, 0.23, { seg: 18, sx: 1.15, sy: 0.82 });
        [-1, 1].forEach((s) => {
            k.ball(0.14, pale, s * 0.13, -0.11, 0.3, { seg: 14 });
            // Big round ears with a pink bowl
            k.at(s * 0.36, 0.33, -0.06, (e) => {
                e.ball(0.31, fur, 0, 0, 0, { seg: 24, sz: 0.24 });
                e.ball(0.25, pink, 0, 0, 0.035, { seg: 22, sz: 0.22 });
            }, { rz: -s * 0.35, ry: s * 0.18 });
            k.ball(0.125, 0xffffff, s * 0.125, 0.1, 0.255, { seg: 18, sx: 0.82, sy: 1.15, sz: 0.55 });
            k.ball(0.06, 0x14141c, s * 0.108, 0.09, 0.325, { seg: 14, sy: 1.25, sz: 0.5 });
            k.ball(0.02, 0xffffff, s * 0.125, 0.13, 0.355, { seg: 8 });
            k.box(0.15, 0.03, 0.03, 0x2a2a34, s * 0.14, 0.285, 0.265, { rz: -s * 0.4 });
            k.box(0.045, 0.1, 0.03, 0xffffff, s * 0.026, -0.225, 0.4);
            [-0.05, 0, 0.05].forEach((dy, i) => k.cyl(0.006, 0.003, 0.5, 0xf4f4f4, s * 0.4, -0.08 + dy, 0.3, { rz: s * (1.57 + (i - 1) * 0.16), seg: 5 }));
        });
        k.ball(0.095, 0xe2403a, 0, -0.01, 0.45, { seg: 16 });
        k.ball(0.028, 0xffd0c8, 0.03, 0.03, 0.525, { seg: 8 });
        k.ball(0.09, 0x8a2430, 0, -0.23, 0.33, { seg: 12, sy: 0.6 });
        [-0.25, 0.1, 0.4].forEach((a, i) => k.cyl(0.002, 0.045, 0.22, fur, a * 0.12, 0.38, 0.02 - i * 0.03, { rz: -a, seg: 6 }));
        part(k, head);

        const paw = (len, foot) => (p) => {
            p.cyl(0.075, 0.06, len, fur, 0, -len / 2, 0, { seg: 10 });
            p.ball(foot, pink, 0, -len, 0.05, { seg: 12, sx: 0.9, sy: 0.5, sz: 1.7 });
        };
        const legs = [
            this.limb(body, -0.2, 0.36, 0.22, paw(0.28, 0.08), material), this.limb(body, 0.2, 0.36, 0.22, paw(0.28, 0.08), material),
            this.limb(body, -0.25, 0.34, -0.34, paw(0.25, 0.12), material), this.limb(body, 0.25, 0.34, -0.34, paw(0.25, 0.12), material)
        ];
        const tail = this.tail(body, 0, 0.42, -0.55, { count: 11, length: 0.13, r0: 0.062, r1: 0.014, colors: [0xff9a90, 0xee8078], material, lift: 0.1 });
        return { root, body, head, legs, tail, material };
    },

    /** look: { fur, dark, pale, eye, stripes } */
    cat(look) {
        const root = new THREE.Group();
        const material = ModelKit.material({ roughness: 0.8, metalness: 0 });
        const { fur, dark, pale, eye } = look;
        const body = new THREE.Group();
        root.add(body);
        const part = (k, parent) => {
            const m = k.mesh({ shade: 0.18 });
            m.material = material;
            parent.add(m);
        };

        let k = new ModelKit('y');
        k.ball(0.46, fur, 0, 0.8, -0.45, { seg: 22, sx: 0.95, sy: 0.95, sz: 1.1 });
        k.ball(0.42, fur, 0, 0.78, 0, { seg: 20, sx: 0.92, sy: 0.95, sz: 1.3 });
        k.ball(0.44, fur, 0, 0.82, 0.36, { seg: 20, sx: 0.98, sy: 1 });
        k.ball(0.28, pale, 0, 0.66, 0.6, { seg: 16, sy: 1.1 });
        if (look.stripes) {
            [-0.72, -0.5, -0.28, -0.05, 0.18].forEach((z, i) => {
                const r = [0.4, 0.45, 0.43, 0.41, 0.42][i];
                k.ring(r, 0.035, dark, 0, 0.8, z, { rx: Math.PI / 2, arc: Math.PI, seg: 20, sx: 0.95, tseg: 6 });
            });
        }
        part(k, body);

        const head = new THREE.Group();
        head.position.set(0, 1.22, 0.78);
        body.add(head);
        k = new ModelKit('y');
        k.ball(0.42, fur, 0, 0, 0, { seg: 26, sx: 1.12, sy: 0.92, sz: 0.95 });
        [-1, 1].forEach((s) => {
            k.at(s * 0.29, 0.38, -0.02, (e) => {
                e.cyl(0, 0.19, 0.42, fur, 0, 0, 0, { seg: 4, ry: Math.PI / 4, sz: 0.6 });
                e.cyl(0, 0.12, 0.3, 0xe8787a, 0, -0.03, 0.055, { seg: 4, ry: Math.PI / 4, sz: 0.5 });
            }, { rz: -s * 0.25 });
            k.ball(0.17, pale, s * 0.13, -0.14, 0.32, { seg: 16, sy: 0.8 });
            k.ball(0.16, fur, s * 0.34, -0.1, 0.12, { seg: 14 });
            // Scowling brow
            k.box(0.26, 0.075, 0.09, dark, s * 0.19, 0.2, 0.36, { rz: s * 0.42, ry: s * 0.25 });
            k.cyl(0.028, 0, 0.13, 0xffffff, s * 0.1, -0.3, 0.42, { seg: 8 });
            [-0.05, 0.01, 0.07].forEach((dy, i) => k.cyl(0.007, 0.003, 0.6, 0xffffff, s * 0.48, -0.13 + dy, 0.36, { rz: s * (1.57 + (i - 1) * 0.16), seg: 5 }));
            if (look.stripes) {
                k.box(0.2, 0.05, 0.05, dark, s * 0.42, 0, 0.2, { ry: s * 0.9, rz: s * 0.2 });
                k.box(0.18, 0.045, 0.05, dark, s * 0.44, -0.14, 0.16, { ry: s * 0.9, rz: s * 0.1 });
            }
        });
        if (look.stripes) [-0.1, 0, 0.1].forEach((x) => k.box(0.045, 0.16, 0.05, dark, x, 0.3, 0.27, { rx: -0.6 }));
        k.ball(0.16, 0x6a1420, 0, -0.27, 0.3, { seg: 14, sy: 0.75 });
        k.ball(0.09, 0xf07078, 0, -0.33, 0.37, { seg: 12, sy: 0.5 });
        k.ball(0.065, 0xe8686a, 0, -0.05, 0.48, { seg: 12, sx: 1.25, sy: 0.8 });
        part(k, head);

        const eyes = new THREE.Group();
        const shine = new ModelKit('y');
        const pupils = new ModelKit('y');
        [-1, 1].forEach((s) => {
            shine.ball(0.115, eye, s * 0.18, 0.07, 0.35, { seg: 18, sy: 0.92, sz: 0.5 });
            pupils.ball(0.06, 0x101010, s * 0.17, 0.065, 0.4, { seg: 12, sx: 0.5, sy: 1.3, sz: 0.35 });
        });
        eyes.add(shine.mesh({ glow: 1.25, shade: 0, cast: false }), pupils.mesh({ shade: 0, cast: false }));
        head.add(eyes);

        const leg = (len) => (p) => {
            p.cyl(0.15, 0.1, len, fur, 0, -len / 2, 0, { seg: 12 });
            if (look.stripes) p.ring(0.13, 0.026, dark, 0, -len * 0.5, 0, { seg: 14, tseg: 6 });
            p.ball(0.15, pale, 0, -len, 0.07, { seg: 14, sy: 0.62, sz: 1.3 });
            [-0.07, 0, 0.07].forEach((x) => p.cyl(0, 0.018, 0.09, 0xffffff, x, -len - 0.02, 0.28, { rx: Math.PI / 2, seg: 6 }));
        };
        const legs = [
            this.limb(body, -0.26, 0.68, 0.45, leg(0.6), material), this.limb(body, 0.26, 0.68, 0.45, leg(0.6), material),
            this.limb(body, -0.27, 0.66, -0.55, leg(0.58), material), this.limb(body, 0.27, 0.66, -0.55, leg(0.58), material)
        ];
        const tail = this.tail(body, 0, 0.98, -0.85, { count: 9, length: 0.17, r0: 0.105, r1: 0.06, colors: look.stripes ? [fur, dark] : [fur], material, lift: 0.22 });
        return { root, body, head, legs, tail, eyes, material };
    },

    cheese(k, size) {
        k.at(0, 0, 0, (c) => {
            const s = new THREE.Shape();
            s.moveTo(-0.32, -0.3);
            s.lineTo(0.32, -0.3);
            s.quadraticCurveTo(0.12, 0.15, 0, 0.42);
            s.quadraticCurveTo(-0.12, 0.15, -0.32, -0.3);
            const g = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 4 });
            g.rotateX(-Math.PI / 2);
            c.add(g, 0xffc428);
            c.box(0.66, 0.31, 0.05, 0xf08a1c, 0, 0.15, 0.315);
            // Dents: thin dark discs lying on each face
            const hole = 0xb86a04;
            [[-0.1, 0.05, 0.085], [0.13, 0.14, 0.065], [0, -0.18, 0.055], [0.02, 0.24, 0.045]].forEach(([x, z, r]) => c.ball(r, hole, x, 0.33, z, { seg: 12, sy: 0.12 }));
            [[-0.17, 0.12, 0.07], [0.02, 0.2, 0.06], [0.2, 0.1, 0.05]].forEach(([x, y, r]) => c.ball(r, hole, x, y, 0.34, { seg: 12, sz: 0.12 }));
            [-1, 1].forEach((s) => [[0.27, 0.13, 0.02, 0.075], [0.2, 0.22, -0.13, 0.045], [0.33, 0.2, 0.17, 0.045]].forEach(([x, y, z, r]) => c.ball(r, hole, s * x, y, z, { seg: 12, sx: 0.12, ry: s * 0.42 })));
        }, { s: size });
    },

    // ── The rooms ───────────────────────────────────────────────────

    themes: [
        {
            name: 'The Library', prop: ['spool', 'books', 'pencil', 'candle', 'button', 'coins'], paper: ['#5a2430', '#7a3440', '#d8a860'], skirt: 0x6a3a1c,
            trim: 0xd8843a, base: 0x3a1c0c, floor: 'walnut', wall: 'books', sky: 0x1c1020, ambient: [0xffcfa0, 0.95], key: [0xffd8a0, 2.7], fill: 0x5a70ff,
            furniture: ['fireplace', 'armchair', 'bookcase', 'table', 'lamp', 'bookcase', 'clock', 'armchair']
        },
        {
            name: 'The Kitchen', prop: ['mug', 'jar', 'thimble', 'sugar', 'coins', 'cutlery'], paper: ['#bfe0dc', '#d8efe8', '#5aa8a8'], skirt: 0xf4f0e4,
            trim: 0xf6e8c8, base: 0x2a7a80, floor: 'checker', wall: 'tiles', sky: 0xa8d4dc, ambient: [0xe8f4ff, 1.15], key: [0xfff2d8, 2.8], fill: 0xffb080,
            furniture: ['stove', 'table', 'fridge', 'cupboard', 'table', 'cupboard', 'bin', 'stove']
        },
        {
            name: 'The Toy Room', prop: ['dice', 'marble', 'yarn', 'button', 'pencil', 'duck'], paper: ['#7a9ae8', '#92b0f4', '#ffe27a'], skirt: 0xffffff,
            trim: 0xffe9b0, base: 0xc85a3a, floor: 'playmat', wall: 'blocks', sky: 0x6a8ad8, ambient: [0xfff0f8, 1.1], key: [0xffeec0, 2.7], fill: 0xff90d0,
            furniture: ['bed', 'toybox', 'rocket', 'bookcase', 'lamp', 'toybox', 'rocket', 'bed']
        },
        {
            name: 'The Attic', prop: ['candle', 'spool', 'books', 'jar', 'coins', 'yarn'], paper: ['#1c2440', '#28335a', '#50609a'], skirt: 0x2c2430,
            trim: 0x9a7448, base: 0x3a2618, floor: 'boards', wall: 'boxes', sky: 0x0a1028, ambient: [0x7c94e8, 0.95], key: [0xb4ccff, 2.3], fill: 0xffa050,
            furniture: ['trunk', 'clock', 'boxes', 'lamp', 'trunk', 'boxes', 'armchair', 'clock']
        }
    ],

    paint: {
        wood(c, w, h, base, planks, rand) {
            c.fillStyle = base;
            c.fillRect(0, 0, w, h);
            const u = h / planks;
            for (let i = 0; i < planks; i++) {
                c.fillStyle = `rgba(${rand() < 0.5 ? '255,220,160' : '40,10,0'},${0.05 + rand() * 0.13})`;
                c.fillRect(0, i * u, w, u);
                for (let j = 0; j < 9; j++) {
                    c.strokeStyle = `rgba(50,18,4,${0.08 + rand() * 0.16})`;
                    c.lineWidth = 1 + rand() * 1.5;
                    const y = (i + rand()) * u;
                    c.beginPath();
                    c.moveTo(0, y);
                    c.bezierCurveTo(w * 0.3, y + (rand() - 0.5) * 9, w * 0.7, y + (rand() - 0.5) * 9, w, y);
                    c.stroke();
                }
                c.fillStyle = 'rgba(20,6,0,0.6)';
                c.fillRect(0, i * u, w, 2);
                const j = rand() * w;
                c.fillRect(j, i * u, 2, u);
            }
        },
        books(c, w, h, rand) {
            c.fillStyle = '#2a1208';
            c.fillRect(0, 0, w, h);
            const colors = ['#b8322a', '#2a6a8c', '#d89a2a', '#3a7a44', '#7a3a7c', '#c8602a', '#e8d8a8', '#28407c'];
            let x = 4;
            while (x < w - 10) {
                const bw = Math.min(w - 4 - x, 18 + rand() * 26);
                const top = 8 + rand() * 40;
                const g = c.createLinearGradient(x, 0, x + bw, 0);
                const base = colors[Math.floor(rand() * colors.length)];
                g.addColorStop(0, 'rgba(0,0,0,0.45)');
                g.addColorStop(0.35, 'rgba(255,255,255,0.22)');
                g.addColorStop(1, 'rgba(0,0,0,0.4)');
                c.fillStyle = base;
                c.fillRect(x, top, bw - 2, h - top);
                c.fillStyle = 'rgba(255,214,120,0.9)';
                [0.14, 0.2, 0.8].forEach((f) => c.fillRect(x + 2, top + (h - top) * f, bw - 6, 4));
                c.fillRect(x + bw * 0.3, top + (h - top) * 0.36, bw * 0.34, (h - top) * 0.28);
                c.fillStyle = g;
                c.fillRect(x, top, bw - 2, h - top);
                x += bw;
            }
        },
        tiles(c, w, h, rand) {
            c.fillStyle = '#d8d0bc';
            c.fillRect(0, 0, w, h);
            for (let y = 0; y < 3; y++) {
                for (let x = 0; x < 4; x++) {
                    const u = w / 4;
                    const v = h / 3;
                    const blue = (x + y) % 2;
                    c.fillStyle = blue ? '#2f8f9c' : '#fbf6ea';
                    c.fillRect(x * u + 2, y * v + 2, u - 4, v - 4);
                    c.fillStyle = 'rgba(255,255,255,0.35)';
                    c.fillRect(x * u + 5, y * v + 5, u - 10, 6);
                    c.strokeStyle = blue ? '#c8f0ec' : '#2f7ac0';
                    c.lineWidth = 3;
                    c.beginPath();
                    for (let i = 0; i < 4; i++) {
                        const a = (i * Math.PI) / 2 + (rand() < 0.5 ? 0.78 : 0);
                        c.moveTo((x + 0.5) * u, (y + 0.5) * v);
                        c.arc((x + 0.5) * u + Math.cos(a) * 11, (y + 0.5) * v + Math.sin(a) * 11, 8, 0, 7);
                    }
                    c.stroke();
                }
            }
        },
        block(c, w, h, rand, letter) {
            const colors = [['#e8483a', '#ffd8c0'], ['#2f7ae0', '#d8ecff'], ['#f4a81c', '#fff2c8'], ['#38a850', '#dcffd8'], ['#9a4ad0', '#f2dcff']];
            const [edge, face] = colors[Math.floor(rand() * colors.length)];
            c.fillStyle = edge;
            c.fillRect(0, 0, w, h);
            c.fillStyle = face;
            c.fillRect(w * 0.13, h * 0.13, w * 0.74, h * 0.74);
            c.strokeStyle = 'rgba(0,0,0,0.28)';
            c.lineWidth = 5;
            c.strokeRect(2, 2, w - 4, h - 4);
            c.strokeRect(w * 0.13, h * 0.13, w * 0.74, h * 0.74);
            c.fillStyle = edge;
            c.font = `900 ${h * 0.68}px "Trebuchet MS", sans-serif`;
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillText(letter, w / 2, h * 0.54);
        },
        cardboard(c, w, h, rand, top) {
            c.fillStyle = '#a8794a';
            c.fillRect(0, 0, w, h);
            for (let i = 0; i < 60; i++) {
                c.fillStyle = `rgba(${rand() < 0.5 ? '70,36,12' : '255,226,180'},0.07)`;
                c.fillRect(0, rand() * h, w, 1 + rand() * 4);
            }
            c.fillStyle = 'rgba(232,214,160,0.75)';
            c.fillRect(0, h * (top ? 0.4 : 0), w, h * 0.2);
            c.strokeStyle = 'rgba(50,24,8,0.6)';
            c.lineWidth = 5;
            c.strokeRect(2, 2, w - 4, h - 4);
            if (top) return;
            c.strokeStyle = 'rgba(60,24,10,0.75)';
            c.lineWidth = 6;
            const x = w * (0.3 + rand() * 0.4);
            c.beginPath();
            [-24, 24].forEach((d) => { c.moveTo(x + d, h * 0.82); c.lineTo(x + d, h * 0.42); c.lineTo(x + d - 12, h * 0.55); c.moveTo(x + d, h * 0.42); c.lineTo(x + d + 12, h * 0.55); });
            c.stroke();
        }
    },

    /** Four variants of [side, top] for the maze walls of a theme. */
    wallTextures(theme, seed) {
        const rand = ThreeKit.random(seed);
        const P = this.paint;
        const letters = 'ABCMOUSETRP';
        return [0, 1, 2, 3].map(() => {
            const letter = letters[Math.floor(rand() * letters.length)];
            const save = rand() * 1e6;
            const side = ThreeKit.canvasTexture(256, 180, (c, w, h) => {
                const r = ThreeKit.random(save + 1);
                if (theme.wall === 'books') P.books(c, w, h, r);
                else if (theme.wall === 'tiles') P.tiles(c, w, h, r);
                else if (theme.wall === 'blocks') P.block(c, w, h, r, letter);
                else P.cardboard(c, w, h, r, false);
            });
            const top = ThreeKit.canvasTexture(256, 256, (c, w, h) => {
                const r = ThreeKit.random(save + 1);
                if (theme.wall === 'books') P.wood(c, w, h, '#a8541e', 3, r);
                else if (theme.wall === 'tiles') P.wood(c, w, h, '#d8a868', 4, r);
                else if (theme.wall === 'blocks') P.block(c, w, h, r, '★');
                else P.cardboard(c, w, h, r, true);
            });
            return [side, top];
        });
    },

    /** Floor texture covering 4 x 4 maze cells. */
    floorTexture(kind) {
        const rand = ThreeKit.random(77);
        return ThreeKit.canvasTexture(1024, 1024, (c, w, h) => {
            const u = w / 4;
            if (kind === 'checker') {
                for (let y = 0; y < 4; y++) {
                    for (let x = 0; x < 4; x++) {
                        c.fillStyle = (x + y) % 2 ? '#e2d6c0' : '#54747c';
                        c.fillRect(x * u, y * u, u, u);
                        for (let i = 0; i < 14; i++) {
                            c.strokeStyle = `rgba(255,255,255,${rand() * 0.14})`;
                            c.lineWidth = 1 + rand() * 3;
                            c.beginPath();
                            c.moveTo((x + rand()) * u, (y + rand()) * u);
                            c.lineTo((x + rand()) * u, (y + rand()) * u);
                            c.save();
                            c.stroke();
                            c.restore();
                        }
                        c.strokeStyle = 'rgba(30,30,30,0.55)';
                        c.lineWidth = 6;
                        c.strokeRect(x * u, y * u, u, u);
                    }
                }
            } else if (kind === 'playmat') {
                const colors = ['#34559c', '#46509e', '#2f6690', '#4c448e'];
                for (let y = 0; y < 4; y++) {
                    for (let x = 0; x < 4; x++) {
                        c.fillStyle = colors[(x + y * 3) % 4];
                        c.fillRect(x * u, y * u, u, u);
                    }
                }
                for (let y = 0; y < 4; y++) {
                    for (let x = 0; x < 4; x++) {
                        c.fillStyle = colors[(x + y * 3) % 4];
                        c.strokeStyle = 'rgba(40,50,90,0.35)';
                        c.lineWidth = 4;
                        [[1, 0.5], [0.5, 1]].forEach(([dx, dy]) => { c.beginPath(); c.arc((x + dx) * u, (y + dy) * u, 26, 0, 7); c.fill(); c.stroke(); });
                        c.strokeRect(x * u, y * u, u, u);
                        c.fillStyle = 'rgba(255,255,255,0.3)';
                        c.font = '900 120px "Trebuchet MS"';
                        c.textAlign = 'center';
                        c.textBaseline = 'middle';
                        c.fillText('★●▲■'[(x * 3 + y) % 4], (x + 0.45) * u, (y + 0.45) * u);
                    }
                }
            } else if (kind === 'parquet' || kind === 'walnut') {
                const dark = kind === 'walnut';
                for (let y = 0; y < 8; y++) {
                    for (let x = 0; x < 8; x++) {
                        c.save();
                        c.translate((x + 0.5) * 128, (y + 0.5) * 128);
                        if ((x + y) % 2) c.rotate(Math.PI / 2);
                        for (let i = 0; i < 4; i++) {
                            const l = (dark ? 13 : 30) + rand() * (dark ? 8 : 13);
                            c.fillStyle = `hsl(${(dark ? 8 : 18) + rand() * 8},${dark ? 38 : 62}%,${l}%)`;
                            c.fillRect(-64, -64 + i * 32, 128, 32);
                            for (let j = 0; j < 4; j++) {
                                c.fillStyle = 'rgba(50,14,0,0.16)';
                                c.fillRect(-64, -64 + i * 32 + rand() * 32, 128, 1.5);
                            }
                            c.fillStyle = 'rgba(30,8,0,0.65)';
                            c.fillRect(-64, -64 + i * 32, 128, 2);
                        }
                        c.fillRect(-64, -64, 2, 128);
                        c.restore();
                    }
                }
            } else {
                this.paint.wood(c, w, h, '#54423c', 9, rand);
            }
        }, { repeat: true });
    },

    // ── Clutter on the walls ────────────────────────────────────────

    /** k is the lit kit, g the glowing one. */
    prop(name, k, g, rand) {
        const pick = (list) => list[Math.floor(rand() * list.length)];
        const bright = [0xe8483a, 0x2f7ae0, 0xf4b41c, 0x38a850, 0xb04ad0];
        switch (name) {
            case 'spool': {
                const c = pick(bright);
                k.cyl(0.42, 0.42, 0.1, 0xd8a868, 0, 0.05, 0, { seg: 20 });
                k.cyl(0.32, 0.32, 0.56, c, 0, 0.38, 0, { seg: 20 });
                for (let i = 0; i < 6; i++) k.ring(0.32, 0.03, c, 0, 0.16 + i * 0.09, 0, { seg: 18, tseg: 5 });
                k.cyl(0.42, 0.42, 0.1, 0xd8a868, 0, 0.71, 0, { seg: 20 });
                break;
            }
            case 'books':
                [0, 1, 2].forEach((i) => k.at(0, 0.12 + i * 0.22, 0, (b) => {
                    b.box(1.15 - i * 0.12, 0.2, 0.82, pick([0x8c2a2a, 0x2a5a7c, 0x3a6a3a, 0xb0782a]), 0, 0, 0);
                    b.box(1.08 - i * 0.12, 0.14, 0.8, 0xf4e8c8, 0.04, 0, 0.04);
                }, { ry: (rand() - 0.5) * 0.7 }));
                break;
            case 'pencil': {
                const c = pick(bright);
                k.at(0, 0.11, 0, (p) => {
                    p.cyl(0.1, 0.1, 1.25, c, 0, 0, 0, { rz: Math.PI / 2, seg: 6 });
                    p.cyl(0.1, 0.015, 0.24, 0xf0cc98, 0.74, 0, 0, { rz: Math.PI / 2, seg: 6 });
                    p.cyl(0.105, 0.105, 0.12, 0xd0d4dc, -0.66, 0, 0, { rz: Math.PI / 2, seg: 12 });
                    p.cyl(0.1, 0.1, 0.14, 0xff8a98, -0.78, 0, 0, { rz: Math.PI / 2, seg: 12 });
                }, { ry: rand() * 6 });
                break;
            }
            case 'candle':
                k.cyl(0.42, 0.34, 0.1, 0xc89a3c, 0, 0.05, 0, { seg: 20 });
                k.cyl(0.18, 0.2, 0.6, 0xf8eed4, 0, 0.38, 0, { seg: 16 });
                k.ball(0.07, 0xf8eed4, 0.17, 0.52, 0.06, { sy: 1.6 });
                g.ball(0.1, 0xffb040, 0, 0.84, 0, { sy: 1.7 });
                break;
            case 'button': {
                const c = pick(bright);
                k.at(0, 0.09, 0, (b) => {
                    b.cyl(0.48, 0.48, 0.1, c, 0, 0, 0, { seg: 26 });
                    b.ring(0.43, 0.06, c, 0, 0.05, 0, { seg: 26 });
                    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => b.cyl(0.06, 0.06, 0.12, 0x281c18, x * 0.12, 0, z * 0.12, { seg: 10 }));
                }, { rx: rand() * 0.2 });
                break;
            }
            case 'coins':
                for (let i = 0; i < 5; i++) {
                    k.cyl(0.36, 0.36, 0.08, i % 2 ? 0xe8b83c : 0xc88a4a, (rand() - 0.5) * 0.09, 0.05 + i * 0.09, (rand() - 0.5) * 0.09, { seg: 22 });
                }
                break;
            case 'mug': {
                const c = pick([0xf4f0e8, 0xe8483a, 0x2f7ab0]);
                k.cyl(0.4, 0.36, 0.72, c, 0, 0.36, 0, { seg: 22 });
                k.cyl(0.34, 0.34, 0.02, 0x4a2410, 0, 0.725, 0, { seg: 22 });
                k.ring(0.2, 0.055, c, 0.47, 0.38, 0, { rx: Math.PI / 2, seg: 16 });
                break;
            }
            case 'jar':
                k.cyl(0.36, 0.36, 0.66, pick([0xd8502a, 0xe8a020, 0x8a3a6a]), 0, 0.33, 0, { seg: 20 });
                k.cyl(0.37, 0.37, 0.24, 0xfff6e0, 0, 0.32, 0, { seg: 20 });
                k.cyl(0.38, 0.38, 0.14, 0xc8ccd4, 0, 0.73, 0, { seg: 20 });
                break;
            case 'thimble':
                k.cyl(0.24, 0.34, 0.56, 0xc4ccd8, 0, 0.28, 0, { seg: 20 });
                k.ball(0.24, 0xd8dfe8, 0, 0.56, 0, { seg: 16, sy: 0.6 });
                k.ring(0.35, 0.04, 0xf0c050, 0, 0.05, 0);
                break;
            case 'sugar':
                [[-0.2, 0.17, 0.1], [0.2, 0.17, -0.1], [0, 0.5, 0]].forEach(([x, y, z]) => k.box(0.34, 0.34, 0.34, 0xffffff, x, y, z, { ry: rand() }));
                break;
            case 'cutlery':
                k.at(0, 0.07, 0, (f) => {
                    f.box(1.1, 0.06, 0.13, 0xd4dae4, -0.1, 0, 0);
                    f.box(0.22, 0.06, 0.36, 0xd4dae4, 0.5, 0.01, 0);
                    [-0.14, -0.05, 0.05, 0.14].forEach((z) => f.box(0.34, 0.05, 0.05, 0xd4dae4, 0.74, 0.02, z));
                }, { ry: rand() * 6 });
                break;
            case 'dice':
                k.at(0, 0.32, 0, (d) => {
                    d.box(0.62, 0.62, 0.62, 0xfff8f0, 0, 0, 0);
                    const dot = (x, y, z) => d.ball(0.07, 0xc8281c, x, y, z, { seg: 8 });
                    [[-0.16, -0.16], [0.16, 0.16], [0, 0], [0.16, -0.16], [-0.16, 0.16]].forEach(([a, b]) => { dot(a, 0.3, b); if (a >= b) dot(a, b, 0.3); if (a === b) dot(0.3, a, b); dot(a, b, -0.3); });
                }, { ry: rand() * 3 });
                break;
            case 'marble':
                [[0, 0, 0.36], [0.55, 0.3, 0.22]].forEach(([x, z, r]) => {
                    const c = pick(bright);
                    k.ball(r, c, x, r, z, { seg: 20 });
                    k.ring(r * 0.93, r * 0.14, 0xffffff, x, r, z, { rx: rand() * 3, rz: 1 });
                });
                break;
            case 'yarn': {
                const c = pick(bright);
                k.ball(0.42, c, 0, 0.42, 0, { seg: 18 });
                for (let i = 0; i < 8; i++) k.ring(0.41, 0.035, c, 0, 0.42, 0, { rx: rand() * 3, rz: rand() * 3, seg: 22, tseg: 5 });
                break;
            }
            case 'duck':
                k.at(0, 0, 0, (d) => {
                    d.ball(0.4, 0xffd020, 0, 0.32, 0, { seg: 18, sy: 0.75, sz: 1.2 });
                    d.ball(0.26, 0xffd020, 0, 0.74, 0.24, { seg: 16 });
                    d.ball(0.12, 0xff7a18, 0, 0.7, 0.5, { sy: 0.5, sz: 1.2 });
                    [-1, 1].forEach((s) => d.ball(0.045, 0x18181c, s * 0.13, 0.82, 0.43));
                    d.cyl(0, 0.14, 0.3, 0xffd020, 0, 0.48, -0.46, { rx: -0.9 });
                }, { ry: rand() * 6 });
                break;
        }
    },

    /** The thing the game is named after. */
    trap(k) {
        k.box(2.5, 0.22, 4.2, 0xd8a060, 0, 0.11, 0);
        k.box(2.5, 0.02, 0.5, 0xc8402c, 0, 0.23, 1.5);
        k.cyl(0.06, 0.06, 2, 0xc4ccd8, 0, 0.34, 0, { rz: Math.PI / 2 });
        for (let i = 0; i < 9; i++) k.ring(0.14, 0.035, 0xaab2c0, -0.8 + i * 0.2, 0.34, 0, { rz: Math.PI / 2, seg: 12, tseg: 5 });
        [-1, 1].forEach((s) => k.cyl(0.06, 0.06, 1.7, 0xd4dce8, s, 0.42, -0.85, { rx: Math.PI / 2 - 0.08 }));
        k.cyl(0.06, 0.06, 2.1, 0xd4dce8, 0, 0.5, -1.7, { rz: Math.PI / 2 });
        k.box(0.8, 0.06, 0.8, 0xe8c050, 0, 0.32, 0.9);
        k.at(0, 0.36, 0.9, (c) => this.cheese(c, 1.1));
    },

    // ── Furniture: seen from floor level, so legs and bases matter most ──

    furniture: {
        table(k) {
            [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => {
                k.cyl(0.7, 0.42, 14, 0xa8602c, x * 7.5, 7, z * 4.5, { seg: 14 });
                k.ball(0.85, 0xa8602c, x * 7.5, 10.5, z * 4.5);
            });
            k.box(16, 1.4, 10, 0x8a4a20, 0, 13.6, 0);
            k.box(18.5, 0.8, 12.5, 0xb87034, 0, 14.6, 0);
            [-8, 0, 8].forEach((x) => k.box(3.4, 5, 0.12, x ? 0xe85a48 : 0xfff2dc, x * 0.8, 12.6, 6.35));
        },
        armchair(k) {
            const c = 0xa83440;
            [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => k.cyl(0.6, 0.35, 2, 0x4a2410, x * 5, 1, z * 4));
            k.box(12, 3.6, 10, c, 0, 3.8, 0);
            k.ball(5.4, 0xc04450, 0, 6, 0.6, { seg: 20, sy: 0.32, sz: 0.88 });
            [-1, 1].forEach((s) => {
                k.box(2.6, 7, 10, c, s * 6.6, 5.6, 0);
                k.cyl(1.7, 1.7, 10.4, c, s * 6.6, 9, 0, { rx: Math.PI / 2, seg: 20 });
                k.cyl(0.5, 0.5, 0.2, 0xe8b850, s * 6.6, 9, 5.3, { rx: Math.PI / 2 });
            });
            k.box(12, 13, 3, c, 0, 11, -5);
            for (let i = 0; i < 9; i++) k.ball(0.3, 0xe8b850, (i % 3 - 1) * 3, 9.5 + Math.floor(i / 3) * 3, -3.4);
        },
        bookcase(k) {
            k.box(17, 26, 1, 0x4a2412, 0, 13, -2.4);
            [-8.3, 8.3].forEach((x) => k.box(0.9, 26, 5.6, 0x7a4220, x, 13, 0));
            const rand = ThreeKit.random(9);
            const colors = [0xa8322a, 0x2a5a7c, 0xc8922a, 0x3a6a44, 0x6a3a6c, 0xe0d0a0];
            for (let s = 0; s < 5; s++) {
                k.box(17, 0.7, 5.6, 0x8a4a24, 0, 0.8 + s * 6, 0);
                for (let x = -7.4; x < 7.2 && s < 4;) {
                    const w = 0.7 + rand() * 0.9;
                    const h = 3.4 + rand() * 1.6;
                    k.box(w * 0.94, h, 3.6, colors[Math.floor(rand() * 6)], x + w / 2, 1.15 + s * 6 + h / 2, 0.4);
                    x += w;
                }
            }
        },
        lamp(k, g) {
            k.cyl(3.2, 3.6, 0.8, 0x8a6a2c, 0, 0.4, 0, { seg: 28 });
            k.cyl(0.35, 0.35, 17, 0xc89a40, 0, 9, 0);
            k.ball(0.8, 0xe8c060, 0, 5, 0);
            g.cyl(2.6, 4.6, 5, 0xffb860, 0, 19, 0, { seg: 28 });
        },
        fireplace(k, g) {
            k.box(18, 1, 7, 0x6a6a72, 0, 0.5, 1);
            for (let y = 0; y < 8; y++) {
                [-1, 1].forEach((s) => k.box(4.2, 1.5, 4, y % 2 ? 0x9a4a34 : 0x84402c, s * 6.6 + (y % 2) * 0.15, 1.8 + y * 1.6, 0));
            }
            k.box(19, 1.4, 5.4, 0x6a3a1c, 0, 14.6, 0.4);
            k.box(17.6, 9, 3, 0x7a3c2a, 0, 19.6, -0.6);
            k.box(9.2, 13, 0.6, 0x180c0a, 0, 7.4, -2);
            [-1.6, 0, 1.6].forEach((x, i) => k.cyl(0.7, 0.7, 6.4, 0x4a2a16, x * 0.4, 1.7 + (i === 1 ? 1 : 0), x * 0.5, { rz: Math.PI / 2 + x * 0.12, seg: 9 }));
            [[-1.8, 2.2], [0, 3.6], [1.7, 2.6], [0.6, 2]].forEach(([x, h], i) => g.cyl(0, 0.9, h * 1.5, i % 2 ? 0xff7a1c : 0xffb030, x, 2.4 + h * 0.75, 0.2, { seg: 9 }));
        },
        clock(k, g) {
            k.box(6, 3, 4.6, 0x5a2c14, 0, 1.5, 0);
            k.box(4.4, 13, 3.6, 0x74401e, 0, 9.4, 0);
            k.box(2.6, 9, 0.2, 0x24120a, 0, 9.4, 1.82);
            k.cyl(0.12, 0.12, 6.4, 0xe8c050, 0.5, 9.8, 2, { rz: 0.12 });
            k.cyl(0.9, 0.9, 0.3, 0xf0c850, 0.9, 6.6, 2, { rx: Math.PI / 2, seg: 22 });
            k.box(6, 6, 4.6, 0x5a2c14, 0, 18.8, 0);
            g.cyl(2.1, 2.1, 0.2, 0xfff0d0, 0, 18.8, 2.4, { rx: Math.PI / 2, seg: 28 });
        },
        stove(k, g) {
            k.box(13, 1.2, 9.4, 0x30343c, 0, 0.6, 0);
            k.box(13.4, 13, 10, 0xf0ece0, 0, 7.7, 0);
            k.box(10, 7.4, 0.4, 0x2a2e36, 0, 6.6, 5.1);
            g.box(7.6, 3.6, 0.2, 0xff9a40, 0, 6.6, 5.3);
            k.cyl(0.35, 0.35, 10, 0xc8ced8, 0, 10.8, 5.8, { rz: Math.PI / 2 });
            [-4.5, -1.5, 1.5, 4.5].forEach((x) => k.cyl(0.7, 0.7, 0.6, 0xd84a38, x, 12.8, 5.2, { rx: Math.PI / 2 }));
            k.cyl(2.6, 2.4, 3, 0x2f8f9c, 3, 15.8, 0, { seg: 24 });
        },
        fridge(k) {
            k.box(12, 1, 9, 0x30343c, 0, 0.5, 0);
            k.box(12.6, 28, 10, 0x9ad0c8, 0, 15, 0);
            k.box(12.7, 0.3, 10.1, 0x4a7a78, 0, 20, 0);
            [16, 23].forEach((y) => k.cyl(0.3, 0.3, 4, 0xe8ecf0, 5, y, 5.6));
            [[-3, 13, 0xe8483a], [-1, 10, 0xf4b41c], [-4, 8, 0x2f7ae0]].forEach(([x, y, c]) => k.box(1.6, 1.6, 0.3, c, x, y, 5.1, { rz: 0.2 }));
        },
        cupboard(k) {
            k.box(16, 1.4, 7, 0x2a5a60, 0, 0.7, -0.4);
            k.box(17, 12, 8, 0x3a9098, 0, 7.4, 0);
            [-4.1, 4.1].forEach((x) => {
                k.box(7.4, 10, 0.3, 0x4aa8ae, x, 7.4, 4.1);
                k.box(5.4, 8, 0.2, 0x32828a, x, 7.4, 4.3);
                k.ball(0.45, 0xf0d080, x > 0 ? 1.3 : -1.3, 8, 4.7);
            });
            k.box(18, 1, 9, 0xe0b478, 0, 13.9, 0);
        },
        bin(k) {
            k.cyl(4.4, 3.8, 12, 0xb8c0cc, 0, 6, 0, { seg: 28 });
            k.ball(4.5, 0xd0d8e2, 0, 12, 0, { seg: 28, sy: 0.4 });
            k.box(3, 0.6, 2, 0x30343c, 0, 0.8, 4.4);
        },
        bed(k) {
            [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => { k.cyl(0.8, 0.8, 11, 0xf4e8d0, x * 9, 5.5, z * 6); k.ball(1.2, 0xffd060, x * 9, 11.6, z * 6); });
            k.box(18, 2, 12, 0xf4e8d0, 0, 4, 0);
            k.box(18.4, 3, 12.6, 0x4a7ae0, 0, 6.2, 0);
            for (let i = 0; i < 7; i++) k.gem(0.8, 0xffe070, -7.5 + i * 2.5, 6.2, 6.4, { sz: 0.2 });
            k.ball(3, 0xffffff, -6, 8.2, 0, { sy: 0.4, sz: 1.4 });
        },
        toybox(k) {
            k.box(12, 7, 8, 0xe8584a, 0, 3.6, 0);
            k.box(12.4, 1, 8.4, 0xffd050, 0, 0.6, 0);
            k.box(12.4, 1, 8.4, 0xffd050, 0, 7, 0);
            k.gem(1.8, 0xffffff, 0, 3.8, 4.1, { sz: 0.15 });
            k.ball(2.6, 0x3a9ae8, -3, 8.6, 0, { seg: 20 });
            k.at(2.6, 8, 0, (b) => {
                b.ball(2, 0x9a6234, 0, 0.6, 0, { seg: 18 });
                b.ball(1.6, 0x9a6234, 0, 3.4, 0.2, { seg: 18 });
                [-1, 1].forEach((s) => { b.ball(0.6, 0x9a6234, s * 1.2, 4.7, 0); b.ball(0.2, 0x18120e, s * 0.5, 3.8, 1.6); });
                b.ball(0.7, 0xe0b888, 0, 3, 1.4);
            });
        },
        rocket(k, g) {
            k.cyl(2.4, 2.4, 11, 0xf4f4f8, 0, 8, 0, { seg: 24 });
            k.cyl(0, 2.4, 5, 0xe8483a, 0, 16, 0, { seg: 24 });
            [0, 1, 2].forEach((i) => k.at(0, 0, 0, (r) => r.box(0.5, 6, 4, 0xe8483a, 0, 3, 3.6), { ry: (i * Math.PI * 2) / 3 }));
            k.ring(1.3, 0.3, 0xffc840, 0, 10, 2.2, { rx: Math.PI / 2 });
            g.cyl(1.1, 1.1, 0.3, 0x70d0ff, 0, 10, 2.3, { rx: Math.PI / 2, seg: 22 });
        },
        trunk(k) {
            k.box(14, 6, 8, 0x5a3820, 0, 3.2, 0);
            k.cyl(4, 4, 14, 0x6a4428, 0, 6.2, 0, { rz: Math.PI / 2, seg: 24 });
            [-5, 0, 5].forEach((x) => { k.box(0.9, 6.2, 8.3, 0xb08a3c, x, 3.2, 0); k.ring(4.05, 0.25, 0xb08a3c, x, 6.2, 0, { rz: Math.PI / 2, tseg: 6 }); });
            k.box(1.8, 2.2, 0.6, 0xe0b850, 0, 5.4, 4.2);
        },
        boxes(k) {
            [[0, 0, 10, 8], [1.2, 8, 8, 6], [-9, 0, 6, 6]].forEach(([x, y, w, h], i) => {
                k.box(w, h, w * 0.8, i % 2 ? 0xb08250 : 0x9a6e40, x, y + h / 2, 0, { ry: i * 0.12 });
                k.box(w * 1.01, 0.05, 1.4, 0xe0d0a0, x, y + h + 0.03, 0, { ry: i * 0.12 });
                k.box(1.4, h * 0.3, w * 0.81, 0xe0d0a0, x, y + h * 0.85, 0, { ry: i * 0.12 });
            });
        }
    }
};
