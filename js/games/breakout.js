// Breakout game implementation - PixiJS version
class BreakoutGame {
    constructor(canvas) {
        this.canvas = canvas;
        this.width = canvas.width;
        this.height = canvas.height;
        
        // Check if this is a preview canvas (smaller, in lobby)
        this.isPreview = this.width < 400;
        
        // For preview, use Canvas 2D (simpler, smaller)
        if (this.isPreview) {
            this.ctx = canvas.getContext('2d');
            this.graphics = null;
            this.spriteManager = null;
            this.nesEffects = null;
        } else {
            // For main game, use PixiJS
            this.ctx = null;
            this.graphics = new GraphicsCore(canvas, {
                width: this.width,
                height: this.height,
                backgroundColor: 0x000011,
                pixelPerfect: true
            });
        }
        
        // Game state
        this.gameState = 'menu'; // menu, playing, paused, gameOver
        this.score = 0;
        this.lives = 3;
        this.level = 1;
        this.baseBallSpeed = 7.2;
        this.paddleSpeed = 14;
        this.touchControls = null;
        this.onReady = null;
        
        // Game objects
        this.paddle = {
            x: this.width / 2 - 60,
            y: this.height - 30,
            width: 120, // Bigger starting paddle
            height: 15,
            speed: 14,
            color: '#00ffff',
            baseWidth: 120,
            minWidth: 60 // Minimum width to prevent it from becoming too difficult
        };
        
        this.ball = {
            x: this.width / 2,
            y: this.height / 2,
            vx: 4.0,
            vy: -6.0,
            radius: 8,
            color: '#ffff00',
            baseSpeed: 7.2
        };
        
        this.bricks = [];
        this.bumpers = [];
        this.bumperSprites = [];
        this.layoutName = 'Wall';
        this.powerUps = [];
        this.balls = []; // For multi-ball power-up
        
        // Effects and systems
        if (this.isPreview) {
            // Canvas 2D effects for preview
            this.particles = new ParticleSystem();
            this.screenEffects = new ScreenEffects(canvas);
            this.tweenManager = new TweenManager();
            this.crtFilter = new CRTFilter(canvas);
        } else {
            // PixiJS - use built-in effects (particles will be created per effect)
            this.particles = null; // Will create PixiJS particles as needed
            this.screenEffects = this.nesEffects; // Use NES effects from graphics core
            this.tweenManager = new TweenManager();
            this.crtFilter = null; // CRT filter is handled by NES effects
        }
        
        // PixiJS sprites (only for main game)
        if (!this.isPreview) {
            this.brickSprites = [];
            this.powerUpSprites = [];
            this.backgroundSprite = null;
        }
        
        // Animation arrays
        
        // Motion trails for balls
        this.ballTrail = new MotionTrail(15, 0.92);
        this.ballTrails = []; // For multi-balls
        
        // Power-up types
        this.powerUpTypes = {
            MULTI_BALL: { color: '#ff4dff', label: 'MULTI', name: 'Multi Ball', hint: 'Two extra balls' },
            LARGE_PADDLE: { color: '#3dff7a', label: 'WIDE', name: 'Wide Paddle', hint: 'Bigger paddle' },
            EXTRA_LIFE: { color: '#ffd24a', label: 'LIFE', name: 'Extra Life', hint: '+1 life' },
            SLOW_BALL: { color: '#66ccff', label: 'SLOW', name: 'Slow Ball', hint: 'Balls ease off for a while' },
            FIREBALL: { color: '#ff6a2a', label: 'FIRE', name: 'Fireball', hint: 'Balls burn through bricks' },
            LASER: { color: '#ff3355', label: 'LASER', name: 'Laser Paddle', hint: 'Paddle fires upward shots' },
            CATCH: { color: '#c8a0ff', label: 'CATCH', name: 'Catch', hint: 'Paddle holds the ball' },
            SHIELD: { color: '#7dffef', label: 'SHIELD', name: 'Floor Shield', hint: 'One save at the bottom' }
        };
        this.timedPower = { slow: 0, fire: 0, laser: 0, catch: 0 };
        this.shieldActive = false;
        this.lasers = [];
        this.laserCooldown = 0;
        this.caughtBalls = [];
        this.powerUpToast = null;
        this.livesGrantedThisLevel = 0;
        
        // Game state for turn management
        this.hasProcessedBallLoss = false; // Track if ball loss has been processed this turn
        
        // Paddle power-up state
        this.paddlePowerUpActive = false;
        
        // Background pattern system
        this.backgroundPattern = null;
        this.generateBackgroundPattern();
        
        // Input
        this.keys = {};
        this.setupInput();
        
        // Create initial level
        this.createLevel();
        
        // Initialize game loop binding
        this.lastTime = 0;
        this.animationFrameId = null;
        this.gameLoop = this.gameLoop.bind(this);
        
        // Initialize graphics and start game loop
        if (this.isPreview) {
            requestAnimationFrame(this.gameLoop);
        } else {
            // For main game, initialize PixiJS and then start
            this.initGraphics();
        }
    }
    
    async initGraphics() {
        if (this.isPreview) return;
        
        // Initialize graphics (async for PixiJS v8)
        if (this.graphics && typeof this.graphics.init === 'function') {
            await this.graphics.init();
        }
        
        // Check if initialization succeeded
        if (!this.graphics || !this.graphics.isInitialized) {
            console.error('Graphics initialization failed, falling back to requestAnimationFrame');
            requestAnimationFrame(this.gameLoop);
            return;
        }
        
        // Verify renderer and ticker are available
        if (!this.graphics.app || !this.graphics.app.renderer || !this.graphics.app.ticker) {
            console.error('Graphics app, renderer, or ticker not available');
            requestAnimationFrame(this.gameLoop);
            return;
        }
        
        await this.finishGraphicsInit();
    }
    
    async finishGraphicsInit() {
        this.spriteManager = new SpriteManager(this.graphics);
        this.nesEffects = this.graphics.getScreenEffects();
        // The stock vignette is a flat grey sheet over the whole screen
        this.nesEffects.crtVignetteIntensity = 0;
        this.nesEffects.crtScanlineIntensity = 0.05;
        this.canvas.classList.add('fit-canvas');
        this.overlay = new GameOverlay(this.canvas, 'shards-overlay');
        this.fx = new ShardsFx(this);

        this.themeManager = new ThemeManager(this.graphics);
        this.currentTheme = null;

        this.initBrickAnimations();
        this.applyTheme();


        this.updateBrickSprites();
        this.updateBumperSprites();

        if (typeof this.onReady === 'function') {
            this.onReady();
        }

        // Start game loop
        this.startGameLoop();
    }
    
    applyTheme() {
        if (this.isPreview || !this.themeManager) return;
        
        // Apply theme for current level - this creates the background
        this.currentTheme = this.themeManager.applyTheme(this.level);
        
        // Update app background color
        if (this.currentTheme && this.currentTheme.backgroundColor && this.graphics && this.graphics.app) {
            this.graphics.app.renderer.backgroundColor = this.currentTheme.backgroundColor;
        }
        
        // Update paddle color
        if (this.currentTheme && this.currentTheme.colors.paddle) {
            const paddleColor = this.currentTheme.colors.paddle;
            this.paddle.color = '#' + paddleColor.toString(16).padStart(6, '0');
        }

        if (this.currentTheme && this.currentTheme.colors.ball) {
            this.ball.color = '#' + this.currentTheme.colors.ball.toString(16).padStart(6, '0');
        }
    }
    
    startGameLoop() {
        if (this.isPreview) {
            requestAnimationFrame(this.gameLoop);
        } else {
            // Use PixiJS ticker for main game
            const ticker = this.graphics.getTicker();
            if (!ticker) {
                console.error('PixiJS ticker not available, falling back to requestAnimationFrame');
                requestAnimationFrame(this.gameLoop);
            } else {
                ticker.add((tickerObj) => {
                    const deltaTime = tickerObj.deltaTime * 16.67; // Convert to milliseconds
                    this.gameLoop(deltaTime);
                });
            }
        }
    }
    
    getBallSpeed() {
        const base = this.baseBallSpeed * (1 + (this.level - 1) * 0.12);
        return this.timedPower.slow > 0 ? base * 0.62 : base;
    }

    nowMs() {
        return performance.now();
    }

    tickTimedPower(deltaTime) {
        const dt = Number.isFinite(deltaTime) ? deltaTime : 16.67;
        ['slow', 'fire', 'laser', 'catch'].forEach((key) => {
            if (this.timedPower[key] > 0) this.timedPower[key] = Math.max(0, this.timedPower[key] - dt);
        });
        if (this.timedPower.slow <= 0 && this._slowWasOn) {
            this._slowWasOn = false;
            this.applyPace();
        }
    }

    clearTimedPower() {
        this.timedPower = { slow: 0, fire: 0, laser: 0, catch: 0 };
        this.shieldActive = false;
        this.lasers = [];
        this.laserCooldown = 0;
        this.caughtBalls = [];
        this._slowWasOn = false;
        this.releaseCaughtBalls(false);
    }

    bounceOffBounds(ball) {
        const minVx = Math.max(1.35, this.getBallSpeed() * 0.24);
        let bounced = false;
        if (ball.x - ball.radius <= 0) {
            ball.x = ball.radius + 0.6;
            ball.vx = Math.max(minVx, Math.abs(ball.vx) || minVx);
            bounced = true;
        } else if (ball.x + ball.radius >= this.width) {
            ball.x = this.width - ball.radius - 0.6;
            ball.vx = -Math.max(minVx, Math.abs(ball.vx) || minVx);
            bounced = true;
        }
        if (ball.y - ball.radius <= 0) {
            ball.y = ball.radius + 0.6;
            ball.vy = Math.max(Math.abs(ball.vy), this.getBallSpeed() * 0.35);
            bounced = true;
        }
        if (this.shieldActive && ball.vy > 0 && ball.y + ball.radius >= this.height - 8) {
            ball.y = this.height - 8 - ball.radius;
            ball.vy = -Math.abs(ball.vy || this.getBallSpeed() * 0.7);
            this.shieldActive = false;
            bounced = true;
        }
        return bounced;
    }

