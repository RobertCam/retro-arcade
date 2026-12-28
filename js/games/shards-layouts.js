/**
 * Neon Shards level layouts.
 * Cell codes: 0 empty, 1 glass, 2 tough (2 hits), 3 core (3 hits), 8 steel.
 */

const SHARDS_STEEL = 8;

function shardsBlank(rows, cols) {
    return Array.from({ length: rows }, () => Array(cols).fill(0));
}

function shardsHash(level, row, col) {
    let n = (level * 374761393 + row * 668265263 + col * 1274126177) >>> 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function shardsCount(grid, pred) {
    let n = 0;
    for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
            if (pred(grid[r][c])) n++;
        }
    }
    return n;
}

function shardsLayoutWall(rows, cols) {
    const grid = shardsBlank(rows, cols);
    for (let r = 0; r < rows; r++) grid[r].fill(1);
    return grid;
}

function shardsLayoutPyramid(rows, cols) {
    const grid = shardsBlank(rows, cols);
    const mid = (cols - 1) / 2;
    for (let r = 0; r < rows; r++) {
        const half = ((r + 1) / rows) * (cols / 2);
        for (let c = 0; c < cols; c++) {
            if (Math.abs(c - mid) <= half) grid[r][c] = 1;
        }
    }
    return grid;
}

function shardsLayoutStripes(rows, cols) {
    const grid = shardsBlank(rows, cols);
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (c % 2 === 0) grid[r][c] = 1;
        }
    }
    return grid;
}

function shardsLayoutChecker(rows, cols) {
    const grid = shardsBlank(rows, cols);
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if ((r + c) % 2 === 0) grid[r][c] = 1;
        }
    }
    return grid;
}

function shardsLayoutColumns(rows, cols, level) {
    const grid = shardsBlank(rows, cols);
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (c % 3 === 2) continue;
            grid[r][c] = (level >= 5 && r === 0 && c % 3 === 0) ? SHARDS_STEEL : 1;
        }
    }
    return grid;
}

function shardsLayoutDiamond(rows, cols) {
    const grid = shardsBlank(rows, cols);
    const cx = (cols - 1) / 2;
    const cy = (rows - 1) / 2;
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const nx = Math.abs(c - cx) / Math.max(1, cols / 2);
            const ny = Math.abs(r - cy) / Math.max(1, rows / 2);
            if (nx + ny <= 1.05) grid[r][c] = 1;
        }
    }
    return grid;
}

function shardsLayoutFortress(rows, cols) {
    const grid = shardsLayoutWall(rows, cols);
    const mid = Math.floor(cols / 2);
    for (let r = 0; r < rows; r++) {
        grid[r][0] = SHARDS_STEEL;
        grid[r][cols - 1] = SHARDS_STEEL;
    }
    grid[rows - 1][0] = 0;
    grid[rows - 1][cols - 1] = 0;
    grid[0][mid] = 0;
    if (cols > 6) {
        grid[0][mid - 1] = 0;
        grid[0][Math.min(cols - 1, mid + 1)] = 0;
    }
    return grid;
}

function shardsStamp(grid, r0, c0, h, w, value) {
    for (let r = r0; r < r0 + h; r++) {
        if (r < 0 || r >= grid.length) continue;
        for (let c = c0; c < c0 + w; c++) {
            if (c < 0 || c >= grid[r].length) continue;
            grid[r][c] = value;
        }
    }
}

function shardsLayoutIslands(rows, cols) {
    const grid = shardsBlank(rows, cols);
    const w = Math.max(2, Math.floor(cols / 3));
    const h = Math.max(2, Math.floor(rows / 3));
    shardsStamp(grid, 0, 0, h, w, 1);
    shardsStamp(grid, 0, cols - w, h, w, 1);
    shardsStamp(grid, rows - h, 0, h, w, 1);
    shardsStamp(grid, rows - h, cols - w, h, w, 1);
    const cw = Math.max(2, Math.floor(cols / 3));
    const ch = Math.max(2, Math.floor(rows / 3));
    shardsStamp(grid, Math.floor((rows - ch) / 2), Math.floor((cols - cw) / 2), ch, cw, 1);
    return grid;
}

