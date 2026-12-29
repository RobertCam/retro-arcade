const fs = require('fs');
const http = require('http');
const path = require('path');
const { handleScoresRequest } = require('../lib/scores-api');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 8000;

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8',
    '.ogg': 'audio/ogg',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.map': 'application/json; charset=utf-8'
};

function send(res, status, body, headers = {}) {
    res.writeHead(status, headers);
    res.end(body);
}

function safePath(urlPath) {
    const decoded = decodeURIComponent(urlPath.split('?')[0]);
    const resolved = path.normalize(path.join(ROOT, decoded));
    if (!resolved.startsWith(ROOT)) return null;
    return resolved;
}

function resolveFile(urlPath) {
    const candidates = [];
    const clean = urlPath.split('?')[0];
    if (clean === '/') candidates.push(path.join(ROOT, 'index.html'));
    const direct = safePath(clean);
    if (direct) {
        candidates.push(direct);
        candidates.push(`${direct}.html`);
        candidates.push(path.join(direct, 'index.html'));
    }
    for (const candidate of candidates) {
        if (candidate && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    }
    return null;
}

async function serveApi(req, res) {
    try {
        const result = await handleScoresRequest(req);
        send(res, result.status, JSON.stringify(result.body), {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store'
        });
    } catch (error) {
        send(res, error.status || 500, JSON.stringify({ error: error.message || 'Score request failed' }), {
            'Content-Type': 'application/json; charset=utf-8'
        });
    }
}

const server = http.createServer(async (req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath === '/api/scores') {
        await serveApi(req, res);
        return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
        send(res, 405, 'Method not allowed');
        return;
    }

    const file = resolveFile(urlPath);
    if (!file) {
        const fallback = path.join(ROOT, '404.html');
        const body = fs.existsSync(fallback) ? fs.readFileSync(fallback) : 'Not found';
        send(res, 404, req.method === 'HEAD' ? '' : body, { 'Content-Type': 'text/html; charset=utf-8' });
        return;
    }

    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    if (req.method === 'HEAD') {
        send(res, 200, '', { 'Content-Type': type });
        return;
    }
    send(res, 200, fs.readFileSync(file), { 'Content-Type': type });
});

server.listen(PORT, () => {
    console.log(`Retro Arcade running at http://localhost:${PORT}`);
});
