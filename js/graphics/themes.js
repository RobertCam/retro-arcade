// Theme system for Breakout game
// Provides different visual themes based on level

class ThemeManager {
    constructor(graphicsCore) {
        this.graphics = graphicsCore;
        this.themes = this.defineThemes();
        this.currentTheme = null;
        this.backgroundContainer = null;
    }
    
    defineThemes() {
        return {
            space: {
                name: 'Space',
                backgroundColor: 0x0a0a1a,
                stars: [],
                colors: {
                    paddle: 0x00ccff,
                    ball: 0xffffff,
                    bricks: [0x4a9eff, 0x7f7fff, 0xff4aff, 0xff7f7f, 0xffaa00, 0xffff00],
                    particles: 0x00ccff
                },
                effects: {
                    stars: true,
                    nebula: true,
                    glow: true
                }
            },
            underwater: {
                name: 'Underwater',
                backgroundColor: 0x001122,
                bubbles: [],
                colors: {
                    paddle: 0x00ffff,
                    ball: 0xffff00,
                    bricks: [0x0088ff, 0x00aaff, 0x00ddff, 0x88ffaa, 0xaaff88, 0xccffaa],
                    particles: 0x88ddff
                },
                effects: {
                    bubbles: true,
                    caustics: true,
                    seaweed: true
                }
            },
            jungle: {
                name: 'Jungle',
                backgroundColor: 0x0a2a0a,
                leaves: [],
                colors: {
                    paddle: 0x44ff44,
                    ball: 0xffaa00,
                    bricks: [0x44aa22, 0x66cc33, 0x88dd44, 0xaaff55, 0xff8844, 0xffaa44],
                    particles: 0x88ff44
                },
                effects: {
                    leaves: true,
                    vines: true,
                    fireflies: true
                }
            },
            volcano: {
                name: 'Volcano',
                backgroundColor: 0x1a0a00,
                embers: [],
                colors: {
                    paddle: 0xff4400,
                    ball: 0xffdd00,
                    bricks: [0xff0000, 0xff4400, 0xff6600, 0xff8800, 0xffaa00, 0xffdd00],
                    particles: 0xff6600
                },
                effects: {
                    embers: true,
                    lava: true,
                    smoke: true
                }
            },
            neon: {
                name: 'Neon City',
                backgroundColor: 0x000011,
                colors: {
                    paddle: 0xff00ff,
                    ball: 0x00ffff,
                    bricks: [0xff00ff, 0x00ffff, 0xffff00, 0xff00ff, 0x00ffff, 0xffff00],
                    particles: 0xffffff
                },
                effects: {
                    grid: true,
                    glow: true,
                    scanlines: true
                }
            },
            desert: {
                name: 'Desert',
                backgroundColor: 0x2a1a0a,
                colors: {
                    paddle: 0xffaa44,
                    ball: 0xffdd88,
                    bricks: [0xcc8844, 0xdd9944, 0xeeaa44, 0xffbb44, 0xffcc44, 0xffdd44],
                    particles: 0xffcc44
                },
                effects: {
                    sand: true,
                    mirage: true
                }
            }
        };
    }
    
    getThemeForLevel(level) {
        const themeKeys = Object.keys(this.themes);
        const themeIndex = (Math.max(1, level) - 1) % themeKeys.length;
        return this.themes[themeKeys[themeIndex]];
    }
    
    applyTheme(level) {
        const theme = this.getThemeForLevel(level);
        this.currentTheme = theme;
        
        // Update background
        this.createBackground(theme);
        
        return theme;
    }
    
    createBackground(theme) {
        const bgLayer = this.graphics.getLayer('background');
        if (!bgLayer) return;
        
        // Recreate the container every time. Clearing the layer detaches the old one.
        bgLayer.removeChildren();
        this.backgroundContainer = new PIXI.Container();
        bgLayer.addChild(this.backgroundContainer);
        
        // Set background color
        const bgGraphics = new PIXI.Graphics();
        bgGraphics.beginFill(theme.backgroundColor);
        bgGraphics.drawRect(0, 0, this.graphics.app.screen.width, this.graphics.app.screen.height);
        bgGraphics.endFill();
        this.backgroundContainer.addChild(bgGraphics);
        
        // Add theme-specific background effects
        if (theme.effects.stars) {
            this.createStars(theme);
        }
        if (theme.effects.bubbles) {
            this.createBubbles(theme);
        }
        if (theme.effects.nebula) {
            this.createNebula(theme);
        }
        if (theme.effects.grid) {
            this.createGrid(theme);
        }
        if (theme.effects.sand) {
            this.createSandEffect(theme);
        }
        if (theme.effects.caustics) {
            this.createCaustics(theme);
        }
        if (theme.effects.seaweed) {
            this.createSeaweed(theme);
        }
        if (theme.effects.leaves || theme.effects.vines) {
            this.createJungle(theme);
        }
        if (theme.effects.lava || theme.effects.embers) {
            this.createVolcano(theme);
        }
        if (theme.effects.mirage) {
            this.createDunes(theme);
        }
    }
    
