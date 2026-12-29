// Main application logic
let currentGameInstance = null;
let lobbyAmbientStarted = false;
const lobbyTitle = document.title;

/** Public page slug for each game id. Matches /games/<slug> and seo-content.js. */
const GAME_SLUGS = {
    'breakout': 'neon-shards',
    'rivet-rage': 'rivet-rage',
    'tetris': 'tetra-stack',
    'mouse-pacman': 'mousetrap',
    'minigolf': 'mini-golf',
    'marble-noble': 'marble-noble',
    'space-invaders': 'star-siege',
    'circuit-breaker': 'circuit-breaker',
    'jezzball': 'containment-grid',
    'tidehold': 'tidehold'
};

function isInGameView() {
    return !!document.querySelector('.game-container');
}

function ensureLobbyAmbient() {
    // Never start/restart lobby music while a game is open
    if (isInGameView()) return;
    if (typeof audioManager === 'undefined') return;
    // Browsers block audio until a user gesture — unlock then play
    audioManager.unlock().then(() => {
        if (isInGameView()) return;
        if (audioManager.isMuted() || audioManager.isMusicMuted()) return;
        audioManager.playLobbyAmbient();
        lobbyAmbientStarted = true;
    });
}

/** Start lobby music on first lobby interaction (autoplay policies block true on-load audio). */
function setupLobbyMusicOnGesture() {
    const maybeStart = (e) => {
        if (isInGameView()) return;
        // Opening a cabinet goes straight to game music — don't prime lobby first
        if (e && e.target && e.target.closest) {
            const cabinet = e.target.closest('.game-tile');
            if (cabinet && !e.target.closest('.scores-btn')) return;
        }
        ensureLobbyAmbient();
    };

    document.addEventListener('pointerdown', maybeStart);
    document.addEventListener('keydown', maybeStart);
}

document.addEventListener('DOMContentLoaded', function() {
    initBreakout();
    initJezzball();
    initRivetRage();
    initTetris();
    initMousePacman();
    initMinigolf();
    initSpaceInvaders();
    initCircuitBreaker();
    initTidehold();
    initMarbleNoble();

    highScoreManager.updateDisplay('breakout');
    highScoreManager.updateDisplay('jezzball');
    highScoreManager.updateDisplay('rivet-rage');
    highScoreManager.updateDisplay('tetris');
    highScoreManager.updateDisplay('mouse-pacman');
    highScoreManager.updateDisplay('minigolf');
    highScoreManager.updateDisplay('space-invaders');
    highScoreManager.updateDisplay('circuit-breaker');
    highScoreManager.updateDisplay('tidehold');
    highScoreManager.updateDisplay('marble-noble');
    highScoreManager.ready.then(() => {
        highScoreManager.updateDisplay('breakout');
        highScoreManager.updateDisplay('jezzball');
        highScoreManager.updateDisplay('rivet-rage');
        highScoreManager.updateDisplay('tetris');
        highScoreManager.updateDisplay('mouse-pacman');
        highScoreManager.updateDisplay('minigolf');
        highScoreManager.updateDisplay('space-invaders');
        highScoreManager.updateDisplay('circuit-breaker');
        highScoreManager.updateDisplay('tidehold');
        highScoreManager.updateDisplay('marble-noble');
    });

    setupAudioControls();
    setupLobbyMusicOnGesture();
    setupArcadeFloor();

    const arcadeCabinets = document.querySelectorAll('.game-tile');
    arcadeCabinets.forEach(cabinet => {
        cabinet.addEventListener('click', function(e) {
            if (e.target.closest('.scores-btn')) return;
            // Don't start lobby music here — openGame switches to the game theme
            audioManager.unlock().then(() => {
                audioManager.playSfx('click');
                audioManager.preloadMusicThemes();
            });
            openGame(this.dataset.game, { syncUrl: 'push' });
        });
    });

    const scoresButtons = document.querySelectorAll('.scores-btn');
    scoresButtons.forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            audioManager.unlock().then(() => {
                ensureLobbyAmbient();
                audioManager.playSfx('click');
            });
            showHighScores(this.dataset.game);
        });
    });

    document.addEventListener('keydown', function(e) {
        if (e.code === 'Escape') {
            if (document.getElementById('name-entry-modal').classList.contains('active')) {
                highScoreManager.skipScore();
            } else if (document.getElementById('scores-modal').classList.contains('active')) {
                closeHighScores();
            } else if (document.querySelector('.game-container')) {
                leaveGame();
            }
        }

        if (e.code === 'Enter' && document.getElementById('name-entry-modal').classList.contains('active')) {
            highScoreManager.saveScoreWithName();
        }

        if (e.code === 'KeyP' && isInGameView()) setTimeout(updatePauseButton, 0);
    });

    document.getElementById('scores-modal').addEventListener('click', function(e) {
        if (e.target === this) closeHighScores();
    });

    document.getElementById('name-entry-modal').addEventListener('click', function(e) {
        if (e.target === this) highScoreManager.skipScore();
    });

    document.getElementById('close-scores').addEventListener('click', closeHighScores);
    document.getElementById('save-score').addEventListener('click', () => highScoreManager.saveScoreWithName());
    document.getElementById('skip-score').addEventListener('click', () => highScoreManager.skipScore());

    setupInitialsInput();
    window.addEventListener('popstate', onArcadePopState);
    openLinkedGame();
});

