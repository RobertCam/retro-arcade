/**
 * Neon Shards ball, paddle and powerup visuals. Every ball in play shares one
 * look, chosen from the active powerups:
 *   fire  - burning ball with a flame tail     slow  - ice crystal shedding frost
 *   catch - violet magnet orb with field rings multi - pink plasma with sparks
 */
class ShardsFx {
    constructor(game) {
        this.game = game;
        this.graphics = game.graphics;
        this.t = 0;
        const fg = this.graphics.getLayer('foreground');
        this.root = new PIXI.Container();
        this.trails = new PIXI.Container();
        this.gfx = new PIXI.Graphics();
        this.over = new PIXI.Graphics();
        this.balls = new PIXI.Container();
        this.root.addChild(this.gfx, this.trails, this.balls, this.over);
        fg.addChild(this.root);
        this.pool = [];
        this.live = [];
        this.ballViews = [];
        this.textures = {};
        this.paddleKey = '';
        this.paddle = new PIXI.Sprite();
        this.root.addChildAt(this.paddle, 0);
    }

    static glow() {
        if (!ShardsFx._glow) {
            ShardsFx._glow = ShardsFx.paint(64, 64, (ctx) => {
                const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
                g.addColorStop(0, 'rgba(255,255,255,1)');
                g.addColorStop(0.25, 'rgba(255,255,255,0.62)');
                g.addColorStop(0.6, 'rgba(255,255,255,0.16)');
                g.addColorStop(1, 'rgba(255,255,255,0)');
                ctx.fillStyle = g;
                ctx.fillRect(0, 0, 64, 64);
            });
        }
        return ShardsFx._glow;
    }

