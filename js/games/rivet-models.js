/**
 * Rivet Rage models and icons. Models stand on z = 0, face +x and are about
 * 50 units tall. Scenery is centred on its footprint (w along x, d along y).
 */
const RR_LOOKS = {
    riveter: { vest: 0xff7a1a, hat: 0xffc21a, cloth: 0x2a62b8, tool: 'gun' },
    sparkie: { vest: 0x35c6ff, hat: 0x2b3440, cloth: 0x39424e, tool: 'welder', mask: true },
    sprinter: { vest: 0x7be03a, hat: 0xf4f4f4, cloth: 0x2d5a3a, tool: 'gun', jets: true },
    foreman: { vest: 0xf04a94, hat: 0xffffff, cloth: 0x4a3a6a, tool: 'gun', shield: true },
    sawbones: { vest: 0xb5603a, hat: 0xc4472f, cloth: 0x5a4a3a, tool: 'saw' },
    loader: { vest: 0xd4e23a, hat: 0xe0762a, cloth: 0x4a5a3a, tool: 'gun', magnet: true }
};

const RR_MODELS = {
    legs(color, boot) {
        const k = new ModelKit('z');
        k.cyl(4, 4.2, 13, color, 0, 0, 10);
        k.box(12, 7, 5, boot, 2, 0, 2.5).box(13, 7.6, 1.4, 0x15120f, 2, 0, 0.7);
        return k.geometry({ shade: 0.15 });
    },

    worker(look) {
        const k = new ModelKit('z');
        const g = new ModelKit('z');
        const skin = 0xe0a577;
        // Overalls, vest with reflective bands, tool belt
        k.cyl(9.5, 9, 10, look.cloth, 0, 0, 20, { sy: 1.25 });
        k.cyl(9.2, 10.4, 13, look.vest, 0, 0, 30, { sy: 1.32 });
        g.cyl(10.5, 10.6, 1.8, 0xfff3b0, 0, 0, 27, { sy: 1.32, open: true });
        k.box(1.6, 3, 13, 0xfff3b0, 9.4, 5.5, 30).box(1.6, 3, 13, 0xfff3b0, 9.4, -5.5, 30);
        k.cyl(10.4, 10.4, 3, 0x5b3a1c, 0, 0, 22, { sy: 1.28 }).box(2, 5, 3.4, 0xe0b040, 10.2, 0, 22);
        k.box(5, 4, 7, 0x7a4e26, 3, 13, 19).box(5, 4, 7, 0x7a4e26, 3, -13, 19);
        // Back pack with tank
        k.box(7, 15, 14, 0x39424e, -11, 0, 31).cyl(3.2, 3.2, 15, 0xd9503a, -14, 4, 31).cyl(3.2, 3.2, 15, 0x9aa5b0, -14, -4, 31);
        if (look.jets) g.cyl(3.4, 0.5, 9, 0x8affff, -14, 4, 19).cyl(3.4, 0.5, 9, 0x8affff, -14, -4, 19);
        if (look.magnet) {
            k.ring(6, 2, 0xe23b3b, -16, 0, 44, { ry: Math.PI / 2, arc: Math.PI });
            k.box(4, 4, 4, 0xe8edf2, -16, 6, 42).box(4, 4, 4, 0xe8edf2, -16, -6, 42);
        }
        // Head, beard, hard hat
        k.ball(7.2, skin, 1, 0, 42);
        k.ball(5.6, 0x6b3f1f, 3.6, 0, 39, { sz: 0.8 });
        if (look.mask) {
            k.box(5, 12, 11, 0x20262e, 6.4, 0, 41.5);
            g.box(1, 8, 3.2, 0x6af0ff, 9.2, 0, 43);
        } else {
            k.ball(1.2, 0x1b1410, 7.6, 2.7, 43).ball(1.2, 0x1b1410, 7.6, -2.7, 43).ball(1.8, 0xd08c60, 8.4, 0, 41);
        }
        k.add(new THREE.SphereGeometry(8.6, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), look.hat, 0.4, 0, 44);
        k.cyl(10.4, 10.8, 1.5, look.hat, 1.4, 0, 44.4, { sx: 1.12, seg: 20 }).box(14, 2.4, 2.4, look.hat, 0, 0, 52.2);
        g.cyl(2, 2, 1.6, 0xfff6c8, 9.2, 0, 48.6, { ry: Math.PI / 2 });
        // Arms reach forward onto the tool
        const arm = (side) => {
            k.ball(4.6, look.vest, 0, side * 13, 34);
            k.cyl(3.2, 3.4, 15, look.cloth, 7, side * 11, 30, { ry: Math.PI / 2 - 0.35 });
            k.ball(4, 0xf0c040, 14, side * 7.6, 28);
        };
        arm(1);
        arm(-1);
        const T = 0x3a424c;
        if (look.tool === 'saw') {
            k.box(18, 8, 8, 0xe0762a, 17, 0, 28).cyl(9, 9, 1.6, 0xdfe6ec, 31, 0, 28, { rx: Math.PI / 2, seg: 24 });
            for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2;
                k.box(3, 1.6, 3, 0xb9c2ca, 31 + Math.cos(a) * 9.6, 0, 28 + Math.sin(a) * 9.6, { ry: -a });
            }
        } else if (look.tool === 'welder') {
            k.cyl(2.2, 2.8, 22, T, 20, 0, 28, { rz: 0, ry: Math.PI / 2 }).cyl(1.4, 2.4, 7, 0xd99a3a, 34, 0, 28, { ry: Math.PI / 2 });
            g.ball(3, 0x8af4ff, 38, 0, 28);
        } else {
            k.box(20, 8, 9, 0xe8a01c, 18, 0, 29).box(9, 6, 11, T, 14, 0, 22, { ry: 0.2 });
            k.cyl(3, 3, 14, T, 33, 0, 30, { ry: Math.PI / 2 }).cyl(4, 4, 4, 0xaab4be, 39, 0, 30, { ry: Math.PI / 2 });
            k.cyl(4.5, 4.5, 6, 0xc4472f, 18, 0, 36.5);
            g.cyl(2, 2, 1, 0xffb040, 41.4, 0, 30, { ry: Math.PI / 2 });
        }
        return { body: k.geometry(), glow: g.geometry({ shade: 0 }), leg: RR_MODELS.legs(look.cloth, 0x6b4526), stride: 5.4 };
    },

    /** Shared suit shape for the money men. */
    suit(k, { coat, trim, shirt = 0xf4f1ea, tie, girth = 1, skin = 0xeab48c }) {
        k.cyl(8.5 * girth, 10.5 * girth, 21, coat, 0, 0, 26, { sy: 1.25, seg: 14 });
        k.box(2, 8, 13, shirt, 8.6 * girth, 0, 30).box(1.6, 2.6, 13, tie, 9.8 * girth, 0, 29.5);
        k.box(2.4, 4, 15, trim, 8.6 * girth, 5, 30, { rx: 0.22 }).box(2.4, 4, 15, trim, 8.6 * girth, -5, 30, { rx: -0.22 });
        k.ball(1, 0xe8bc50, 10.4 * girth, 0, 21);
        k.ball(7, skin, 1, 0, 42).ball(1.9, skin, 8.2, 0, 41);
        k.ball(4.4, coat, 0, 12.4 * girth, 34).ball(4.4, coat, 0, -12.4 * girth, 34);
    },

    goon() {
        const k = new ModelKit('z');
        const g = new ModelKit('z');
        this.suit(k, { coat: 0x43599a, trim: 0x2a3a6c, tie: 0xd0282f });
        k.box(2, 12, 3, 0x0c0d10, 7.6, 0, 43.6);
        k.cyl(6, 7.4, 7, 0x15171e, 0, 0, 50, { seg: 16 }).cyl(11, 11, 1.4, 0x15171e, 0, 0, 46.8, { seg: 20 }).cyl(7.5, 7.6, 1.8, 0xc02a2a, 0, 0, 48.2, { seg: 16 });
        k.cyl(3, 3.2, 15, 0x43599a, 7, 11, 31, { ry: 1.2 }).ball(3.3, 0xeab48c, 14, 11, 29);
        k.cyl(3, 3.2, 14, 0x43599a, 4, -11, 27, { ry: 0.5 }).ball(3.3, 0xeab48c, 8, -11, 21);
        k.cyl(2.2, 1.6, 21, 0x7a5230, 18, 11, 38, { ry: 0.55 });
        k.cyl(1, 1, 6, 0x6b4526, 10.6, -2.5, 38.6, { ry: Math.PI / 2 });
        g.ball(1.2, 0xff6a20, 14, -2.5, 38.6);
        return { body: k.geometry(), glow: g.geometry({ shade: 0 }), leg: RR_MODELS.legs(0x34467c, 0x111216), stride: 5 };
    },

    bagger() {
        const k = new ModelKit('z');
        const g = new ModelKit('z');
        this.suit(k, { coat: 0x9a4ad0, trim: 0x4c1f70, tie: 0xffd23f, girth: 1.2 });
        k.box(2, 9, 2, 0x4a2a16, 8.2, 0, 38.6);
        k.cyl(6.4, 6.8, 13, 0x1c1226, 0, 0, 54, { seg: 18 }).cyl(11, 11, 1.5, 0x1c1226, 0, 0, 47.4, { seg: 20 }).cyl(7, 7, 2.4, 0xffd23f, 0, 0, 49.4, { seg: 18 });
        k.ring(2.6, 0.5, 0xffd23f, 8.4, -3, 43, { ry: Math.PI / 2, seg: 14 });
        // Money sack over the shoulder
        k.ball(12, 0xd9b264, -11, 5, 36, { sz: 1.15, seg: 16 }).cyl(5, 2.8, 6, 0xb88d3e, -5, 5, 49).ring(3.4, 1, 0x7a4e22, -5.4, 5, 47);
        k.box(1.4, 2, 12, 0x3f7a35, -22.6, 5, 36).ring(3.2, 1, 0x3f7a35, -22.4, 5, 38.4, { ry: Math.PI / 2, seg: 12 }).ring(3.2, 1, 0x3f7a35, -22.4, 5, 33.6, { ry: Math.PI / 2, seg: 12 });
        k.cyl(3.2, 3.2, 14, 0x9a4ad0, 7, -13, 31, { ry: 1.3 }).ball(3.4, 0xeab48c, 14, -13, 30);
        [0, 1.6, 3.2].forEach((z) => k.cyl(3.6, 3.6, 1.2, 0xffd23f, 16, -13, 33 + z, { seg: 14 }));
        g.gem(1.6, 0xff5b8d, 10.6, 0, 30);
        return { body: k.geometry(), glow: g.geometry({ shade: 0 }), leg: RR_MODELS.legs(0x4c1f70, 0x1a1016), stride: 6 };
    },

    bruiser() {
        const k = new ModelKit('z');
        const g = new ModelKit('z');
        k.cyl(15, 12, 26, 0x9b2a26, 0, 0, 31, { sy: 1.3, seg: 14 });
        k.box(5, 22, 16, 0xc8433a, 12, 0, 35).box(3, 24, 3, 0xe8bc50, 13.4, 0, 27);
        g.cyl(4, 4, 2, 0xff7a30, 15, 0, 36, { ry: Math.PI / 2 });
        k.ball(8, 0xd79a72, 3, 0, 50).box(6, 12, 6, 0x5d666f, 7, 0, 46).box(7, 14, 4, 0x3a4048, 2, 0, 56);
        g.box(1.4, 3, 1.6, 0xff3a2a, 10.4, 3.4, 51).box(1.4, 3, 1.6, 0xff3a2a, 10.4, -3.4, 51);
        [1, -1].forEach((s) => {
            k.ball(9.5, 0x59626b, 0, s * 21, 42);
            [-0.7, 0, 0.7].forEach((a) => k.cyl(0, 2.4, 9, 0xdfe5ea, Math.sin(a) * 8, s * 23, 42 + Math.cos(a) * 11, { ry: a }));
            k.cyl(5.4, 5.8, 18, 0xd79a72, 7, s * 21, 32, { ry: 0.9 });
            k.box(12, 11, 11, 0x4a525a, 17, s * 20, 25).box(3, 12, 4, 0xffc21a, 23.6, s * 20, 26);
        });
        return { body: k.geometry(), glow: g.geometry({ shade: 0 }), leg: RR_MODELS.legs(0x3a2020, 0x2a2e34), stride: 9, legScale: 1.35 };
    },

    drone() {
        const k = new ModelKit('z');
        const g = new ModelKit('z');
        k.ball(9, 0x3a4a44, 0, 0, 34, { sz: 0.65, seg: 16 }).cyl(6, 8, 4, 0x55b880, 0, 0, 39, { seg: 16 });
        k.cyl(4.4, 4.4, 5, 0x20262b, 8, 0, 33, { ry: Math.PI / 2 });
        g.cyl(3, 3, 1, 0xff4040, 11, 0, 33, { ry: Math.PI / 2 }).ball(1.2, 0x7bff9a, -8, 0, 37);
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([x, y]) => {
            k.box(17, 2.6, 2.6, 0x59656e, x * 9, y * 9, 36, { rz: x * y * Math.PI / 4 });
            k.cyl(2.6, 2.6, 5, 0x20262b, x * 15, y * 15, 37).ring(8.4, 0.9, 0x55b880, x * 15, y * 15, 38);
            g.cyl(8, 8, 0.4, 0x4f7a68, x * 15, y * 15, 40, { seg: 16 });
        });
        k.cyl(1.4, 1.4, 9, 0x59656e, 4, 0, 27, { rx: 0 }).box(3, 1, 5, 0xc9d1d8, 6, 2.4, 22).box(3, 1, 5, 0xc9d1d8, 6, -2.4, 22);
        return { body: k.geometry(), glow: g.geometry({ shade: 0 }), leg: null };
    },

    tycoon() {
        const k = new ModelKit('z');
        const g = new ModelKit('z');
        this.suit(k, { coat: 0xe0a92c, trim: 0xfff0b8, tie: 0x7a1f6a, girth: 1.45 });
        k.ball(5, 0xf2f2f2, 5.4, 0, 38.4, { sz: 0.7 }).box(2, 13, 1.6, 0xf2f2f2, 8.2, 0, 40);
        k.cyl(7.6, 7, 18, 0x231018, 0, 0, 57, { seg: 20 }).cyl(13, 13, 1.8, 0x231018, 0, 0, 47.6, { seg: 24 }).cyl(7.4, 7.4, 3, 0xe23b6a, 0, 0, 50, { seg: 20 });
        // Cape
        k.box(2, 32, 34, 0x8a1a4a, -13, 0, 26, { ry: 0.16 }).cyl(9, 12, 4, 0xf4ede0, -2, 0, 37, { sy: 1.4 });
        k.cyl(3.6, 3.6, 15, 0xe0a92c, 8, 16, 32, { ry: 1.2 }).cyl(1.6, 1.6, 40, 0x2a1a14, 17, 16, 20);
        g.gem(5, 0x9affff, 17, 16, 43).gem(2, 0xff5b8d, 13.6, 0, 27);
        k.cyl(3.6, 3.6, 15, 0xe0a92c, 7, -16, 30, { ry: 0.9 }).box(12, 7, 8, 0x5b3a1c, 15, -16, 20);
        return { body: k.geometry(), glow: g.geometry({ shade: 0 }), leg: RR_MODELS.legs(0xb88420, 0xf4f1ea), stride: 7, scale: 1.55 };
    },

    barrel() {
        const k = new ModelKit('z');
        k.cyl(12, 12, 32, 0xc8322a, 0, 0, 16, { seg: 20 });
        [2, 16, 30].forEach((z) => k.ring(12.2, 1.1, 0x8a1f1a, 0, 0, z));
        k.cyl(12.4, 12.4, 6, 0xffd23f, 0, 0, 23, { seg: 20 }).cyl(2, 2, 2, 0x3a3a3a, 5, 3, 33);
        return k;
    },

    cache() {
        const k = new ModelKit('z');
        k.box(38, 30, 22, 0x2f6b45, 0, 0, 12).box(40, 32, 3, 0x24543a, 0, 0, 24);
        [-13, 13].forEach((x) => k.box(4, 33, 26, 0xd6a93a, x, 0, 13));
        k.box(6, 3, 6, 0xe8edf2, 0, -16, 19);
        [[-18, -14], [18, -14], [-18, 14], [18, 14]].forEach(([x, y]) => k.box(5, 5, 25, 0x9aa5ae, x, y, 12.5));
        return k;
    },

    // ── Scenery ─────────────────────────────────────────────────────

    /** Adds one solid to a scenery kit (k) and its glowing parts (g). */
    solid(o, k, g, rand) {
        const { w, h: d } = o;
        const build = RR_SCENERY[o.kind] || RR_SCENERY.crate;
        const at = [o.x + w / 2, -(o.y + d / 2), 0];
        k.at(...at, () => g.at(...at, () => build(k, g, w, d, rand, o)));
    }
};

