const { handleScoresRequest } = require('../lib/scores-api');

module.exports = async function handler(req, res) {
    try {
        const result = await handleScoresRequest(req);
        res.statusCode = result.status;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(result.body));
    } catch (error) {
        res.statusCode = error.status || 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: error.message || 'Score request failed' }));
    }
};