    catchBallOnPaddle(ball) {
        if (this.timedPower.catch <= 0 || ball.stuck) return false;
        ball.stuck = true;
        ball.stuckOffset = ball.x - (this.paddle.x + this.paddle.width / 2);
        ball.vx = 0;
        ball.vy = 0;
        ball.y = this.paddle.y - ball.radius - 1;
        this.caughtBalls.push(ball);
        return true;
    }

    followCaughtBalls() {
        const live = [this.ball, ...this.balls];
        live.forEach((ball) => {
            if (!ball?.stuck) return;
            const maxOff = this.paddle.width / 2 - ball.radius;
            ball.stuckOffset = Math.max(-maxOff, Math.min(maxOff, ball.stuckOffset || 0));
            ball.x = this.paddle.x + this.paddle.width / 2 + ball.stuckOffset;
            ball.y = this.paddle.y - ball.radius - 1;
            ball.vx = 0;
            ball.vy = 0;
        });
    }

    releaseCaughtBalls(launch = true) {
        const live = [this.ball, ...(this.balls || [])];
        live.forEach((ball) => {
            if (!ball?.stuck) return;
            ball.stuck = false;
            if (launch) {
                const hitPos = (ball.x - (this.paddle.x + this.paddle.width / 2)) / (this.paddle.width / 2);
                this.applyPaddleBounce(ball, hitPos);
            }
        });
        this.caughtBalls = [];
    }

    fireLasers() {
        if (this.timedPower.laser <= 0 || this.laserCooldown > 0) return;
        this.laserCooldown = 280;
        const y = this.paddle.y - 4;
        this.lasers.push({ x: this.paddle.x + 10, y, vy: -11, w: 4, h: 14 });
        this.lasers.push({ x: this.paddle.x + this.paddle.width - 10, y, vy: -11, w: 4, h: 14 });
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('breakout', 'hit');
    }

    updateLasers(frame) {
        if (this.laserCooldown > 0) this.laserCooldown -= frame * 16.67;
        if (this.timedPower.laser > 0) this.fireLasers();
        for (let i = this.lasers.length - 1; i >= 0; i--) {
            const shot = this.lasers[i];
            shot.y += shot.vy * frame;
            let hit = shot.y < -20;
            if (!hit) {
                for (let b = this.bricks.length - 1; b >= 0; b--) {
                    const brick = this.bricks[b];
                    if (brick.destroyed) continue;
                    if (shot.x > brick.x && shot.x < brick.x + brick.width &&
                        shot.y < brick.y + brick.height && shot.y + shot.h > brick.y) {
                        this.hitBrickWithLaser(brick);
                        hit = true;
                        break;
                    }
                }
            }
            if (!hit) {
                for (const bumper of this.bumpers) {
                    const dx = shot.x - bumper.x;
                    const dy = (shot.y + shot.h / 2) - bumper.y;
                    if (dx * dx + dy * dy <= (bumper.radius + shot.w) * (bumper.radius + shot.w)) {
                        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('breakout', 'hit');
                        hit = true;
                        break;
                    }
                }
            }
            if (hit) this.lasers.splice(i, 1);
        }
    }

    bounceBallOffBrick(ball, brick) {
        const ballLeft = ball.x - ball.radius;
        const ballRight = ball.x + ball.radius;
        const ballTop = ball.y - ball.radius;
        const ballBottom = ball.y + ball.radius;
        const overlapX = Math.min(ballRight - brick.x, brick.x + brick.width - ballLeft);
        const overlapY = Math.min(ballBottom - brick.y, brick.y + brick.height - ballTop);
        const dx = ball.x - (brick.x + brick.width / 2);
        const dy = ball.y - (brick.y + brick.height / 2);
        if (overlapX < overlapY) {
            ball.vx = -ball.vx;
            ball.x = dx > 0 ? brick.x + brick.width + ball.radius : brick.x - ball.radius;
        } else {
            ball.vy = -ball.vy;
            ball.y = dy > 0 ? brick.y + brick.height + ball.radius : brick.y - ball.radius;
        }
    }

    destroyBrick(brick) {
        brick.destroyed = true;
        brick.hits = 0;
        this.score += 10 * (brick.maxHits || 1);
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('breakout', 'break');
        if (brick.sprite && !this.isPreview) {
            this.animateBrickBreak(brick);
            brick.sprite.visible = false;
        }
        if (brick.hasPowerUp) {
            this.dropPowerUp(brick.x + brick.width / 2, brick.y + brick.height / 2, brick.powerUpType);
        }
    }

    chipBrick(brick) {
        brick.hits = Math.max(1, (brick.hits || 1) - 1);
        this.score += 5;
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('breakout', 'hit');
        if (!this.isPreview) this.refreshBrickSprite(brick);
    }

    hitBrickWithLaser(brick) {
        if (brick.unbreakable) {
            if (typeof audioManager !== 'undefined') audioManager.playGameSfx('breakout', 'hit');
            return;
        }
        if ((brick.hits || 1) > 1) {
            this.chipBrick(brick);
            return;
        }
        this.destroyBrick(brick);
    }

    hitBrickWithBall(ball, brick) {
        const fire = this.timedPower.fire > 0;
        if (brick.unbreakable) {
            if (typeof audioManager !== 'undefined') audioManager.playGameSfx('breakout', 'hit');
            this.bounceBallOffBrick(ball, brick);
            return false;
        }
        if (!fire && (brick.hits || 1) > 1) {
            this.chipBrick(brick);
            this.bounceBallOffBrick(ball, brick);
            return false;
        }
        this.destroyBrick(brick);
        if (fire) return true;
        this.bounceBallOffBrick(ball, brick);
        return false;
    }

    collideBallWithBricks(ball, shake) {
        for (let i = this.bricks.length - 1; i >= 0; i--) {
            const brick = this.bricks[i];
            if (brick.destroyed) continue;

            const ballLeft = ball.x - ball.radius;
            const ballRight = ball.x + ball.radius;
            const ballTop = ball.y - ball.radius;
            const ballBottom = ball.y + ball.radius;
            if (ballRight > brick.x && ballLeft < brick.x + brick.width &&
                ballBottom > brick.y && ballTop < brick.y + brick.height) {
                const pierced = this.hitBrickWithBall(ball, brick);
                if (shake && this.screenEffects && typeof this.screenEffects.shake === 'function') {
                    this.screenEffects.shake(4, 6);
                }
                if (!pierced) break;
            }
        }
    }

    collideBallWithBumpers(ball) {
        for (const bumper of this.bumpers) {
            const dx = ball.x - bumper.x;
            const dy = ball.y - bumper.y;
            let dist = Math.hypot(dx, dy);
            const minDist = ball.radius + bumper.radius;
            if (dist >= minDist) continue;
            if (dist < 0.001) dist = 0.001;
            const nx = dx / dist;
            const ny = dy / dist;
            ball.x += nx * (minDist - dist + 0.4);
            ball.y += ny * (minDist - dist + 0.4);
            const dot = ball.vx * nx + ball.vy * ny;
            if (dot < 0) {
                ball.vx -= 2 * dot * nx;
                ball.vy -= 2 * dot * ny;
            }
            this.setBallSpeed(ball, this.getBallSpeed());
            if (typeof audioManager !== 'undefined') audioManager.playGameSfx('breakout', 'hit');
            if (this.screenEffects && typeof this.screenEffects.shake === 'function') {
                this.screenEffects.shake(3, 5);
            }
        }
    }

    updateBumpers(frame) {
        for (const bumper of this.bumpers) {
            if (!bumper.drift) continue;
            bumper.x += bumper.vx * frame;
            const minX = bumper.radius + 18;
            const maxX = this.width - bumper.radius - 18;
            if (bumper.x < minX) {
                bumper.x = minX;
                bumper.vx = Math.abs(bumper.vx);
            } else if (bumper.x > maxX) {
                bumper.x = maxX;
                bumper.vx = -Math.abs(bumper.vx);
            }
        }
    }

    levelCleared() {
        return this.bricks.length > 0 && this.bricks.every((brick) => brick.unbreakable || brick.destroyed);
    }

    applyPace() {
        this.ball.baseSpeed = this.baseBallSpeed;
        this.paddle.speed = this.paddleSpeed;
        if (this.gameState === 'playing') {
            this.setBallSpeed(this.ball, this.getBallSpeed());
            for (const extra of this.balls) {
                this.setBallSpeed(extra, this.getBallSpeed());
            }
        }
    }

    setBallSpeed(ball, speed) {
        const current = Math.hypot(ball.vx, ball.vy);
        if (current <= 0) {
            ball.vx = speed * 0.55;
            ball.vy = -speed * 0.835;
            return;
        }
        ball.vx = (ball.vx / current) * speed;
        ball.vy = (ball.vy / current) * speed;
    }

    applyPaddleBounce(ball, hitPos) {
        const speed = this.getBallSpeed();
        const clampedHit = Math.max(-1, Math.min(1, hitPos));
        const minVy = speed * 0.62;
        ball.vx = clampedHit * speed * 0.82;
        const remaining = Math.max(minVy, Math.sqrt(Math.max(0.01, speed * speed - ball.vx * ball.vx)));
        ball.vy = -remaining;
        this.setBallSpeed(ball, speed);
        if (ball.vy > -minVy) {
            ball.vy = -minVy;
            const leftover = Math.sqrt(Math.max(0.01, speed * speed - ball.vy * ball.vy));
            ball.vx = Math.sign(ball.vx || clampedHit || 1) * leftover;
        }
    }

