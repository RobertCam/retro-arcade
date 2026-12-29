const fs = require('fs');
const path = require('path');
const { GAME_IDS, emptyBoards, trimScores, insertScore } = require('./score-rules');

const DATA_DIR = path.join(__dirname, '..', '.data');
const DATA_FILE = path.join(DATA_DIR, 'high-scores.json');

function redisConfig() {
    const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
    if (!url || !token) return null;
    return { url: url.replace(/\/$/, ''), token };
}

async function redisCommand(config, command) {
    const response = await fetch(config.url, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${config.token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(command)
    });
    if (!response.ok) {
        throw new Error(`Score store request failed (${response.status})`);
    }
    const payload = await response.json();
    if (payload.error) throw new Error(payload.error);
    return payload.result;
}

function boardKey(game) {
    return `retro-arcade:scores:${game}`;
}

function rateKey(ip) {
    return `retro-arcade:rate:${ip || 'unknown'}`;
}

function readLocalBoards() {
    try {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        const boards = emptyBoards();
        GAME_IDS.forEach((game) => {
            boards[game] = trimScores(game, parsed[game] || []);
        });
        return boards;
    } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        return emptyBoards();
    }
}

function writeLocalBoards(boards) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const temp = `${DATA_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(boards, null, 2));
    fs.renameSync(temp, DATA_FILE);
}

let localWrite = Promise.resolve();

function withLocalLock(task) {
    const run = localWrite.then(task, task);
    localWrite = run.then(() => {}, () => {});
    return run;
}

async function readRedisBoard(config, game) {
    const raw = await redisCommand(config, ['GET', boardKey(game)]);
    if (!raw) return [];
    try {
        return trimScores(game, JSON.parse(raw));
    } catch {
        return [];
    }
}

async function writeRedisBoard(config, game, scores) {
    await redisCommand(config, ['SET', boardKey(game), JSON.stringify(scores)]);
}

async function withRedisLock(config, game, task) {
    const lockKey = `${boardKey(game)}:lock`;
    for (let attempt = 0; attempt < 8; attempt++) {
        const locked = await redisCommand(config, ['SET', lockKey, '1', 'NX', 'EX', '3']);
        if (locked === 'OK') {
            try {
                return await task();
            } finally {
                await redisCommand(config, ['DEL', lockKey]);
            }
        }
        await new Promise((resolve) => setTimeout(resolve, 40));
    }
    throw new Error('Score store is busy');
}

function storeMode() {
    if (redisConfig()) return 'redis';
    if (process.env.VERCEL) return 'unconfigured';
    return 'file';
}

async function getBoard(game) {
    const mode = storeMode();
    if (mode === 'unconfigured') {
        const error = new Error('Shared scores are not configured');
        error.status = 503;
        throw error;
    }
    if (mode === 'redis') return readRedisBoard(redisConfig(), game);
    return withLocalLock(async () => readLocalBoards()[game]);
}

async function getAllBoards() {
    const boards = emptyBoards();
    for (const game of GAME_IDS) {
        boards[game] = await getBoard(game);
    }
    return boards;
}

async function addScore(game, entry) {
    const mode = storeMode();
    if (mode === 'unconfigured') {
        const error = new Error('Shared scores are not configured');
        error.status = 503;
        throw error;
    }

    if (mode === 'redis') {
        const config = redisConfig();
        return withRedisLock(config, game, async () => {
            const current = await readRedisBoard(config, game);
            const result = insertScore(game, current, entry);
            await writeRedisBoard(config, game, result.scores);
            return result;
        });
    }

    return withLocalLock(async () => {
        const boards = readLocalBoards();
        const result = insertScore(game, boards[game], entry);
        boards[game] = result.scores;
        writeLocalBoards(boards);
        return result;
    });
}

async function tooManyPosts(ip) {
    const mode = storeMode();
    if (mode === 'unconfigured') return false;
    if (mode === 'redis') {
        const config = redisConfig();
        const key = rateKey(ip);
        const count = await redisCommand(config, ['INCR', key]);
        if (count === 1) await redisCommand(config, ['EXPIRE', key, '60']);
        return count > 20;
    }
    return withLocalLock(async () => {
        const file = path.join(DATA_DIR, 'rate-limit.json');
        let data = {};
        try {
            data = JSON.parse(fs.readFileSync(file, 'utf8'));
        } catch (error) {
            if (error.code !== 'ENOENT') throw error;
        }
        const now = Date.now();
        const recent = (data[ip] || []).filter((stamp) => now - stamp < 60000);
        recent.push(now);
        data[ip] = recent;
        fs.mkdirSync(DATA_DIR, { recursive: true });
        fs.writeFileSync(file, JSON.stringify(data));
        return recent.length > 20;
    });
}

module.exports = {
    storeMode,
    getBoard,
    getAllBoards,
    addScore,
    tooManyPosts
};
