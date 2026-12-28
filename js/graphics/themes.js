/**
 * Neon Shards worlds. Each has a palette, a painted scene (see backdrops.js)
 * and light ambient motion that keeps clear of the bricks.
 */
class ThemeManager {
    constructor(graphicsCore) {
        this.graphics = graphicsCore;
        this.themes = {
            space: {
                name: 'Space',
                backgroundColor: 0x070912,
                ambient: 'stars',
                colors: { paddle: 0x3fc8ff, ball: 0xe8fbff, bricks: [0x4a9eff, 0x7f7fff, 0xff4aff, 0xff7f7f, 0xffaa00, 0xffff00], particles: 0x00ccff }
            },
            underwater: {
                name: 'Underwater',
                backgroundColor: 0x041018,
                ambient: 'reef',
                colors: { paddle: 0x37e8d8, ball: 0xfff3a8, bricks: [0xff7a8a, 0xffa860, 0xffe066, 0x7dffb0, 0x55e0ff, 0x8fa8ff], particles: 0x88ddff }
            },
            jungle: {
                name: 'Jungle',
                backgroundColor: 0x0a2a0a,
                ambient: 'fireflies',
                colors: { paddle: 0xffc83a, ball: 0xfff0b0, bricks: [0xff5a5a, 0xff9340, 0xffd23f, 0xb6f04a, 0x4fe08a, 0x4ac8e8], particles: 0x88ff44 }
            },
            volcano: {
                name: 'Volcano',
                backgroundColor: 0x1a0a00,
                ambient: 'embers',
                colors: { paddle: 0xff7a35, ball: 0xfff0a0, bricks: [0xfff0a0, 0xffd040, 0xffa030, 0xff7030, 0xff4a4a, 0xd84a9a], particles: 0xff6600 }
            },
            neon: {
                name: 'Neon City',
                backgroundColor: 0x000011,
                ambient: 'traffic',
                colors: { paddle: 0xff3dd0, ball: 0x9ffcff, bricks: [0xff3dd0, 0x3df0ff, 0xffe84a, 0x9a6aff, 0x4affa0, 0xff7a4a], particles: 0xffffff }
            },
            desert: {
                name: 'Desert',
                backgroundColor: 0x2a1a0a,
                ambient: 'sand',
                colors: { paddle: 0x49d8c8, ball: 0xfff6d8, bricks: [0x49d8c8, 0x6fb8ff, 0xfff0c0, 0xffc04a, 0xff8a4a, 0xe85a6a], particles: 0xffcc44 }
            }
        };
        this.currentTheme = null;
        this.container = null;
        this.focus = 400;
        this.time = 0;
    }

    getThemeForLevel(level) {
        const keys = Object.keys(this.themes);
        return this.themes[keys[(Math.max(1, level) - 1) % keys.length]];
    }

    applyTheme(level) {
        const theme = this.getThemeForLevel(level);
        if (theme !== this.currentTheme || !this.container) {
            this.currentTheme = theme;
            this.createBackground(Object.keys(this.themes).find((k) => this.themes[k] === theme), theme);
        }
        return theme;
    }

