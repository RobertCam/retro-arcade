/**
 * Painted scenery for the 2D games.
 *
 * Backdrops.paint(name) returns canvases from back to front, each with a
 * parallax depth. Scenes are drawn in 800 x 600 space with a 40 unit margin on
 * every side so layers can slide without showing an edge.
 */
const Backdrops = (() => {
    const W = 800;
    const H = 600;
    const M = 40;
    const SCALE = 2;
    const TAU = Math.PI * 2;

    let seed = 1;
    const rnd = (a = 1, b) => {
        seed = (seed * 16807) % 2147483647;
        const v = (seed - 1) / 2147483646;
        return b === undefined ? v * a : a + v * (b - a);
    };
    const pick = (list) => list[Math.floor(rnd(list.length))];

    const hash = (x, y, s) => {
        const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
        return n - Math.floor(n);
    };
    const noise = (x, y, s) => {
        const xi = Math.floor(x);
        const yi = Math.floor(y);
        const u = x - xi;
        const v = y - yi;
        const a = u * u * (3 - 2 * u);
        const b = v * v * (3 - 2 * v);
        const top = hash(xi, yi, s) * (1 - a) + hash(xi + 1, yi, s) * a;
        const bot = hash(xi, yi + 1, s) * (1 - a) + hash(xi + 1, yi + 1, s) * a;
        return top * (1 - b) + bot * b;
    };
    const fbm = (x, y, s, oct = 5) => {
        let v = 0;
        let amp = 0.5;
        for (let i = 0; i < oct; i++) {
            v += noise(x, y, s + i) * amp;
            x *= 2.03;
            y *= 2.03;
            amp *= 0.5;
        }
        return v;
    };

    const layer = (depth, draw) => {
        const canvas = document.createElement('canvas');
        canvas.width = (W + M * 2) * SCALE;
        canvas.height = (H + M * 2) * SCALE;
        const ctx = canvas.getContext('2d');
        ctx.scale(SCALE, SCALE);
        ctx.translate(M, M);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        draw(ctx);
        return { canvas, depth };
    };

    const sky = (ctx, stops, x0 = 0, y0 = -M, x1 = 0, y1 = H + M) => {
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        stops.forEach(([t, c]) => g.addColorStop(t, c));
        ctx.fillStyle = g;
        ctx.fillRect(-M, -M, W + M * 2, H + M * 2);
    };

    const glow = (ctx, x, y, r, rgb, a = 1) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${rgb},${a})`);
        g.addColorStop(0.35, `rgba(${rgb},${a * 0.42})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };

    const light = (ctx, fn) => {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        fn();
        ctx.restore();
    };

    /** Per-pixel colour field, computed small and scaled up smoothly. */
    const field = (ctx, fn, y0 = -M, y1 = H + M, step = 2.5) => {
        const w = Math.ceil((W + M * 2) / step);
        const h = Math.ceil((y1 - y0) / step);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const cx = c.getContext('2d');
        const img = cx.createImageData(w, h);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const p = fn(x * step - M, y * step + y0);
                const i = (y * w + x) * 4;
                img.data[i] = p[0];
                img.data[i + 1] = p[1];
                img.data[i + 2] = p[2];
                img.data[i + 3] = p[3] === undefined ? 255 : p[3];
            }
        }
        cx.putImageData(img, 0, 0);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(c, -M, y0, W + M * 2, y1 - y0);
    };

    const stars = (ctx, count, maxY = H + M, big = 14) => {
        for (let i = 0; i < count; i++) {
            ctx.fillStyle = `rgba(${pick(['255,255,255', '190,215,255', '255,225,190'])},${rnd(0.25, 0.95)})`;
            ctx.beginPath();
            ctx.arc(rnd(-M, W + M), rnd(-M, maxY), rnd(0.3, 1.1), 0, TAU);
            ctx.fill();
        }
        light(ctx, () => {
            for (let i = 0; i < big; i++) {
                const x = rnd(-M, W + M);
                const y = rnd(-M, maxY);
                const r = rnd(5, 13);
                glow(ctx, x, y, r, pick(['150,190,255', '255,190,150', '220,170,255']), 0.8);
                ctx.fillStyle = 'rgba(255,255,255,0.75)';
                ctx.fillRect(x - r * 0.8, y - 0.35, r * 1.6, 0.7);
                ctx.fillRect(x - 0.35, y - r * 0.8, 0.7, r * 1.6);
            }
        });
    };

    const ridge = (ctx, base, amp, freq, s, fill, bottom = H + M) => {
        ctx.beginPath();
        ctx.moveTo(-M, bottom);
        for (let x = -M; x <= W + M; x += 3) ctx.lineTo(x, base - fbm(x * freq + s * 10, s, s) * amp);
        ctx.lineTo(W + M, bottom);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
    };

    const vertical = (ctx, y0, y1, a, b) => {
        const g = ctx.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, a);
        g.addColorStop(1, b);
        return g;
    };

    const planet = (ctx, x, y, r, { bands, light: lx = -0.45, ly = -0.45, rim = '140,200,255', s = 3 }) => {
        ctx.save();
        light(ctx, () => glow(ctx, x, y, r * 1.35, rim, 0.3));
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.clip();
        for (let py = -r; py <= r; py += 1) {
            const half = Math.sqrt(Math.max(0, r * r - py * py));
            for (let px = -half; px < half; px += 3) {
                const k = Math.asin(Math.max(-1, Math.min(1, px / (half || 1))));
                const warp = fbm(k * 2.4 + 4, py * 0.03, s) * 0.32;
                const t = (((py / r + 1) / 2) * 5.5 + warp * 5) % bands.length;
                ctx.fillStyle = bands[Math.floor(t)];
                ctx.fillRect(x + px, y + py, 3.4, 1.4);
            }
        }
        const g = ctx.createRadialGradient(x + lx * r, y + ly * r, r * 0.1, x + lx * r * 0.6, y + ly * r * 0.6, r * 1.65);
        g.addColorStop(0, 'rgba(255,245,225,0.32)');
        g.addColorStop(0.35, 'rgba(0,0,0,0)');
        g.addColorStop(0.72, 'rgba(2,3,14,0.8)');
        g.addColorStop(1, 'rgba(2,3,14,0.97)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
        ctx.restore();
    };

    const rock = (ctx, x, y, r, base, lit) => {
        const pts = [];
        const n = 11;
        for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU;
            const q = r * rnd(0.72, 1.08);
            pts.push([x + Math.cos(a) * q, y + Math.sin(a) * q * 0.82]);
        }
        const path = () => {
            ctx.beginPath();
            pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
            ctx.closePath();
        };
        path();
        const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
        g.addColorStop(0, lit);
        g.addColorStop(0.55, base);
        g.addColorStop(1, '#05060c');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.save();
        path();
        ctx.clip();
        for (let i = 0; i < 6; i++) {
            const cx = x + rnd(-r, r) * 0.7;
            const cy = y + rnd(-r, r) * 0.6;
            const q = r * rnd(0.08, 0.24);
            ctx.fillStyle = 'rgba(0,0,0,0.38)';
            ctx.beginPath();
            ctx.ellipse(cx, cy, q, q * 0.8, 0, 0, TAU);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.14)';
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.arc(cx, cy, q, 0.3, 2.4);
            ctx.stroke();
        }
        ctx.restore();
    };

    // ── Scenes ──────────────────────────────────────────────────────

    const scenes = {
        space: () => [
            layer(0.01, (ctx) => {
                field(ctx, (x, y) => {
                    const wx = fbm(x * 0.005, y * 0.005, 2) * 2.4;
                    const wy = fbm(x * 0.005 + 9, y * 0.005, 5) * 2.4;
                    const a = Math.max(0, fbm(x * 0.004 + wx, y * 0.004 + wy, 11) - 0.36) * 2.6;
                    const b = Math.max(0, fbm(x * 0.006 - wy, y * 0.006 + wx, 23) - 0.42) * 2.6;
                    const dust = Math.max(0.25, 1 - Math.max(0, fbm(x * 0.012 + wx, y * 0.012, 31) - 0.5) * 3);
                    return [(8 + a * 150 + b * 40) * dust, (9 + a * 38 + b * 105) * dust, (26 + a * 170 + b * 150) * dust];
                });
                light(ctx, () => {
                    glow(ctx, 180, 380, 230, '255,70,180', 0.24);
                    glow(ctx, 560, 180, 260, '60,110,255', 0.24);
                });
                stars(ctx, 620);
            }),
            layer(0.035, (ctx) => {
                const ring = (front) => {
                    ctx.save();
                    ctx.translate(628, 448);
                    ctx.rotate(-0.36);
                    ctx.beginPath();
                    ctx.rect(-400, front ? 0 : -200, 800, 200);
                    ctx.clip();
                    for (let i = 0; i < 26; i++) {
                        const r = 158 + i * 3.7;
                        ctx.strokeStyle = `rgba(${pick(['255,214,170', '216,170,190', '176,150,205'])},${i === 11 || i === 12 ? 0.05 : rnd(0.22, 0.66)})`;
                        ctx.lineWidth = 3;
                        ctx.beginPath();
                        ctx.ellipse(0, 0, r, r * 0.23, 0, 0, TAU);
                        ctx.stroke();
                    }
                    ctx.restore();
                };
                ring(false);
                planet(ctx, 628, 448, 122, { bands: ['#b9683f', '#e2a468', '#c77c52', '#f0c48c', '#9b4f3c', '#d99060'], rim: '255,170,110' });
                ring(true);
                planet(ctx, 128, 432, 34, { bands: ['#6f7f9c', '#8f9fbc', '#7c8cab', '#a7b5cc'], rim: '150,190,255', s: 8 });
            }),
            layer(0.09, (ctx) => {
                [[40, 560, 40], [118, 590, 24], [250, 604, 34], [420, 590, 18], [500, 612, 30], [760, 596, 26], [20, 486, 13], [205, 552, 10], [350, 566, 9]]
                    .forEach(([x, y, r]) => rock(ctx, x, y, r, '#33303f', '#8d86a4'));
            })
        ],

        underwater: () => [
            layer(0.01, (ctx) => {
                sky(ctx, [[0, '#1f9fb8'], [0.22, '#0f7396'], [0.6, '#07415f'], [1, '#021a2b']]);
                light(ctx, () => {
                    glow(ctx, 390, -70, 470, '170,255,240', 0.55);
                    for (let i = 0; i < 13; i++) {
                        const x = 150 + i * 42 + rnd(-14, 14);
                        const lean = (x - 390) * 1.15;
                        const w = rnd(8, 34);
                        const len = rnd(330, 620);
                        const g = ctx.createLinearGradient(0, -M, 0, len);
                        g.addColorStop(0, `rgba(180,255,240,${rnd(0.1, 0.24)})`);
                        g.addColorStop(1, 'rgba(120,230,240,0)');
                        ctx.fillStyle = g;
                        ctx.beginPath();
                        ctx.moveTo(x - w * 0.3, -M);
                        ctx.lineTo(x + w * 0.3, -M);
                        ctx.lineTo(x + lean + w, len);
                        ctx.lineTo(x + lean - w, len);
                        ctx.fill();
                    }
                });
                ridge(ctx, 510, 150, 0.006, 3, vertical(ctx, 380, 600, '#0c5570', '#06344e'));
                // Rock arch in the haze
                ctx.fillStyle = '#0b4c67';
                ctx.beginPath();
                ctx.moveTo(500, 600);
                ctx.bezierCurveTo(500, 400, 560, 330, 650, 338);
                ctx.bezierCurveTo(770, 346, 800, 440, 840, 600);
                ctx.lineTo(746, 600);
                ctx.bezierCurveTo(742, 480, 716, 424, 650, 424);
                ctx.bezierCurveTo(588, 424, 586, 500, 584, 600);
                ctx.fill();
            }),
            layer(0.035, (ctx) => {
                // Sunken galleon
                ctx.save();
                ctx.translate(205, 505);
                ctx.rotate(-0.16);
                const hull = vertical(ctx, -50, 60, '#0d4358', '#04202f');
                ctx.strokeStyle = '#0c4056';
                ctx.lineWidth = 6;
                [[-54, -168], [22, -196], [86, -130]].forEach(([x, h]) => {
                    ctx.beginPath();
                    ctx.moveTo(x, 0);
                    ctx.lineTo(x + 5, h);
                    ctx.stroke();
                    ctx.lineWidth = 3;
                    [0.45, 0.8].forEach((k) => {
                        ctx.beginPath();
                        ctx.moveTo(x - 32 * (1.3 - k), h * k + 4);
                        ctx.lineTo(x + 38 * (1.3 - k), h * k - 5);
                        ctx.stroke();
                    });
                    ctx.lineWidth = 6;
                });
                ctx.fillStyle = 'rgba(40,118,136,0.42)';
                ctx.beginPath();
                ctx.moveTo(4, -150);
                ctx.quadraticCurveTo(38, -118, 12, -88);
                ctx.lineTo(48, -96);
                ctx.lineTo(44, -156);
                ctx.fill();
                ctx.fillStyle = hull;
                ctx.beginPath();
                ctx.moveTo(-142, -48);
                ctx.lineTo(-104, -50);
                ctx.lineTo(-96, -14);
                ctx.lineTo(96, -14);
                ctx.lineTo(108, -38);
                ctx.lineTo(166, -46);
                ctx.quadraticCurveTo(140, 48, 70, 62);
                ctx.lineTo(-80, 62);
                ctx.quadraticCurveTo(-132, 34, -142, -48);
                ctx.fill();
                ctx.strokeStyle = 'rgba(100,190,200,0.22)';
                ctx.lineWidth = 1.4;
                for (let i = 0; i < 5; i++) {
                    ctx.beginPath();
                    ctx.moveTo(-134 + i * 7, -6 + i * 13);
                    ctx.quadraticCurveTo(0, 4 + i * 13, 148 - i * 13, -6 + i * 13);
                    ctx.stroke();
                }
                ctx.fillStyle = '#021520';
                for (let i = -3; i <= 3; i++) ctx.fillRect(i * 26, 8, 10, 9);
                ctx.fillRect(-60, 26, 40, 24);
                ctx.restore();
                ridge(ctx, 590, 70, 0.012, 8, vertical(ctx, 530, 640, '#0a3e52', '#03202f'));
            }),
            layer(0.08, (ctx) => {
                ridge(ctx, 612, 60, 0.02, 14, vertical(ctx, 560, 640, '#14384a', '#051521'));
                const fan = (x, y, s, c) => {
                    ctx.strokeStyle = c;
                    const grow = (px, py, a, len, w) => {
                        if (len < 4) return;
                        const nx = px + Math.cos(a) * len;
                        const ny = py + Math.sin(a) * len;
                        ctx.lineWidth = w;
                        ctx.beginPath();
                        ctx.moveTo(px, py);
                        ctx.lineTo(nx, ny);
                        ctx.stroke();
                        grow(nx, ny, a - rnd(0.2, 0.55), len * 0.78, w * 0.72);
                        grow(nx, ny, a + rnd(0.2, 0.55), len * 0.78, w * 0.72);
                    };
                    grow(x, y, -Math.PI / 2, 17 * s, 5 * s);
                };
                fan(66, 600, 1.15, '#b04a72');
                fan(716, 602, 1.25, '#c46a3e');
                fan(560, 610, 0.75, '#9a4f9c');
                const tubes = (x, y, n, c, lip) => {
                    for (let i = 0; i < n; i++) {
                        const tx = x + i * 15 + rnd(-3, 3);
                        const h = rnd(26, 64);
                        const w = rnd(6, 9);
                        ctx.fillStyle = vertical(ctx, y - h, y, c, '#0b2030');
                        ctx.beginPath();
                        ctx.roundRect(tx - w, y - h, w * 2, h + 20, w);
                        ctx.fill();
                        ctx.fillStyle = '#06141f';
                        ctx.beginPath();
                        ctx.ellipse(tx, y - h + 4, w * 0.75, 3.6, 0, 0, TAU);
                        ctx.fill();
                        ctx.strokeStyle = lip;
                        ctx.lineWidth = 1.8;
                        ctx.stroke();
                    }
                };
                tubes(140, 606, 5, '#b8862e', '#f0cf7a');
                tubes(628, 610, 4, '#357f92', '#9deaf0');
                [[286, 606, 32, '#5e8a4a'], [440, 612, 40, '#8a4a5c'], [350, 616, 22, '#a8803a']].forEach(([x, y, r, c]) => {
                    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.6, 2, x, y, r * 1.1);
                    g.addColorStop(0, c);
                    g.addColorStop(1, '#0a1c28');
                    ctx.fillStyle = g;
                    ctx.beginPath();
                    ctx.arc(x, y, r, 0, TAU);
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
                    ctx.lineWidth = 1.6;
                    for (let i = 0; i < 9; i++) {
                        ctx.beginPath();
                        ctx.arc(x + rnd(-r, r) * 0.5, y + rnd(-r, r) * 0.5, rnd(4, r * 0.5), rnd(6), rnd(6) + 2.6);
                        ctx.stroke();
                    }
                });
                [[18, 170], [36, 240], [772, 260], [792, 180], [676, 120]].forEach(([x, h]) => {
                    ctx.strokeStyle = '#1b6a4a';
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.moveTo(x, 620);
                    for (let y = 0; y <= h; y += 8) ctx.lineTo(x + Math.sin(y * 0.035 + x) * 11, 620 - y);
                    ctx.stroke();
                    for (let y = 14; y < h; y += 13) {
                        const px = x + Math.sin(y * 0.035 + x) * 11;
                        const s = y % 26 < 13 ? 1 : -1;
                        ctx.fillStyle = s > 0 ? '#2a8a5a' : '#1f7450';
                        ctx.beginPath();
                        ctx.ellipse(px + s * 11, 616 - y, 12, 3.4, -s * 0.5, 0, TAU);
                        ctx.fill();
                    }
                });
            })
        ],

        jungle: () => {
            const trunks = (ctx, count, color, minW, maxW, leaf) => {
                for (let i = 0; i < count; i++) {
                    const x = -30 + ((i + rnd(0.2, 0.8)) / count) * 860;
                    const w = rnd(minW, maxW);
                    const bend = rnd(-20, 20);
                    ctx.fillStyle = color;
                    ctx.beginPath();
                    ctx.moveTo(x - w * 1.6, 620);
                    ctx.quadraticCurveTo(x - w * 0.5, 520, x - w * 0.5 + bend, -M);
                    ctx.lineTo(x + w * 0.5 + bend, -M);
                    ctx.quadraticCurveTo(x + w * 0.5, 520, x + w * 1.8, 620);
                    ctx.fill();
                    for (let j = 0; j < 26; j++) {
                        ctx.fillStyle = leaf;
                        ctx.beginPath();
                        ctx.ellipse(x + bend + rnd(-90, 90), rnd(-50, 96), rnd(12, 34), rnd(6, 15), rnd(-0.6, 0.6), 0, TAU);
                        ctx.fill();
                    }
                }
            };
            return [
                layer(0.01, (ctx) => {
                    sky(ctx, [[0, '#2f6a4e'], [0.42, '#6d9f68'], [0.68, '#a8bd74'], [1, '#2a5a3c']]);
                    light(ctx, () => glow(ctx, 430, 292, 330, '255,236,150', 0.55));
                    ridge(ctx, 470, 190, 0.007, 4, 'rgba(66,122,86,0.8)');
                    // Stepped temple with a lit stair
                    for (let i = 0; i < 7; i++) {
                        const w = 262 - i * 32;
                        const y = 474 - i * 27;
                        ctx.fillStyle = vertical(ctx, y, y + 27, '#8d9a68', '#55704e');
                        ctx.fillRect(430 - w / 2, y, w, 27);
                        ctx.fillStyle = 'rgba(28,54,36,0.55)';
                        ctx.fillRect(430 - w / 2, y + 21, w, 6);
                        ctx.strokeStyle = 'rgba(30,58,38,0.35)';
                        ctx.lineWidth = 1;
                        for (let x = -w / 2 + 14; x < w / 2; x += 21) {
                            ctx.beginPath();
                            ctx.moveTo(430 + x, y);
                            ctx.lineTo(430 + x, y + 21);
                            ctx.stroke();
                        }
                    }
                    ctx.fillStyle = '#7f8e60';
                    ctx.fillRect(400, 268, 60, 46);
                    ctx.fillRect(393, 260, 74, 11);
                    ctx.fillStyle = '#1b3324';
                    ctx.fillRect(420, 282, 20, 32);
                    light(ctx, () => glow(ctx, 430, 300, 34, '255,190,80', 0.95));
                    ctx.fillStyle = '#aeb683';
                    ctx.beginPath();
                    ctx.moveTo(417, 312);
                    ctx.lineTo(443, 312);
                    ctx.lineTo(458, 501);
                    ctx.lineTo(402, 501);
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(40,66,44,0.65)';
                    for (let y = 318; y < 500; y += 6.5) {
                        ctx.beginPath();
                        ctx.moveTo(402, y);
                        ctx.lineTo(458, y);
                        ctx.stroke();
                    }
                }),
                layer(0.03, (ctx) => {
                    trunks(ctx, 7, '#2f5b41', 9, 17, 'rgba(47,96,62,0.72)');
                    ridge(ctx, 566, 90, 0.014, 6, vertical(ctx, 480, 620, '#2d5f42', '#163a29'));
                    // Waterfall and pool
                    const g = ctx.createLinearGradient(640, 0, 712, 0);
                    g.addColorStop(0, 'rgba(170,220,205,0.25)');
                    g.addColorStop(0.5, 'rgba(226,250,240,0.72)');
                    g.addColorStop(1, 'rgba(170,220,205,0.25)');
                    ctx.fillStyle = '#23472f';
                    ctx.fillRect(606, 270, 150, 300);
                    ctx.fillStyle = g;
                    ctx.fillRect(642, 268, 68, 290);
                    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
                    ctx.lineWidth = 1.5;
                    for (let i = 0; i < 17; i++) {
                        const x = 645 + i * 4;
                        const y = rnd(270, 350);
                        ctx.beginPath();
                        ctx.moveTo(x, y);
                        ctx.lineTo(x + rnd(-2, 2), y + rnd(80, 190));
                        ctx.stroke();
                    }
                    light(ctx, () => glow(ctx, 676, 558, 86, '200,250,235', 0.4));
                    light(ctx, () => {
                        for (let i = 0; i < 6; i++) {
                            const x = 150 + i * 88;
                            const s = ctx.createLinearGradient(x, 0, x - 130, 520);
                            s.addColorStop(0, 'rgba(255,246,170,0.18)');
                            s.addColorStop(1, 'rgba(255,246,170,0)');
                            ctx.fillStyle = s;
                            ctx.beginPath();
                            ctx.moveTo(x, -M);
                            ctx.lineTo(x + 36, -M);
                            ctx.lineTo(x - 96, 560);
                            ctx.lineTo(x - 186, 560);
                            ctx.fill();
                        }
                    });
                }),
                layer(0.09, (ctx) => {
                    const frond = (x, y, a, len, c) => {
                        ctx.save();
                        ctx.translate(x, y);
                        ctx.rotate(a);
                        ctx.strokeStyle = c;
                        ctx.fillStyle = c;
                        ctx.lineWidth = 2.6;
                        ctx.beginPath();
                        ctx.moveTo(0, 0);
                        ctx.quadraticCurveTo(len * 0.5, -len * 0.2, len, 0);
                        ctx.stroke();
                        for (let i = 0.1; i < 1; i += 0.055) {
                            const px = len * i;
                            const py = -0.4 * len * i * (1 - i);
                            const l = len * 0.32 * Math.sin(Math.PI * Math.min(1, i + 0.12));
                            [-1, 1].forEach((s) => {
                                ctx.beginPath();
                                ctx.moveTo(px, py);
                                ctx.quadraticCurveTo(px + l * 0.5, py + s * l * 0.35, px + l * 0.55, py + s * l);
                                ctx.quadraticCurveTo(px + l * 0.1, py + s * l * 0.5, px - 3, py);
                                ctx.fill();
                            });
                        }
                        ctx.restore();
                    };
                    ridge(ctx, 618, 50, 0.02, 9, vertical(ctx, 570, 640, '#12331f', '#071a10'));
                    [[-10, 610, -1.2], [-10, 610, -0.75], [0, 612, -0.35], [30, 622, -1.6], [170, 632, -1.1], [150, 632, -2]].forEach(([x, y, a], i) => frond(x, y, a, 170 - i * 14, ['#1d5a30', '#174a28', '#24693a'][i % 3]));
                    [[810, 610, -1.95], [810, 610, -2.4], [800, 612, -2.8], [770, 622, -1.5], [620, 634, -2], [640, 634, -1.2]].forEach(([x, y, a], i) => frond(x, y, a, 176 - i * 15, ['#1d5a30', '#174a28', '#24693a'][i % 3]));
                    [[60, 612, '#e0567a'], [742, 606, '#f0a13c'], [196, 622, '#c86be0']].forEach(([x, y, c]) => {
                        for (let i = 0; i < 6; i++) {
                            ctx.fillStyle = c;
                            ctx.beginPath();
                            ctx.ellipse(x + Math.cos(i * 1.05) * 8, y - 14 + Math.sin(i * 1.05) * 8, 8, 4, i * 1.05, 0, TAU);
                            ctx.fill();
                        }
                        ctx.fillStyle = '#ffe68a';
                        ctx.beginPath();
                        ctx.arc(x, y - 14, 3.6, 0, TAU);
                        ctx.fill();
                    });
                })
            ];
        },

        volcano: () => [
            layer(0.01, (ctx) => {
                field(ctx, (x, y) => {
                    const warp = fbm(x * 0.006, y * 0.009, 4) * 2.6;
                    const smoke = fbm(x * 0.006 + warp, y * 0.011 - warp * 0.4, 9);
                    const low = Math.max(0, Math.min(1, (y + 40) / 520));
                    const near = Math.exp(-(((x - 420) / 210) ** 2)) * 0.8;
                    const heat = Math.max(0, smoke - 0.28) * (0.35 + low + near);
                    return [26 + heat * 330, 9 + heat * heat * 260, 14 + heat * 34];
                });
                light(ctx, () => glow(ctx, 420, 236, 240, '255,120,30', 0.62));
            }),
            layer(0.03, (ctx) => {
                ridge(ctx, 500, 120, 0.012, 12, '#2a1013');
                const cone = () => {
                    ctx.beginPath();
                    ctx.moveTo(120, 560);
                    ctx.bezierCurveTo(250, 500, 330, 350, 372, 262);
                    ctx.lineTo(392, 270);
                    ctx.lineTo(424, 264);
                    ctx.lineTo(446, 272);
                    ctx.lineTo(470, 258);
                    ctx.bezierCurveTo(520, 360, 590, 490, 730, 560);
                    ctx.closePath();
                };
                cone();
                ctx.fillStyle = vertical(ctx, 258, 560, '#4c2018', '#16090b');
                ctx.fill();
                ctx.save();
                cone();
                ctx.clip();
                for (let i = 0; i < 130; i++) {
                    const a = rnd(-1, 1);
                    const y = rnd(280, 550);
                    const x = 422 + a * (y - 230) * 0.95;
                    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.3)' : 'rgba(190,84,46,0.2)';
                    ctx.lineWidth = rnd(1, 4);
                    ctx.beginPath();
                    ctx.moveTo(x, y);
                    ctx.lineTo(x + a * rnd(16, 44), y + rnd(18, 46));
                    ctx.stroke();
                }
                const flows = [[404, 268, -0.75, 8], [420, 268, -0.05, 12], [440, 270, 0.55, 8], [452, 268, 1.05, 5]];
                flows.forEach(([x, y, drift, w]) => {
                    const pts = [[x, y]];
                    let px = x;
                    for (let py = y; py < 566; py += 11) {
                        px += drift * 7 + rnd(-6, 6);
                        pts.push([px, py + 11]);
                    }
                    [['rgba(255,60,0,0.35)', 3.2], ['#e23a06', 1.5], ['#ff8a1c', 0.9], ['#ffe08a', 0.36]].forEach(([c, k]) => {
                        ctx.strokeStyle = c;
                        pts.forEach((p, i) => {
                            if (!i) return;
                            ctx.lineWidth = w * k * (0.6 + i * 0.03);
                            ctx.beginPath();
                            ctx.moveTo(...pts[i - 1]);
                            ctx.lineTo(...p);
                            ctx.stroke();
                        });
                    });
                });
                ctx.restore();
                light(ctx, () => {
                    glow(ctx, 422, 262, 96, '255,170,60', 0.95);
                    ctx.strokeStyle = 'rgba(255,190,90,0.75)';
                    for (let i = 0; i < 34; i++) {
                        const vx = rnd(-1, 1);
                        const h = rnd(40, 126);
                        ctx.lineWidth = rnd(0.8, 2.6);
                        ctx.beginPath();
                        ctx.moveTo(422 + vx * 14, 262);
                        ctx.quadraticCurveTo(422 + vx * 46, 262 - h * 1.25, 422 + vx * 94, 262 - h * 0.3);
                        ctx.stroke();
                    }
                });
            }),
            layer(0.08, (ctx) => {
                field(ctx, (x, y) => {
                    const p = 1 + (y - 540) * 0.05;
                    const n = fbm((x - 400) * 0.02 / p, y * 0.09 / p, 17);
                    const v = Math.max(0, 1 - Math.abs(n - 0.48) * 9);
                    return [88 + v * 167, 14 + v * v * 170, 6 + v * v * v * 90, 255];
                }, 546, H + M, 1.5);
                light(ctx, () => glow(ctx, 400, 548, 330, '255,110,20', 0.32));
                const column = (x, h, w) => {
                    ctx.fillStyle = vertical(ctx, 620 - h, 620, '#3a2224', '#0c0608');
                    ctx.beginPath();
                    ctx.moveTo(x, 630);
                    ctx.lineTo(x, 622 - h);
                    ctx.lineTo(x + w * 0.3, 616 - h);
                    ctx.lineTo(x + w, 621 - h);
                    ctx.lineTo(x + w, 630);
                    ctx.fill();
                    ctx.fillStyle = 'rgba(255,120,40,0.34)';
                    ctx.fillRect(x < 400 ? x + w - 2 : x, 622 - h, 2, h);
                    ctx.fillStyle = 'rgba(255,170,110,0.14)';
                    ctx.fillRect(x, 618 - h, w, 2.4);
                };
                for (let i = 0; i < 11; i++) column(-40 + i * 17, Math.max(14, 176 - i * 15 + rnd(-18, 18)), 17);
                for (let i = 0; i < 11; i++) column(824 - i * 17, Math.max(14, 160 - i * 14 + rnd(-18, 18)), 17);
            })
        ],

        neon: () => {
            const tower = (ctx, x, base, w, h, body, lit, density) => {
                ctx.fillStyle = vertical(ctx, base - h, base, body[0], body[1]);
                ctx.fillRect(x, base - h, w, h + 60);
                ctx.fillStyle = 'rgba(255,255,255,0.07)';
                ctx.fillRect(x, base - h, 2, h);
                for (let wy = base - h + 8; wy < base - 4; wy += 7) {
                    for (let wx = x + 5; wx < x + w - 6; wx += 6.5) {
                        if (rnd() > density) continue;
                        ctx.fillStyle = pick(lit);
                        ctx.globalAlpha = rnd(0.35, 1);
                        ctx.fillRect(wx, wy, 3.2, 3.8);
                    }
                }
                ctx.globalAlpha = 1;
                if (h > 130) {
                    ctx.fillStyle = body[0];
                    ctx.fillRect(x + w / 2 - 1.5, base - h - 34, 3, 34);
                    light(ctx, () => glow(ctx, x + w / 2, base - h - 34, 9, '255,60,90', 1));
                }
            };
            return [
                layer(0.01, (ctx) => {
                    sky(ctx, [[0, '#0b0530'], [0.36, '#2f0f63'], [0.62, '#8c1f7a'], [0.76, '#f0567a'], [1, '#12041f']]);
                    stars(ctx, 220, 260, 6);
                    // Slatted sun
                    ctx.save();
                    ctx.beginPath();
                    ctx.arc(400, 356, 132, 0, TAU);
                    ctx.clip();
                    ctx.fillStyle = vertical(ctx, 224, 488, '#ffe36a', '#ff3d8b');
                    ctx.fillRect(268, 224, 264, 264);
                    ctx.fillStyle = '#7a1c74';
                    for (let i = 0; i < 9; i++) ctx.fillRect(268, 336 + i * 15, 264, 2 + i * 1.2);
                    ctx.restore();
                    light(ctx, () => glow(ctx, 400, 356, 290, '255,90,150', 0.36));
                    for (let i = 0; i < 26; i++) tower(ctx, -40 + i * 34, 500, 30, rnd(46, 158), ['#4a1c6e', '#2c1150'], ['#ff9ad0', '#ffd08a'], 0.18);
                }),
                layer(0.035, (ctx) => {
                    const names = [['BAR', '#ff3d9a'], ['24H', '#3df0ff'], ['ARCADE', '#ffe14a'], ['RAMEN', '#ff6a3d'], ['HOTEL', '#7dff8a']];
                    let x = -40;
                    let n = 0;
                    while (x < 850) {
                        const w = rnd(48, 82);
                        const middle = Math.abs(x + w / 2 - 400) < 130;
                        const h = middle ? rnd(60, 100) : rnd(130, 262);
                        tower(ctx, x, 516, w - 4, h, ['#1d1248', '#0d0824'], ['#6ff0ff', '#ff7ad0', '#ffe28a', '#a08aff'], 0.42);
                        if (!middle && n < names.length) {
                            const [text, c] = names[n++];
                            ctx.save();
                            ctx.translate(x + w / 2 - 2, 516 - h * 0.62);
                            ctx.rotate(-Math.PI / 2);
                            ctx.font = '900 19px Arial Black, Arial, sans-serif';
                            ctx.textAlign = 'center';
                            ctx.fillStyle = 'rgba(8,4,20,0.9)';
                            const tw = ctx.measureText(text).width;
                            ctx.fillRect(-tw / 2 - 7, -16, tw + 14, 24);
                            ctx.shadowColor = c;
                            ctx.shadowBlur = 24;
                            ctx.strokeStyle = c;
                            ctx.lineWidth = 1.6;
                            ctx.strokeRect(-tw / 2 - 7, -16, tw + 14, 24);
                            ctx.fillStyle = c;
                            ctx.fillText(text, 0, 3);
                            ctx.fillText(text, 0, 3);
                            ctx.restore();
                        }
                        x += w;
                    }
                }),
                layer(0.07, (ctx) => {
                    // Wet street in perspective
                    ctx.fillStyle = vertical(ctx, 508, 640, '#2a0d48', '#07030f');
                    ctx.fillRect(-M, 510, W + M * 2, 140);
                    light(ctx, () => {
                        for (let i = 0; i < 70; i++) {
                            const px = rnd(-M, W + M);
                            const g = ctx.createLinearGradient(0, 510, 0, rnd(550, 640));
                            const c = pick(['255,61,154', '61,240,255', '255,225,74', '160,110,255']);
                            g.addColorStop(0, `rgba(${c},0.36)`);
                            g.addColorStop(1, `rgba(${c},0)`);
                            ctx.fillStyle = g;
                            ctx.fillRect(px, 510, rnd(2, 9), 130);
                        }
                        ctx.strokeStyle = 'rgba(80,235,255,0.5)';
                        ctx.lineWidth = 1.3;
                        for (let i = -16; i <= 16; i++) {
                            ctx.beginPath();
                            ctx.moveTo(400 + i * 26, 511);
                            ctx.lineTo(400 + i * 118, 650);
                            ctx.stroke();
                        }
                        for (let i = 0; i < 9; i++) {
                            const y = 511 + 132 * (i / 8) ** 1.9;
                            ctx.beginPath();
                            ctx.moveTo(-M, y);
                            ctx.lineTo(W + M, y);
                            ctx.stroke();
                        }
                        ctx.fillStyle = 'rgba(255,110,200,0.8)';
                        ctx.fillRect(-M, 509, W + M * 2, 2);
                    });
                })
            ];
        },

        desert: () => {
            const dune = (ctx, base, amp, s, lit, shade) => {
                const top = (x) => base - Math.sin(x * 0.0065 + s) * amp - Math.sin(x * 0.0147 + s * 2.3) * amp * 0.36;
                ctx.beginPath();
                ctx.moveTo(-M, H + M);
                for (let x = -M; x <= W + M; x += 4) ctx.lineTo(x, top(x));
                ctx.lineTo(W + M, H + M);
                ctx.fillStyle = vertical(ctx, base - amp, base + 130, lit, shade);
                ctx.fill();
                ctx.save();
                ctx.clip();
                // Shadowed lee sides and wind ripples
                for (let x = -M; x < W + M; x += 4) {
                    const slope = top(x + 4) - top(x);
                    if (slope > 0.2) {
                        ctx.fillStyle = `rgba(66,22,44,${Math.min(0.42, slope * 0.34)})`;
                        ctx.fillRect(x, top(x), 4.5, 90);
                    }
                }
                ctx.lineWidth = 1;
                for (let r = 9; r < 150; r += 7) {
                    ctx.strokeStyle = r % 2 ? 'rgba(255,226,160,0.16)' : 'rgba(70,24,30,0.2)';
                    ctx.beginPath();
                    for (let x = -M; x <= W + M; x += 6) ctx.lineTo(x, top(x) + r + Math.sin(x * 0.05 + r) * 2.4);
                    ctx.stroke();
                }
                ctx.restore();
            };
            return [
                layer(0.01, (ctx) => {
                    sky(ctx, [[0, '#1c1546'], [0.28, '#5a2a6a'], [0.5, '#c0506a'], [0.66, '#f59a52'], [0.8, '#ffd27a'], [1, '#c87840']]);
                    stars(ctx, 170, 170, 7);
                    light(ctx, () => glow(ctx, 270, 398, 300, '255,214,120', 0.62));
                    ctx.fillStyle = '#fff0bc';
                    ctx.beginPath();
                    ctx.arc(270, 398, 48, 0, TAU);
                    ctx.fill();
                    for (let i = 0; i < 11; i++) {
                        ctx.fillStyle = `rgba(255,${Math.floor(rnd(120, 190))},140,${rnd(0.12, 0.3)})`;
                        ctx.beginPath();
                        ctx.ellipse(rnd(0, W), rnd(190, 330), rnd(70, 190), rnd(3, 9), 0, 0, TAU);
                        ctx.fill();
                    }
                    const mesa = (x, w, h, c, d) => {
                        ctx.fillStyle = vertical(ctx, 470 - h, 480, c, d);
                        ctx.beginPath();
                        ctx.moveTo(x - 24, 482);
                        ctx.lineTo(x + 6, 470 - h * 0.35);
                        ctx.lineTo(x + 12, 470 - h);
                        ctx.lineTo(x + w - 12, 470 - h + 5);
                        ctx.lineTo(x + w - 5, 470 - h * 0.35);
                        ctx.lineTo(x + w + 26, 482);
                        ctx.fill();
                        ctx.strokeStyle = 'rgba(60,16,42,0.28)';
                        ctx.lineWidth = 2;
                        [0.25, 0.5, 0.72].forEach((k) => {
                            ctx.beginPath();
                            ctx.moveTo(x + 9, 470 - h * k);
                            ctx.lineTo(x + w - 9, 470 - h * k + 3);
                            ctx.stroke();
                        });
                    };
                    mesa(10, 120, 96, '#9a4560', '#7a3350');
                    mesa(158, 44, 130, '#a34c60', '#7a3350');
                    mesa(420, 86, 78, '#a34c60', '#83384f');
                }),
                layer(0.03, (ctx) => {
                    [[610, 494, 154], [738, 500, 102], [508, 498, 66]].forEach(([x, y, h]) => {
                        ctx.fillStyle = vertical(ctx, y - h, y, '#f0b064', '#c47a48');
                        ctx.beginPath();
                        ctx.moveTo(x, y - h);
                        ctx.lineTo(x - h * 0.86, y + 8);
                        ctx.lineTo(x + h * 0.22, y + 8);
                        ctx.fill();
                        ctx.fillStyle = vertical(ctx, y - h, y, '#7c3a50', '#5a2844');
                        ctx.beginPath();
                        ctx.moveTo(x, y - h);
                        ctx.lineTo(x + h * 0.22, y + 8);
                        ctx.lineTo(x + h * 0.86, y + 8);
                        ctx.fill();
                        ctx.strokeStyle = 'rgba(70,24,30,0.22)';
                        ctx.lineWidth = 1;
                        for (let k = 0.12; k < 1; k += 0.075) {
                            ctx.beginPath();
                            ctx.moveTo(x - h * 0.86 * k, y - h + h * k);
                            ctx.lineTo(x + h * 0.86 * k, y - h + h * k);
                            ctx.stroke();
                        }
                    });
                    dune(ctx, 506, 20, 1.2, '#eaa75e', '#a85a40');
                    // Camel train on the crest
                    ctx.fillStyle = '#4a1f38';
                    [330, 366, 402].forEach((x) => {
                        ctx.save();
                        ctx.translate(x, 502);
                        ctx.beginPath();
                        ctx.ellipse(0, -13, 10, 5, 0, 0, TAU);
                        ctx.ellipse(-2, -18, 4, 5, 0, 0, TAU);
                        ctx.fill();
                        [-7, -4, 5, 8].forEach((l) => ctx.fillRect(l, -12, 1.7, 14));
                        ctx.lineWidth = 2.6;
                        ctx.strokeStyle = '#4a1f38';
                        ctx.beginPath();
                        ctx.moveTo(9, -14);
                        ctx.quadraticCurveTo(15, -12, 15, -22);
                        ctx.lineTo(19, -22);
                        ctx.stroke();
                        ctx.restore();
                    });
                }),
                layer(0.08, (ctx) => {
                    dune(ctx, 560, 28, 3.7, '#d98c4c', '#7c3a38');
                    dune(ctx, 606, 22, 5.4, '#a85c3e', '#45202e');
                    const cactus = (x, y, s) => {
                        const g = ctx.createLinearGradient(x - 9 * s, 0, x + 9 * s, 0);
                        g.addColorStop(0, '#5f8a4c');
                        g.addColorStop(1, '#1c3528');
                        const arm = (pts, w) => {
                            ctx.strokeStyle = g;
                            ctx.lineWidth = w * s;
                            ctx.beginPath();
                            pts.forEach(([a, b], i) => (i ? ctx.lineTo(x + a * s, y + b * s) : ctx.moveTo(x + a * s, y + b * s)));
                            ctx.stroke();
                        };
                        arm([[0, 6], [0, -92]], 17);
                        arm([[0, -36], [-25, -38], [-25, -66]], 11);
                        arm([[0, -50], [24, -52], [24, -82]], 11);
                        ctx.strokeStyle = 'rgba(16,34,22,0.45)';
                        ctx.lineWidth = 1.1 * s;
                        [-4, 0, 4].forEach((o) => {
                            ctx.beginPath();
                            ctx.moveTo(x + o * s, y);
                            ctx.lineTo(x + o * s, y - 94 * s);
                            ctx.stroke();
                        });
                    };
                    cactus(66, 604, 1.25);
                    cactus(748, 610, 1.5);
                    cactus(158, 616, 0.6);
                })
            ];
        },

        siege: () => [
            layer(0, (ctx) => {
                field(ctx, (x, y) => {
                    const wx = fbm(x * 0.004, y * 0.005, 41) * 2.8;
                    const wy = fbm(x * 0.004 + 7, y * 0.005, 44) * 2.8;
                    const a = Math.max(0, fbm(x * 0.0035 + wx, y * 0.004 + wy, 47) - 0.4) * 2.4;
                    const b = Math.max(0, fbm(x * 0.005 - wy, y * 0.006 + wx, 52) - 0.45) * 2.4;
                    return [6 + a * 40 + b * 105, 8 + a * 78 + b * 18, 22 + a * 130 + b * 96];
                });
                stars(ctx, 700, 560, 12);
                // Drifting capital-ship wrecks
                const hulk = (x, y, s, flip) => {
                    ctx.save();
                    ctx.translate(x, y);
                    ctx.scale(s * flip, s);
                    ctx.rotate(-0.12);
                    ctx.fillStyle = vertical(ctx, -20, 26, '#34425f', '#0b101d');
                    ctx.beginPath();
                    ctx.moveTo(-120, 6);
                    ctx.lineTo(-88, -10);
                    ctx.lineTo(-18, -13);
                    ctx.lineTo(-8, -29);
                    ctx.lineTo(16, -29);
                    ctx.lineTo(24, -13);
                    ctx.lineTo(84, -10);
                    ctx.lineTo(98, 2);
                    ctx.lineTo(80, 17);
                    ctx.lineTo(-58, 19);
                    ctx.fill();
                    ctx.fillStyle = 'rgba(160,200,255,0.6)';
                    for (let i = -80; i < 76; i += 8) if (rnd() > 0.4) ctx.fillRect(i, 2 + rnd(6), 3, 1.4);
                    light(ctx, () => glow(ctx, 100, 4, 24, '255,130,50', 0.75));
                    ctx.restore();
                };
                hulk(664, 352, 0.72, 1);
                hulk(120, 402, 0.46, -1);
                // The world being defended
                const cy = 1240;
                const r = 740;
                light(ctx, () => {
                    const g = ctx.createRadialGradient(400, cy, r - 6, 400, cy, r + 72);
                    g.addColorStop(0, 'rgba(90,200,255,0.75)');
                    g.addColorStop(0.24, 'rgba(50,130,255,0.3)');
                    g.addColorStop(1, 'rgba(30,70,200,0)');
                    ctx.fillStyle = g;
                    ctx.fillRect(-M, 380, W + M * 2, 270);
                });
                ctx.save();
                ctx.beginPath();
                ctx.arc(400, cy, r, 0, TAU);
                ctx.clip();
                field(ctx, (x, y) => {
                    const land = fbm(x * 0.013, y * 0.034, 61);
                    const cloud = Math.max(0, fbm(x * 0.017 + 5, y * 0.06, 66) - 0.5) * 2.6;
                    const d = Math.max(0.16, 1 - (Math.hypot(x - 400, y - cy) < r ? (r - Math.hypot(x - 400, y - cy)) / 120 : 0));
                    const base = land > 0.5 ? [34, 84, 58] : [12, 52, 104];
                    return base.map((v) => (v + cloud * 150) * d);
                }, 490, H + M, 2);
                light(ctx, () => {
                    for (let i = 0; i < 90; i++) glow(ctx, rnd(-M, W + M), rnd(536, 620), rnd(2, 6), '255,210,120', 0.6);
                });
                ctx.restore();
            })
        ]
    };

    return {
        margin: M,
        has: (name) => !!scenes[name],
        paint(name) {
            seed = 7 + name.length * 131;
            return scenes[name]();
        }
    };
})();