function gamePath(gameName) {
    const slug = GAME_SLUGS[gameName];
    return slug ? `/games/${slug}` : '/';
}

function gameShareUrl(gameName) {
    return `${location.origin}${gamePath(gameName)}`;
}

function gameIdFromLocation() {
    const play = new URLSearchParams(location.search).get('play');
    if (play && GAME_SLUGS[play]) return play;
    if (play) {
        const fromSlug = Object.keys(GAME_SLUGS).find((id) => GAME_SLUGS[id] === play);
        if (fromSlug) return fromSlug;
    }

    const match = location.pathname.match(/^\/games\/([^/]+)\/?$/);
    if (!match) return null;
    return Object.keys(GAME_SLUGS).find((id) => GAME_SLUGS[id] === match[1]) || null;
}

function syncGameLocation(gameName, mode) {
    if (mode === 'none') return;
    const path = gamePath(gameName);
    const state = { arcade: 'game', game: gameName };
    if (mode === 'replace' || location.pathname === path) history.replaceState(state, '', path);
    else history.pushState(state, '', path);
    document.title = `${getGameTitle(gameName)} | Retro Arcade`;
}

function syncLobbyLocation() {
    history.replaceState({ arcade: 'lobby' }, '', '/');
    document.title = lobbyTitle;
}

/** The pages in /games link here as /?play=<game>. */
function openLinkedGame() {
    const game = gameIdFromLocation();
    if (!game) return;
    showGameLoading(game);
    window.__threeReadyPromise.then(() => openGame(game, { syncUrl: 'replace' }));
}

function onArcadePopState() {
    const game = history.state?.arcade === 'game' ? history.state.game : gameIdFromLocation();
    if (game && GAME_SLUGS[game]) {
        if (document.querySelector('.game-container')?.dataset.game === game) return;
        openGame(game, { syncUrl: 'none' });
        return;
    }
    if (isInGameView()) closeGame({ syncUrl: false });
    else document.title = lobbyTitle;
}

function leaveGame() {
    closeGame({ syncUrl: false });
    syncLobbyLocation();
}