    createStars(theme) {
        const starContainer = new PIXI.Container();
        const width = this.graphics.app.screen.width;
        const height = this.graphics.app.screen.height;
        
        // Create twinkling stars
        for (let i = 0; i < 100; i++) {
            const star = new PIXI.Graphics();
            const size = Math.random() * 2 + 0.5;
            const x = Math.random() * width;
            const y = Math.random() * height;
            const brightness = Math.random() * 0.5 + 0.5;
            
            star.beginFill(0xffffff, brightness);
            star.drawCircle(x, y, size);
            star.endFill();
            
            // Add twinkle animation
            star.alpha = brightness;
            star.userData = {
                baseAlpha: brightness,
                twinkleSpeed: Math.random() * 0.02 + 0.01,
                twinklePhase: Math.random() * Math.PI * 2
            };
            
            starContainer.addChild(star);
        }
        
        this.backgroundContainer.addChild(starContainer);
        theme.stars = starContainer;
    }
    
    createBubbles(theme) {
        const bubbleContainer = new PIXI.Container();
        const width = this.graphics.app.screen.width;
        
        // Create floating bubbles
        for (let i = 0; i < 30; i++) {
            const bubble = new PIXI.Graphics();
            const size = Math.random() * 20 + 10;
            const x = Math.random() * width;
            const y = this.graphics.app.screen.height + size;
            
            bubble.lineStyle(2, 0x88ddff, 0.6);
            bubble.beginFill(0x88ddff, 0.2);
            bubble.drawCircle(0, 0, size);
            bubble.endFill();
            bubble.x = x;
            bubble.y = y;
            
            bubble.userData = {
                speed: Math.random() * 0.5 + 0.2,
                floatSpeed: Math.random() * 0.5 + 0.5
            };
            
            bubbleContainer.addChild(bubble);
        }
        
        this.backgroundContainer.addChild(bubbleContainer);
        theme.bubbles = bubbleContainer;
    }
    
    createNebula(theme) {
        const nebula = new PIXI.Graphics();
        const width = this.graphics.app.screen.width;
        const height = this.graphics.app.screen.height;
        
        // Create colorful nebula clouds
        for (let i = 0; i < 5; i++) {
            const x = Math.random() * width;
            const y = Math.random() * height;
            const radius = Math.random() * 150 + 100;
            const color = [0x4a0099, 0x7f00ff, 0xff00ff][Math.floor(Math.random() * 3)];
            
            const gradient = nebula.beginFill(color, 0.3);
            nebula.drawCircle(x, y, radius);
            nebula.endFill();
        }
        
        this.backgroundContainer.addChild(nebula);
    }
    
    createGrid(theme) {
        const grid = new PIXI.Graphics();
        const width = this.graphics.app.screen.width;
        const height = this.graphics.app.screen.height;
        const spacing = 50;
        
        grid.lineStyle(1, 0x00ffff, 0.38);
        
        // Vertical lines
        for (let x = 0; x < width; x += spacing) {
            grid.moveTo(x, 0);
            grid.lineTo(x, height);
        }
        
        // Horizontal lines
        for (let y = 0; y < height; y += spacing) {
            grid.moveTo(0, y);
            grid.lineTo(width, y);
        }
        
        this.backgroundContainer.addChild(grid);

        const skyline = new PIXI.Graphics();
        skyline.beginFill(0x120022, 0.85);
        const buildings = [40, 90, 70, 130, 55, 110, 80, 150, 60, 100];
        let x = 0;
        buildings.forEach((h, i) => {
            const w = 70 + (i % 3) * 12;
            skyline.drawRect(x, height - h, w, h);
            x += w + 8;
        });
        skyline.endFill();
        skyline.lineStyle(1, 0xff00ff, 0.35);
        skyline.moveTo(0, height - 40);
        skyline.lineTo(width, height - 40);
        this.backgroundContainer.addChild(skyline);
    }
    
    createCaustics(theme) {
        const caustics = new PIXI.Graphics();
        const width = this.graphics.app.screen.width;
        const height = this.graphics.app.screen.height;
        for (let i = 0; i < 8; i++) {
            caustics.lineStyle(2, 0x66eeff, 0.12);
            const y = 80 + i * 60;
            caustics.moveTo(0, y);
            for (let x = 0; x <= width; x += 24) {
                caustics.lineTo(x, y + Math.sin(x * 0.04 + i) * 10);
            }
        }
        this.backgroundContainer.addChild(caustics);
        theme.caustics = caustics;
    }

    createSeaweed(theme) {
        const weeds = new PIXI.Graphics();
        const height = this.graphics.app.screen.height;
        for (let i = 0; i < 7; i++) {
            const x = 40 + i * 110;
            weeds.lineStyle(4, 0x1f8a55, 0.55);
            weeds.moveTo(x, height);
            weeds.quadraticCurveTo(x + 18, height - 70, x - 8, height - 140);
        }
        this.backgroundContainer.addChild(weeds);
    }

