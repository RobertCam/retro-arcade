/**
 * Star Siege — Space Invaders-style shooter (pixel-art sprites + procedural fallback).
 */
const STAR_SIEGE_SPRITES = {
    'alien-top-a': 'assets/games/space-invaders/sprites/alien-top-a.png',
    'alien-top-b': 'assets/games/space-invaders/sprites/alien-top-b.png',
    'alien-mid-a': 'assets/games/space-invaders/sprites/alien-mid-a.png',
    'alien-mid-b': 'assets/games/space-invaders/sprites/alien-mid-b.png',
    'alien-bot-a': 'assets/games/space-invaders/sprites/alien-bot-a.png',
    'alien-bot-b': 'assets/games/space-invaders/sprites/alien-bot-b.png',
    player: 'assets/games/space-invaders/sprites/player.png',
    'bullet-player': 'assets/games/space-invaders/sprites/bullet-player.png',
    'bullet-alien': 'assets/games/space-invaders/sprites/bullet-alien.png',
    ufo: 'assets/games/space-invaders/sprites/ufo.png',
    explosion: 'assets/games/space-invaders/sprites/explosion.png',
    'bunker-cell': 'assets/games/space-invaders/sprites/bunker-cell.png'
};

class SpaceInvadersGame {
    constructor(canvas) {
        this.canvas = canvas;
        this.width = 800;
        this.height = 600;
        this.isPreview = canvas.width < 400;
        this.onReady = null;
        this.isReady = false;

        if (this.isPreview) {
            this.ctx = canvas.getContext('2d');
            this.graphics = null;
        } else {
            this.ctx = null;
            this.graphics = new GraphicsCore(canvas, {
                width: this.width,
                height: this.height,
                backgroundColor: 0x000011,
                pixelPerfect: true
            });
        }

        this.gameState = 'menu';
        this.score = 0;
        this.lives = 3;
        this.wave = 1;

        this.player = { x: this.width / 2, y: this.height - 48, w: 36, h: 18, speed: 5.2 };
        this.playerBullet = null;
        this.alienBullets = [];
        this.aliens = [];
        this.bunkers = [];
        this.ufo = null;
        this.explosions = [];

        this.formationX = 0;
        this.alienDir = 1;
        this.alienStepTimer = 0;
        this.alienBaseStepDelay = 380;
        this.alienFireTimer = 0;
        this.diveTimer = 0;
        this.formationPhase = 0;
        this.ufoTimer = 0;
        this.waveClearFlash = 0;
        this.invincibleMs = 0;
        this.starPhase = 0;
        this.playerMoveDir = 0;
        this.fxParticles = [];
        this.popups = [];

        this.spriteTextures = {};
        this.spriteManager = null;

        this.keys = {};
        this.touchFiring = false;
        this.pointerAim = false;
        this.lastTime = 0;
        this.tickerCallback = null;
        this.rafId = null;

        this.setupInput();

        if (this.isPreview) {
            this.gameLoop();
        } else {
            this.initGraphics();
        }
    }

    // ── Init / loop ─────────────────────────────────────────────────

    markReady() {
        this.isReady = true;
        queueMicrotask(() => {
            if (typeof this.onReady === 'function') this.onReady();
        });
    }

    async initGraphics() {
        if (this.isPreview) return;
        try {
            await this.graphics.init();
            if (!this.graphics?.isInitialized) {
                this.startFallbackLoop();
                this.markReady();
                return;
            }
            await this.finishGraphicsInit();
        } catch (err) {
            console.error('Star Siege init failed:', err);
            this.startFallbackLoop();
            this.markReady();
        }
    }

    async finishGraphicsInit() {
        try {
            this.nesEffects = this.graphics.getScreenEffects();
            this.screenEffects = this.nesEffects;
            this.spriteManager = new SpriteManager(this.graphics);

            const bg = this.graphics.getLayer('background');
            const fg = this.graphics.getLayer('foreground');
            this.uiLayer = this.graphics.getLayer('ui');

            // The stock vignette is a flat grey sheet over the whole screen
            this.nesEffects.crtVignetteIntensity = 0;
            this.canvas.classList.add('fit-canvas');
            const scene = Backdrops.paint('siege')[0].canvas;
            const backdrop = new PIXI.Sprite(PIXI.Texture.from(scene));
            backdrop.texture.source.scaleMode = 'linear';
            backdrop.width = this.width + Backdrops.margin * 2;
            backdrop.height = this.height + Backdrops.margin * 2;
            backdrop.position.set(-Backdrops.margin, -Backdrops.margin);
            bg.addChild(backdrop);

            this.stars = this.buildStars();
            this.staticBg = new PIXI.Graphics();
            this.drawStaticBackground(this.staticBg);
            bg.addChild(this.staticBg);

            this.worldGfx = new PIXI.Container();
            fg.addChild(this.worldGfx);

            await this.loadSprites();

            this.startGameLoop();
            this.graphics.start?.();
            this.drawFrame();
        } catch (err) {
            console.error('Star Siege finishGraphicsInit failed:', err);
            this.startFallbackLoop();
        } finally {
            this.markReady();
        }
    }

    async loadSprites() {
        if (typeof assetLoader === 'undefined') return;
        const entries = Object.entries(STAR_SIEGE_SPRITES);
        await Promise.all(entries.map(async ([key, path]) => {
            const tex = await assetLoader.loadTexture(path, { pixelPerfect: true });
            if (tex) this.spriteTextures[key] = tex;
        }));
    }

    buildStars() {
        const stars = [];
        const layers = [
            { count: 55, depth: 0.12, sizeMin: 1, sizeMax: 1, tint: 0x6a7a99 },
            { count: 40, depth: 0.28, sizeMin: 1, sizeMax: 2, tint: 0xb8c8e8 },
            { count: 22, drift: 0.55, sizeMin: 2, sizeMax: 3, tint: 0xffffff }
        ];
        let seed = 0;
        for (const layer of layers) {
            for (let i = 0; i < layer.count; i++) {
                seed++;
                stars.push({
                    x: (seed * 97 + 13) % this.width,
                    y: (seed * 53 + 17) % (this.height - 70),
                    size: layer.sizeMin + (seed % (layer.sizeMax - layer.sizeMin + 1)),
                    phase: (seed * 0.73) % (Math.PI * 2),
                    speed: 0.35 + (seed % 5) * 0.12,
                    drift: layer.drift,
                    tint: layer.tint
                });
            }
        }
        return stars;
    }

