// Utility functions for the retro arcade
class Utils {
    // Generate random number between min and max
    static random(min, max) {
        return Math.random() * (max - min) + min;
    }
    
    // Generate random integer between min and max (inclusive)
    static randomInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }
    
    // Clamp value between min and max
    static clamp(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }
    
    // Calculate distance between two points
    static distance(x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        return Math.sqrt(dx * dx + dy * dy);
    }
    
    // Check if two rectangles overlap
    static rectOverlap(rect1, rect2) {
        return rect1.x < rect2.x + rect2.width &&
               rect1.x + rect1.width > rect2.x &&
               rect1.y < rect2.y + rect2.height &&
               rect1.y + rect1.height > rect2.y;
    }
    
    // Linear interpolation
    static lerp(start, end, factor) {
        return start + (end - start) * factor;
    }
    
    // Convert degrees to radians
    static degToRad(degrees) {
        return degrees * Math.PI / 180;
    }
    
    // Convert radians to degrees
    static radToDeg(radians) {
        return radians * 180 / Math.PI;
    }
    
    // Format time as MM:SS
    static formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    
    // Format score with commas
    static formatScore(score) {
        const n = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
        return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }
}

// High Score Manager
class HighScoreManager {
    constructor() {
        this.scores = this.loadScores();
        this.pendingScore = null; // Store pending score for name entry
        this.shared = false;
        this.ready = this.refreshAll();
    }

    emptyBoards() {
        return {
            breakout: [],
            jezzball: [],
            'rivet-rage': [],
            tetris: [],
            'mouse-pacman': [],
            minigolf: [],
            'space-invaders': [],
            'circuit-breaker': [],
            tidehold: [],
            'marble-noble': []
        };
    }
    
    loadScores() {
        const saved = localStorage.getItem('retroArcadeScores');
        const boards = this.emptyBoards();
        if (!saved) return boards;
        try {
            const parsed = JSON.parse(saved);
            Object.keys(boards).forEach((game) => {
                if (Array.isArray(parsed[game])) boards[game] = parsed[game];
            });
        } catch {
            return boards;
        }
        return boards;
    }
    
    saveScores() {
        localStorage.setItem('retroArcadeScores', JSON.stringify(this.scores));
    }

    normalizeBoards(boards) {
        const next = this.emptyBoards();
        Object.keys(next).forEach((game) => {
            next[game] = Array.isArray(boards?.[game]) ? boards[game] : [];
        });
        return next;
    }

    applyBoards(boards) {
        this.scores = this.normalizeBoards(boards);
        this.saveScores();
        Object.keys(this.scores).forEach((game) => this.updateDisplay(game));
    }

    async refreshAll() {
        try {
            const response = await fetch('/api/scores', { cache: 'no-store' });
            if (!response.ok) throw new Error('Shared scores unavailable');
            const payload = await response.json();
            this.shared = true;
            this.applyBoards(payload.boards || {});
        } catch {
            this.shared = false;
        }
        return this.scores;
    }

    async refreshGame(game) {
        try {
            const response = await fetch(`/api/scores?game=${encodeURIComponent(game)}`, { cache: 'no-store' });
            if (!response.ok) throw new Error('Shared scores unavailable');
            const payload = await response.json();
            this.shared = true;
            this.scores[game] = Array.isArray(payload.scores) ? payload.scores : [];
            this.saveScores();
            this.updateDisplay(game);
        } catch {
            this.shared = false;
        }
        return this.scores[game] || [];
    }
    
    checkHighScore(game, score) {
        // An empty run is never a high score
        if (!(score > 0)) return false;
        if (!this.scores[game]) {
            this.scores[game] = [];
        }

        if (game === 'minigolf') {
            if (this.scores[game].length < 10) return true;
            return score < Math.max(...this.scores[game].map(s => s.score));
        }
        
        // Check if this score qualifies for top 10
        if (this.scores[game].length < 10) {
            return true; // Always qualify if less than 10 scores
        }
        
        // Check if score is higher than the lowest score
        const lowestScore = Math.min(...this.scores[game].map(s => s.score));
        return score > lowestScore;
    }

