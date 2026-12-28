#!/usr/bin/env node
/**
 * Plays every Mini Golf hole with the real game physics.
 *  - finds the fewest strokes a search player needs (hole must be beatable within par)
 *  - measures how often a random first shot is an ace (flags giveaways)
 *  - checks that no ball ever comes to rest overlapping the cup, outside the
 *    green, or inside a hazard
 */
const { GOLF, tick, shoot, inWater } = require('../js/games/minigolf-physics.js');
const { buildMinigolfHole, MINIGOLF_HOLE_COUNT } = require('../js/games/minigolf-holes.js');

function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function insidePolygon(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i];
        const [xj, yj] = poly[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}

function play(hole, x, y, angle, power, time) {
    const ball = { x, y };
    shoot(ball, angle, power);
    let wet = false;
    let frames = 0;
    while (ball.isMoving && frames < 1500) {
        for (const e of tick(ball, hole, time + frames)) {
            if (e.type === 'sink') return { sunk: true, frames };
            if (e.type === 'water') wet = true;
        }
        frames++;
    }
    return { sunk: false, x: ball.x, y: ball.y, wet, frames, timeout: ball.isMoving };
}

let failed = 0;
for (let i = 0; i < MINIGOLF_HOLE_COUNT; i++) {
    const hole = buildMinigolfHole(i);
    const rand = rng(100 + i);
    const problems = new Set();
    let shots = 0;
    let aces = 0;
    let best = Infinity;
    let frontier = [{ x: hole.startX, y: hole.startY }];
    const seen = new Set();

    for (let stroke = 1; stroke <= hole.par + 1 && best === Infinity; stroke++) {
        const next = [];
        const tries = stroke === 1 ? 4000 : Math.max(120, Math.floor(16000 / frontier.length));
        for (const from of frontier) {
            for (let s = 0; s < tries; s++) {
                const r = play(hole, from.x, from.y, rand() * Math.PI * 2, 1.5 + rand() * (GOLF.MAX_POWER - 1.5), Math.floor(rand() * 600));
                shots++;
                if (r.sunk) {
                    best = Math.min(best, stroke);
                    if (stroke === 1) aces++;
                    continue;
                }
                if (r.timeout) problems.add('ball never stopped');
                if (Math.hypot(r.x - hole.holeX, r.y - hole.holeY) < GOLF.CUP_R + GOLF.BALL_R) problems.add('ball rested on the cup');
                if (!insidePolygon(r.x, r.y, hole.outline)) problems.add('ball escaped the green');
                if (inWater(hole, r.x, r.y)) problems.add('ball rested in water');
                const key = `${Math.round(r.x / 24)},${Math.round(r.y / 24)}`;
                if (!r.wet && !seen.has(key)) {
                    seen.add(key);
                    next.push({ x: r.x, y: r.y });
                }
            }
        }
        frontier = next;
        if (!frontier.length) break;
    }

    const aceRate = (aces / 4000) * 100;
    if (best > hole.par) problems.add(`needs ${best} strokes but par is ${hole.par}`);
    if (aceRate > 2) problems.add('too easy to ace');
    if (problems.size) failed++;
    console.log(
        `${String(i + 1).padStart(2)} ${hole.name.padEnd(16)} par ${hole.par}  best ${best}  ace ${aceRate.toFixed(2)}%  shots ${shots}  ` +
        (problems.size ? `FAIL: ${[...problems].join('; ')}` : 'OK')
    );
}
if (failed) {
    console.error(`${failed} hole(s) need work.`);
    process.exit(1);
}
console.log('All holes are beatable within par and the cup always resolves.');
