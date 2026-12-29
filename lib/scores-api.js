const { isGameId, validateSubmission } = require('./score-rules');
const { getBoard, getAllBoards, addScore, tooManyPosts } = require('./score-store');

function clientIp(req) {
    const forwarded = req.headers?.['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) return forwarded.split(',')[0].trim();
    return req.socket?.remoteAddress || 'unknown';
}

async function readBody(req) {
    if (req.body && typeof req.body === 'object') return req.body;
    if (typeof req.body === 'string' && req.body) return JSON.parse(req.body);
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    if (!chunks.length) return {};
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function handleScoresRequest(req) {
    const url = new URL(req.url, 'http://localhost');
    const game = url.searchParams.get('game');

    if (req.method === 'GET') {
        if (game) {
            if (!isGameId(game)) return { status: 400, body: { error: 'Unknown game' } };
            return { status: 200, body: { game, scores: await getBoard(game) } };
        }
        return { status: 200, body: { boards: await getAllBoards() } };
    }

    if (req.method === 'POST') {
        if (await tooManyPosts(clientIp(req))) {
            return { status: 429, body: { error: 'Too many scores submitted' } };
        }
        let payload;
        try {
            payload = await readBody(req);
        } catch {
            return { status: 400, body: { error: 'Invalid JSON' } };
        }
        const checked = validateSubmission(payload.game, payload.score, payload.player);
        if (!checked.ok) return { status: 400, body: { error: checked.error } };
        const entry = {
            score: checked.score,
            player: checked.player,
            date: new Date().toISOString()
        };
        const result = await addScore(checked.game, entry);
        return {
            status: 200,
            body: { game: checked.game, scores: result.scores, accepted: result.accepted }
        };
    }

    return { status: 405, body: { error: 'Method not allowed' } };
}

module.exports = { handleScoresRequest };