function shardsLayoutMaze(rows, cols) {
    const grid = shardsBlank(rows, cols);
    for (let r = 0; r < rows; r++) {
        if (r % 2 === 0) {
            grid[r].fill(1);
            continue;
        }
        const gapLeft = Math.floor(r / 2) % 2 === 1;
        for (let c = 0; c < cols; c++) {
            const inGap = gapLeft ? c <= 1 : c >= cols - 2;
            grid[r][c] = inGap ? 0 : SHARDS_STEEL;
        }
    }
    return grid;
}

function shardsLayoutHourglass(rows, cols) {
    const grid = shardsBlank(rows, cols);
    const mid = (cols - 1) / 2;
    for (let r = 0; r < rows; r++) {
        const t = rows === 1 ? 0.5 : r / (rows - 1);
        const pinch = Math.abs(t - 0.5) * 2;
        const half = 1 + pinch * (cols / 2 - 1);
        for (let c = 0; c < cols; c++) {
            if (Math.abs(c - mid) <= half) grid[r][c] = 1;
        }
    }
    return grid;
}

function shardsLayoutCross(rows, cols) {
    const grid = shardsBlank(rows, cols);
    const mr = Math.floor(rows / 2);
    const mc = Math.floor(cols / 2);
    for (let c = 0; c < cols; c++) grid[mr][c] = 1;
    for (let r = 0; r < rows; r++) {
        grid[r][mc] = 1;
        if (mc + 1 < cols) grid[r][mc + 1] = 1;
    }
    shardsStamp(grid, Math.max(0, mr - 1), Math.max(0, mc - 1), 3, 3, 1);
    shardsStamp(grid, 0, 0, 2, 2, 1);
    shardsStamp(grid, 0, cols - 2, 2, 2, 1);
    shardsStamp(grid, rows - 2, 0, 2, 2, 1);
    shardsStamp(grid, rows - 2, cols - 2, 2, 2, 1);
    return grid;
}

function shardsLayoutVault(rows, cols) {
    const grid = shardsLayoutWall(rows, cols);
    const mid = Math.floor(cols / 2);
    for (let c = 0; c < cols; c++) grid[0][c] = SHARDS_STEEL;
    for (let r = 0; r < rows; r++) {
        grid[r][0] = SHARDS_STEEL;
        grid[r][cols - 1] = SHARDS_STEEL;
    }
    grid[rows - 1][mid] = 0;
    if (mid - 1 > 0) grid[rows - 1][mid - 1] = 0;
    if (mid + 1 < cols - 1) grid[rows - 1][mid + 1] = 0;
    for (let r = 1; r < rows - 1; r++) {
        for (let c = 1; c < cols - 1; c++) {
            if (grid[r][c] === 1 && (r === 1 || c === 1 || c === cols - 2)) grid[r][c] = 2;
        }
    }
    return grid;
}

function shardsLayoutSplit(rows, cols, level) {
    const grid = shardsBlank(rows, cols);
    const gap = cols >= 8 ? 1 : 0;
    const mid = Math.floor(cols / 2);
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (Math.abs(c - mid) <= gap) continue;
            grid[r][c] = 1;
        }
    }
    if (level >= 8) {
        for (let r = 1; r < rows - 1; r += 2) {
            if (mid > 0) grid[r][mid] = SHARDS_STEEL;
        }
    }
    return grid;
}

