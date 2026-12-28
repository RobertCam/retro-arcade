/**
 * Mini Golf course — 18 hand-built holes in canvas pixels (800 x 600, Y down).
 *
 * outline   closed polygon: the shape of the green, walled all round
 * inner     open wall polylines inside the green
 * islands   closed solid polygons inside the green
 * Everything else is described in minigolf-physics.js. Pars and solvability are
 * checked by scripts/validate-minigolf.js.
 */
(function (root) {
    const PI = Math.PI;

    /** Points along an arc; angles in degrees, clockwise on screen. */
    function arc(cx, cy, r, from, to, steps) {
        const pts = [];
        for (let i = 0; i <= steps; i++) {
            const a = ((from + ((to - from) * i) / steps) * PI) / 180;
            pts.push([Math.round((cx + Math.cos(a) * r) * 10) / 10, Math.round((cy + Math.sin(a) * r) * 10) / 10]);
        }
        return pts;
    }

    const rect = (x1, y1, x2, y2) => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];

    const HOLES = [
        {
            name: 'The Dogleg', theme: 'wood', par: 2,
            outline: [[80, 380], [560, 380], [560, 80], [710, 80], [710, 440], [630, 520], [80, 520]],
            start: [130, 450], cup: [636, 128],
            sand: [{ x: 592, y: 250, r: 26 }],
            bumpers: [{ x: 664, y: 214, r: 13 }]
        },
        {
            name: 'Windmill Lane', theme: 'brick', par: 2,
            outline: rect(80, 200, 720, 400),
            start: [130, 340], cup: [660, 262],
            inner: [[[400, 200], [400, 266]], [[400, 336], [400, 400]]],
            spinners: [{ x: 400, y: 206, len: 112, arms: 4, speed: 0.022, look: 'windmill' }],
            sand: [{ x: 560, y: 356, r: 28 }]
        },
        {
            name: 'Island Green', theme: 'stone', par: 3,
            outline: [[80, 200], [200, 90], [620, 90], [720, 190], [720, 410], [620, 510], [200, 510], [80, 400]],
            start: [150, 400], cup: [548, 300],
            water: [{ x: 540, y: 300, r: 136, inner: 66 }],
            bridges: [{ x: 440, y: 300, w: 96, h: 46 }],
            bumpers: [{ x: 300, y: 344, r: 14 }],
            sand: [{ x: 250, y: 180, r: 34 }]
        },
        {
            name: 'Pipe Dream', theme: 'wood', par: 3,
            outline: rect(80, 80, 720, 520),
            start: [130, 470], cup: [150, 136],
            inner: [[[80, 300], [720, 300]], [[540, 400], [540, 520]]],
            pipes: [
                { x: 640, y: 464, r: 15, outX: 672, outY: 140, outAngle: PI, color: 0x3ddc84, minSpeed: 6, maxSpeed: 10 },
                { x: 400, y: 356, r: 15, outX: 400, outY: 262, outAngle: -PI / 2, color: 0xffb02e },
                { x: 180, y: 356, r: 15, outX: 660, outY: 250, outAngle: PI, color: 0xff5470 }
            ],
            sand: [{ x: 400, y: 190, r: 38 }],
            bumpers: [{ x: 262, y: 176, r: 13 }, { x: 540, y: 120, r: 12 }]
        },
        {
            name: 'Switchback', theme: 'brick', par: 4,
            outline: [[80, 80], [660, 80], [720, 140], [720, 520], [140, 520], [80, 460]],
            start: [670, 456], cup: [130, 150],
            inner: [[[200, 374], [720, 374]], [[80, 226], [600, 226]], [[80, 290], [130, 226]], [[720, 310], [666, 374]]],
            slopes: [{ x: 400, y: 300, w: 220, h: 134, ax: -0.05, ay: 0 }],
            sand: [{ x: 330, y: 178, r: 28 }],
            sliders: [{ x1: 400, y1: 430, x2: 400, y2: 466, w: 26, h: 50, period: 170 }]
        },
        {
            name: 'Bumper Alley', theme: 'candy', par: 3,
            outline: [[80, 210], [250, 90], [560, 90], [720, 220], [720, 380], [560, 510], [250, 510], [80, 390]],
            start: [130, 300], cup: [664, 300],
            bumpers: [
                { x: 290, y: 300, r: 17 }, { x: 370, y: 215, r: 17 }, { x: 370, y: 385, r: 17 },
                { x: 450, y: 300, r: 17 }, { x: 450, y: 145, r: 17 }, { x: 450, y: 455, r: 17 },
                { x: 540, y: 225, r: 17 }, { x: 540, y: 375, r: 17 }, { x: 604, y: 300, r: 15 }
            ]
        },
        {
            name: 'Volcano', theme: 'lava', par: 3,
            outline: [[80, 420], [80, 520], [360, 520], ...arc(510, 300, 210, 135, -180, 26).slice(1), [300, 420]],
            start: [128, 470], cup: [510, 300],
            mounds: [{ x: 510, y: 300, r: 118, flat: 27, force: 0.085 }],
            bumpers: [{ x: 385, y: 180, r: 13 }, { x: 640, y: 420, r: 13 }]
        },
        {
            name: 'Causeway', theme: 'stone', par: 3,
            outline: rect(80, 160, 720, 440),
            start: [130, 390], cup: [666, 208],
            water: [{ x: 400, y: 208, w: 250, h: 96 }, { x: 400, y: 392, w: 250, h: 96 }],
            sliders: [
                { x1: 340, y1: 272, x2: 340, y2: 328, w: 22, h: 40, period: 140 },
                { x1: 460, y1: 328, x2: 460, y2: 272, w: 22, h: 40, period: 140 }
            ],
            inner: [[[600, 160], [600, 262]]]
        },
        {
            name: 'Clockwork', theme: 'brass', par: 3,
            outline: arc(400, 300, 236, 0, 345, 23),
            start: [400, 486], cup: [400, 116],
            spinners: [{ x: 400, y: 300, len: 128, arms: 3, speed: 0.017, look: 'gear' }],
            inner: [[[312, 186], [400, 150], [488, 186]]],
            bumpers: [{ x: 330, y: 118, r: 11 }],
            sand: [{ x: 236, y: 300, r: 30 }, { x: 564, y: 300, r: 30 }]
        },
        {
            name: 'The Horseshoe', theme: 'wood', par: 3,
            outline: [[510, 530], [510, 290], ...arc(400, 290, 110, 0, -180, 12).slice(1), [290, 530], [180, 530], [180, 290],
                ...arc(400, 290, 220, 180, 360, 24).slice(1), [620, 530]],
            start: [565, 484], cup: [235, 480],
            boosts: [{ x: 565, y: 380, w: 60, h: 46, angle: -PI / 2, power: 9 }],
            sand: [{ x: 262, y: 360, r: 27 }],
            bumpers: [{ x: 206, y: 412, r: 11 }]
        },
        {
            name: 'Stepping Stones', theme: 'stone', par: 4,
            outline: rect(80, 100, 720, 500),
            start: [130, 300], cup: [664, 440],
            water: [{ x: 280, y: 300, w: 104, h: 400 }, { x: 510, y: 300, w: 104, h: 400 }],
            bridges: [{ x: 280, y: 410, w: 112, h: 58 }, { x: 510, y: 190, w: 112, h: 58 }],
            bumpers: [{ x: 395, y: 300, r: 16 }],
            sand: [{ x: 640, y: 290, r: 34 }]
        },
        {
            name: 'Down the Drain', theme: 'candy', par: 3,
            outline: rect(80, 80, 720, 520),
            start: [130, 470], cup: [662, 136],
            inner: [[[450, 80], [450, 520]], [[586, 80], [586, 370]]],
            mounds: [{ x: 270, y: 290, r: 160, flat: 6, force: -0.055 }],
            pipes: [
                { x: 270, y: 290, r: 15, outX: 518, outY: 136, outAngle: PI / 2, color: 0x4cc9f0, minSpeed: 4, maxSpeed: 6 },
                { x: 408, y: 122, r: 15, outX: 654, outY: 470, outAngle: -PI / 2, color: 0xffd166, minSpeed: 6, maxSpeed: 8 }
            ],
            sand: [{ x: 518, y: 300, r: 26 }],
            bumpers: [{ x: 654, y: 268, r: 14 }]
        },
        {
            name: 'Castle Gate', theme: 'castle', par: 4,
            outline: rect(80, 90, 720, 510),
            start: [130, 440], cup: [664, 150],
            inner: [[[460, 90], [460, 258]], [[460, 342], [460, 510]], [[580, 90], [580, 330]]],
            water: [{ x: 402, y: 300, w: 56, h: 420 }],
            bridges: [{ x: 402, y: 300, w: 70, h: 64 }],
            sliders: [{ x1: 460, y1: 258, x2: 460, y2: 300, w: 18, h: 70, period: 200, look: 'gate' }],
            bumpers: [{ x: 460, y: 258, r: 13, dead: true }, { x: 460, y: 342, r: 13, dead: true }],
            sand: [{ x: 648, y: 400, r: 34 }]
        },
        {
            name: 'Side Hill', theme: 'wood', par: 3,
            outline: [[80, 120], [720, 120], [720, 490], [80, 490]],
            start: [130, 400], cup: [664, 380],
            slopes: [{ x: 400, y: 280, w: 400, h: 320, ax: 0, ay: 0.075 }],
            water: [{ x: 400, y: 464, w: 400, h: 52 }],
            bumpers: [{ x: 330, y: 250, r: 15 }, { x: 480, y: 330, r: 15 }],
            inner: [[[600, 490], [600, 410]]]
        },
        {
            name: 'Rush Hour', theme: 'road', par: 3,
            outline: rect(170, 60, 630, 540),
            start: [400, 498], cup: [400, 104],
            sliders: [
                { x1: 258, y1: 412, x2: 542, y2: 412, w: 118, h: 34, period: 210, look: 'truck' },
                { x1: 560, y1: 322, x2: 240, y2: 322, w: 84, h: 34, period: 150, look: 'car' },
                { x1: 270, y1: 232, x2: 530, y2: 232, w: 142, h: 34, period: 250, look: 'truck' }
            ],
            bumpers: [{ x: 330, y: 150, r: 12 }, { x: 470, y: 150, r: 12 }, { x: 400, y: 158, r: 10 }]
        },
        {
            name: 'Speedway', theme: 'road', par: 3,
            outline: [[80, 150], [150, 80], [650, 80], [720, 150], [720, 450], [650, 520], [150, 520], [80, 450]],
            start: [136, 420], cup: [146, 200],
            islands: [[[240, 220], [270, 190], [560, 190], [590, 220], [590, 380], [560, 410], [270, 410], [240, 380]]],
            inner: [[[80, 310], [240, 310]]],
            boosts: [
                { x: 420, y: 466, w: 70, h: 84, angle: 0, power: 10 },
                { x: 656, y: 300, w: 104, h: 60, angle: -PI / 2, power: 9 }
            ],
            sand: [{ x: 420, y: 112, r: 26 }],
            bumpers: [{ x: 214, y: 150, r: 12 }]
        },
        {
            name: 'The Guardian', theme: 'castle', par: 4,
            outline: [[80, 180], [200, 60], [600, 60], [720, 180], [720, 420], [600, 540], [200, 540], [80, 420]],
            start: [150, 420], cup: [400, 300],
            water: [{ x: 400, y: 300, r: 168, inner: 98 }],
            bridges: [{ x: 400, y: 168, w: 50, h: 96 }, { x: 533, y: 300, w: 96, h: 50 }],
            spinners: [{ x: 400, y: 300, len: 84, inner: 34, arms: 2, speed: 0.026, look: 'sword' }],
            bumpers: [{ x: 250, y: 130, r: 14 }, { x: 620, y: 420, r: 14 }]
        },
        {
            name: 'Grand Finale', theme: 'lava', par: 5,
            outline: rect(70, 70, 730, 530),
            start: [120, 480], cup: [636, 158],
            inner: [[[500, 70], [500, 530]], [[70, 330], [180, 330]], [[262, 330], [500, 330]]],
            spinners: [{ x: 221, y: 252, len: 74, arms: 4, speed: 0.024, look: 'windmill' }],
            bumpers: [{ x: 346, y: 452, r: 15 }, { x: 350, y: 160, r: 14 }, { x: 420, y: 236, r: 14 }],
            pipes: [
                { x: 452, y: 118, r: 15, outX: 556, outY: 488, outAngle: 0, color: 0xff7b00, minSpeed: 4, maxSpeed: 6 },
                { x: 452, y: 482, r: 15, outX: 118, outY: 118, outAngle: PI / 4, color: 0x9b5de5 }
            ],
            sliders: [{ x1: 552, y1: 350, x2: 678, y2: 350, w: 84, h: 22, period: 190 }],
            mounds: [{ x: 636, y: 158, r: 72, flat: 25, force: 0.06 }],
            sand: [{ x: 540, y: 270, r: 24 }]
        }
    ];

    function closedSegments(poly) {
        return poly.map((p, i) => {
            const q = poly[(i + 1) % poly.length];
            return [p[0], p[1], q[0], q[1]];
        });
    }

    function buildMinigolfHole(index) {
        const def = HOLES[index];
        const walls = closedSegments(def.outline);
        (def.islands || []).forEach((poly) => walls.push(...closedSegments(poly)));
        (def.inner || []).forEach((line) => {
            for (let i = 0; i < line.length - 1; i++) {
                walls.push([line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]]);
            }
        });
        const copy = (list) => (list || []).map((o) => ({ ...o }));
        return {
            name: def.name,
            theme: def.theme,
            par: def.par,
            outline: def.outline,
            islands: def.islands || [],
            innerWalls: def.inner || [],
            walls,
            startX: def.start[0], startY: def.start[1],
            holeX: def.cup[0], holeY: def.cup[1],
            sand: copy(def.sand), water: copy(def.water), bridges: copy(def.bridges),
            slopes: copy(def.slopes), mounds: copy(def.mounds), boosts: copy(def.boosts),
            pipes: copy(def.pipes), bumpers: copy(def.bumpers),
            sliders: copy(def.sliders), spinners: copy(def.spinners)
        };
    }

    const api = { buildMinigolfHole, MINIGOLF_HOLE_COUNT: HOLES.length };
    Object.assign(root, api);
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
