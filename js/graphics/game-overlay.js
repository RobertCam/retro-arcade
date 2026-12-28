/**
 * HTML layer pinned exactly over a game canvas, for HUDs and menus.
 * 1em is 1/50 of the canvas width, so layouts scale with the canvas.
 * Clicks pass through unless an element opts in with class "go-click".
 */
class GameOverlay {
    constructor(canvas, id) {
        this.canvas = canvas;
        this.parts = {};
        this.root = document.createElement('div');
        this.root.id = id;
        this.root.className = 'game-overlay';
        const host = canvas.parentElement;
        if (host) {
            if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
            host.appendChild(this.root);
        }
        this.onResize = () => this.place();
        window.addEventListener('resize', this.onResize);
        this.observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(this.onResize) : null;
        this.observer?.observe(canvas);
        if (host) this.observer?.observe(host);
        this.place();
    }

    place() {
        const c = this.canvas;
        const s = this.root.style;
        s.left = `${c.offsetLeft}px`;
        s.top = `${c.offsetTop}px`;
        s.width = `${c.offsetWidth}px`;
        s.height = `${c.offsetHeight}px`;
        s.fontSize = `${c.offsetWidth / 50}px`;
    }

    /** Set the markup of a named part. The DOM is touched only when it changes. */
    set(name, html, className = '') {
        let part = this.parts[name];
        if (!part) {
            part = { el: document.createElement('div'), html: null, cls: null };
            this.root.appendChild(part.el);
            this.parts[name] = part;
        }
        if (part.cls !== className) {
            part.cls = className;
            part.el.className = className;
        }
        if (part.html !== html) {
            part.html = html;
            part.el.innerHTML = html;
            return true;
        }
        return false;
    }

    part(name) {
        return this.parts[name]?.el || null;
    }

    destroy() {
        window.removeEventListener('resize', this.onResize);
        this.observer?.disconnect();
        this.root.remove();
        this.parts = {};
    }
}