    static paint(w, h, draw) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        draw(c.getContext('2d'));
        const t = PIXI.Texture.from(c);
        t.source.scaleMode = 'linear';
        return t;
    }

    look() {
        const p = this.game.timedPower;
        if (p.fire > 0) return 'fire';
        if (p.slow > 0) return 'ice';
        if (p.catch > 0) return 'magnet';
        if (this.game.balls.length > 0) return 'plasma';
        return 'neon';
    }

    ballTexture(look) {
        const color = this.game.ball.color;
        const key = look === 'neon' ? `neon${color}` : look;
        if (this.textures[key]) return this.textures[key];
        const tones = {
            neon: ['#ffffff', color, '#123a66'],
            fire: ['#fffbe0', '#ffb020', '#c42600'],
            ice: ['#ffffff', '#9fe6ff', '#2a76c8'],
            magnet: ['#ffffff', '#c07bff', '#4a1296'],
            plasma: ['#ffffff', '#ff74e4', '#8a0f7e']
        }[look];
        this.textures[key] = ShardsFx.paint(96, 96, (ctx) => {
            const c = 48;
            const r = 40;
            const g = ctx.createRadialGradient(c - 13, c - 15, 2, c, c, r);
            g.addColorStop(0, tones[0]);
            g.addColorStop(0.45, tones[1]);
            g.addColorStop(1, tones[2]);
            ctx.fillStyle = g;
            ctx.beginPath();
            if (look === 'ice') {
                for (let i = 0; i < 8; i++) ctx.lineTo(c + Math.cos((i / 8) * 6.283 + 0.39) * (r + 3), c + Math.sin((i / 8) * 6.283 + 0.39) * (r + 3));
                ctx.closePath();
            } else ctx.arc(c, c, r, 0, 7);
            ctx.fill();
            ctx.save();
            ctx.clip();
            if (look === 'ice') {
                ctx.strokeStyle = 'rgba(255,255,255,0.85)';
                ctx.lineWidth = 2.6;
                for (let i = 0; i < 8; i++) {
                    const a = (i / 8) * 6.283 + 0.39;
                    ctx.beginPath();
                    ctx.moveTo(c - 5, c - 6);
                    ctx.lineTo(c + Math.cos(a) * 44, c + Math.sin(a) * 44);
                    ctx.stroke();
                    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.24)' : 'rgba(20,80,160,0.22)';
                    ctx.beginPath();
                    ctx.moveTo(c - 5, c - 6);
                    ctx.lineTo(c + Math.cos(a) * 44, c + Math.sin(a) * 44);
                    ctx.lineTo(c + Math.cos(a + 0.785) * 44, c + Math.sin(a + 0.785) * 44);
                    ctx.fill();
                }
            } else if (look === 'fire') {
                for (let i = 0; i < 13; i++) {
                    const a = i * 2.4;
                    ctx.strokeStyle = i % 2 ? 'rgba(120,14,0,0.6)' : 'rgba(255,240,150,0.75)';
                    ctx.lineWidth = 3 + (i % 3) * 2;
                    ctx.beginPath();
                    ctx.arc(c + Math.cos(a) * 17, c + Math.sin(a) * 17, 7 + (i % 4) * 5, a, a + 2.1);
                    ctx.stroke();
                }
            } else if (look === 'plasma' || look === 'magnet') {
                ctx.strokeStyle = 'rgba(255,255,255,0.55)';
                ctx.lineWidth = 2.6;
                for (let i = 0; i < 7; i++) {
                    let a = (i / 7) * 6.283;
                    ctx.beginPath();
                    ctx.moveTo(c, c);
                    for (let q = 8; q <= r; q += 8) {
                        a += i % 2 ? 0.26 : -0.26;
                        ctx.lineTo(c + Math.cos(a) * q, c + Math.sin(a) * q);
                    }
                    ctx.stroke();
                }
            }
            ctx.restore();
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.beginPath();
            ctx.ellipse(c - 14, c - 17, 9, 5.5, -0.7, 0, 7);
            ctx.fill();
        });
        return this.textures[key];
    }

    emit(x, y, vx, vy, size, life, from, to, o = {}) {
        if (this.live.length > 420) return;
        const s = this.pool.pop() || new PIXI.Sprite(ShardsFx.glow());
        s.texture = ShardsFx.glow();
        s.anchor.set(0.5);
        s.blendMode = o.solid ? 'normal' : 'add';
        s.visible = true;
        this.trails.addChild(s);
        this.live.push({ s, x, y, vx, vy, size, life, max: life, from, to, grow: o.grow ?? 0.2, lift: o.lift || 0 });
    }

    static mix(a, b, k) {
        const f = (sh) => Math.round(((a >> sh) & 255) * (1 - k) + ((b >> sh) & 255) * k) << sh;
        return f(16) | f(8) | f(0);
    }

    emitTrail(ball, look, dt) {
        const R = Math.random;
        const speed = Math.hypot(ball.vx, ball.vy) || 1;
        const steps = Math.max(1, Math.round(speed / 3));
        const bx = -ball.vx / speed;
        const by = -ball.vy / speed;
        const n = Math.min(3, dt);
        if (look === 'fire') {
            for (let i = 0; i < steps * 2; i++) {
                const k = R();
                this.emit(ball.x - ball.vx * n * k + (R() - 0.5) * 11, ball.y - ball.vy * n * k + (R() - 0.5) * 11,
                    bx * R() * 1.6 + (R() - 0.5), by * R() * 1.6 + (R() - 0.5) - 0.5, 25 + R() * 15, 260 + R() * 240, 0xffd060, 0xe02000, { lift: -0.05 });
            }
            if (R() < 0.5) this.emit(ball.x, ball.y, (R() - 0.5) * 4, (R() - 0.5) * 4 - 1, 6, 520, 0xffe9a0, 0xff5a00, { lift: -0.03 });
            if (R() < 0.4) this.emit(ball.x + bx * 22, ball.y + by * 22, (R() - 0.5) * 0.7, -0.6, 24, 620, 0x3a2620, 0x120c0a, { solid: true, grow: 1.5 });
        } else if (look === 'ice') {
            this.emit(ball.x, ball.y, (R() - 0.5) * 0.5, (R() - 0.5) * 0.5, 24, 520, 0x7fd4ff, 0x2a60d0);
            if (R() < 0.7) this.emit(ball.x + (R() - 0.5) * 16, ball.y + (R() - 0.5) * 16, (R() - 0.5) * 0.8, 0.4 + R() * 0.6, 7, 800, 0xffffff, 0xa8e4ff);
        } else if (look === 'magnet') {
            const a = this.t * 0.012 + R() * 6;
            this.emit(ball.x + Math.cos(a) * 20, ball.y + Math.sin(a) * 20, -Math.cos(a) * 0.9, -Math.sin(a) * 0.9, 9, 330, 0xe2b8ff, 0x7a2ae0);
            this.emit(ball.x, ball.y, 0, 0, 20, 260, 0xa060ff, 0x3a10a0);
        } else if (look === 'plasma') {
            for (let i = 0; i < steps; i++) this.emit(ball.x - ball.vx * n * (i / steps), ball.y - ball.vy * n * (i / steps), 0, 0, 21, 340, 0xff70e8, 0x6a20ff);
            if (R() < 0.35) this.emit(ball.x, ball.y, (R() - 0.5) * 5, (R() - 0.5) * 5, 6, 300, 0xffffff, 0xff50e0);
        } else {
            const c = parseInt(this.game.ball.color.slice(1), 16);
            for (let i = 0; i < steps; i++) this.emit(ball.x - ball.vx * n * (i / steps), ball.y - ball.vy * n * (i / steps), 0, 0, 16, 210, c, 0x2a60ff);
        }
    }

    burst(x, y, color, count = 16) {
        for (let i = 0; i < count; i++) {
            const a = Math.random() * 6.28;
            const v = 1 + Math.random() * 5;
            this.emit(x, y, Math.cos(a) * v, Math.sin(a) * v, 8 + Math.random() * 14, 280 + Math.random() * 300, color, color, { lift: 0.06 });
        }
    }

    drawPaddle() {
        const g = this.game;
        const p = g.paddle;
        const w = Math.round(p.width);
        const mode = `${g.timedPower.laser > 0 ? 'L' : ''}${g.timedPower.catch > 0 ? 'C' : ''}${g.paddlePowerUpActive ? 'W' : ''}`;
        const key = `${w}|${p.color}|${mode}`;
        if (key !== this.paddleKey) {
            this.paddleKey = key;
            const old = this.paddle.texture;
            const S = 3;
            const h = p.height;
            this.paddle.texture = ShardsFx.paint((w + 24) * S, (h + 28) * S, (ctx) => {
                ctx.scale(S, S);
                ctx.translate(12, 18);
                const tint = g.timedPower.catch > 0 ? '#c07bff' : g.paddlePowerUpActive ? '#3dff7a' : p.color;
                ctx.shadowColor = tint;
                ctx.shadowBlur = 26;
                const metal = ctx.createLinearGradient(0, 0, 0, h);
                metal.addColorStop(0, '#f4f8ff');
                metal.addColorStop(0.28, '#9aa8bd');
                metal.addColorStop(0.55, '#4b566b');
                metal.addColorStop(1, '#1d2433');
                ctx.fillStyle = metal;
                ctx.beginPath();
                ctx.roundRect(0, 0, w, h, h / 2);
                ctx.fill();
                ctx.shadowBlur = 9;
                ctx.fillStyle = tint;
                ctx.beginPath();
                ctx.roundRect(24, h * 0.32, w - 48, h * 0.34, 3);
                ctx.fill();
                ctx.fillStyle = 'rgba(255,255,255,0.75)';
                ctx.fillRect(28, h * 0.36, w - 56, 1.3);
                ctx.shadowBlur = 0;
                [0, w - 20].forEach((x) => {
                    const cap = ctx.createLinearGradient(0, 0, 0, h);
                    cap.addColorStop(0, '#ffffff');
                    cap.addColorStop(0.4, tint);
                    cap.addColorStop(1, '#141a28');
                    ctx.fillStyle = cap;
                    ctx.beginPath();
                    ctx.roundRect(x, 0, 20, h, h / 2);
                    ctx.fill();
                });
                if (g.timedPower.laser > 0) {
                    [10, w - 10].forEach((x) => {
                        ctx.fillStyle = '#2a3040';
                        ctx.fillRect(x - 6, -8, 12, 12);
                        ctx.fillStyle = '#c9d3e4';
                        ctx.fillRect(x - 4, -15, 8, 14);
                        ctx.fillStyle = '#ff3355';
                        ctx.shadowColor = '#ff3355';
                        ctx.shadowBlur = 14;
                        ctx.fillRect(x - 2.5, -17, 5, 6);
                        ctx.shadowBlur = 0;
                    });
                }
            });
            if (old && old !== PIXI.Texture.EMPTY) old.destroy(true);
            this.paddle.scale.set(1 / S);
        }
        this.paddle.position.set(p.x - 12, p.y - 18);
    }

    update(deltaMs, moving) {
        const g = this.game;
        const dt = Math.min(3, deltaMs / 16.67);
        this.t += deltaMs;
        const look = this.look();
        const all = g.gameState === 'menu' || g.gameState === 'gameOver' ? [] : [g.ball, ...g.balls];
        if (moving) all.forEach((b) => { if (!b.stuck || look !== 'neon') this.emitTrail(b, look, dt); });

        for (let i = this.live.length - 1; i >= 0; i--) {
            const p = this.live[i];
            p.life -= deltaMs;
            if (p.life <= 0) {
                p.s.visible = false;
                this.trails.removeChild(p.s);
                this.pool.push(p.s);
                this.live.splice(i, 1);
                continue;
            }
            p.vy += p.lift * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            const k = p.life / p.max;
            p.s.position.set(p.x, p.y);
            const size = p.size * (p.grow + (1 - p.grow) * k);
            p.s.width = size;
            p.s.height = size;
            p.s.alpha = k * (p.s.blendMode === 'add' ? 0.75 : 0.4);
            p.s.tint = ShardsFx.mix(p.to, p.from, k);
        }

        while (this.ballViews.length < all.length) {
            const halo = new PIXI.Sprite(ShardsFx.glow());
            halo.anchor.set(0.5);
            halo.blendMode = 'add';
            const s = new PIXI.Sprite();
            s.anchor.set(0.5);
            this.balls.addChild(halo, s);
            this.ballViews.push({ halo, s });
        }
        const tint = { neon: parseInt(g.ball.color.slice(1), 16), fire: 0xff7a18, ice: 0x58c0ff, magnet: 0xa050ff, plasma: 0xff50e0 }[look];
        this.ballViews.forEach(({ halo, s }, i) => {
            const b = all[i];
            halo.visible = s.visible = !!b;
            if (!b) return;
            const r = b.radius * (look === 'fire' || look === 'ice' ? 1.3 : 1.12);
            s.texture = this.ballTexture(look);
            s.position.set(b.x, b.y);
            s.width = s.height = r * 2.4;
            s.rotation = this.t * (look === 'fire' ? 0.012 : look === 'neon' ? 0 : 0.004);
            halo.position.set(b.x, b.y);
            halo.width = halo.height = r * (look === 'neon' ? 5 : 7.5) * (1 + Math.sin(this.t * 0.02 + i) * 0.08);
            halo.tint = tint;
            halo.alpha = 0.75;
        });

        const o = this.over;
        o.clear();
        if (look === 'magnet') {
            all.forEach((b) => {
                const k = (this.t * 0.0016) % 1;
                o.ellipse(b.x, b.y, 19, 7).stroke({ width: 1.6, color: 0xe2b8ff, alpha: 0.9 });
                o.circle(b.x, b.y, 26 - k * 15).stroke({ width: 1.6, color: 0xb070ff, alpha: k });
            });
        }
        const f = this.gfx;
        f.clear();
        if (g.shieldActive) {
            const y = g.height - 7;
            f.rect(0, y - 9, g.width, 18).fill({ color: 0x2affe0, alpha: 0.14 + Math.sin(this.t * 0.006) * 0.05 });
            f.rect(0, y - 2, g.width, 4).fill({ color: 0x9ffff0, alpha: 0.95 });
            const shift = (this.t * 0.03) % 32;
            for (let x = -32; x < g.width; x += 32) f.poly([x + shift, y - 8, x + shift + 16, y - 8, x + shift + 8, y + 7]).stroke({ width: 1.2, color: 0x7dffef, alpha: 0.6 });
        }
        g.lasers.forEach((l) => {
            f.roundRect(l.x - 5, l.y - 3, 10, l.h + 10, 5).fill({ color: 0xff2048, alpha: 0.35 });
            f.roundRect(l.x - 2, l.y, 4, l.h + 4, 2).fill(0xffd8dc);
        });
        this.drawPaddle();
        this.graphics.getLayer('foreground').addChild(this.root);
    }
}