    createJungle(theme) {
        const jungle = new PIXI.Graphics();
        const width = this.graphics.app.screen.width;
        const height = this.graphics.app.screen.height;
        jungle.beginFill(0x123d18, 0.55);
        jungle.drawRect(0, height - 90, width, 90);
        jungle.endFill();
        for (let i = 0; i < 14; i++) {
            const x = (i * 61) % width;
            jungle.beginFill(i % 2 ? 0x2f8a32 : 0x1f6a28, 0.7);
            jungle.drawEllipse(x, 40 + (i % 4) * 18, 28, 12);
            jungle.endFill();
        }
        this.backgroundContainer.addChild(jungle);

        const flies = new PIXI.Container();
        for (let i = 0; i < 16; i++) {
            const fly = new PIXI.Graphics();
            fly.beginFill(0xd6ff6a, 0.85);
            fly.drawCircle(0, 0, 2);
            fly.endFill();
            fly.x = Math.random() * width;
            fly.y = Math.random() * height;
            fly.userData = { phase: Math.random() * Math.PI * 2, speed: 0.03 + Math.random() * 0.03 };
            flies.addChild(fly);
        }
        this.backgroundContainer.addChild(flies);
        theme.fireflies = flies;
    }

    createVolcano(theme) {
        const width = this.graphics.app.screen.width;
        const height = this.graphics.app.screen.height;
        const lava = new PIXI.Graphics();
        lava.beginFill(0x5a1208, 0.9);
        lava.drawRect(0, height - 70, width, 70);
        lava.endFill();
        lava.beginFill(0xff5a12, 0.55);
        lava.drawRect(0, height - 28, width, 28);
        lava.endFill();
        this.backgroundContainer.addChild(lava);

        const embers = new PIXI.Container();
        for (let i = 0; i < 28; i++) {
            const ember = new PIXI.Graphics();
            ember.beginFill(i % 2 ? 0xffaa33 : 0xff5522, 0.9);
            ember.drawCircle(0, 0, 1.5 + Math.random() * 1.5);
            ember.endFill();
            ember.x = Math.random() * width;
            ember.y = Math.random() * height;
            ember.userData = { speed: 0.4 + Math.random() * 0.8, drift: (Math.random() - 0.5) * 0.4 };
            embers.addChild(ember);
        }
        this.backgroundContainer.addChild(embers);
        theme.embers = embers;
    }

    createDunes(theme) {
        const dunes = new PIXI.Graphics();
        const width = this.graphics.app.screen.width;
        const height = this.graphics.app.screen.height;
        dunes.beginFill(0xffcc77, 0.18);
        dunes.moveTo(0, height);
        dunes.quadraticCurveTo(width * 0.25, height - 90, width * 0.5, height - 40);
        dunes.quadraticCurveTo(width * 0.75, height + 10, width, height - 70);
        dunes.lineTo(width, height);
        dunes.closePath();
        dunes.endFill();
        this.backgroundContainer.addChild(dunes);
    }

    createSandEffect(theme) {
        // Create sand texture
        const sand = new PIXI.Graphics();
        const width = this.graphics.app.screen.width;
        const height = this.graphics.app.screen.height;
        
        for (let i = 0; i < 200; i++) {
            const x = Math.random() * width;
            const y = Math.random() * height;
            const size = Math.random() * 1.5 + 0.5;
            
            sand.beginFill(0xffdd88, 0.3);
            sand.drawCircle(x, y, size);
            sand.endFill();
        }
        
        this.backgroundContainer.addChild(sand);
    }
    
    update(theme) {
        if (!theme) return;
        
        // Update star twinkling
        if (theme.stars && theme.stars.children) {
            theme.stars.children.forEach(star => {
                if (star.userData) {
                    star.userData.twinklePhase += star.userData.twinkleSpeed;
                    star.alpha = star.userData.baseAlpha + Math.sin(star.userData.twinklePhase) * 0.3;
                }
            });
        }
        
        // Update bubbles
        if (theme.bubbles && theme.bubbles.children) {
            theme.bubbles.children.forEach(bubble => {
                if (bubble.userData) {
                    bubble.y -= bubble.userData.speed;
                    bubble.x += Math.sin(bubble.y * bubble.userData.floatSpeed) * 0.5;
                    
                    // Reset bubble if it goes off screen
                    if (bubble.y < -bubble.height) {
                        bubble.y = this.graphics.app.screen.height + bubble.height;
                        bubble.x = Math.random() * this.graphics.app.screen.width;
                    }
                }
            });
        }

        if (theme.fireflies && theme.fireflies.children) {
            theme.fireflies.children.forEach((fly) => {
                if (!fly.userData) return;
                fly.userData.phase += fly.userData.speed;
                fly.alpha = 0.35 + (Math.sin(fly.userData.phase) + 1) * 0.3;
                fly.x += Math.sin(fly.userData.phase) * 0.3;
            });
        }

        if (theme.embers && theme.embers.children) {
            theme.embers.children.forEach((ember) => {
                if (!ember.userData) return;
                ember.y -= ember.userData.speed;
                ember.x += ember.userData.drift;
                if (ember.y < -4) {
                    ember.y = this.graphics.app.screen.height + 4;
                    ember.x = Math.random() * this.graphics.app.screen.width;
                }
            });
        }
    }
}

