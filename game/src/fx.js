// Lanternfall: the table's motion. Tweens, embers, floating numbers, combo
// banners and the screen shake all live here; the renderer only draws what
// this file has already moved.

/** Ease-out cubic: fast at first, settling at the end. */
export function easeOut(t) {
  return 1 - (1 - t) ** 3;
}

/** Ease-in-out: for cards that travel and settle. */
export function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}

/** A small pool of effects, stepped once a frame with seconds of elapsed time. */
export class Effects {
  constructor() {
    this.tweens = [];
    this.particles = [];
    this.floats = [];
    this.banners = [];
    this.shake = 0;
    this.shakePower = 0;
    this.time = 0;
  }

  /** Run `update(progress)` from 0 to 1 over `duration` seconds. */
  tween(duration, update, done = null) {
    this.tweens.push({ t: 0, duration: Math.max(0.001, duration), update, done });
  }

  /** A burst of embers rising from a point. */
  burst(x, y, count, color, power = 1) {
    for (let i = 0; i < count; i += 1) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
      const speed = (40 + Math.random() * 160) * power;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.9,
        size: 1.5 + Math.random() * 3,
        color,
        gravity: 90,
        drag: 1.6,
      });
    }
  }

  /** A number or word drifting up from a point. */
  floatText(x, y, text, color, size = 28, life = 1.2) {
    this.floats.push({ x, y, text, color, size, life, maxLife: life, drift: (Math.random() - 0.5) * 24 });
  }

  /** A combo banner across the middle of the table. */
  banner(label, line, color) {
    this.banners.push({ label, line, color, life: 0, maxLife: 1.4 });
  }

  /** Shake the table for a moment; `power` is in stage pixels. */
  shakeScreen(power, duration = 0.36) {
    this.shake = Math.max(this.shake, duration);
    this.shakePower = Math.max(this.shakePower, power);
  }

  /** The offset to draw the whole table at this frame. */
  shakeOffset() {
    if (this.shake <= 0) return { x: 0, y: 0 };
    const strength = this.shakePower * (this.shake / 0.36);
    return { x: (Math.random() - 0.5) * 2 * strength, y: (Math.random() - 0.5) * 2 * strength };
  }

  /** Advance everything by `dt` seconds. */
  update(dt) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt);
    if (this.shake === 0) this.shakePower = 0;

    this.tweens = this.tweens.filter((tween) => {
      tween.t += dt;
      const progress = Math.min(1, tween.t / tween.duration);
      tween.update(progress);
      if (progress >= 1) {
        if (tween.done) tween.done();
        return false;
      }
      return true;
    });

    this.particles = this.particles.filter((p) => {
      p.life += dt;
      if (p.life >= p.maxLife) return false;
      p.vy += p.gravity * dt;
      p.vx -= p.vx * p.drag * dt;
      p.vy -= p.vy * p.drag * 0.4 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return true;
    });

    this.floats = this.floats.filter((f) => {
      f.life -= dt;
      f.y -= 34 * dt;
      f.x += f.drift * dt;
      return f.life > 0;
    });

    this.banners = this.banners.filter((b) => {
      b.life += dt;
      return b.life < b.maxLife;
    });
  }
}
