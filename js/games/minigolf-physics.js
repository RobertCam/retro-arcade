/**
 * Mini Golf physics — pure 2D simulation with no rendering or DOM dependencies.
 * The game and scripts/validate-minigolf.js run exactly the same code.
 *
 * Units are canvas pixels (Y down) and frames (60 per second). Moving obstacles
 * are functions of time, so a hole is fully determined by (hole, ball, time).
 */
(function (root) {
    const GOLF = {
        BALL_R: 8,
        CUP_R: 14,
        WALL_HALF: 6,
        FRICTION: 0.98,
        STOP_SPEED: 0.1,
        SINK_SPEED: 3.2,
        RESTITUTION: 0.74,
        MAX_POWER: 18,
        STEP: 2.5
    };

    // ── Moving parts ────────────────────────────────────────────────

    function sliderPos(s, time) {
        const k = 0.5 - 0.5 * Math.cos(((time + (s.phase || 0)) / s.period) * Math.PI * 2);
        return { x: s.x1 + (s.x2 - s.x1) * k, y: s.y1 + (s.y2 - s.y1) * k };
    }

    function spinnerArms(s, time) {
        const arms = [];
        const base = (s.rot || 0) + s.speed * time;
        for (let i = 0; i < s.arms; i++) {
            const a = base + (i * Math.PI * 2) / s.arms;
            const inner = s.inner || 0;
            arms.push({
                x1: s.x + Math.cos(a) * inner, y1: s.y + Math.sin(a) * inner,
                x2: s.x + Math.cos(a) * s.len, y2: s.y + Math.sin(a) * s.len,
                angle: a
            });
        }
        return arms;
    }

    // ── Collision helpers ───────────────────────────────────────────

    function bounce(ball, nx, ny, push, restitution, svx, svy) {
        ball.x += nx * push;
        ball.y += ny * push;
        const rvx = ball.vx - (svx || 0);
        const rvy = ball.vy - (svy || 0);
        const dot = rvx * nx + rvy * ny;
        if (dot >= 0) return 0;
        ball.vx -= (1 + restitution) * dot * nx;
        ball.vy -= (1 + restitution) * dot * ny;
        return -dot;
    }

    function hitSegment(ball, x1, y1, x2, y2, half, restitution, surfaceVel) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const lenSq = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((ball.x - x1) * dx + (ball.y - y1) * dy) / lenSq));
        const px = x1 + dx * t;
        const py = y1 + dy * t;
        let nx = ball.x - px;
        let ny = ball.y - py;
        const reach = GOLF.BALL_R + half;
        const dSq = nx * nx + ny * ny;
        if (dSq >= reach * reach) return 0;
        const d = Math.sqrt(dSq);
        if (d > 0.0001) {
            nx /= d;
            ny /= d;
        } else {
            const len = Math.sqrt(lenSq);
            nx = -dy / len;
            ny = dx / len;
        }
        const sv = surfaceVel ? surfaceVel(px, py) : null;
        return bounce(ball, nx, ny, reach - d, restitution, sv ? sv.x : 0, sv ? sv.y : 0);
    }

    function hitBox(ball, cx, cy, w, h, restitution, svx, svy) {
        const lx = ball.x - cx;
        const ly = ball.y - cy;
        const qx = Math.max(-w / 2, Math.min(w / 2, lx));
        const qy = Math.max(-h / 2, Math.min(h / 2, ly));
        const dx = lx - qx;
        const dy = ly - qy;
        const dSq = dx * dx + dy * dy;
        if (dSq >= GOLF.BALL_R * GOLF.BALL_R) return 0;
        if (dSq > 0.0001) {
            const d = Math.sqrt(dSq);
            return bounce(ball, dx / d, dy / d, GOLF.BALL_R - d, restitution, svx, svy);
        }
        // Centre is inside the box: leave by the nearest face
        const px = w / 2 - Math.abs(lx);
        const py = h / 2 - Math.abs(ly);
        if (px < py) return bounce(ball, Math.sign(lx) || 1, 0, px + GOLF.BALL_R, restitution, svx, svy);
        return bounce(ball, 0, Math.sign(ly) || 1, py + GOLF.BALL_R, restitution, svx, svy);
    }

    // ── Surface queries ─────────────────────────────────────────────

    function inRect(x, y, r) {
        return Math.abs(x - r.x) <= r.w / 2 && Math.abs(y - r.y) <= r.h / 2;
    }

    function onBridge(hole, x, y) {
        return hole.bridges.some((b) => inRect(x, y, b));
    }

    function inWater(hole, x, y) {
        for (const w of hole.water) {
            let wet;
            if (w.w) {
                wet = inRect(x, y, w);
            } else {
                const d = Math.hypot(x - w.x, y - w.y);
                wet = d < w.r && d > (w.inner || 0);
            }
            if (wet && !onBridge(hole, x, y)) return true;
        }
        return false;
    }

    /** Acceleration from slopes, mounds and funnels at a point. */
    function terrainForce(hole, x, y) {
        let ax = 0;
        let ay = 0;
        for (const s of hole.slopes) {
            if (inRect(x, y, s)) {
                ax += s.ax || 0;
                ay += s.ay || 0;
            }
        }
        for (const m of hole.mounds) {
            const dx = x - m.x;
            const dy = y - m.y;
            const d = Math.hypot(dx, dy);
            if (d < m.r && d > (m.flat || 0)) {
                // force > 0 pushes off a hill, force < 0 pulls into a bowl
                ax += (dx / d) * m.force;
                ay += (dy / d) * m.force;
            }
        }
        return { ax, ay };
    }

    // ── Simulation ──────────────────────────────────────────────────

    function shoot(ball, angle, power) {
        const p = Math.min(power, GOLF.MAX_POWER);
        ball.lastX = ball.x;
        ball.safeX = ball.x;
        ball.safeY = ball.y;
        ball.lastY = ball.y;
        ball.vx = Math.cos(angle) * p;
        ball.vy = Math.sin(angle) * p;
        ball.isMoving = true;
        ball.still = 0;
        ball.markX = ball.x;
        ball.markY = ball.y;
        ball.pipeLock = 0;
    }

    function halt(ball) {
        ball.vx = 0;
        ball.vy = 0;
        ball.isMoving = false;
    }

    /** A resting ball is knocked along when a slider or spinner reaches it. */
    function nudgeResting(ball, hole, time) {
        ball.vx = 0;
        ball.vy = 0;
        const x = ball.x;
        const y = ball.y;
        collideMovers(ball, hole, time);
        if (ball.x === x && ball.y === y) return false;
        ball.isMoving = true;
        ball.still = 0;
        ball.markX = ball.x;
        ball.markY = ball.y;
        ball.pipeLock = 0;
        return true;
    }

    function collideMovers(ball, hole, time) {
        let impact = 0;
        for (const s of hole.sliders) {
            const a = sliderPos(s, time);
            const b = sliderPos(s, time + 1);
            impact = Math.max(impact, hitBox(ball, a.x, a.y, s.w, s.h, 0.7, b.x - a.x, b.y - a.y));
        }
        for (const s of hole.spinners) {
            const vel = (px, py) => ({ x: -(py - s.y) * s.speed, y: (px - s.x) * s.speed });
            for (const arm of spinnerArms(s, time)) {
                impact = Math.max(impact, hitSegment(ball, arm.x1, arm.y1, arm.x2, arm.y2, s.half || 4, 0.7, vel));
            }
            if (!s.inner) impact = Math.max(impact, hitSegment(ball, s.x, s.y, s.x + 0.01, s.y, 9, 0.7));
        }
        return impact;
    }

    function insideGreen(hole, x, y) {
        const poly = hole.outline;
        let inside = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const [xi, yi] = poly[i];
            const [xj, yj] = poly[j];
            if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
        }
        return inside;
    }

    /**
     * Advance one frame. Returns a list of events:
     * { type: 'bounce'|'bumper'|'sand'|'water'|'pipe'|'boost'|'lip'|'sink', ... }
     */
    function tick(ball, hole, time) {
        const events = [];
        if (!ball.isMoving && !nudgeResting(ball, hole, time)) return events;

        const speed0 = Math.hypot(ball.vx, ball.vy);
        const steps = Math.max(1, Math.ceil(speed0 / GOLF.STEP));
        if (ball.pipeLock > 0) ball.pipeLock--;

        ball.vx *= GOLF.FRICTION;
        ball.vy *= GOLF.FRICTION;

        const slope = terrainForce(hole, ball.x, ball.y);
        ball.vx += slope.ax;
        ball.vy += slope.ay;

        let sanded = false;
        for (const s of hole.sand) {
            if (Math.hypot(ball.x - s.x, ball.y - s.y) < s.r) sanded = true;
        }
        if (sanded) {
            ball.vx *= 0.9;
            ball.vy *= 0.9;
            if (!ball.inSand) events.push({ type: 'sand', x: ball.x, y: ball.y });
        }
        ball.inSand = sanded;

        for (const b of hole.boosts) {
            const inside = inRect(ball.x, ball.y, b);
            if (inside) {
                const s = Math.max(Math.hypot(ball.vx, ball.vy), b.power);
                ball.vx += (Math.cos(b.angle) * s - ball.vx) * 0.35;
                ball.vy += (Math.sin(b.angle) * s - ball.vy) * 0.35;
                if (ball.onBoost !== b) events.push({ type: 'boost', x: ball.x, y: ball.y });
                ball.onBoost = b;
            } else if (ball.onBoost === b) {
                ball.onBoost = null;
            }
        }

        // Cup lip: a slow ball touching the hole rolls towards it
        const cdx0 = hole.holeX - ball.x;
        const cdy0 = hole.holeY - ball.y;
        const cd0 = Math.hypot(cdx0, cdy0) || 0.001;
        const touching = GOLF.CUP_R + GOLF.BALL_R;
        if (cd0 < touching) {
            const pull = cd0 < GOLF.CUP_R ? 0.45 : 0.14;
            ball.vx += (cdx0 / cd0) * pull;
            ball.vy += (cdy0 / cd0) * pull;
        }

        for (let i = 0; i < steps; i++) {
            ball.x += ball.vx / steps;
            ball.y += ball.vy / steps;

            // Cup is tested on every sub-step so quick putts are judged fairly
            const cd = Math.hypot(hole.holeX - ball.x, hole.holeY - ball.y);
            if (cd < GOLF.CUP_R) {
                if (Math.hypot(ball.vx, ball.vy) <= GOLF.SINK_SPEED) {
                    halt(ball);
                    events.push({ type: 'sink' });
                    return events;
                }
                if (!ball.lipped) events.push({ type: 'lip', x: ball.x, y: ball.y });
                ball.lipped = true;
            } else if (cd > touching) {
                ball.lipped = false;
            }

            let impact = 0;
            for (const w of hole.walls) {
                impact = Math.max(impact, hitSegment(ball, w[0], w[1], w[2], w[3], GOLF.WALL_HALF, GOLF.RESTITUTION));
            }
            impact = Math.max(impact, collideMovers(ball, hole, time));
            if (impact > 0.35) events.push({ type: 'bounce', x: ball.x, y: ball.y, power: impact });

            for (const b of hole.bumpers) {
                const dx = ball.x - b.x;
                const dy = ball.y - b.y;
                const d = Math.hypot(dx, dy) || 0.001;
                const reach = b.r + GOLF.BALL_R;
                if (d < reach) {
                    const nx = dx / d;
                    const ny = dy / d;
                    bounce(ball, nx, ny, reach - d, 0.9);
                    if (!b.dead) {
                        const out = ball.vx * nx + ball.vy * ny;
                        const kick = Math.max(0, 3.4 - out);
                        ball.vx += nx * kick;
                        ball.vy += ny * kick;
                    }
                    events.push({ type: b.dead ? 'bounce' : 'bumper', x: b.x, y: b.y, bumper: b, power: 2 });
                }
            }

            // A mover can squeeze the ball against a wall: never let it leave
            if (insideGreen(hole, ball.x, ball.y)) {
                ball.safeX = ball.x;
                ball.safeY = ball.y;
            } else if (ball.safeX !== undefined) {
                ball.x = ball.safeX;
                ball.y = ball.safeY;
                ball.vx *= -0.4;
                ball.vy *= -0.4;
            }

            if (inWater(hole, ball.x, ball.y)) {
                events.push({ type: 'water', x: ball.x, y: ball.y });
                ball.x = ball.lastX;
                ball.y = ball.lastY;
                halt(ball);
                return events;
            }

            if (!ball.pipeLock) {
                for (const p of hole.pipes) {
                    if (Math.hypot(ball.x - p.x, ball.y - p.y) < p.r) {
                        const s = Math.max(p.minSpeed || 3, Math.min(p.maxSpeed || 7, Math.hypot(ball.vx, ball.vy) * 0.85));
                        events.push({ type: 'pipe', from: { x: p.x, y: p.y }, to: { x: p.outX, y: p.outY } });
                        ball.x = p.outX;
                        ball.y = p.outY;
                        ball.vx = Math.cos(p.outAngle) * s;
                        ball.vy = Math.sin(p.outAngle) * s;
                        ball.pipeLock = 20;
                        return events;
                    }
                }
            }
        }

        // Coming to rest. Slopes keep a slow ball rolling; a ball pinned against
        // a wall is caught by the distance check instead.
        const speed = Math.hypot(ball.vx, ball.vy);
        const rest = terrainForce(hole, ball.x, ball.y);
        const pushed = Math.hypot(rest.ax, rest.ay) > 0.012;
        ball.still = (ball.still || 0) + 1;
        if (Math.hypot(ball.x - ball.markX, ball.y - ball.markY) > 4) {
            ball.markX = ball.x;
            ball.markY = ball.y;
            ball.still = 0;
        }
        if ((speed < GOLF.STOP_SPEED && !pushed) || ball.still > 50) {
            halt(ball);
            // A resting ball may never overlap the hole
            if (Math.hypot(hole.holeX - ball.x, hole.holeY - ball.y) <= touching + 1) {
                events.push({ type: 'sink' });
            }
        }
        return events;
    }

    const api = { GOLF, tick, shoot, sliderPos, spinnerArms, inWater, terrainForce };
    root.MinigolfPhysics = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
