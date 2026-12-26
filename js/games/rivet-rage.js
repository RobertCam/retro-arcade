/**
 * Rivet Rage — endless top-down auto-aim arena shooter.
 * Worker vs oligarch goons. Vampire Survivors-lite leveling.
 * Rendering uses pooled sprites + a one-time arena (no per-frame Graphics spam).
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
    arenaEveryWaves: 3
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
    drone: { hp: 16, speed: 1.85, radius: 12, xp: 5, score: 35, unlockWave: 10, deathColor: 0x44ff88 }
};

/** Obstacle layouts — swapped every few waves */
const RR_ARENAS = [
    {
        id: 'yard',
        name: 'LOADING YARD',
        floorA: 0x4a5568, floorB: 0x343e4e, edge: 0xe0b83a, accent: 0x6a7a90,
        obstacles: [
            { x: 180, y: 150, w: 56, h: 56, kind: 'crate' },
            { x: 564, y: 150, w: 56, h: 56, kind: 'crate' },
            { x: 180, y: 400, w: 56, h: 56, kind: 'crate' },
            { x: 564, y: 400, w: 56, h: 56, kind: 'crate' },
            { x: 372, y: 270, w: 56, h: 56, kind: 'pillar' }
        ]
    },
    {
        id: 'lanes',
        name: 'ASSEMBLY LANES',
        floorA: 0x3d5864, floorB: 0x2c444e, edge: 0x55c4ee, accent: 0x4a7080,
        obstacles: [
            { x: 140, y: 120, w: 48, h: 140, kind: 'pipe' },
            { x: 140, y: 360, w: 48, h: 140, kind: 'pipe' },
            { x: 612, y: 120, w: 48, h: 140, kind: 'pipe' },
            { x: 612, y: 360, w: 48, h: 140, kind: 'pipe' },
            { x: 340, y: 250, w: 120, h: 48, kind: 'crate' }
        ]
    },
    {
        id: 'foundry',
        name: 'FOUNDRY FLOOR',
        floorA: 0x5c342c, floorB: 0x42241e, edge: 0xff7733, accent: 0x8a4830,
        obstacles: [
            { x: 100, y: 100, w: 64, h: 64, kind: 'pillar' },
            { x: 636, y: 100, w: 64, h: 64, kind: 'pillar' },
            { x: 100, y: 436, w: 64, h: 64, kind: 'pillar' },
            { x: 636, y: 436, w: 64, h: 64, kind: 'pillar' },
            { x: 280, y: 260, w: 48, h: 80, kind: 'pipe' },
            { x: 472, y: 260, w: 48, h: 80, kind: 'pipe' }
        ]
    },
    {
        id: 'cross',
        name: 'CROSS DOCK',
        floorA: 0x3e5240, floorB: 0x2c3c32, edge: 0x9adf55, accent: 0x5a7850,
        obstacles: [
            { x: 120, y: 268, w: 200, h: 48, kind: 'crate' },
            { x: 480, y: 268, w: 200, h: 48, kind: 'crate' },
            { x: 376, y: 100, w: 48, h: 160, kind: 'pipe' },
            { x: 376, y: 360, w: 48, h: 160, kind: 'pipe' }
        ]
    },
    {
        id: 'ring',
        name: 'RING DECK',
        floorA: 0x524838, floorB: 0x3c3428, edge: 0xf0c050, accent: 0x7a6848,
        obstacles: [
            { x: 220, y: 160, w: 56, h: 56, kind: 'pillar' },
            { x: 524, y: 160, w: 56, h: 56, kind: 'pillar' },
            { x: 220, y: 384, w: 56, h: 56, kind: 'pillar' },
            { x: 524, y: 384, w: 56, h: 56, kind: 'pillar' },
            { x: 372, y: 120, w: 56, h: 40, kind: 'crate' },
            { x: 372, y: 440, w: 56, h: 40, kind: 'crate' },
            { x: 120, y: 280, w: 40, h: 56, kind: 'crate' },
            { x: 640, y: 280, w: 40, h: 56, kind: 'crate' }
        ]
    },
    {
        id: 'corridor',
        name: 'SERVICE CORRIDOR',
        floorA: 0x443c5c, floorB: 0x322c44, edge: 0xc488ff, accent: 0x685888,
        obstacles: [
            { x: 80, y: 80, w: 280, h: 48, kind: 'pipe' },
            { x: 440, y: 80, w: 280, h: 48, kind: 'pipe' },
            { x: 80, y: 472, w: 280, h: 48, kind: 'pipe' },
            { x: 440, y: 472, w: 280, h: 48, kind: 'pipe' },
            { x: 372, y: 220, w: 56, h: 56, kind: 'pillar' },
            { x: 372, y: 340, w: 56, h: 56, kind: 'pillar' }
        ]
    }
];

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
            this.graphics = new GraphicsCore(canvas, {
                width: this.width,
                height: this.height,
                backgroundColor: 0x151c28,
                pixelPerfect: true
            });
        }

        this.gameState = 'menu';
        this.keys = {};
        this.lastTime = 0;
        this.tickerCallback = null;
        this.rafId = null;
        this.shootSfxCd = 0;
        this.hitSfxCd = 0;
        this.statsPanelCd = 0;
        this.hudDirty = true;
        this.overlayState = null;

        this.textures = null;
        this.scene = null;
        this.arenaIndex = 0;
        this.arenaBannerMs = 0;
        this.arenaBannerName = '';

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
            x: this.width / 2,
            y: this.height / 2,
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
        this.hudDirty = true;
        this.overlayState = null;
        this.arenaBannerMs = 0;
        this.pendingArena = null;
        this.pendingArenaMs = 0;
        this.selectedRun = 0;
        this.applyArenaLayout(0, false);
    }

    applyArenaLayout(index, announce = true) {
        this.arenaIndex = ((index % RR_ARENAS.length) + RR_ARENAS.length) % RR_ARENAS.length;
        const layout = RR_ARENAS[this.arenaIndex];
        this.obstacles = layout.obstacles.map((o) => ({ ...o }));
        if (announce) {
            this.arenaBannerName = layout.name;
            this.arenaBannerMs = 2400;
        }

        // Soft transition: stay near current spot if possible, never dump into a swarm
        if (this.player) {
            this.resolveObstacles(this.player);
            // If still overlapping a fat obstacle cluster, fall back to center
            let stuck = false;
            for (const o of this.obstacles) {
                const nearestX = Math.max(o.x, Math.min(this.player.x, o.x + o.w));
                const nearestY = Math.max(o.y, Math.min(this.player.y, o.y + o.h));
                if (Math.hypot(this.player.x - nearestX, this.player.y - nearestY) < this.player.radius - 1) {
                    stuck = true;
                    break;
                }
            }
            if (stuck) {
                this.player.x = this.width / 2;
                this.player.y = this.height / 2;
                this.resolveObstacles(this.player);
            }
            this.player.invincibleMs = Math.max(this.player.invincibleMs, 2500);
            this.player.vx = 0;
            this.player.vy = 0;
        }

        this.enemyBullets = [];
        this.zones = [];
        this.projectiles = [];
        this.relocateEnemiesAfterArenaSwap();
        this.spawnTimer = Math.max(this.spawnTimer, 2200);

        if (this.scene?.arena) {
            this.scene.arena.removeChildren();
            this.drawStaticArena(this.scene.arena);
        }
    }

    relocateEnemiesAfterArenaSwap() {
        if (!this.player) return;
        const safeR = 160;
        for (const e of this.enemies) {
            this.resolveObstacles(e);
            const dist = Math.hypot(e.x - this.player.x, e.y - this.player.y);
            if (dist < safeR) {
                this.placeOnMapEdge(e);
                this.resolveObstacles(e);
            }
        }
    }

    placeOnMapEdge(ent) {
        const edge = Math.floor(Math.random() * 4);
        const m = 40;
        if (edge === 0) { ent.x = Math.random() * this.width; ent.y = m; }
        else if (edge === 1) { ent.x = this.width - m; ent.y = Math.random() * this.height; }
        else if (edge === 2) { ent.x = Math.random() * this.width; ent.y = this.height - m; }
        else { ent.x = m; ent.y = Math.random() * this.height; }
    }

    arenaIndexForWave(wave) {
        return Math.floor((Math.max(1, wave) - 1) / RIVET_RAGE.arenaEveryWaves) % RR_ARENAS.length;
    }

    // ── Texture / scene bootstrap ───────────────────────────────────

    makeTex(draw, size, sizeY) {
        const c = document.createElement('canvas');
        c.width = size;
        c.height = sizeY || size;
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        if (typeof ctx.roundRect !== 'function') {
            ctx.roundRect = function(x, y, w, h, r) {
                const rad = Math.min(r || 0, w / 2, h / 2);
                this.beginPath();
                this.moveTo(x + rad, y);
                this.arcTo(x + w, y, x + w, y + h, rad);
                this.arcTo(x + w, y + h, x, y + h, rad);
                this.arcTo(x, y + h, x, y, rad);
                this.arcTo(x, y, x + w, y, rad);
                this.closePath();
            };
        }
        draw(ctx, c.width, c.height);
        const tex = PIXI.Texture.from(c);
        const mode = PIXI.SCALE_MODES.LINEAR;
        if (tex.baseTexture) tex.baseTexture.scaleMode = mode;
        else if (tex.source) tex.source.scaleMode = 'linear';
        return tex;
    }

    paintRivet(ctx, x, y, r = 2.2) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = '#2a2418';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x - r * 0.25, y - r * 0.3, r * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = '#f0d8a0';
        ctx.fill();
    }

    paintCircle(ctx, x, y, r, fill, stroke, lw = 2) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        if (stroke) {
            ctx.lineWidth = lw;
            ctx.strokeStyle = stroke;
            ctx.stroke();
        }
    }

    /** Illustrated top-down factory sprites with shading and industrial lighting. */
    buildTextures() {
        const T = {};

        T.player = this.makeTex((ctx, s) => {
            const c = s / 2;
            ctx.save();
            ctx.translate(c, c);

            // backpack
            ctx.fillStyle = '#1a3358';
            ctx.beginPath();
            ctx.roundRect(-16, -7, 12, 14, 3);
            ctx.fill();
            ctx.fillStyle = '#c9a227';
            ctx.fillRect(-15, -1, 10, 2);

            // shoulders / overalls
            const body = ctx.createRadialGradient(-4, -3, 4, 0, 2, 20);
            body.addColorStop(0, '#4aa0ff');
            body.addColorStop(0.55, '#2468c8');
            body.addColorStop(1, '#123a78');
            ctx.fillStyle = body;
            ctx.beginPath();
            ctx.ellipse(0, 2, 16, 13, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.lineWidth = 2.4;
            ctx.strokeStyle = '#0b1c38';
            ctx.stroke();

            // gloves
            this.paintCircle(ctx, -8, 11, 4.2, '#c47a3a', '#3a2010', 1.5);
            this.paintCircle(ctx, 10, 3, 4.4, '#c47a3a', '#3a2010', 1.5);

            // hard hat
            const hat = ctx.createRadialGradient(-3, -10, 2, 0, -8, 13);
            hat.addColorStop(0, '#ffe08a');
            hat.addColorStop(0.45, '#ffb020');
            hat.addColorStop(1, '#d06800');
            ctx.fillStyle = hat;
            ctx.beginPath();
            ctx.arc(0, -8, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.lineWidth = 2.2;
            ctx.strokeStyle = '#5a2a00';
            ctx.stroke();
            ctx.fillStyle = '#fff3c0';
            ctx.beginPath();
            ctx.ellipse(-3, -13, 5, 2.2, -0.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#8a3a00';
            ctx.fillRect(-1.2, -18, 2.4, 5);

            // visor / face looking right
            ctx.fillStyle = '#e8b890';
            ctx.beginPath();
            ctx.ellipse(6, -6, 4.5, 3.4, 0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#1a1020';
            ctx.fillRect(7.2, -7.2, 2.2, 2.2);

            // rivet gun
            ctx.fillStyle = '#2a2e34';
            ctx.beginPath();
            ctx.roundRect(12, -1, 22, 7, 2);
            ctx.fill();
            ctx.fillStyle = '#ffcc44';
            ctx.fillRect(14, 1, 12, 3);
            ctx.fillStyle = '#9aa4b0';
            ctx.fillRect(32, -2, 6, 9);
            ctx.fillStyle = '#fff4c0';
            ctx.fillRect(37, 0.5, 4, 4);
            ctx.fillStyle = '#ff7a18';
            ctx.beginPath();
            ctx.arc(40.5, 2.5, 2.2, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        }, 96);

        T.goon = this.makeTex((ctx, s) => {
            const c = s / 2;
            ctx.save();
            ctx.translate(c, c);
            const coat = ctx.createRadialGradient(-4, -2, 3, 0, 0, 18);
            coat.addColorStop(0, '#3d6ec8');
            coat.addColorStop(1, '#10284f');
            ctx.fillStyle = coat;
            ctx.beginPath();
            ctx.ellipse(0, 2, 15, 13, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#071428';
            ctx.lineWidth = 2.2;
            ctx.stroke();
            ctx.fillStyle = '#d4a24a';
            ctx.fillRect(-1, -2, 2.2, 12);
            this.paintCircle(ctx, 0, -1, 2.2, '#ffd76a', '#6a4a10', 1);

            // top hat
            ctx.fillStyle = '#0c0c10';
            ctx.beginPath();
            ctx.ellipse(0, -8, 13, 5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#1a1a22';
            ctx.beginPath();
            ctx.ellipse(1, -12, 8, 8, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#c9a227';
            ctx.fillRect(-7, -9, 14, 2);

            ctx.fillStyle = '#e8b890';
            ctx.beginPath();
            ctx.ellipse(7, -3, 4, 3.2, 0.2, 0, Math.PI * 2);
            ctx.fill();
            this.paintCircle(ctx, 9, -3.2, 2.4, '#ffd700', '#5a3a00', 1);
            ctx.fillStyle = '#111';
            ctx.fillRect(9.4, -4, 1.4, 1.6);
            ctx.restore();
        }, 72);

        T.bagger = this.makeTex((ctx, s) => {
            const c = s / 2;
            ctx.save();
            ctx.translate(c, c);
            const coat = ctx.createRadialGradient(-3, 0, 3, 0, 2, 17);
            coat.addColorStop(0, '#b05ae0');
            coat.addColorStop(1, '#4a1870');
            ctx.fillStyle = coat;
            ctx.beginPath();
            ctx.ellipse(-2, 2, 14, 13, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#240838';
            ctx.lineWidth = 2.2;
            ctx.stroke();
            ctx.fillStyle = '#e8b890';
            ctx.beginPath();
            ctx.ellipse(5, -6, 5, 4, 0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2a1040';
            ctx.fillRect(6, -7, 2, 2);

            const sack = ctx.createRadialGradient(12, 2, 2, 14, 4, 13);
            sack.addColorStop(0, '#fff1a0');
            sack.addColorStop(0.5, '#f0c020');
            sack.addColorStop(1, '#b8860b');
            ctx.fillStyle = sack;
            ctx.beginPath();
            ctx.ellipse(14, 4, 11, 12, 0.15, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#6a4a08';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#6a3a00';
            ctx.font = 'bold 12px Courier New';
            ctx.textAlign = 'center';
            ctx.fillText('$', 14, 8);
            ctx.restore();
        }, 76);

        T.bruiser = this.makeTex((ctx, s) => {
            const c = s / 2;
            ctx.save();
            ctx.translate(c, c);
            ctx.fillStyle = '#8a2020';
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
                ctx.lineTo(Math.cos(a - 0.18) * 24, Math.sin(a - 0.18) * 24);
                ctx.lineTo(Math.cos(a + 0.18) * 24, Math.sin(a + 0.18) * 24);
                ctx.closePath();
                ctx.fill();
            }
            const armor = ctx.createRadialGradient(-6, -6, 4, 0, 0, 22);
            armor.addColorStop(0, '#ff7a6a');
            armor.addColorStop(0.55, '#c03030');
            armor.addColorStop(1, '#5a1010');
            ctx.fillStyle = armor;
            ctx.beginPath();
            ctx.ellipse(0, 0, 20, 18, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#2a0808';
            ctx.lineWidth = 2.6;
            ctx.stroke();
            ctx.fillStyle = '#ffd24a';
            ctx.beginPath();
            ctx.roundRect(-10, -5, 20, 8, 2);
            ctx.fill();
            ctx.fillStyle = '#111';
            ctx.fillRect(-7, -3, 4, 4);
            ctx.fillRect(3, -3, 4, 4);
            this.paintRivet(ctx, -12, 8, 2);
            this.paintRivet(ctx, 12, 8, 2);
            ctx.restore();
        }, 84);

        T.drone = this.makeTex((ctx, s) => {
            const c = s / 2;
            ctx.save();
            ctx.translate(c, c);
            ctx.strokeStyle = '#1a4a32';
            ctx.lineWidth = 3;
            [[-16, -16], [16, -16], [-16, 16], [16, 16]].forEach(([x, y]) => {
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(x, y);
                ctx.stroke();
                const rotor = ctx.createRadialGradient(x, y, 1, x, y, 9);
                rotor.addColorStop(0, '#d8ffe8');
                rotor.addColorStop(0.4, '#66ff99');
                rotor.addColorStop(1, '#14663a');
                ctx.fillStyle = rotor;
                ctx.beginPath();
                ctx.arc(x, y, 8, 0, Math.PI * 2);
                ctx.fill();
            });
            const hull = ctx.createRadialGradient(-3, -3, 2, 0, 0, 13);
            hull.addColorStop(0, '#7dffb0');
            hull.addColorStop(1, '#145c38');
            ctx.fillStyle = hull;
            ctx.beginPath();
            ctx.arc(0, 0, 12, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#062818';
            ctx.lineWidth = 2;
            ctx.stroke();
            this.paintCircle(ctx, 0, 0, 4.5, '#eafff2', '#0a3020', 1.4);
            ctx.fillStyle = '#ff3344';
            ctx.beginPath();
            ctx.arc(3, 0, 1.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }, 72);

        T.bolt = this.makeTex((ctx, s) => {
            const g = ctx.createLinearGradient(0, 0, s, 0);
            g.addColorStop(0, '#ff7a10');
            g.addColorStop(0.6, '#ffd27a');
            g.addColorStop(1, '#fff6d0');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.roundRect(1, 4, s - 2, s - 8, 3);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(s - 6, s / 2 - 1.5, 4, 3);
        }, 18);

        T.spike = this.makeTex((ctx, s) => {
            const g = ctx.createLinearGradient(0, 0, s, 0);
            g.addColorStop(0, '#2a88aa');
            g.addColorStop(1, '#d8fbff');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(1, s / 2);
            ctx.lineTo(s - 8, 4);
            ctx.lineTo(s - 1, s / 2);
            ctx.lineTo(s - 8, s - 4);
            ctx.closePath();
            ctx.fill();
        }, 22);

        T.nail = this.makeTex((ctx, s) => {
            ctx.fillStyle = '#e8c050';
            ctx.beginPath();
            ctx.roundRect(1, 5, s - 8, 4, 1);
            ctx.fill();
            ctx.fillStyle = '#fff4c8';
            ctx.beginPath();
            ctx.moveTo(s - 8, 3);
            ctx.lineTo(s - 1, s / 2);
            ctx.lineTo(s - 8, s - 3);
            ctx.closePath();
            ctx.fill();
        }, 16);

        T.saw = this.makeTex((ctx, s) => {
            const c = s / 2;
            ctx.save();
            ctx.translate(c, c);
            ctx.fillStyle = '#c8ccd4';
            for (let i = 0; i < 10; i++) {
                const a = (i / 10) * Math.PI * 2;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
                ctx.lineTo(Math.cos(a - 0.16) * 15, Math.sin(a - 0.16) * 15);
                ctx.lineTo(Math.cos(a + 0.16) * 15, Math.sin(a + 0.16) * 15);
                ctx.closePath();
                ctx.fill();
            }
            const disc = ctx.createRadialGradient(-3, -3, 2, 0, 0, 10);
            disc.addColorStop(0, '#f4f6fa');
            disc.addColorStop(1, '#6a7080');
            ctx.fillStyle = disc;
            ctx.beginPath();
            ctx.arc(0, 0, 9, 0, Math.PI * 2);
            ctx.fill();
            this.paintCircle(ctx, 0, 0, 3, '#333840', '#111', 1);
            ctx.restore();
        }, 36);

        T.bagShot = this.makeTex((ctx, s) => {
            const g = ctx.createRadialGradient(s * 0.35, s * 0.3, 1, s / 2, s / 2, s / 2);
            g.addColorStop(0, '#fff3b0');
            g.addColorStop(1, '#d4a010');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(s / 2, s / 2, s / 2 - 1, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#5a2a00';
            ctx.font = 'bold 10px Courier New';
            ctx.textAlign = 'center';
            ctx.fillText('$', s / 2, s / 2 + 3);
        }, 18);

        T.hp = this.makeTex((ctx, s) => {
            ctx.fillStyle = '#ff335f';
            ctx.beginPath();
            ctx.roundRect(2, 2, s - 4, s - 4, 4);
            ctx.fill();
            ctx.strokeStyle = '#6a1020';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(s / 2 - 2, 5, 4, s - 10);
            ctx.fillRect(5, s / 2 - 2, s - 10, 4);
        }, 24);

        T.xpGem = this.makeTex((ctx, s) => {
            ctx.fillStyle = '#1adf78';
            ctx.beginPath();
            ctx.moveTo(s / 2, 1);
            ctx.lineTo(s - 2, s / 2);
            ctx.lineTo(s / 2, s - 1);
            ctx.lineTo(2, s / 2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#b6ffd6';
            ctx.beginPath();
            ctx.moveTo(s / 2, 4);
            ctx.lineTo(s / 2 + 4, s / 2);
            ctx.lineTo(s / 2, s / 2);
            ctx.closePath();
            ctx.fill();
        }, 20);

        T.wrench = this.makeTex((ctx, s) => {
            ctx.strokeStyle = '#d0d6e2';
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(6, s / 2);
            ctx.lineTo(s - 8, s / 2);
            ctx.stroke();
            ctx.fillStyle = '#ffb033';
            ctx.beginPath();
            ctx.arc(s - 7, s / 2, 6, 0.4, Math.PI * 1.6);
            ctx.lineTo(s - 7, s / 2);
            ctx.fill();
            this.paintCircle(ctx, 7, s / 2, 4.5, '#e8edf5', '#4a5060', 1.5);
        }, 26);

        T.spark = this.makeTex((ctx) => {
            const g = ctx.createRadialGradient(5, 5, 0, 5, 5, 5);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(0.35, '#ffe08a');
            g.addColorStop(1, 'rgba(255,120,20,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 10, 10);
        }, 10);

        T.debris = this.makeTex((ctx, s) => {
            ctx.fillStyle = '#c8b090';
            ctx.beginPath();
            ctx.moveTo(1, 3);
            ctx.lineTo(s - 2, 1);
            ctx.lineTo(s - 1, s - 3);
            ctx.lineTo(2, s - 1);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ff9a3a';
            ctx.fillRect(2, 2, 3, 2);
        }, 12);

        T.ring = this.makeTex((ctx, s) => {
            ctx.strokeStyle = 'rgba(255,220,140,0.95)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(s / 2, s / 2, s / 2 - 4, 0, Math.PI * 2);
            ctx.stroke();
        }, 36);

        T.shadow = this.makeTex((ctx, s) => {
            const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
            g.addColorStop(0, 'rgba(0,0,0,0.45)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, s, s);
        }, 48);

        T.crate = this.makeTex((ctx, s) => {
            const wood = ctx.createLinearGradient(0, 0, s, s);
            wood.addColorStop(0, '#c4843a');
            wood.addColorStop(0.5, '#8a5420');
            wood.addColorStop(1, '#5a3412');
            ctx.fillStyle = wood;
            ctx.fillRect(0, 0, s, s);
            ctx.strokeStyle = '#3a200c';
            ctx.lineWidth = 3;
            ctx.strokeRect(2, 2, s - 4, s - 4);
            ctx.strokeStyle = 'rgba(40,20,8,0.45)';
            ctx.lineWidth = 2;
            for (let y = 12; y < s - 8; y += 12) {
                ctx.beginPath();
                ctx.moveTo(6, y);
                ctx.lineTo(s - 6, y);
                ctx.stroke();
            }
            ctx.fillStyle = '#d4a24a';
            ctx.fillRect(0, 0, s, 8);
            ctx.fillRect(0, s - 8, s, 8);
            ctx.fillRect(0, 0, 8, s);
            ctx.fillRect(s - 8, 0, 8, s);
            [[10, 10], [s - 10, 10], [10, s - 10], [s - 10, s - 10]].forEach(([x, y]) => this.paintRivet(ctx, x, y, 2.4));
            ctx.fillStyle = 'rgba(255,220,140,0.18)';
            ctx.fillRect(8, 8, s - 16, 6);
        }, 72);

        T.pillar = this.makeTex((ctx, s) => {
            ctx.clearRect(0, 0, s, s);
            const steel = ctx.createLinearGradient(0, 0, s, 0);
            steel.addColorStop(0, '#4a4334');
            steel.addColorStop(0.28, '#b0a078');
            steel.addColorStop(0.5, '#efe0b0');
            steel.addColorStop(0.72, '#8a7a58');
            steel.addColorStop(1, '#3a3224');
            ctx.fillStyle = steel;
            ctx.fillRect(18, 8, s - 36, s - 16);
            ctx.fillStyle = '#e0b020';
            ctx.fillRect(6, 4, s - 12, 14);
            ctx.fillRect(6, s - 18, s - 12, 14);
            ctx.fillStyle = '#2a2418';
            ctx.fillRect(6, 4, s - 12, 3);
            ctx.fillRect(6, s - 7, s - 12, 3);
            [[14, 11], [s - 14, 11], [14, s - 11], [s - 14, s - 11]].forEach(([x, y]) => this.paintRivet(ctx, x, y, 2.3));
            ctx.strokeStyle = 'rgba(20,16,8,0.4)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(s / 2, 20);
            ctx.lineTo(s / 2, s - 20);
            ctx.stroke();
        }, 72);

        T.pipe = this.makeTex((ctx, s) => {
            const metal = ctx.createLinearGradient(0, 0, 0, s);
            metal.addColorStop(0, '#d0d8e4');
            metal.addColorStop(0.35, '#7a8a9c');
            metal.addColorStop(0.7, '#3a4654');
            metal.addColorStop(1, '#8aa0b4');
            ctx.fillStyle = metal;
            ctx.fillRect(0, 0, s, s);
            ctx.fillStyle = '#2a323c';
            ctx.fillRect(0, 0, s, 8);
            ctx.fillRect(0, s - 8, s, 8);
            ctx.fillStyle = '#c9d4e0';
            for (let x = 8; x < s - 6; x += 14) this.paintRivet(ctx, x, 4, 1.8);
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.fillRect(4, 12, s - 8, 5);
        }, 72);

        this.textures = T;
    }

    ensureScene() {
        if (this.scene || this.isPreview || !this.graphics?.isInitialized) return;
        this.buildTextures();

        const bg = this.graphics.getLayer('background');
        const fg = this.graphics.getLayer('foreground');
        const ui = this.graphics.getLayer('ui');
        bg.removeChildren();
        fg.removeChildren();
        ui.removeChildren();

        const arena = new PIXI.Container();
        this.drawStaticArena(arena);
        bg.addChild(arena);

        const entities = new PIXI.Container();
        fg.addChild(entities);

        const fx = new PIXI.Graphics();
        entities.addChild(fx);

        const playerShadow = new PIXI.Sprite(this.textures.shadow);
        playerShadow.anchor.set(0.5);
        playerShadow.scale.set(1.35, 0.7);
        entities.addChild(playerShadow);

        const playerSprite = new PIXI.Sprite(this.textures.player);
        playerSprite.anchor.set(0.5);
        playerSprite.scale.set(0.92);
        entities.addChild(playerSprite);

        const pools = {
            shadows: [],
            enemies: [],
            projectiles: [],
            enemyBullets: [],
            pickups: [],
            orbs: [],
            particles: [],
            zones: []
        };

        const hud = new PIXI.Container();
        ui.addChild(hud);
        const hudPlate = new PIXI.Graphics();
        hudPlate.beginFill(0x120c08, 0.72);
        hudPlate.drawRect(0, 0, this.width, 42);
        hudPlate.endFill();
        hudPlate.beginFill(0x000000, 0.45);
        hudPlate.drawRect(0, this.height - 28, this.width, 28);
        hudPlate.endFill();
        hud.addChild(hudPlate);
        const xpBg = new PIXI.Graphics();
        xpBg.beginFill(0x2a2014, 0.95);
        xpBg.lineStyle(2, 0xc9a227, 0.9);
        xpBg.drawRoundedRect(18, 7, this.width - 36, 12, 4);
        xpBg.endFill();
        hud.addChild(xpBg);
        const xpFill = new PIXI.Graphics();
        hud.addChild(xpFill);
        const infoText = new PIXI.Text('', new PIXI.TextStyle({
            fontFamily: 'Courier New', fontSize: 13, fill: 0xffe8c0,
            dropShadow: true, dropShadowColor: '#000000', dropShadowDistance: 1
        }));
        infoText.x = 20;
        infoText.y = 22;
        hud.addChild(infoText);
        const wpnText = new PIXI.Text('', new PIXI.TextStyle({
            fontFamily: 'Courier New', fontSize: 11, fill: 0xffd27a
        }));
        wpnText.x = 20;
        wpnText.y = this.height - 20;
        hud.addChild(wpnText);

        const bannerText = new PIXI.Text('', new PIXI.TextStyle({
            fontFamily: 'Courier New', fontSize: 22, fill: 0xffe066, fontWeight: 'bold',
            dropShadow: true, dropShadowColor: '#000000', dropShadowDistance: 2
        }));
        bannerText.anchor.set(0.5);
        bannerText.x = this.width / 2;
        bannerText.y = 70;
        bannerText.visible = false;
        hud.addChild(bannerText);

        const overlay = new PIXI.Container();
        overlay.visible = false;
        ui.addChild(overlay);

        this.scene = {
            arena, entities, fx, playerSprite, playerShadow, pools,
            hud, xpFill, infoText, wpnText, bannerText, overlay,
            lastHudKey: ''
        };
    }

    hexColor(value) {
        return `#${(value >>> 0).toString(16).padStart(6, '0')}`;
    }

    bakeArenaFloor(layout) {
        const c = document.createElement('canvas');
        c.width = this.width;
        c.height = this.height;
        const ctx = c.getContext('2d');
        ctx.fillStyle = this.hexColor(layout.floorB);
        ctx.fillRect(0, 0, this.width, this.height);

        const plate = 40;
        for (let y = 0; y < this.height; y += plate) {
            for (let x = 0; x < this.width; x += plate) {
                const shade = ((x / plate) + (y / plate) * 3) % 5;
                ctx.fillStyle = shade < 2 ? this.hexColor(layout.floorA) : this.hexColor(layout.floorB);
                ctx.fillRect(x + 1, y + 1, plate - 2, plate - 2);
                ctx.strokeStyle = 'rgba(0,0,0,0.35)';
                ctx.lineWidth = 1;
                ctx.strokeRect(x + 1.5, y + 1.5, plate - 3, plate - 3);
                ctx.fillStyle = 'rgba(255,236,190,0.14)';
                ctx.fillRect(x + 3, y + 3, plate - 6, 3);
                ctx.fillStyle = 'rgba(0,0,0,0.18)';
                ctx.fillRect(x + 3, y + plate - 6, plate - 6, 3);
                this.paintRivet(ctx, x + 8, y + 8, 1.7);
                this.paintRivet(ctx, x + plate - 8, y + 8, 1.7);
                this.paintRivet(ctx, x + 8, y + plate - 8, 1.7);
                this.paintRivet(ctx, x + plate - 8, y + plate - 8, 1.7);
                if ((x * 13 + y * 7) % 97 === 0) {
                    ctx.fillStyle = 'rgba(140, 60, 20, 0.28)';
                    ctx.beginPath();
                    ctx.ellipse(x + 20, y + 22, 10, 5, 0.4, 0, Math.PI * 2);
                    ctx.fill();
                }
                if ((x + y * 2) % 120 === 0) {
                    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.moveTo(x + 6, y + 28);
                    ctx.lineTo(x + 30, y + 18);
                    ctx.stroke();
                }
            }
        }

        const edge = this.hexColor(layout.edge);
        for (let x = 0; x < this.width; x += 18) {
            ctx.fillStyle = (x / 18) % 2 === 0 ? edge : '#14100c';
            ctx.fillRect(x, 0, 18, 12);
            ctx.fillRect(x, this.height - 12, 18, 12);
        }
        for (let y = 12; y < this.height - 12; y += 18) {
            ctx.fillStyle = (y / 18) % 2 === 0 ? edge : '#14100c';
            ctx.fillRect(0, y, 12, 18);
            ctx.fillRect(this.width - 12, y, 12, 18);
        }

        ctx.strokeStyle = edge;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 3;
        if (layout.id === 'lanes' || layout.id === 'corridor') {
            ctx.setLineDash([10, 12]);
            for (let x = 160; x < this.width; x += 160) {
                ctx.beginPath();
                ctx.moveTo(x, 24);
                ctx.lineTo(x, this.height - 24);
                ctx.stroke();
            }
            ctx.setLineDash([]);
        } else if (layout.id === 'cross') {
            ctx.fillStyle = edge;
            ctx.globalAlpha = 0.18;
            ctx.fillRect(this.width / 2 - 10, 20, 20, this.height - 40);
            ctx.fillRect(20, this.height / 2 - 10, this.width - 40, 20);
        } else if (layout.id === 'ring') {
            ctx.beginPath();
            ctx.arc(this.width / 2, this.height / 2, 150, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(this.width / 2, this.height / 2, 210, 0, Math.PI * 2);
            ctx.stroke();
        } else if (layout.id === 'foundry') {
            const heat = ctx.createRadialGradient(this.width / 2, this.height / 2, 40, this.width / 2, this.height / 2, 260);
            heat.addColorStop(0, 'rgba(255,90,20,0.28)');
            heat.addColorStop(1, 'rgba(255,40,0,0)');
            ctx.globalAlpha = 1;
            ctx.fillStyle = heat;
            ctx.fillRect(0, 0, this.width, this.height);
        }
        ctx.globalAlpha = 1;

        const vignette = ctx.createRadialGradient(
            this.width / 2, this.height / 2, this.height * 0.25,
            this.width / 2, this.height / 2, this.height * 0.78
        );
        vignette.addColorStop(0, 'rgba(0,0,0,0)');
        vignette.addColorStop(1, 'rgba(8,4,2,0.28)');
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, this.width, this.height);

        const tex = PIXI.Texture.from(c);
        if (tex.baseTexture) tex.baseTexture.scaleMode = PIXI.SCALE_MODES.LINEAR;
        else if (tex.source) tex.source.scaleMode = 'linear';
        return tex;
    }

    drawStaticArena(container) {
        const layout = RR_ARENAS[this.arenaIndex] || RR_ARENAS[0];
        const floor = new PIXI.Sprite(this.bakeArenaFloor(layout));
        container.addChild(floor);

        for (const o of this.obstacles) {
            const kind = o.kind || 'pillar';
            const tex = this.textures[kind] || this.textures.pillar;
            const sh = new PIXI.Sprite(this.textures.shadow);
            sh.anchor.set(0.5);
            sh.x = o.x + o.w / 2 + 6;
            sh.y = o.y + o.h / 2 + 10;
            sh.width = o.w * 1.15;
            sh.height = o.h * 0.7;
            container.addChild(sh);
            const s = new PIXI.Sprite(tex);
            s.x = o.x;
            s.y = o.y;
            s.width = o.w;
            s.height = o.h;
            container.addChild(s);
        }
    }

    borrow(poolName, texture) {
        const pool = this.scene.pools[poolName];
        let spr = pool.find((s) => !s.visible);
        if (!spr) {
            spr = new PIXI.Sprite(texture);
            spr.anchor.set(0.5);
            this.scene.entities.addChild(spr);
            pool.push(spr);
        } else {
            spr.texture = texture;
        }
        spr.visible = true;
        spr.alpha = 1;
        spr.rotation = 0;
        spr.tint = 0xffffff;
        return spr;
    }

    hidePool(poolName) {
        if (!this.scene) return;
        for (const s of this.scene.pools[poolName]) s.visible = false;
    }

    // ── Lifecycle ───────────────────────────────────────────────────

    async initGraphics() {
        try {
            await this.graphics.init();
            if (!this.graphics?.isInitialized) {
                this.gameLoop();
                if (typeof this.onReady === 'function') this.onReady();
                return;
            }
            this.nesEffects = this.graphics.getScreenEffects();
            this.screenEffects = this.nesEffects;
            this.ensureScene();
            this.startGameLoop();
            if (typeof this.graphics.start === 'function') this.graphics.start();
            this.syncScene();
            if (typeof this.onReady === 'function') this.onReady();
        } catch (err) {
            console.error('Rivet Rage graphics init error:', err);
            this.gameLoop();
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
            const nameEntryModal = document.getElementById('name-entry-modal');
            if (nameEntryModal && nameEntryModal.classList.contains('active')) return;
            const activeCanvas = document.getElementById('game-canvas');
            if (activeCanvas !== this.canvas) return;

            this.keys[e.code] = true;

            if (e.code === 'Space') {
                e.preventDefault();
                if (this.gameState === 'menu' || this.gameState === 'gameOver') {
                    this.gameState = 'pickrun';
                    this.overlayState = null;
                } else if (this.gameState === 'pickrun') {
                    this.startGame(RR_RUNS[this.selectedRun]?.id || 'riveter');
                } else if (this.gameState === 'playing') this.gameState = 'paused';
                else if (this.gameState === 'paused') this.gameState = 'playing';
            }
            if (e.code === 'KeyP' && (this.gameState === 'playing' || this.gameState === 'paused')) {
                this.gameState = this.gameState === 'playing' ? 'paused' : 'playing';
            }
            if (e.code === 'KeyR') {
                this.gameState = 'pickrun';
                this.overlayState = null;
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
                this.overlayState = null;
            }
        };
        this.keyupHandler = (e) => {
            const activeCanvas = document.getElementById('game-canvas');
            if (activeCanvas !== this.canvas) return;
            this.keys[e.code] = false;
        };
        this.clickHandler = (e) => {
            if (this.isPreview) return;
            const rect = this.canvas.getBoundingClientRect();
            const scaleX = this.width / rect.width;
            const scaleY = this.height / rect.height;
            const mx = (e.clientX - rect.left) * scaleX;
            const my = (e.clientY - rect.top) * scaleY;
            if (this.gameState === 'levelup') {
                const cards = this.getCardRects();
                for (let i = 0; i < cards.length; i++) {
                    const r = cards[i];
                    if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
                        this.pickCard(i);
                        break;
                    }
                }
            } else if (this.gameState === 'pickrun') {
                const cards = this.getRunRects();
                for (let i = 0; i < cards.length; i++) {
                    const r = cards[i];
                    if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
                        this.selectedRun = i;
                        this.startGame(RR_RUNS[i].id);
                        break;
                    }
                }
            }
        };
        document.addEventListener('keydown', this.keydownHandler);
        document.addEventListener('keyup', this.keyupHandler);
        this.canvas.addEventListener('click', this.clickHandler);
    }

    getCardRects() {
        const w = 200;
        const h = 168;
        const gap = 24;
        const total = 3 * w + 2 * gap;
        const startX = (this.width - total) / 2;
        const y = this.height / 2 - h / 2 + 10;
        return [0, 1, 2].map((i) => ({ x: startX + i * (w + gap), y, w, h }));
    }

    getRunRects() {
        const cols = 3;
        const w = 200;
        const h = 110;
        const gapX = 16;
        const gapY = 14;
        const totalW = cols * w + (cols - 1) * gapX;
        const startX = (this.width - totalW) / 2;
        const startY = this.height / 2 - 100;
        return RR_RUNS.map((_, i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            return {
                x: startX + col * (w + gapX),
                y: startY + row * (h + gapY),
                w, h
            };
        });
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
        this.hudDirty = true;
        this.overlayState = null;
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('rivet-rage', 'start');
    }

    // ── Progression ─────────────────────────────────────────────────

    xpNeeded(level) {
        return Math.floor(RIVET_RAGE.xpBase * Math.pow(RIVET_RAGE.xpGrowth, level - 1));
    }

    addXp(amount) {
        this.xp += Math.ceil(amount * this.player.xpMult);
        this.tryLevelUp();
        this.hudDirty = true;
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
        this.overlayState = null;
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
        this.overlayState = null;
        this.hudDirty = true;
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

    tryDash() {
        const p = this.player;
        if (!p.powers.dash || p.dashCd > 0 || p.dashMs > 0) return;
        let mx = 0;
        let my = 0;
        if (this.keys['ArrowLeft'] || this.keys['KeyA']) mx -= 1;
        if (this.keys['ArrowRight'] || this.keys['KeyD']) mx += 1;
        if (this.keys['ArrowUp'] || this.keys['KeyW']) my -= 1;
        if (this.keys['ArrowDown'] || this.keys['KeyS']) my += 1;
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
                    this.hudDirty = true;
                }
            } else if (p.shieldCycle >= offMs) {
                p.shieldActive = true;
                p.shieldCycle = 0;
                this.hudDirty = true;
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
                    this.hudDirty = true;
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
            this.syncScene();
            this.rafId = requestAnimationFrame((t) => this.gameLoop(t));
            return;
        }
        deltaTime = currentTime || 16.67;
        this.update(deltaTime);
        this.syncScene();
    }

    update(deltaTime) {
        this.shootSfxCd = Math.max(0, this.shootSfxCd - deltaTime);
        this.hitSfxCd = Math.max(0, this.hitSfxCd - deltaTime);
        this.statsPanelCd -= deltaTime;

        if (this.gameState === 'playing') {
            this.surviveMs += deltaTime;
            this.timeBonusAcc += deltaTime;
            while (this.timeBonusAcc >= 1000) {
                this.timeBonusAcc -= 1000;
                this.score += RIVET_RAGE.timeBonusPerSec;
                this.hudDirty = true;
            }
            this.updatePlayer(deltaTime);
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
        if (this.nesEffects && typeof this.nesEffects.update === 'function') {
            this.nesEffects.update();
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
        const pad = ent.radius + 4;
        ent.x = Math.max(pad, Math.min(this.width - pad, ent.x));
        ent.y = Math.max(pad + 28, Math.min(this.height - pad, ent.y));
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
            if (d < bestD) {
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
                if (nx < 12 || nx > this.width - 12) { p.vx *= -1; bounced = true; }
                if (ny < 40 || ny > this.height - 12) { p.vy *= -1; bounced = true; }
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
                if (nx < 8 || nx > this.width - 8) { p.vx *= -1; bounced = true; }
                if (ny < 36 || ny > this.height - 8) { p.vy *= -1; bounced = true; }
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
            if (p.life <= 0 || p.x < -30 || p.x > this.width + 30 || p.y < -30 || p.y > this.height + 30) {
                this.projectiles.splice(i, 1);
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
            e.facing = Math.atan2(dy, dx);

            if (e.type === 'bagger') {
                e.shootCd = (e.shootCd || 0) - deltaTime;
                if (dist > 160) {
                    this.moveCircle(e, (dx / dist) * spd * dt, (dy / dist) * spd * dt);
                } else if (e.shootCd <= 0) {
                    e.shootCd = e.shootInterval;
                    const ang = Math.atan2(dy, dx);
                    this.enemyBullets.push({
                        x: e.x, y: e.y,
                        vx: Math.cos(ang) * 3.2, vy: Math.sin(ang) * 3.2,
                        radius: 5, life: 2500
                    });
                }
            } else {
                this.moveCircle(e, (dx / dist) * spd * dt, (dy / dist) * spd * dt);
            }

            e.thornHitCd = Math.max(0, (e.thornHitCd || 0) - deltaTime);
            if (Math.hypot(e.x - this.player.x, e.y - this.player.y) < e.radius + this.player.radius - 2) {
                if (this.player.powers.thorns > 0 && e.thornHitCd <= 0) {
                    this.damageEnemy(e, 6 + this.player.powers.thorns * 4);
                    e.thornHitCd = 280;
                }
                if (this.player.invincibleMs <= 0) {
                    this.hurtPlayer(e.type === 'bruiser' ? 2 : 1, e);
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
        this.hudDirty = true;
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
            this.hudDirty = true;
        }
        if (Math.random() < 0.1) {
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
        this.hudDirty = true;
        if (this.screenEffects && typeof this.screenEffects.shake === 'function') {
            this.screenEffects.shake(6, 10);
        }
        if (this.player.hp <= 0) this.gameOver();
    }

    gameOver() {
        this.gameState = 'gameOver';
        this.overlayState = null;
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('rivet-rage', 'death');
        if (typeof highScoreManager !== 'undefined' && highScoreManager.checkHighScore('rivet-rage', this.score)) {
            highScoreManager.requestNameEntry('rivet-rage', this.score);
        }
    }

    updateWaves(deltaTime) {
        if (this.arenaBannerMs > 0) this.arenaBannerMs -= deltaTime;

        // Warned sector shift — finish the swap after a short grace window
        if (this.pendingArena != null) {
            this.pendingArenaMs -= deltaTime;
            if (this.player) {
                this.player.invincibleMs = Math.max(this.player.invincibleMs, 200);
            }
            if (this.pendingArenaMs <= 0) {
                const idx = this.pendingArena;
                this.pendingArena = null;
                this.applyArenaLayout(idx, true);
            }
        }

        this.waveTimer += deltaTime;
        if (this.waveTimer >= RIVET_RAGE.waveDurationMs) {
            this.waveTimer = 0;
            this.wave++;
            this.hudDirty = true;
            const nextArena = this.arenaIndexForWave(this.wave);
            if (nextArena !== this.arenaIndex && this.pendingArena == null) {
                this.pendingArena = nextArena;
                this.pendingArenaMs = 1600;
                this.arenaBannerName = 'SECTOR SHIFT — CLEAR THE FLOOR';
                this.arenaBannerMs = 1600;
                if (this.player) {
                    this.player.invincibleMs = Math.max(this.player.invincibleMs, 1600);
                }
                this.enemyBullets = [];
                this.spawnTimer = Math.max(this.spawnTimer, 1600);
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

    spawnEnemy(type) {
        const def = RR_ENEMIES[type];
        const scale = this.enemyScale(this.wave);
        const edge = Math.floor(Math.random() * 4);
        const m = 30;
        let x; let y;
        if (edge === 0) { x = Math.random() * this.width; y = -m; }
        else if (edge === 1) { x = this.width + m; y = Math.random() * this.height; }
        else if (edge === 2) { x = Math.random() * this.width; y = this.height + m; }
        else { x = -m; y = Math.random() * this.height; }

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
                this.hudDirty = true;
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

    // ── Scene sync (cheap) ──────────────────────────────────────────

    syncScene() {
        if (this.isPreview || !this.graphics?.isInitialized) return;
        this.ensureScene();
        if (!this.scene) return;

        const playing = this.gameState === 'playing' || this.gameState === 'paused' || this.gameState === 'levelup';
        this.scene.entities.visible = playing;

        this.hidePool('shadows');
        this.hidePool('enemies');
        this.hidePool('projectiles');
        this.hidePool('enemyBullets');
        this.hidePool('pickups');
        this.hidePool('orbs');
        this.hidePool('particles');
        this.hidePool('zones');

        if (playing) {
            for (const e of this.enemies) {
                const sh = this.borrow('shadows', this.textures.shadow);
                sh.x = e.x + 4;
                sh.y = e.y + 10;
                sh.scale.set(e.type === 'bruiser' ? 1.35 : 0.95, e.type === 'bruiser' ? 0.7 : 0.5);
                sh.alpha = 0.85;
            }

            for (const p of this.pickups) {
                const spr = this.borrow('pickups', p.type === 'hp' ? this.textures.hp : this.textures.xpGem);
                spr.x = p.x;
                spr.y = p.y;
                spr.scale.set(1);
                spr.alpha = 0.7 + Math.sin(performance.now() / 200) * 0.3;
            }

            for (const b of this.enemyBullets) {
                const spr = this.borrow('enemyBullets', this.textures.bagShot);
                spr.x = b.x;
                spr.y = b.y;
                spr.scale.set(1);
            }

            for (const e of this.enemies) {
                const tex = this.textures[e.type] || this.textures.goon;
                const spr = this.borrow('enemies', tex);
                spr.x = e.x;
                spr.y = e.y;
                spr.tint = e.flash > 0 ? 0xffffff : (e.slowMs > 0 ? 0xcccc66 : 0xffffff);
                spr.alpha = e.flash > 0 ? 1 : 1;
                const sc = e.type === 'bruiser' ? 0.96 : e.type === 'drone' ? 0.9 : 0.86;
                spr.scale.set(sc);
                spr.rotation = e.type === 'drone' ? performance.now() / 220 : (e.facing || 0);
            }

            for (const p of this.projectiles) {
                const tex = p.kind === 'spike' ? this.textures.spike
                    : p.kind === 'nail' ? this.textures.nail
                        : p.kind === 'saw' ? this.textures.saw
                            : this.textures.bolt;
                const spr = this.borrow('projectiles', tex);
                spr.x = p.x;
                spr.y = p.y;
                spr.rotation = p.kind === 'saw' ? (p.spin || 0) : Math.atan2(p.vy, p.vx);
                spr.scale.set(1.15);
            }

            for (const orb of this.orbs) {
                if (orb.x == null) continue;
                const spr = this.borrow('orbs', this.textures.wrench);
                spr.x = orb.x;
                spr.y = orb.y;
                spr.rotation = orb.angle;
            }

            for (const p of this.particles) {
                const tex = p.kind === 'ring' ? this.textures.ring
                    : p.kind === 'debris' ? this.textures.debris
                        : this.textures.spark;
                const spr = this.borrow('particles', tex);
                spr.x = p.x;
                spr.y = p.y;
                const lifePct = p.maxLife ? p.life / p.maxLife : Math.min(1, p.life / 200);
                spr.alpha = Math.max(0, lifePct);
                spr.tint = p.color != null ? p.color : 0xffaa33;
                const sc = (p.scale || 1) * (p.kind === 'ring' ? 1 : 1);
                spr.scale.set(sc);
                spr.rotation = p.kind === 'debris' ? (p.life * 0.02) : 0;
            }

            // FX graphics (welder / rail / hammer / shield / HP bars)
            const fx = this.scene.fx;
            fx.clear();
            if (this.player.powers.pulseShield > 0 && this.player.shieldActive) {
                const pulse = 0.45 + Math.sin(performance.now() / 120) * 0.25;
                fx.lineStyle(3, 0x66ddff, pulse);
                fx.drawCircle(this.player.x, this.player.y, this.player.radius + 10);
                fx.lineStyle(1, 0xaaffff, pulse * 0.6);
                fx.drawCircle(this.player.x, this.player.y, this.player.radius + 14);
            }
            if (this.player.overclockActive > 0) {
                fx.lineStyle(2, 0xff8844, 0.5 + Math.sin(performance.now() / 80) * 0.3);
                fx.drawCircle(this.player.x, this.player.y, this.player.radius + 6);
            }
            if (this.welderFlash) {
                fx.beginFill(0x66ddff, 0.3);
                fx.moveTo(this.player.x, this.player.y);
                fx.arc(
                    this.player.x, this.player.y, this.welderFlash.range,
                    this.welderFlash.angle - this.welderFlash.arc / 2,
                    this.welderFlash.angle + this.welderFlash.arc / 2
                );
                fx.endFill();
            }
            if (this.railFlash) {
                fx.lineStyle(3, 0xffee88, 0.85);
                fx.moveTo(this.railFlash.x1, this.railFlash.y1);
                fx.lineTo(this.railFlash.x2, this.railFlash.y2);
            }
            if (this.hammerFlash > 0) {
                const hammer = this.weapons.find((w) => w.id === 'forgeHammer');
                const r = hammer ? this.weaponStats(hammer).range : 70;
                fx.lineStyle(2, 0xff8844, this.hammerFlash / 180);
                fx.drawCircle(this.player.x, this.player.y, r);
            }
            for (const z of this.zones) {
                fx.beginFill(0x665522, 0.22);
                fx.drawCircle(z.x, z.y, z.radius);
                fx.endFill();
                fx.lineStyle(1, 0xaa8833, 0.4);
                fx.drawCircle(z.x, z.y, z.radius);
            }
            for (const e of this.enemies) {
                const pct = Math.max(0, e.hp / e.maxHp);
                if (pct >= 0.999) continue;
                const bw = 26;
                const by = e.y - e.radius - 12;
                fx.beginFill(0x000000, 0.75);
                fx.drawRect(e.x - bw / 2, by, bw, 4);
                fx.endFill();
                fx.beginFill(pct > 0.35 ? 0x44dd66 : 0xff4444);
                fx.drawRect(e.x - bw / 2, by, bw * pct, 4);
                fx.endFill();
            }

            const flash = this.player.invincibleMs > 0 && Math.floor(this.player.invincibleMs / 60) % 2;
            this.scene.playerSprite.visible = !flash;
            this.scene.playerShadow.visible = !flash;
            this.scene.playerSprite.x = this.player.x;
            this.scene.playerSprite.y = this.player.y + (this.player.moving ? Math.sin(this.player.anim / 70) * 1.5 : 0);
            this.scene.playerShadow.x = this.player.x + 3;
            this.scene.playerShadow.y = this.player.y + 12;
            this.scene.playerSprite.rotation = this.player.facing;
            const walk = this.player.moving ? 1 + Math.abs(Math.sin(this.player.anim / 90)) * 0.06 : 1;
            const dashScale = this.player.dashMs > 0 ? 1.15 : 1;
            this.scene.playerSprite.scale.set(0.92 * walk * dashScale);
            this.scene.playerSprite.tint = this.player.overclockActive > 0 ? 0xffcc88
                : (this.player.powers.berserk > 0 && this.player.hp / this.player.maxHp <= 0.4) ? 0xff8888
                    : 0xffffff;
        } else if (this.scene.playerShadow) {
            this.scene.playerShadow.visible = false;
            this.scene.playerSprite.visible = false;
        }

        this.syncHud();
        this.syncOverlay();
    }

    syncHud() {
        if (!this.scene) return;
        const pct = this.xpToNext > 0 ? this.xp / this.xpToNext : 0;
        const barW = this.width - 40;
        this.scene.xpFill.clear();
        this.scene.xpFill.beginFill(0xff9a22);
        this.scene.xpFill.drawRoundedRect(20, 8, Math.max(0, barW * pct), 10, 3);
        this.scene.xpFill.endFill();
        this.scene.xpFill.beginFill(0xffe08a, 0.45);
        this.scene.xpFill.drawRect(22, 9, Math.max(0, barW * pct - 4), 3);
        this.scene.xpFill.endFill();

        if (this.scene.bannerText) {
            if (this.arenaBannerMs > 0 && this.gameState === 'playing') {
                this.scene.bannerText.visible = true;
                this.scene.bannerText.text = `▶ ${this.arenaBannerName}`;
                this.scene.bannerText.alpha = Math.min(1, this.arenaBannerMs / 500);
            } else {
                this.scene.bannerText.visible = false;
            }
        }

        const arenaName = (RR_ARENAS[this.arenaIndex] || RR_ARENAS[0]).name;
        const p = this.player;
        const hudKey = `${p.hp}|${this.level}|${this.wave}|${this.score}|${arenaName}|${this.weapons.map((w) => w.id + w.level).join(',')}|${p.shieldActive}|${p.dashCd > 0}|${p.overclockActive > 0}|${p.hp / p.maxHp <= 0.4}`;
        if (hudKey === this.scene.lastHudKey && !this.hudDirty) return;
        this.scene.lastHudKey = hudKey;
        this.hudDirty = false;
        const powerBits = [];
        const pw = this.player.powers;
        if (pw.pulseShield) powerBits.push(this.player.shieldActive ? 'SHIELD' : 'shield…');
        if (pw.dash) powerBits.push(this.player.dashCd > 0 ? `dash ${Math.ceil(this.player.dashCd / 1000)}s` : 'DASH');
        if (pw.overclock) powerBits.push(this.player.overclockActive > 0 ? 'OVERCLOCK!' : 'oc…');
        if (pw.thorns) powerBits.push('thorns');
        if (pw.berserk && this.player.hp / this.player.maxHp <= 0.4) powerBits.push('OVERTIME');
        if (pw.ricochet) powerBits.push('bank');
        if (pw.chainKill) powerBits.push('chain');
        if (pw.magnetPulse) powerBits.push('magnet');
        this.scene.infoText.text =
            `HP ${this.player.hp}/${this.player.maxHp}  Lv ${this.level}  Wave ${this.wave}  Score ${this.score}` +
            (powerBits.length ? `  ·  ${powerBits.join(' ')}` : '');
        this.scene.wpnText.text =
            `${arenaName}  ·  ` + this.weapons.map((w) => `${RR_WEAPONS[w.id].name} L${w.level}`).join(' · ');
    }

    syncOverlay() {
        if (!this.scene) return;
        const key = this.gameState === 'levelup'
            ? `levelup:${this.levelUpCards.map((c) => c.weaponId || c.statId).join(',')}`
            : this.gameState === 'pickrun'
                ? `pickrun:${this.selectedRun}`
                : this.gameState;
        if (this.overlayState === key) return;
        this.overlayState = key;

        const overlay = this.scene.overlay;
        overlay.removeChildren();

        if (this.gameState === 'playing') {
            overlay.visible = false;
            return;
        }
        overlay.visible = true;

        if (this.gameState === 'menu') {
            this.buildCenterOverlay(overlay, 'RIVET RAGE', [
                'Endless factory survival — weapons auto-aim',
                'Move: WASD   Dash: Shift/E   Pause: P   Reset: R',
                'Pick a run type, then stack wild power-ups',
                'Press SPACE to choose your run'
            ], 0xffaa33);
        } else if (this.gameState === 'pickrun') {
            this.buildPickRunOverlay(overlay);
        } else if (this.gameState === 'paused') {
            this.buildCenterOverlay(overlay, 'PAUSED', [
                'Press SPACE or P to resume',
                this.player.powers.dash ? 'Dash: Shift or E' : 'Find Jet Boots for dash'
            ], 0xffff66);
        } else if (this.gameState === 'gameOver') {
            this.buildCenterOverlay(overlay, 'SHIFT OVER', [
                `Score ${this.score}   Kills ${this.kills}   Wave ${this.wave}`,
                'Press SPACE to pick a new run'
            ], 0xff4444);
        } else if (this.gameState === 'levelup') {
            this.buildLevelUpOverlay(overlay);
        }
    }

    buildPickRunOverlay(overlay) {
        const bg = new PIXI.Graphics();
        bg.beginFill(0x000000, 0.78);
        bg.drawRect(0, 0, this.width, this.height);
        bg.endFill();
        overlay.addChild(bg);

        const title = new PIXI.Text('CHOOSE YOUR RUN', new PIXI.TextStyle({
            fontFamily: 'Courier New', fontSize: 26, fill: 0xffaa33, fontWeight: 'bold'
        }));
        title.anchor.set(0.5);
        title.x = this.width / 2;
        title.y = 48;
        overlay.addChild(title);

        const hint = new PIXI.Text('← → ↑ ↓ or 1–6   SPACE / click confirm', new PIXI.TextStyle({
            fontFamily: 'Courier New', fontSize: 13, fill: 0xaabbcc
        }));
        hint.anchor.set(0.5);
        hint.x = this.width / 2;
        hint.y = 80;
        overlay.addChild(hint);

        const rects = this.getRunRects();
        RR_RUNS.forEach((run, i) => {
            const r = rects[i];
            const selected = i === this.selectedRun;
            const g = new PIXI.Graphics();
            g.beginFill(selected ? 0x3a2a14 : 0x1a140e);
            g.lineStyle(selected ? 3 : 2, run.color);
            g.drawRoundedRect(r.x, r.y, r.w, r.h, 6);
            g.endFill();
            g.beginFill(run.color, 0.18);
            g.drawRect(r.x, r.y, 6, r.h);
            g.endFill();
            overlay.addChild(g);

            const n = new PIXI.Text(run.name, new PIXI.TextStyle({
                fontFamily: 'Courier New', fontSize: 16, fill: run.color, fontWeight: 'bold'
            }));
            n.x = r.x + 12;
            n.y = r.y + 16;
            overlay.addChild(n);

            const d = new PIXI.Text(run.desc, new PIXI.TextStyle({
                fontFamily: 'Courier New', fontSize: 12, fill: 0xccddee,
                wordWrap: true, wordWrapWidth: r.w - 20
            }));
            d.x = r.x + 12;
            d.y = r.y + 48;
            overlay.addChild(d);

            if (selected) {
                const s = new PIXI.Text('▶', new PIXI.TextStyle({
                    fontFamily: 'Courier New', fontSize: 18, fill: run.color
                }));
                s.x = r.x + r.w - 28;
                s.y = r.y + 12;
                overlay.addChild(s);
            }
        });
    }

    buildCenterOverlay(overlay, title, lines, color) {
        const bg = new PIXI.Graphics();
        bg.beginFill(0x0a0604, 0.78);
        bg.drawRect(0, 0, this.width, this.height);
        bg.endFill();
        overlay.addChild(bg);

        const panel = new PIXI.Graphics();
        panel.beginFill(0x1c140c, 0.92);
        panel.lineStyle(3, color, 0.9);
        panel.drawRoundedRect(this.width / 2 - 250, this.height / 2 - 130, 500, 230, 10);
        panel.endFill();
        overlay.addChild(panel);

        const t = new PIXI.Text(title, new PIXI.TextStyle({
            fontFamily: 'Courier New', fontSize: 36, fill: color, fontWeight: 'bold',
            dropShadow: true, dropShadowColor: '#000000', dropShadowDistance: 2
        }));
        t.anchor.set(0.5);
        t.x = this.width / 2;
        t.y = this.height / 2 - 60;
        overlay.addChild(t);

        lines.forEach((line, i) => {
            const l = new PIXI.Text(line, new PIXI.TextStyle({
                fontFamily: 'Courier New', fontSize: 14, fill: 0xffffff
            }));
            l.anchor.set(0.5);
            l.x = this.width / 2;
            l.y = this.height / 2 - 10 + i * 24;
            overlay.addChild(l);
        });
    }

    buildLevelUpOverlay(overlay) {
        const bg = new PIXI.Graphics();
        bg.beginFill(0x000000, 0.7);
        bg.drawRect(0, 0, this.width, this.height);
        bg.endFill();
        overlay.addChild(bg);

        const title = new PIXI.Text('LEVEL UP — pick one (1 / 2 / 3 or click)', new PIXI.TextStyle({
            fontFamily: 'Courier New', fontSize: 18, fill: 0xffd700, fontWeight: 'bold'
        }));
        title.anchor.set(0.5);
        title.x = this.width / 2;
        title.y = this.height / 2 - 120;
        overlay.addChild(title);

        const rects = this.getCardRects();
        this.levelUpCards.forEach((card, i) => {
            const r = rects[i];
            const g = new PIXI.Graphics();
            g.beginFill(0x22180e);
            g.lineStyle(2, card.type === 'weapon' ? 0xffaa33 : 0x66aaff);
            g.drawRoundedRect(r.x, r.y, r.w, r.h, 8);
            g.endFill();
            g.beginFill(card.type === 'weapon' ? 0xffaa33 : 0x66aaff, 0.2);
            g.drawRect(r.x, r.y, r.w, 8);
            g.endFill();
            overlay.addChild(g);

            let name;
            let desc;
            if (card.type === 'weapon') {
                const def = RR_WEAPONS[card.weaponId];
                name = card.upgrade ? `${def.name} +1` : def.name;
                desc = card.upgrade
                    ? `Upgrade to level ${(this.weapons.find((w) => w.id === card.weaponId)?.level || 1) + 1}`
                    : def.desc;
            } else {
                const def = RR_STATS[card.statId];
                name = def.name;
                desc = def.desc;
            }

            const n = new PIXI.Text(`${i + 1}. ${name}`, new PIXI.TextStyle({
                fontFamily: 'Courier New', fontSize: 15, fill: 0xffffff, fontWeight: 'bold',
                wordWrap: true, wordWrapWidth: r.w - 20
            }));
            n.x = r.x + 12;
            n.y = r.y + 18;
            overlay.addChild(n);

            const d = new PIXI.Text(desc, new PIXI.TextStyle({
                fontFamily: 'Courier New', fontSize: 13, fill: 0xaabbcc,
                wordWrap: true, wordWrapWidth: r.w - 20
            }));
            d.x = r.x + 12;
            d.y = r.y + 72;
            overlay.addChild(d);
        });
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
        if (this.rafId) cancelAnimationFrame(this.rafId);
        if (!this.isPreview && this.graphics) {
            const ticker = this.graphics.getTicker?.();
            if (ticker && this.tickerCallback) ticker.remove(this.tickerCallback);
            if (this.graphics.app) {
                this.graphics.app.destroy(true, { children: true, texture: true, baseTexture: true });
            }
        }
        this.scene = null;
        this.textures = null;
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
