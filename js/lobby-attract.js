// Attract-mode demos for the lobby cabinets. Each one draws a 160x120 frame at time t (seconds).

const ATTRACT_W = 160;
const ATTRACT_H = 120;

const AttractDemos = (() => {
    const W = ATTRACT_W;
    const H = ATTRACT_H;
    const TAU = Math.PI * 2;

    const fill = (g, color, x, y, w, h) => {
        g.fillStyle = color;
        g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    const disc = (g, color, x, y, r) => {
        g.fillStyle = color;
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
    };
    // Bounces a value back and forth between lo and hi.
    const bounce = (v, lo, hi) => {
        const span = hi - lo;
        const m = ((v % (span * 2)) + span * 2) % (span * 2);
        return lo + (m < span ? m : span * 2 - m);
    };
    const hash = (n) => {
        const s = Math.sin(n * 127.1) * 43758.5453;
        return s - Math.floor(s);
    };
    const sprite = (g, rows, color, x, y, size = 1) => {
        g.fillStyle = color;
        rows.forEach((row, j) => {
            for (let i = 0; i < row.length; i++) {
                if (row[i] === '#') g.fillRect(Math.round(x) + i * size, Math.round(y) + j * size, size, size);
            }
        });
    };

    const INVADER = [
        ['..#..#..', '.######.', '##.##.##', '########', '.#.##.#.', '#......#'],
        ['..#..#..', '.######.', '##.##.##', '########', '..#..#..', '.#....#.']
    ];
    const SHIP = ['....#....', '...###...', '...###...', '.#######.', '#########', '##.###.##'];
    const PERSON = ['.###.', '.###.', '..#..', '#####', '..#..', '.#.#.', '.#.#.'];
    const CAT = ['#...#', '#####', '#.#.#', '#####', '.###.'];

    return {
        breakout(g, t) {
            fill(g, '#070420', 0, 0, W, H);
            const colors = ['#ff2e88', '#ff7a2e', '#ffd32e', '#2effa0', '#2eb8ff'];
            const bx = bounce(t * 71, 5, W - 5);
            const by = bounce(t * 58, 46, H - 14);
            for (let r = 0; r < 5; r++) {
                for (let c = 0; c < 10; c++) {
                    if (hash(r * 31 + c * 7 + Math.floor(t / 7)) < 0.22) continue;
                    fill(g, colors[r], 5 + c * 15, 10 + r * 7, 13, 5);
                }
            }
            for (let i = 1; i < 6; i++) {
                g.globalAlpha = 0.35 - i * 0.05;
                disc(g, '#6ad8ff', bounce((t - i * 0.025) * 71, 5, W - 5), bounce((t - i * 0.025) * 58, 46, H - 14), 2.5);
            }
            g.globalAlpha = 1;
            disc(g, '#ffffff', bx, by, 3);
            fill(g, '#39d5ff', Math.max(2, Math.min(W - 30, bx - 14)), H - 10, 28, 4);
        },

        'rivet-rage'(g, t) {
            fill(g, '#2a0d08', 0, 0, W, H);
            for (let x = 0; x < W; x += 20) fill(g, '#3d150c', x, 0, 1, H);
            for (let y = 0; y < H; y += 20) fill(g, '#3d150c', 0, y, W, 1);
            const px = 80 + Math.sin(t * 0.9) * 26;
            const py = 60 + Math.cos(t * 1.3) * 16;
            for (let i = 0; i < 14; i++) {
                const life = (t * 0.32 + hash(i)) % 1;
                const a = hash(i + 40) * TAU + t * 0.15;
                const d = 95 * (1 - life) + 12;
                sprite(g, PERSON, i % 3 ? '#8d93a5' : '#ff4b2b', px + Math.cos(a) * d, py + Math.sin(a) * d * 0.75, 1);
            }
            for (let i = 0; i < 10; i++) {
                const life = (t * 1.6 + i / 10) % 1;
                const a = i * 2.4 + Math.floor(t * 1.6 + i / 10);
                fill(g, '#ffe14a', px + 4 + Math.cos(a) * life * 70, py + 6 + Math.sin(a) * life * 52, 3, 2);
            }
            sprite(g, PERSON, '#ffb21f', px, py, 2);
            fill(g, '#4a1a12', 8, 6, 144, 4);
            fill(g, '#ff8a1f', 8, 6, 144 * ((t * 0.09) % 1), 4);
        },

        tetris(g, t) {
            fill(g, '#050818', 0, 0, W, H);
            const colors = ['#3aa0ff', '#ff3b4e', '#ffd22e', '#3ddc5a', '#b14dff', '#ff8b2b'];
            const S = 8;
            const ox = 40;
            const block = (c, x, y) => {
                fill(g, c, ox + x * S, y, S - 1, S - 1);
                fill(g, 'rgba(255,255,255,0.45)', ox + x * S, y, S - 1, 1);
            };
            fill(g, '#26356e', ox - 3, 0, 2, H);
            fill(g, '#26356e', ox + 10 * S, 0, 2, H);
            for (let c = 0; c < 10; c++) {
                const h = 2 + Math.floor(hash(c + 3) * 5);
                for (let r = 0; r < h; r++) block(colors[Math.floor(hash(c * 9 + r * 4) * 6)], c, H - (r + 1) * S);
            }
            const shapes = [
                [[0, 0], [1, 0], [2, 0], [1, 1]],
                [[0, 0], [1, 0], [0, 1], [1, 1]],
                [[0, 0], [0, 1], [0, 2], [1, 2]],
                [[1, 0], [2, 0], [0, 1], [1, 1]]
            ];
            const n = Math.floor(t / 2.2);
            const y = Math.floor(((t / 2.2) % 1) * 9) * S;
            const sx = Math.floor(hash(n + 11) * 7);
            shapes[n % 4].forEach(([x, dy]) => block(colors[n % 6], sx + x, y + dy * S));
            shapes[(n + 1) % 4].forEach(([x, dy]) => fill(g, colors[(n + 1) % 6], 132 + x * 6, 16 + dy * 6, 5, 5));
        },

        'mouse-pacman'(g, t) {
            fill(g, '#0a0414', 0, 0, W, H);
            const lanes = [16, 46, 76, 106];
            g.strokeStyle = '#ff8a2a';
            g.lineWidth = 2;
            for (let r = 0; r < 3; r++) {
                for (let c = 0; c < 4; c++) g.strokeRect(14 + c * 35, lanes[r] + 8, 27, 14);
            }
            const loop = (t * 46) % (W + 40);
            const lane = Math.floor((t * 46) / (W + 40)) % 4;
            lanes.forEach((y, r) => {
                for (let x = 6; x < W; x += 9) {
                    if (r === lane && x < loop - 14) continue;
                    fill(g, '#ffe9a8', x, y - 1, 2, 2);
                }
            });
            const y = lanes[lane];
            disc(g, '#c9c9d6', loop - 14, y, 5);
            disc(g, '#ff9db4', loop - 17, y - 5, 3);
            fill(g, '#ff9db4', loop - 25, y, 7, 1);
            fill(g, '#111111', loop - 12, y - 2, 2, 2);
            ['#ff6a1a', '#4dd6ff'].forEach((c, i) => sprite(g, CAT, c, loop - 46 - i * 18, y - 5 + Math.sin(t * 9 + i) * 1.2, 2));
        },

        minigolf(g, t) {
            fill(g, '#1a6b2c', 0, 0, W, H);
            for (let i = 0; i < 8; i++) fill(g, '#1f7a33', i * 40 - 20, 0, 20, H);
            g.strokeStyle = '#b9773a';
            g.lineWidth = 5;
            g.strokeRect(8, 8, W - 16, H - 16);
            disc(g, '#e8cf86', 48, 34, 13);
            const p = Math.min(1, (t % 4.5) / 2.6);
            const e = 1 - (1 - p) ** 3;
            const path = e < 0.5 ? [26 + e * 2 * 112, 98 - e * 2 * 44] : [138 - (e - 0.5) * 2 * 16, 54 - (e - 0.5) * 2 * 28];
            disc(g, '#062a10', 122, 26, 5);
            fill(g, '#f4f4f4', 122, 6, 1, 20);
            fill(g, '#ff3b30', 123, 6, 11, 7);
            if (p < 1) disc(g, '#ffffff', path[0], path[1], 3);
            g.save();
            g.translate(82, 56);
            fill(g, '#d8433a', -7, -4, 14, 24);
            g.rotate(t * 1.6);
            for (let i = 0; i < 4; i++) {
                g.rotate(Math.PI / 2);
                fill(g, '#fff3d6', 0, -2, 20, 4);
            }
            g.restore();
        },

        'marble-noble'(g, t) {
            fill(g, '#1c0b0a', 0, 0, W, H);
            const colors = ['#e23b3b', '#3f7dff', '#35c46a', '#f0b429', '#b257e6', '#e8e8ef'];
            const at = (c, r) => [80 + (c - 3) * 15, 60 + (r - 3) * 15];
            const n = Math.floor(t / 1.4);
            const k = Math.min(1, ((t / 1.4) % 1) * 1.8);
            const jumps = [[1, 3, 1, 0], [5, 3, -1, 0], [3, 1, 0, 1], [3, 5, 0, -1]];
            const [jc, jr, dc, dr] = jumps[n % 4];
            g.fillStyle = '#6b3a1c';
            g.fillRect(80 - 25, 6, 50, 108);
            g.fillRect(80 - 54, 60 - 25, 108, 50);
            for (let r = 0; r < 7; r++) {
                for (let c = 0; c < 7; c++) {
                    if ((c < 2 || c > 4) && (r < 2 || r > 4)) continue;
                    const [x, y] = at(c, r);
                    disc(g, '#331709', x, y, 6);
                    const over = c === jc + dc && r === jr + dr;
                    if ((c === 3 && r === 3) || (c === jc && r === jr) || (over && k > 0.6)) continue;
                    disc(g, colors[(c * 5 + r * 3) % 6], x, y, 5);
                    disc(g, 'rgba(255,255,255,0.75)', x - 1.5, y - 2, 1.3);
                }
            }
            const [ax, ay] = at(jc, jr);
            const x = ax + dc * 30 * k;
            const y = ay + dr * 30 * k - Math.sin(k * Math.PI) * 11;
            disc(g, colors[(jc * 5 + jr * 3) % 6], x, y, 6);
            disc(g, '#ffffff', x - 2, y - 2, 1.5);
        },

        'space-invaders'(g, t) {
            fill(g, '#03020f', 0, 0, W, H);
            for (let i = 0; i < 40; i++) {
                fill(g, i % 4 ? '#5b5b8a' : '#ffffff', hash(i) * W, (hash(i + 60) * H + t * (6 + (i % 3) * 7)) % H, 1, 1);
            }
            const step = Math.floor(t * 2.5);
            const dx = bounce(step * 3, 0, 26);
            const colors = ['#ff4fd8', '#4fd8ff', '#5dff6a', '#5dff6a'];
            const shipX = bounce(t * 33, 12, W - 22);
            for (let r = 0; r < 4; r++) {
                for (let c = 0; c < 9; c++) {
                    if (hash(r * 13 + c + Math.floor(t / 9) * 5) < 0.12) continue;
                    sprite(g, INVADER[step % 2], colors[r], 8 + dx + c * 13, 12 + r * 11, 1);
                }
            }
            const shot = (t * 1.5) % 1;
            fill(g, '#ffffff', bounce((t - shot / 1.5) * 33, 12, W - 22) + 4, 102 - shot * 60, 2, 7);
            fill(g, '#ff5a3c', 30 + hash(Math.floor(t)) * 100, 56 + (t % 1) * 56, 2, 5);
            [22, 66, 110].forEach((x) => fill(g, '#3ddc5a', x, 88, 18, 6));
            sprite(g, SHIP, '#cfe8ff', shipX, 106, 1);
        },

        'circuit-breaker'(g, t) {
            fill(g, '#02140c', 0, 0, W, H);
            g.lineWidth = 3;
            const path = [];
            let x = 10;
            let y = 20;
            path.push([x, y]);
            for (let i = 0; i < 10; i++) {
                if (i % 2) y = 14 + Math.floor(hash(i + Math.floor(t / 6) * 3) * 7) * 15;
                else x += 28;
                path.push([Math.min(x, 150), y]);
            }
            for (let i = 0; i < 9; i++) {
                g.strokeStyle = '#0c4a2a';
                g.strokeRect(6 + (i % 3) * 52, 8 + Math.floor(i / 3) * 37, 40, 28);
                fill(g, '#0f5c36', 20 + (i % 3) * 52, 17 + Math.floor(i / 3) * 37, 12, 10);
            }
            const trace = (limit, color, width) => {
                g.strokeStyle = color;
                g.lineWidth = width;
                g.beginPath();
                g.moveTo(...path[0]);
                let left = limit;
                for (let i = 1; i < path.length && left > 0; i++) {
                    const [ax, ay] = path[i - 1];
                    const [bx, by] = path[i];
                    const len = Math.abs(bx - ax) + Math.abs(by - ay);
                    const f = len ? Math.min(1, left / len) : 1;
                    g.lineTo(ax + (bx - ax) * f, ay + (by - ay) * f);
                    left -= len;
                }
                g.stroke();
            };
            trace(9999, '#c4632a', 4);
            trace((t % 6) * 95, '#3dffb0', 4);
            trace((t % 6) * 95, '#e0fff2', 1);
        },

        jezzball(g, t) {
            fill(g, '#041022', 0, 0, W, H);
            g.strokeStyle = '#12355f';
            g.lineWidth = 1;
            for (let x = 0; x <= W; x += 10) g.strokeRect(x, 0, 0, H);
            for (let y = 0; y <= H; y += 10) g.strokeRect(0, y, W, 0);
            const grow = Math.min(1, (t % 5) / 2);
            const wall = 100;
            if (grow >= 1) fill(g, '#0d4fa0', wall + 2, 0, W - wall, H);
            fill(g, '#59d7ff', wall, 60 - grow * 60, 2, grow * 60);
            fill(g, '#ff5a7a', wall, 60, 2, grow * 60);
            [[61, 43, 0], [47, 66, 30], [74, 37, 71]].forEach(([vx, vy, o], i) => {
                const bx = bounce(t * vx + o, 5, wall - 5);
                const by = bounce(t * vy + o, 5, H - 5);
                disc(g, ['#ffb21f', '#ff4b6a', '#ffffff'][i], bx, by, 5);
                disc(g, 'rgba(255,255,255,0.8)', bx - 1.5, by - 1.5, 1.5);
            });
        },

        tidehold(g, t) {
            fill(g, '#0a2331', 0, 0, W, H);
            fill(g, '#0e4356', 0, 52, W, H - 52);
            for (let i = 0; i < 26; i++) {
                fill(g, '#2f8a96', (hash(i) * W + t * (5 + (i % 4) * 3)) % W, 56 + hash(i + 9) * 62, 9, 1);
            }
            g.save();
            g.translate(126, 24);
            g.rotate(Math.PI + Math.sin(t * 0.7) * 0.5 - 0.35);
            const beam = g.createLinearGradient(0, 0, 130, 0);
            beam.addColorStop(0, 'rgba(255,232,150,0.85)');
            beam.addColorStop(1, 'rgba(255,232,150,0)');
            g.fillStyle = beam;
            g.beginPath();
            g.moveTo(0, 0);
            g.lineTo(130, -20);
            g.lineTo(130, 20);
            g.fill();
            g.restore();
            fill(g, '#1a1c22', 104, 60, 56, 16);
            fill(g, '#c9c3b2', 121, 28, 10, 34);
            fill(g, '#b5473a', 121, 38, 10, 6);
            fill(g, '#ffe89a', 121, 21, 10, 7);
            fill(g, '#1a1c22', 119, 17, 14, 4);
            for (let i = 0; i < 4; i++) {
                const x = (t * 11 + i * 37) % 118 - 14;
                const y = 66 + i * 13 + Math.sin(t * 2 + i) * 1.5;
                fill(g, '#14100d', x, y, 14, 4);
                fill(g, '#d9d2c0', x + 5, y - 9, 6, 8);
                const s = (t * 1.2 + i * 0.4) % 1;
                fill(g, '#ff9a3c', 124 + (x + 8 - 124) * s, 32 + (y - 32) * s, 2, 2);
            }
        }
    };
})();

// Draws one cabinet's screen: mostly the demo, with a periodic high-score card.
function drawAttract(g, game, time, title, score) {
    const cycle = time % 13;
    g.imageSmoothingEnabled = false;
    if (cycle < 9.5) {
        AttractDemos[game](g, time);
        if (time % 1.2 < 0.75) {
            g.font = '8px "Press Start 2P", monospace';
            g.textAlign = 'center';
            g.fillStyle = 'rgba(0,0,0,0.6)';
            g.fillRect(28, 107, 104, 12);
            g.fillStyle = '#ffffff';
            g.fillText('INSERT COIN', ATTRACT_W / 2, 117);
        }
        return;
    }
    g.fillStyle = '#04040c';
    g.fillRect(0, 0, ATTRACT_W, ATTRACT_H);
    g.textAlign = 'center';
    g.font = '8px "Press Start 2P", monospace';
    g.fillStyle = '#ffd22e';
    g.fillText(title.toUpperCase(), ATTRACT_W / 2, 34);
    g.fillStyle = '#ff4fa3';
    g.fillText('HIGH SCORE', ATTRACT_W / 2, 60);
    g.font = '16px "Press Start 2P", monospace';
    g.fillStyle = '#ffffff';
    g.fillText(score, ATTRACT_W / 2, 86);
}
