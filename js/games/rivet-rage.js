/**
 * Rivet Rage — endless top-down auto-aim arena shooter.
 * Worker vs oligarch goons. Vampire Survivors-lite leveling.
 * This file is the rules: worlds live in rivet-sectors.js, visuals in rivet-view.js.
 */
const RIVET_RAGE = {
    playerSpeed: 2.4,
    playerRadius: 13,
    playerMaxHp: 5,
    iFrameMs: 850,
    // Mid pacing — first upgrade ~10–12 early goons
    xpBase: 22,
    xpGrowth: 1.42,
    maxWeapons: 4,
    maxEnemies: 48,
    maxParticles: 64,
    maxProjectiles: 80,
    pickupMagnet: 42,
    waveDurationMs: 20000,
    timeBonusPerSec: 2,
    wavesPerSector: 3,
    cell: 40
};

const RR_WEAPONS = {
    rivetGun: {
        id: 'rivetGun', name: 'Rivet Gun', desc: 'Auto bolts at nearest foe',
        maxLevel: 5, base: { cooldown: 340, damage: 14, range: 270, speed: 6.5, count: 1, pierce: 0 }
    },
    arcWelder: {
        id: 'arcWelder', name: 'Arc Welder', desc: 'Short-range welding cone',
        maxLevel: 5, base: { cooldown: 180, damage: 6, range: 90, arc: 0.9 }
    },
    nailburst: {
        id: 'nailburst', name: 'Nailburst', desc: 'Close shotgun spread',
        maxLevel: 5, base: { cooldown: 700, damage: 8, range: 140, speed: 5.5, count: 5, spread: 0.45 }
    },
    pneumaticSpike: {
        id: 'pneumaticSpike', name: 'Pneumatic Spike', desc: 'Slow piercing spike',
        maxLevel: 5, base: { cooldown: 1100, damage: 28, range: 340, speed: 7.5, count: 1, pierce: 3 }
    },
    orbitWrenches: {
        id: 'orbitWrenches', name: 'Orbit Wrenches', desc: 'Spinning melee wrenches',
        maxLevel: 3, base: { cooldown: 0, damage: 10, radius: 48, count: 1, spin: 0.045 }
    },
    forgeHammer: {
        id: 'forgeHammer', name: 'Forge Hammer', desc: 'Slam AoE around you',
        maxLevel: 5, base: { cooldown: 1600, damage: 22, range: 70 }
    },
    scrapSaw: {
        id: 'scrapSaw', name: 'Scrap Saw', desc: 'Bouncing buzz blade',
        maxLevel: 5, base: { cooldown: 900, damage: 14, range: 320, speed: 5.2, bounces: 3 }
    },
    greaseBomb: {
        id: 'greaseBomb', name: 'Grease Bomb', desc: 'Slowing oil puddles',
        maxLevel: 5, base: { cooldown: 2200, damage: 4, range: 220, radius: 48, duration: 2800 }
    },
    railRiveter: {
        id: 'railRiveter', name: 'Rail Riveter', desc: 'Piercing laser burst',
        maxLevel: 5, base: { cooldown: 1400, damage: 36, range: 420 }
    }
};

const RR_STATS = {
    moveSpeed: { id: 'moveSpeed', name: 'Steel Toes', desc: '+12% move speed' },
    maxHp: { id: 'maxHp', name: 'Hard Hat', desc: '+1 max HP & heal 1' },
    pickupRadius: { id: 'pickupRadius', name: 'Magnet Boots', desc: '+30% pickup radius' },
    armor: { id: 'armor', name: 'Thick Skin', desc: '+1 armor (less damage)' },
    damage: { id: 'damage', name: 'Hot Rivets', desc: '+15% all weapon damage' },
    fireRate: { id: 'fireRate', name: 'Grease Gun', desc: '+12% fire rate' },
    range: { id: 'range', name: 'Long Reach', desc: '+15% weapon range' },
    xpGain: { id: 'xpGain', name: 'Union Card', desc: '+20% XP from kills' },
    crit: { id: 'crit', name: 'Lucky Strike', desc: '+8% crit (2x damage)' },
    repair: { id: 'repair', name: 'Field Medic', desc: '8% chance to heal 1 on kill' },
    projectileSpeed: { id: 'projectileSpeed', name: 'Air Hose', desc: '+15% projectile speed' },
    // Run-defining powers
    pulseShield: { id: 'pulseShield', name: 'Pulse Shield', desc: 'Intermittent force bubble blocks hits' },
    dash: { id: 'dash', name: 'Jet Boots', desc: 'Shift/E dash (or upgrade dash)' },
    thorns: { id: 'thorns', name: 'Rivet Mail', desc: 'Contact enemies take spike damage' },
    chainKill: { id: 'chainKill', name: 'Spark Chain', desc: 'Kills arc damage to nearby foes' },
    berserk: { id: 'berserk', name: 'Overtime', desc: 'Low HP: +damage & speed' },
    magnetPulse: { id: 'magnetPulse', name: 'Scrap Magnet', desc: 'Periodic pull on pickups & foes' },
    ricochet: { id: 'ricochet', name: 'Bank Shot', desc: 'Shots bounce off walls once' },
    overclock: { id: 'overclock', name: 'Overclock', desc: 'Periodic fire-rate surge' }
};

/** Starting run archetypes — picked before each endless run */
const RR_RUNS = [
    {
        id: 'riveter',
        name: 'RIVETER',
        desc: 'Balanced starter. Rivet Gun ready.',
        color: 0xffaa33,
        weapons: ['rivetGun'],
        apply: (p, game) => {}
    },
    {
        id: 'sparkie',
        name: 'SPARKIE',
        desc: 'Arc Welder start. Short-range burn.',
        color: 0x66ddff,
        weapons: ['arcWelder'],
        apply: (p) => { p.damageMult *= 1.08; }
    },
    {
        id: 'sprinter',
        name: 'SPRINTER',
        desc: 'Jet Boots dash + move speed.',
        color: 0x88ff66,
        weapons: ['rivetGun'],
        apply: (p) => { p.speed *= 1.18; p.powers.dash = 1; }
    },
    {
        id: 'foreman',
        name: 'FOREMAN',
        desc: 'Pulse Shield + tougher hide.',
        color: 0xff66aa,
        weapons: ['rivetGun'],
        apply: (p) => {
            p.maxHp += 1;
            p.hp = p.maxHp;
            p.powers.pulseShield = 1;
        }
    },
    {
        id: 'sawbones',
        name: 'SAWBONES',
        desc: 'Scrap Saw + Bank Shot ricochet.',
        color: 0xcc8866,
        weapons: ['scrapSaw'],
        apply: (p) => { p.powers.ricochet = 1; }
    },
    {
        id: 'loader',
        name: 'LOADER',
        desc: 'Scrap Magnet pulse + bigger pickup pull.',
        color: 0xaaff66,
        weapons: ['rivetGun'],
        apply: (p) => {
            p.pickupRadius *= 1.4;
            p.powers.magnetPulse = 1;
        }
    }
];

const RR_ENEMIES = {
    // Early goons: ~2 rivet shots. Elite types unlock later and stay chunkier.
    goon: { hp: 22, speed: 0.95, radius: 13, xp: 3, score: 25, unlockWave: 1, deathColor: 0x4a7ad4 },
    bagger: { hp: 30, speed: 0.72, radius: 14, xp: 5, score: 40, unlockWave: 4, shootCd: 2000, deathColor: 0xffd700 },
    bruiser: { hp: 95, speed: 0.62, radius: 18, xp: 10, score: 80, unlockWave: 7, deathColor: 0xff4444 },
    drone: { hp: 16, speed: 1.85, radius: 12, xp: 5, score: 35, unlockWave: 10, deathColor: 0x44ff88 },
    // Guards the lift of every sector; never spawns at random
    tycoon: { hp: 420, speed: 0.8, radius: 26, xp: 40, score: 500, unlockWave: 999, shootCd: 1500, deathColor: 0xffd23f }
};

class RivetRageGame {
    constructor(canvas) {
        this.canvas = canvas;
        this.width = canvas.width || 800;
        this.height = canvas.height || 600;
        this.isPreview = canvas.id === 'rivet-rage-preview' || this.width < 400;
        this.onReady = null;
        this.touchControls = null;

        if (this.isPreview) {
            this.ctx = canvas.getContext('2d');
            this.graphics = null;
        } else {
            this.ctx = null;
            this.graphics = new ThreeGraphicsCore(canvas, {
                width: this.width,
                height: this.height,
                backgroundColor: 0x151c28,
                cameraMode: 'world3d'
            });
        }

        this.gameState = 'menu';
        this.keys = {};
        this.stickX = 0;
        this.stickY = 0;
        this.lastTime = 0;
        this.tickerCallback = null;
        this.rafId = null;
        this.shootSfxCd = 0;
        this.hitSfxCd = 0;
        this.statsPanelCd = 0;
        this.view = null;
        this.bannerMs = 0;
        this.bannerName = '';

        this.obstacles = [];
        this.resetRunState();
        this.setupInput();

        if (this.isPreview) {
            this.drawPreview();
            if (typeof this.onReady === 'function') this.onReady();
        } else {
            this.initGraphics();
        }
    }

