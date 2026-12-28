/**
 * On-screen touch controls and shared helpers for phone / tablet play.
 */

function isTouchPlay() {
    if (typeof window === 'undefined') return false;
    if (window.matchMedia('(pointer: coarse)').matches) return true;
    if (window.matchMedia('(any-pointer: coarse)').matches) return true;
    return navigator.maxTouchPoints > 0 && window.matchMedia('(hover: none)').matches;
}

function shouldShowTouchControls() {
    return isTouchPlay();
}

function startLabel(kind = 'start') {
    if (!isTouchPlay()) {
        if (kind === 'launch') return 'SPACE TO LAUNCH';
        if (kind === 'again') return 'PLAY AGAIN';
        if (kind === 'siege') return 'PRESS SPACE TO START';
        return 'PRESS SPACE';
    }
    if (kind === 'launch') return 'TAP TO LAUNCH';
    if (kind === 'again') return 'TAP TO PLAY AGAIN';
    return 'TAP TO START';
}

function canvasPoint(canvas, clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const width = canvas.width || rect.width;
    const height = canvas.height || rect.height;
    return {
        x: ((clientX - rect.left) / Math.max(1, rect.width)) * width,
        y: ((clientY - rect.top) / Math.max(1, rect.height)) * height
    };
}

function markTouchPlay() {
    document.documentElement.classList.toggle('is-touch-play', isTouchPlay());
}

if (typeof document !== 'undefined') {
    markTouchPlay();
    window.addEventListener('pointerdown', markTouchPlay, { passive: true });
}

class TouchControls {
    constructor(container, layout) {
        this.container = container;
        this.layout = layout;
        this.handlers = {};
        this.activeKeys = new Set();
        this.pointers = new Map();
        this.element = null;
        this.repeats = new Map();
        this.stick = { x: 0, y: 0, active: false };
        this.render();
    }

    render() {
        this.element = document.createElement('div');
        this.element.className = `touch-controls touch-${this.layout}`;
        this.element.innerHTML = this.buildHTML();
        this.container.appendChild(this.element);
        this.bindEvents();
        if (this.layout === 'stick') this.bindStick();
    }

    buildHTML() {
        if (this.layout === 'breakout') {
            return `
                <button type="button" class="touch-btn touch-action touch-wide" data-action="action" aria-label="Start or launch">GO</button>
            `;
        }
        if (this.layout === 'shooter') {
            return `
                <button type="button" class="touch-btn touch-fire" data-action="fire" aria-label="Fire">FIRE</button>
            `;
        }
        if (this.layout === 'tetris') {
            return `
                <div class="touch-cluster touch-cluster-move">
                    <button type="button" class="touch-btn" data-action="left" data-repeat="1" aria-label="Move left">◀</button>
                    <button type="button" class="touch-btn" data-action="down" data-repeat="1" aria-label="Soft drop">▼</button>
                    <button type="button" class="touch-btn" data-action="right" data-repeat="1" aria-label="Move right">▶</button>
                </div>
                <div class="touch-cluster touch-cluster-act">
                    <button type="button" class="touch-btn" data-action="rotate" aria-label="Rotate">↻</button>
                    <button type="button" class="touch-btn touch-hardDrop" data-action="hardDrop" aria-label="Hard drop">⬇</button>
                </div>
            `;
        }
        if (this.layout === 'maze') {
            return `
                <button type="button" class="touch-btn touch-turn-left" data-action="left" aria-label="Turn left">◀</button>
                <button type="button" class="touch-btn touch-reverse" data-action="reverse" aria-label="Reverse">▼</button>
                <button type="button" class="touch-btn touch-turn-right" data-action="right" aria-label="Turn right">▶</button>
            `;
        }
        if (this.layout === 'stick') {
            return `
                <div class="touch-stick-pad" aria-hidden="true">
                    <i class="touch-stick-knob"></i>
                </div>
                <button type="button" class="touch-btn touch-dash" data-action="dash" aria-label="Dash">DASH</button>
            `;
        }
        if (this.layout === 'jezz') {
            return `
                <button type="button" class="touch-btn touch-flip" data-action="flip" aria-label="Turn wall direction">TURN</button>
            `;
        }
        if (this.layout === 'arena') {
            return `
                <button type="button" class="touch-btn touch-left" data-action="left" aria-label="Move left">◀</button>
                <button type="button" class="touch-btn touch-up" data-action="up" aria-label="Move up">▲</button>
                <button type="button" class="touch-btn touch-down" data-action="down" aria-label="Move down">▼</button>
                <button type="button" class="touch-btn touch-right" data-action="right" aria-label="Move right">▶</button>
                <button type="button" class="touch-btn touch-action" data-action="action" aria-label="Start or pause">⏯</button>
            `;
        }
        return '';
    }

