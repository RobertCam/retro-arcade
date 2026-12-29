const GAMES = {
    breakout: { lowerBetter: false, min: 1, max: 10000000 },
    jezzball: { lowerBetter: false, min: 1, max: 10000000 },
    'rivet-rage': { lowerBetter: false, min: 1, max: 10000000 },
    tetris: { lowerBetter: false, min: 1, max: 10000000 },
    'mouse-pacman': { lowerBetter: false, min: 1, max: 10000000 },
    minigolf: { lowerBetter: true, min: 1, max: 999 },
    'space-invaders': { lowerBetter: false, min: 1, max: 10000000 },
    'circuit-breaker': { lowerBetter: false, min: 1, max: 10000000 },
    tidehold: { lowerBetter: false, min: 1, max: 10000000 },
    'marble-noble': { lowerBetter: false, min: 1, max: 20000 }
};

const GAME_IDS = Object.keys(GAMES);

function emptyBoards() {
    return Object.fromEntries(GAME_IDS.map((id) => [id, []]));
}

function isGameId(game) {
    return Object.prototype.hasOwnProperty.call(GAMES, game);
}

function normalizePlayer(player) {
    const initials = String(player || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    return initials.padEnd(3, 'A');
}

function normalizeEntry(entry) {
    if (!entry || typeof entry !== 'object') return null;
    const score = Number(entry.score);
    if (!Number.isFinite(score)) return null;
    return {
        score: Math.floor(score),
        player: normalizePlayer(entry.player),
        date: typeof entry.date === 'string' ? entry.date : new Date().toISOString()
    };
}

function sortScores(game, scores) {
    const lowerBetter = GAMES[game]?.lowerBetter;
    return scores.slice().sort((a, b) => lowerBetter ? a.score - b.score : b.score - a.score);
}

function trimScores(game, scores) {
    return sortScores(game, scores.map(normalizeEntry).filter(Boolean)).slice(0, 10);
}

function validateSubmission(game, score, player) {
    if (!isGameId(game)) return { ok: false, error: 'Unknown game' };
    const value = Number(score);
    if (!Number.isInteger(value)) return { ok: false, error: 'Score must be a whole number' };
    const rules = GAMES[game];
    if (value < rules.min || value > rules.max) return { ok: false, error: 'Score is out of range' };
    return { ok: true, game, score: value, player: normalizePlayer(player) };
}

function qualifies(game, score, board) {
    const rules = GAMES[game];
    if (!rules) return false;
    const value = Number(score);
    if (!Number.isInteger(value) || value < rules.min) return false;
    const scores = Array.isArray(board) ? board : [];
    if (scores.length < 10) return true;
    if (rules.lowerBetter) {
        return value < Math.max(...scores.map((entry) => entry.score));
    }
    return value > Math.min(...scores.map((entry) => entry.score));
}

function insertScore(game, board, entry) {
    const next = trimScores(game, [...(board || []), entry]);
    const accepted = next.some((item) =>
        item.score === entry.score && item.player === entry.player && item.date === entry.date
    );
    return { scores: next, accepted };
}

module.exports = {
    GAMES,
    GAME_IDS,
    emptyBoards,
    isGameId,
    normalizePlayer,
    trimScores,
    validateSubmission,
    qualifies,
    insertScore
};