function audioIcon(kind, off) {
    const shape = kind === 'music'
        ? '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'
        : '<path d="M4 9v6h4l5 4V5L8 9z"/>' + (off ? '' : '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>');
    const slash = off ? '<path d="M3 3l18 18"/>' : '';
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shape}${slash}</svg>`;
}

function updateAudioButtonLabels() {
    const muted = typeof audioManager !== 'undefined' && audioManager.isMuted();
    const musicMuted = typeof audioManager !== 'undefined' && audioManager.isMusicMuted();

    document.querySelectorAll('.all-mute-btn').forEach((btn) => {
        btn.innerHTML = audioIcon('sound', muted);
        btn.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
        btn.title = muted ? 'Unmute all sound' : 'Mute all sound';
        btn.classList.toggle('is-off', muted);
    });

    document.querySelectorAll('.music-mute-btn').forEach((btn) => {
        btn.innerHTML = audioIcon('music', musicMuted);
        btn.setAttribute('aria-label', musicMuted ? 'Unmute music' : 'Mute music');
        btn.title = musicMuted ? 'Unmute music' : 'Mute music';
        btn.classList.toggle('is-off', musicMuted);
    });
}

function setupAudioControls() {
    updateAudioButtonLabels();

    document.addEventListener('click', (e) => {
        const musicBtn = e.target.closest('.music-mute-btn');
        const muteBtn = e.target.closest('.all-mute-btn');
        if (!musicBtn && !muteBtn) return;

        audioManager.unlock().then(() => {
            if (!isInGameView()) ensureLobbyAmbient();
            if (musicBtn) audioManager.toggleMusicMute();
            if (muteBtn) audioManager.toggleMute();
            updateAudioButtonLabels();
            if (!audioManager.isMuted()) audioManager.playSfx('click');
        });
    });
}

function showGameLoading(gameName) {
    let overlay = document.getElementById('game-loading-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'game-loading-overlay';
        overlay.className = 'game-loading-overlay';
        document.body.appendChild(overlay);
    }

    const title = gameName ? getGameTitle(gameName) : 'Game';
    const marble = gameName === 'marble-noble';
    overlay.classList.toggle('marble-noble-loading', marble);
    overlay.innerHTML = marble
        ? `
            <div class="loading-marbles" aria-hidden="true">
                <span></span><span></span><span></span>
            </div>
            <p class="loading-title">MARBLE NOBLE</p>
            <p class="loading-sub">Setting the marbles...</p>
        `
        : `
            <div class="loading-spinner"></div>
            <p class="loading-title">${title}</p>
            <p class="loading-sub">Loading...</p>
        `;
    overlay.classList.add('active');
}

function hideGameLoading() {
    const overlay = document.getElementById('game-loading-overlay');
    if (overlay) overlay.classList.remove('active');
}

function openGame(gameName, { syncUrl = 'push' } = {}) {
    if (!GAME_SLUGS[gameName]) return;

    if (currentGameInstance && typeof currentGameInstance.cleanup === 'function') {
        currentGameInstance.cleanup();
    }
    currentGameInstance = null;
    closeHighScores();

    const existingContainer = document.querySelector('.game-container');
    if (existingContainer) existingContainer.remove();

    document.querySelector('.arcade-lobby').style.display = 'none';
    document.body.classList.remove('in-lobby');
    document.body.classList.add('in-game');
    showGameLoading(gameName);

    if (typeof audioManager !== 'undefined') {
        // Stop lobby immediately (sync), then start game theme after unlock
        audioManager.stopMusic();
        audioManager.activeTheme = gameName;
        audioManager.unlock().then(() => {
            // Bail if user already left this game
            if (!isInGameView()) return;
            audioManager.playGameMusic(gameName);
        });
    }

    const gameContainer = document.createElement('div');
    gameContainer.className = 'game-container play-cab';
    gameContainer.dataset.game = gameName;
    gameContainer.innerHTML = `
        <div class="play-cab-shell">
            <div class="play-cab-side play-cab-side-l" aria-hidden="true"></div>
            <div class="play-cab-side play-cab-side-r" aria-hidden="true"></div>
            <div class="game-header play-marquee">
                <button id="back-btn" class="back-btn">LOBBY</button>
                <h2 id="game-title">${getGameTitle(gameName)}</h2>
                <div class="audio-controls game-audio-controls">
                    <button type="button" id="pause-btn" class="pause-btn" aria-label="Pause" title="Pause">❚❚</button>
                    <button class="mute-btn music-mute-btn" aria-label="Mute music" title="Toggle music"></button>
                    <button class="mute-btn all-mute-btn" aria-label="Mute" title="Toggle all sound"></button>
                </div>
            </div>
            <div class="play-monitor">
                <div class="game-content-wrapper">
                    <canvas id="game-canvas" class="game-canvas" width="800" height="600"></canvas>
                    <div id="game-stats-panel" class="game-stats-panel">
                        <div class="stats-content"></div>
                    </div>
                </div>
            </div>
            <div class="game-footer">
                <button type="button" id="game-scores-btn" class="game-footer-btn">
                    ${gameName === 'minigolf' ? 'Best score' : 'High scores'}
                    <span id="game-top-score">${formatTopScore(gameName)}</span>
                </button>
                <div class="game-footer-share">
                    <span class="game-share-path">${gamePath(gameName)}</span>
                    <button type="button" id="game-share-btn" class="game-footer-btn">Share</button>
                </div>
            </div>
            <div class="play-kick" aria-hidden="true"></div>
        </div>
    `;

    document.body.appendChild(gameContainer);
    document.getElementById('back-btn').addEventListener('click', leaveGame);
    document.getElementById('pause-btn')?.addEventListener('click', () => {
        pauseOrResumeCurrentGame();
        updatePauseButton();
    });
    document.getElementById('game-scores-btn').addEventListener('click', () => {
        pauseGameForDialog();
        showHighScores(gameName);
    });
    document.getElementById('game-share-btn').addEventListener('click', () => shareGame(gameName));
    updateAudioButtonLabels();
    syncGameLocation(gameName, syncUrl);

    initializeGame(gameName);

    const loadStarted = Date.now();
    const minLoadMs = 850;

    if (currentGameInstance) {
        let loadingHidden = false;
        const hideOnce = () => {
            if (loadingHidden) return;
            loadingHidden = true;
            const wait = Math.max(0, minLoadMs - (Date.now() - loadStarted));
            setTimeout(hideGameLoading, wait);
        };
        currentGameInstance.onReady = hideOnce;
        if (currentGameInstance.isReady) hideOnce();
        setTimeout(hideOnce, 8000);
    } else {
        hideGameLoading();
    }
}

function closeGame({ syncUrl = true } = {}) {
    if (currentGameInstance?.touchControls) {
        currentGameInstance.touchControls.destroy();
        currentGameInstance.touchControls = null;
    }
    if (currentGameInstance && typeof currentGameInstance.cleanup === 'function') {
        currentGameInstance.cleanup();
    }
    currentGameInstance = null;
    closeHighScores();

    const gameContainer = document.querySelector('.game-container');
    if (gameContainer) gameContainer.remove();

    hideGameLoading();
    document.querySelector('.arcade-lobby').style.display = 'flex';
    document.body.classList.remove('in-game');
    document.body.classList.add('in-lobby');
    if (syncUrl) syncLobbyLocation();

    if (typeof audioManager !== 'undefined') {
        audioManager.stopMusic();
        lobbyAmbientStarted = true;
        audioManager.unlock().then(() => {
            if (isInGameView()) return;
            audioManager.playLobbyAmbient();
        });
    }

    highScoreManager.updateDisplay('breakout');
    highScoreManager.updateDisplay('jezzball');
    highScoreManager.updateDisplay('rivet-rage');
    highScoreManager.updateDisplay('tetris');
    highScoreManager.updateDisplay('mouse-pacman');
    highScoreManager.updateDisplay('minigolf');
    highScoreManager.updateDisplay('space-invaders');
    highScoreManager.updateDisplay('circuit-breaker');
    highScoreManager.updateDisplay('tidehold');
    highScoreManager.updateDisplay('marble-noble');
}

function getGameTitle(gameName) {
    const titles = {
        'breakout': 'Neon Shards',
        'jezzball': 'Containment Grid',
        'rivet-rage': 'Rivet Rage',
        'tetris': 'Tetra Stack',
        'mouse-pacman': 'Mousetrap',
        'minigolf': 'Mini Golf',
        'space-invaders': 'Star Siege',
        'circuit-breaker': 'Circuit Breaker',
        'tidehold': 'Tidehold',
        'marble-noble': 'Marble Noble'
    };
    return titles[gameName] || 'Game';
}

function formatTopScore(gameName) {
    const topScore = highScoreManager.getTopScore(gameName);
    return topScore > 0 ? Utils.formatScore(topScore) : '0';
}

function pauseGameForDialog() {
    const game = currentGameInstance;
    if (!game) return;
    if (game.gameState !== 'playing' && game.gameState !== 'waveClear' && game.gameState !== 'ready') return;
    pauseOrResumeCurrentGame(true);
}

function pauseOrResumeCurrentGame(pauseOnly = false) {
    const game = currentGameInstance;
    if (!game) return;
    const pausable = game.gameState === 'playing' || game.gameState === 'paused' || game.gameState === 'waveClear' || game.gameState === 'ready';
    if (!pausable) return;
    if (pauseOnly && game.gameState === 'paused') return;
    if (typeof game.togglePause === 'function') game.togglePause();
    else if (game.gameState === 'paused') {
        game.gameState = game.waveActive || game.enemies?.length ? 'playing' : (game.intermissionTimer != null && !game.waveActive ? 'waveClear' : 'playing');
    } else {
        game.gameState = 'paused';
    }
}

function updatePauseButton() {
    const button = document.getElementById('pause-btn');
    if (!button) return;
    const paused = currentGameInstance?.gameState === 'paused';
    button.textContent = paused ? '▶' : '❚❚';
    button.setAttribute('aria-label', paused ? 'Resume' : 'Pause');
    button.title = paused ? 'Resume' : 'Pause';
}

async function shareGame(gameName) {
    const url = gameShareUrl(gameName);
    const button = document.getElementById('game-share-btn');
    const title = getGameTitle(gameName);

    if (navigator.share) {
        try {
            await navigator.share({ title, text: `Play ${title} on Retro Arcade`, url });
            return;
        } catch (err) {
            if (err && err.name === 'AbortError') return;
        }
    }

    try {
        await navigator.clipboard.writeText(url);
        if (button) {
            button.textContent = 'Copied';
            setTimeout(() => {
                if (button.isConnected) button.textContent = 'Share';
            }, 1400);
        }
    } catch {
        window.prompt('Copy this link', url);
    }
}

function initializeGame(gameName) {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) return;

    canvas.innerHTML = '';

    switch (gameName) {
        case 'breakout':
            currentGameInstance = new BreakoutGame(canvas);
            break;
        case 'jezzball':
            currentGameInstance = new JezzballGame(canvas);
            break;
        case 'rivet-rage':
            currentGameInstance = new RivetRageGame(canvas);
            break;
        case 'tetris':
            currentGameInstance = new TetrisGame(canvas);
            break;
        case 'mouse-pacman':
            currentGameInstance = new MousePacmanGame(canvas);
            break;
        case 'minigolf':
            currentGameInstance = new MinigolfGame(canvas);
            break;
        case 'space-invaders':
            currentGameInstance = new SpaceInvadersGame(canvas);
            break;
        case 'circuit-breaker':
            currentGameInstance = new CircuitBreakerGame(canvas);
            break;
        case 'tidehold':
            currentGameInstance = new TideholdGame(canvas);
            break;
        case 'marble-noble':
            currentGameInstance = new MarbleNobleGame(canvas);
            break;
    }

    if (currentGameInstance) {
        setupTouchControlsForGame(gameName, currentGameInstance);
        updatePauseButton();
    }
}

function setupTouchControlsForGame(gameName, game) {
    const wrapper = document.querySelector('.game-content-wrapper');
    if (!wrapper || !shouldShowTouchControls()) return;

    if (gameName === 'breakout') {
        game.touchControls = new TouchControls(wrapper, 'breakout');
        game.touchControls.on('onDown', (action) => {
            if (action !== 'action') return;
            if (game.gameState === 'menu' || game.gameState === 'gameOver') game.startGame();
            else if (game.gameState === 'serve') game.launch();
            else if (game.gameState === 'playing') game.releaseCaughtBalls?.(true);
        });
    }

    if (gameName === 'space-invaders') {
        game.touchControls = new TouchControls(wrapper, 'shooter');
        game.touchControls.on('onDown', (action) => {
            if (action !== 'fire') return;
            if (game.gameState === 'menu' || game.gameState === 'gameOver') game.startGame();
            else if (game.gameState === 'playing') {
                game.touchFiring = true;
                game.firePlayerBullet();
            }
        });
        game.touchControls.on('onUp', (action) => {
            if (action === 'fire') game.touchFiring = false;
        });
    }

    if (gameName === 'tetris') {
        game.touchControls = new TouchControls(wrapper, 'tetris');
        const playOrStart = (fn) => {
            if (game.gameState === 'menu' || game.gameState === 'gameOver') game.startGame();
            else fn();
        };
        game.touchControls.on('onDown', (action) => {
            playOrStart(() => {
                if (action === 'left') game.movePiece(-1, 0);
                if (action === 'right') game.movePiece(1, 0);
                if (action === 'down') game.softDrop();
                if (action === 'rotate') game.rotatePiece(1);
                if (action === 'hardDrop') game.hardDrop();
            });
        });
        game.touchControls.on('onRepeat', (action) => {
            if (action === 'left') game.movePiece(-1, 0);
            if (action === 'right') game.movePiece(1, 0);
            if (action === 'down') game.softDrop();
        });
    }

    if (gameName === 'rivet-rage') {
        game.stickX = 0;
        game.stickY = 0;
        game.touchControls = new TouchControls(wrapper, 'stick');
        game.touchControls.on('onStick', (stick) => {
            game.stickX = stick.x;
            game.stickY = stick.y;
        });
        game.touchControls.on('onDown', (action) => {
            if (action === 'dash') game.tryDash();
        });
    }

    if (gameName === 'mouse-pacman') {
        game.touchControls = new TouchControls(wrapper, 'maze');
        game.touchControls.on('onDown', (action) => {
            if (game.gameState === 'menu' || game.gameState === 'gameOver') {
                game.startGame();
                return;
            }
            if (game.gameState === 'intro') {
                game.gameState = 'ready';
                game.readyTimer = 0;
                game.view?.snap();
                return;
            }
            if (game.gameState !== 'playing' && game.gameState !== 'ready') return;
            if (action === 'left') game.turnMouse(-1);
            if (action === 'right') game.turnMouse(1);
            if (action === 'reverse') game.turnMouse(2);
        });
    }

    if (gameName === 'jezzball') {
        game.touchControls = new TouchControls(wrapper, 'jezz');
        game.touchControls.on('onDown', (action) => {
            if (action !== 'flip') return;
            if (game.gameState !== 'playing') game.advance();
            else game.flipDirection();
        });
    }
}

async function showHighScores(gameName) {
    if (!gameName) return;
    const modal = document.getElementById('scores-modal');
    const title = document.getElementById('scores-game-title');
    const list = document.getElementById('scores-list');

    title.textContent = `${getGameTitle(gameName).toUpperCase()} HIGH SCORES`;
    list.innerHTML = '<div class="no-scores">Loading scores...</div>';
    modal.classList.add('active');

    await highScoreManager.refreshGame(gameName);

    let scoreKey = gameName;
    const scores = highScoreManager.scores[scoreKey] || [];
    list.innerHTML = '';

    if (scores.length === 0) {
        list.innerHTML = '<div class="no-scores">No scores yet!<br>Be the first to play!</div>';
    } else {
        scores.forEach((score, index) => {
            const scoreItem = document.createElement('div');
            scoreItem.className = 'score-item';

            const rank = document.createElement('div');
            rank.className = 'score-rank';
            rank.textContent = `#${index + 1}`;

            const player = document.createElement('div');
            player.className = 'score-player';
            player.textContent = score.player;

            const value = document.createElement('div');
            value.className = 'score-value';
            const numericScore = typeof score.score === 'number' ? score.score : parseInt(score.score) || 0;
            value.textContent = Utils.formatScore(numericScore);

            scoreItem.appendChild(rank);
            scoreItem.appendChild(player);
            scoreItem.appendChild(value);
            list.appendChild(scoreItem);
        });
    }
}

function closeHighScores() {
    document.getElementById('scores-modal').classList.remove('active');
}

function setupInitialsInput() {
    const inputs = ['initial1', 'initial2', 'initial3'];

    inputs.forEach((id, index) => {
        const input = document.getElementById(id);

        input.addEventListener('input', function() {
            this.value = this.value.replace(/[^A-Za-z]/g, '').toUpperCase();
            if (this.value.length === 1 && index < inputs.length - 1) {
                document.getElementById(inputs[index + 1]).focus();
            }
        });

        input.addEventListener('keydown', function(e) {
            e.stopPropagation();
            if (e.code === 'Backspace' && this.value === '' && index > 0) {
                document.getElementById(inputs[index - 1]).focus();
            }
        });

        input.addEventListener('paste', function(e) {
            e.preventDefault();
            const pasted = e.clipboardData.getData('text').replace(/[^A-Za-z]/g, '').toUpperCase();
            if (pasted.length >= 3) {
                inputs.forEach((inputId, i) => {
                    document.getElementById(inputId).value = pasted[i] || '';
                });
                document.getElementById('initial3').focus();
            }
        });
    });
}
