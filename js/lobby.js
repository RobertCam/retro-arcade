// Lobby controls: arrows move between cabinets, Enter or Space plays the focused one.
// The 3D room (lobby-room.js) follows whichever tile is focused; without it the cover wall shows.

const lobbyFloor = {
    index: 0,
    tiles: [],
    room: null
};

function lobbyModalOpen() {
    return document.getElementById('scores-modal')?.classList.contains('active')
        || document.getElementById('name-entry-modal')?.classList.contains('active');
}

function focusLobbyTile(index) {
    const count = lobbyFloor.tiles.length;
    lobbyFloor.index = (index + count) % count;
    lobbyFloor.tiles[lobbyFloor.index].querySelector('.tile-play').focus();
}

// Nearest cover in the row above or below, measured from the current cover's center.
function lobbyTileInDirection(direction) {
    // The room is one continuous line of cabinets, so up and down step along it too.
    if (lobbyFloor.room && !lobbyFloor.room.compact) return lobbyFloor.index + direction;

    const center = (tile) => {
        const r = tile.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top };
    };
    const from = center(lobbyFloor.tiles[lobbyFloor.index]);
    let best = lobbyFloor.index;
    let bestDistance = Infinity;

    lobbyFloor.tiles.forEach((tile, i) => {
        const to = center(tile);
        const dy = (to.y - from.y) * direction;
        if (dy < 10) return;
        const distance = dy * 10 + Math.abs(to.x - from.x);
        if (distance < bestDistance) {
            bestDistance = distance;
            best = i;
        }
    });
    return best;
}

function setupArcadeFloor() {
    lobbyFloor.tiles = [...document.querySelectorAll('.game-tile')];
    if (!lobbyFloor.tiles.length) return;

    lobbyFloor.tiles.forEach((tile, i) => {
        tile.addEventListener('focusin', () => {
            lobbyFloor.index = i;
            lobbyFloor.room?.select(i);
        });
        tile.addEventListener('click', () => { lobbyFloor.index = i; });
    });

    createArcadeRoom(lobbyFloor.tiles).then((room) => { lobbyFloor.room = room; });

    document.addEventListener('keydown', (e) => {
        if (isInGameView() || lobbyModalOpen()) return;

        const onTile = document.activeElement?.matches('.tile-play');
        if (onTile && (e.code === 'Enter' || e.code === 'Space')) {
            e.preventDefault();
            if (e.repeat) return;
            if (lobbyFloor.room) lobbyFloor.room.launch(lobbyFloor.index);
            else document.activeElement.click();
            return;
        }

        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) return;
        // While someone reads the guide below the room, the arrows scroll the page as usual.
        if (document.getElementById('about')?.getBoundingClientRect().top < innerHeight / 2) return;
        e.preventDefault();

        if (!document.activeElement?.closest('.game-tile')) {
            focusLobbyTile(lobbyFloor.index);
        } else if (e.code === 'ArrowLeft') {
            focusLobbyTile(lobbyFloor.index - 1);
        } else if (e.code === 'ArrowRight') {
            focusLobbyTile(lobbyFloor.index + 1);
        } else {
            focusLobbyTile(lobbyTileInDirection(e.code === 'ArrowUp' ? -1 : 1));
        }

        audioManager.unlock().then(() => {
            if (isInGameView()) return;
            ensureLobbyAmbient();
            audioManager.playSfx('click');
        });
    });
}
