// Arcade-floor lobby: walk cabinets like standing at upright machines.

const lobbyFloor = {
    index: 0,
    cabinets: []
};

function lobbyModalOpen() {
    return document.getElementById('scores-modal')?.classList.contains('active')
        || document.getElementById('name-entry-modal')?.classList.contains('active');
}

function getLobbyCabinets() {
    return [...document.querySelectorAll('.arcade-cabinet')];
}

function cabinetTitle(cabinet) {
    return cabinet?.querySelector('.marquee-text')?.textContent?.trim() || 'ARCADE';
}

function updateLobbyDock(direction) {
    const cabinet = lobbyFloor.cabinets[lobbyFloor.index];
    const now = document.getElementById('lobby-now');
    if (now) now.textContent = cabinetTitle(cabinet);

    const stick = document.querySelector('.dock-stick');
    if (stick && direction) {
        stick.classList.remove('nudge-left', 'nudge-right');
        void stick.offsetWidth;
        stick.classList.add(direction < 0 ? 'nudge-left' : 'nudge-right');
    }
}

function selectLobbyCabinet(nextIndex, options = {}) {
    const cabinets = lobbyFloor.cabinets;
    if (!cabinets.length) return;

    const count = cabinets.length;
    lobbyFloor.index = ((nextIndex % count) + count) % count;

    cabinets.forEach((cabinet, i) => {
        const selected = i === lobbyFloor.index;
        cabinet.classList.toggle('is-selected', selected);
        cabinet.setAttribute('aria-current', selected ? 'true' : 'false');
    });

    updateLobbyDock(options.direction || 0);

    const selected = cabinets[lobbyFloor.index];
    if (options.scroll && selected) {
        selected.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }
    if (options.focus && selected) {
        selected.focus({ preventScroll: true });
    }
}

function playSelectedCabinet() {
    const cabinet = lobbyFloor.cabinets[lobbyFloor.index];
    if (!cabinet) return;
    cabinet.click();
}

function setupArcadeFloor() {
    lobbyFloor.cabinets = getLobbyCabinets();
    if (!lobbyFloor.cabinets.length) return;

    selectLobbyCabinet(0);

    lobbyFloor.cabinets.forEach((cabinet, i) => {
        cabinet.addEventListener('pointerenter', () => {
            if (isInGameView() || lobbyModalOpen()) return;
            selectLobbyCabinet(i);
        });
        cabinet.addEventListener('focus', () => {
            if (isInGameView() || lobbyModalOpen()) return;
            selectLobbyCabinet(i);
        });
    });

    document.getElementById('lobby-prev')?.addEventListener('click', (e) => {
        e.preventDefault();
        audioManager.unlock().then(() => {
            ensureLobbyAmbient();
            audioManager.playSfx('click');
        });
        selectLobbyCabinet(lobbyFloor.index - 1, { direction: -1, scroll: true, focus: true });
    });

    document.getElementById('lobby-next')?.addEventListener('click', (e) => {
        e.preventDefault();
        audioManager.unlock().then(() => {
            ensureLobbyAmbient();
            audioManager.playSfx('click');
        });
        selectLobbyCabinet(lobbyFloor.index + 1, { direction: 1, scroll: true, focus: true });
    });

    document.getElementById('lobby-start')?.addEventListener('click', (e) => {
        e.preventDefault();
        playSelectedCabinet();
    });

    document.addEventListener('keydown', (e) => {
        if (isInGameView() || lobbyModalOpen()) return;
        if (e.target && (e.target.closest('input') || e.target.closest('textarea'))) return;

        const key = e.code;
        if (key === 'ArrowLeft' || key === 'ArrowUp') {
            e.preventDefault();
            selectLobbyCabinet(lobbyFloor.index - 1, { direction: -1, scroll: true, focus: true });
            audioManager.unlock().then(() => {
                ensureLobbyAmbient();
                audioManager.playSfx('click');
            });
        } else if (key === 'ArrowRight' || key === 'ArrowDown') {
            e.preventDefault();
            selectLobbyCabinet(lobbyFloor.index + 1, { direction: 1, scroll: true, focus: true });
            audioManager.unlock().then(() => {
                ensureLobbyAmbient();
                audioManager.playSfx('click');
            });
        } else if (key === 'Enter' || key === 'Space') {
            if (e.target && e.target.closest('.scores-btn, .mute-btn, .dock-nudge, .dock-start, .close-btn')) return;
            e.preventDefault();
            playSelectedCabinet();
        }
    });
}