const RR_SCENERY = {
    crate(k, g, w, d, rand) {
        const h = 44;
        const tone = [0xb27a42, 0xa46c36, 0xbf8850][Math.floor(rand() * 3)];
        k.box(w - 4, d - 4, h, tone, 0, 0, h / 2);
        for (let i = 0; i < 5; i++) k.box(w - 3, 1.4, h - 6, 0x7a4e26, 0, 0, h / 2).box((w - 8) / 5 - 1.5, d - 2.6, h - 8, tone, -w / 2 + 6 + ((i + 0.5) * (w - 12)) / 5, 0, h / 2);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, y]) => k.box(7, 7, h + 2, 0x8a5a2e, x * (w / 2 - 3.5), y * (d / 2 - 3.5), h / 2));
        k.box(w, 7, 5, 0x8a5a2e, 0, d / 2 - 3.5, h).box(w, 7, 5, 0x8a5a2e, 0, -d / 2 + 3.5, h).box(7, d, 5, 0x8a5a2e, w / 2 - 3.5, 0, h).box(7, d, 5, 0x8a5a2e, -w / 2 + 3.5, 0, h);
        k.box(w * 1.1, 6, 3, 0x8a5a2e, 0, 0, h + 1, { rz: Math.PI / 4 });
        k.box(w - 14, 1, 7, 0x8a5a2e, 0, -d / 2 + 1, h / 2, { ry: 0.6 });
    },

    container(k, g, w, d, rand, o) {
        const h = 60;
        const c = new THREE.Color(o.tint);
        const dark = c.clone().multiplyScalar(0.72);
        const light = c.clone().lerp(new THREE.Color(0xffffff), 0.18);
        k.box(w - 4, d - 4, h - 4, c, 0, 0, h / 2);
        for (let x = -w / 2 + 12; x < w / 2 - 8; x += 9) {
            k.box(4.5, d - 1, h - 12, dark, x, 0, h / 2);
            k.box(4.5, d - 14, 2, light, x, 0, h - 1);
        }
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, y]) => k.box(8, 8, h, dark, x * (w / 2 - 4), y * (d / 2 - 4), h / 2));
        [-1, 1].forEach((y) => k.box(w, 5, 5, light, 0, y * (d / 2 - 2.5), h).box(w, 5, 5, dark, 0, y * (d / 2 - 2.5), 3));
        [-1, 1].forEach((x) => k.box(5, d, 5, light, x * (w / 2 - 2.5), 0, h));
        [-0.28, -0.1, 0.1, 0.28].forEach((y) => k.cyl(1.4, 1.4, h - 12, 0xd8dee3, w / 2 + 0.6, y * d, h / 2, { seg: 6 }));
        k.box(46, 1, 20, 0xf0f0ea, -w * 0.18, -d / 2 - 0.2, h * 0.55).box(30, 1.4, 5, o.tint, -w * 0.18, -d / 2 - 0.5, h * 0.55);
    },

    truck(k, g, w, d) {
        const along = w > d;
        const L = along ? w : d;
        const W = along ? d : w;
        const draw = () => {
            k.box(L * 0.68, W - 8, 52, 0xe9ecef, -L * 0.14, 0, 40).box(L * 0.7, W - 4, 5, 0x3a424c, -L * 0.14, 0, 12);
            for (let i = 0; i < 9; i++) k.box(2, W - 6, 1.6, 0xb8c1c9, -L * 0.45 + i * L * 0.077, 0, 66.6);
            k.box(L * 0.68, W - 6.5, 9, 0xe0562a, -L * 0.14, 0, 32);
            k.box(L * 0.22, W - 10, 42, 0xe0562a, L * 0.34, 0, 31).box(L * 0.1, W - 14, 4, 0xb8401c, L * 0.32, 0, 53);
            k.box(L * 0.03, W - 18, 15, 0x1a2a38, L * 0.452, 0, 41).box(L * 0.12, W - 8.6, 13, 0x1a2a38, L * 0.35, 0, 42);
            k.box(6, W - 6, 9, 0xaab4be, L * 0.46, 0, 12);
            [-0.4, -0.26, 0.34].forEach((x) => [-1, 1].forEach((s) => k.cyl(11, 11, 9, 0x14161a, x * L, s * (W / 2 - 5), 11, { rx: Math.PI / 2, seg: 18 }).cyl(5, 5, 9.6, 0xaab4be, x * L, s * (W / 2 - 5), 11, { rx: Math.PI / 2 })));
            [-1, 1].forEach((s) => g.box(2, 8, 6, 0xfff2b8, L * 0.476, s * (W * 0.32), 20).box(2, 6, 5, 0xff3322, -L * 0.485, s * (W * 0.36), 16));
        };
        const turn = { rz: along ? 0 : Math.PI / 2 };
        k.at(0, 0, 0, () => g.at(0, 0, 0, draw, turn), turn);
    },

    press(k, g, w, d) {
        k.box(w, d, 14, 0x3a4a56, 0, 0, 7).box(w - 20, d - 16, 30, 0x57707f, 0, 0, 28).box(w * 0.5, d - 6, 26, 0xf0a020, 0, 0, 56);
        k.box(w * 0.5 + 3, 4, 5, 0x20262b, 0, -d / 2 + 4, 48).box(w * 0.4, d - 2, 4, 0x20262b, 0, 0, 70);
        [-1, 1].forEach((s) => k.cyl(6, 6, 60, 0xc9d3da, s * (w / 2 - 12), 0, 34).cyl(8, 8, 6, 0x39454f, s * (w / 2 - 12), 0, 64));
        k.box(24, 5, 20, 0x20262b, w * 0.2, -d / 2 - 1, 26);
        g.box(18, 1, 5, 0x55e0ff, w * 0.2, -d / 2 - 4, 30).box(5, 1, 4, 0xff4a3a, w * 0.14, -d / 2 - 4, 21).box(5, 1, 4, 0x6aff7a, w * 0.26, -d / 2 - 4, 21);
        g.cyl(4, 4, 5, 0xffa020, 0, 0, 74);
    },

    robot(k, g, w, d, rand) {
        k.box(w, d, 8, 0x2f3a44, 0, 0, 4).cyl(22, 25, 14, 0xf0a020, 0, 0, 15, { seg: 20 }).cyl(16, 16, 8, 0x39454f, 0, 0, 26, { seg: 20 });
        const a = rand() * 6.28;
        const c = Math.cos(a);
        const s = Math.sin(a);
        k.at(0, 0, 28, () => {
            k.box(14, 16, 30, 0xf0a020, 6, 0, 12, { ry: 0.5 }).cyl(8, 8, 20, 0x39454f, 14, 0, 28, { rx: Math.PI / 2, seg: 18 });
            k.box(38, 11, 11, 0xf0a020, 28, 0, 34, { ry: 0.15 }).cyl(5, 5, 14, 0x39454f, 46, 0, 24).box(3, 3, 10, 0xc9d3da, 46, 5, 13).box(3, 3, 10, 0xc9d3da, 46, -5, 13);
        }, { rz: a });
        g.ball(3, 0x55e0ff, c * 46, s * 46, 42);
        for (let x = -w / 2 + 6; x < w / 2; x += 14) k.box(7, 2, 8.6, 0x15181c, x, -d / 2, 4.4);
    },

    furnace(k, g, w, d) {
        k.box(w, d, 58, 0x6a4034, 0, 0, 29);
        for (let z = 6; z < 56; z += 10) k.box(w + 1, d + 1, 1.6, 0x3e241c, 0, 0, z);
        k.box(w + 6, d + 6, 6, 0x39343a, 0, 0, 58).cyl(26, 30, 46, 0x54494a, -w * 0.18, 14, 80, { seg: 18 }).ring(27, 3, 0x2a2527, -w * 0.18, 14, 102);
        g.cyl(22, 22, 1, 0xff7a1e, -w * 0.18, 14, 104, { seg: 18 });
        k.box(66, 10, 42, 0x2a2527, 0, -d / 2 - 2, 24);
        g.box(48, 2, 27, 0xff8a22, 0, -d / 2 - 7.6, 22).box(34, 2, 13, 0xffd86a, 0, -d / 2 - 8.4, 17);
        for (let i = -2; i <= 2; i++) k.box(3, 3, 30, 0x2a2527, i * 10, -d / 2 - 9.4, 22);
        k.cyl(9, 9, d * 0.7, 0xb0633a, w * 0.34, 0, 68, { rx: Math.PI / 2 });
    },

    crucible(k, g, w) {
        const r = w / 2;
        k.cyl(r, r * 0.76, 46, 0x4d4a50, 0, 0, 27, { seg: 24 }).ring(r, 4, 0x2f2d32, 0, 0, 50).ring(r * 0.88, 3, 0x75727a, 0, 0, 20);
        g.cyl(r - 5, r - 5, 1, 0xff7a1a, 0, 0, 50.6, { seg: 24 }).cyl(r * 0.45, r * 0.45, 1.4, 0xffc04a, 4, 3, 50.8, { seg: 16 });
        [-1, 1].forEach((s) => k.box(12, 16, 60, 0x8a5a2a, s * (r + 4), 0, 30).cyl(6, 6, 18, 0xc9d3da, s * (r + 2), 0, 44, { ry: Math.PI / 2 }));
    },

    ingots(k, g, w, d) {
        k.box(w, d, 6, 0x6b4526, 0, 0, 3);
        for (let z = 0; z < 3; z++) {
            const n = 4 - z;
            for (let i = 0; i < n; i++) k.box((w - 16) / 4 - 3, d - 12, 11, [0xd98a3a, 0xe8a550, 0xc67a2e][(i + z) % 3], ((i - (n - 1) / 2) * (w - 12)) / 4, 0, 12 + z * 12);
        }
        g.box((w - 16) / 4 - 6, d - 18, 1, 0xff9a3a, -(w - 12) / 8, 0, 41.8);
    },

    pipes(k, g, w, d) {
        const along = w > d;
        const L = along ? w : d;
        const W = along ? d : w;
        const turn = { rz: along ? 0 : Math.PI / 2 };
        const draw = () => {
            k.box(L, W, 6, 0x322c44, 0, 0, 3);
            [[-0.27, 17, 11, 0xb8683a], [0.2, 19, 13, 0x7a86a0], [-0.05, 39, 9, 0x5fa08a]].forEach(([y, z, r, c]) => {
                k.cyl(r, r, L - 6, c, 0, y * W, z, { ry: Math.PI / 2, seg: 16 });
                for (let x = -L / 2 + 30; x < L / 2 - 10; x += 76) k.cyl(r + 3, r + 3, 6, 0xd3b46a, x, y * W, z, { ry: Math.PI / 2, seg: 16 });
            });
            for (let x = -L / 2 + 14; x < L / 2; x += 92) k.box(8, W, 34, 0x4a4362, x, 0, 17);
            k.ring(8, 1.8, 0xe23b3b, L * 0.18, -0.05 * W, 53).cyl(1.6, 1.6, 10, 0xc9d3da, L * 0.18, -0.05 * W, 48);
            g.cyl(4, 4, 1, 0x8affc0, -L * 0.2, 0.2 * W, 33);
        };
        k.at(0, 0, 0, () => g.at(0, 0, 0, draw, turn), turn);
    },

    boiler(k, g, w, d) {
        const r = Math.min(w, d) * 0.44;
        k.box(w, d, 8, 0x322c44, 0, 0, 4).cyl(r, r, 58, 0xa4553a, 0, 0, 37, { seg: 28 }).ball(r, 0xb8653f, 0, 0, 66, { sz: 0.34, seg: 24 });
        [16, 36, 58].forEach((z) => k.ring(r + 0.6, 2.4, 0xd3b46a, 0, 0, z, { seg: 32 }));
        for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            k.ball(2, 0xe8d08a, Math.cos(a) * (r + 1), Math.sin(a) * (r + 1), 47, { seg: 6 });
        }
        k.cyl(9, 9, 26, 0x5a5270, r * 0.3, r * 0.3, 88).ring(9.4, 2, 0xd3b46a, r * 0.3, r * 0.3, 100);
        k.cyl(15, 15, 6, 0x2a2636, 0, -r - 1, 28, { rx: Math.PI / 2, seg: 20 });
        g.cyl(10, 10, 7, 0xff7a2a, 0, -r - 1.6, 28, { rx: Math.PI / 2, seg: 20 });
        k.cyl(6.5, 6.5, 3, 0xf4f1ea, -r * 0.55, -r * 0.86, 50, { rx: Math.PI / 2 }).box(1, 2, 7, 0xd0282f, -r * 0.55, -r * 0.86 - 2, 51, { ry: 0.6 });
    },

    scrap(k, g, w, d, rand) {
        const tones = [0x8a5a36, 0x6d747a, 0xa56a3a, 0x565d63, 0xb8843e, 0x7a4a34];
        k.rock(Math.min(w, d) * 0.5, 0x5f4a34, 0, 0, 4, { sx: w / d, sz: 0.6 });
        for (let i = 0; i < 42; i++) {
            const a = rand() * 6.28;
            const q = Math.sqrt(rand());
            const x = Math.cos(a) * q * w * 0.44;
            const y = Math.sin(a) * q * d * 0.42;
            const z = (1 - q) * 44 + 6;
            const c = tones[Math.floor(rand() * tones.length)];
            const o = { rx: rand() * 3, ry: rand() * 3, rz: rand() * 3 };
            const pick = rand();
            if (pick < 0.5) k.box(8 + rand() * 24, 4 + rand() * 14, 3 + rand() * 5, c, x, y, z, o);
            else if (pick < 0.75) k.cyl(3, 3, 16 + rand() * 20, c, x, y, z, o);
            else k.ring(8 + rand() * 6, 2.6, c, x, y, z, { ...o, seg: 12 });
        }
    },

    carstack(k, g, w, d, rand) {
        const colors = [0x3f78b0, 0xb8443a, 0xc8a03a, 0x4a8a5a, 0x8a8f94];
        const n = d > 80 ? 3 : 2;
        for (let i = 0; i < n; i++) {
            const c = colors[Math.floor(rand() * colors.length)];
            k.at(0, 0, i * 21, () => {
                k.box(w - 10, d - 16, 12, c, 0, 0, 9).box(w * 0.46, d - 26, 9, 0x22303c, -4, 0, 18).box(w * 0.38, d - 28, 2, c, -4, 0, 23);
                k.box(w * 0.2, d - 20, 1.4, 0x6a4a34, w * 0.3, 0, 15.6).box(4, d - 14, 5, 0xaab4be, w / 2 - 5, 0, 7).box(4, d - 14, 5, 0xaab4be, -w / 2 + 5, 0, 7);
                if (i === 0) [-0.3, 0.3].forEach((x) => [-1, 1].forEach((s) => k.cyl(8, 8, 6, 0x14161a, x * w, s * (d / 2 - 8), 7, { rx: Math.PI / 2 })));
            }, { rz: (rand() - 0.5) * 0.22 });
        }
    },

    crusher(k, g, w, d) {
        k.box(w, d, 12, 0x3e4348, 0, 0, 6).box(w - 40, d - 30, 22, 0x6a7178, 0, 0, 22).box(w - 26, d - 16, 18, 0xf0a020, 0, 0, 66);
        for (let x = -w / 2 + 22; x < w / 2 - 10; x += 16) k.box(8, d - 14, 18.6, 0x1c1e21, x, 0, 66, { ry: 0.5 });
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, y]) => k.cyl(7, 7, 78, 0xc9d3da, x * (w / 2 - 12), y * (d / 2 - 12), 39).cyl(10, 10, 8, 0x3e4348, x * (w / 2 - 12), y * (d / 2 - 12), 78));
        k.cyl(14, 14, 20, 0x8f979e, 0, 0, 84);
        g.cyl(5, 5, 6, 0xff4a2a, w * 0.3, 0, 80);
    },

    office(k, g, w, d) {
        // Glass-topped block: walnut walls, gold trim, lit skylights
        k.box(w, d, 44, 0x6b2d40, 0, 0, 22).box(w + 4, d + 4, 5, 0xe0b040, 0, 0, 44).box(w - 14, d - 14, 4, 0x3a1826, 0, 0, 47);
        for (let x = -w / 2 + 40; x < w / 2; x += 56) {
            [-1, 1].forEach((s) => k.box(5, 3, 40, 0xe0b040, x, s * (d / 2 + 0.6), 21));
            g.box(30, 1, 18, 0xffd890, x + 28 > w / 2 ? x - 28 : x + 28, -d / 2 - 1.2, 24);
        }
        for (let y = -d / 2 + 40; y < d / 2; y += 56) [-1, 1].forEach((s) => k.box(3, 5, 40, 0xe0b040, s * (w / 2 + 0.6), y, 21));
        [-1, 0, 1].forEach((ix) => [-1, 1].forEach((iy) => {
            k.box(108, 118, 3, 0xe0b040, ix * w * 0.31, iy * d * 0.23, 49.6);
            g.box(48, 52, 1, 0x7a5f3c, ix * w * 0.31 - 26, iy * d * 0.23 - 28, 51.6).box(48, 52, 1, 0x8a6c44, ix * w * 0.31 + 26, iy * d * 0.23 - 28, 51.6);
            g.box(48, 52, 1, 0x8a6c44, ix * w * 0.31 - 26, iy * d * 0.23 + 28, 51.6).box(48, 52, 1, 0x7a5f3c, ix * w * 0.31 + 26, iy * d * 0.23 + 28, 51.6);
        }));
    },

    fountain(k, g, w) {
        const r = w / 2;
        k.cyl(r, r + 4, 18, 0xeee6d6, 0, 0, 9, { seg: 40 }).ring(r, 5, 0xe0b040, 0, 0, 18, { seg: 44 });
        g.cyl(r - 7, r - 7, 1, 0x2f8fae, 0, 0, 18.6, { seg: 40 });
        k.cyl(9, 15, 30, 0xeee6d6, 0, 0, 30).cyl(34, 14, 9, 0xeee6d6, 0, 0, 46, { seg: 28 }).ring(34, 2.4, 0xe0b040, 0, 0, 50, { seg: 32 });
        g.cyl(31, 31, 1, 0x49b4d0, 0, 0, 50.6, { seg: 28 });
        // A golden moneybag, naturally
        k.ball(15, 0xe8b838, 0, 0, 66, { sz: 1.1, seg: 18 }).cyl(8, 4, 9, 0xe8b838, 0, 0, 86).ring(5, 1.6, 0xfff0b8, 0, 0, 82);
        k.box(3, 2, 18, 0xfff0b8, 0, -15.4, 66);
    },

    statue(k, g, w) {
        k.box(w, w, 10, 0xeee6d6, 0, 0, 5).box(w - 14, w - 14, 22, 0xd8cebb, 0, 0, 20).box(w - 8, w - 8, 4, 0xe0b040, 0, 0, 33);
        const G = 0xe8b838;
        k.at(0, 0, 34, () => {
            k.cyl(7, 9, 22, G, 0, 0, 14, { sy: 1.3 }).ball(6.4, G, 0, 0, 31).cyl(5.4, 5.6, 10, G, 0, 0, 41).cyl(9, 9, 1.4, G, 0, 0, 36);
            k.cyl(2.8, 3, 17, G, 6, -10, 25, { ry: 0.9 }).cyl(3, 3, 1.4, 0xfff0b8, 15, -10, 31, { rx: Math.PI / 2 });
        }, { rz: -Math.PI / 2 });
    },

    desk(k, g, w, d) {
        k.box(w, d, 5, 0x7a4426, 0, 0, 31).box(w + 3, d + 3, 2, 0x4e2a16, 0, 0, 34);
        [-1, 1].forEach((s) => k.box(w * 0.24, d - 8, 29, 0x64361c, s * w * 0.36, 0, 14.5).box(w * 0.2, 1.4, 6, 0x8a522e, s * w * 0.36, -d / 2 + 3.4, 21).box(8, 2, 2, 0xe0b040, s * w * 0.36, -d / 2 + 2.6, 21));
        k.box(30, 4, 20, 0x23272d, 0, 8, 46).box(6, 6, 8, 0x23272d, 0, 9, 38);
        g.box(26, 1, 16, 0x4aa8d8, 0, 5.6, 46);
        k.box(18, 13, 1.6, 0xf4f1ea, -w * 0.3, -6, 35.6, { rz: 0.2 }).cyl(4, 3, 9, 0xe0b040, w * 0.32, 4, 40);
        k.box(26, 24, 5, 0x8a1a3a, 0, d / 2 + 10, 16).box(26, 5, 30, 0x8a1a3a, 0, d / 2 + 22, 30);
    },

    safe(k, g, w) {
        k.box(w, w - 4, 52, 0x4b5560, 0, 0, 27).box(w - 10, 3, 42, 0x66727e, 0, -w / 2 + 1, 27).cyl(9, 9, 4, 0xc9d3da, 6, -w / 2 - 1.6, 28, { rx: Math.PI / 2, seg: 20 });
        [0, 1.05, 2.1].forEach((a) => k.box(22, 2, 2.4, 0xe0b040, 6, -w / 2 - 4, 28, { ry: a }));
        k.box(26, 13, 7, 0xf0c040, -6, 0, 57).box(26, 13, 7, 0xe0a92c, 8, 4, 64, { rz: 0.4 });
        g.box(4, 1, 4, 0x6aff7a, -18, -w / 2 - 0.8, 42);
    }
};

