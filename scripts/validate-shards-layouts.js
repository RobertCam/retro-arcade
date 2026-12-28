#!/usr/bin/env node
/** Checks Neon Shards layouts stay playable as levels rise. */

const {
    SHARDS_STEEL,
    shardsBuildLevel,
    shardsBumperCount,
    shardsHitTotal
} = require('../js/games/shards-layouts.js');

const cols = 9;
const names = new Set();
let failed = 0;

function fail(msg) {
    failed++;
    console.error('FAIL', msg);
}

for (let level = 1; level <= 26; level++) {
    const built = shardsBuildLevel(level, cols);
    const { grid, name, rows } = built;
    names.add(name);
    const breakable = [];
    let steel = 0;
    let armor = 0;
    const lines = [];
    for (let r = 0; r < rows; r++) {
        let line = '';
        for (let c = 0; c < cols; c++) {
            const v = grid[r][c];
            line += v === 0 ? '.' : v === SHARDS_STEEL ? '#' : String(v);
            if (v === SHARDS_STEEL) steel++;
            else if (v > 0) {
                breakable.push(v);
                if (v > 1) armor++;
            }
        }
        lines.push(line);
    }
    const hits = shardsHitTotal(grid);
    if (breakable.length < 8) fail(`level ${level} has only ${breakable.length} breakable bricks`);
    if (level === 1 && (steel > 0 || armor > 0 || name !== 'Wall')) fail('level 1 should be a plain wall');
    if (level > 1 && hits <= shardsHitTotal(shardsBuildLevel(1, cols).grid)) fail(`level ${level} is no harder to clear than the opening wall`);
    if (level >= 5 && shardsBumperCount(level) < 1) fail(`level ${level} should have a bumper`);
    if (level >= 5 && armor < 1) fail(`level ${level} should include armored bricks`);
    console.log(`L${String(level).padStart(2, '0')} ${name.padEnd(10)} rows=${rows} bricks=${breakable.length} hits=${hits} armor=${armor} steel=${steel} bumpers=${shardsBumperCount(level)}`);
    console.log(lines.join('\n'));
    console.log('');
}

if (names.size < 10) fail(`only ${names.size} layout names across 26 levels`);

let previousHits = 0;
for (let level = 1; level <= 26; level++) {
    const hits = shardsHitTotal(shardsBuildLevel(level, cols).grid);
    if (level > 1 && hits <= previousHits) fail(`level ${level} is not harder to clear than level ${level - 1} (${hits} <= ${previousHits})`);
    previousHits = hits;
}

const early = shardsBuildLevel(2, cols);
const later = shardsBuildLevel(15, cols);
if (early.name === later.name && JSON.stringify(early.grid) === JSON.stringify(later.grid)) {
    fail('later cycle reused an identical early layout');
}

if (failed) {
    console.error(`${failed} check(s) failed`);
    process.exit(1);
}
console.log('all layout checks passed');