const SHARDS_LAYOUTS = [
    { id: 'wall', name: 'Wall', minRows: 5, build: shardsLayoutWall },
    { id: 'split', name: 'Split', minRows: 6, build: shardsLayoutSplit },
    { id: 'columns', name: 'Columns', minRows: 6, build: shardsLayoutColumns },
    { id: 'fortress', name: 'Fortress', minRows: 6, build: shardsLayoutFortress },
    { id: 'hourglass', name: 'Hourglass', minRows: 7, build: shardsLayoutHourglass },
    { id: 'vault', name: 'Vault', minRows: 7, build: shardsLayoutVault },
    { id: 'diamond', name: 'Diamond', minRows: 6, build: shardsLayoutDiamond },
    { id: 'pyramid', name: 'Pyramid', minRows: 5, build: shardsLayoutPyramid },
    { id: 'stripes', name: 'Stripes', minRows: 5, build: shardsLayoutStripes },
    { id: 'checker', name: 'Checker', minRows: 5, build: shardsLayoutChecker },
    { id: 'cross', name: 'Cross', minRows: 7, build: shardsLayoutCross },
    { id: 'islands', name: 'Islands', minRows: 6, build: shardsLayoutIslands },
    { id: 'maze', name: 'Maze', minRows: 7, build: shardsLayoutMaze }
];

function shardsLayoutForLevel(level) {
    const safe = Math.max(1, level | 0);
    return SHARDS_LAYOUTS[(safe - 1) % SHARDS_LAYOUTS.length];
}

function shardsRowCount(level, layout) {
    // One extra row each level until the field is full height.
    const grown = Math.min(10, 5 + Math.max(0, (Math.max(1, level) | 0) - 1));
    return Math.min(10, Math.max(grown, layout.minRows || 5));
}

function shardsHitTotal(grid) {
    let hits = 0;
    for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
            const v = grid[r][c];
            if (v > 0 && v < SHARDS_STEEL) hits += v;
        }
    }
    return hits;
}

/** Hits needed to clear the level. Level 1 is the opening wall; every later level asks for more. */
function shardsTargetHits(level, cols) {
    const wall = 5 * Math.max(3, cols | 0);
    if (level <= 1) return wall;
    return wall + (level - 1) * 5;
}

function shardsMaxBrickHits(level) {
    if (level < 2) return 1;
    if (level < 5) return 2;
    return 3;
}

function shardsHardenGrid(grid, level) {
    const rows = grid.length;
    const cols = grid[0].length;
    const toughChance = level < 5 ? 0 : Math.min(0.42, 0.1 + (level - 5) * 0.025);
    const coreChance = level < 9 ? 0 : Math.min(0.26, (level - 8) * 0.028);
    const extraSteel = level < 7 ? 0 : Math.min(6, 1 + Math.floor((level - 7) / 2));

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (grid[r][c] !== 1) continue;
            const n = shardsHash(level, r, c);
            if (n < coreChance) grid[r][c] = 3;
            else if (n < coreChance + toughChance) grid[r][c] = 2;
        }
    }

    let placed = 0;
    const candidates = [];
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (grid[r][c] === 1 || grid[r][c] === 2) candidates.push([r, c, shardsHash(level + 19, r, c)]);
        }
    }
    candidates.sort((a, b) => a[2] - b[2]);
    for (const [r, c] of candidates) {
        if (placed >= extraSteel) break;
        if (shardsCount(grid, (v) => v > 0 && v < SHARDS_STEEL) <= 10) break;
        grid[r][c] = SHARDS_STEEL;
        placed++;
    }
}

/**
 * Keep the layout's shape, but never let a later level be a shorter clear than the one before.
 * Spare hits come from tougher bricks first, then from filling holes from the bottom up.
 */