    bindEvents() {
        this.element.querySelectorAll('.touch-btn').forEach((btn) => {
            const action = btn.dataset.action;
            const down = (e) => {
                e.preventDefault();
                e.stopPropagation();
                btn.setPointerCapture?.(e.pointerId);
                this.pointers.set(e.pointerId, action);
                this.activeKeys.add(action);
                btn.classList.add('is-held');
                if (this.handlers.onDown) this.handlers.onDown(action);
                if (btn.dataset.repeat) this.startRepeat(action);
            };
            const up = (e) => {
                e.preventDefault();
                if (this.pointers.get(e.pointerId) !== action) return;
                this.pointers.delete(e.pointerId);
                this.activeKeys.delete(action);
                btn.classList.remove('is-held');
                this.stopRepeat(action);
                if (this.handlers.onUp) this.handlers.onUp(action);
            };
            btn.addEventListener('pointerdown', down);
            btn.addEventListener('pointerup', up);
            btn.addEventListener('pointercancel', up);
            btn.addEventListener('lostpointercapture', up);
        });
    }

    bindStick() {
        const pad = this.element.querySelector('.touch-stick-pad');
        const knob = pad?.querySelector('.touch-stick-knob');
        if (!pad || !knob) return;
        let activeId = null;

        const setFromEvent = (e) => {
            const rect = pad.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            const max = rect.width * 0.38;
            let dx = e.clientX - cx;
            let dy = e.clientY - cy;
            const len = Math.hypot(dx, dy) || 1;
            if (len > max) {
                dx = (dx / len) * max;
                dy = (dy / len) * max;
            }
            this.stick.x = dx / max;
            this.stick.y = dy / max;
            this.stick.active = true;
            knob.style.transform = `translate(${dx}px, ${dy}px)`;
            if (this.handlers.onStick) this.handlers.onStick(this.stick);
        };

        const clear = () => {
            activeId = null;
            this.stick.x = 0;
            this.stick.y = 0;
            this.stick.active = false;
            knob.style.transform = '';
            if (this.handlers.onStick) this.handlers.onStick(this.stick);
        };

        pad.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            activeId = e.pointerId;
            pad.setPointerCapture?.(e.pointerId);
            setFromEvent(e);
        });
        pad.addEventListener('pointermove', (e) => {
            if (activeId !== e.pointerId) return;
            e.preventDefault();
            setFromEvent(e);
        });
        const end = (e) => {
            if (activeId !== e.pointerId) return;
            clear();
        };
        pad.addEventListener('pointerup', end);
        pad.addEventListener('pointercancel', end);
        pad.addEventListener('lostpointercapture', end);
    }

    startRepeat(action) {
        this.stopRepeat(action);
        const delay = setTimeout(() => {
            const tick = setInterval(() => {
                if (this.handlers.onRepeat) this.handlers.onRepeat(action);
            }, 55);
            this.repeats.set(action, { delay: null, tick });
        }, 160);
        this.repeats.set(action, { delay, tick: null });
    }

    stopRepeat(action) {
        const timers = this.repeats.get(action);
        if (!timers) return;
        if (timers.delay) clearTimeout(timers.delay);
        if (timers.tick) clearInterval(timers.tick);
        this.repeats.delete(action);
    }

    on(event, handler) {
        this.handlers[event] = handler;
    }

    isActive(action) {
        return this.activeKeys.has(action);
    }

    setLive(live) {
        this.element?.classList.toggle('is-idle', !live);
    }

    destroy() {
        [...this.repeats.keys()].forEach((action) => this.stopRepeat(action));
        if (this.element && this.element.parentNode) {
            this.element.parentNode.removeChild(this.element);
        }
        this.activeKeys.clear();
        this.pointers.clear();
        this.element = null;
    }
}