    sortBoard(game) {
        if (game === 'minigolf') this.scores[game].sort((a, b) => a.score - b.score);
        else this.scores[game].sort((a, b) => b.score - a.score);
        this.scores[game] = this.scores[game].slice(0, 10);
    }
    
    addScoreLocal(game, score, playerName = 'Player') {
        if (!this.scores[game]) {
            this.scores[game] = [];
        }
        if (!this.checkHighScore(game, score)) return;
        this.scores[game].push({
            score: score,
            player: playerName,
            date: new Date().toISOString()
        });
        this.sortBoard(game);
        this.saveScores();
        this.updateDisplay(game);
    }

    async addScore(game, score, playerName = 'Player') {
        try {
            const response = await fetch('/api/scores', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ game, score, player: playerName })
            });
            if (!response.ok) throw new Error('Shared scores unavailable');
            const payload = await response.json();
            this.shared = true;
            this.scores[game] = Array.isArray(payload.scores) ? payload.scores : [];
            this.saveScores();
            this.updateDisplay(game);
        } catch {
            this.shared = false;
            this.addScoreLocal(game, score, playerName);
        }
    }
    
    requestNameEntry(game, score) {
        this.pendingScore = { game, score };
        this.refreshGame(game).then(() => {
            if (!this.pendingScore || this.pendingScore.game !== game || this.pendingScore.score !== score) return;
            if (!this.checkHighScore(game, score)) {
                this.pendingScore = null;
                return;
            }
            this.showNameEntryModal(score);
        });
    }
    
    showNameEntryModal(score) {
        const modal = document.getElementById('name-entry-modal');
        const scoreDisplay = document.getElementById('new-score-display');
        
        // Format score display - all games use score format (points)
        scoreDisplay.textContent = Utils.formatScore(score);
        
        // Clear initials inputs
        document.getElementById('initial1').value = '';
        document.getElementById('initial2').value = '';
        document.getElementById('initial3').value = '';
        
        // Focus first input
        document.getElementById('initial1').focus();
        
        // Show modal
        modal.classList.add('active');
    }
    
    saveScoreWithName() {
        if (!this.pendingScore) return;
        
        const initial1 = document.getElementById('initial1').value.toUpperCase();
        const initial2 = document.getElementById('initial2').value.toUpperCase();
        const initial3 = document.getElementById('initial3').value.toUpperCase();
        
        // Default to "AAA" if no initials entered
        const initials = (initial1 + initial2 + initial3).padEnd(3, 'A');
        
        const pending = this.pendingScore;
        this.closeNameEntryModal();
        this.addScore(pending.game, pending.score, initials);
    }
    
    skipScore() {
        if (!this.pendingScore) return;
        
        const pending = this.pendingScore;
        this.closeNameEntryModal();
        this.addScore(pending.game, pending.score, 'AAA');
    }
    
    closeNameEntryModal() {
        const modal = document.getElementById('name-entry-modal');
        modal.classList.remove('active');
        this.pendingScore = null;
    }
    
    getTopScore(game) {
        if (!this.scores[game] || this.scores[game].length === 0) {
            return 0;
        }
        // For minigolf, first score is the lowest (best)
        // For other games, first score is the highest (best)
        return this.scores[game][0].score;
    }
    
    updateDisplay(game) {
        const topScore = this.getTopScore(game);
        const label = topScore > 0 ? Utils.formatScore(topScore) : '0';
        const element = document.getElementById(`${game}-score`);
        if (element) element.textContent = label;

        const live = document.getElementById('game-top-score');
        if (live && document.querySelector('.game-container')?.dataset.game === game) {
            live.textContent = label;
        }
    }
}

// Initialize high score manager
const highScoreManager = new HighScoreManager();

/** True while a score dialog is covering the game. */
function arcadeDialogOpen() {
    return ['name-entry-modal', 'scores-modal'].some((id) =>
        document.getElementById(id)?.classList.contains('active'));
}
