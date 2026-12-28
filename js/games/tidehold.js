// Tidehold — coastal Three.js tower defense
class TideholdGame {
    constructor(canvas) {
        this.canvas = canvas;
        this.width = canvas.width;
        this.height = canvas.height;
        this.isPreview = this.width < 400;
        this.onReady = null;
        this.isReady = false;
        this.isDestroyed = false;

        this.gameState = 'menu'; // menu, playing, waveClear, paused, victory, gameOver
        this.score = 0;
        this.gold = 120;
        this.lives = 20;
        this.waveIndex = 0;
        this.mapIndex = 0;
        this.selectedTowerType = 'beacon';
        this.keys = {};

        this.enemies = [];
        this.towers = [];
        this.projectiles = [];
        this.effects = [];
        this.spawnQueue = [];
        this.waveActive = false;
        this.elapsed = 0;
        this._statsDirty = true;
        this._whirlSfxTimer = 0;
        this.intermissionTimer = 0;
        this.intermissionDuration = 0;
        this.mapTransition = false; // true during brief "next map" banner

        this.view = null;
        this.paths = [];
        this.pads = [];

        this.pointer = { x: 0, y: 0, down: false };
        this._raycaster = null;
        this._pointerNdc = null;
        this._groundPlane = null;

        if (this.isPreview) {
            this.ctx = canvas.getContext('2d');
            this.graphics = null;
            this.drawPreview();
            this.markReady();
            return;
        }

        this.ctx = null;
        this.graphics = new ThreeGraphicsCore(canvas, {
            width: this.width,
            height: this.height,
            backgroundColor: 0x071820,
            cameraMode: 'world3d'
        });

        this.setupInput();
        this.initGraphics();
    }

    markReady() {
        this.isReady = true;
        queueMicrotask(() => {
            if (typeof this.onReady === 'function') this.onReady();
        });
    }

    async initGraphics() {
        try {
            await this.graphics.init();
            if (!this.graphics?.isInitialized || !window.THREE) {
                console.error('Tidehold: Three.js init failed');
                this.markReady();
                return;
            }
            this.finishGraphicsInit();
        } catch (err) {
            console.error('Tidehold init failed:', err);
            this.markReady();
        }
    }

    finishGraphicsInit() {
        this._raycaster = new THREE.Raycaster();
        this._pointerNdc = new THREE.Vector2();
        this._groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        this._hit = new THREE.Vector3();

        this.view = new TideholdView(this);
        this.view.overlay.root.addEventListener('click', this.overlayClickHandler);
        this.loadMap(0);
        this.tickerCallback = (payload) => this.gameLoop((payload?.deltaTime || 1) * 16.67);
        this.graphics.getTicker().add(this.tickerCallback);
        this.graphics.start();
        this.markReady();
    }

    // --- Map / scene -------------------------------------------------------

    loadMap(index, options = {}) {
        const preserveRun = !!options.preserveRun;
        this.mapIndex = Math.max(0, Math.min(TIDEHOLD_MAPS.length - 1, index));
        this.map = TIDEHOLD_MAPS[this.mapIndex];
        this.waves = tideholdWavesForMap(this.mapIndex);
        this.clearEntities();
        this.paths = this.map.paths.map((path) => this.smoothPath(path));
        this.pads = this.settlePads();
        this._hoverPadIndex = -1;
        this.view.buildMap();
        this.waveIndex = 0;
        this.waveActive = false;
        this.spawnQueue = [];
        this.elapsed = 0;
        this.selectedTowerId = null;
        this.intermissionTimer = 0;
        this.intermissionDuration = 0;
        this.mapTransition = false;

        if (!preserveRun) {
            this.score = 0;
            this.gold = this.map.startingGold;
            this.lives = this.map.lives;
            this.gameState = 'menu';
        }

        this._statsDirty = true;
        this.updateRangePreview();
    }