    resetRunState() {
        this.score = 0;
        this.wave = 1;
        this.surviveMs = 0;
        this.kills = 0;
        this.level = 1;
        this.xp = 0;
        this.xpToNext = RIVET_RAGE.xpBase;
        this.timeBonusAcc = 0;

        this.player = {
            x: 0,
            y: 0,
            radius: RIVET_RAGE.playerRadius,
            speed: RIVET_RAGE.playerSpeed,
            hp: RIVET_RAGE.playerMaxHp,
            maxHp: RIVET_RAGE.playerMaxHp,
            armor: 0,
            pickupRadius: RIVET_RAGE.pickupMagnet,
            invincibleMs: 0,
            facing: 0,
            anim: 0,
            moving: false,
            damageMult: 1,
            cooldownMult: 1,
            rangeMult: 1,
            xpMult: 1,
            critChance: 0,
            repairChance: 0,
            projSpeedMult: 1,
            powers: {
                pulseShield: 0,
                dash: 0,
                thorns: 0,
                chainKill: 0,
                berserk: 0,
                magnetPulse: 0,
                ricochet: 0,
                overclock: 0
            },
            shieldActive: false,
            shieldTimer: 0,
            shieldCycle: 0,
            dashCd: 0,
            dashMs: 0,
            dashDirX: 0,
            dashDirY: 0,
            magnetTimer: 0,
            overclockTimer: 0,
            overclockActive: 0,
            runId: 'riveter'
        };

        this.weapons = [{ id: 'rivetGun', level: 1, cooldown: 0 }];
        this.projectiles = [];
        this.enemyBullets = [];
        this.enemies = [];
        this.pickups = [];
        this.orbs = [];
        this.zones = [];
        this.welderFlash = null;
        this.railFlash = null;
        this.hammerFlash = null;
        this.particles = [];
        this.waveTimer = 0;
        this.spawnTimer = 0;
        this.levelUpCards = [];
        this.selectedRun = this.selectedRun || 0;
        this.sector = 0;
        this.enterSector(0);
    }

    // ── Sectors ─────────────────────────────────────────────────────

    enterSector(index) {
        this.sector = index;
        const def = RR_SECTORS[index % RR_SECTORS.length];
        this.map = def;
        this.worldW = def.w;
        this.worldH = def.h;
        this.obstacles = def.solids.map((o) => ({ ...o }));
        this.barrels = def.barrels.map(([x, y]) => ({ x, y, radius: 15, hp: 1 }));
        this.caches = def.caches.map(([x, y]) => ({ x, y, radius: 22 }));
        this.vents = (def.vents || []).map((v) => ({ ...v, on: false }));
        this.liftOpen = false;
        this.sectorWaves = 0;
        this.enemies = [];
        this.enemyBullets = [];
        this.projectiles = [];
        this.zones = [];
        this.pickups = [];
        this.particles = [];
        this.player.x = def.start[0];
        this.player.y = def.start[1];
        this.player.invincibleMs = Math.max(this.player.invincibleMs, 1500);
        this.player.burnCd = 0;
        this.spawnTimer = Math.max(this.spawnTimer, 1400);
        this.announce(def.name);
        this.buildGrid();
        this.view?.buildSector();
    }

    announce(text) {
        this.bannerName = text;
        this.bannerMs = 2400;
    }

    inside(x, y, pad) {
        if (x < pad || y < pad || x > this.worldW - pad || y > this.worldH - pad) return false;
        if (!this.map.round) return true;
        const rx = this.worldW / 2 - pad;
        const ry = this.worldH / 2 - pad;
        return ((x - this.worldW / 2) / rx) ** 2 + ((y - this.worldH / 2) / ry) ** 2 <= 1;
    }

    keepInside(ent, pad) {
        ent.x = Math.max(pad, Math.min(this.worldW - pad, ent.x));
        ent.y = Math.max(pad, Math.min(this.worldH - pad, ent.y));
        if (!this.map.round) return;
        const nx = (ent.x - this.worldW / 2) / (this.worldW / 2 - pad);
        const ny = (ent.y - this.worldH / 2) / (this.worldH / 2 - pad);
        const d = Math.hypot(nx, ny);
        if (d > 1) {
            ent.x = this.worldW / 2 + (nx / d) * (this.worldW / 2 - pad);
            ent.y = this.worldH / 2 + (ny / d) * (this.worldH / 2 - pad);
        }
    }

    inRect(x, y, r) {
        return x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
    }

    /** Walkability grid; goons follow a distance field across it to get round walls. */
    buildGrid() {
        const S = RIVET_RAGE.cell;
        this.gridW = Math.ceil(this.worldW / S);
        this.gridH = Math.ceil(this.worldH / S);
        this.blocked = new Uint8Array(this.gridW * this.gridH);
        this.flow = new Int16Array(this.gridW * this.gridH).fill(-1);
        for (let gy = 0; gy < this.gridH; gy++) {
            for (let gx = 0; gx < this.gridW; gx++) {
                const x = (gx + 0.5) * S;
                const y = (gy + 0.5) * S;
                const near = (list, pad) => (list || []).some((o) => x > o.x - pad && x < o.x + o.w + pad && y > o.y - pad && y < o.y + o.h + pad);
                if (!this.inside(x, y, 20) || near(this.obstacles, 14) || near(this.map.molten, 6)) this.blocked[gy * this.gridW + gx] = 1;
            }
        }
        this.flowTimer = 0;
        this.updateFlow();
    }

    cellOf(x, y) {
        const S = RIVET_RAGE.cell;
        const gx = Math.max(0, Math.min(this.gridW - 1, Math.floor(x / S)));
        const gy = Math.max(0, Math.min(this.gridH - 1, Math.floor(y / S)));
        return gy * this.gridW + gx;
    }

    updateFlow() {
        const { gridW: W, gridH: H, blocked, flow } = this;
        flow.fill(-1);
        const queue = new Int32Array(W * H);
        const start = this.cellOf(this.player.x, this.player.y);
        let head = 0;
        let tail = 0;
        flow[start] = 0;
        queue[tail++] = start;
        while (head < tail) {
            const c = queue[head++];
            const x = c % W;
            const push = (n, ok) => {
                if (ok && flow[n] < 0 && !blocked[n]) {
                    flow[n] = flow[c] + 1;
                    queue[tail++] = n;
                }
            };
            push(c - 1, x > 0);
            push(c + 1, x < W - 1);
            push(c - W, c >= W);
            push(c + W, c < W * (H - 1));
        }
    }

    /** Unit direction an enemy should walk to reach the player. */
    headingFor(e) {
        const dx = this.player.x - e.x;
        const dy = this.player.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        const direct = { x: dx / d, y: dy / d };
        if (e.type === 'drone' || d < 60) return direct;
        if (!this.segmentHitsObstacle(e.x, e.y, this.player.x, this.player.y) && !this.crossesMolten(e.x, e.y, this.player.x, this.player.y)) return direct;
        const W = this.gridW;
        const c = this.cellOf(e.x, e.y);
        const cx = c % W;
        const cy = Math.floor(c / W);
        let best = this.flow[c] < 0 ? 32000 : this.flow[c];
        let to = null;
        for (let oy = -1; oy <= 1; oy++) {
            for (let ox = -1; ox <= 1; ox++) {
                const nx = cx + ox;
                const ny = cy + oy;
                if ((!ox && !oy) || nx < 0 || ny < 0 || nx >= W || ny >= this.gridH) continue;
                const f = this.flow[ny * W + nx];
                if (f < 0) continue;
                if (ox && oy && (this.blocked[cy * W + nx] || this.blocked[ny * W + cx])) continue;
                const cost = f + (ox && oy ? 0.4 : 0);
                if (cost < best) {
                    best = cost;
                    to = [nx, ny];
                }
            }
        }
        if (!to) return direct;
        const S = RIVET_RAGE.cell;
        const tx = (to[0] + 0.5) * S - e.x;
        const ty = (to[1] + 0.5) * S - e.y;
        const l = Math.hypot(tx, ty) || 1;
        return { x: tx / l, y: ty / l };
    }

    crossesMolten(x0, y0, x1, y1) {
        return (this.map.molten || []).some((m) => this.lineRect(x0, y0, x1, y1, m.x, m.y, m.w, m.h));
    }

    /** A free spot just outside the view, so nobody pops into existence on screen. */
    spawnPoint() {
        const p = this.player;
        for (let i = 0; i < 60; i++) {
            const a = Math.random() * Math.PI * 2;
            const d = 520 + Math.random() * 180 + i * 6;
            const x = p.x + Math.cos(a) * d;
            const y = p.y + Math.sin(a) * d * 0.85;
            if (!this.inside(x, y, 40)) continue;
            if (Math.abs(x - p.x) < 520 && y - p.y > -500 && y - p.y < 360) continue;
            const c = this.cellOf(x, y);
            if (!this.blocked[c] && this.flow[c] >= 0) return { x, y };
        }
        const [x, y] = this.map.lift;
        return { x, y };
    }