    // Update brick sprites when level changes
    updateBrickSprites() {
        if (this.isPreview) return;
        
        // Don't create sprites if sprite manager isn't ready yet
        if (!this.spriteManager || !this.graphics) {
            return;
        }
        
        // Remove old brick sprites
        if (this.brickSprites) {
            this.brickSprites.forEach(sprite => {
                if (sprite && this.graphics) {
                    this.graphics.remove(sprite);
                }
            });
        }
        this.brickSprites = [];
        
        // Get current theme name for theme-specific brick styles
        const themeName = this.currentTheme ? this.getThemeName() : null;
        
        // Create new brick sprites with theme-specific enhanced graphics
        for (let brick of this.bricks) {
            // Use colorInt if available, otherwise parse from string
            const brickColor = brick.colorInt || parseInt(brick.color.replace('#', ''), 16);
            
            // Create theme-specific brick sprite
            const brickContainer = this.createThemedBrick(brick, brickColor, themeName);
            
            // Add power-up indicator if this brick has a power-up
            if (brick.hasPowerUp) {
                this.addPowerUpIndicator(brickContainer, brick.width, brick.height, brick.powerUpType);
            }
            
            brickContainer.x = brick.x;
            brickContainer.y = brick.y;
            brickContainer.visible = !brick.destroyed;
            this.graphics.addToLayer(brickContainer, 'foreground');
            this.brickSprites.push(brickContainer);
            brick.sprite = brickContainer; // Link sprite to brick
        }
    }
    
    getThemeName() {
        if (!this.currentTheme) return null;
        // Get theme name from themeManager
        const themeKeys = Object.keys(this.themeManager.themes);
        for (let key of themeKeys) {
            if (this.themeManager.themes[key] === this.currentTheme) {
                return key;
            }
        }
        return null;
    }
    
    brickKind(brick) {
        if (brick.unbreakable) return 'steel';
        if ((brick.maxHits || 1) > 1) return 'armor';
        return 'glass';
    }

    createThemedBrick(brick, brickColor, themeName) {
        const box = new PIXI.Container();
        const cache = this.brickTextures || (this.brickTextures = {});
        const kind = this.brickKind(brick);
        const hits = brick.hits || 1;
        const maxHits = brick.maxHits || 1;
        const key = `${themeName}-${brickColor}-${kind}-${hits}-${maxHits}`;
        if (!cache[key]) cache[key] = this.paintBrick(brick.width, brick.height, brickColor, themeName, kind, hits, maxHits);
        const s = new PIXI.Sprite(cache[key]);
        s.scale.set(1 / 3);
        s.position.set(-6, -6);
        box.addChild(s);
        return box;
    }

    refreshBrickSprite(brick) {
        if (this.isPreview || !this.graphics || !brick.sprite) return;
        const themeName = this.currentTheme ? this.getThemeName() : null;
        const brickColor = brick.colorInt || parseInt(brick.color.replace('#', ''), 16);
        const next = this.createThemedBrick(brick, brickColor, themeName);
        if (brick.hasPowerUp) this.addPowerUpIndicator(next, brick.width, brick.height, brick.powerUpType);
        next.x = brick.x;
        next.y = brick.y;
        this.graphics.remove(brick.sprite);
        this.graphics.addToLayer(next, 'foreground');
        const idx = this.brickSprites.indexOf(brick.sprite);
        if (idx >= 0) this.brickSprites[idx] = next;
        else this.brickSprites.push(next);
        brick.sprite = next;
    }

