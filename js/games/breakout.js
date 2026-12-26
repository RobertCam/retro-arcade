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
        this.gameAssets = null;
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
            this.paddleSprite = null;
            this.ballSprite = null;
            this.brickSprites = [];
            this.powerUpSprites = [];
            this.ballSprites = [];
            this.backgroundSprite = null;
        }
        
        // Animation arrays
        this.lifeLossAnimations = [];
        this.uiAnimations = [];
        
        // Motion trails for balls
        this.ballTrail = new MotionTrail(15, 0.92);
        this.ballTrails = []; // For multi-balls
        
        // Power-up types
        this.powerUpTypes = {
            MULTI_BALL: { color: '#ff4dff', label: 'MULTI', name: 'Multi Ball', hint: 'Two extra balls' },
            LARGE_PADDLE: { color: '#3dff7a', label: 'WIDE', name: 'Wide Paddle', hint: 'Bigger paddle' },
            EXTRA_LIFE: { color: '#ffd24a', label: 'LIFE', name: 'Extra Life', hint: '+1 life' }
        };
        this.levelBanner = null;
        this.powerUpToast = null;
        this.livesGrantedThisLevel = 0;
        
        // Game state for turn management
        this.waitingForNextTurn = false;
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
        this.gameAssets = new GameAssetHelper(this.spriteManager, 'breakout');

        this.themeManager = new ThemeManager(this.graphics);
        this.currentTheme = null;

        this.initBrickAnimations();
        this.applyTheme();

        if (this.gameAssets) {
            await this.gameAssets.preloadAll();
        }
        await this.initSprites();

        this.updateBrickSprites();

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
            // Update paddle sprite color
            if (this.paddleSprite) {
                this.redrawPaddleSprite();
            }
        }
        
        // Update ball color
        if (this.currentTheme && this.currentTheme.colors.ball) {
            const ballColor = this.currentTheme.colors.ball;
            this.ball.color = '#' + ballColor.toString(16).padStart(6, '0');
            // Update ball sprite color
            if (this.ballSprite) {
                this.ballSprite.clear();
                // Outer glow
                this.ballSprite.beginFill(ballColor, 0.5);
                this.ballSprite.drawCircle(this.ball.radius, this.ball.radius, this.ball.radius + 2);
                this.ballSprite.endFill();
                // Main ball
                this.ballSprite.beginFill(ballColor);
                this.ballSprite.drawCircle(this.ball.radius, this.ball.radius, this.ball.radius);
                this.ballSprite.endFill();
                // Highlight
                this.ballSprite.beginFill(this.lightenColor(ballColor, 0.5), 0.6);
                this.ballSprite.drawCircle(this.ball.radius - 2, this.ball.radius - 2, this.ball.radius * 0.4);
                this.ballSprite.endFill();
            }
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
    
    createProceduralPaddle() {
        const paddleColor = parseInt(this.paddle.color.replace('#', ''), 16);
        const graphics = new PIXI.Graphics();
        graphics.beginFill(paddleColor);
        graphics.drawRoundedRect(0, 0, this.paddle.width, this.paddle.height, 3);
        graphics.endFill();
        graphics.lineStyle(2, this.lightenColor(paddleColor, 0.4), 0.8);
        graphics.drawRoundedRect(0, 0, this.paddle.width, this.paddle.height, 3);
        return graphics;
    }

    createProceduralBall() {
        const ballColor = parseInt(this.ball.color.replace('#', ''), 16);
        const graphics = new PIXI.Graphics();
        graphics.beginFill(ballColor, 0.5);
        graphics.drawCircle(this.ball.radius, this.ball.radius, this.ball.radius + 2);
        graphics.endFill();
        graphics.beginFill(ballColor);
        graphics.drawCircle(this.ball.radius, this.ball.radius, this.ball.radius);
        graphics.endFill();
        graphics.beginFill(this.lightenColor(ballColor, 0.5), 0.6);
        graphics.drawCircle(this.ball.radius - 2, this.ball.radius - 2, this.ball.radius * 0.4);
        graphics.endFill();
        return graphics;
    }

    async initSprites() {
        if (this.isPreview) return;

        this.paddleSprite = await this.gameAssets.loadSprite('paddle', () => this.createProceduralPaddle());
        if (this.paddleSprite) {
            this.paddleSprite.x = this.paddle.x;
            this.paddleSprite.y = this.paddle.y;
            this.graphics.addToLayer(this.paddleSprite, 'foreground');
        }

        this.ballSprite = await this.gameAssets.loadSprite('ball', () => this.createProceduralBall());
        if (this.ballSprite) {
            this.ballSprite.x = this.ball.x - this.ball.radius;
            this.ballSprite.y = this.ball.y - this.ball.radius;
            this.graphics.addToLayer(this.ballSprite, 'foreground');
        }

        this.updateBrickSprites();
    }

    getBallSpeed() {
        return this.baseBallSpeed * (1 + (this.level - 1) * 0.12);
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
    
    createThemedBrick(brick, brickColor, themeName) {
        const brickContainer = new PIXI.Container();
        const w = brick.width;
        const h = brick.height;
        
        switch (themeName) {
            case 'space':
                // Space theme: rounded corners with glow
                const spaceBrick = new PIXI.Graphics();
                // Outer glow
                spaceBrick.beginFill(brickColor, 0.3);
                spaceBrick.drawRoundedRect(-2, -2, w + 4, h + 4, 4);
                spaceBrick.endFill();
                // Main brick
                spaceBrick.beginFill(brickColor);
                spaceBrick.drawRoundedRect(0, 0, w, h, 3);
                spaceBrick.endFill();
                // Highlight
                spaceBrick.beginFill(this.lightenColor(brickColor, 0.4), 0.6);
                spaceBrick.drawRoundedRect(2, 2, w - 4, h / 3, 2);
                spaceBrick.endFill();
                // Border
                spaceBrick.lineStyle(1, this.lightenColor(brickColor, 0.5), 0.8);
                spaceBrick.drawRoundedRect(0, 0, w, h, 3);
                brickContainer.addChild(spaceBrick);
                break;
                
            case 'underwater':
                // Underwater theme: wavy top edge, bubble-like
                const waterBrick = new PIXI.Graphics();
                waterBrick.beginFill(brickColor);
                // Wavy top
                waterBrick.moveTo(0, h * 0.3);
                for (let x = 0; x <= w; x += 5) {
                    const waveY = h * 0.3 + Math.sin(x * 0.3) * 2;
                    waterBrick.lineTo(x, waveY);
                }
                waterBrick.lineTo(w, 0);
                waterBrick.lineTo(0, 0);
                waterBrick.closePath();
                waterBrick.endFill();
                // Rest of brick
                waterBrick.beginFill(brickColor);
                waterBrick.drawRect(0, h * 0.3, w, h * 0.7);
                waterBrick.endFill();
                // Small bubbles
                for (let i = 0; i < 2; i++) {
                    const bx = (i + 1) * w / 3;
                    const by = h / 2 + Math.sin(bx) * 3;
                    waterBrick.beginFill(0xffffff, 0.4);
                    waterBrick.drawCircle(bx, by, 2);
                    waterBrick.endFill();
                }
                // Border
                waterBrick.lineStyle(1, this.lightenColor(brickColor, 0.3), 0.6);
                waterBrick.drawRect(0, 0, w, h);
                brickContainer.addChild(waterBrick);
                break;
                
            case 'jungle':
                // Jungle theme: leaf-like pattern with texture
                const jungleBrick = new PIXI.Graphics();
                jungleBrick.beginFill(brickColor);
                jungleBrick.drawRoundedRect(0, 0, w, h, 2);
                jungleBrick.endFill();
                // Leaf veins
                jungleBrick.lineStyle(1, this.darkenColor(brickColor, 0.2), 0.6);
                jungleBrick.moveTo(w / 2, 0);
                jungleBrick.lineTo(w / 2, h);
                jungleBrick.moveTo(w / 4, h / 2);
                jungleBrick.lineTo(w * 0.75, h / 2);
                // Texture dots
                for (let i = 0; i < 4; i++) {
                    const dx = (i % 2) * w * 0.6 + w * 0.2;
                    const dy = Math.floor(i / 2) * h * 0.6 + h * 0.2;
                    jungleBrick.beginFill(this.darkenColor(brickColor, 0.1), 0.5);
                    jungleBrick.drawCircle(dx, dy, 1.5);
                    jungleBrick.endFill();
                }
                // Highlight
                jungleBrick.beginFill(this.lightenColor(brickColor, 0.3), 0.4);
                jungleBrick.drawRoundedRect(1, 1, w - 2, 4, 1);
                jungleBrick.endFill();
                brickContainer.addChild(jungleBrick);
                break;
                
            case 'volcano':
                // Volcano theme: jagged edges with inner glow
                const volcanoBrick = new PIXI.Graphics();
                // Inner glow (lava)
                volcanoBrick.beginFill(this.lightenColor(brickColor, 0.5), 0.8);
                volcanoBrick.drawRect(2, 2, w - 4, h - 4);
                volcanoBrick.endFill();
                // Main brick
                volcanoBrick.beginFill(brickColor);
                // Jagged top edge
                volcanoBrick.moveTo(0, h);
                volcanoBrick.lineTo(0, Math.random() * 3);
                for (let x = 2; x < w - 2; x += 4) {
                    const jitter = (Math.random() - 0.5) * 3;
                    volcanoBrick.lineTo(x, jitter);
                }
                volcanoBrick.lineTo(w, Math.random() * 3);
                volcanoBrick.lineTo(w, h);
                volcanoBrick.closePath();
                volcanoBrick.endFill();
                // Hot spots
                for (let i = 0; i < 3; i++) {
                    const hx = Math.random() * w;
                    const hy = Math.random() * h;
                    volcanoBrick.beginFill(0xffff00, 0.6);
                    volcanoBrick.drawCircle(hx, hy, 2);
                    volcanoBrick.endFill();
                }
                // Border
                volcanoBrick.lineStyle(1, this.lightenColor(brickColor, 0.4), 0.9);
                volcanoBrick.drawRect(0, 0, w, h);
                brickContainer.addChild(volcanoBrick);
                break;
                
            case 'neon':
                // Neon theme: sharp edges with strong glow
                const neonBrick = new PIXI.Graphics();
                // Outer glow layers
                neonBrick.beginFill(brickColor, 0.4);
                neonBrick.drawRect(-3, -3, w + 6, h + 6);
                neonBrick.endFill();
                neonBrick.beginFill(brickColor, 0.6);
                neonBrick.drawRect(-1, -1, w + 2, h + 2);
                neonBrick.endFill();
                // Main brick
                neonBrick.beginFill(brickColor);
                neonBrick.drawRect(0, 0, w, h);
                neonBrick.endFill();
                // Inner highlight
                neonBrick.beginFill(this.lightenColor(brickColor, 0.6), 0.8);
                neonBrick.drawRect(1, 1, w - 2, 3);
                neonBrick.endFill();
                // Corner accents
                neonBrick.lineStyle(2, this.lightenColor(brickColor, 0.8), 1);
                neonBrick.moveTo(0, 0);
                neonBrick.lineTo(6, 0);
                neonBrick.lineTo(0, 6);
                neonBrick.moveTo(w, 0);
                neonBrick.lineTo(w - 6, 0);
                neonBrick.lineTo(w, 6);
                brickContainer.addChild(neonBrick);
                break;
                
            case 'desert':
                // Desert theme: rounded with sand texture
                const desertBrick = new PIXI.Graphics();
                desertBrick.beginFill(brickColor);
                desertBrick.drawRoundedRect(0, 0, w, h, 4);
                desertBrick.endFill();
                // Sand texture (small dots)
                for (let i = 0; i < 8; i++) {
                    const sx = Math.random() * w;
                    const sy = Math.random() * h;
                    const grainColor = Math.random() > 0.5 ? this.lightenColor(brickColor, 0.2) : this.darkenColor(brickColor, 0.1);
                    desertBrick.beginFill(grainColor, 0.5);
                    desertBrick.drawCircle(sx, sy, 1);
                    desertBrick.endFill();
                }
                // Highlight
                desertBrick.beginFill(this.lightenColor(brickColor, 0.3), 0.5);
                desertBrick.drawRoundedRect(1, 1, w - 2, 4, 2);
                desertBrick.endFill();
                // Border
                desertBrick.lineStyle(1, this.lightenColor(brickColor, 0.2), 0.7);
                desertBrick.drawRoundedRect(0, 0, w, h, 4);
                brickContainer.addChild(desertBrick);
                break;
                
            default:
                // Default: enhanced rectangle with border/glow
                const mainRect = this.spriteManager.createRect(w, h, brickColor);
                const border = new PIXI.Graphics();
                border.lineStyle(2, this.lightenColor(brickColor, 0.3), 0.8);
                border.drawRect(0, 0, w, h);
                border.endFill();
                const highlight = new PIXI.Graphics();
                highlight.beginFill(this.lightenColor(brickColor, 0.2), 0.5);
                highlight.drawRect(2, 2, w - 4, 5);
                highlight.endFill();
                brickContainer.addChild(mainRect);
                brickContainer.addChild(border);
                brickContainer.addChild(highlight);
                break;
        }
        
        return brickContainer;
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

        indicator.beginFill(color, 0.55);
        indicator.drawRoundedRect(-3, -3, width + 6, height + 6, 4);
        indicator.endFill();
        indicator.lineStyle(2, color, 1);
        indicator.drawRoundedRect(2, 2, width - 4, height - 4, 3);

        const badge = new PIXI.Text(powerUp.label, new PIXI.TextStyle({
            fontFamily: 'Courier New',
            fontSize: 9,
            fill: 0xffffff,
            fontWeight: 'bold',
            stroke: 0x000000,
            strokeThickness: 3
        }));
        badge.anchor.set(0.5);
        badge.x = width / 2;
        badge.y = height / 2;
        brickContainer.addChild(badge);
        
        // Add animation data for pulsing effect
        indicator.userData = {
            pulsePhase: Math.random() * Math.PI * 2,
            pulseSpeed: 0.1
        };
        
        brickContainer.addChildAt(indicator, 0); // Add at bottom so it's behind the brick
        
        // Store reference for animation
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
            // Don't handle input if modals are open
            const nameEntryModal = document.getElementById('name-entry-modal');
            if (nameEntryModal && nameEntryModal.classList.contains('active')) {
                return;
            }
            
            // Only handle input if this is the active game
            const activeCanvas = document.getElementById('game-canvas');
            if (activeCanvas && activeCanvas !== this.canvas) return;
            
            this.keys[e.code] = true;
            
            if (e.code === 'Space') {
                if (this.gameState === 'menu') {
                    this.startGame();
                } else if (this.gameState === 'gameOver') {
                    this.startGame();
                } else if (this.waitingForNextTurn) {
                    this.startNextTurn();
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
        this.gameState = 'playing';
        this.score = 0;
        this.lives = 3;
        this.level = 1;
        this.paddlePowerUpActive = false;
        this.waitingForNextTurn = false;
        this.hasProcessedBallLoss = false;
        this.paddle.width = this.paddle.baseWidth;
        this.paddle.x = this.width / 2 - this.paddle.width / 2;
        this.balls = [];
        this.powerUps = [];
        this.levelBanner = null;
        this.powerUpToast = null;
        this.applyPace();
        this.generateBackgroundPattern();
        this.applyTheme();
        this.resetBall();
        this.createLevel();
        this.showLevelBanner();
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
    
    resetBall() {
        this.ball.x = this.width / 2;
        this.ball.y = this.height / 2;
        const speed = this.getBallSpeed();
        this.ball.vx = speed * 0.55;
        this.ball.vy = -speed * 0.835;
        
        // Random direction
        if (Math.random() < 0.5) {
            this.ball.vx = -this.ball.vx;
        }
    }
    
    startNextTurn() {
        this.waitingForNextTurn = false;
        this.hasProcessedBallLoss = false; // Reset flag for new turn
        
        // Reset paddle power-up effect with tweening
        if (this.paddlePowerUpActive) {
            this.paddlePowerUpActive = false;
            const oldWidth = this.paddle.width;
            const centerX = this.paddle.x + oldWidth / 2;
            
            const tween = new Tween(this.paddle, 300, Easing.easeInQuad);
            tween.from({ width: oldWidth });
            tween.to({ width: this.paddle.baseWidth });
            tween.onUpdate = () => {
                this.paddle.x = centerX - this.paddle.width / 2;
                if (!this.isPreview && this.paddleSprite) this.redrawPaddleSprite();
            };
            this.tweenManager.add(tween);
            tween.start();
        }
        
        // Clear ball trails
        this.ballTrail.clear();
        this.ballTrails.forEach(trail => trail.clear());
        this.ballTrails = [];
        
        // Now reset ball and start moving
        this.resetBall();
        this.gameState = 'playing';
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
        
        // Update life loss animations
        if (this.lifeLossAnimations) {
            this.lifeLossAnimations = this.lifeLossAnimations.filter(anim => {
                return anim.update(deltaTime);
            });
        }
        
        // Update UI animations (like life lost message)
        if (this.uiAnimations) {
            this.uiAnimations = this.uiAnimations.filter(anim => {
                return anim.update(deltaTime);
            });
        }
        
        // Check for game over condition (lives exhausted)
        if (this.gameState === 'playing' && this.lives <= 0) {
            this.gameOver();
        }
        
        if (this.gameState !== 'playing') {
            // Still update animations even when paused/waiting
            // But don't update game logic (ball, paddle, collisions)
            return;
        }
        
        // Update paddle
        if (this.keys['ArrowLeft'] && this.paddle.x > 0) {
            this.paddle.x -= this.paddle.speed * frame;
        }
        if (this.keys['ArrowRight'] && this.paddle.x < this.width - this.paddle.width) {
            this.paddle.x += this.paddle.speed * frame;
        }
        
        // Update ball
        this.ball.x += this.ball.vx * frame;
        this.ball.y += this.ball.vy * frame;
        
        // Add point to motion trail
        this.ballTrail.addPoint(this.ball.x, this.ball.y, this.ball.color, 4);
        
        // Ball collision with walls
        if (this.ball.x - this.ball.radius <= 0 || this.ball.x + this.ball.radius >= this.width) {
            this.ball.vx = -this.ball.vx;
            if (this.screenEffects && typeof this.screenEffects.shake === 'function') {
                this.screenEffects.shake(3, 5);
            }
        }
        
        if (this.ball.y - this.ball.radius <= 0) {
            this.ball.vy = -this.ball.vy;
            if (this.screenEffects && typeof this.screenEffects.shake === 'function') {
                this.screenEffects.shake(3, 5);
            }
        }
        
        // Ball collision with paddle
        if (this.ball.y + this.ball.radius >= this.paddle.y &&
            this.ball.x >= this.paddle.x &&
            this.ball.x <= this.paddle.x + this.paddle.width &&
            this.ball.vy > 0) {
            
            const hitPos = (this.ball.x - (this.paddle.x + this.paddle.width / 2)) / (this.paddle.width / 2);
            this.applyPaddleBounce(this.ball, hitPos);
            
            this.ball.y = this.paddle.y - this.ball.radius;
            
            if (typeof audioManager !== 'undefined') audioManager.playGameSfx('breakout', 'hit');
            
            if (this.screenEffects && typeof this.screenEffects.shake === 'function') {
                this.screenEffects.shake(5, 8);
            }
        }
        
        // Ball collision with bricks (improved collision detection)
        for (let i = this.bricks.length - 1; i >= 0; i--) {
            const brick = this.bricks[i];
            if (brick.destroyed) continue;
            
            // More precise collision detection
            const ballLeft = this.ball.x - this.ball.radius;
            const ballRight = this.ball.x + this.ball.radius;
            const ballTop = this.ball.y - this.ball.radius;
            const ballBottom = this.ball.y + this.ball.radius;
            
            const brickLeft = brick.x;
            const brickRight = brick.x + brick.width;
            const brickTop = brick.y;
            const brickBottom = brick.y + brick.height;
            
            // Check if ball is overlapping with brick
            if (ballRight > brickLeft && ballLeft < brickRight && 
                ballBottom > brickTop && ballTop < brickBottom) {
                
                brick.destroyed = true;
                this.score += 10;
                if (typeof audioManager !== 'undefined') audioManager.playGameSfx('breakout', 'break');

                // Animate brick breaking if using PixiJS
                if (brick.sprite && !this.isPreview) {
                    this.animateBrickBreak(brick);
                }
                
                // Enhanced particle effect with sparks (Canvas 2D only)
                if (this.isPreview && this.particles) {
                    this.particles.explode(brick.x + brick.width / 2, brick.y + brick.height / 2, 8, brick.color);
                    this.particles.sparkBurst(brick.x + brick.width / 2, brick.y + brick.height / 2, 6, brick.color);
                }
                
        // Screen shake effect
        if (this.screenEffects && typeof this.screenEffects.shake === 'function') {
            this.screenEffects.shake(4, 6);
        }
                
                // Determine which side was hit for proper bounce
                const ballCenterX = this.ball.x;
                const ballCenterY = this.ball.y;
                const brickCenterX = brick.x + brick.width / 2;
                const brickCenterY = brick.y + brick.height / 2;
                
                const dx = ballCenterX - brickCenterX;
                const dy = ballCenterY - brickCenterY;
                
                // More precise collision response
                const overlapX = Math.min(ballRight - brickLeft, brickRight - ballLeft);
                const overlapY = Math.min(ballBottom - brickTop, brickBottom - ballTop);
                
                if (overlapX < overlapY) {
                    // Hit from left or right
                    this.ball.vx = -this.ball.vx;
                    // Adjust position to prevent sticking
                    if (dx > 0) {
                        this.ball.x = brickRight + this.ball.radius;
                    } else {
                        this.ball.x = brickLeft - this.ball.radius;
                    }
                } else {
                    // Hit from top or bottom
                    this.ball.vy = -this.ball.vy;
                    // Adjust position to prevent sticking
                    if (dy > 0) {
                        this.ball.y = brickBottom + this.ball.radius;
                    } else {
                        this.ball.y = brickTop - this.ball.radius;
                    }
                }
                
                    if (this.screenEffects && typeof this.screenEffects.shake === 'function') {
                        this.screenEffects.shake(4, 6);
                    }
                
                    // Hide brick sprite if using PixiJS
                    if (brick.sprite && !this.isPreview) {
                        brick.sprite.visible = false;
                    }
                
                // Drop power-up if this brick was marked to have one
                if (brick.hasPowerUp) {
                    this.dropPowerUp(brick.x + brick.width / 2, brick.y + brick.height / 2, brick.powerUpType);
                }
                
                break; // Only hit one brick per frame
            }
        }
        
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
            ball.x += ball.vx * frame;
            ball.y += ball.vy * frame;
            
            // Ensure trail exists for each ball
            if (!ball.trail) {
                ball.trail = new MotionTrail(12, 0.90);
                this.ballTrails.push(ball.trail);
            }
            ball.trail.addPoint(ball.x, ball.y, ball.color, 3);
            
            // Wall collisions
            if (ball.x - ball.radius <= 0 || ball.x + ball.radius >= this.width) {
                ball.vx = -ball.vx;
            }
            if (ball.y - ball.radius <= 0) {
                ball.vy = -ball.vy;
            }
            
            // Paddle collision
            if (ball.y + ball.radius >= this.paddle.y &&
                ball.x >= this.paddle.x &&
                ball.x <= this.paddle.x + this.paddle.width &&
                ball.vy > 0) {
                
                const hitPos = (ball.x - (this.paddle.x + this.paddle.width / 2)) / (this.paddle.width / 2);
                
                // Set new velocities based on hit position
                this.applyPaddleBounce(ball, hitPos);
                
                ball.y = this.paddle.y - ball.radius;
            }
            
            // Brick collision for additional balls
            for (let j = this.bricks.length - 1; j >= 0; j--) {
                const brick = this.bricks[j];
                if (brick.destroyed) continue;
                
                // Same collision detection as main ball
                const ballLeft = ball.x - ball.radius;
                const ballRight = ball.x + ball.radius;
                const ballTop = ball.y - ball.radius;
                const ballBottom = ball.y + ball.radius;
                
                const brickLeft = brick.x;
                const brickRight = brick.x + brick.width;
                const brickTop = brick.y;
                const brickBottom = brick.y + brick.height;
                
                if (ballRight > brickLeft && ballLeft < brickRight && 
                    ballBottom > brickTop && ballTop < brickBottom) {
                    
                    brick.destroyed = true;
                    this.score += 10;
                    
                    // Animate brick breaking if using PixiJS
                    if (brick.sprite && !this.isPreview) {
                        this.animateBrickBreak(brick);
                    }
                    
                    // Enhanced particle effect with sparks (Canvas 2D only)
                    if (this.isPreview && this.particles) {
                        this.particles.explode(brick.x + brick.width / 2, brick.y + brick.height / 2, 8, brick.color);
                        this.particles.sparkBurst(brick.x + brick.width / 2, brick.y + brick.height / 2, 6, brick.color);
                    }
                    
                    // Ripple effect
                    if (this.screenEffects && typeof this.screenEffects.ripple === 'function') {
                        this.screenEffects.ripple(brick.x + brick.width / 2, brick.y + brick.height / 2, 150);
                    }
                    
                    // Screen shake effect
                    if (this.screenEffects && typeof this.screenEffects.shake === 'function') {
                        this.screenEffects.shake(4, 6);
                    }
                    
                    // Collision response
                    const ballCenterX = ball.x;
                    const ballCenterY = ball.y;
                    const brickCenterX = brick.x + brick.width / 2;
                    const brickCenterY = brick.y + brick.height / 2;
                    
                    const dx = ballCenterX - brickCenterX;
                    const dy = ballCenterY - brickCenterY;
                    
                    const overlapX = Math.min(ballRight - brickLeft, brickRight - ballLeft);
                    const overlapY = Math.min(ballBottom - brickTop, brickBottom - ballTop);
                    
                    if (overlapX < overlapY) {
                        ball.vx = -ball.vx;
                        if (dx > 0) {
                            ball.x = brickRight + ball.radius;
                        } else {
                            ball.x = brickLeft - ball.radius;
                        }
                    } else {
                        ball.vy = -ball.vy;
                        if (dy > 0) {
                            ball.y = brickBottom + ball.radius;
                        } else {
                            ball.y = brickTop - ball.radius;
                        }
                    }
                    
                    // Drop power-up if this brick was marked to have one
                    if (brick.hasPowerUp) {
                        this.dropPowerUp(brick.x + brick.width / 2, brick.y + brick.height / 2, brick.powerUpType);
                    }
                    
                    break; // Only hit one brick per frame
                }
            }
            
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
        if (this.ball.y > this.height && this.gameState === 'playing' && !this.hasProcessedBallLoss && this.balls.length > 0) {
            this.promoteExtraBall();
        }

        // Check if main ball fell off screen (don't process if game is over or already processed)
        if (this.ball.y > this.height && this.gameState === 'playing' && !this.hasProcessedBallLoss) {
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
            
            // Lose a life - with enhanced visual feedback
            this.lives--;
            // Enhanced visual feedback for life loss
            if (this.screenEffects) {
                if (typeof this.screenEffects.flash === 'function') {
                    this.screenEffects.flash(0xff0000, 20, 0.5); // Red flash, longer duration, more intense
                }
                if (typeof this.screenEffects.shake === 'function') {
                    this.screenEffects.shake(10, 20); // Stronger shake
                }
            }
            
            // Create particle explosion at ball position (PixiJS mode)
            if (!this.isPreview) {
                this.createLifeLossEffect(this.ball.x, this.ball.y);
            }
            
            this.levelBanner = null;
            this.showLifeLostMessage();
            
            if (this.lives <= 0) {
                this.gameOver();
            } else {
                // Wait for next turn - don't reset ball yet, wait for space press
                this.waitingForNextTurn = true;
                this.gameState = 'waiting'; // Pause game until space is pressed
                // Reset ball position but don't set velocity yet
                this.ball.x = this.width / 2;
                this.ball.y = this.height / 2;
                this.ball.vx = 0;
                this.ball.vy = 0;
            }
        }
        
        // Check if all bricks destroyed (don't level up if game is over)
        if (this.gameState === 'playing' && this.bricks.every(brick => brick.destroyed)) {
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
        
        // Update sprite positions (PixiJS mode)
        if (!this.isPreview) {
            this.updateSpritePositions();
            
            // Update theme effects (animated backgrounds)
            if (this.themeManager && this.currentTheme) {
                this.themeManager.update(this.currentTheme);
            }
            
            // Update NES effects (screen shake, flash, CRT filter)
            if (this.nesEffects && typeof this.nesEffects.update === 'function') {
                this.nesEffects.update();
            }
        }
    }
    
    // Redraw paddle sprite when width changes
    redrawPaddleSprite() {
        if (this.isPreview || !this.paddleSprite) return;
        
        const paddleColor = parseInt(this.paddle.color.replace('#', ''), 16);
        this.paddleSprite.clear();
        
        // Main paddle
        this.paddleSprite.beginFill(paddleColor);
        this.paddleSprite.drawRoundedRect(0, 0, this.paddle.width, this.paddle.height, 3);
        this.paddleSprite.endFill();
        
        // Add glow effect
        this.paddleSprite.lineStyle(2, this.lightenColor(paddleColor, 0.4), 0.8);
        this.paddleSprite.drawRoundedRect(0, 0, this.paddle.width, this.paddle.height, 3);
    }
    
    // Update PixiJS sprite positions
    updateSpritePositions() {
        if (this.isPreview) return;
        
        // Update paddle sprite - redraw if width changed
        if (this.paddleSprite) {
            // Store old width to detect changes
            if (!this.paddleSprite._lastWidth) {
                this.paddleSprite._lastWidth = this.paddle.width;
            }
            
            if (Math.abs(this.paddleSprite._lastWidth - this.paddle.width) > 0.1) {
                this.redrawPaddleSprite();
                this.paddleSprite._lastWidth = this.paddle.width;
            }
            
            this.paddleSprite.x = this.paddle.x;
            this.paddleSprite.y = this.paddle.y;
        }
        
        // Update ball sprite
        if (this.ballSprite) {
            this.ballSprite.x = this.ball.x - this.ball.radius;
            this.ballSprite.y = this.ball.y - this.ball.radius;
        }
        
        // Update brick visibility and power-up indicators
        for (let i = 0; i < this.bricks.length; i++) {
            const brick = this.bricks[i];
            if (brick.sprite) {
                brick.sprite.visible = !brick.destroyed;
                
                // Animate power-up indicator (pulsing glow)
                if (brick.sprite.powerUpIndicator && !brick.destroyed) {
                    const indicator = brick.sprite.powerUpIndicator;
                    if (indicator.userData) {
                        indicator.userData.pulsePhase += indicator.userData.pulseSpeed;
                        const pulseAmount = (Math.sin(indicator.userData.pulsePhase) + 1) / 2; // 0 to 1
                        indicator.alpha = 0.4 + pulseAmount * 0.4; // Pulse between 0.4 and 0.8
                        indicator.scale.x = 1 + pulseAmount * 0.1; // Slight scale pulse
                        indicator.scale.y = 1 + pulseAmount * 0.1;
                    }
                }
            }
        }
        
        // Update power-up sprites
        this.updatePowerUpSprites();
        
        // Update multi-ball sprites
        this.updateMultiBallSprites();
    }
    
    // Update or create multi-ball sprites
    updateMultiBallSprites() {
        if (this.isPreview || !this.graphics || !this.spriteManager) return;
        
        // Remove old ball sprites that no longer exist
        if (this.ballSprites) {
            this.ballSprites = this.ballSprites.filter(sprite => {
                const stillExists = this.balls.some(ball => ball.sprite === sprite);
                if (!stillExists) {
                    this.graphics.remove(sprite);
                }
                return stillExists;
            });
        } else {
            this.ballSprites = [];
        }
        
        // Create sprites for new multi-balls
        for (let ball of this.balls) {
            if (!ball.sprite) {
                const ballColor = parseInt(ball.color.replace('#', ''), 16);
                const ballSprite = new PIXI.Graphics();
                
                // Outer glow
                ballSprite.beginFill(ballColor, 0.5);
                ballSprite.drawCircle(ball.radius, ball.radius, ball.radius + 2);
                ballSprite.endFill();
                
                // Main ball
                ballSprite.beginFill(ballColor);
                ballSprite.drawCircle(ball.radius, ball.radius, ball.radius);
                ballSprite.endFill();
                
                // Highlight
                ballSprite.beginFill(this.lightenColor(ballColor, 0.5), 0.6);
                ballSprite.drawCircle(ball.radius - 2, ball.radius - 2, ball.radius * 0.4);
                ballSprite.endFill();
                
                ballSprite.x = ball.x - ball.radius;
                ballSprite.y = ball.y - ball.radius;
                
                this.graphics.addToLayer(ballSprite, 'foreground');
                this.ballSprites.push(ballSprite);
                ball.sprite = ballSprite;
            }
            
            // Update ball sprite position
            if (ball.sprite) {
                ball.sprite.x = ball.x - ball.radius;
                ball.sprite.y = ball.y - ball.radius;
            }
        }
    }
    
    drawPowerUpIcon(graphics, type, cx, cy) {
        graphics.beginFill(0x101018, 1);
        if (type === 'MULTI_BALL') {
            graphics.drawCircle(cx - 5, cy + 2, 3.2);
            graphics.drawCircle(cx + 5, cy + 2, 3.2);
            graphics.drawCircle(cx, cy - 3.5, 3.2);
        } else if (type === 'LARGE_PADDLE') {
            graphics.drawRoundedRect(cx - 9, cy - 2.5, 18, 5, 2);
        } else {
            graphics.drawCircle(cx - 3.2, cy - 2, 3.4);
            graphics.drawCircle(cx + 3.2, cy - 2, 3.4);
            graphics.moveTo(cx - 6.4, cy - 1);
            graphics.lineTo(cx, cy + 6.2);
            graphics.lineTo(cx + 6.4, cy - 1);
            graphics.closePath();
        }
        graphics.endFill();
    }

    createPowerUpSprite(powerUp) {
        const color = parseInt(powerUp.color.replace('#', ''), 16);
        const w = powerUp.width;
        const h = powerUp.height;
        const container = new PIXI.Container();

        const glow = new PIXI.Graphics();
        glow.beginFill(color, 0.32);
        glow.drawRoundedRect(-5, -5, w + 10, h + 10, 12);
        glow.endFill();
        container.addChild(glow);

        const body = new PIXI.Graphics();
        body.beginFill(color, 1);
        body.drawRoundedRect(0, 0, w, h, 9);
        body.endFill();
        body.beginFill(0xffffff, 0.28);
        body.drawRoundedRect(3, 2, w - 6, 7, 4);
        body.endFill();
        body.lineStyle(2, 0xffffff, 0.9);
        body.drawRoundedRect(1, 1, w - 2, h - 2, 8);
        container.addChild(body);

        const icon = new PIXI.Graphics();
        this.drawPowerUpIcon(icon, powerUp.type, 14, h / 2);
        container.addChild(icon);

        const label = new PIXI.Text(powerUp.label, new PIXI.TextStyle({
            fontFamily: 'Courier New',
            fontSize: 12,
            fill: 0x101018,
            fontWeight: 'bold'
        }));
        label.anchor.set(0, 0.5);
        label.x = 28;
        label.y = h / 2 + 1;
        container.addChild(label);

        container.userData = {
            floatOffset: Math.random() * Math.PI * 2,
            floatSpeed: 0.08
        };
        return container;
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
    
    // Create visual effect when life is lost
    createLifeLossEffect(x, y) {
        if (!this.graphics) return;
        
        const particleCount = 15;
        const particles = [];
        
        for (let i = 0; i < particleCount; i++) {
            const angle = (Math.PI * 2 * i) / particleCount;
            const speed = 3 + Math.random() * 4;
            const size = 4 + Math.random() * 6;
            
            const particle = new PIXI.Graphics();
            particle.beginFill(0xff0000);
            particle.drawCircle(0, 0, size);
            particle.endFill();
            particle.x = x;
            particle.y = y;
            particle.alpha = 1;
            
            particle.userData = {
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 1.0,
                decay: 0.015 + Math.random() * 0.015
            };
            
            this.graphics.addToLayer(particle, 'foreground');
            particles.push(particle);
        }
        
        // Animate particles
        const animation = {
            particles: particles,
            duration: 800,
            elapsed: 0,
            update: (deltaTime) => {
                this.elapsed += deltaTime;
                
                particles.forEach(particle => {
                    if (particle.userData) {
                        particle.x += particle.userData.vx;
                        particle.y += particle.userData.vy;
                        particle.userData.vy += 0.15; // Gravity
                        particle.alpha -= particle.userData.decay;
                        
                        if (particle.alpha <= 0) {
                            particle.visible = false;
                        }
                    }
                });
                
                // Remove dead particles
                return particles.filter(p => p.alpha > 0).length > 0;
            },
            cleanup: () => {
                particles.forEach(p => {
                    if (p.parent) {
                        p.parent.removeChild(p);
                    }
                });
            }
        };
        
        // Store animation for update loop
        if (!this.lifeLossAnimations) {
            this.lifeLossAnimations = [];
        }
        this.lifeLossAnimations.push(animation);
        
        // Cleanup after duration
        setTimeout(() => {
            animation.cleanup();
            const index = this.lifeLossAnimations.indexOf(animation);
            if (index > -1) {
                this.lifeLossAnimations.splice(index, 1);
            }
        }, animation.duration);
    }
    
    // Create glow effect for power-up activation (PixiJS)
    createPowerUpGlowEffect(x, y, color) {
        if (!this.graphics) return;
        
        const particleCount = 20;
        const particles = [];
        
        for (let i = 0; i < particleCount; i++) {
            const angle = (Math.PI * 2 * i) / particleCount + (Math.random() * 0.5);
            const speed = 2 + Math.random() * 3;
            const size = 3 + Math.random() * 5;
            
            const particle = new PIXI.Graphics();
            particle.beginFill(color, 0.8);
            particle.drawCircle(0, 0, size);
            particle.endFill();
            particle.x = x;
            particle.y = y;
            particle.alpha = 1;
            
            particle.userData = {
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                decay: 0.02 + Math.random() * 0.02
            };
            
            this.graphics.addToLayer(particle, 'foreground');
            particles.push(particle);
        }
        
        // Animate particles
        const animation = {
            particles: particles,
            duration: 600,
            elapsed: 0,
            update: (deltaTime) => {
                this.elapsed += deltaTime;
                
                particles.forEach(particle => {
                    if (particle.userData) {
                        particle.x += particle.userData.vx;
                        particle.y += particle.userData.vy;
                        particle.userData.vx *= 0.98; // Friction
                        particle.userData.vy *= 0.98;
                        particle.alpha -= particle.userData.decay;
                        
                        if (particle.alpha <= 0) {
                            particle.visible = false;
                        }
                    }
                });
                
                // Continue if any particles are visible
                return particles.filter(p => p.alpha > 0).length > 0;
            },
            cleanup: () => {
                particles.forEach(p => {
                    if (p.parent) {
                        p.parent.removeChild(p);
                    }
                });
            }
        };
        
        // Store animation for update loop
        if (!this.lifeLossAnimations) {
            this.lifeLossAnimations = [];
        }
        this.lifeLossAnimations.push(animation);
        
        // Cleanup after duration
        setTimeout(() => {
            animation.cleanup();
            const index = this.lifeLossAnimations.indexOf(animation);
            if (index > -1) {
                this.lifeLossAnimations.splice(index, 1);
            }
        }, animation.duration);
    }
    
    // Show "LIFE LOST" message
    showLifeLostMessage() {
        if (this.isPreview || !this.graphics) return;
        
        const uiLayer = this.graphics.getLayer('ui');
        if (!uiLayer) return;
        
        const messageStyle = new PIXI.TextStyle({
            fontFamily: 'Courier New',
            fontSize: 36,
            fill: 0xff0000,
            fontWeight: 'bold',
            stroke: 0xffffff,
            strokeThickness: 4,
            dropShadow: true,
            dropShadowColor: 0x000000,
            dropShadowBlur: 10,
            dropShadowAngle: Math.PI / 4,
            dropShadowDistance: 5
        });
        
        const message = new PIXI.Text('LIFE LOST!', messageStyle);
        message.x = this.width / 2;
        message.y = this.height / 2;
        message.anchor.set(0.5);
        message.alpha = 0;
        uiLayer.addChild(message);
        
        // Fade in and out animation
        let elapsed = 0;
        const duration = 1500;
        const fadeIn = 200;
        const fadeOut = 300;
        
        const animateMessage = (deltaTime) => {
            elapsed += deltaTime;
            
            if (elapsed < fadeIn) {
                message.alpha = elapsed / fadeIn;
            } else if (elapsed < duration - fadeOut) {
                message.alpha = 1;
            } else if (elapsed < duration) {
                message.alpha = 1 - (elapsed - (duration - fadeOut)) / fadeOut;
            } else {
                message.alpha = 0;
                uiLayer.removeChild(message);
                return false; // Animation complete
            }
            return true; // Continue animation
        };
        
        // Store animation for update loop
        if (!this.uiAnimations) {
            this.uiAnimations = [];
        }
        this.uiAnimations.push({ update: animateMessage, message: message });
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
        this.createLevel();
        this.resetBall();
        this.showLevelBanner();
        
        // Update brick sprites for new level
        if (!this.isPreview) {
            this.updateBrickSprites();
            this.drawBackgroundPixi();
        }
    }

    showLevelBanner() {
        const themeName = this.currentTheme && this.currentTheme.name ? this.currentTheme.name : 'Shards';
        this.levelBanner = {
            title: `LEVEL ${this.level}`,
            subtitle: themeName.toUpperCase(),
            until: performance.now() + 1900
        };
    }
    
    createLevel() {
        this.bricks = [];
        const brickWidth = 80;
        const brickHeight = 20;
        const brickPadding = 5;
        const rows = 5 + Math.floor(this.level / 2); // More rows as level increases
        const cols = Math.floor(this.width / (brickWidth + brickPadding));
        
        const startX = (this.width - (cols * (brickWidth + brickPadding) - brickPadding)) / 2;
        
        // Get colors from theme or use defaults
        let brickColors;
        if (this.currentTheme && this.currentTheme.colors.bricks) {
            brickColors = this.currentTheme.colors.bricks;
        } else {
            brickColors = [0xff0000, 0xff8800, 0xffff00, 0x00ff00, 0x0088ff, 0x8800ff];
        }
        
        // A few marked bricks drop capsules. Extra lives stay rare.
        this.livesGrantedThisLevel = 0;
        const totalBricks = rows * cols;
        const powerUpBrickCount = Math.min(4, Math.max(2, Math.floor(totalBricks * 0.08)));
        const powerUpBrickIndices = new Set();
        
        while (powerUpBrickIndices.size < powerUpBrickCount) {
            const randomIndex = Math.floor(Math.random() * totalBricks);
            powerUpBrickIndices.add(randomIndex);
        }

        const powerUpTypesByIndex = new Map();
        let assignedLife = false;
        let powerUpOrder = 0;
        for (const index of powerUpBrickIndices) {
            let type = powerUpOrder % 2 === 0 ? 'MULTI_BALL' : 'LARGE_PADDLE';
            if (!assignedLife && this.level >= 2 && this.lives < 5 && powerUpOrder === powerUpBrickCount - 1 && Math.random() < 0.28) {
                type = 'EXTRA_LIFE';
                assignedLife = true;
            }
            powerUpTypesByIndex.set(index, type);
            powerUpOrder++;
        }
        
        let brickIndex = 0;
        // Start bricks below the stats panel at top (panel is 50px + 10px margin + 10px padding = 70px)
        const startY = 70;
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const x = startX + col * (brickWidth + brickPadding);
                const y = startY + row * (brickHeight + brickPadding);
                
                // Use theme colors
                const colorInt = brickColors[row % brickColors.length];
                const color = '#' + colorInt.toString(16).padStart(6, '0');
                
                // Check if this brick will drop a power-up
                const hasPowerUp = powerUpBrickIndices.has(brickIndex);
                
                this.bricks.push({
                    x: x,
                    y: y,
                    width: brickWidth,
                    height: brickHeight,
                    color: color,
                    colorInt: colorInt,
                    destroyed: false,
                    hasPowerUp: hasPowerUp,
                    powerUpType: hasPowerUp ? powerUpTypesByIndex.get(brickIndex) : null,
                    sprite: null
                });
                
                brickIndex++;
            }
        }
        
        // Update sprites if using PixiJS
        if (!this.isPreview) {
            this.updateBrickSprites();
        }
    }
    
    gameOver() {
        this.gameState = 'gameOver';
        if (typeof audioManager !== 'undefined') audioManager.playSfx('gameOver');
        this.waitingForNextTurn = false; // Clear waiting state to prevent confusion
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
    }

    showPowerUpToast(type) {
        const data = this.powerUpTypes[type];
        if (!data) return;
        this.powerUpToast = {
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
                    this.createPowerUpGlowEffect(this.ball.x, this.ball.y, 0xff4dff);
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
                        color: '#ff4dff'
                    };
                    this.balls.push(newBall);
                }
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
                    if (!this.isPreview && this.paddleSprite) {
                        this.redrawPaddleSprite();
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
        
        // For main game, PixiJS handles rendering automatically via ticker
        // Just update sprite positions (already done in update)
        this.drawBackgroundPixi();
        this.drawUIPixi();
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
                this.ctx.fillStyle = brick.color;
                this.ctx.fillRect(brick.x, brick.y, brick.width, brick.height);
                
                // Add glow effect
                this.ctx.shadowColor = brick.color;
                this.ctx.shadowBlur = 10;
                this.ctx.fillRect(brick.x, brick.y, brick.width, brick.height);
                this.ctx.shadowBlur = 0;
            }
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
        
        // Draw additional balls (multi-ball power-up) with trails
        for (let i = 0; i < this.balls.length; i++) {
            const ball = this.balls[i];
            if (ball.trail) {
                ball.trail.draw(this.ctx);
            }
            
            this.ctx.fillStyle = ball.color;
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
    
    // Draw background using PixiJS
    drawBackgroundPixi() {
        if (this.isPreview || !this.graphics) return;
        
        // Theme system handles backgrounds - ensure theme background is created
        // Themes are applied via themeManager.applyTheme() which creates the background
        // This function ensures backgrounds are refreshed when needed
        if (this.themeManager && this.currentTheme) {
            // Background is already created by applyTheme(), but we can ensure it's displayed
            // The ThemeManager's createBackground() adds it to the background layer
            // So we just need to make sure applyTheme was called
            return;
        }
        
        const pattern = this.backgroundPattern;
        const graphics = new PIXI.Graphics();
        const color = parseInt(pattern.color.replace('#', ''), 16);
        graphics.beginFill(color);
        
        switch (pattern.type) {
            case 'dots':
                for (let x = pattern.offset; x < this.width + pattern.spacing; x += pattern.spacing) {
                    for (let y = pattern.offset; y < this.height + pattern.spacing; y += pattern.spacing) {
                        graphics.drawCircle(x, y, pattern.size);
                    }
                }
                break;
            case 'grid':
                graphics.lineStyle(1, color);
                for (let x = pattern.offset; x < this.width; x += pattern.spacing) {
                    graphics.moveTo(x, 0);
                    graphics.lineTo(x, this.height);
                }
                for (let y = pattern.offset; y < this.height; y += pattern.spacing) {
                    graphics.moveTo(0, y);
                    graphics.lineTo(this.width, y);
                }
                break;
        }
        
        graphics.endFill();
        bgLayer.addChild(graphics);
    }
    
    // Draw UI using PixiJS
    drawUIPixi() {
        if (this.isPreview || !this.graphics) return;
        
        // Update stats panel instead of drawing on canvas
        this.updateStatsPanel();
        
        const uiLayer = this.graphics.getLayer('ui');
        if (!uiLayer) return;
        
        // Remove existing game state messages only
        const children = uiLayer.children.slice();
        children.forEach(child => {
            if (child.userData && (child.userData.isGameStateMessage || child.userData.isHudBanner)) {
                uiLayer.removeChild(child);
            }
        });
        this.drawHudBanners(uiLayer);
        
        // Draw game state messages (centered in play area)
        if (this.gameState === 'menu') {
            const titleStyle = new PIXI.TextStyle({
                fontFamily: 'Courier New',
                fontSize: 48,
                fill: 0x00ffff,
                fontWeight: 'bold',
                stroke: 0x000088,
                strokeThickness: 6,
                dropShadow: true,
                dropShadowColor: 0x0088ff,
                dropShadowBlur: 10,
                dropShadowAngle: Math.PI / 4,
                dropShadowDistance: 5
            });
            const title = new PIXI.Text('NEON SHARDS', titleStyle);
            title.x = this.width / 2;
            title.y = this.height / 2 - 50;
            title.anchor.set(0.5);
            title.userData = { isGameStateMessage: true };
            uiLayer.addChild(title);
            
            const startStyle = new PIXI.TextStyle({
                fontFamily: 'Courier New',
                fontSize: 20,
                fill: 0xffffff
            });
            const startText = new PIXI.Text('Press SPACE to Start', startStyle);
            startText.x = this.width / 2;
            startText.y = this.height / 2 + 10;
            startText.anchor.set(0.5);
            startText.userData = { isGameStateMessage: true };
            uiLayer.addChild(startText);

            const legendStyle = new PIXI.TextStyle({
                fontFamily: 'Courier New',
                fontSize: 14,
                fill: 0xdddddd,
                align: 'center'
            });
            const legend = new PIXI.Text('Catch labeled capsules\nMULTI extra balls   WIDE paddle   LIFE rare +1', legendStyle);
            legend.x = this.width / 2;
            legend.y = this.height / 2 + 52;
            legend.anchor.set(0.5);
            legend.userData = { isGameStateMessage: true };
            uiLayer.addChild(legend);
        } else if (this.gameState === 'paused') {
            const pauseStyle = new PIXI.TextStyle({
                fontFamily: 'Courier New',
                fontSize: 36,
                fill: 0xffff00,
                fontWeight: 'bold',
                stroke: 0x000000,
                strokeThickness: 4
            });
            const pauseText = new PIXI.Text('PAUSED', pauseStyle);
            pauseText.x = this.width / 2;
            pauseText.y = this.height / 2;
            pauseText.anchor.set(0.5);
            pauseText.userData = { isGameStateMessage: true };
            uiLayer.addChild(pauseText);
        } else if (this.gameState === 'waiting' || this.waitingForNextTurn) {
            // Show message to press space for next life
            const waitingStyle = new PIXI.TextStyle({
                fontFamily: 'Courier New',
                fontSize: 32,
                fill: 0xffff00,
                fontWeight: 'bold',
                stroke: 0x000000,
                strokeThickness: 4
            });
            const waitingText = new PIXI.Text('BALL LOST!', waitingStyle);
            waitingText.x = this.width / 2;
            waitingText.y = this.height / 2 - 40;
            waitingText.anchor.set(0.5);
            waitingText.userData = { isGameStateMessage: true };
            uiLayer.addChild(waitingText);
            
            const pressSpaceStyle = new PIXI.TextStyle({
                fontFamily: 'Courier New',
                fontSize: 20,
                fill: 0xffffff,
                fontWeight: 'bold'
            });
            const pressSpaceText = new PIXI.Text('Press SPACE to continue', pressSpaceStyle);
            pressSpaceText.x = this.width / 2;
            pressSpaceText.y = this.height / 2 + 10;
            pressSpaceText.anchor.set(0.5);
            pressSpaceText.userData = { isGameStateMessage: true };
            uiLayer.addChild(pressSpaceText);
        } else if (this.gameState === 'gameOver') {
            // Semi-transparent overlay
            const overlay = new PIXI.Graphics();
            overlay.beginFill(0x000000, 0.8);
            overlay.drawRect(0, 0, this.width, this.height);
            overlay.endFill();
            overlay.userData = { isGameStateMessage: true };
            uiLayer.addChild(overlay);
            
            const gameOverStyle = new PIXI.TextStyle({
                fontFamily: 'Courier New',
                fontSize: 48,
                fill: 0xff0000,
                fontWeight: 'bold',
                stroke: 0x000000,
                strokeThickness: 6,
                dropShadow: true,
                dropShadowColor: 0x000000,
                dropShadowBlur: 10,
                dropShadowAngle: Math.PI / 4,
                dropShadowDistance: 5
            });
            const gameOverText = new PIXI.Text('GAME OVER', gameOverStyle);
            gameOverText.x = this.width / 2;
            gameOverText.y = this.height / 2 - 80;
            gameOverText.anchor.set(0.5);
            gameOverText.userData = { isGameStateMessage: true };
            uiLayer.addChild(gameOverText);
            
            const scoreStyle = new PIXI.TextStyle({
                fontFamily: 'Courier New',
                fontSize: 24,
                fill: 0xffffff,
                fontWeight: 'bold',
                stroke: 0x000000,
                strokeThickness: 3
            });
            const scoreText = new PIXI.Text(`Final Score: ${Utils.formatScore(this.score)}`, scoreStyle);
            scoreText.x = this.width / 2;
            scoreText.y = this.height / 2 - 20;
            scoreText.anchor.set(0.5);
            scoreText.userData = { isGameStateMessage: true };
            uiLayer.addChild(scoreText);
            
            const restartStyle = new PIXI.TextStyle({
                fontFamily: 'Courier New',
                fontSize: 20,
                fill: 0xffffff,
                fontWeight: 'bold'
            });
            const restartText = new PIXI.Text('Press SPACE to restart', restartStyle);
            restartText.x = this.width / 2;
            restartText.y = this.height / 2 + 40;
            restartText.anchor.set(0.5);
            restartText.userData = { isGameStateMessage: true };
            uiLayer.addChild(restartText);
        }
    }

    drawHudBanners(uiLayer) {
        const now = performance.now();
        if (this.levelBanner && now < this.levelBanner.until && this.gameState === 'playing') {
            const fade = Math.min(1, (this.levelBanner.until - now) / 280);
            const title = new PIXI.Text(this.levelBanner.title, new PIXI.TextStyle({
                fontFamily: 'Courier New',
                fontSize: 28,
                fill: 0xffffff,
                fontWeight: 'bold',
                stroke: 0x000000,
                strokeThickness: 4
            }));
            title.anchor.set(0.5);
            title.x = this.width / 2;
            title.y = this.height / 2 - 18;
            title.alpha = fade;
            title.userData = { isHudBanner: true };
            uiLayer.addChild(title);

            const subtitle = new PIXI.Text(this.levelBanner.subtitle, new PIXI.TextStyle({
                fontFamily: 'Courier New',
                fontSize: 16,
                fill: 0xffee88,
                fontWeight: 'bold',
                stroke: 0x000000,
                strokeThickness: 3
            }));
            subtitle.anchor.set(0.5);
            subtitle.x = this.width / 2;
            subtitle.y = this.height / 2 + 14;
            subtitle.alpha = fade;
            subtitle.userData = { isHudBanner: true };
            uiLayer.addChild(subtitle);
        }

        if (this.powerUpToast && now < this.powerUpToast.until) {
            const fade = Math.min(1, (this.powerUpToast.until - now) / 250);
            const toast = new PIXI.Text(`${this.powerUpToast.title}  ·  ${this.powerUpToast.subtitle}`, new PIXI.TextStyle({
                fontFamily: 'Courier New',
                fontSize: 16,
                fill: this.powerUpToast.color,
                fontWeight: 'bold',
                stroke: 0x000000,
                strokeThickness: 4
            }));
            toast.anchor.set(0.5);
            toast.x = this.width / 2;
            toast.y = this.height - 58;
            toast.alpha = fade;
            toast.userData = { isHudBanner: true };
            uiLayer.addChild(toast);
        }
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
        } else if (this.gameState === 'waiting') {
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