    updateSector(deltaTime) {
        const p = this.player;
        const dt = deltaTime / 16.67;
        this.flowTimer -= deltaTime;
        if (this.flowTimer <= 0) {
            this.flowTimer = 240;
            this.updateFlow();
        }

        for (const b of this.map.belts || []) {
            const carry = (e) => {
                if (e.type !== 'drone' && this.inRect(e.x, e.y, b)) this.moveCircle(e, b.vx * dt, b.vy * dt);
            };
            carry(p);
            this.enemies.forEach(carry);
        }

        p.burnCd = Math.max(0, (p.burnCd || 0) - deltaTime);
        for (const m of this.map.molten || []) {
            if (this.inRect(p.x, p.y, m) && p.dashMs <= 0) this.hurtPlayer(1);
            for (const e of this.enemies) {
                if (e.type === 'drone' || !this.inRect(e.x, e.y, m)) continue;
                e.burnCd = (e.burnCd || 0) - deltaTime;
                if (e.burnCd <= 0) {
                    e.burnCd = 260;
                    this.damageEnemy(e, 12);
                }
            }
        }

        for (const v of this.vents) {
            const t = (this.surviveMs + v.phase) % 4200;
            v.warn = t > 2300 && t <= 3000;
            v.on = t > 3000;
            if (!v.on) continue;
            if (Math.hypot(p.x - v.x, p.y - v.y) < v.r && p.dashMs <= 0) this.hurtPlayer(1);
            for (const e of this.enemies) {
                if (Math.hypot(e.x - v.x, e.y - v.y) < v.r) {
                    e.burnCd = (e.burnCd || 0) - deltaTime;
                    if (e.burnCd <= 0) {
                        e.burnCd = 300;
                        this.damageEnemy(e, 9);
                    }
                }
            }
        }

        for (let i = this.caches.length - 1; i >= 0; i--) {
            const c = this.caches[i];
            if (Math.hypot(p.x - c.x, p.y - c.y) > c.radius + p.radius) continue;
            this.caches.splice(i, 1);
            this.pickups.push({ x: c.x, y: c.y, type: 'hp', life: 20000, radius: 8 });
            for (let k = 0; k < 5; k++) {
                const a = (k / 5) * Math.PI * 2;
                this.pickups.push({ x: c.x + Math.cos(a) * 34, y: c.y + Math.sin(a) * 34, type: 'xp', value: 5, life: 20000, radius: 7 });
            }
            this.blast(c.x, c.y, 0xd9a050, 12);
        }

        if (this.liftOpen && Math.hypot(p.x - this.map.lift[0], p.y - this.map.lift[1]) < 46) {
            this.score += 250;
            p.hp = Math.min(p.maxHp, p.hp + 1);
            this.enterSector(this.sector + 1);
            if (typeof audioManager !== 'undefined') audioManager.playGameSfx('rivet-rage', 'levelup');
        }
    }

    blast(x, y, color, count) {
        this.particles.push({ x, y, vx: 0, vy: 0, life: 320, maxLife: 320, kind: 'ring', color, scale: 0.6 });
        for (let i = 0; i < count; i++) {
            if (this.particles.length >= RIVET_RAGE.maxParticles) this.particles.shift();
            const a = Math.random() * Math.PI * 2;
            const v = 1.5 + Math.random() * 4;
            this.particles.push({
                x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 300 + Math.random() * 300, maxLife: 600,
                kind: i % 3 ? 'spark' : 'debris', color, scale: 1 + Math.random()
            });
        }
    }

    explodeBarrel(b) {
        const i = this.barrels.indexOf(b);
        if (i < 0) return;
        this.barrels.splice(i, 1);
        const R = 125;
        this.blast(b.x, b.y, 0xff8a2a, 26);
        this.blast(b.x, b.y, 0xffe07a, 10);
        this.view?.flashLight(b.x, b.y);
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('rivet-rage', 'death');
        for (const e of this.enemies) {
            if (Math.hypot(e.x - b.x, e.y - b.y) < R + e.radius) this.damageEnemy(e, 90);
        }
        if (Math.hypot(this.player.x - b.x, this.player.y - b.y) < 70) this.hurtPlayer(1);
        this.barrels.filter((o) => Math.hypot(o.x - b.x, o.y - b.y) < R).forEach((o) => this.explodeBarrel(o));
    }

    // ── Lifecycle ───────────────────────────────────────────────────

    async initGraphics() {
        try {
            await this.graphics.init();
            if (!this.graphics.isInitialized || this.isDestroyed) return;
            this.screenEffects = this.graphics.getScreenEffects();
            this.view = new RivetView(this);
            this.startGameLoop();
            this.graphics.start();
            this.view.sync(16);
        } catch (err) {
            console.error('Rivet Rage graphics init error:', err);
        } finally {
            if (typeof this.onReady === 'function') this.onReady();
        }
    }

    startGameLoop() {
        const ticker = this.graphics.getTicker();
        if (ticker) {
            this.tickerCallback = (tickerObj) => {
                const deltaMs = Math.min(Math.max((tickerObj.deltaTime ?? 1) * 16.67, 1), 50);
                this.gameLoop(deltaMs);
            };
            ticker.add(this.tickerCallback);
        } else {
            this.gameLoop();
        }
    }

