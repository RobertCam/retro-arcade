/**
 * Rivet Rage sectors. Each is a world larger than the 800 x 600 view with its
 * own shape, scenery and floor hazard. Units are pixels, Y down.
 *
 * solids   rectangles that block movement and shots ({ kind } picks the model)
 * belts    conveyors that carry anything standing on them (vx, vy per frame)
 * molten   burning channels: hurt workers and goons alike
 * vents    steam jets on a timer
 * barrels  explode when shot
 * caches   supply crates worth walking to
 * lift     the way to the next sector, opens after three waves
 */
const RR_SECTORS = (() => {
    const row = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
    return [
        {
            name: 'LOADING YARD', w: 1900, h: 1400, start: [950, 760], lift: [1740, 170],
            palette: { floor: '#6d7680', line: '#f2c230', wall: 0x4d5a68, trim: 0xf2c230, fog: 0x1c242c, key: 0xfff0d8, ambient: 0xaec4dc },
            floor: 'concrete',
            solids: [
                ...[[260, 220, 0xc4472f], [260, 330, 0x2f6fb0], [520, 220, 0x3d8a55], [1280, 240, 0xd98a24], [1280, 350, 0xc4472f],
                    [300, 1060, 0x2f6fb0], [560, 1130, 0xd98a24], [1240, 1080, 0x3d8a55], [1500, 1080, 0x2f6fb0], [1500, 1190, 0xc4472f]]
                    .map(([x, y, tint]) => ({ x, y, w: 210, h: 84, kind: 'container', tint })),
                { x: 820, y: 120, w: 260, h: 96, kind: 'truck' },
                { x: 120, y: 640, w: 96, h: 240, kind: 'truck' },
                ...[[640, 560], [706, 560], [640, 626], [1190, 700], [1256, 700], [1256, 766], [880, 1010], [946, 1010], [1600, 640], [1600, 706]]
                    .map(([x, y]) => ({ x, y, w: 58, h: 58, kind: 'crate' }))
            ],
            barrels: [[760, 640], [1160, 640], [500, 900], [1420, 560], [420, 520], [1100, 1180], [1700, 420]],
            caches: [[160, 160], [1740, 1260], [140, 1240], [940, 320]]
        },
        {
            name: 'ASSEMBLY LINE', w: 2300, h: 1240, start: [1150, 620], lift: [140, 1090],
            palette: { floor: '#4c6170', line: '#5fd4ff', wall: 0x33566b, trim: 0x5fd4ff, fog: 0x0f1e28, key: 0xe4f4ff, ambient: 0x9cc4dc },
            floor: 'plate',
            belts: [
                { x: 200, y: 250, w: 1900, h: 84, vx: 1.15, vy: 0 },
                { x: 200, y: 900, w: 1900, h: 84, vx: -1.15, vy: 0 },
                { x: 1108, y: 334, w: 84, h: 180, vx: 0, vy: 0.9 },
                { x: 1108, y: 720, w: 84, h: 180, vx: 0, vy: 0.9 }
            ],
            solids: [
                ...row(5, (i) => ({ x: 330 + i * 400, y: 138, w: 130, h: 84, kind: 'press' })),
                ...row(5, (i) => ({ x: 260 + i * 400, y: 1010, w: 130, h: 84, kind: 'press' })),
                ...[[420, 520], [420, 660], [780, 590], [1430, 590], [1790, 520], [1790, 660]].map(([x, y]) => ({ x, y, w: 92, h: 60, kind: 'robot' })),
                { x: 600, y: 400, w: 60, h: 60, kind: 'crate' }, { x: 1640, y: 780, w: 60, h: 60, kind: 'crate' },
                { x: 1600, y: 400, w: 60, h: 60, kind: 'crate' }, { x: 640, y: 780, w: 60, h: 60, kind: 'crate' }
            ],
            barrels: [[560, 610], [960, 480], [1340, 760], [2020, 610], [240, 610]],
            caches: [[2140, 150], [2160, 1090], [150, 150], [1150, 150]]
        },
        {
            name: 'FOUNDRY', w: 1900, h: 1500, start: [950, 750], lift: [950, 150],
            palette: { floor: '#5a4640', line: '#ff8a2a', wall: 0x54342a, trim: 0xff7a22, fog: 0x1e0d08, key: 0xffc89a, ambient: 0xc09080 },
            floor: 'brick',
            molten: [
                { x: 180, y: 440, w: 560, h: 92 }, { x: 1160, y: 440, w: 560, h: 92 },
                { x: 180, y: 980, w: 560, h: 92 }, { x: 1160, y: 980, w: 560, h: 92 },
                { x: 648, y: 532, w: 92, h: 130 }, { x: 1160, y: 850, w: 92, h: 130 }
            ],
            solids: [
                { x: 240, y: 160, w: 170, h: 150, kind: 'furnace' }, { x: 1490, y: 160, w: 170, h: 150, kind: 'furnace' },
                { x: 240, y: 1210, w: 170, h: 150, kind: 'furnace' }, { x: 1490, y: 1210, w: 170, h: 150, kind: 'furnace' },
                { x: 560, y: 220, w: 110, h: 70, kind: 'ingots' }, { x: 1230, y: 220, w: 110, h: 70, kind: 'ingots' },
                { x: 560, y: 1240, w: 110, h: 70, kind: 'ingots' }, { x: 1230, y: 1240, w: 110, h: 70, kind: 'ingots' },
                { x: 330, y: 710, w: 86, h: 86, kind: 'crucible' }, { x: 1484, y: 710, w: 86, h: 86, kind: 'crucible' },
                { x: 906, y: 440, w: 88, h: 60, kind: 'ingots' }, { x: 906, y: 1010, w: 88, h: 60, kind: 'ingots' }
            ],
            barrels: [[820, 330], [1080, 1180], [160, 750], [1740, 750]],
            caches: [[150, 160], [1750, 1350], [150, 1350], [1750, 160]]
        },
        {
            name: 'BOILER MAZE', w: 1900, h: 1400, start: [950, 700], lift: [1760, 1260],
            palette: { floor: '#4d5560', line: '#b78cff', wall: 0x443a62, trim: 0xb78cff, fog: 0x120e20, key: 0xe0d4ff, ambient: 0xa898d0 },
            floor: 'grate',
            solids: [
                { x: 240, y: 250, w: 480, h: 54, kind: 'pipes' }, { x: 1180, y: 250, w: 480, h: 54, kind: 'pipes' },
                { x: 240, y: 1096, w: 480, h: 54, kind: 'pipes' }, { x: 1180, y: 1096, w: 480, h: 54, kind: 'pipes' },
                { x: 240, y: 304, w: 54, h: 280, kind: 'pipes' }, { x: 1606, y: 304, w: 54, h: 280, kind: 'pipes' },
                { x: 240, y: 816, w: 54, h: 280, kind: 'pipes' }, { x: 1606, y: 816, w: 54, h: 280, kind: 'pipes' },
                { x: 460, y: 460, w: 54, h: 480, kind: 'pipes' }, { x: 1386, y: 460, w: 54, h: 480, kind: 'pipes' },
                { x: 680, y: 460, w: 200, h: 54, kind: 'pipes' }, { x: 1020, y: 886, w: 200, h: 54, kind: 'pipes' },
                { x: 860, y: 110, w: 180, h: 150, kind: 'boiler' }, { x: 860, y: 1140, w: 180, h: 150, kind: 'boiler' },
                { x: 680, y: 780, w: 120, h: 120, kind: 'boiler' }, { x: 1100, y: 500, w: 120, h: 120, kind: 'boiler' }
            ],
            vents: [[380, 420], [380, 980], [1520, 420], [1520, 980], [950, 400], [950, 1010], [600, 700], [1300, 700]].map(([x, y], i) => ({ x, y, r: 52, phase: i * 700 })),
            barrels: [[360, 700], [1540, 700], [780, 340], [1120, 1040]],
            caches: [[130, 130], [1770, 130], [130, 1270], [360, 360]]
        },
        {
            name: 'SCRAPYARD', w: 2000, h: 1600, start: [1000, 860], lift: [1000, 160], round: true,
            palette: { floor: '#7c6a50', line: '#e8b04a', wall: 0x6a5236, trim: 0xe8b04a, fog: 0x231a10, key: 0xffe0b0, ambient: 0xc8b494 },
            floor: 'dirt',
            solids: [
                ...row(8, (i) => {
                    const a = (i / 8) * Math.PI * 2 + 0.2;
                    return { x: Math.round(1000 + Math.cos(a) * 560 - 75), y: Math.round(800 + Math.sin(a) * 440 - 55), w: 150, h: 110, kind: i % 2 ? 'scrap' : 'carstack' };
                }),
                { x: 920, y: 560, w: 160, h: 130, kind: 'crusher' },
                { x: 640, y: 780, w: 96, h: 64, kind: 'carstack' }, { x: 1270, y: 780, w: 96, h: 64, kind: 'carstack' },
                { x: 960, y: 1130, w: 90, h: 80, kind: 'scrap' }
            ],
            barrels: [[800, 640], [1200, 640], [800, 1010], [1200, 1010], [480, 800], [1520, 800], [1000, 1360], [700, 420], [1300, 420]],
            caches: [[260, 800], [1740, 800], [600, 1340], [1400, 1340]]
        },
        {
            name: 'EXECUTIVE SUITE', w: 1900, h: 1700, start: [950, 1050], lift: [950, 130],
            palette: { floor: '#d9d2c4', line: '#e0b040', wall: 0x5a2238, trim: 0xe8bc50, fog: 0x1c0c14, key: 0xfff2dc, ambient: 0xd8c4cc },
            floor: 'marble',
            solids: [
                { x: 60, y: 60, w: 480, h: 380, kind: 'office' }, { x: 1360, y: 60, w: 480, h: 380, kind: 'office' },
                { x: 60, y: 1260, w: 480, h: 380, kind: 'office' }, { x: 1360, y: 1260, w: 480, h: 380, kind: 'office' },
                { x: 860, y: 760, w: 180, h: 180, kind: 'fountain' },
                { x: 680, y: 300, w: 70, h: 70, kind: 'statue' }, { x: 1150, y: 300, w: 70, h: 70, kind: 'statue' },
                { x: 680, y: 1330, w: 70, h: 70, kind: 'statue' }, { x: 1150, y: 1330, w: 70, h: 70, kind: 'statue' },
                { x: 300, y: 660, w: 170, h: 74, kind: 'desk' }, { x: 300, y: 970, w: 170, h: 74, kind: 'desk' },
                { x: 1430, y: 660, w: 170, h: 74, kind: 'desk' }, { x: 1430, y: 970, w: 170, h: 74, kind: 'desk' },
                { x: 640, y: 820, w: 60, h: 60, kind: 'safe' }, { x: 1200, y: 820, w: 60, h: 60, kind: 'safe' }
            ],
            barrels: [[560, 600], [1340, 600], [560, 1100], [1340, 1100]],
            caches: [[140, 850], [1760, 850], [950, 1560], [950, 480]]
        }
    ];
})();