/** Icons for capsules, bricks and the powerup timer (48 x 48 grid). */
const SHARD_ICONS = {
    MULTI_BALL(c) {
        [[15, 31], [33, 31], [24, 15]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); });
    },
    LARGE_PADDLE(c) {
        c.beginPath();
        c.roundRect(12, 19, 24, 10, 5);
        c.fill();
        [[9, 1], [39, -1]].forEach(([x, s]) => { c.beginPath(); c.moveTo(x - 8 * s, 24); c.lineTo(x, 15); c.lineTo(x, 33); c.fill(); });
    },
    EXTRA_LIFE(c) {
        c.beginPath();
        c.moveTo(24, 41);
        c.bezierCurveTo(-4, 21, 11, 2, 24, 15);
        c.bezierCurveTo(37, 2, 52, 21, 24, 41);
        c.fill();
    },
    SLOW_BALL(c) {
        c.lineWidth = 4;
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * 6.283;
            const at = (r, o = 0) => [24 + Math.cos(a + o) * r, 24 + Math.sin(a + o) * r];
            c.beginPath();
            c.moveTo(24, 24);
            c.lineTo(...at(18));
            c.moveTo(...at(11));
            c.lineTo(...at(17, 0.45));
            c.moveTo(...at(11));
            c.lineTo(...at(17, -0.45));
            c.stroke();
        }
    },
    FIREBALL(c) {
        c.beginPath();
        c.moveTo(25, 3);
        c.bezierCurveTo(28, 14, 41, 18, 39, 31);
        c.bezierCurveTo(37, 47, 11, 47, 9, 31);
        c.bezierCurveTo(8, 23, 14, 20, 15, 12);
        c.bezierCurveTo(19, 15, 20, 18, 20, 21);
        c.bezierCurveTo(25, 17, 26, 10, 25, 3);
        c.fill();
    },
    LASER(c) {
        [12, 30].forEach((x) => c.fillRect(x, 4, 6, 24));
        c.beginPath();
        c.roundRect(5, 32, 38, 10, 5);
        c.fill();
    },
    CATCH(c) {
        c.lineWidth = 10;
        c.lineCap = 'butt';
        c.beginPath();
        c.moveTo(12, 7);
        c.lineTo(12, 25);
        c.arc(24, 25, 12, Math.PI, 0, true);
        c.lineTo(36, 7);
        c.stroke();
    },
    SHIELD(c) {
        c.beginPath();
        c.moveTo(24, 4);
        c.lineTo(41, 11);
        c.bezierCurveTo(41, 29, 35, 38, 24, 44);
        c.bezierCurveTo(13, 38, 7, 29, 7, 11);
        c.fill();
    }
};

ShardsFx.icon = (type, size = 96, color = '#ffffff') => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    ctx.scale(size / 48, size / 48);
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    (SHARD_ICONS[type] || SHARD_ICONS.MULTI_BALL)(ctx);
    return c;
};

ShardsFx.capsule = (type, color) => {
    const cache = ShardsFx._caps || (ShardsFx._caps = {});
    if (cache[type] && !cache[type].destroyed && cache[type].source) return cache[type];
    cache[type] = ShardsFx.paint(180, 120, (ctx) => {
        ctx.shadowColor = color;
        ctx.shadowBlur = 22;
        const g = ctx.createLinearGradient(0, 24, 0, 96);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.22, color);
        g.addColorStop(1, '#141026');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(24, 24, 132, 72, 36);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.fillStyle = 'rgba(10,8,26,0.72)';
        ctx.beginPath();
        ctx.arc(90, 60, 30, 0, 7);
        ctx.fill();
        ctx.drawImage(ShardsFx.icon(type, 96), 67, 37, 46, 46);
    });
    return cache[type];
};