    setupInput() {
        this.keydownHandler = (e) => {
            if (arcadeDialogOpen()) return;
            const activeCanvas = document.getElementById('game-canvas');
            if (activeCanvas !== this.canvas) return;

            this.keys[e.code] = true;

            if (e.code === 'Space') {
                e.preventDefault();
                if (this.gameState === 'menu' || this.gameState === 'gameOver') {
                    this.gameState = 'pickrun';
                } else if (this.gameState === 'pickrun') {
                    this.startGame(RR_RUNS[this.selectedRun]?.id || 'riveter');
                } else if (this.gameState === 'playing') this.gameState = 'paused';
                else if (this.gameState === 'paused') this.gameState = 'playing';
            }
            if (e.code === 'KeyP' && (this.gameState === 'playing' || this.gameState === 'paused')) {
                this.togglePause();
            }
            if (e.code === 'KeyR') {
                this.gameState = 'pickrun';
            }
            if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') &&
                this.gameState === 'playing') {
                this.tryDash();
            }

            if (this.gameState === 'levelup') {
                if (e.code === 'Digit1' || e.code === 'Numpad1') this.pickCard(0);
                if (e.code === 'Digit2' || e.code === 'Numpad2') this.pickCard(1);
                if (e.code === 'Digit3' || e.code === 'Numpad3') this.pickCard(2);
            }
            if (this.gameState === 'pickrun') {
                if (e.code === 'Digit1' || e.code === 'Numpad1') this.selectedRun = 0;
                if (e.code === 'Digit2' || e.code === 'Numpad2') this.selectedRun = 1;
                if (e.code === 'Digit3' || e.code === 'Numpad3') this.selectedRun = 2;
                if (e.code === 'Digit4' || e.code === 'Numpad4') this.selectedRun = 3;
                if (e.code === 'Digit5' || e.code === 'Numpad5') this.selectedRun = 4;
                if (e.code === 'Digit6' || e.code === 'Numpad6') this.selectedRun = 5;
                if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
                    this.selectedRun = (this.selectedRun + RR_RUNS.length - 1) % RR_RUNS.length;
                }
                if (e.code === 'ArrowRight' || e.code === 'KeyD') {
                    this.selectedRun = (this.selectedRun + 1) % RR_RUNS.length;
                }
                if (e.code === 'ArrowUp' || e.code === 'KeyW') {
                    this.selectedRun = (this.selectedRun + RR_RUNS.length - 3) % RR_RUNS.length;
                }
                if (e.code === 'ArrowDown' || e.code === 'KeyS') {
                    this.selectedRun = (this.selectedRun + 3) % RR_RUNS.length;
                }
                this.selectedRun = Math.max(0, Math.min(RR_RUNS.length - 1, this.selectedRun));
            }
        };
        this.keyupHandler = (e) => {
            const activeCanvas = document.getElementById('game-canvas');
            if (activeCanvas !== this.canvas) return;
            this.keys[e.code] = false;
        };
        // Cards are HTML in the overlay; the canvas itself only starts the game
        this.clickHandler = () => {
            if (this.gameState === 'menu' || this.gameState === 'gameOver') this.gameState = 'pickrun';
            else if (this.gameState === 'paused') this.gameState = 'playing';
        };
        document.addEventListener('keydown', this.keydownHandler);
        document.addEventListener('keyup', this.keyupHandler);
        this.canvas.addEventListener('click', this.clickHandler);
    }

    startGame(runId = 'riveter') {
        this.resetRunState();
        const run = RR_RUNS.find((r) => r.id === runId) || RR_RUNS[0];
        this.player.runId = run.id;
        this.weapons = run.weapons.map((id) => ({ id, level: 1, cooldown: 0 }));
        run.apply(this.player, this);
        this.rebuildOrbs();
        this.gameState = 'playing';
        this.spawnWaveBurst(2);
        this.spawnTimer = 1600;
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('rivet-rage', 'start');
    }

    // ── Progression ─────────────────────────────────────────────────

    xpNeeded(level) {
        return Math.floor(RIVET_RAGE.xpBase * Math.pow(RIVET_RAGE.xpGrowth, level - 1));
    }

    addXp(amount) {
        this.xp += Math.ceil(amount * this.player.xpMult);
        this.tryLevelUp();
    }

    tryLevelUp() {
        if (this.gameState === 'levelup') return;
        if (this.xp < this.xpToNext) return;
        this.xp -= this.xpToNext;
        this.level++;
        this.xpToNext = this.xpNeeded(this.level);
        this.openLevelUp();
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('rivet-rage', 'levelup');
    }

    openLevelUp() {
        this.levelUpCards = this.rollCards(3);
        this.gameState = 'levelup';
    }

    rollCards(n) {
        const pool = [];
        const weaponFull = this.weapons.length >= RIVET_RAGE.maxWeapons;

        for (const def of Object.values(RR_WEAPONS)) {
            const owned = this.weapons.find((w) => w.id === def.id);
            if (owned) {
                if (owned.level < def.maxLevel) {
                    pool.push({ type: 'weapon', weaponId: def.id, upgrade: true, weight: 3 });
                }
            } else if (!weaponFull) {
                pool.push({ type: 'weapon', weaponId: def.id, upgrade: false, weight: 2 });
            }
        }
        for (const s of Object.values(RR_STATS)) {
            const spicy = ['pulseShield', 'dash', 'thorns', 'chainKill', 'berserk', 'magnetPulse', 'ricochet', 'overclock'];
            pool.push({ type: 'stat', statId: s.id, weight: spicy.includes(s.id) ? 2.6 : 1.8 });
        }

        const picks = [];
        const used = new Set();
        let guard = 0;
        while (picks.length < n && guard++ < 60) {
            const totalW = pool.reduce((a, c) => a + c.weight, 0);
            let r = Math.random() * totalW;
            let card = pool[0];
            for (const c of pool) {
                r -= c.weight;
                if (r <= 0) { card = c; break; }
            }
            const key = card.type === 'weapon' ? `w:${card.weaponId}` : `s:${card.statId}`;
            if (used.has(key)) continue;
            used.add(key);
            picks.push(card);
        }
        while (picks.length < n) picks.push({ type: 'stat', statId: 'damage' });
        return picks;
    }

    pickCard(index) {
        const card = this.levelUpCards[index];
        if (!card) return;
        if (card.type === 'weapon') {
            const owned = this.weapons.find((w) => w.id === card.weaponId);
            if (owned) owned.level++;
            else this.weapons.push({ id: card.weaponId, level: 1, cooldown: 0 });
            this.rebuildOrbs();
        } else {
            this.applyStat(card.statId);
        }
        this.levelUpCards = [];
        this.gameState = 'playing';
        this.tryLevelUp();
    }

    applyStat(statId) {
        const p = this.player;
        if (statId === 'moveSpeed') p.speed *= 1.12;
        if (statId === 'maxHp') {
            p.maxHp += 1;
            p.hp = Math.min(p.maxHp, p.hp + 1);
        }
        if (statId === 'pickupRadius') p.pickupRadius *= 1.3;
        if (statId === 'armor') p.armor += 1;
        if (statId === 'damage') p.damageMult *= 1.15;
        if (statId === 'fireRate') p.cooldownMult *= 0.88;
        if (statId === 'range') p.rangeMult *= 1.15;
        if (statId === 'xpGain') p.xpMult *= 1.2;
        if (statId === 'crit') p.critChance = Math.min(0.45, p.critChance + 0.08);
        if (statId === 'repair') p.repairChance = Math.min(0.35, p.repairChance + 0.08);
        if (statId === 'projectileSpeed') p.projSpeedMult *= 1.15;
        const powers = ['pulseShield', 'dash', 'thorns', 'chainKill', 'berserk', 'magnetPulse', 'ricochet', 'overclock'];
        if (powers.includes(statId)) {
            p.powers[statId] = (p.powers[statId] || 0) + 1;
        }
    }

    togglePause() {
        if (this.gameState === 'playing') this.gameState = 'paused';
        else if (this.gameState === 'paused') this.gameState = 'playing';
    }

    tryDash() {
        const p = this.player;
        if (!p.powers.dash || p.dashCd > 0 || p.dashMs > 0) return;
        let mx = 0;
        let my = 0;
        if (this.keys['ArrowLeft'] || this.keys['KeyA']) mx -= 1;
        if (this.keys['ArrowRight'] || this.keys['KeyD']) mx += 1;
        if (this.keys['ArrowUp'] || this.keys['KeyW']) my -= 1;
        if (this.keys['ArrowDown'] || this.keys['KeyS']) my += 1;
        mx += this.stickX || 0;
        my += this.stickY || 0;
        if (!mx && !my) {
            mx = Math.cos(p.facing);
            my = Math.sin(p.facing);
        } else {
            const len = Math.hypot(mx, my) || 1;
            mx /= len;
            my /= len;
        }
        p.dashDirX = mx;
        p.dashDirY = my;
        p.dashMs = 140 + p.powers.dash * 20;
        p.dashCd = Math.max(900, 2200 - p.powers.dash * 250);
        p.invincibleMs = Math.max(p.invincibleMs, p.dashMs + 80);
        for (let i = 0; i < 8; i++) {
            this.particles.push({
                x: p.x, y: p.y,
                vx: -mx * 2 + (Math.random() - 0.5),
                vy: -my * 2 + (Math.random() - 0.5),
                life: 200, maxLife: 200, kind: 'spark', color: 0x88ff66, scale: 1.2
            });
        }
    }

    updatePowers(deltaTime) {
        const p = this.player;
        p.dashCd = Math.max(0, p.dashCd - deltaTime);
        p.anim += deltaTime;

        // Pulse shield: off-cycle then on-cycle
        if (p.powers.pulseShield > 0) {
            const onMs = 900 + p.powers.pulseShield * 250;
            const offMs = Math.max(1800, 4200 - p.powers.pulseShield * 400);
            p.shieldCycle += deltaTime;
            if (p.shieldActive) {
                if (p.shieldCycle >= onMs) {
                    p.shieldActive = false;
                    p.shieldCycle = 0;
                }
            } else if (p.shieldCycle >= offMs) {
                p.shieldActive = true;
                p.shieldCycle = 0;
                for (let i = 0; i < 10; i++) {
                    const a = (i / 10) * Math.PI * 2;
                    this.particles.push({
                        x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18,
                        vx: Math.cos(a), vy: Math.sin(a),
                        life: 220, maxLife: 220, kind: 'spark', color: 0x66ccff, scale: 1.1
                    });
                }
            }
        } else {
            p.shieldActive = false;
        }

        // Magnet pulse
        if (p.powers.magnetPulse > 0) {
            p.magnetTimer += deltaTime;
            const period = Math.max(2800, 5200 - p.powers.magnetPulse * 500);
            if (p.magnetTimer >= period) {
                p.magnetTimer = 0;
                const pull = 40 + p.powers.magnetPulse * 18;
                for (const pk of this.pickups) {
                    const dx = p.x - pk.x;
                    const dy = p.y - pk.y;
                    const d = Math.hypot(dx, dy) || 1;
                    pk.x += (dx / d) * Math.min(pull, d);
                    pk.y += (dy / d) * Math.min(pull, d);
                }
                for (const e of this.enemies) {
                    const dx = p.x - e.x;
                    const dy = p.y - e.y;
                    const d = Math.hypot(dx, dy) || 1;
                    if (d < 220) {
                        e.x += (dx / d) * 10;
                        e.y += (dy / d) * 10;
                        e.slowMs = Math.max(e.slowMs || 0, 500);
                    }
                }
                this.particles.push({
                    x: p.x, y: p.y, vx: 0, vy: 0,
                    life: 260, maxLife: 260, kind: 'ring', color: 0xaaff66, scale: 0.5
                });
            }
        }

        // Overclock surge
        if (p.powers.overclock > 0) {
            if (p.overclockActive > 0) {
                p.overclockActive -= deltaTime;
            } else {
                p.overclockTimer += deltaTime;
                const period = Math.max(5000, 9000 - p.powers.overclock * 800);
                if (p.overclockTimer >= period) {
                    p.overclockTimer = 0;
                    p.overclockActive = 1800 + p.powers.overclock * 400;
                }
            }
        }
    }

    rebuildOrbs() {
        const wrench = this.weapons.find((w) => w.id === 'orbitWrenches');
        this.orbs = [];
        if (!wrench) return;
        const def = this.weaponStats(wrench);
        for (let i = 0; i < def.count; i++) {
            this.orbs.push({ angle: (Math.PI * 2 * i) / def.count, hitCd: 0 });
        }
    }

    weaponStats(weapon) {
        const base = { ...RR_WEAPONS[weapon.id].base };
        const lv = weapon.level;
        const p = this.player;
        if (weapon.id === 'rivetGun') {
            base.damage += (lv - 1) * 4;
            base.cooldown = Math.max(180, base.cooldown - (lv - 1) * 40);
            if (lv >= 3) base.count = 2;
            if (lv >= 5) base.count = 3;
        } else if (weapon.id === 'arcWelder') {
            base.damage += (lv - 1) * 2;
            base.range += (lv - 1) * 10;
            base.cooldown = Math.max(90, base.cooldown - (lv - 1) * 15);
        } else if (weapon.id === 'nailburst') {
            base.damage += (lv - 1) * 3;
            base.count += (lv - 1);
            base.cooldown = Math.max(400, base.cooldown - (lv - 1) * 50);
        } else if (weapon.id === 'pneumaticSpike') {
            base.damage += (lv - 1) * 8;
            base.pierce += lv >= 3 ? 1 : 0;
            base.cooldown = Math.max(700, base.cooldown - (lv - 1) * 60);
        } else if (weapon.id === 'orbitWrenches') {
            base.damage += (lv - 1) * 4;
            base.count = lv;
            base.radius += (lv - 1) * 8;
        } else if (weapon.id === 'forgeHammer') {
            base.damage += (lv - 1) * 6;
            base.range += (lv - 1) * 8;
            base.cooldown = Math.max(900, base.cooldown - (lv - 1) * 100);
        } else if (weapon.id === 'scrapSaw') {
            base.damage += (lv - 1) * 4;
            base.bounces += lv >= 3 ? 1 : 0;
            base.cooldown = Math.max(500, base.cooldown - (lv - 1) * 70);
        } else if (weapon.id === 'greaseBomb') {
            base.damage += (lv - 1) * 2;
            base.radius += (lv - 1) * 6;
            base.duration += (lv - 1) * 300;
            base.cooldown = Math.max(1400, base.cooldown - (lv - 1) * 120);
        } else if (weapon.id === 'railRiveter') {
            base.damage += (lv - 1) * 10;
            base.range += (lv - 1) * 20;
            base.cooldown = Math.max(800, base.cooldown - (lv - 1) * 80);
        }

        let dmgMult = p.damageMult;
        let cdMult = p.cooldownMult;
        if (p.powers.berserk > 0 && p.hp / p.maxHp <= 0.4) {
            dmgMult *= 1.2 + p.powers.berserk * 0.1;
            cdMult *= 0.85;
        }
        if (p.overclockActive > 0) cdMult *= 0.55;
        base.damage = Math.round(base.damage * dmgMult);
        base.cooldown = Math.max(60, Math.round(base.cooldown * cdMult));
        if (base.range) base.range *= p.rangeMult;
        if (base.radius && weapon.id === 'orbitWrenches') base.radius *= p.rangeMult;
        if (base.speed) base.speed *= p.projSpeedMult;
        return base;
    }

    rollDamage(base) {
        if (Math.random() < this.player.critChance) return { dmg: base * 2, crit: true };
        return { dmg: base, crit: false };
    }

    // ── Update ──────────────────────────────────────────────────────

    gameLoop(currentTime = 0) {
        if (this.isPreview) {
            this.drawPreview();
            return;
        }
        let deltaTime;
        if (typeof currentTime === 'number' && currentTime > 100) {
            if (!this.lastTime) this.lastTime = currentTime;
            deltaTime = Math.min(currentTime - this.lastTime, 50);
            this.lastTime = currentTime;
            this.update(deltaTime);
            this.rafId = requestAnimationFrame((t) => this.gameLoop(t));
            return;
        }
        deltaTime = currentTime || 16.67;
        this.update(deltaTime);
        this.view?.sync(deltaTime);
    }

    update(deltaTime) {
        this.shootSfxCd = Math.max(0, this.shootSfxCd - deltaTime);
        this.hitSfxCd = Math.max(0, this.hitSfxCd - deltaTime);
        this.statsPanelCd -= deltaTime;

        this.touchControls?.setLive(this.gameState === 'playing');

        if (this.gameState === 'playing') {
            this.surviveMs += deltaTime;
            this.timeBonusAcc += deltaTime;
            while (this.timeBonusAcc >= 1000) {
                this.timeBonusAcc -= 1000;
                this.score += RIVET_RAGE.timeBonusPerSec;
            }
            this.updatePlayer(deltaTime);
            this.updateSector(deltaTime);
            this.updatePowers(deltaTime);
            this.updateWeapons(deltaTime);
            this.updateProjectiles(deltaTime);
            this.updateEnemyBullets(deltaTime);
            this.updateZones(deltaTime);
            this.updateEnemies(deltaTime);
            this.updateWaves(deltaTime);
            this.updatePickups(deltaTime);
            this.updateParticles(deltaTime);
        }
        if (this.statsPanelCd <= 0) {
            this.statsPanelCd = 200;
            this.updateStatsPanel();
        }
    }

    updatePlayer(deltaTime) {
        const dt = deltaTime / 16.67;
        const p = this.player;
        let speed = p.speed;
        if (p.powers.berserk > 0 && p.hp / p.maxHp <= 0.4) {
            speed *= 1.15 + p.powers.berserk * 0.05;
        }

        if (p.dashMs > 0) {
            p.dashMs -= deltaTime;
            this.moveCircle(p, p.dashDirX * 7.5 * dt, p.dashDirY * 7.5 * dt);
            p.moving = true;
        } else {
            let mx = 0;
            let my = 0;
            if (this.keys['ArrowLeft'] || this.keys['KeyA']) mx -= 1;
            if (this.keys['ArrowRight'] || this.keys['KeyD']) mx += 1;
            if (this.keys['ArrowUp'] || this.keys['KeyW']) my -= 1;
            if (this.keys['ArrowDown'] || this.keys['KeyS']) my += 1;
            mx += this.stickX || 0;
            my += this.stickY || 0;
            p.moving = !!(mx || my);
            if (mx || my) {
                const len = Math.hypot(mx, my) || 1;
                mx /= len;
                my /= len;
                p.facing = Math.atan2(my, mx);
                this.moveCircle(p, mx * speed * dt, my * speed * dt);
            }
        }
        p.invincibleMs = Math.max(0, p.invincibleMs - deltaTime);
    }

    moveCircle(ent, dx, dy) {
        ent.x += dx;
        this.resolveObstacles(ent);
        ent.y += dy;
        this.resolveObstacles(ent);
        this.keepInside(ent, ent.radius + 4);
    }

    resolveObstacles(ent) {
        for (const o of this.obstacles) {
            const nearestX = Math.max(o.x, Math.min(ent.x, o.x + o.w));
            const nearestY = Math.max(o.y, Math.min(ent.y, o.y + o.h));
            let ox = ent.x - nearestX;
            let oy = ent.y - nearestY;
            const dist = Math.hypot(ox, oy);
            if (dist < ent.radius && dist > 0.001) {
                const push = (ent.radius - dist) / dist;
                ent.x += ox * push;
                ent.y += oy * push;
            } else if (dist === 0) {
                ent.x = o.x - ent.radius - 1;
            }
        }
    }

    segmentHitsObstacle(x0, y0, x1, y1) {
        for (const o of this.obstacles) {
            if (this.lineRect(x0, y0, x1, y1, o.x, o.y, o.w, o.h)) return true;
        }
        return false;
    }

    lineRect(x1, y1, x2, y2, rx, ry, rw, rh) {
        return this.lineLine(x1, y1, x2, y2, rx, ry, rx + rw, ry) ||
            this.lineLine(x1, y1, x2, y2, rx + rw, ry, rx + rw, ry + rh) ||
            this.lineLine(x1, y1, x2, y2, rx, ry + rh, rx + rw, ry + rh) ||
            this.lineLine(x1, y1, x2, y2, rx, ry, rx, ry + rh) ||
            (x1 > rx && x1 < rx + rw && y1 > ry && y1 < ry + rh);
    }

    lineLine(x1, y1, x2, y2, x3, y3, x4, y4) {
        const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
        if (Math.abs(den) < 1e-8) return false;
        const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den;
        const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / den;
        return t >= 0 && t <= 1 && u >= 0 && u <= 1;
    }

    nearestEnemy(range) {
        let best = null;
        let bestD = range;
        for (const e of this.enemies) {
            const d = Math.hypot(e.x - this.player.x, e.y - this.player.y);
            if (d < bestD && !this.segmentHitsObstacle(this.player.x, this.player.y, e.x, e.y)) {
                bestD = d;
                best = e;
            }
        }
        return best;
    }

    updateWeapons(deltaTime) {
        this.welderFlash = null;
        this.railFlash = null;
        this.hammerFlash = Math.max(0, (this.hammerFlash || 0) - deltaTime);

        for (const weapon of this.weapons) {
            const stats = this.weaponStats(weapon);
            if (weapon.id === 'orbitWrenches') {
                this.updateOrbs(deltaTime, stats);
                continue;
            }
            weapon.cooldown = Math.max(0, weapon.cooldown - deltaTime);
            if (weapon.cooldown > 0) continue;

            if (weapon.id === 'arcWelder') {
                const target = this.nearestEnemy(stats.range);
                if (!target) continue;
                weapon.cooldown = stats.cooldown;
                this.fireWelder(target, stats);
            } else if (weapon.id === 'forgeHammer') {
                if (!this.nearestEnemy(stats.range * 1.2)) continue;
                weapon.cooldown = stats.cooldown;
                this.fireHammer(stats);
            } else if (weapon.id === 'greaseBomb') {
                const target = this.nearestEnemy(stats.range);
                if (!target) continue;
                weapon.cooldown = stats.cooldown;
                this.fireGrease(target, stats);
            } else if (weapon.id === 'railRiveter') {
                const target = this.nearestEnemy(stats.range);
                if (!target) continue;
                weapon.cooldown = stats.cooldown;
                this.fireRail(target, stats);
            } else if (weapon.id === 'scrapSaw') {
                const target = this.nearestEnemy(stats.range);
                if (!target) continue;
                weapon.cooldown = stats.cooldown;
                this.fireSaw(target, stats);
            } else {
                const target = this.nearestEnemy(stats.range);
                if (!target) continue;
                weapon.cooldown = stats.cooldown;
                this.fireProjectileWeapon(weapon.id, target, stats);
            }
        }
    }

    fireWelder(target, stats) {
        const ang = Math.atan2(target.y - this.player.y, target.x - this.player.x);
        this.welderFlash = { angle: ang, range: stats.range, arc: stats.arc, life: 80 };
        for (const e of this.enemies) {
            const dx = e.x - this.player.x;
            const dy = e.y - this.player.y;
            const dist = Math.hypot(dx, dy);
            if (dist > stats.range) continue;
            let diff = Math.atan2(dy, dx) - ang;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            if (Math.abs(diff) <= stats.arc / 2) this.damageEnemy(e, stats.damage);
        }
        this.playShoot();
    }

    fireHammer(stats) {
        this.hammerFlash = 180;
        for (const e of this.enemies) {
            if (Math.hypot(e.x - this.player.x, e.y - this.player.y) <= stats.range + e.radius) {
                this.damageEnemy(e, stats.damage);
                const ang = Math.atan2(e.y - this.player.y, e.x - this.player.x);
                e.x += Math.cos(ang) * 8;
                e.y += Math.sin(ang) * 8;
            }
        }
        this.playShoot();
    }

    fireGrease(target, stats) {
        this.zones.push({
            x: target.x,
            y: target.y,
            radius: stats.radius,
            damage: stats.damage,
            life: stats.duration,
            tick: 0
        });
        this.playShoot();
    }

    fireRail(target, stats) {
        const ang = Math.atan2(target.y - this.player.y, target.x - this.player.x);
        const x2 = this.player.x + Math.cos(ang) * stats.range;
        const y2 = this.player.y + Math.sin(ang) * stats.range;
        this.railFlash = { x1: this.player.x, y1: this.player.y, x2, y2, life: 100 };
        for (const e of this.enemies) {
            if (this.pointNearSegment(e.x, e.y, this.player.x, this.player.y, x2, y2, e.radius + 6)) {
                this.damageEnemy(e, stats.damage);
            }
        }
        this.playShoot();
    }

    pointNearSegment(px, py, x1, y1, x2, y2, thresh) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len2 = dx * dx + dy * dy || 1;
        let t = ((px - x1) * dx + (py - y1) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = x1 + t * dx;
        const cy = y1 + t * dy;
        return Math.hypot(px - cx, py - cy) <= thresh;
    }

    fireSaw(target, stats) {
        const ang = Math.atan2(target.y - this.player.y, target.x - this.player.x);
        if (this.projectiles.length >= RIVET_RAGE.maxProjectiles) return;
        this.projectiles.push({
            x: this.player.x,
            y: this.player.y,
            vx: Math.cos(ang) * stats.speed,
            vy: Math.sin(ang) * stats.speed,
            damage: stats.damage,
            pierce: 99,
            bounces: stats.bounces,
            life: 2200,
            radius: 8,
            kind: 'saw',
            hit: new Set(),
            spin: 0
        });
        this.playShoot();
    }

    fireProjectileWeapon(id, target, stats) {
        const baseAng = Math.atan2(target.y - this.player.y, target.x - this.player.x);
        const count = stats.count || 1;
        const spread = stats.spread || 0;
        for (let i = 0; i < count; i++) {
            if (this.projectiles.length >= RIVET_RAGE.maxProjectiles) break;
            let ang = baseAng;
            if (count > 1) ang = baseAng - spread / 2 + (spread * i) / (count - 1);
            this.projectiles.push({
                x: this.player.x,
                y: this.player.y,
                vx: Math.cos(ang) * stats.speed,
                vy: Math.sin(ang) * stats.speed,
                damage: stats.damage,
                pierce: stats.pierce || 0,
                life: 900,
                radius: id === 'pneumaticSpike' ? 5 : 3,
                kind: id === 'pneumaticSpike' ? 'spike' : id === 'nailburst' ? 'nail' : 'bolt',
                ricochets: this.player.powers.ricochet || 0,
                hit: new Set()
            });
        }
        this.playShoot();
    }

    updateOrbs(deltaTime, stats) {
        if (!this.orbs.length) this.rebuildOrbs();
        const dt = deltaTime / 16.67;
        for (let i = 0; i < this.orbs.length; i++) {
            const orb = this.orbs[i];
            orb.angle += stats.spin * dt * (1 + (stats.count - 1) * 0.1);
            orb.hitCd = Math.max(0, orb.hitCd - deltaTime);
            orb.x = this.player.x + Math.cos(orb.angle) * stats.radius;
            orb.y = this.player.y + Math.sin(orb.angle) * stats.radius;
            if (orb.hitCd > 0) continue;
            for (const e of this.enemies) {
                if (Math.hypot(e.x - orb.x, e.y - orb.y) < e.radius + 10) {
                    this.damageEnemy(e, stats.damage);
                    orb.hitCd = 220;
                }
            }
        }
    }

    playShoot() {
        if (this.shootSfxCd > 0) return;
        this.shootSfxCd = 90;
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('rivet-rage', 'shoot');
    }

    updateProjectiles(deltaTime) {
        const dt = deltaTime / 16.67;
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            const nx = p.x + p.vx * dt;
            const ny = p.y + p.vy * dt;
            if (p.kind === 'saw') {
                p.spin = (p.spin || 0) + 0.4 * dt;
                // Bounce on walls / obstacles
                let bounced = false;
                if (!this.inside(nx, p.y, 12)) { p.vx *= -1; bounced = true; }
                if (!this.inside(p.x, ny, 12)) { p.vy *= -1; bounced = true; }
                if (this.segmentHitsObstacle(p.x, p.y, nx, ny)) {
                    p.vx *= -1; p.vy *= -1; bounced = true;
                }
                if (bounced) {
                    p.bounces--;
                    p.hit = new Set();
                    if (p.bounces < 0) {
                        this.projectiles.splice(i, 1);
                        continue;
                    }
                }
                p.x += p.vx * dt;
                p.y += p.vy * dt;
            } else {
                let bounced = false;
                if (!this.inside(nx, p.y, 8)) { p.vx *= -1; bounced = true; }
                if (!this.inside(p.x, ny, 8)) { p.vy *= -1; bounced = true; }
                if (this.segmentHitsObstacle(p.x, p.y, nx, ny)) {
                    p.vx *= -1;
                    p.vy *= -1;
                    bounced = true;
                }
                if (bounced) {
                    if ((p.ricochets || 0) > 0) {
                        p.ricochets--;
                        p.hit = new Set();
                        p.x += p.vx * dt;
                        p.y += p.vy * dt;
                    } else {
                        this.projectiles.splice(i, 1);
                        continue;
                    }
                } else {
                    p.x = nx;
                    p.y = ny;
                }
            }
            p.life -= deltaTime;
            if (p.life <= 0) {
                this.projectiles.splice(i, 1);
                continue;
            }
            const barrel = this.barrels.find((b) => Math.hypot(b.x - p.x, b.y - p.y) < b.radius + p.radius);
            if (barrel) {
                this.projectiles.splice(i, 1);
                this.explodeBarrel(barrel);
                continue;
            }
            for (const e of this.enemies) {
                if (p.hit.has(e)) continue;
                if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius) {
                    this.damageEnemy(e, p.damage);
                    p.hit.add(e);
                    if (p.pierce <= 0) {
                        this.projectiles.splice(i, 1);
                        break;
                    }
                    p.pierce--;
                }
            }
        }
    }

    updateEnemyBullets(deltaTime) {
        const dt = deltaTime / 16.67;
        for (let i = this.enemyBullets.length - 1; i >= 0; i--) {
            const b = this.enemyBullets[i];
            const nx = b.x + b.vx * dt;
            const ny = b.y + b.vy * dt;
            if (this.segmentHitsObstacle(b.x, b.y, nx, ny)) {
                this.enemyBullets.splice(i, 1);
                continue;
            }
            b.x = nx;
            b.y = ny;
            b.life -= deltaTime;
            if (b.life <= 0) {
                this.enemyBullets.splice(i, 1);
                continue;
            }
            if (this.player.invincibleMs <= 0 &&
                Math.hypot(b.x - this.player.x, b.y - this.player.y) < this.player.radius + b.radius) {
                this.hurtPlayer(1);
                this.enemyBullets.splice(i, 1);
            }
        }
    }

    updateZones(deltaTime) {
        for (let i = this.zones.length - 1; i >= 0; i--) {
            const z = this.zones[i];
            z.life -= deltaTime;
            z.tick -= deltaTime;
            if (z.life <= 0) {
                this.zones.splice(i, 1);
                continue;
            }
            if (z.tick <= 0) {
                z.tick = 280;
                for (const e of this.enemies) {
                    if (Math.hypot(e.x - z.x, e.y - z.y) < z.radius + e.radius) {
                        this.damageEnemy(e, z.damage);
                        e.slowMs = 400;
                    }
                }
            }
        }
    }

    updateEnemies(deltaTime) {
        const dt = deltaTime / 16.67;
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            if (e.hp <= 0) {
                this.onEnemyKilled(e);
                this.enemies.splice(i, 1);
                continue;
            }
            e.flash = Math.max(0, (e.flash || 0) - deltaTime);
            e.slowMs = Math.max(0, (e.slowMs || 0) - deltaTime);
            const spd = e.speed * (e.slowMs > 0 ? 0.45 : 1);

            const dx = this.player.x - e.x;
            const dy = this.player.y - e.y;
            const dist = Math.hypot(dx, dy) || 1;
            const go = this.headingFor(e);
            e.facing = Math.atan2(go.y, go.x);
            // Far-off stragglers rejoin near the action
            if (dist > 1150) Object.assign(e, this.spawnPoint());

            if (e.type === 'bagger' || e.type === 'tycoon') {
                e.shootCd = (e.shootCd || 0) - deltaTime;
                const sees = !this.segmentHitsObstacle(e.x, e.y, this.player.x, this.player.y);
                const reach = e.type === 'tycoon' ? 330 : 230;
                if (e.type === 'tycoon' || dist > 160 || !sees) {
                    this.moveCircle(e, go.x * spd * dt, go.y * spd * dt);
                }
                if (e.shootCd <= 0 && sees && dist < reach) {
                    e.shootCd = e.shootInterval;
                    const fan = e.type === 'tycoon' ? [-0.5, -0.25, 0, 0.25, 0.5] : [0];
                    fan.forEach((o) => {
                        const ang = Math.atan2(dy, dx) + o;
                        this.enemyBullets.push({
                            x: e.x, y: e.y,
                            vx: Math.cos(ang) * 3.2, vy: Math.sin(ang) * 3.2,
                            radius: 5, life: 2500
                        });
                    });
                }
            } else {
                this.moveCircle(e, go.x * spd * dt, go.y * spd * dt);
            }

            e.thornHitCd = Math.max(0, (e.thornHitCd || 0) - deltaTime);
            if (Math.hypot(e.x - this.player.x, e.y - this.player.y) < e.radius + this.player.radius - 2) {
                if (this.player.powers.thorns > 0 && e.thornHitCd <= 0) {
                    this.damageEnemy(e, 6 + this.player.powers.thorns * 4);
                    e.thornHitCd = 280;
                }
                if (this.player.invincibleMs <= 0) {
                    this.hurtPlayer(e.type === 'bruiser' || e.type === 'tycoon' ? 2 : 1, e);
                }
            }
        }
    }

    damageEnemy(e, amount) {
        const roll = this.rollDamage(amount);
        e.hp -= roll.dmg;
        e.flash = 80;
        this.spawnHitParticle(e.x, e.y, roll.crit);
        if (this.hitSfxCd <= 0 && typeof audioManager !== 'undefined') {
            this.hitSfxCd = 50;
            audioManager.playGameSfx('rivet-rage', 'hit');
        }
    }

    onEnemyKilled(e) {
        this.kills++;
        this.score += e.score;
        this.addXp(e.xp);
        this.spawnDeathBurst(e);
        if (this.player.powers.chainKill > 0 && !e._chained) {
            const radius = 70 + this.player.powers.chainKill * 18;
            const dmg = 10 + this.player.powers.chainKill * 6;
            for (const other of this.enemies) {
                if (other === e || other.hp <= 0) continue;
                if (Math.hypot(other.x - e.x, other.y - e.y) <= radius) {
                    other._chained = true;
                    this.damageEnemy(other, dmg);
                    this.particles.push({
                        x: e.x, y: e.y, vx: (other.x - e.x) * 0.08, vy: (other.y - e.y) * 0.08,
                        life: 180, maxLife: 180, kind: 'spark', color: 0x88eeff, scale: 1.3
                    });
                }
            }
        }
        if (Math.random() < this.player.repairChance) {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
        }
        if (e.type === 'tycoon') {
            for (let k = 0; k < 10; k++) {
                this.pickups.push({ x: e.x + (Math.random() - 0.5) * 120, y: e.y + (Math.random() - 0.5) * 120, type: k < 2 ? 'hp' : 'xp', value: 8, life: 20000, radius: 8 });
            }
        } else if (Math.random() < 0.1) {
            this.pickups.push({ x: e.x, y: e.y, type: 'hp', life: 12000, radius: 8 });
        } else if (Math.random() < 0.07) {
            this.pickups.push({ x: e.x, y: e.y, type: 'xp', value: 8, life: 10000, radius: 7 });
        }
    }

    spawnDeathBurst(e) {
        const color = (RR_ENEMIES[e.type] && RR_ENEMIES[e.type].deathColor) || 0xffaa33;
        const count = e.type === 'bruiser' ? 18 : e.type === 'drone' ? 10 : 14;
        // Expanding ring
        this.particles.push({
            x: e.x, y: e.y, vx: 0, vy: 0,
            life: 280, maxLife: 280, kind: 'ring', color, scale: 0.4
        });
        for (let i = 0; i < count; i++) {
            if (this.particles.length >= RIVET_RAGE.maxParticles) this.particles.shift();
            const ang = (i / count) * Math.PI * 2 + Math.random() * 0.3;
            const spd = 2.2 + Math.random() * 3.5;
            this.particles.push({
                x: e.x, y: e.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                life: 320 + Math.random() * 200,
                maxLife: 400,
                kind: i % 3 === 0 ? 'debris' : 'spark',
                color,
                scale: 0.8 + Math.random() * 0.8
            });
        }
        // Center flash sparks
        for (let i = 0; i < 5; i++) {
            if (this.particles.length >= RIVET_RAGE.maxParticles) this.particles.shift();
            this.particles.push({
                x: e.x + (Math.random() - 0.5) * 8,
                y: e.y + (Math.random() - 0.5) * 8,
                vx: (Math.random() - 0.5) * 1.5,
                vy: (Math.random() - 0.5) * 1.5,
                life: 180,
                maxLife: 180,
                kind: 'spark',
                color: 0xffffff,
                scale: 1.4
            });
        }
    }

    hurtPlayer(raw, source) {
        if (this.player.invincibleMs > 0) return;
        if (this.player.powers.pulseShield > 0 && this.player.shieldActive) {
            this.player.invincibleMs = 220;
            this.player.shieldActive = false;
            this.player.shieldCycle = 0;
            for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2;
                this.particles.push({
                    x: this.player.x + Math.cos(a) * 20,
                    y: this.player.y + Math.sin(a) * 20,
                    vx: Math.cos(a) * 2.5, vy: Math.sin(a) * 2.5,
                    life: 240, maxLife: 240, kind: 'spark', color: 0x66ddff, scale: 1.4
                });
            }
            if (source && this.player.powers.thorns > 0) {
                this.damageEnemy(source, 8 + this.player.powers.thorns * 5);
            }
            return;
        }
        const dmg = Math.max(1, raw - this.player.armor);
        this.player.hp -= dmg;
        this.player.invincibleMs = RIVET_RAGE.iFrameMs;
        if (this.screenEffects && typeof this.screenEffects.shake === 'function') {
            this.screenEffects.shake(6, 10);
        }
        if (this.player.hp <= 0) this.gameOver();
    }

    gameOver() {
        this.gameState = 'gameOver';
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('rivet-rage', 'death');
        if (typeof highScoreManager !== 'undefined' && highScoreManager.checkHighScore('rivet-rage', this.score)) {
            highScoreManager.requestNameEntry('rivet-rage', this.score);
        }
    }

    updateWaves(deltaTime) {
        if (this.bannerMs > 0) this.bannerMs -= deltaTime;
        this.waveTimer += deltaTime;
        if (this.waveTimer >= RIVET_RAGE.waveDurationMs) {
            this.waveTimer = 0;
            this.wave++;
            this.sectorWaves++;
            if (this.sectorWaves >= RIVET_RAGE.wavesPerSector && !this.liftOpen) {
                this.liftOpen = true;
                const [x, y] = this.map.lift;
                this.spawnEnemy('tycoon', { x, y: y + 60 });
                this.announce('LIFT OPEN');
            }
        }
        this.spawnTimer -= deltaTime;
        if (this.spawnTimer <= 0 && this.enemies.length < RIVET_RAGE.maxEnemies) {
            // Gentle early spawn, accelerates after wave 5
            const interval = this.wave <= 3
                ? 1700 - this.wave * 80
                : Math.max(420, 1500 - this.wave * 50);
            this.spawnTimer = interval;
            let batch = 1;
            if (this.wave >= 3) batch = 2;
            if (this.wave >= 7) batch = 3;
            if (this.wave >= 12) batch = Math.min(4, 2 + Math.floor(this.wave / 5));
            this.spawnWaveBurst(batch);
        }
    }

    spawnWaveBurst(count) {
        for (let i = 0; i < count; i++) {
            if (this.enemies.length >= RIVET_RAGE.maxEnemies) break;
            this.spawnEnemy(this.pickEnemyType());
        }
    }

    pickEnemyType() {
        const unlocked = Object.keys(RR_ENEMIES).filter((k) => RR_ENEMIES[k].unlockWave <= this.wave);
        // Keep goons dominant early; elites stay minority until mid-run
        const weights = unlocked.map((k) => {
            if (k === 'goon') return this.wave < 5 ? 1.4 : 1;
            if (k === 'bagger') return this.wave < 7 ? 0.35 : 0.55;
            if (k === 'bruiser') return this.wave < 10 ? 0.2 : 0.4;
            if (k === 'drone') return 0.45;
            return 0.4;
        });
        let sum = weights.reduce((a, b) => a + b, 0);
        let r = Math.random() * sum;
        for (let i = 0; i < unlocked.length; i++) {
            r -= weights[i];
            if (r <= 0) return unlocked[i];
        }
        return 'goon';
    }

    /** Soft early HP/speed, steeper after wave 6 so mid/late still bite. */
    enemyScale(wave) {
        const w = Math.max(0, wave - 1);
        if (w <= 5) {
            return {
                hp: 1 + w * 0.035,
                speed: 1 + w * 0.015
            };
        }
        const earlyHp = 1 + 5 * 0.035;
        const earlySpd = 1 + 5 * 0.015;
        const late = w - 5;
        return {
            hp: earlyHp + late * 0.09,
            speed: earlySpd + late * 0.035
        };
    }

    spawnEnemy(type, at = null) {
        const def = RR_ENEMIES[type];
        const scale = this.enemyScale(this.wave);
        const { x, y } = at || this.spawnPoint();
        this.enemies.push({
            type, x, y,
            radius: def.radius,
            hp: def.hp * scale.hp,
            maxHp: def.hp * scale.hp,
            speed: def.speed * scale.speed,
            xp: Math.ceil(def.xp * (1 + this.wave * 0.04)),
            score: Math.ceil(def.score * (1 + this.wave * 0.04)),
            flash: 0,
            slowMs: 0,
            facing: 0,
            shootCd: 600 + Math.random() * 800,
            shootInterval: def.shootCd || 1600
        });
    }

    updatePickups(deltaTime) {
        for (let i = this.pickups.length - 1; i >= 0; i--) {
            const p = this.pickups[i];
            p.life -= deltaTime;
            if (p.life <= 0) {
                this.pickups.splice(i, 1);
                continue;
            }
            const dx = this.player.x - p.x;
            const dy = this.player.y - p.y;
            const dist = Math.hypot(dx, dy);
            if (dist < this.player.pickupRadius) {
                const pull = Math.min(4.5, 80 / (dist + 8));
                p.x += (dx / (dist || 1)) * pull * (deltaTime / 16.67);
                p.y += (dy / (dist || 1)) * pull * (deltaTime / 16.67);
            }
            if (dist < this.player.radius + p.radius) {
                if (p.type === 'hp') this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
                else if (p.type === 'xp') this.addXp(p.value || 5);
                if (typeof audioManager !== 'undefined') audioManager.playGameSfx('rivet-rage', 'pickup');
                this.pickups.splice(i, 1);
            }
        }
    }

    spawnHitParticle(x, y, crit) {
        if (this.particles.length >= RIVET_RAGE.maxParticles) this.particles.shift();
        this.particles.push({
            x, y,
            vx: (Math.random() - 0.5) * 3,
            vy: (Math.random() - 0.5) * 3,
            life: crit ? 280 : 160,
            maxLife: 280,
            kind: 'spark',
            color: crit ? 0xffee88 : 0xffaa33,
            scale: crit ? 1.5 : 1
        });
    }

    updateParticles(deltaTime) {
        const dt = deltaTime / 16.67;
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            if (p.kind === 'ring') {
                p.scale = (p.scale || 0.4) + dt * 0.12;
            } else {
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.vx *= 0.98;
                p.vy *= 0.98;
            }
            p.life -= deltaTime;
            if (p.life <= 0) this.particles.splice(i, 1);
        }
        if (this.welderFlash) {
            this.welderFlash.life -= deltaTime;
            if (this.welderFlash.life <= 0) this.welderFlash = null;
        }
        if (this.railFlash) {
            this.railFlash.life -= deltaTime;
            if (this.railFlash.life <= 0) this.railFlash = null;
        }
    }

    updateStatsPanel() {
        const statsPanel = document.getElementById('game-stats-panel');
        if (!statsPanel) return;
        const statsContent = statsPanel.querySelector('.stats-content');
        if (!statsContent) return;
        statsContent.innerHTML = `
            <div class="stat-item"><div class="stat-label">Score</div><div class="stat-value">${typeof Utils !== 'undefined' ? Utils.formatScore(this.score) : this.score}</div></div>
            <div class="stat-item"><div class="stat-label">Level</div><div class="stat-value">${this.level}</div></div>
            <div class="stat-item"><div class="stat-label">Wave</div><div class="stat-value">${this.wave}</div></div>
            <div class="stat-item"><div class="stat-label">HP</div><div class="stat-value">${this.player.hp}/${this.player.maxHp}</div></div>
            <div class="stat-item"><div class="stat-label">Kills</div><div class="stat-value">${this.kills}</div></div>
        `;
    }

    drawPreview() {
        if (!this.ctx) return;
        const ctx = this.ctx;
        ctx.fillStyle = '#1a120c';
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.fillStyle = '#2a2016';
        for (let y = 0; y < this.height; y += 16) {
            for (let x = 0; x < this.width; x += 16) {
                if ((x + y) % 32 === 0) ctx.fillRect(x, y, 15, 15);
            }
        }
        ctx.fillStyle = '#8a5420';
        ctx.fillRect(this.width * 0.26, this.height * 0.3, 20, 20);
        ctx.fillStyle = '#c8b888';
        ctx.fillRect(this.width * 0.62, this.height * 0.5, 18, 18);
        ctx.fillStyle = '#2468c8';
        ctx.beginPath(); ctx.arc(this.width / 2, this.height / 2 + 2, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffb020';
        ctx.beginPath(); ctx.arc(this.width / 2, this.height / 2 - 6, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#10284f';
        ctx.beginPath(); ctx.arc(this.width * 0.22, this.height * 0.42, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c03030';
        ctx.beginPath(); ctx.arc(this.width * 0.72, this.height * 0.28, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffaa33';
        ctx.font = '10px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText('RIVET RAGE', this.width / 2, this.height - 8);
        ctx.textAlign = 'left';
    }

    cleanup() {
        document.removeEventListener('keydown', this.keydownHandler);
        document.removeEventListener('keyup', this.keyupHandler);
        if (this.canvas && this.clickHandler) this.canvas.removeEventListener('click', this.clickHandler);
        this.isDestroyed = true;
        if (this.rafId) cancelAnimationFrame(this.rafId);
        this.view?.destroy();
        this.view = null;
        if (this.graphics) {
            this.graphics.getTicker?.().remove(this.tickerCallback);
            this.graphics.stop?.();
            this.graphics.destroy?.();
        }
        if (this.touchControls) {
            this.touchControls.destroy();
            this.touchControls = null;
        }
    }
}

function initRivetRage() {
    const canvas = document.getElementById('rivet-rage-preview');
    if (canvas) new RivetRageGame(canvas);
}