    createBackground(key, theme) {
        const bg = this.graphics.getLayer('background');
        if (!bg) return;
        // Free only the paintings; the glow texture is shared with the ball effects
        if (this.container) {
            this.container.destroy({ children: true });
            this.painted.forEach((tex) => tex.destroy(true));
        }
        this.painted = [];
        this.container = new PIXI.Container();
        bg.addChild(this.container);
        const M = Backdrops.margin;
        this.layers = Backdrops.paint(key).map(({ canvas, depth }) => {
            const s = new PIXI.Sprite(PIXI.Texture.from(canvas));
            this.painted.push(s.texture);
            s.texture.source.scaleMode = 'linear';
            s.width = 800 + M * 2;
            s.height = 600 + M * 2;
            s.position.set(-M, -M);
            this.container.addChild(s);
            return { s, depth };
        });
        // Quiet the area behind the bricks so they always read clearly
        const veil = document.createElement('canvas');
        veil.width = 4;
        veil.height = 256;
        const ctx = veil.getContext('2d');
        const g = ctx.createLinearGradient(0, 0, 0, 256);
        g.addColorStop(0, 'rgba(4,5,16,0.52)');
        g.addColorStop(0.42, 'rgba(4,5,16,0.42)');
        g.addColorStop(0.72, 'rgba(4,5,16,0.12)');
        g.addColorStop(1, 'rgba(4,5,16,0.3)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 4, 256);
        const v = new PIXI.Sprite(PIXI.Texture.from(veil));
        this.painted.push(v.texture);
        v.width = 800;
        v.height = 600;
        this.container.addChild(v);
        this.movers = [];
        this[theme.ambient]();
    }

    dot(size, color, alpha, additive = true) {
        const s = new PIXI.Sprite(ShardsFx.glow());
        s.anchor.set(0.5);
        s.width = size;
        s.height = size;
        s.tint = color;
        s.alpha = alpha;
        if (additive) s.blendMode = 'add';
        this.container.addChild(s);
        return s;
    }

    drift(s, step) {
        this.movers.push({ s, step, p: Math.random() * 6.28 });
        s.position.set(Math.random() * 800, Math.random() * 600);
    }

    stars() {
        for (let i = 0; i < 26; i++) {
            this.drift(this.dot(5 + Math.random() * 7, 0xcfe4ff, 0.8), (m) => { m.s.alpha = 0.35 + 0.45 * Math.sin(this.time * 0.002 + m.p * 5); });
        }
        const comet = this.dot(90, 0xbfe6ff, 0);
        comet.height = 3;
        comet.rotation = 0.5;
        this.movers.push({
            s: comet, p: 0,
            step: (m) => {
                const t = (this.time % 9000) / 900;
                m.s.alpha = t < 1 ? Math.sin(t * Math.PI) * 0.9 : 0;
                m.s.position.set(120 + t * 430, 250 + t * 235);
            }
        });
    }

    reef() {
        for (let i = 0; i < 24; i++) {
            const r = 4 + Math.random() * 9;
            const b = new PIXI.Graphics();
            b.circle(0, 0, r).fill({ color: 0xbff6ff, alpha: 0.12 }).stroke({ width: 1.2, color: 0xd8ffff, alpha: 0.55 });
            b.circle(-r * 0.35, -r * 0.35, r * 0.22).fill({ color: 0xffffff, alpha: 0.7 });
            this.container.addChild(b);
            const v = 0.4 + Math.random() * 0.6;
            this.drift(b, (m, dt) => {
                m.s.y -= v * dt;
                m.s.x += Math.sin(this.time * 0.0015 + m.p) * 0.3 * dt;
                if (m.s.y < 300) m.s.alpha = Math.max(0, (m.s.y - 180) / 120);
                if (m.s.y < 180) {
                    m.s.position.set(Math.random() * 800, 620);
                    m.s.alpha = 1;
                }
            });
        }
        [[0xffb04a, 14, 0.7, 330], [0x7de0ff, 12, -0.5, 420]].forEach(([color, count, v, y]) => {
            for (let i = 0; i < count; i++) {
                const f = new PIXI.Graphics();
                f.ellipse(0, 0, 8, 3.8).fill({ color, alpha: 0.75 });
                f.poly([-6, 0, -13, -4.5, -13, 4.5]).fill({ color, alpha: 0.7 });
                f.circle(4.6, -0.9, 0.9).fill(0x06202c);
                f.scale.x = Math.sign(v);
                this.container.addChild(f);
                const ox = (i % 5) * 27 + Math.random() * 14;
                const oy = Math.floor(i / 5) * 17 + Math.random() * 12;
                this.drift(f, (m) => {
                    const span = 1000;
                    const x = (((this.time * v * 0.06 + ox) % span) + span) % span;
                    m.s.position.set(x - 100, y + oy + Math.sin(this.time * 0.002 + i) * 5);
                });
            }
        });
    }

    fireflies() {
        for (let i = 0; i < 26; i++) {
            this.drift(this.dot(13, 0xe6ff7a, 0.8), (m, dt) => {
                m.s.x += Math.sin(this.time * 0.0007 + m.p * 3) * 0.5 * dt;
                m.s.y += Math.cos(this.time * 0.0009 + m.p * 2) * 0.34 * dt;
                m.s.alpha = Math.max(0, Math.sin(this.time * 0.0018 + m.p * 4)) * 0.9;
                if (m.s.y < 280) m.s.y = 580;
            });
        }
    }

    embers() {
        for (let i = 0; i < 44; i++) {
            const v = 0.5 + Math.random();
            this.drift(this.dot(4 + Math.random() * 7, i % 2 ? 0xffb347 : 0xff5a22, 0.9), (m, dt) => {
                m.s.y -= v * dt;
                m.s.x += Math.sin(this.time * 0.001 + m.p) * 0.5 * dt;
                m.s.alpha = Math.min(0.9, Math.max(0, (m.s.y - 150) / 240));
                if (m.s.y < 150) m.s.position.set(Math.random() * 800, 615);
            });
        }
    }

    traffic() {
        for (let i = 0; i < 12; i++) {
            const right = i % 2 === 0;
            const s = this.dot(34, right ? 0xff5a7a : 0xbff6ff, 0.9);
            s.height = 5;
            const v = (0.06 + Math.random() * 0.07) * (right ? 1 : -1);
            const y = 350 + (i % 4) * 27;
            const o = Math.random() * 1000;
            this.movers.push({ s, p: 0, step: () => { s.position.set(((((this.time * v + o) % 920) + 920) % 920) - 60, y); } });
        }
    }

    sand() {
        for (let i = 0; i < 60; i++) {
            const s = this.dot(16 + Math.random() * 26, 0xffdfa0, 0.4);
            s.height = 2.5;
            const v = 1.2 + Math.random() * 2;
            this.drift(s, (m, dt) => {
                m.s.x += v * dt;
                m.s.y += Math.sin(this.time * 0.001 + m.p) * 0.2 * dt;
                if (m.s.x > 830) m.s.position.set(-30, 430 + Math.random() * 170);
                if (m.s.y < 420) m.s.y = 430 + Math.random() * 170;
            });
        }
    }

    update(_theme, focusX = 400, deltaMs = 16.67) {
        if (!this.container) return;
        this.time += deltaMs;
        const dt = Math.min(3, deltaMs / 16.67);
        this.focus += (focusX - this.focus) * 0.03 * dt;
        this.layers.forEach(({ s, depth }) => { s.x = -Backdrops.margin - (this.focus - 400) * depth; });
        this.movers.forEach((m) => m.step(m, dt));
    }
}