function shardsEscalateGrid(grid, level, target) {
    if (level <= 1) return;
    const maxHits = shardsMaxBrickHits(level);
    const rows = grid.length;
    const width = grid[0].length;

    const breakableCells = () => {
        const cells = [];
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < width; c++) {
                const v = grid[r][c];
                if (v > 0 && v < SHARDS_STEEL) cells.push([r, c, shardsHash(level + 41, r, c)]);
            }
        }
        cells.sort((a, b) => a[2] - b[2]);
        return cells;
    };

    let guard = 0;
    while (shardsHitTotal(grid) < target && guard < rows * width * 4) {
        guard++;
        const cells = breakableCells().filter(([r, c]) => grid[r][c] < maxHits);
        if (!cells.length) break;
        const [r, c] = cells[guard % cells.length];
        grid[r][c] += 1;
    }

    const holes = [];
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < width; c++) {
            if (grid[r][c] === 0) holes.push([r, c, shardsHash(level + 73, r, c)]);
        }
    }
    // Fill lower rows first so the silhouette stays readable at the top.
    holes.sort((a, b) => b[0] - a[0] || a[2] - b[2]);
    for (const [r, c] of holes) {
        if (shardsHitTotal(grid) >= target) break;
        grid[r][c] = 1;
    }

    guard = 0;
    while (shardsHitTotal(grid) < target && guard < rows * width * 4) {
        guard++;
        const cells = breakableCells().filter(([r, c]) => grid[r][c] < maxHits);
        if (!cells.length) break;
        const [r, c] = cells[guard % cells.length];
        grid[r][c] += 1;
    }

    // Steel layouts can run out of breakable hits. Turn surplus steel into cores.
    const steel = [];
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < width; c++) {
            if (grid[r][c] === SHARDS_STEEL) steel.push([r, c, shardsHash(level + 91, r, c)]);
        }
    }
    steel.sort((a, b) => a[2] - b[2]);
    for (const [r, c] of steel) {
        if (shardsHitTotal(grid) >= target) break;
        if (shardsCount(grid, (v) => v === SHARDS_STEEL) <= 2) break;
        grid[r][c] = maxHits;
    }
}

function shardsEnsureBreakable(grid) {
    const breakable = () => shardsCount(grid, (v) => v > 0 && v < SHARDS_STEEL);
    if (breakable() >= 8) return;
    for (let r = 0; r < grid.length && breakable() < 8; r++) {
        for (let c = 0; c < grid[r].length && breakable() < 8; c++) {
            if (grid[r][c] === SHARDS_STEEL) grid[r][c] = 1;
        }
    }
    for (let r = 0; r < grid.length && breakable() < 8; r++) {
        for (let c = 0; c < grid[r].length && breakable() < 8; c++) {
            if (grid[r][c] === 0) grid[r][c] = 1;
        }
    }
}

function shardsBuildLevel(level, cols) {
    const safeCols = Math.max(3, cols | 0);
    const safeLevel = Math.max(1, level | 0);
    const layout = safeCols < 5 ? SHARDS_LAYOUTS[0] : shardsLayoutForLevel(safeLevel);
    const rows = shardsRowCount(safeLevel, layout);
    const grid = layout.build(rows, safeCols, safeLevel);
    if (safeCols >= 5) shardsHardenGrid(grid, safeLevel);
    if (safeCols >= 5 && safeLevel > 1) {
        const previousHits = shardsHitTotal(shardsBuildLevel(safeLevel - 1, safeCols).grid);
        const target = Math.max(shardsTargetHits(safeLevel, safeCols), previousHits + 3);
        shardsEscalateGrid(grid, safeLevel, target);
    }
    shardsEnsureBreakable(grid);
    return { name: layout.name, id: layout.id, rows, cols: safeCols, grid };
}

function shardsBumperCount(level) {
    if (level < 5) return 0;
    if (level < 8) return 1;
    if (level < 12) return 2;
    return 3;
}

function shardsBumpersDrift(level) {
    return level >= 8;
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        SHARDS_LAYOUTS,
        SHARDS_STEEL,
        shardsBuildLevel,
        shardsBumperCount,
        shardsBumpersDrift,
        shardsLayoutForLevel,
        shardsRowCount,
        shardsHitTotal,
        shardsTargetHits
    };
}