/** Icons on a 48 x 48 grid. */
const RR_ICONS = {
    rivetGun: '<path d="M6 16h26v11H20l-3 13H8l3-13H6z" fill="#ffb02e"/><path d="M32 18h10v7H32z" fill="#c9d3da"/><circle cx="44" cy="21.500" r="3" fill="#ff6a20"/>',
    arcWelder: '<path d="M4 36l16-16 6 6-16 16z" fill="#8b98a5"/><path d="M27 4l-5 14h7l-6 13 18-18h-8l5-9z" fill="#5fe4ff"/><circle cx="25" cy="22" r="4" fill="#fff"/>',
    nailburst: '<g stroke="#ffe08a" stroke-width="4" stroke-linecap="round"><path d="M8 24h32M10 18l28-11M10 30l28 11"/></g><path d="M4 16h9v16H4z" fill="#ff7a2a"/>',
    pneumaticSpike: '<path d="M4 20h24v8H4z" fill="#7f8d9a"/><path d="M28 14l17 10-17 10z" fill="#bdf4ff"/><path d="M8 16h5v16H8zM18 16h5v16h-5z" fill="#ffb02e"/>',
    orbitWrenches: '<circle cx="24" cy="24" r="16" fill="none" stroke="#5a6672" stroke-width="2" stroke-dasharray="5 5"/><g id="w"><path d="M20 2h8v5l-2 3v8h-4v-8l-2-3z" fill="#dbe3ea"/></g><path d="M28 46h-8v-5l2-3v-8h4v8l2 3z" fill="#dbe3ea"/><circle cx="24" cy="24" r="4" fill="#ffb02e"/>',
    forgeHammer: '<path d="M10 6h28v14H10z" fill="#aab6c1"/><path d="M10 6h7v14h-7z" fill="#dbe3ea"/><path d="M21 20h6v18h-6z" fill="#a0652f"/><path d="M6 42h36" stroke="#ff7a2a" stroke-width="4" stroke-linecap="round"/>',
    scrapSaw: '<path d="M24 3l4 6 7-3 1 8 8 1-3 7 6 4-6 4 3 7-8 1-1 8-7-3-4 6-4-6-7 3-1-8-8-1 3-7-6-4 6-4-3-7 8-1 1-8 7 3z" fill="#cfd8e0"/><circle cx="24" cy="26" r="7" fill="#e8622a"/><circle cx="24" cy="26" r="2.500" fill="#222"/>',
    greaseBomb: '<ellipse cx="24" cy="39" rx="21" ry="7" fill="#4a3a1a"/><circle cx="24" cy="24" r="14" fill="#6b5526"/><circle cx="19" cy="19" r="4" fill="#c7a95a"/><path d="M27 10l4-7" stroke="#dbe3ea" stroke-width="3"/><circle cx="32" cy="3" r="3" fill="#ff7a2a"/>',
    railRiveter: '<path d="M3 17h26v14H3z" fill="#4d6a88"/><path d="M29 20h16v3H29zM29 26h16v3H29z" fill="#cfe2f4"/><path d="M8 21h15v6H8z" fill="#6affd0"/>',
    moveSpeed: '<path d="M14 6h13v20l15 6v8H12z" fill="#c07a3a"/><path d="M12 38h31v5H12z" fill="#2b2118"/><path d="M30 28l12 5v5H30z" fill="#d5dde4"/><path d="M2 14h8M0 22h8M3 30h7" stroke="#ffe08a" stroke-width="3"/>',
    maxHp: '<path d="M7 30a17 17 0 0134 0z" fill="#ffc21a"/><path d="M3 30h42v6H3z" fill="#ffa61a"/><path d="M20 12h8v18h-8z" fill="#ffe28a"/>',
    pickupRadius: '<path d="M8 8h10v18a6 6 0 0012 0V8h10v18a16 16 0 01-32 0z" fill="#e23b3b"/><path d="M8 8h10v8H8zM30 8h10v8H30z" fill="#eef2f5"/>',
    armor: '<path d="M24 3l18 6v14c0 11-8 18-18 22C14 41 6 34 6 23V9z" fill="#7f93a8"/><path d="M24 9l12 4v10c0 8-5 12-12 15z" fill="#b8c8d8"/>',
    damage: '<path d="M24 3c4 9 14 12 14 25a14 14 0 01-28 0c0-7 4-9 6-14 3 3 4 5 4 8 4-4 5-11 4-19z" fill="#ff6a1f"/><path d="M24 24c2 5 7 6 7 12a7 7 0 01-14 0c0-5 5-7 7-12z" fill="#ffe07a"/>',
    fireRate: '<path d="M6 10l14 14L6 38zM20 10l14 14-14 14zM34 10l12 14-12 14z" fill="#ffb02e"/>',
    range: '<circle cx="24" cy="24" r="17" fill="none" stroke="#7be0ff" stroke-width="4"/><circle cx="24" cy="24" r="5" fill="#ff5b4a"/><path d="M24 1v12M24 35v12M1 24h12M35 24h12" stroke="#7be0ff" stroke-width="4"/>',
    xpGain: '<path d="M24 3l15 21-15 21L9 24z" fill="#37e08a"/><path d="M24 3l15 21H9z" fill="#a5ffd0"/><path d="M36 34v12M30 40h12" stroke="#fff" stroke-width="4"/>',
    crit: '<path d="M24 24c-14-2-16-16-6-17 5 0 6 5 6 8 0-3 1-8 6-8 10 1 8 15-6 17zM24 24c-2 14-16 16-17 6 0-5 5-6 8-6-3 0-8-1-8-6M24 24c2 14 16 16 17 6 0-5-5-6-8-6" fill="#48d060"/><path d="M24 24l6 21" stroke="#2f9a44" stroke-width="4"/>',
    repair: '<path d="M5 14h38v27H5z" fill="#eef2f5"/><path d="M17 7h14v7h-4v-3h-6v3h-4z" fill="#9aa8b4"/><path d="M20 19h8v5h5v8h-5v5h-8v-5h-5v-8h5z" fill="#e8344a"/>',
    projectileSpeed: '<path d="M16 17h22l8 7-8 7H16z" fill="#ffc21a"/><path d="M2 17h10M5 24h8M2 31h10" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
    pulseShield: '<circle cx="24" cy="24" r="20" fill="rgba(90,200,255,.3)" stroke="#6fd8ff" stroke-width="4"/><path d="M24 11l10 4v9c0 6-4 10-10 13-6-3-10-7-10-13v-9z" fill="#dff6ff"/>',
    dash: '<path d="M18 5h10v18l12 5v7H16z" fill="#7be03a"/><path d="M17 37c0 5-3 7-5 9-2-2-5-4-5-9zM30 37c0 5-3 7-5 9-2-2-5-4-5-9z" fill="#ff9a2a"/>',
    thorns: '<path d="M24 1l5 13 12-7-5 13 11 4-11 4 5 13-12-7-5 13-5-13-12 7 5-13L1 24l11-4L7 7l12 7z" fill="#c4ced8"/><circle cx="24" cy="24" r="8" fill="#b0462a"/>',
    chainKill: '<circle cx="9" cy="36" r="6" fill="#5fe4ff"/><circle cx="39" cy="38" r="6" fill="#5fe4ff"/><circle cx="26" cy="9" r="6" fill="#5fe4ff"/><path d="M11 32l5-8 4 3 5-13M29 13l1 9 4-1 4 13" fill="none" stroke="#fff" stroke-width="3"/>',
    berserk: '<circle cx="24" cy="26" r="18" fill="#e8344a"/><path d="M12 17l10 6M36 17l-10 6" stroke="#300" stroke-width="4"/><circle cx="17" cy="26" r="3" fill="#fff"/><circle cx="31" cy="26" r="3" fill="#fff"/><path d="M14 36h20v-4H14z" fill="#fff"/><path d="M10 9L6 1M38 9l4-8" stroke="#ffb02e" stroke-width="5"/>',
    magnetPulse: '<path d="M14 12h7v14a3 3 0 006 0V12h7v14a10 10 0 01-20 0z" fill="#e23b3b"/><path d="M4 20a21 21 0 0040 0M1 10a24 24 0 005 26M47 10a24 24 0 01-5 26" fill="none" stroke="#b8ff5a" stroke-width="3"/>',
    ricochet: '<path d="M43 3v42" stroke="#8b98a5" stroke-width="6"/><path d="M4 8l33 16L8 40" fill="none" stroke="#ffb02e" stroke-width="4"/><path d="M4 42l12-7 1 9z" fill="#ffb02e"/>',
    overclock: '<circle cx="24" cy="27" r="17" fill="#2a323a" stroke="#ff8a3a" stroke-width="4"/><path d="M24 27l9-10" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M19 3h10v6H19z" fill="#ff8a3a"/>'
};

const rrIcon = (id) => `<svg viewBox="0 0 48 48">${RR_ICONS[id] || ''}</svg>`;

/** Short numeric effect shown on upgrade cards instead of a sentence. */
const RR_EFFECT = {
    moveSpeed: '+12%', maxHp: '+1', pickupRadius: '+30%', armor: '+1', damage: '+15%', fireRate: '+12%', range: '+15%',
    xpGain: '+20%', crit: '+8%', repair: '+8%', projectileSpeed: '+15%', pulseShield: '', dash: 'SHIFT', thorns: '',
    chainKill: '', berserk: '', magnetPulse: '', ricochet: '', overclock: ''
};