    getTexture(key) {
        return this.spriteTextures[key] || null;
    }

    spawnExplosion(x, y) {
        this.explosions.push({ x, y, life: 320, maxLife: 320 });
        for (let i = 0; i < 10; i++) {
            const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
            const speed = 1.2 + Math.random() * 2.4;
            this.fxParticles.push({
                x, y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 220 + Math.random() * 160,
                maxLife: 380,
                size: 1.5 + Math.random() * 2,
                color: i % 2 === 0 ? 0xffcc55 : 0xff7733
            });
        }
    }

    startFallbackLoop() {
        if (this.rafId) return;
        const tick = (now) => {
            if (this.lastTime === 0) this.lastTime = now;
            const deltaMs = Math.min(now - this.lastTime, 50);
            this.lastTime = now;
            this.gameLoop(deltaMs);
            this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
    }

    startGameLoop() {
        const ticker = this.graphics?.getTicker();
        if (ticker) {
            this.tickerCallback = (tickerObj) => {
                const deltaMs = Math.min(Math.max((tickerObj.deltaTime ?? 1) * 16.67, 1), 50);
                this.gameLoop(deltaMs);
            };
            ticker.add(this.tickerCallback);
        } else {
            this.startFallbackLoop();
        }
    }

    gameLoop(deltaMs = 16.67) {
        if (this.isPreview) {
            const now = performance.now();
            if (this.lastTime === 0) this.lastTime = now;
            deltaMs = Math.min(now - this.lastTime, 50);
            this.lastTime = now;
            this.drawPreviewFrame();
            requestAnimationFrame(() => this.gameLoop());
            return;
        }
        if (Number.isFinite(deltaMs) && deltaMs > 0) {
            this.starPhase += deltaMs * 0.004;
        }
        this.update(deltaMs);
        this.drawFrame();
    }

    // ── Input ───────────────────────────────────────────────────────

    setupInput() {
        this.keydownHandler = (e) => {
            if (arcadeDialogOpen()) return;

            const activeCanvas = document.getElementById('game-canvas');
            if (activeCanvas !== this.canvas) return;

            this.keys[e.code] = true;

            if (e.code === 'Space') {
                if (this.gameState === 'menu' || this.gameState === 'gameOver') {
                    e.preventDefault();
                    this.startGame();
                } else if (this.gameState === 'playing') {
                    e.preventDefault();
                    this.firePlayerBullet();
                }
            }
            if (e.code === 'KeyP' && this.gameState === 'playing') this.gameState = 'paused';
            else if (e.code === 'KeyP' && this.gameState === 'paused') this.gameState = 'playing';
            if (e.code === 'KeyR') this.startGame();
        };
        this.keyupHandler = (e) => { this.keys[e.code] = false; };
        document.addEventListener('keydown', this.keydownHandler);
        document.addEventListener('keyup', this.keyupHandler);

        if (this.isPreview) return;
        this.pointerDownHandler = (e) => {
            if (arcadeDialogOpen()) return;
            if (document.getElementById('game-canvas') !== this.canvas) return;
            if (this.gameState === 'menu' || this.gameState === 'gameOver') {
                this.startGame();
                return;
            }
            if (this.gameState === 'paused') {
                this.togglePause();
                return;
            }
            if (this.gameState !== 'playing') return;
            this.pointerAim = true;
            this.touchFiring = isTouchPlay();
            this.canvas.setPointerCapture?.(e.pointerId);
            this.moveShipToClientX(e.clientX);
            this.firePlayerBullet();
        };
        this.pointerMoveHandler = (e) => {
            if (!this.pointerAim || this.gameState !== 'playing') return;
            this.moveShipToClientX(e.clientX);
        };
        this.pointerUpHandler = () => {
            this.pointerAim = false;
            this.touchFiring = false;
        };
        this.canvas.addEventListener('pointerdown', this.pointerDownHandler);
        this.canvas.addEventListener('pointermove', this.pointerMoveHandler);
        this.canvas.addEventListener('pointerup', this.pointerUpHandler);
        this.canvas.addEventListener('pointercancel', this.pointerUpHandler);
        this.canvas.style.touchAction = 'none';
    }

    togglePause() {
        if (this.gameState === 'playing') this.gameState = 'paused';
        else if (this.gameState === 'paused') this.gameState = 'playing';
    }

    moveShipToClientX(clientX) {
        const p = canvasPoint(this.canvas, clientX, 0);
        this.player.x = Math.max(30, Math.min(this.width - 30, p.x));
    }

    startGame() {
        this.gameState = 'playing';
        this.score = 0;
        this.lives = 3;
        this.wave = 1;
        this.player.x = this.width / 2;
        this.playerBullet = null;
        this.alienBullets = [];
        this.ufo = null;
        this.ufoTimer = 8000;
        this.invincibleMs = 0;
        this.explosions = [];
        this.fxParticles = [];
        this.popups = [];
        this.spawnWave();
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('space-invaders', 'start');
    }

    gameOver() {
        this.gameState = 'gameOver';
        if (typeof audioManager !== 'undefined') audioManager.playSfx('gameOver');
        if (highScoreManager.checkHighScore('space-invaders', this.score)) {
            highScoreManager.requestNameEntry('space-invaders', this.score);
        }
    }

    loseLife() {
        this.lives--;
        this.playerBullet = null;
        this.alienBullets = [];
        this.invincibleMs = 1500;
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('space-invaders', 'playerHit');
        if (this.lives <= 0) {
            this.gameOver();
        }
    }

    // ── Wave / entities ─────────────────────────────────────────────

    spawnWave() {
        this.aliens = [];
        this.formationX = 0;
        this.alienDir = 1;
        this.alienStepTimer = 0;
        this.alienFireTimer = 0;
        this.diveTimer = 1400;
        this.formationPhase = 0;
        this.waveClearFlash = 0;

        const cols = 11;
        const rows = 5;
        const startX = 80;
        const startY = 72;
        const gapX = 44;
        const gapY = 36;

        for (let row = 0; row < rows; row++) {
            let type = 'bottom';
            let points = 10;
            let color = 0x44ff44;
            if (row === 0) {
                type = 'top';
                points = 30;
                color = 0xff44ff;
            } else if (row <= 2) {
                type = 'mid';
                points = 20;
                color = 0x44ccff;
            }

            for (let col = 0; col < cols; col++) {
                this.aliens.push({
                    row,
                    col,
                    x: startX + col * gapX,
                    y: startY + row * gapY,
                    w: 28,
                    h: 22,
                    alive: true,
                    type,
                    points,
                    color,
                    anim: 0,
                    mode: 'form',
                    wx: 0,
                    wy: 0,
                    diveT: 0,
                    diveFromX: 0,
                    diveFromY: 0,
                    diveSide: 1
                });
            }
        }

        this.createBunkers();
    }

    createBunkers() {
        this.bunkers = [];
        const positions = [120, 280, 440, 600];
        const cell = 4;
        const cols = 12;
        const rows = 8;

        for (const bx of positions) {
            const cells = [];
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const inArch =
                        (r < 4 && c >= 3 && c <= 8) ||
                        (r >= 4 && c >= 4 && c <= 7);
                    if (inArch) {
                        cells.push({
                            x: bx + c * cell,
                            y: this.height - 130 + r * cell,
                            w: cell,
                            h: cell,
                            alive: true
                        });
                    }
                }
            }
            this.bunkers.push({ cells });
        }
    }

    aliveAlienCount() {
        return this.aliens.filter((a) => a.alive).length;
    }

    getAlienStepDelay() {
        const alive = this.aliveAlienCount();
        const speedup = Math.max(0, 55 - alive) * 6;
        const waveBonus = (this.wave - 1) * 55;
        return Math.max(70, this.alienBaseStepDelay - speedup - waveBonus);
    }

    firePlayerBullet() {
        if (this.playerBullet?.active) return;
        this.playerBullet = {
            x: this.player.x,
            y: this.player.y - 8,
            w: 4,
            h: 12,
            vy: -11,
            active: true
        };
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('space-invaders', 'shoot');
    }

    fireAlienBullet(fromAlien, vx = 0) {
        this.alienBullets.push({
            x: fromAlien.x,
            y: fromAlien.y + fromAlien.h,
            w: 4,
            h: 10,
            vx,
            vy: 5 + this.wave * 0.55
        });
    }

    spawnUfo() {
        if (this.ufo?.active) return;
        const fromLeft = Math.random() < 0.5;
        this.ufo = {
            x: fromLeft ? -40 : this.width + 40,
            y: 36,
            w: 40,
            h: 16,
            vx: fromLeft ? 2.2 : -2.2,
            active: true,
            points: [50, 100, 150, 300][Math.floor(Math.random() * 4)]
        };
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('space-invaders', 'ufo');
    }

    completeWave() {
        this.wave++;
        this.score += 200 + this.wave * 50;
        this.waveClearFlash = 600;
        this.playerBullet = null;
        this.alienBullets = [];
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('space-invaders', 'waveClear');
        this.nesEffects?.flash?.('#00FF88', 200);
        setTimeout(() => {
            if (this.gameState === 'playing') this.spawnWave();
        }, 700);
    }

    // ── Update ──────────────────────────────────────────────────────

    update(dt) {
        if (this.gameState !== 'playing') return;
        if (!Number.isFinite(dt) || dt <= 0) return;

        const dtNorm = dt / 16.67;
        this.updateExplosions(dt);
        this.updateFxParticles(dtNorm);
        this.popups.forEach((p) => { p.life -= dt; p.y -= 0.6 * dtNorm; });
        this.popups = this.popups.filter((p) => p.life > 0);

        if (this.waveClearFlash > 0) {
            this.waveClearFlash -= dt;
            return;
        }

        if (this.invincibleMs > 0) this.invincibleMs -= dt;

        this.playerMoveDir = 0;
        if (this.keys['ArrowLeft'] || this.keys['KeyA']) {
            this.player.x -= this.player.speed * dtNorm;
            this.playerMoveDir = -1;
        }
        if (this.keys['ArrowRight'] || this.keys['KeyD']) {
            this.player.x += this.player.speed * dtNorm;
            this.playerMoveDir = 1;
        }
        this.player.x = Math.max(30, Math.min(this.width - 30, this.player.x));

        if (this.touchFiring) this.firePlayerBullet();

        this.updatePlayerBullet(dtNorm);
        this.updateAliens(dt);
        this.updateAlienBullets(dtNorm);
        this.updateUfo(dtNorm);
        this.checkCollisions();

        if (this.aliveAlienCount() === 0 && this.waveClearFlash <= 0) {
            this.completeWave();
        }
    }

    updatePlayerBullet(dtNorm) {
        const b = this.playerBullet;
        if (!b?.active) return;
        b.y += b.vy * dtNorm;
        if (b.y + b.h < 0) b.active = false;
    }

    alienWorldPos(alien) {
        if (alien.mode !== 'form') {
            return { x: alien.wx, y: alien.wy };
        }
        const sway = Math.sin(this.formationPhase) * 14;
        return { x: alien.x + this.formationX + sway, y: alien.y };
    }

    /**
     * Galaxian-style squadron: a leader from one flank and its nearest
     * neighbours flash a warning, loop out of formation and swoop at the ship.
     */
    launchSquadron() {
        const ready = this.aliens.filter((a) => a.alive && a.mode === 'form');
        const busy = this.aliens.filter((a) => a.alive && a.mode !== 'form').length;
        const room = Math.min(ready.length, 6 - busy, 3 + Math.floor((this.wave - 1) / 3));
        if (room <= 0) return;
        const side = Math.random() < 0.5 ? -1 : 1;
        const edge = side < 0 ? Math.min(...ready.map((a) => a.col)) : Math.max(...ready.map((a) => a.col));
        const flank = ready.filter((a) => a.col === edge);
        const lead = flank[Math.floor(Math.random() * flank.length)];
        ready
            .sort((m, n) => Math.hypot(m.x - lead.x, m.y - lead.y) - Math.hypot(n.x - lead.x, n.y - lead.y))
            .slice(0, room)
            .forEach((a, i) => this.startDive(a, side, i));
        this.sfx('dive');
    }

    startDive(alien, side = 1, slot = 0) {
        if (!alien?.alive || alien.mode !== 'form') return;
        const home = this.alienWorldPos(alien);
        alien.mode = 'warn';
        alien.warnMs = 480 + slot * 170;
        alien.diveSide = side;
        alien.slot = slot;
        alien.shots = 2;
        alien.wx = home.x;
        alien.wy = home.y;
        alien.rot = 0;
        alien.trail = [];
    }

    updateDiver(a, dt) {
        const n = dt / 16.67;
        if (a.mode === 'warn') {
            const home = this.homePos(a);
            a.wx = home.x + (Math.random() - 0.5) * 3;
            a.wy = home.y;
            a.warnMs -= dt;
            if (a.warnMs <= 0) {
                a.mode = 'dive';
                a.diveT = 0;
                a.loop = 0;
                a.wx = home.x;
            }
            return;
        }

        a.trail.push({ x: a.wx + a.w / 2, y: a.wy + a.h / 2 });
        if (a.trail.length > 22) a.trail.shift();
        const speed = 4 + Math.min(2.2, this.wave * 0.22);

        if (a.mode === 'dive') {
            let vx;
            let vy;
            if (a.loop < Math.PI) {
                // Peel up and over towards the outside, ending nose-down
                a.loop += (speed / 40) * n;
                vx = Math.sin(a.loop) * a.diveSide * speed;
                vy = -Math.cos(a.loop) * speed;
            } else {
                a.diveT += n;
                const aim = this.player.x - a.w / 2 + (a.slot % 2 ? 1 : -1) * Math.ceil(a.slot / 2) * 46;
                const pull = Math.max(-1, Math.min(1, (aim - a.wx) / 130));
                vx = (pull * 0.95 + Math.sin(a.diveT * 0.075) * 0.55 * a.diveSide) * speed;
                vy = speed;
                if (a.shots > 0 && a.wy > 230 && a.wy < 430 && Math.random() < 0.05 * n) {
                    a.shots--;
                    this.fireAlienBullet({ x: a.wx + a.w / 2, y: a.wy, h: a.h }, Math.max(-1.6, Math.min(1.6, (this.player.x - a.wx) / 90)));
                }
            }
            a.wx = Math.max(6, Math.min(this.width - a.w - 6, a.wx + vx * n));
            a.wy += vy * n;
            this.turnTo(a, Math.atan2(vy, vx) - Math.PI / 2, 0.2 * n);
            // Divers plough straight through the bunkers
            for (const bunker of this.bunkers) {
                if (this.hitBunker(a.wx + 6, a.wy + 4, a.w - 12, a.h - 6, bunker)) this.sparkle(a.wx + a.w / 2, a.wy + a.h, 0x7dffa8, 2);
            }
            if (a.wy > this.height + 24) {
                a.mode = 'return';
                a.wx = this.homePos(a).x;
                a.wy = -36;
                a.trail = [];
            }
            return;
        }

        const home = this.homePos(a);
        const dx = home.x - a.wx;
        const dy = home.y - a.wy;
        const d = Math.hypot(dx, dy);
        const step = Math.min(d, 3.4 * n);
        if (d < 4) {
            a.mode = 'form';
            a.trail = [];
            a.rot = 0;
            return;
        }
        a.wx += (dx / d) * step;
        a.wy += (dy / d) * step;
        this.turnTo(a, 0, 0.2 * n);
    }

    homePos(a) {
        return { x: a.x + this.formationX + Math.sin(this.formationPhase) * 14, y: a.y };
    }

    turnTo(a, target, k) {
        let d = target - a.rot;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        a.rot += d * Math.min(1, k);
    }

    sparkle(x, y, color, count) {
        for (let i = 0; i < count; i++) {
            this.fxParticles.push({ x, y, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, life: 260, maxLife: 260, size: 2.5, color });
        }
    }

    sfx(name) {
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('space-invaders', name);
    }

    updateAliens(dt) {
        const dtNorm = dt / 16.67;
        this.formationPhase += dt * 0.0022;
        this.alienStepTimer += dt;
        const delay = this.getAlienStepDelay();
        if (this.alienStepTimer >= delay) {
            this.alienStepTimer = 0;
            const stepX = 8;
            const margin = 36;
            let minX = Infinity;
            let maxX = -Infinity;
            for (const a of this.aliens) {
                if (!a.alive || a.mode !== 'form') continue;
                const pos = this.alienWorldPos(a);
                minX = Math.min(minX, pos.x);
                maxX = Math.max(maxX, pos.x + a.w);
            }
            if (Number.isFinite(minX)) {
                if ((this.alienDir > 0 && maxX >= this.width - margin) ||
                    (this.alienDir < 0 && minX <= margin)) {
                    this.alienDir *= -1;
                } else {
                    this.formationX += this.alienDir * stepX;
                }
            }
            for (const a of this.aliens) {
                if (a.alive) a.anim = 1 - a.anim;
            }
        }

        this.diveTimer -= dt;
        if (this.diveTimer <= 0) {
            this.diveTimer = Math.max(1500, 3300 - this.wave * 200);
            this.launchSquadron();
        }

        for (const a of this.aliens) {
            if (!a.alive) continue;
            if (a.mode !== 'form') this.updateDiver(a, dt);

            const pos = this.alienWorldPos(a);
            if (this.invincibleMs <= 0 &&
                this.hitRect(pos.x, pos.y, a.w, a.h,
                    this.player.x - this.player.w / 2, this.player.y - this.player.h / 2,
                    this.player.w, this.player.h)) {
                a.alive = false;
                this.spawnExplosion(pos.x + a.w / 2, pos.y + a.h / 2);
                this.loseLife();
            }
        }

        this.alienFireTimer += dt;
        if (this.alienFireTimer > 620) {
            this.alienFireTimer = 0;
            this.tryAlienFire();
            if (this.wave >= 3 && Math.random() < 0.4) this.tryAlienFire();
        }
    }

    tryAlienFire() {
        const alive = this.aliens.filter((a) => a.alive && a.mode === 'form');
        if (!alive.length) return;
        if (Math.random() > 0.55 + this.wave * 0.07) return;

        const cols = {};
        for (const a of alive) {
            if (!cols[a.col] || a.row > cols[a.col].row) cols[a.col] = a;
        }
        const shooters = Object.values(cols);
        const shooter = shooters[Math.floor(Math.random() * shooters.length)];
        this.fireAlienBullet({
            x: this.alienWorldPos(shooter).x + shooter.w / 2,
            y: this.alienWorldPos(shooter).y,
            h: shooter.h
        });
    }

    updateExplosions(dt) {
        for (let i = this.explosions.length - 1; i >= 0; i--) {
            this.explosions[i].life -= dt;
            if (this.explosions[i].life <= 0) this.explosions.splice(i, 1);
        }
    }

    updateFxParticles(dtNorm) {
        for (let i = this.fxParticles.length - 1; i >= 0; i--) {
            const p = this.fxParticles[i];
            p.x += p.vx * dtNorm;
            p.y += p.vy * dtNorm;
            p.vx *= 0.96;
            p.vy *= 0.96;
            p.life -= dtNorm * 16.67;
            if (p.life <= 0) this.fxParticles.splice(i, 1);
        }
    }

    updateAlienBullets(dtNorm) {
        for (let i = this.alienBullets.length - 1; i >= 0; i--) {
            const b = this.alienBullets[i];
            b.x += b.vx * dtNorm;
            b.y += b.vy * dtNorm;
            if (b.y > this.height) this.alienBullets.splice(i, 1);
        }
    }

    updateUfo(dtNorm) {
        this.ufoTimer -= dtNorm * 16.67;
        if (this.ufoTimer <= 0) {
            this.ufoTimer = 12000 + Math.random() * 15000;
            this.spawnUfo();
        }
        if (!this.ufo?.active) return;
        this.ufo.x += this.ufo.vx * dtNorm;
        if (this.ufo.x < -60 || this.ufo.x > this.width + 60) {
            this.ufo.active = false;
        }
    }

    checkCollisions() {
        const pb = this.playerBullet;
        if (pb?.active) {
            for (const a of this.aliens) {
                if (!a.alive) continue;
                const pos = this.alienWorldPos(a);
                if (this.hitRect(pb.x - pb.w / 2, pb.y, pb.w, pb.h, pos.x, pos.y, a.w, a.h)) {
                    a.alive = false;
                    const bonus = a.mode === 'dive' ? a.points * 2 : 0;
                    this.score += a.points + bonus;
                    if (bonus) {
                        this.popups.push({ x: pos.x + a.w / 2, y: pos.y, text: `+${a.points + bonus}`, life: 700 });
                        this.sparkle(pos.x + a.w / 2, pos.y + a.h / 2, a.color, 14);
                    }
                    pb.active = false;
                    this.spawnExplosion(pos.x + a.w / 2, pos.y + a.h / 2);
                    if (typeof audioManager !== 'undefined') audioManager.playGameSfx('space-invaders', 'alienHit');
                    break;
                }
            }

            if (pb.active && this.ufo?.active &&
                this.hitRect(pb.x - pb.w / 2, pb.y, pb.w, pb.h, this.ufo.x, this.ufo.y, this.ufo.w, this.ufo.h)) {
                this.score += this.ufo.points;
                this.ufo.active = false;
                pb.active = false;
                if (typeof audioManager !== 'undefined') audioManager.playGameSfx('space-invaders', 'ufo');
            }

            if (pb.active) {
                for (const bunker of this.bunkers) {
                    if (this.hitBunker(pb.x - pb.w / 2, pb.y, pb.w, pb.h, bunker)) {
                        pb.active = false;
                        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('space-invaders', 'bunkerHit');
                        break;
                    }
                }
            }
        }

        if (this.invincibleMs <= 0) {
            for (const b of this.alienBullets) {
                if (this.hitRect(b.x - b.w / 2, b.y, b.w, b.h,
                    this.player.x - this.player.w / 2, this.player.y - this.player.h / 2,
                    this.player.w, this.player.h)) {
                    this.alienBullets.length = 0;
                    this.loseLife();
                    break;
                }
            }
        }

        for (const b of this.alienBullets) {
            for (const bunker of this.bunkers) {
                if (this.hitBunker(b.x - b.w / 2, b.y, b.w, b.h, bunker)) {
                    b.y = this.height + 10;
                    if (typeof audioManager !== 'undefined') audioManager.playGameSfx('space-invaders', 'bunkerHit');
                    break;
                }
            }
        }
    }

    hitRect(ax, ay, aw, ah, bx, by, bw, bh) {
        return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
    }

    hitBunker(bx, by, bw, bh, bunker) {
        let hit = false;
        for (const cell of bunker.cells) {
            if (!cell.alive) continue;
            if (this.hitRect(bx, by, bw, bh, cell.x, cell.y, cell.w, cell.h)) {
                cell.alive = false;
                hit = true;
            }
        }
        return hit;
    }

    // ── Rendering ───────────────────────────────────────────────────

    drawStaticBackground(gfx) {
        gfx.clear();
        if (this.stars) {
            for (const s of this.stars) {
                const twinkle = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(this.starPhase * s.speed + s.phase));
                const driftX = (s.x + this.starPhase * s.drift * 18) % this.width;
                gfx.beginFill(s.tint, twinkle * 0.95);
                gfx.drawRect(driftX, s.y, s.size, s.size);
                gfx.endFill();
            }
        }

        // Launch deck
        gfx.rect(0, this.height - 30, this.width, 30).fill({ color: 0x0a1220, alpha: 0.88 });
        gfx.rect(0, this.height - 30, this.width, 2).fill({ color: 0x6fe0ff, alpha: 0.9 });
        for (let x = 0; x < this.width; x += 40) {
            gfx.rect(x + 2, this.height - 25, 36, 21).fill({ color: 0x24354f, alpha: 0.9 });
            gfx.rect(x + 2, this.height - 25, 36, 2).fill({ color: 0x5d7ca6, alpha: 0.8 });
            gfx.rect(x + 16, this.height - 15, 8, 3).fill({ color: (x / 40) % 2 ? 0xffb347 : 0x55e0ff, alpha: 0.9 });
        }
    }

    blitSprite(container, texKey, x, y, opts = {}) {
        const tex = this.getTexture(texKey);
        if (tex) {
            const spr = new PIXI.Sprite(tex);
            if (opts.width) spr.width = opts.width;
            if (opts.height) spr.height = opts.height;
            const aw = opts.anchorX ?? 0.5;
            const ah = opts.anchorY ?? 0;
            spr.x = x - aw * spr.width;
            spr.y = y - ah * spr.height;
            if (opts.alpha !== undefined) spr.alpha = opts.alpha;
            if (opts.tint !== undefined) spr.tint = opts.tint;
            if (opts.scale !== undefined) {
                spr.scale.x *= opts.scale;
                spr.scale.y *= opts.scale;
                spr.x = x - aw * spr.width;
                spr.y = y - ah * spr.height;
            }
            container.addChild(spr);
            return spr;
        }
        if (opts.fallback) opts.fallback(container, x, y);
        return null;
    }

    drawFrame() {
        if (!this.graphics?.isInitialized || !this.worldGfx) return;

        this.staticBg?.clear?.();
        if (this.staticBg) this.drawStaticBackground(this.staticBg);

        this.worldGfx.removeChildren();
        this.uiLayer.removeChildren();

        if (this.gameState === 'menu' || this.gameState === 'gameOver') {
            this.drawMenu(this.uiLayer);
            this.updateStatsPanel();
            return;
        }

        this.drawWorld(this.worldGfx);

        if (this.waveClearFlash > 0) {
            const flash = new PIXI.Graphics();
            flash.beginFill(0x00ff88, 0.25);
            flash.drawRect(0, 0, this.width, this.height);
            flash.endFill();
            this.uiLayer.addChild(flash);
            this.addCenterText(this.uiLayer, `WAVE ${this.wave}`, 0x00ffcc, 28, -20);
        }

        if (this.gameState === 'paused') {
            const overlay = new PIXI.Graphics();
            overlay.beginFill(0x000000, 0.6);
            overlay.drawRect(0, 0, this.width, this.height);
            overlay.endFill();
            this.uiLayer.addChild(overlay);
            this.addCenterText(this.uiLayer, 'PAUSED', 0xffff00, 32, -10);
            this.addCenterText(this.uiLayer, 'Press P to resume', 0xffffff, 16, 30);
        }

        this.updateStatsPanel();
    }

    drawWorld(container) {
        // Bunkers — tiled cell sprites so damage reads as chipped armor
        const bunkerTex = this.getTexture('bunker-cell');
        if (bunkerTex) {
            for (const bunker of this.bunkers) {
                for (const cell of bunker.cells) {
                    if (!cell.alive) continue;
                    this.blitSprite(container, 'bunker-cell', cell.x + cell.w / 2, cell.y + cell.h / 2, {
                        width: cell.w + 1,
                        height: cell.h + 1,
                        anchorX: 0.5,
                        anchorY: 0.5
                    });
                }
            }
        } else {
            const bunkerGfx = new PIXI.Graphics();
            for (const bunker of this.bunkers) {
                for (const cell of bunker.cells) {
                    if (!cell.alive) continue;
                    bunkerGfx.beginFill(0x46c86e);
                    bunkerGfx.drawRect(cell.x, cell.y, cell.w, cell.h);
                    bunkerGfx.endFill();
                    bunkerGfx.beginFill(0x96efb0, 0.55);
                    bunkerGfx.drawRect(cell.x, cell.y, cell.w, 1);
                    bunkerGfx.endFill();
                }
            }
            container.addChild(bunkerGfx);
        }

        // Divers draw last so they pass in front of the formation
        const order = this.aliens.filter((a) => a.alive).sort((m, n) => (m.mode !== 'form') - (n.mode !== 'form'));
        const streaks = new PIXI.Graphics();
        for (const a of order) {
            if (a.mode !== 'dive' || !a.trail) continue;
            a.trail.forEach((p, i) => {
                const k = (i + 1) / a.trail.length;
                streaks.beginFill(a.color, k * 0.28);
                streaks.drawCircle(p.x, p.y, 3 + k * 11);
                streaks.endFill();
                streaks.beginFill(i % 2 ? 0xffb347 : 0xfff2b0, k * k * 0.75);
                streaks.drawCircle(p.x, p.y, 1 + k * 4.5);
                streaks.endFill();
            });
        }
        container.addChild(streaks);
        for (const a of order) {
            const frame = a.anim ? 'b' : 'a';
            const prefix = a.type === 'top' ? 'alien-top' : a.type === 'mid' ? 'alien-mid' : 'alien-bot';
            const pos = this.alienWorldPos(a);
            const cx = pos.x + a.w / 2;
            const cy = pos.y + a.h / 2;
            const warn = a.mode === 'warn';
            const lit = warn && Math.floor(a.warnMs / 80) % 2 === 0;
            if (warn) {
                const ring = new PIXI.Graphics();
                ring.circle(cx, cy, 17 + (a.warnMs % 240) / 24).stroke({ width: 2.5, color: lit ? 0xffffff : 0xff3b3b, alpha: 0.95 });
                container.addChild(ring);
            }
            const size = (a.w + 2) * (a.mode === 'dive' ? 1.4 : warn ? 1.2 : 1);
            const spr = this.blitSprite(container, `${prefix}-${frame}`, cx, cy, {
                width: size,
                height: Math.round(size * (32 / 44)),
                anchorX: 0.5,
                anchorY: 0.5,
                tint: lit ? 0xff6a6a : undefined,
                fallback: (c, x, y) => this.drawAlienFallback(c, x - a.w / 2, y - a.h / 2, a)
            });
            if (spr && a.rot) {
                spr.anchor.set(0.5);
                spr.position.set(cx, cy);
                spr.rotation = a.rot;
            }
        }

        if (this.ufo?.active) {
            this.blitSprite(container, 'ufo', this.ufo.x + this.ufo.w / 2, this.ufo.y + this.ufo.h / 2, {
                width: this.ufo.w + 4,
                height: Math.round((this.ufo.w + 4) * (24 / 52)),
                anchorX: 0.5,
                anchorY: 0.5,
                fallback: (c) => this.drawUfoFallback(c, this.ufo)
            });
        }

        const blink = this.invincibleMs <= 0 || Math.floor(this.invincibleMs / 120) % 2 === 0;
        if (blink) {
            // Engine exhaust (stronger while strafing)
            const exhaust = new PIXI.Graphics();
            const flicker = 0.55 + 0.45 * Math.sin(this.starPhase * 14);
            const moving = this.playerMoveDir !== 0;
            exhaust.beginFill(0xffaa44, moving ? 0.75 * flicker : 0.35 * flicker);
            exhaust.drawRect(this.player.x - 6, this.player.y + this.player.h / 2 - 1, 4, 5 + (moving ? 3 : 0));
            exhaust.drawRect(this.player.x + 2, this.player.y + this.player.h / 2 - 1, 4, 5 + (moving ? 3 : 0));
            exhaust.endFill();
            exhaust.beginFill(0xfff0a0, moving ? 0.9 * flicker : 0.4 * flicker);
            exhaust.drawRect(this.player.x - 4, this.player.y + this.player.h / 2, 2, 3 + (moving ? 2 : 0));
            exhaust.drawRect(this.player.x + 2, this.player.y + this.player.h / 2, 2, 3 + (moving ? 2 : 0));
            exhaust.endFill();
            container.addChild(exhaust);

            this.blitSprite(container, 'player', this.player.x, this.player.y, {
                width: this.player.w + 4,
                height: Math.round((this.player.w + 4) * (32 / 44)),
                anchorX: 0.5,
                anchorY: 0.5,
                fallback: (c) => this.drawPlayerFallback(c)
            });
        }

        const pb = this.playerBullet;
        if (pb?.active) {
            const trail = new PIXI.Graphics();
            trail.beginFill(0xfff6a0, 0.35);
            trail.drawRect(pb.x - 1, pb.y + pb.h, 2, 10);
            trail.endFill();
            trail.beginFill(0xffffff, 0.2);
            trail.drawRect(pb.x - 2, pb.y + pb.h + 4, 4, 6);
            trail.endFill();
            container.addChild(trail);

            this.blitSprite(container, 'bullet-player', pb.x, pb.y + pb.h / 2, {
                width: Math.max(6, pb.w + 2),
                height: pb.h + 4,
                anchorX: 0.5,
                anchorY: 0.5,
                fallback: (c, x, y) => {
                    const g = new PIXI.Graphics();
                    g.beginFill(0xffff88);
                    g.drawRect(x - pb.w / 2, y - pb.h / 2, pb.w, pb.h);
                    g.endFill();
                    c.addChild(g);
                }
            });
        }

        for (const b of this.alienBullets) {
            const trail = new PIXI.Graphics();
            trail.beginFill(0xff5533, 0.3);
            trail.drawRect(b.x - 1, b.y - 8, 2, 8);
            trail.endFill();
            container.addChild(trail);

            this.blitSprite(container, 'bullet-alien', b.x, b.y + b.h / 2, {
                width: Math.max(6, b.w + 2),
                height: b.h + 4,
                anchorX: 0.5,
                anchorY: 0.5,
                fallback: (c, x, y) => {
                    const g = new PIXI.Graphics();
                    g.beginFill(0xff6644);
                    g.drawRect(x - b.w / 2, y - b.h / 2, b.w, b.h);
                    g.endFill();
                    c.addChild(g);
                }
            });
        }

        for (const ex of this.explosions) {
            const t = Math.max(0, ex.life / ex.maxLife);
            const scale = 0.7 + (1 - t) * 0.9;
            this.blitSprite(container, 'explosion', ex.x, ex.y, {
                width: 28 * scale,
                height: 28 * scale,
                alpha: Math.min(1, t * 1.25),
                anchorX: 0.5,
                anchorY: 0.5,
                fallback: (c, x, y) => {
                    const g = new PIXI.Graphics();
                    g.beginFill(0xffaa00, t);
                    g.drawCircle(x, y, 10 * scale);
                    g.endFill();
                    c.addChild(g);
                }
            });
        }

        for (const p of this.popups) {
            const label = new PIXI.Text(p.text, { fontFamily: 'Courier New', fontSize: 20, fontWeight: 'bold', fill: 0xffe566 });
            label.anchor.set(0.5);
            label.position.set(p.x, p.y);
            label.alpha = Math.min(1, p.life / 300);
            container.addChild(label);
        }

        // Explosion sparks
        if (this.fxParticles.length) {
            const sparkGfx = new PIXI.Graphics();
            for (const p of this.fxParticles) {
                const a = Math.max(0, p.life / p.maxLife);
                sparkGfx.beginFill(p.color, a);
                sparkGfx.drawRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
                sparkGfx.endFill();
            }
            container.addChild(sparkGfx);
        }
    }

    drawPlayerFallback(container) {
        const gfx = new PIXI.Graphics();
        const px = this.player.x;
        const py = this.player.y;
        const w = this.player.w;
        const h = this.player.h;
        gfx.beginFill(0x00ffcc);
        gfx.drawPolygon([
            px, py - h / 2,
            px - w / 2, py + h / 2,
            px + w / 2, py + h / 2
        ]);
        gfx.endFill();
        container.addChild(gfx);
    }

    drawAlienFallback(container, x, y, alien) {
        const gfx = new PIXI.Graphics();
        const bob = alien.anim ? 2 : 0;
        gfx.beginFill(alien.color);
        if (alien.type === 'top') {
            gfx.drawRect(x + 4, y + bob, alien.w - 8, 6);
            gfx.drawRect(x + 2, y + 8 + bob, alien.w - 4, 8);
            gfx.drawRect(x, y + 16 + bob, alien.w, 6);
        } else if (alien.type === 'mid') {
            gfx.drawRect(x + 6, y + bob, alien.w - 12, 8);
            gfx.drawRect(x + 2, y + 10 + bob, alien.w - 4, 10);
        } else {
            gfx.drawRect(x + 4, y + 2 + bob, alien.w - 8, 8);
            gfx.drawRect(x, y + 12 + bob, alien.w, 8);
        }
        gfx.endFill();
        container.addChild(gfx);
    }

    drawUfoFallback(container, ufo) {
        const gfx = new PIXI.Graphics();
        gfx.beginFill(0xff2244);
        gfx.drawEllipse(ufo.x + ufo.w / 2, ufo.y + ufo.h / 2, ufo.w / 2, ufo.h / 2);
        gfx.endFill();
        container.addChild(gfx);
    }

    drawMenu(layer) {
        // Keep the starfield visible under a light veil
        if (this.staticBg) this.drawStaticBackground(this.staticBg);

        const overlay = new PIXI.Graphics();
        overlay.beginFill(0x050814, 0.42);
        overlay.drawRect(0, 0, this.width, this.height);
        overlay.endFill();
        // title plate
        overlay.beginFill(0x0e1730, 0.72);
        overlay.drawRoundedRect(this.width / 2 - 210, this.height / 2 - 150, 420, 260, 10);
        overlay.endFill();
        overlay.lineStyle(2, 0x3ecfbf, 0.55);
        overlay.drawRoundedRect(this.width / 2 - 210, this.height / 2 - 150, 420, 260, 10);
        layer.addChild(overlay);

        this.addCenterText(layer, 'STAR SIEGE', 0x7dffef, 44, -100);
        const best = highScoreManager.getTopScore('space-invaders');
        this.addCenterText(layer, `BEST  ${Utils.formatScore(best)}`, 0xd4a0ff, 18, -55);
        this.addCenterText(layer, isTouchPlay() ? 'Drag to move     Hold FIRE' : '← → Move     SPACE Fire', 0xe8eef8, 16, -5);
        this.addCenterText(layer, 'Watch for dive-bombing squadrons.', 0x9aabc4, 15, 28);
        this.addCenterText(layer, startLabel('siege'), 0xffe566, 20, 72);
        if (this.gameState === 'gameOver') {
            this.addCenterText(layer, 'GAME OVER', 0xff5a5a, 34, -140);
        }
    }

    drawPreviewFrame() {
        const ctx = this.ctx;
        if (!ctx) return;
        ctx.fillStyle = '#070b16';
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.fillStyle = 'rgba(26,40,80,0.45)';
        ctx.beginPath();
        ctx.ellipse(this.width * 0.35, 40, 50, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 24; i++) {
            ctx.fillStyle = i % 3 === 0 ? '#ffffff' : '#8aa0c8';
            ctx.fillRect((i * 37) % this.width, (i * 23) % this.height, 1 + (i % 2), 1 + (i % 2));
        }
        ctx.fillStyle = '#46c86e';
        for (let c = 0; c < 5; c++) {
            ctx.fillRect(28 + c * 16, this.height - 46, 10, 6);
        }
        ctx.fillStyle = '#e646c8';
        ctx.fillRect(48, 28, 18, 12);
        ctx.fillStyle = '#46b4f0';
        ctx.fillRect(78, 30, 18, 12);
        ctx.fillStyle = '#5adc5a';
        ctx.fillRect(108, 32, 18, 12);
        ctx.fillStyle = '#40dcd2';
        ctx.beginPath();
        ctx.moveTo(this.width / 2, this.height - 22);
        ctx.lineTo(this.width / 2 - 14, this.height - 6);
        ctx.lineTo(this.width / 2 + 14, this.height - 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffaa44';
        ctx.fillRect(this.width / 2 - 6, this.height - 5, 3, 4);
        ctx.fillRect(this.width / 2 + 3, this.height - 5, 3, 4);
    }

    addCenterText(layer, text, color, size, yOff) {
        const t = new PIXI.Text(text, {
            fontFamily: 'Courier New',
            fontSize: size,
            fill: color,
            fontWeight: 'bold',
            align: 'center'
        });
        t.anchor.set(0.5);
        t.x = this.width / 2;
        t.y = this.height / 2 + yOff;
        layer.addChild(t);
    }

    updateStatsPanel() {
        const el = document.getElementById('game-stats-panel')?.querySelector('.stats-content');
        if (!el) return;
        const score = Number.isFinite(this.score) ? this.score : 0;
        const lives = Number.isFinite(this.lives) ? this.lives : 0;
        const wave = Number.isFinite(this.wave) ? this.wave : 1;
        const aliens = this.aliveAlienCount();
        el.innerHTML = `
            <div class="stat-item"><div class="stat-label">Score</div><div class="stat-value">${Utils.formatScore(score)}</div></div>
            <div class="stat-item"><div class="stat-label">Lives</div><div class="stat-value">${lives}</div></div>
            <div class="stat-item"><div class="stat-label">Wave</div><div class="stat-value">${wave}</div></div>
            <div class="stat-item"><div class="stat-label">Aliens</div><div class="stat-value">${aliens}</div></div>
        `;
    }

    cleanup() {
        document.removeEventListener('keydown', this.keydownHandler);
        document.removeEventListener('keyup', this.keyupHandler);
        if (this.pointerDownHandler) this.canvas.removeEventListener('pointerdown', this.pointerDownHandler);
        if (this.pointerMoveHandler) this.canvas.removeEventListener('pointermove', this.pointerMoveHandler);
        if (this.pointerUpHandler) {
            this.canvas.removeEventListener('pointerup', this.pointerUpHandler);
            this.canvas.removeEventListener('pointercancel', this.pointerUpHandler);
        }
        if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
        if (this.graphics?.getTicker() && this.tickerCallback) {
            this.graphics.getTicker().remove(this.tickerCallback);
        }
        this.graphics?.stop?.();
    }
}

function initSpaceInvaders() {
    // Lobby uses static cover art; preview canvas optional
}