    /** Turn the map's corner points into a flowing walkway. */
    smoothPath(points) {
        const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p.x, 0, p.z)), false, 'centripetal');
        const path = curve.getSpacedPoints(Math.round(curve.getLength() / 0.4)).map((p) => ({ x: p.x, z: p.z }));
        path.total = path.reduce((n, p, i) => n + (i ? Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z) : 0), 0);
        return path;
    }

    /** Nudge build sites off the walkway so towers stand beside it, not on it. */
    settlePads() {
        const clear = 2.75;
        const ends = [this.paths[0][0], this.paths[0][this.paths[0].length - 1]];
        const pads = this.map.pads.map((p) => ({ x: p.x, z: p.z }));
        for (let step = 0; step < 240; step++) {
            pads.forEach((pad, i) => {
                let fx = 0;
                let fz = 0;
                const push = (p, want, k) => {
                    const dx = pad.x - p.x;
                    const dz = pad.z - p.z;
                    const d = Math.hypot(dx, dz) || 0.01;
                    if (d < want) {
                        fx += (dx / d) * (want - d) * k;
                        fz += (dz / d) * (want - d) * k;
                    }
                };
                this.paths.forEach((path) => path.forEach((p) => push(p, clear, 0.16)));
                ends.forEach((p) => push(p, 4.2, 0.3));
                pads.forEach((p, j) => { if (j !== i) push(p, 3.7, 0.3); });
                pad.x += Math.max(-0.2, Math.min(0.2, fx));
                pad.z += Math.max(-0.2, Math.min(0.2, fz));
            });
        }
        return pads;
    }

    clearEntities() {
        [...this.enemies, ...this.towers, ...this.projectiles].forEach((e) => ThreeKit.dispose(e.mesh));
        this.enemies = [];
        this.towers = [];
        this.projectiles = [];
        this.spawnQueue = [];
    }

    // --- Game flow ---------------------------------------------------------

    startGame() {
        if (this.gameState === 'playing' || this.gameState === 'waveClear') return;
        // Full campaign always begins at Breakwater
        this.loadMap(0);
        this.score = 0;
        this.gold = this.map.startingGold;
        this.lives = this.map.lives;
        this.waveIndex = 0;
        this.waveActive = false;
        this.spawnQueue = [];
        this.mapTransition = false;
        this.beginIntermission(6.5); // opening build window, then auto-wave
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'start');
        this._statsDirty = true;
        this.updateStatsPanel();
    }

    beginIntermission(seconds) {
        this.gameState = 'waveClear';
        this.intermissionDuration = seconds;
        this.intermissionTimer = seconds;
        this._statsDirty = true;
    }

    startNextWave() {
        if (this.gameState !== 'playing' && this.gameState !== 'waveClear') return;
        if (this.mapTransition) return;
        if (this.waveActive || this.enemies.length > 0 || this.spawnQueue.length > 0) return;
        if (this.waveIndex >= this.waves.length) {
            this.onMapCleared();
            return;
        }

        const wave = this.waves[this.waveIndex];
        this.spawnQueue = [];
        let t = 0;
        wave.groups.forEach((group) => {
            t += group.delay || 0;
            for (let i = 0; i < group.count; i++) {
                this.spawnQueue.push({
                    at: t + i * group.interval,
                    type: group.type,
                    hpScale: group.hpScale || 1
                });
            }
        });
        this.spawnQueue.sort((a, b) => a.at - b.at);
        this.waveClock = 0;
        this.waveActive = true;
        this.intermissionTimer = 0;
        this.intermissionDuration = 0;
        this.gameState = 'playing';
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'wave');
        this._statsDirty = true;
    }

    onMapCleared() {
        this.score += 250 + this.mapIndex * 150;
        this.gold += 40 + this.mapIndex * 20;
        if (this.mapIndex >= TIDEHOLD_MAPS.length - 1) {
            this.victory();
            return;
        }

        // Brief banner, then load next map with a build window
        this.mapTransition = true;
        this.gameState = 'waveClear';
        this.intermissionDuration = 3.2;
        this.intermissionTimer = 3.2;
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'waveClear');
        this._statsDirty = true;
    }

    advanceToNextMap() {
        const next = this.mapIndex + 1;
        const keptGold = this.gold;
        const keptLives = this.lives;
        const keptScore = this.score;
        this.loadMap(next, { preserveRun: true });
        this.gold = keptGold;
        this.lives = keptLives;
        this.score = keptScore;
        this.mapTransition = false;
        this.beginIntermission(7); // rebuild on new layout
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'start');
        this.updateStatsPanel();
    }

    victory() {
        this.gameState = 'victory';
        this.mapTransition = false;
        this.intermissionTimer = 0;
        this.score += this.gold * 2 + this.lives * 25 + 500;
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'victory');
        if (highScoreManager.checkHighScore('tidehold', this.score)) {
            highScoreManager.requestNameEntry('tidehold', this.score);
        }
        this._statsDirty = true;
    }

    gameOver() {
        this.gameState = 'gameOver';
        if (typeof audioManager !== 'undefined') audioManager.playSfx('gameOver');
        if (highScoreManager.checkHighScore('tidehold', this.score)) {
            highScoreManager.requestNameEntry('tidehold', this.score);
        }
        this._statsDirty = true;
    }

    // --- Update loop -------------------------------------------------------

    gameLoop(dtMs) {
        if (this.isDestroyed) return;
        const dt = Math.min(dtMs, 50) / 1000;
        this.elapsed += dt;

        if (this.gameState === 'playing') {
            this.updateSpawns(dt);
            this.updateEnemies(dt);
            this.updateTowers(dt);
            this.updateProjectiles(dt);
            this.checkWaveClear();
        } else if (this.gameState === 'waveClear') {
            this.updateIntermission(dt);
        }

        this.view.update(this.gameState === 'paused' ? 0 : dt);
        if (this._statsDirty) {
            this.updateStatsPanel();
            this._statsDirty = false;
        }
    }

    updateIntermission(dt) {
        if (this.intermissionTimer <= 0) return;
        this.intermissionTimer -= dt;
        if (this.intermissionTimer > 0) return;

        this.intermissionTimer = 0;
        if (this.mapTransition) {
            this.advanceToNextMap();
            return;
        }
        this.startNextWave();
    }

    updateSpawns(dt) {
        if (!this.waveActive) return;
        this.waveClock += dt;
        while (this.spawnQueue.length && this.spawnQueue[0].at <= this.waveClock) {
            const job = this.spawnQueue.shift();
            this.spawnEnemy(job.type, job.hpScale);
        }
    }

    spawnEnemy(type, hpScale = 1) {
        const def = TIDEHOLD_ENEMIES[type];
        if (!def) return;
        const pathIndex = Math.floor(Math.random() * this.paths.length);
        const path = this.paths[pathIndex];
        const mesh = this.view.makeEnemy(type);
        const start = path[0];
        mesh.position.set(start.x, 0, start.z);
        this.view.live.add(mesh);

        this.enemies.push({
            type,
            mesh,
            pathIndex,
            pathProgress: 0,
            hp: def.hp * hpScale,
            maxHp: def.hp * hpScale,
            speed: def.speed,
            baseSpeed: def.speed,
            slowTimer: 0,
            slowAmount: 0,
            holdTimer: 0,
            reward: def.reward,
            leakDamage: def.leakDamage
        });
        this._statsDirty = true;
    }

    updateEnemies(dt) {
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            if (e.slowTimer > 0) {
                e.slowTimer -= dt;
                const factor = 1 - Math.max(e.slowAmount || 0, e._auraSlow || 0);
                e.speed = e.baseSpeed * Math.max(0.25, factor);
            } else {
                e.speed = e.baseSpeed;
                e.slowAmount = 0;
                e._auraSlow = 0;
            }
            if (e.holdTimer > 0) {
                e.holdTimer -= dt;
                e.speed *= 0.15;
            }

            const path = this.paths[e.pathIndex];
            const totalLen = this.pathLength(path);
            e.pathProgress += (e.speed * dt) / totalLen;

            if (e.pathProgress >= 1) {
                this.leakEnemy(e);
                ThreeKit.dispose(e.mesh);
                this.enemies.splice(i, 1);
                continue;
            }

            const pos = this.pointOnPath(path, e.pathProgress);
            const next = this.pointOnPath(path, Math.min(1, e.pathProgress + 0.01));
            e.mesh.position.set(pos.x, 0, pos.z);
            const ang = Math.atan2(next.x - pos.x, next.z - pos.z);
            e.mesh.rotation.y = ang;
            this.view.animateEnemy(e, dt);
        }
    }

    pathLength(path) {
        return path.total;
    }

    pointOnPath(path, t) {
        const total = this.pathLength(path);
        let dist = t * total;
        for (let i = 0; i < path.length - 1; i++) {
            const a = path[i];
            const b = path[i + 1];
            const seg = Math.hypot(b.x - a.x, b.z - a.z);
            if (dist <= seg) {
                const u = seg < 1e-6 ? 0 : dist / seg;
                return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u };
            }
            dist -= seg;
        }
        const last = path[path.length - 1];
        return { x: last.x, z: last.z };
    }

    leakEnemy(e) {
        this.lives -= e.leakDamage;
        this.score = Math.max(0, this.score - 5);
        this.view.leak(e.mesh.position.x, e.mesh.position.z);
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'leak');
        this._statsDirty = true;
        if (this.lives <= 0) {
            this.lives = 0;
            this.gameOver();
        }
    }

    updateTowers(dt) {
        this.towers.forEach((tower) => {
            tower.cooldown = Math.max(0, tower.cooldown - dt);
            const stats = tideholdGetTowerStats(tower);

            let target = null;
            let best = Infinity;
            this.enemies.forEach((e) => {
                const dx = e.mesh.position.x - tower.x;
                const dz = e.mesh.position.z - tower.z;
                const d = Math.hypot(dx, dz);
                if (d <= stats.range && e.pathProgress < best) {
                    best = e.pathProgress;
                    target = e;
                }
            });

            if (!target || tower.cooldown > 0) return;

            if (tower.type === 'whirlpool') {
                let holding = false;
                this.enemies.forEach((e) => {
                    const d = Math.hypot(e.mesh.position.x - tower.x, e.mesh.position.z - tower.z);
                    if (d <= stats.range) {
                        holding = true;
                        e.hp -= stats.damage * dt * 3;
                        e.holdTimer = Math.max(e.holdTimer, stats.hold);
                        if (stats.auraSlow > 0) {
                            e.slowTimer = Math.max(e.slowTimer, stats.auraSlowDuration);
                            e._auraSlow = stats.auraSlow;
                        }
                    }
                });
                this.view.whirl(tower, stats.range, stats.accent);
                this._whirlSfxTimer -= dt;
                if (holding && this._whirlSfxTimer <= 0) {
                    this._whirlSfxTimer = 0.38;
                    if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'whirlpool');
                }
                tower.cooldown = 0.05;
            } else if (tower.type === 'beacon') {
                this.fireBeaconBeam(tower, target, stats);
                tower.cooldown = stats.fireRate;
            } else {
                this.fireProjectile(tower, target, stats);
                tower.cooldown = stats.fireRate;
            }
        });

        for (let i = this.enemies.length - 1; i >= 0; i--) {
            if (this.enemies[i].hp <= 0) this.killEnemy(this.enemies[i]);
        }
    }

    fireBeaconBeam(tower, target, stats) {
        const T = window.THREE;
        const from = new T.Vector3(tower.x, 3.2, tower.z);
        const to = new T.Vector3(target.mesh.position.x, 0.8, target.mesh.position.z);
        const dist = from.distanceTo(to);
        this.view.beam(tower, target, stats.accent);

        this.applyDamageToEnemy(target, stats.damage, {
            chain: stats.chain,
            chainRange: stats.chainRange
        });

        // Pierce along the beam line
        if (stats.pierce > 0) {
            const dir = to.clone().sub(from).normalize();
            const others = this.enemies
                .filter((en) => en !== target && en.hp > 0)
                .map((en) => {
                    const toE = new T.Vector3(en.mesh.position.x, 0.8, en.mesh.position.z).sub(from);
                    const along = toE.dot(dir);
                    const closest = from.clone().add(dir.clone().multiplyScalar(along));
                    const lateral = closest.distanceTo(new T.Vector3(en.mesh.position.x, 0.8, en.mesh.position.z));
                    return { en, along, lateral };
                })
                .filter((o) => o.along > 0.5 && o.along < dist + 1 && o.lateral < 1.2)
                .sort((a, b) => a.along - b.along)
                .slice(0, stats.pierce);
            others.forEach((o) => {
                this.applyDamageToEnemy(o.en, stats.damage * 0.75);
                this.view.hit(o.en.mesh.position.x, o.en.mesh.position.z, stats.accent);
            });
        }

        for (let i = this.enemies.length - 1; i >= 0; i--) {
            if (this.enemies[i].hp <= 0) this.killEnemy(this.enemies[i]);
        }
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'beacon');
    }

    fireProjectile(tower, target, stats) {
        const mesh = this.view.makeShot(tower, stats.accent);
        this.projectiles.push({
            mesh,
            type: tower.type,
            damage: stats.damage,
            splash: stats.splash || 0,
            slow: stats.slow || 0,
            slowDuration: stats.slowDuration || 0,
            pierce: stats.pierce || 0,
            chain: stats.chain || 0,
            chainRange: stats.chainRange || 0,
            pierced: 0,
            hitIds: new Set(),
            speed: Math.min(stats.projectileSpeed, 10),
            tx: target.mesh.position.x,
            tz: target.mesh.position.z,
            targetRef: target,
            age: 0,
            arc: true,
            accent: stats.accent,
            trailTimer: 0
        });

        if (typeof audioManager !== 'undefined') {
            audioManager.playGameSfx('tidehold', 'mortar');
        }
    }

    updateProjectiles(dt) {
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            p.age += dt;

            let tx = p.tx;
            let tz = p.tz;
            if (p.targetRef && p.targetRef.mesh && p.targetRef.hp > 0) {
                tx = p.targetRef.mesh.position.x;
                tz = p.targetRef.mesh.position.z;
                p.tx = tx;
                p.tz = tz;
            }

            const dx = tx - p.mesh.position.x;
            const dz = tz - p.mesh.position.z;
            const dist = Math.hypot(dx, dz);
            const step = p.speed * dt;

            if (dist > 0.01) {
                p.mesh.position.x += (dx / dist) * step;
                p.mesh.position.z += (dz / dist) * step;
            }
            // Tall arc so mortar orbs read clearly
            p.mesh.position.y = 1.5 + Math.sin(Math.min(1, Math.max(0, 1 - dist / 14)) * Math.PI) * 4.5;
            p.trailTimer = (p.trailTimer || 0) + dt;
            if (p.trailTimer > 0.025) {
                p.trailTimer = 0;
                this.view.trail(p.mesh.position, p.accent);
            }

            if (dist < step + 0.5 || p.age > 3.5) {
                this.detonateProjectile(p);
                ThreeKit.dispose(p.mesh);
                this.projectiles.splice(i, 1);
            }
        }
    }

    applyDamageToEnemy(e, damage, opts = {}) {
        if (!e || e.hp <= 0) return;
        e.hp -= damage;
        if (opts.slow > 0) {
            e.slowTimer = Math.max(e.slowTimer, opts.slowDuration || 1);
            e.slowAmount = Math.max(e.slowAmount || 0, opts.slow);
        }
        if (opts.chain > 0) {
            let left = opts.chain;
            let from = e;
            const hit = new Set([e]);
            while (left > 0 && from) {
                let next = null;
                let best = opts.chainRange || 3.5;
                this.enemies.forEach((cand) => {
                    if (hit.has(cand) || cand.hp <= 0) return;
                    const d = Math.hypot(cand.mesh.position.x - from.mesh.position.x, cand.mesh.position.z - from.mesh.position.z);
                    if (d < best) {
                        best = d;
                        next = cand;
                    }
                });
                if (!next) break;
                next.hp -= damage * 0.65;
                this.view.hit(next.mesh.position.x, next.mesh.position.z, 0xff88cc);
                hit.add(next);
                from = next;
                left -= 1;
            }
        }
    }

    detonateProjectile(p) {
        if (p.splash > 0) {
            this.enemies.forEach((e) => {
                const d = Math.hypot(e.mesh.position.x - p.tx, e.mesh.position.z - p.tz);
                if (d <= p.splash) {
                    this.applyDamageToEnemy(e, p.damage * (1 - (d / p.splash) * 0.4), {
                        slow: p.slow,
                        slowDuration: p.slowDuration
                    });
                }
            });
            this.view.splash(p.tx, p.tz, p.splash, p.accent);
            if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'splash');
        } else {
            let primary = p.targetRef;
            if (!primary || primary.hp <= 0) {
                let best = 1.4;
                this.enemies.forEach((en) => {
                    const d = Math.hypot(en.mesh.position.x - p.tx, en.mesh.position.z - p.tz);
                    if (d < best) {
                        best = d;
                        primary = en;
                    }
                });
            }
            if (primary) {
                this.applyDamageToEnemy(primary, p.damage, {
                    chain: p.chain,
                    chainRange: p.chainRange
                });
                this.view.hit(p.tx, p.tz, p.accent);

                // Pierce: damage next-furthest along path within a cone
                if (p.pierce > 0) {
                    const others = this.enemies
                        .filter((en) => en !== primary && en.hp > 0)
                        .filter((en) => Math.hypot(en.mesh.position.x - p.tx, en.mesh.position.z - p.tz) < 4.5)
                        .sort((a, b) => b.pathProgress - a.pathProgress)
                        .slice(0, p.pierce);
                    others.forEach((en) => {
                        this.applyDamageToEnemy(en, p.damage * 0.75);
                        this.view.hit(en.mesh.position.x, en.mesh.position.z, p.accent);
                    });
                }
            }
            if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'hit');
        }

        for (let i = this.enemies.length - 1; i >= 0; i--) {
            if (this.enemies[i].hp <= 0) this.killEnemy(this.enemies[i]);
        }
    }

    killEnemy(e) {
        const idx = this.enemies.indexOf(e);
        if (idx < 0) return;
        this.gold += e.reward;
        this.score += e.reward * 10;
        this.view.kill(e.mesh.position.x, e.mesh.position.z, e.type === 'leviathan');
        ThreeKit.dispose(e.mesh);
        this.enemies.splice(idx, 1);
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'kill');
        this._statsDirty = true;
    }

    checkWaveClear() {
        if (!this.waveActive) return;
        if (this.spawnQueue.length > 0 || this.enemies.length > 0) return;
        this.waveActive = false;
        this.waveIndex += 1;
        this.gold += 18 + this.waveIndex * 3;
        this.score += 100 * this.waveIndex;
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'waveClear');

        if (this.waveIndex >= this.waves.length) {
            this.onMapCleared();
        } else {
            // Auto-advance — short breather, no Space required
            this.beginIntermission(2.5);
        }
        this._statsDirty = true;
    }

    // --- Placement / input -------------------------------------------------

    setupInput() {
        this.keydownHandler = (e) => {
            if (arcadeDialogOpen()) return;
            const activeCanvas = document.getElementById('game-canvas');
            if (!activeCanvas || activeCanvas !== this.canvas) return;

            this.keys[e.code] = true;

            if (e.code === 'Digit1' || e.code === 'Numpad1') {
                if (this.gameState !== 'menu') this.setTowerType('beacon');
            }
            if (e.code === 'Digit2' || e.code === 'Numpad2') {
                if (this.gameState !== 'menu') this.setTowerType('mortar');
            }
            if (e.code === 'Digit3' || e.code === 'Numpad3') {
                if (this.gameState !== 'menu') this.setTowerType('whirlpool');
            }

            if (e.code === 'Space') {
                e.preventDefault();
                if (this.gameState === 'menu' || this.gameState === 'gameOver' || this.gameState === 'victory') {
                    this.startGame();
                } else if (this.gameState === 'waveClear' && !this.mapTransition) {
                    // Skip remaining intermission / build countdown
                    this.intermissionTimer = 0;
                    this.startNextWave();
                } else if (this.gameState === 'paused') {
                    this.gameState = this.waveActive || this.enemies.length ? 'playing' : 'waveClear';
                }
            }

            if (e.code === 'KeyP') this.togglePause();

            if (e.code === 'KeyR') {
                this.loadMap(0);
                this.gameState = 'menu';
            }

            if (e.code === 'KeyU') {
                this.promptUpgrade();
            }
        };

        this.keyupHandler = (e) => {
            this.keys[e.code] = false;
        };

        this.pointerDownHandler = (e) => {
            const activeCanvas = document.getElementById('game-canvas');
            if (!activeCanvas || activeCanvas !== this.canvas) return;
            if (this.gameState === 'paused') {
                this.togglePause();
                return;
            }
            if (this.gameState === 'gameOver' || this.gameState === 'victory' || this.gameState === 'menu') {
                this.startGame();
                return;
            }
            if (this.mapTransition) return;
            this.handlePointer(e, true);
        };

        this.overlayClickHandler = (e) => {
            if (e.target.closest('.go-start')) {
                if (this.gameState === 'menu' || this.gameState === 'gameOver' || this.gameState === 'victory') this.startGame();
            }
            if (e.target.closest('.th-next') && this.gameState === 'waveClear' && !this.mapTransition) {
                this.intermissionTimer = 0;
                this.startNextWave();
            }
        };

        this.pointerMoveHandler = (e) => {
            const activeCanvas = document.getElementById('game-canvas');
            if (!activeCanvas || activeCanvas !== this.canvas) return;
            if (this.gameState === 'menu' || this.gameState === 'paused') return;
            this.handlePointer(e, false);
        };

        document.addEventListener('keydown', this.keydownHandler);
        document.addEventListener('keyup', this.keyupHandler);
        this.canvas.addEventListener('pointerdown', this.pointerDownHandler);
        this.canvas.addEventListener('pointermove', this.pointerMoveHandler);
        // Capture phase so HUD/overlay siblings can't swallow the event first
        this.canvas.style.touchAction = 'none';
        this.canvas.style.cursor = 'crosshair';
    }

    togglePause() {
        if (this.gameState === 'playing' || this.gameState === 'waveClear') {
            this.gameState = 'paused';
        } else if (this.gameState === 'paused') {
            this.gameState = this.waveActive || this.enemies.length ? 'playing' : 'waveClear';
        }
    }

    setTowerType(type) {
        this.selectedTowerType = type;
        this._statsDirty = true;
        this.updateRangePreview();
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'select');
    }

    pickWorldPoint(clientX, clientY) {
        if (!this.graphics?.camera || !this._raycaster || !this._groundPlane) return null;
        const rect = this.canvas.getBoundingClientRect();
        if (rect.width < 1 || rect.height < 1) return null;
        this._pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        this._pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        this._raycaster.setFromCamera(this._pointerNdc, this.graphics.camera);
        const hit = this._hit || (this._hit = new window.THREE.Vector3());
        const ok = this._raycaster.ray.intersectPlane(this._groundPlane, hit);
        return ok ? hit : null;
    }

    nearestPadIndex(worldX, worldZ, maxDist = 2.1) {
        let best = -1;
        let bestDist = maxDist;
        this.pads.forEach((pad, i) => {
            const d = Math.hypot(pad.x - worldX, pad.z - worldZ);
            if (d < bestDist) {
                bestDist = d;
                best = i;
            }
        });
        return best;
    }

    handlePointer(e, isDown) {
        if (!this.graphics?.camera || !this._raycaster) return;

        const world = this.pickWorldPoint(e.clientX, e.clientY);
        this._hoverPadIndex = world ? this.nearestPadIndex(world.x, world.z) : -1;
        this.canvas.style.cursor = this._hoverPadIndex >= 0 ? 'pointer' : '';

        if (!isDown) {
            this.updateRangePreview();
            return;
        }

        e.preventDefault();

        // A tall tower covers ground behind it, so test towers before the ground
        this._raycaster.setFromCamera(this._pointerNdc, this.graphics.camera);
        const tower = this.towers.find((t) => this._raycaster.intersectObject(t.mesh, true).some((h) => h.object.isMesh && h.object.material !== undefined && !h.object.material.transparent));
        if (tower) this.onPadClicked(tower.padIndex);
        else if (this._hoverPadIndex >= 0) this.onPadClicked(this._hoverPadIndex);
        else {
            this.selectedTowerId = null;
            this._statsDirty = true;
            this.updateRangePreview();
        }
    }

    onPadClicked(padIndex) {
        const existing = this.towers.find((t) => t.padIndex === padIndex);
        if (existing) {
            this.selectedTowerId = existing.id;
            this._statsDirty = true;
            this.updateRangePreview();
            return;
        }

        if (this.gameState !== 'playing' && this.gameState !== 'waveClear') return;

        const def = TIDEHOLD_TOWERS[this.selectedTowerType];
        if (!def || this.gold < def.cost) {
            if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'deny');
            return;
        }

        const pad = this.pads[padIndex];
        this.gold -= def.cost;
        const mesh = this.view.makeTower(this.selectedTowerType, 1, null);
        mesh.position.set(pad.x, 0, pad.z);
        const id = `t${Date.now()}${Math.random()}`;
        this.view.live.add(mesh);

        this.towers.push({
            id,
            type: this.selectedTowerType,
            padIndex,
            x: pad.x,
            z: pad.z,
            level: 1,
            branch: null,
            cooldown: 0,
            mesh
        });
        this.selectedTowerId = id;
        this.view.raise(this.towers[this.towers.length - 1]);
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'build');
        this._statsDirty = true;
        this.updateRangePreview();
    }

    /** U key: deepen the chosen branch. The first branch is picked from the cards. */
    promptUpgrade() {
        const tower = this.towers.find((t) => t.id === this.selectedTowerId);
        if (tower?.branch) this.applyUpgrade(tower, tower.branch);
    }

    applyUpgrade(tower, branchId) {
        if (!tower || tower.level >= 3) return;
        const def = TIDEHOLD_TOWERS[tower.type];
        if (!def.branches[branchId]) return;
        if (tower.branch && tower.branch !== branchId) return;

        const cost = def.upgradeCost * tower.level;
        if (this.gold < cost) {
            if (typeof audioManager !== 'undefined') audioManager.playGameSfx('tidehold', 'deny');
            return;
        }

        const firstSpecialize = !tower.branch;
        this.gold -= cost;
        tower.branch = branchId;
        tower.level += 1;
        const pos = tower.mesh.position.clone();
        ThreeKit.dispose(tower.mesh);
        tower.mesh = this.view.makeTower(tower.type, tower.level, tower.branch);
        tower.mesh.position.copy(pos);
        this.view.live.add(tower.mesh);
        this.view.raise(tower);
        if (typeof audioManager !== 'undefined') {
            audioManager.playGameSfx('tidehold', firstSpecialize ? 'specialize' : 'upgrade');
        }
        this._statsDirty = true;
        this.updateRangePreview();
        this.updateStatsPanel();
    }

    updateRangePreview() {
        const building = this.gameState === 'playing' || this.gameState === 'waveClear';
        const hover = this._hoverPadIndex;
        if (building && hover >= 0 && !this.towers.some((t) => t.padIndex === hover)) {
            const def = TIDEHOLD_TOWERS[this.selectedTowerType];
            this.view.setRange({ ...this.pads[hover], range: def.range, accent: def.emissive, ghost: def.id, ok: this.gold >= def.cost });
            return;
        }
        const tower = this.towers.find((t) => t.id === this.selectedTowerId);
        if (!tower) {
            this.view.setRange(null);
            return;
        }
        const stats = tideholdGetTowerStats(tower);
        this.view.setRange({ x: tower.x, z: tower.z, range: stats.range, accent: stats.accent });
    }

    // --- UI ----------------------------------------------------------------

    updateStatsPanel() {
        const panel = document.getElementById('game-stats-panel');
        const content = panel?.querySelector('.stats-content');
        if (!content || !this.view) return;
        panel.classList.add('th-side');
        const html = this.view.panelHtml();
        if (html === this._panelHtml && content.firstChild) return;
        this._panelHtml = html;
        content.innerHTML = html;
        content.onclick = (e) => {
            const pick = e.target.closest('[data-th-tower]');
            const branch = e.target.closest('[data-th-branch]');
            if (pick) this.setTowerType(pick.dataset.thTower);
            if (branch) {
                const tower = this.towers.find((t) => t.id === this.selectedTowerId);
                if (tower) this.applyUpgrade(tower, branch.dataset.thBranch);
            }
            if (document.activeElement?.closest?.('.th-panel')) document.activeElement.blur();
        };
    }

    // --- Preview / cleanup -------------------------------------------------

    drawPreview() {
        const ctx = this.ctx;
        const w = this.width;
        const h = this.height;
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#071820');
        g.addColorStop(1, '#0c4a55');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#e8c878';
        ctx.font = 'bold 18px Georgia';
        ctx.textAlign = 'center';
        ctx.fillText('TIDEHOLD', w / 2, h / 2 - 8);
        ctx.fillStyle = '#88e0d0';
        ctx.font = '11px Georgia';
        ctx.fillText('Hold the tide', w / 2, h / 2 + 14);
    }

    cleanup() {
        this.isDestroyed = true;
        if (this.keydownHandler) document.removeEventListener('keydown', this.keydownHandler);
        if (this.keyupHandler) document.removeEventListener('keyup', this.keyupHandler);
        if (this.pointerDownHandler) this.canvas.removeEventListener('pointerdown', this.pointerDownHandler);
        if (this.pointerMoveHandler) this.canvas.removeEventListener('pointermove', this.pointerMoveHandler);
        if (this.overlayClickHandler) this.view?.overlay?.root?.removeEventListener('click', this.overlayClickHandler);

        const panel = document.getElementById('game-stats-panel');
        if (panel) {
            panel.classList.remove('th-side');
            const content = panel.querySelector('.stats-content');
            if (content) content.onclick = null;
        }

        if (!this.isPreview && this.graphics) {
            const ticker = this.graphics.getTicker();
            if (ticker && this.tickerCallback) ticker.remove(this.tickerCallback);
            this.graphics.stop();
            this.clearEntities();
            this.view?.destroy();
            if (this.graphics.app) {
                this.graphics.app.destroyed = true;
            }
            if (this.graphics.renderer) {
                this.graphics.renderer.dispose();
            }
        }
    }
}

function initTidehold() {
    // Cover art used in lobby; optional preview unused
}