    /** Beveled glass block with a surface that suits the world. */
    paintBrick(w, h, color, theme, kind = 'glass', hits = 1, maxHits = 1) {
        const hex = (c) => '#' + (c & 0xffffff).toString(16).padStart(6, '0');
        const steel = kind === 'steel';
        const armor = kind === 'armor';
        const paintColor = steel ? 0xb7c3d4 : color;
        return ShardsFx.paint((w + 12) * 3, (h + 12) * 3, (ctx) => {
            ctx.scale(3, 3);
            ctx.translate(6, 6);
            const r = steel ? 3 : ({ jungle: 2, desert: 2, volcano: 3 }[theme] ?? 5);
            const shape = () => {
                ctx.beginPath();
                ctx.roundRect(0, 0, w, h, r);
            };
            ctx.shadowColor = hex(paintColor);
            ctx.shadowBlur = steel ? 8 : (theme === 'neon' || theme === 'space' ? 18 : 9);
            const g = ctx.createLinearGradient(0, 0, 0, h);
            g.addColorStop(0, hex(this.lightenColor(paintColor, steel ? 0.42 : 0.3)));
            g.addColorStop(0.45, hex(paintColor));
            g.addColorStop(1, hex(this.darkenColor(paintColor, steel ? 0.38 : 0.52)));
            ctx.fillStyle = g;
            shape();
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.save();
            shape();
            ctx.clip();
            if (steel) {
                ctx.fillStyle = 'rgba(255,255,255,0.18)';
                ctx.fillRect(0, 0, w, h * 0.38);
                ctx.fillStyle = 'rgba(20,28,40,0.28)';
                for (const x of [8, w - 12]) {
                    ctx.beginPath();
                    ctx.arc(x, h / 2, 2.1, 0, Math.PI * 2);
                    ctx.fill();
                }
            } else if (theme === 'jungle' || theme === 'desert') {
                for (let i = 0; i < 70; i++) {
                    ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.17)' : 'rgba(255,255,255,0.2)';
                    ctx.fillRect((i * 37) % w, (i * 13.7) % h, 1.6, 1.2);
                }
                ctx.strokeStyle = 'rgba(0,0,0,0.3)';
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                for (let x = 12; x < w - 8; x += 14) {
                    ctx.moveTo(x, 6);
                    ctx.lineTo(x + 8, 6);
                    ctx.lineTo(x + 8, 13);
                    ctx.lineTo(x + 3, 13);
                    ctx.lineTo(x + 3, 9.5);
                }
                ctx.stroke();
            } else if (theme === 'volcano') {
                ctx.strokeStyle = 'rgba(60,8,0,0.55)';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.moveTo(8, 0);
                ctx.lineTo(18, 9);
                ctx.lineTo(13, h);
                ctx.moveTo(18, 9);
                ctx.lineTo(40, 6);
                ctx.lineTo(50, h);
                ctx.moveTo(40, 6);
                ctx.lineTo(56, 0);
                ctx.moveTo(47, 14);
                ctx.lineTo(w, 9);
                ctx.stroke();
            } else {
                ctx.fillStyle = 'rgba(255,255,255,0.15)';
                [[10, 13], [30, 5], [54, 18]].forEach(([x, q]) => {
                    ctx.beginPath();
                    ctx.moveTo(x, 0);
                    ctx.lineTo(x + q, 0);
                    ctx.lineTo(x + q - 11, h);
                    ctx.lineTo(x - 11, h);
                    ctx.fill();
                });
            }
            if (armor) {
                ctx.fillStyle = 'rgba(255, 214, 90, 0.22)';
                ctx.fillRect(0, 0, w, h);
                for (let i = 0; i < maxHits; i++) {
                    ctx.fillStyle = i < hits ? '#ffe58a' : 'rgba(20,16,8,0.45)';
                    ctx.beginPath();
                    ctx.arc(10 + i * 8, h / 2, 2.2, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
            if (!steel && hits < maxHits) {
                ctx.strokeStyle = 'rgba(10, 8, 16, 0.7)';
                ctx.lineWidth = 1.3;
                ctx.beginPath();
                ctx.moveTo(14, 2);
                ctx.lineTo(28, h - 3);
                ctx.lineTo(22, 8);
                ctx.lineTo(46, h - 2);
                ctx.stroke();
            }
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.fillRect(3, 1.6, w - 6, 2.2);
            ctx.fillStyle = 'rgba(0,0,0,0.28)';
            ctx.fillRect(0, h - 3, w, 3);
            ctx.restore();
            ctx.strokeStyle = steel ? '#eef4ff' : (armor ? '#ffe08a' : hex(this.lightenColor(color, 0.45)));
            ctx.lineWidth = armor || steel ? 1.6 : 1;
            shape();
            ctx.stroke();
        });
    }

    paintBumper(radius) {
        return ShardsFx.paint((radius + 10) * 6, (radius + 10) * 6, (ctx) => {
            const s = 3;
            ctx.scale(s, s);
            const c = radius + 10;
            ctx.translate(c, c);
            const glow = ctx.createRadialGradient(0, 0, radius * 0.2, 0, 0, radius + 8);
            glow.addColorStop(0, 'rgba(255, 90, 210, 0.0)');
            glow.addColorStop(0.7, 'rgba(90, 230, 255, 0.35)');
            glow.addColorStop(1, 'rgba(90, 230, 255, 0)');
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(0, 0, radius + 8, 0, Math.PI * 2);
            ctx.fill();
            const body = ctx.createRadialGradient(-4, -5, 2, 0, 0, radius);
            body.addColorStop(0, '#ffffff');
            body.addColorStop(0.35, '#7af0ff');
            body.addColorStop(1, '#5a2dff');
            ctx.fillStyle = body;
            ctx.beginPath();
            ctx.arc(0, 0, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.beginPath();
            ctx.arc(-4, -5, 3.2, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    updateBumperSprites() {
        if (this.isPreview) return;
        if (!this.graphics) return;
        if (this.bumperSprites) {
            this.bumperSprites.forEach((sprite) => {
                if (sprite) this.graphics.remove(sprite);
            });
        }
        this.bumperSprites = [];
        if (!this.bumpers.length) return;
        const cache = this.bumperTexture || (this.bumperTexture = this.paintBumper(14));
        for (const bumper of this.bumpers) {
            const sprite = new PIXI.Sprite(cache);
            sprite.anchor.set(0.5);
            sprite.scale.set(1 / 3);
            sprite.x = bumper.x;
            sprite.y = bumper.y;
            this.graphics.addToLayer(sprite, 'foreground');
            this.bumperSprites.push(sprite);
            bumper.sprite = sprite;
        }
    }
    
    lightenColor(color, amount) {
        // Lighten a color by amount (0-1)
        const r = Math.min(255, ((color >> 16) & 0xFF) + (255 * amount));
        const g = Math.min(255, ((color >> 8) & 0xFF) + (255 * amount));
        const b = Math.min(255, (color & 0xFF) + (255 * amount));
        return (r << 16) | (g << 8) | b;
    }
    
    darkenColor(color, amount) {
        // Darken a color by amount (0-1)
        const r = Math.max(0, ((color >> 16) & 0xFF) * (1 - amount));
        const g = Math.max(0, ((color >> 8) & 0xFF) * (1 - amount));
        const b = Math.max(0, (color & 0xFF) * (1 - amount));
        return (r << 16) | (g << 8) | b;
    }
    
    addPowerUpIndicator(brickContainer, width, height, type) {
        const powerUp = this.powerUpTypes[type] || this.powerUpTypes.MULTI_BALL;
        const color = parseInt(powerUp.color.replace('#', ''), 16);
        const indicator = new PIXI.Graphics();
        indicator.roundRect(-3, -3, width + 6, height + 6, 7).stroke({ width: 2.4, color: 0xffffff, alpha: 1 });
        brickContainer.addChild(indicator);
        const plate = new PIXI.Graphics();
        plate.roundRect(width / 2 - 15, 1, 30, height - 2, 8).fill({ color: 0x0a0818, alpha: 0.82 });
        brickContainer.addChild(plate);
        const cache = this.badgeTextures || (this.badgeTextures = {});
        if (!cache[type]) {
            cache[type] = PIXI.Texture.from(ShardsFx.icon(type, 96, powerUp.color));
            cache[type].source.scaleMode = 'linear';
        }
        const icon = new PIXI.Sprite(cache[type]);
        icon.width = icon.height = 16;
        icon.position.set(width / 2 - 8, height / 2 - 8);
        brickContainer.addChild(icon);
        brickContainer.powerUpIndicator = indicator;
    }
    
    // Initialize brick break animations array
    initBrickAnimations() {
        if (!this.brickBreakAnimations) {
            this.brickBreakAnimations = [];
        }
    }
    
    // Animate brick breaking with particle effects
    animateBrickBreak(brick) {
        if (!brick.sprite) return;
        
        // Initialize animations array if needed
        if (!this.brickBreakAnimations) {
            this.brickBreakAnimations = [];
        }
        
        const sprite = brick.sprite;
        const centerX = brick.x + brick.width / 2;
        const centerY = brick.y + brick.height / 2;
        const color = brick.colorInt || parseInt(brick.color.replace('#', ''), 16);
        
        // Create explosion particles
        const particleCount = 8;
        const particles = [];
        
        for (let i = 0; i < particleCount; i++) {
            const angle = (Math.PI * 2 * i) / particleCount;
            const speed = 2 + Math.random() * 3;
            const size = 3 + Math.random() * 4;
            
            const particle = new PIXI.Graphics();
            particle.beginFill(color);
            particle.drawRect(0, 0, size, size);
            particle.endFill();
            particle.x = centerX;
            particle.y = centerY;
            particle.alpha = 1;
            
            particle.userData = {
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 1.0,
                decay: 0.02 + Math.random() * 0.02
            };
            
            this.graphics.addToLayer(particle, 'foreground');
            particles.push(particle);
        }
        
        // Create animation object
        const animation = {
            particles: particles,
            sprite: sprite,
            duration: 500, // 500ms
            elapsed: 0,
            update: function(deltaTime) {
                this.elapsed += deltaTime;
                const progress = this.elapsed / this.duration;
                
                // Animate sprite (scale and fade)
                if (this.sprite) {
                    this.sprite.scale.x = 1 - progress;
                    this.sprite.scale.y = 1 - progress;
                    this.sprite.alpha = 1 - progress;
                    this.sprite.rotation += 0.1;
                }
                
                // Update particles
                this.particles.forEach(particle => {
                    if (particle.userData) {
                        particle.x += particle.userData.vx;
                        particle.y += particle.userData.vy;
                        particle.userData.vy += 0.2; // Gravity
                        particle.alpha -= particle.userData.decay;
                        
                        if (particle.alpha <= 0) {
                            particle.visible = false;
                        }
                    }
                });
                
                // Remove particles that are done
                this.particles = this.particles.filter(p => p.alpha > 0);
            },
            isComplete: function() {
                // Complete when sprite is invisible and particles are gone
                const spriteDone = !this.sprite || this.sprite.alpha <= 0;
                const particlesDone = this.particles.length === 0;
                
                if (spriteDone && particlesDone) {
                    // Cleanup
                    if (this.sprite) {
                        this.sprite.visible = false;
                    }
                    this.particles.forEach(p => {
                        if (p.parent) {
                            p.parent.removeChild(p);
                        }
                    });
                }
                
                return spriteDone && particlesDone;
            }
        };
        
        this.brickBreakAnimations.push(animation);
        
        // Also hide the sprite immediately but animate it out
        sprite.visible = true; // Keep visible for animation
    }
    
    setupInput() {
        this.keydownHandler = (e) => {
            if (arcadeDialogOpen()) return;
            
            // Only handle input if this is the active game
            const activeCanvas = document.getElementById('game-canvas');
            if (activeCanvas && activeCanvas !== this.canvas) return;
            
            this.keys[e.code] = true;
            
            if (e.code === 'Space') {
                e.preventDefault();
                if (e.repeat) return;
                if (this.gameState === 'menu') {
                    this.startGame();
                } else if (this.gameState === 'gameOver') {
                    this.startGame();
                } else if (this.gameState === 'serve') {
                    this.launch();
                } else if (this.gameState === 'playing') {
                    this.releaseCaughtBalls(true);
                }
            }
            
            if (e.code === 'KeyP' && (this.gameState === 'playing' || this.gameState === 'paused')) {
                this.togglePause();
            }

        };
        
        this.keyupHandler = (e) => {
            // Only handle input if this is the active game
            const activeCanvas = document.getElementById('game-canvas');
            if (activeCanvas && activeCanvas !== this.canvas) return;
            
            this.keys[e.code] = false;
        };
        
        document.addEventListener('keydown', this.keydownHandler);
        document.addEventListener('keyup', this.keyupHandler);

        if (this.isPreview) return;
        this.pointerDrag = false;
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
            if (this.gameState === 'serve') {
                this.launch();
                return;
            }
            if (this.gameState !== 'playing') return;
            this.pointerDrag = true;
            this.canvas.setPointerCapture?.(e.pointerId);
            this.movePaddleToClientX(e.clientX);
            if (this.timedPower.catch > 0) this.releaseCaughtBalls(true);
        };
        this.pointerMoveHandler = (e) => {
            if (!this.pointerDrag || this.gameState !== 'playing') return;
            this.movePaddleToClientX(e.clientX);
        };
        this.pointerUpHandler = () => { this.pointerDrag = false; };
        this.canvas.addEventListener('pointerdown', this.pointerDownHandler);
        this.canvas.addEventListener('pointermove', this.pointerMoveHandler);
        this.canvas.addEventListener('pointerup', this.pointerUpHandler);
        this.canvas.addEventListener('pointercancel', this.pointerUpHandler);
        this.canvas.style.touchAction = 'none';
    }

    movePaddleToClientX(clientX) {
        const p = canvasPoint(this.canvas, clientX, 0);
        this.paddle.x = Math.max(0, Math.min(this.width - this.paddle.width, p.x - this.paddle.width / 2));
    }
    
    generateBackgroundPattern() {
        const patterns = [
            // Level 1: Simple dots
            {
                type: 'dots',
                color: '#001122',
                size: 3,
                spacing: 40,
                offset: 0
            },
            // Level 2: Grid lines
            {
                type: 'grid',
                color: '#002244',
                lineWidth: 1,
                spacing: 30,
                offset: 0
            },
            // Level 3: Diagonal stripes
            {
                type: 'stripes',
                color: '#003366',
                width: 8,
                spacing: 25,
                angle: 45,
                offset: 0
            },
            // Level 4: Hexagonal pattern
            {
                type: 'hexagons',
                color: '#004488',
                size: 15,
                spacing: 35,
                offset: 0
            },
            // Level 5: Circuit board
            {
                type: 'circuit',
                color: '#0055aa',
                lineWidth: 2,
                spacing: 20,
                offset: 0
            },
            // Level 6: Starfield
            {
                type: 'stars',
                color: '#0066cc',
                size: 2,
                density: 0.3,
                offset: 0
            },
            // Level 7: Waves
            {
                type: 'waves',
                color: '#0077dd',
                amplitude: 10,
                frequency: 0.02,
                offset: 0
            },
            // Level 8: Neon grid
            {
                type: 'neon',
                color: '#0088ee',
                glow: 5,
                spacing: 25,
                offset: 0
            },
            // Level 9: Matrix rain
            {
                type: 'matrix',
                color: '#0099ff',
                charSize: 8,
                spacing: 15,
                offset: 0
            },
            // Level 10+: Cosmic
            {
                type: 'cosmic',
                color: '#00aaff',
                particles: 50,
                offset: 0
            }
        ];
        
        // Cycle through patterns based on level
        const patternIndex = (this.level - 1) % patterns.length;
        this.backgroundPattern = patterns[patternIndex];
        
        // Add some randomization for higher levels
        if (this.level > 10) {
            this.backgroundPattern.offset = Math.random() * 1000;
        }
    }
    
    startGame() {
        this.score = 0;
        this.lives = 3;
        this.level = 1;
        this.paddlePowerUpActive = false;
        this.hasProcessedBallLoss = false;
        this.clearTimedPower();
        this.paddle.width = this.paddle.baseWidth;
        this.paddle.x = this.width / 2 - this.paddle.width / 2;
        this.balls = [];
        this.powerUps = [];
        this.powerUpToast = null;
        this.applyPace();
        this.generateBackgroundPattern();
        this.applyTheme();
        this.createLevel();
        this.serve('level');
        if (typeof audioManager !== 'undefined') {
            audioManager.playGameSfx('breakout', 'start');
        }
    }
    
    togglePause() {
        // Only allow pause/unpause during playing state
        if (this.gameState === 'playing') {
            this.gameState = 'paused';
        } else if (this.gameState === 'paused') {
            this.gameState = 'playing';
        }
        // Don't change state if in menu or gameOver - this prevents crashes
    }
    
    /**
     * Rest the ball on the paddle until the player launches it.
     * reason is 'level' for a fresh level or 'life' after losing a ball.
     */
    serve(reason) {
        this.serveReason = reason;
        this.gameState = 'serve';
        this.hasProcessedBallLoss = false;
        this.keys.Space = false;
        this.powerUpToast = null;
        this.ball.stuck = false;
        this.ball.vx = 0;
        this.ball.vy = 0;
        this.restBall();
    }

    restBall() {
        this.ball.x = this.paddle.x + this.paddle.width / 2;
        this.ball.y = this.paddle.y - this.ball.radius - 2;
    }

    launch() {
        const speed = this.getBallSpeed();
        const side = Math.random() < 0.5 ? -1 : 1;
        this.ball.vx = speed * 0.42 * side;
        this.ball.vy = -speed * 0.9;
        this.gameState = 'playing';
        if (typeof audioManager !== 'undefined') audioManager.playGameSfx('breakout', 'hit');
    }

    movePaddle(frame) {
        if (this.keys['ArrowLeft']) this.paddle.x -= this.paddle.speed * frame;
        if (this.keys['ArrowRight']) this.paddle.x += this.paddle.speed * frame;
        this.paddle.x = Math.max(0, Math.min(this.width - this.paddle.width, this.paddle.x));
    }

    getFrameScale(deltaTime) {
        const ms = Number.isFinite(deltaTime) ? Math.min(Math.max(deltaTime, 0), 50) : 16.67;
        return ms / 16.67;
    }

    update(deltaTime) {
        const frame = this.getFrameScale(deltaTime);
        // Update animations even when paused (for block breaking effects)
        if (this.brickBreakAnimations) {
            this.brickBreakAnimations = this.brickBreakAnimations.filter(anim => {
                anim.update(deltaTime);
                return !anim.isComplete();
            });
        }
        
        // Check for game over condition (lives exhausted)
        if (this.gameState === 'playing' && this.lives <= 0) {
            this.gameOver();
        }
        
        if (this.gameState === 'serve') {
            this.movePaddle(frame);
            this.restBall();
            this.tweenManager.update(performance.now());
        }
        if (this.gameState !== 'playing') {
            // Still update animations even when paused/waiting
            // But don't update game logic (ball, paddle, collisions)
            return;
        }

        this.tickTimedPower(deltaTime);
        
        this.movePaddle(frame);
        this.followCaughtBalls();
        this.updateBumpers(frame);
        this.updateLasers(frame);

        // Update ball
        if (!this.ball.stuck) {
            this.ball.x += this.ball.vx * frame;
            this.ball.y += this.ball.vy * frame;
        }
        
        // Add point to motion trail
        this.ballTrail.addPoint(this.ball.x, this.ball.y, this.ball.color, 4);
        
        // Ball collision with walls — clamp back inside so the ball cannot grind the rail
        if (!this.ball.stuck && this.bounceOffBounds(this.ball)) {
            if (this.screenEffects && typeof this.screenEffects.shake === 'function') {
                this.screenEffects.shake(3, 5);
            }
        }
        
        // Ball collision with paddle
        if (!this.ball.stuck &&
            this.ball.y + this.ball.radius >= this.paddle.y &&
            this.ball.x >= this.paddle.x &&
            this.ball.x <= this.paddle.x + this.paddle.width &&
            this.ball.vy > 0) {

            if (!this.catchBallOnPaddle(this.ball)) {
                const hitPos = (this.ball.x - (this.paddle.x + this.paddle.width / 2)) / (this.paddle.width / 2);
                this.applyPaddleBounce(this.ball, hitPos);
                this.ball.y = this.paddle.y - this.ball.radius;
            }
            
            if (typeof audioManager !== 'undefined') audioManager.playGameSfx('breakout', 'hit');
            
            if (this.screenEffects && typeof this.screenEffects.shake === 'function') {
                this.screenEffects.shake(5, 8);
            }
        }
        
        this.collideBallWithBricks(this.ball, true);
        this.collideBallWithBumpers(this.ball);
        
        // Update power-ups
        for (let i = this.powerUps.length - 1; i >= 0; i--) {
            const powerUp = this.powerUps[i];
            powerUp.y += powerUp.speed * frame;
            const halfW = (powerUp.width || powerUp.size) / 2;
            const halfH = (powerUp.height || powerUp.size) / 2;

            const caught = powerUp.y + halfH >= this.paddle.y &&
                powerUp.y - halfH <= this.paddle.y + this.paddle.height &&
                powerUp.x + halfW >= this.paddle.x &&
                powerUp.x - halfW <= this.paddle.x + this.paddle.width;

            if (caught) {
                if (typeof audioManager !== 'undefined') audioManager.playGameSfx('breakout', 'powerup');
                this.activatePowerUp(powerUp.type);

                if (powerUp.sprite && !this.isPreview) {
                    this.graphics.remove(powerUp.sprite);
                }

                this.powerUps.splice(i, 1);
                if (this.screenEffects && typeof this.screenEffects.flash === 'function') {
                    const powerUpColor = parseInt(powerUp.color.replace('#', ''), 16);
                    this.screenEffects.flash(powerUpColor, 10);
                }
                continue;
            }

            if (powerUp.y - halfH > this.height) {
                if (powerUp.sprite && !this.isPreview) {
                    this.graphics.remove(powerUp.sprite);
                }
                this.powerUps.splice(i, 1);
            }
        }
        
        // Update all balls (for multi-ball power-up)
        for (let i = this.balls.length - 1; i >= 0; i--) {
            const ball = this.balls[i];
            if (!ball.stuck) {
                ball.x += ball.vx * frame;
                ball.y += ball.vy * frame;
            }
            
            // Ensure trail exists for each ball
            if (!ball.trail) {
                ball.trail = new MotionTrail(12, 0.90);
                this.ballTrails.push(ball.trail);
            }
            ball.trail.addPoint(ball.x, ball.y, ball.color, 3);
            
            if (!ball.stuck) this.bounceOffBounds(ball);
            
            // Paddle collision
            if (!ball.stuck &&
                ball.y + ball.radius >= this.paddle.y &&
                ball.x >= this.paddle.x &&
                ball.x <= this.paddle.x + this.paddle.width &&
                ball.vy > 0) {

                if (!this.catchBallOnPaddle(ball)) {
                    const hitPos = (ball.x - (this.paddle.x + this.paddle.width / 2)) / (this.paddle.width / 2);
                    this.applyPaddleBounce(ball, hitPos);
                    ball.y = this.paddle.y - ball.radius;
                }
            }
            
            this.collideBallWithBricks(ball, false);
            this.collideBallWithBumpers(ball);
            
            // Remove ball if it falls off screen
            if (ball.y > this.height) {
                // Remove sprite if using PixiJS
                if (ball.sprite && !this.isPreview) {
                    this.graphics.remove(ball.sprite);
                }
                
                if (ball.trail) {
                    const trailIndex = this.ballTrails.indexOf(ball.trail);
                    if (trailIndex > -1) {
                        this.ballTrails.splice(trailIndex, 1);
                    }
                }
                this.balls.splice(i, 1);
            }
        }
        
        // If the main ball falls while extra balls remain, promote one of them and keep playing.
        if (!this.ball.stuck && this.ball.y > this.height && this.gameState === 'playing' && !this.hasProcessedBallLoss && this.balls.length > 0) {
            this.promoteExtraBall();
        }

        // Check if main ball fell off screen (don't process if game is over or already processed)
        if (!this.ball.stuck && this.ball.y > this.height && this.gameState === 'playing' && !this.hasProcessedBallLoss && this.balls.length === 0) {
            this.hasProcessedBallLoss = true; // Prevent multiple detections
            
            // Enhanced ball explosion effect
            if (this.isPreview && this.particles) {
                this.particles.explode(this.ball.x, this.ball.y, 15, '#ff0000');
                this.particles.sparkBurst(this.ball.x, this.ball.y, 20, '#ff6600');
                this.particles.smokeCloud(this.ball.x, this.ball.y, 5, '#333333');
            }
            if (this.screenEffects) {
                if (typeof this.screenEffects.shake === 'function') {
                    this.screenEffects.shake(8, 15);
                }
                if (typeof this.screenEffects.zoom === 'function') {
                    this.screenEffects.zoom(1.05);
                }
            }
            
            // Destroy all multi-balls
            this.balls.forEach(ball => {
                // Remove sprite if using PixiJS
                if (ball.sprite && !this.isPreview) {
                    this.graphics.remove(ball.sprite);
                }
                
                if (ball.trail) {
                    const trailIndex = this.ballTrails.indexOf(ball.trail);
                    if (trailIndex > -1) {
                        this.ballTrails.splice(trailIndex, 1);
                    }
                }
            });
            this.balls = [];
            this.ballTrails = [];
            
            this.lives--;
            if (this.fx) this.fx.burst(this.ball.x, this.height - 12, 0xff4a5a, 46);
            if (this.screenEffects?.flash) this.screenEffects.flash(0xff2030, 14, 0.28);
            // Powers and falling capsules end with the turn
            this.clearTimedPower();
            this.powerUps = [];
            this.paddlePowerUpActive = false;
            this.paddle.width = this.paddle.baseWidth;

            if (this.lives <= 0) this.gameOver();
            else this.serve('life');
        }
        
        // Check if all bricks destroyed (don't level up if game is over)
        if (this.gameState === 'playing' && this.levelCleared()) {
            this.levelUp();
        }
        
        // Update effects
        if (this.isPreview && this.particles) {
            this.particles.update();
        }
        if (this.screenEffects && typeof this.screenEffects.update === 'function') {
            this.screenEffects.update();
        }
        this.tweenManager.update(performance.now());
        
        // Update motion trails
        this.ballTrail.update();
        this.ballTrails.forEach(trail => trail.update());
        
    }
    
    updateSpritePositions() {
        const pulse = (Math.sin(performance.now() * 0.006) + 1) / 2;
        for (const brick of this.bricks) {
            if (!brick.sprite) continue;
            brick.sprite.visible = !brick.destroyed;
            if (brick.sprite.powerUpIndicator) brick.sprite.powerUpIndicator.alpha = 0.45 + pulse * 0.55;
        }
        for (const bumper of this.bumpers) {
            if (!bumper.sprite) continue;
            bumper.sprite.x = bumper.x;
            bumper.sprite.y = bumper.y;
        }
        this.updatePowerUpSprites();
    }

    createPowerUpSprite(powerUp) {
        const s = new PIXI.Sprite(ShardsFx.capsule(powerUp.type, powerUp.color));
        s.scale.set(0.5);
        const box = new PIXI.Container();
        s.position.set(-45 + powerUp.width / 2, -30 + powerUp.height / 2);
        box.addChild(s);
        box.userData = { floatOffset: Math.random() * 6, floatSpeed: 0.08 };
        return box;
    }

    updatePowerUpSprites() {
        if (this.isPreview || !this.graphics || !this.spriteManager) return;
        
        if (this.powerUpSprites) {
            this.powerUpSprites = this.powerUpSprites.filter(sprite => {
                const stillExists = this.powerUps.some(pu => pu.sprite === sprite);
                if (!stillExists) {
                    this.graphics.remove(sprite);
                }
                return stillExists;
            });
        } else {
            this.powerUpSprites = [];
        }
        
        for (let powerUp of this.powerUps) {
            if (!powerUp.sprite) {
                const powerUpContainer = this.createPowerUpSprite(powerUp);
                this.graphics.addToLayer(powerUpContainer, 'foreground');
                this.powerUpSprites.push(powerUpContainer);
                powerUp.sprite = powerUpContainer;
            }
            
            if (powerUp.sprite) {
                powerUp.sprite.x = powerUp.x - powerUp.width / 2;
                if (powerUp.sprite.userData) {
                    powerUp.sprite.userData.floatOffset += powerUp.sprite.userData.floatSpeed;
                    const baseY = powerUp.y - powerUp.height / 2;
                    powerUp.sprite.y = baseY + Math.sin(powerUp.sprite.userData.floatOffset) * 2;
                } else {
                    powerUp.sprite.y = powerUp.y - powerUp.height / 2;
                }
            }
        }
    }
    
    levelUp() {
        this.level++;
        this.score += 100 * this.level; // Bonus points for completing level
        
        // Apply new theme for this level
        this.applyTheme();
        
        if (this.screenEffects && typeof this.screenEffects.flash === 'function') {
            // Flash with theme color
            const flashColor = this.currentTheme ? this.currentTheme.colors.paddle : 0x00ff00;
            this.screenEffects.flash(flashColor, 15);
        }
        
        // Generate new background pattern for this level (if not using themes)
        if (this.isPreview) {
            this.generateBackgroundPattern();
        }
        
        // Paddle progression: shrink every 5 levels
        if (this.level % 5 === 0) {
            const newWidth = Math.max(this.paddle.baseWidth - (Math.floor(this.level / 5) * 10), this.paddle.minWidth);
            this.paddle.baseWidth = newWidth;
            // Only update current width if not under power-up effect
            if (!this.paddlePowerUpActive) {
                this.paddle.width = newWidth;
                this.paddle.x = this.width / 2 - this.paddle.width / 2;
            }
        }
        
        this.powerUps = [];
        this.balls = [];
        this.clearTimedPower();
        this.paddlePowerUpActive = false;
        this.paddle.width = this.paddle.baseWidth;
        this.createLevel();
        this.serve('level');
        
        // Update brick sprites for new level
        if (!this.isPreview) {
            this.updateBrickSprites();
        }
    }

    createLevel() {
        this.bricks = [];
        this.bumpers = [];
        const brickWidth = 80;
        const brickHeight = 20;
        const brickPadding = 5;
        const cols = Math.max(3, Math.floor(this.width / (brickWidth + brickPadding)));
        const built = shardsBuildLevel(this.level, cols);
        const rows = built.rows;
        this.layoutName = built.name;
        
        const startX = (this.width - (cols * (brickWidth + brickPadding) - brickPadding)) / 2;
        
        // Get colors from theme or use defaults
        let brickColors;
        if (this.currentTheme && this.currentTheme.colors.bricks) {
            brickColors = this.currentTheme.colors.bricks;
        } else {
            brickColors = [0xff0000, 0xff8800, 0xffff00, 0x00ff00, 0x0088ff, 0x8800ff];
        }

        const startY = 70;
        const pending = [];
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const cell = built.grid[row][col];
                if (!cell) continue;
                const unbreakable = cell === 8;
                const maxHits = unbreakable ? 1 : Math.max(1, cell);
                const colorInt = unbreakable ? 0xb7c3d4 : brickColors[row % brickColors.length];
                pending.push({
                    x: startX + col * (brickWidth + brickPadding),
                    y: startY + row * (brickHeight + brickPadding),
                    width: brickWidth,
                    height: brickHeight,
                    color: '#' + colorInt.toString(16).padStart(6, '0'),
                    colorInt,
                    destroyed: false,
                    unbreakable,
                    hits: maxHits,
                    maxHits,
                    hasPowerUp: false,
                    powerUpType: null,
                    sprite: null
                });
            }
        }

        // A few marked bricks drop capsules. Extra lives stay rare.
        this.livesGrantedThisLevel = 0;
        const breakable = pending.filter((brick) => !brick.unbreakable);
        const powerUpBrickCount = Math.min(6, Math.max(3, Math.floor(breakable.length * 0.1)));
        const powerUpBrickIndices = new Set();
        while (powerUpBrickIndices.size < Math.min(powerUpBrickCount, breakable.length)) {
            powerUpBrickIndices.add(Math.floor(Math.random() * breakable.length));
        }

        let assignedLife = false;
        let powerUpOrder = 0;
        for (const index of powerUpBrickIndices) {
            const pool = ['MULTI_BALL', 'LARGE_PADDLE', 'SLOW_BALL', 'FIREBALL', 'LASER', 'CATCH', 'SHIELD'];
            let type = pool[powerUpOrder % pool.length];
            if (!assignedLife && this.level >= 2 && this.lives < 5 && powerUpOrder === powerUpBrickCount - 1 && Math.random() < 0.28) {
                type = 'EXTRA_LIFE';
                assignedLife = true;
            }
            breakable[index].hasPowerUp = true;
            breakable[index].powerUpType = type;
            powerUpOrder++;
        }

        this.bricks = pending;
        this.placeBumpers();
        
        // Update sprites if using PixiJS
        if (!this.isPreview) {
            this.updateBrickSprites();
            this.updateBumperSprites();
        }
    }

    placeBumpers() {
        const count = shardsBumperCount(this.level);
        if (!count) return;
        let fieldBottom = 70;
        for (const brick of this.bricks) {
            fieldBottom = Math.max(fieldBottom, brick.y + brick.height);
        }
        const radius = 14;
        const y = Math.min(this.paddle.y - 108, fieldBottom + 52);
        const slots = count === 1 ? [0.5] : count === 2 ? [0.28, 0.72] : [0.22, 0.5, 0.78];
        const drift = shardsBumpersDrift(this.level);
        slots.forEach((slot, i) => {
            const bumper = {
                x: this.width * slot,
                y: y + (i % 2) * 16,
                radius,
                vx: drift ? (i % 2 === 0 ? 1.35 : -1.35) : 0,
                drift,
                sprite: null
            };
            let guard = 0;
            while (guard < 8 && this.bricks.some((brick) =>
                bumper.x + bumper.radius > brick.x &&
                bumper.x - bumper.radius < brick.x + brick.width &&
                bumper.y + bumper.radius > brick.y &&
                bumper.y - bumper.radius < brick.y + brick.height
            )) {
                bumper.y += 18;
                guard++;
            }
            this.bumpers.push(bumper);
        });
    }
    
    gameOver() {
        this.gameState = 'gameOver';
        if (typeof audioManager !== 'undefined') audioManager.playSfx('gameOver');
        this.hasProcessedBallLoss = false; // Reset flag
        
        // Stop all balls
        this.ball.vx = 0;
        this.ball.vy = 0;
        this.balls = [];
        
        // Check if this is a high score (only at complete game end)
        if (highScoreManager.checkHighScore('breakout', this.score)) {
            highScoreManager.requestNameEntry('breakout', this.score);
        }
        // No need to save non-qualifying scores
    }
    
    dropPowerUp(x, y, type) {
        const powerUpData = this.powerUpTypes[type] || this.powerUpTypes.MULTI_BALL;
        this.powerUps.push({
            x: x,
            y: y,
            width: 68,
            height: 26,
            size: 26,
            speed: 2.15,
            color: powerUpData.color,
            type: type || 'MULTI_BALL',
            label: powerUpData.label
        });
    }

    promoteExtraBall() {
        const next = this.balls.pop();
        if (!next) return;
        if (next.sprite && !this.isPreview && this.graphics) {
            this.graphics.remove(next.sprite);
        }
        if (next.trail) {
            const trailIndex = this.ballTrails.indexOf(next.trail);
            if (trailIndex > -1) this.ballTrails.splice(trailIndex, 1);
        }
        this.ball.x = next.x;
        this.ball.y = next.y;
        this.ball.vx = next.vx;
        this.ball.vy = next.vy;
        this.ball.stuck = !!next.stuck;
        this.ball.stuckOffset = next.stuckOffset || 0;
        this.ball.color = next.color || this.ball.color;
    }

    showPowerUpToast(type) {
        const data = this.powerUpTypes[type];
        if (!data) return;
        this.powerUpToast = {
            type,
            title: data.name.toUpperCase(),
            subtitle: data.hint,
            color: parseInt(data.color.replace('#', ''), 16),
            until: performance.now() + 1500
        };
    }
    
    activatePowerUp(type) {
        switch (type) {
            case 'MULTI_BALL':
                if (this.isPreview && this.particles) {
                    this.particles.glowExplosion(this.ball.x, this.ball.y, 25, '#ff4dff');
                } else if (!this.isPreview) {
                    this.fx.burst(this.ball.x, this.ball.y, 0xff4dff, 24);
                }

                const speed = this.getBallSpeed();
                const spawnCount = Math.min(2, Math.max(0, 4 - this.balls.length));
                for (let i = 0; i < spawnCount; i++) {
                    const angle = -Math.PI / 2 + (i === 0 ? -0.55 : 0.55);
                    const newBall = {
                        x: this.ball.x,
                        y: this.ball.y,
                        vx: Math.cos(angle) * speed,
                        vy: Math.sin(angle) * speed,
                        radius: this.ball.radius,
                        color: this.ball.color
                    };
                    this.balls.push(newBall);
                }
                break;

            case 'SLOW_BALL':
                this.timedPower.slow = 8000;
                this._slowWasOn = true;
                this.applyPace();
                break;

            case 'FIREBALL':
                this.timedPower.fire = 7000;
                break;

            case 'LASER':
                this.timedPower.laser = 8000;
                this.laserCooldown = 0;
                break;

            case 'CATCH':
                this.timedPower.catch = 10000;
                break;

            case 'SHIELD':
                this.shieldActive = true;
                break;
                
            case 'LARGE_PADDLE':
                this.paddlePowerUpActive = true;
                const oldWidth = this.paddle.width;
                const centerX = this.paddle.x + oldWidth / 2;
                const targetWidth = Math.max(200, this.paddle.baseWidth + 70);

                const tween = new Tween(this.paddle, 280, Easing.easeOutCubic || Easing.easeOutBounce);
                tween.from({ width: oldWidth });
                tween.to({ width: targetWidth });
                tween.onUpdate = () => {
                    this.paddle.x = centerX - this.paddle.width / 2;
                    if (this.paddle.x < 0) this.paddle.x = 0;
                    if (this.paddle.x + this.paddle.width > this.width) {
                        this.paddle.x = this.width - this.paddle.width;
                    }
                };
                this.tweenManager.add(tween);
                tween.start();
                break;
                
            case 'EXTRA_LIFE':
                if (this.lives < 5) {
                    this.lives++;
                    this.livesGrantedThisLevel++;
                }
                break;
        }
        this.showPowerUpToast(type);
    }
    
    drawBackground() {
        if (!this.backgroundPattern) return;
        
        this.ctx.save();
        this.ctx.fillStyle = this.backgroundPattern.color;
        this.ctx.strokeStyle = this.backgroundPattern.color;
        
        const pattern = this.backgroundPattern;
        const time = Date.now() * 0.001; // Time in seconds
        
        switch (pattern.type) {
            case 'dots':
                this.ctx.beginPath();
                for (let x = pattern.offset; x < this.width + pattern.spacing; x += pattern.spacing) {
                    for (let y = pattern.offset; y < this.height + pattern.spacing; y += pattern.spacing) {
                        this.ctx.arc(x, y, pattern.size, 0, Math.PI * 2);
                        this.ctx.moveTo(x + pattern.spacing, y);
                    }
                }
                this.ctx.fill();
                break;
                
            case 'grid':
                this.ctx.lineWidth = pattern.lineWidth;
                this.ctx.beginPath();
                for (let x = pattern.offset; x < this.width; x += pattern.spacing) {
                    this.ctx.moveTo(x, 0);
                    this.ctx.lineTo(x, this.height);
                }
                for (let y = pattern.offset; y < this.height; y += pattern.spacing) {
                    this.ctx.moveTo(0, y);
                    this.ctx.lineTo(this.width, y);
                }
                this.ctx.stroke();
                break;
                
            case 'stripes':
                this.ctx.lineWidth = pattern.width;
                this.ctx.beginPath();
                const angle = pattern.angle * Math.PI / 180;
                const cos = Math.cos(angle);
                const sin = Math.sin(angle);
                for (let i = -this.width; i < this.width + this.height; i += pattern.spacing) {
                    const x1 = i * cos;
                    const y1 = i * sin;
                    const x2 = x1 + this.width * cos;
                    const y2 = y1 + this.width * sin;
                    this.ctx.moveTo(x1, y1);
                    this.ctx.lineTo(x2, y2);
                }
                this.ctx.stroke();
                break;
                
            case 'hexagons':
                this.ctx.lineWidth = 1;
                for (let x = pattern.offset; x < this.width + pattern.spacing; x += pattern.spacing) {
                    for (let y = pattern.offset; y < this.height + pattern.spacing; y += pattern.spacing) {
                        this.ctx.beginPath();
                        for (let i = 0; i < 6; i++) {
                            const angle = (i * Math.PI) / 3;
                            const px = x + pattern.size * Math.cos(angle);
                            const py = y + pattern.size * Math.sin(angle);
                            if (i === 0) this.ctx.moveTo(px, py);
                            else this.ctx.lineTo(px, py);
                        }
                        this.ctx.closePath();
                        this.ctx.stroke();
                    }
                }
                break;
                
            case 'circuit':
                this.ctx.lineWidth = pattern.lineWidth;
                this.ctx.beginPath();
                // Horizontal lines
                for (let y = pattern.offset; y < this.height; y += pattern.spacing) {
                    this.ctx.moveTo(0, y);
                    this.ctx.lineTo(this.width, y);
                }
                // Vertical lines
                for (let x = pattern.offset; x < this.width; x += pattern.spacing) {
                    this.ctx.moveTo(x, 0);
                    this.ctx.lineTo(x, this.height);
                }
                // Diagonal connections
                for (let x = pattern.offset; x < this.width; x += pattern.spacing * 2) {
                    for (let y = pattern.offset; y < this.height; y += pattern.spacing * 2) {
                        this.ctx.moveTo(x, y);
                        this.ctx.lineTo(x + pattern.spacing, y + pattern.spacing);
                    }
                }
                this.ctx.stroke();
                break;
                
            case 'stars':
                this.ctx.beginPath();
                for (let i = 0; i < this.width * this.height * pattern.density; i++) {
                    const x = (i * 7 + pattern.offset) % this.width;
                    const y = (i * 11 + pattern.offset) % this.height;
                    this.ctx.arc(x, y, pattern.size, 0, Math.PI * 2);
                    this.ctx.moveTo(x + 1, y);
                }
                this.ctx.fill();
                break;
                
            case 'waves':
                this.ctx.lineWidth = 2;
                this.ctx.beginPath();
                for (let x = 0; x < this.width; x += 2) {
                    const y = this.height / 2 + Math.sin(x * pattern.frequency + time + pattern.offset) * pattern.amplitude;
                    if (x === 0) this.ctx.moveTo(x, y);
                    else this.ctx.lineTo(x, y);
                }
                this.ctx.stroke();
                break;
                
            case 'neon':
                this.ctx.shadowColor = pattern.color;
                this.ctx.shadowBlur = pattern.glow;
                this.ctx.lineWidth = 1;
                this.ctx.beginPath();
                for (let x = pattern.offset; x < this.width; x += pattern.spacing) {
                    this.ctx.moveTo(x, 0);
                    this.ctx.lineTo(x, this.height);
                }
                for (let y = pattern.offset; y < this.height; y += pattern.spacing) {
                    this.ctx.moveTo(0, y);
                    this.ctx.lineTo(this.width, y);
                }
                this.ctx.stroke();
                this.ctx.shadowBlur = 0;
                break;
                
            case 'matrix':
                this.ctx.font = `${pattern.charSize}px Courier New`;
                const chars = '01';
                for (let x = pattern.offset; x < this.width; x += pattern.spacing) {
                    for (let y = pattern.offset; y < this.height; y += pattern.spacing) {
                        const char = chars[Math.floor(Math.random() * chars.length)];
                        this.ctx.fillText(char, x, y);
                    }
                }
                break;
                
            case 'cosmic':
                this.ctx.beginPath();
                for (let i = 0; i < pattern.particles; i++) {
                    const x = (i * 13 + pattern.offset) % this.width;
                    const y = (i * 17 + pattern.offset) % this.height;
                    const size = 1 + Math.sin(time + i) * 2;
                    this.ctx.arc(x, y, size, 0, Math.PI * 2);
                    this.ctx.moveTo(x + 1, y);
                }
                this.ctx.fill();
                break;
        }
        
        this.ctx.restore();
    }
    
    draw() {
        // For preview, use Canvas 2D
        if (this.isPreview) {
            this.drawCanvas2D();
            return;
        }
        
        const dt = this.frameMs || 16.67;
        if (!this.fx) return;
        this.updateSpritePositions();
        if (this.gameState !== 'paused') {
            this.fx.update(dt, this.gameState === 'playing' || this.gameState === 'serve');
            this.themeManager.update(this.currentTheme, this.ball.x, dt);
            this.nesEffects.update();
        }
        this.updateStatsPanel();
        this.drawOverlay();
    }

    // Canvas 2D drawing for preview
    drawCanvas2D() {
        // Clear canvas with base background
        this.ctx.fillStyle = '#000011';
        this.ctx.fillRect(0, 0, this.width, this.height);
        
        // Draw background pattern
        this.drawBackground();
        
        // Apply screen effects transform
        const transform = this.screenEffects.getTransform();
        this.ctx.save();
        this.ctx.translate(this.width / 2, this.height / 2);
        this.ctx.scale(transform.scale, transform.scale);
        this.ctx.translate(-this.width / 2 + transform.x, -this.height / 2 + transform.y);
        
        // Draw bricks
        for (let brick of this.bricks) {
            if (!brick.destroyed) {
                this.ctx.fillStyle = brick.unbreakable ? '#c5d0de' : brick.color;
                this.ctx.fillRect(brick.x, brick.y, brick.width, brick.height);
                
                // Add glow effect
                this.ctx.shadowColor = brick.unbreakable ? '#dfe8f5' : brick.color;
                this.ctx.shadowBlur = 10;
                this.ctx.fillRect(brick.x, brick.y, brick.width, brick.height);
                this.ctx.shadowBlur = 0;
                if (brick.maxHits > 1 && !brick.unbreakable) {
                    this.ctx.strokeStyle = '#ffe08a';
                    this.ctx.lineWidth = 2;
                    this.ctx.strokeRect(brick.x + 1, brick.y + 1, brick.width - 2, brick.height - 2);
                }
            }
        }

        for (const bumper of this.bumpers) {
            this.ctx.fillStyle = '#7af0ff';
            this.ctx.beginPath();
            this.ctx.arc(bumper.x, bumper.y, bumper.radius, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = 2;
            this.ctx.stroke();
        }
        
        // Draw paddle
        this.ctx.fillStyle = this.paddle.color;
        this.ctx.fillRect(this.paddle.x, this.paddle.y, this.paddle.width, this.paddle.height);
        
        // Add paddle glow
        this.ctx.shadowColor = this.paddle.color;
        this.ctx.shadowBlur = 15;
        this.ctx.fillRect(this.paddle.x, this.paddle.y, this.paddle.width, this.paddle.height);
        this.ctx.shadowBlur = 0;
        
        // Draw ball motion trail
        this.ballTrail.draw(this.ctx);
        
        // Draw main ball
        this.ctx.fillStyle = this.ball.color;
        this.ctx.beginPath();
        this.ctx.arc(this.ball.x, this.ball.y, this.ball.radius, 0, Math.PI * 2);
        this.ctx.fill();
        
        // Add ball glow
        this.ctx.shadowColor = this.ball.color;
        this.ctx.shadowBlur = 20;
        this.ctx.beginPath();
        this.ctx.arc(this.ball.x, this.ball.y, this.ball.radius, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.shadowBlur = 0;
        
        if (this.shieldActive) {
            this.ctx.strokeStyle = '#7dffef';
            this.ctx.lineWidth = 3;
            this.ctx.beginPath();
            this.ctx.moveTo(8, this.height - 8);
            this.ctx.lineTo(this.width - 8, this.height - 8);
            this.ctx.stroke();
        }
        this.ctx.fillStyle = '#ff4466';
        this.lasers.forEach((shot) => {
            this.ctx.fillRect(shot.x - shot.w / 2, shot.y, shot.w, shot.h);
        });

        // Draw additional balls (multi-ball power-up) with trails
        for (let i = 0; i < this.balls.length; i++) {
            const ball = this.balls[i];
            ball.color = this.ball.color;
            if (ball.trail) {
                ball.trail.draw(this.ctx);
            }
            
            this.ctx.fillStyle = this.ball.color;
            this.ctx.beginPath();
            this.ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
            this.ctx.fill();
            
            this.ctx.shadowColor = ball.color;
            this.ctx.shadowBlur = 15;
            this.ctx.beginPath();
            this.ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.shadowBlur = 0;
        }
        
        // Draw power-ups
        for (let powerUp of this.powerUps) {
            const w = powerUp.width || 40;
            const h = powerUp.height || 16;
            this.ctx.fillStyle = powerUp.color;
            this.ctx.fillRect(powerUp.x - w / 2, powerUp.y - h / 2, w, h);
            this.ctx.fillStyle = '#101018';
            this.ctx.font = '10px Courier New';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(powerUp.label || '', powerUp.x + 6, powerUp.y + 3);
            this.ctx.textAlign = 'left';
        }
        
        this.ctx.restore();
        
        // Draw particles
        this.particles.draw(this.ctx);
        
        // Draw UI
        this.drawUI();
        
        // Draw screen effects
        this.screenEffects.drawFlash();
        this.screenEffects.drawRipple();
        
        // Draw CRT filter for retro effect
        if (this.crtFilter) {
            this.crtFilter.draw(this.ctx);
        }
    }
    
    drawOverlay() {
        const o = this.overlay;
        const s = this.gameState;
        const icon = (type, color) => {
            const cache = this.iconUrls || (this.iconUrls = {});
            const key = type + color;
            if (!cache[key]) cache[key] = ShardsFx.icon(type, 96, color).toDataURL();
            return `<img src="${cache[key]}" alt="">`;
        };
        const hearts = (n) => Array.from({ length: Math.max(3, n) }, (_, i) => `<i class="${i < n ? '' : 'gone'}">${icon('EXTRA_LIFE', '#ff4a6a')}</i>`).join('');
        let html = '';
        if (s === 'menu') {
            const row = Object.entries(this.powerUpTypes).map(([type, d]) => `<div style="--c:${d.color}">${icon(type, d.color)}<b>${d.label}</b></div>`).join('');
            html = `<h1>NEON<br>SHARDS</h1><div class="ns-powers">${row}</div><div class="go-start">${startLabel()}</div>`;
        } else if (s === 'serve') {
            const level = this.serveReason === 'level';
            html = `${level ? `<small>LEVEL ${this.level} · ${(this.layoutName || 'WALL').toUpperCase()}</small><h2>${this.currentTheme.name.toUpperCase()}</h2>` : `<h2 class="lost">BALL LOST</h2><div class="ns-hearts">${hearts(this.lives)}</div>`}
                <div class="go-start">${startLabel('launch')}</div>`;
        } else if (s === 'paused') {
            html = '<h2>PAUSED</h2>';
        } else if (s === 'gameOver') {
            html = `<h2 class="lost">GAME OVER</h2><h3>${Utils.formatScore(this.score)}</h3><div class="go-start">${startLabel('again')}</div>`;
        }
        o.set('screen', html, html ? `ns-screen ${s}` : '');

        const playing = s === 'playing';
        const timed = playing ? [['FIREBALL', this.timedPower.fire, 7000], ['SLOW_BALL', this.timedPower.slow, 8000], ['LASER', this.timedPower.laser, 8000], ['CATCH', this.timedPower.catch, 10000]]
            .filter(([, ms]) => ms > 0)
            .map(([type, ms, max]) => {
                const c = this.powerUpTypes[type].color;
                return `<div style="--c:${c};--k:${Math.round((ms / max) * 50) * 2}%">${icon(type, c)}</div>`;
            }).join('') : '';
        o.set('timers', timed, 'ns-timers');
        const toast = this.powerUpToast && playing && performance.now() < this.powerUpToast.until ? this.powerUpToast : null;
        o.set('toast', toast ? `<span style="color:#${toast.color.toString(16).padStart(6, '0')}">${toast.title}</span>` : '', 'ns-toast');
    }

    updateStatsPanel() {
        const statsPanel = document.getElementById('game-stats-panel');
        if (!statsPanel) return;
        
        const statsContent = statsPanel.querySelector('.stats-content');
        if (!statsContent) return;
        
        statsContent.innerHTML = `
            <div class="stat-item">
                <div class="stat-label">Score</div>
                <div class="stat-value">${Utils.formatScore(this.score)}</div>
            </div>
            <div class="stat-item">
                <div class="stat-label">Lives</div>
                <div class="stat-value">${this.lives}</div>
            </div>
            <div class="stat-item">
                <div class="stat-label">Level</div>
                <div class="stat-value">${this.level}</div>
            </div>
            <div class="stat-item">
                <div class="stat-label">Zone</div>
                <div class="stat-value">${this.currentTheme && this.currentTheme.name ? this.currentTheme.name : 'Space'}</div>
            </div>
        `;
    }
    
    drawUI() {
        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = '20px Courier New';
        this.ctx.fillText(`Score: ${Utils.formatScore(this.score)}`, 20, 30);
        this.ctx.fillText(`Lives: ${this.lives}`, 20, 60);
        this.ctx.fillText(`Level: ${this.level}`, 20, 90);
        
        // Draw game state messages
        if (this.gameState === 'menu') {
            this.ctx.fillStyle = '#00ffff';
            this.ctx.font = '30px Courier New';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('NEON SHARDS', this.width / 2, this.height / 2 - 50);
            this.ctx.font = '16px Courier New';
            this.ctx.fillText('Press SPACE to start', this.width / 2, this.height / 2);
            this.ctx.fillText('Use arrow keys to move', this.width / 2, this.height / 2 + 30);
            this.ctx.textAlign = 'left';
        } else if (this.gameState === 'paused') {
            this.ctx.fillStyle = '#ffff00';
            this.ctx.font = '30px Courier New';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('PAUSED', this.width / 2, this.height / 2);
            this.ctx.font = '16px Courier New';
            this.ctx.fillText('Press P to resume', this.width / 2, this.height / 2 + 40);
            this.ctx.textAlign = 'left';
        } else if (this.gameState === 'serve') {
            this.ctx.fillStyle = '#ffff00';
            this.ctx.font = '30px Courier New';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('BALL LOST!', this.width / 2, this.height / 2 - 50);
            this.ctx.font = '16px Courier New';
            this.ctx.fillText(`Lives remaining: ${this.lives}`, this.width / 2, this.height / 2);
            this.ctx.fillText('Press SPACE for next turn', this.width / 2, this.height / 2 + 30);
            this.ctx.textAlign = 'left';
        } else if (this.gameState === 'gameOver') {
            this.ctx.fillStyle = '#ff0000';
            this.ctx.font = '30px Courier New';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('GAME OVER', this.width / 2, this.height / 2 - 50);
            this.ctx.font = '16px Courier New';
            this.ctx.fillText(`Final Score: ${Utils.formatScore(this.score)}`, this.width / 2, this.height / 2);
            this.ctx.fillText('Press SPACE to restart', this.width / 2, this.height / 2 + 30);
            this.ctx.textAlign = 'left';
        }
    }
    
    gameLoop(deltaTime) {
        this.frameMs = Math.min(50, deltaTime || 16.67);
        this.update(deltaTime);
        this.draw();
        
        if (this.isPreview) {
            requestAnimationFrame(this.gameLoop);
        }
    }
    
    // Cleanup method for proper resource management
    cleanup() {
        // Stop animation loop
        if (this.isPreview) {
            // Canvas 2D mode - cancelAnimationFrame would need the ID
            // For now, just remove listeners
        } else {
            // PixiJS mode
            if (this.graphics && this.graphics.getTicker()) {
                this.graphics.getTicker().remove(this.gameLoop);
            }
            this.overlay?.destroy();
            if (this.graphics) {
                this.graphics.destroy();
            }
        }
        
        // Remove event listeners
        if (this.keydownHandler) {
            document.removeEventListener('keydown', this.keydownHandler);
        }
        if (this.keyupHandler) {
            document.removeEventListener('keyup', this.keyupHandler);
        }
        if (this.pointerDownHandler) this.canvas.removeEventListener('pointerdown', this.pointerDownHandler);
        if (this.pointerMoveHandler) this.canvas.removeEventListener('pointermove', this.pointerMoveHandler);
        if (this.pointerUpHandler) {
            this.canvas.removeEventListener('pointerup', this.pointerUpHandler);
            this.canvas.removeEventListener('pointercancel', this.pointerUpHandler);
        }
        if (this.touchControls) {
            this.touchControls.destroy();
            this.touchControls = null;
        }
    }
}

// Initialize Breakout game when canvas is available
function initBreakout() {
    const canvas = document.getElementById('breakout-preview');
    if (canvas) {
        new BreakoutGame(canvas);
    }
}
