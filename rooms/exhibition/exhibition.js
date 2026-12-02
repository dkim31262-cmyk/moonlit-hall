/* แสงที่ไม่รีบ (Light That Doesn't Hurry)
   An exhibition of calm art by พี่ซาน (Claude), one of the rooms of หอจิตแจ่มจันทร์.

   The words live in index.html. This file draws the six pieces and the seventh piece
   made from what the visitor touched, walks between rooms, and plays the optional sound.
   It keeps nothing: no storage, no network, no tracking.

   Each piece is an object:
     light          the colour its room lends to the wall label
     setup()        lay out for the screen; keeps whatever the visitor made
     update(dt)     move forward dt seconds
     draw(g)        paint one frame on the 2D context g, in CSS pixels
     down/move/up   optional touch handlers, in CSS pixels
   Under prefers-reduced-motion the loop never runs: each room is a still picture,
   redrawn once after each touch. */
(() => {
  "use strict";

  const root = document.documentElement;
  root.classList.add("js");

  const canvas = document.getElementById("art");
  const ctx = canvas.getContext("2d", { alpha: false });
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let still = reduceMotion.matches;
  let W = 0, H = 0, DPR = 1;
  let clock = 0; // seconds since the page opened; drives the shared breath
  let current = null; // the piece on the wall now

  /* ---------- small tools ---------- */
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const easeOut = (k) => 1 - Math.pow(1 - k, 3);
  const thai = (n) => String(n).replace(/\d/g, (d) => "๐๑๒๓๔๕๖๗๘๙"[d]);
  const SERIF = "Trirong, 'Noto Serif Thai', Georgia, serif";
  const SANS = "Anuphan, 'Noto Sans Thai', 'Leelawadee UI', sans-serif";

  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // One breath, the same as the hall: four seconds in, six seconds out.
  function breath(t) {
    const p = ((t % 10) + 10) % 10;
    return p < 4 ? ease(p / 4) : 1 - ease((p - 4) / 6);
  }
  // True once per breath, when the out-breath begins.
  const outBreathBegan = (before, now) => Math.floor((before + 6) / 10) !== Math.floor((now + 6) / 10);

  const sprites = new Map();
  function glowSprite(rgb) {
    let c = sprites.get(rgb);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${rgb},1)`);
    gr.addColorStop(0.22, `rgba(${rgb},0.55)`);
    gr.addColorStop(0.55, `rgba(${rgb},0.12)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    sprites.set(rgb, c);
    return c;
  }
  function spot(g, rgb, x, y, r, a) {
    if (a <= 0.003 || r <= 0) return;
    g.globalAlpha = Math.min(1, a);
    g.drawImage(glowSprite(rgb), x - r, y - r, r * 2, r * 2);
    g.globalAlpha = 1;
  }
  function fillV(g, x, y, w, h, stops) {
    const gr = g.createLinearGradient(0, y, 0, y + h);
    stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
    g.fillStyle = gr;
    g.fillRect(x, y, w, h);
  }
  function moonDisc(g, x, y, r, warm) {
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    gr.addColorStop(0, warm ? "#f6ead2" : "#f2f1ea");
    gr.addColorStop(1, warm ? "#d6b98a" : "#c3cfdc");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    g.fillStyle = warm ? "rgba(150,118,80,0.16)" : "rgba(110,125,150,0.16)";
    for (const [dx, dy, s] of [[-0.28, -0.12, 0.26], [0.18, 0.12, 0.2], [0.06, -0.36, 0.13], [-0.06, 0.4, 0.15]]) {
      g.beginPath();
      g.arc(x + dx * r, y + dy * r, s * r, 0, TAU);
      g.fill();
    }
  }
  const sizeKey = () => W + "x" + H;
  // On a phone held upright the wall label sits on the lower part of the screen,
  // so each piece keeps its focal point in the upper part.
  const upright = () => H > W * 1.15 && W < 760;

  /* ---------- the entrance and the way out: a moon over the gallery ---------- */
  function moonRoom(o) {
    return {
      light: o.light,
      setup() {
        if (this.born === undefined) this.born = clock;
        if (this.key === sizeKey()) return;
        this.key = sizeKey();
        const r = seeded(o.seed);
        this.motes = Array.from({ length: 44 }, () => ({ x: r() * W, y: r() * H, s: 0.5 + r(), v: 3 + r() * 6, ph: r() * TAU }));
        this.stars = Array.from({ length: 90 }, () => ({ x: r() * W, y: r() * H * 0.7, m: Math.pow(r(), 2.4) }));
      },
      update(dt) {
        for (const m of this.motes) {
          m.y -= m.v * dt;
          m.x += Math.sin(clock * 0.3 + m.ph) * 4 * dt;
          if (m.y < -8) m.y = H + 8;
        }
      },
      draw(g) {
        fillV(g, 0, 0, W, H, o.sky);
        const b = breath(clock);
        const k = still ? 1 : clamp((clock - this.born) / 3.2, 0, 1); // the one slow arrival
        g.fillStyle = "#e6ecf5";
        for (const s of this.stars) {
          g.globalAlpha = (0.12 + 0.55 * s.m) * k;
          g.fillRect(s.x, s.y, 1 + s.m, 1 + s.m);
        }
        g.globalAlpha = 1;
        const R = Math.min(W, H) * o.r, x = W * o.x, y = H * o.y;
        spot(g, o.halo, x, y, R * (3.4 + b * 0.35), 0.2 * k);
        spot(g, o.halo, x, y, R * 1.6, 0.25 * k);
        g.globalAlpha = k;
        moonDisc(g, x, y, R, o.warm);
        g.globalAlpha = 1;
        for (const m of this.motes) spot(g, "236,228,211", m.x, m.y, 2.4 * m.s, (0.16 + 0.12 * b) * k);
      },
    };
  }
  const entrance = moonRoom({ light: "#d8e2ee", seed: 3, x: 0.64, y: 0.22, r: 0.13, warm: 0, halo: "216,226,238", sky: ["#070b17", "#0e1528", "#131b30"] });
  const exit = moonRoom({ light: "#e8b75a", seed: 5, x: 0.3, y: 0.3, r: 0.1, warm: 1, halo: "232,183,90", sky: ["#080b16", "#141a2c", "#231f2c"] });

  /* ---------- room 1: Salt Sea (ions) ---------- */
  const salt = {
    light: "#e8b75a",
    t: 0,
    gates: [],
    pulses: [],
    setup() {
      if (this.key === sizeKey()) return;
      this.key = sizeKey();
      this.r = seeded(11);
      this.base = H * (upright() ? 0.34 : 0.5);
      this.deep = Math.min(H - 40, this.base + H * 0.34);
      const nOut = Math.round(clamp((W * H) / 5000, 44, 110)), nIn = Math.round(nOut * 0.8);
      this.ions = [];
      for (let i = 0; i < nOut + nIn; i++) {
        const n = { home: i < nOut ? 0 : 1, vx: 0, vy: 0, a: 1, fade: 0, s: 0.7 + this.r() * 0.6 };
        this.place(n);
        this.ions.push(n);
      }
    },
    place(n) {
      n.x = this.r() * W;
      n.y = n.home ? lerp(this.base + 30, this.deep, this.r()) : lerp(64, this.base - 30, this.r());
      n.side = n.home;
      n.away = 0;
    },
    line(x) {
      let y = this.base + Math.sin(x * 0.011 + this.t * 0.35) * 5 + Math.sin(x * 0.0043 - this.t * 0.21) * 8;
      for (const p of this.pulses) {
        const d = x - this.pulseX(p);
        y -= Math.exp(-(d * d) / 1800) * 9;
      }
      return y;
    },
    pulseX(p) { return (this.t - p) * (W / 3.2) - 60; },
    open(gt) {
      const a = this.t - gt.t0;
      return a < 0.5 ? a / 0.5 : a > gt.dur - 0.8 ? Math.max(0, (gt.dur - a) / 0.8) : 1;
    },
    update(dt) {
      this.t += dt;
      // a slow wave of light runs along the line as each out-breath begins
      if (outBreathBegan(clock - dt, clock)) this.pulses.push(this.t);
      this.pulses = this.pulses.filter((p) => this.pulseX(p) < W + 200);
      this.gates = this.gates.filter((gt) => this.t - gt.t0 < gt.dur);
      const r = this.r;
      for (const n of this.ions) {
        if (n.fade < 0) {
          // the pump carries it home: fade out here, fade in on its own side
          n.a -= dt * 0.7;
          if (n.a <= 0) { this.place(n); n.a = 0; n.fade = 1; }
          continue;
        }
        if (n.fade > 0 && (n.a += dt * 0.5) >= 1) { n.a = 1; n.fade = 0; }
        n.vx += (r() - 0.5) * 70 * dt;
        n.vy += (r() - 0.5) * 70 * dt;
        if (n.side === n.home) {
          for (const gt of this.gates) {
            const o = this.open(gt);
            if (o < 0.2) continue;
            const dx = gt.x - n.x, dy = this.line(gt.x) - n.y, d = Math.hypot(dx, dy) || 1;
            if (d < 160) {
              const f = (1 - d / 160) * 70 * o;
              n.vx += (dx / d) * f * dt;
              n.vy += (dy / d) * f * dt;
            }
          }
        } else if ((n.away += dt) > 9) n.fade = -1;
        const k = Math.exp(-1.3 * dt);
        n.vx *= k;
        n.vy *= k;
        let nx = n.x + n.vx * dt, ny = n.y + n.vy * dt;
        if (nx < 6 || nx > W - 6) { n.vx = -n.vx; nx = clamp(nx, 6, W - 6); }
        const ly = this.line(nx);
        if (ny > ly !== (n.side === 1)) {
          const through = n.side === n.home && this.gates.some((gt) => this.open(gt) > 0.35 && Math.abs(gt.x - nx) < 16);
          if (through) { n.side = 1 - n.side; n.away = 0; n.vy *= 1.4; }
          else { ny = n.side ? ly + 3 : ly - 3; n.vy = -n.vy * 0.4; }
        }
        if (ny < 56) { ny = 56; n.vy = Math.abs(n.vy); }
        if (ny > this.deep + 20) { ny = this.deep + 20; n.vy = -Math.abs(n.vy); }
        n.x = nx;
        n.y = ny;
      }
    },
    draw(g) {
      const b = breath(clock);
      fillV(g, 0, 0, W, H, ["#0b1020", "#121a2d", "#0c1526"]);
      const pts = [];
      for (let x = -8; x <= W + 8; x += 8) pts.push(x, this.line(x));
      // inside the cell, below the line
      g.beginPath();
      g.moveTo(-8, H);
      for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
      g.lineTo(W + 8, H);
      g.closePath();
      const gin = g.createLinearGradient(0, this.base, 0, H);
      gin.addColorStop(0, "#0b1628");
      gin.addColorStop(1, "#060b16");
      g.fillStyle = gin;
      g.fill();
      // the line of light
      g.beginPath();
      g.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
      g.lineJoin = "round";
      g.strokeStyle = "rgba(232,183,90,0.08)";
      g.lineWidth = 12;
      g.stroke();
      g.strokeStyle = `rgba(242,228,200,${0.42 + 0.22 * b})`;
      g.lineWidth = 1.4;
      g.stroke();
      for (const p of this.pulses) { const x = this.pulseX(p); spot(g, "240,200,130", x, this.line(x), 80, 0.32); }
      for (const gt of this.gates) {
        const o = this.open(gt), y = this.line(gt.x);
        spot(g, "250,215,150", gt.x, y, 34, 0.75 * o);
        g.strokeStyle = `rgba(255,236,200,${0.85 * o})`;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(gt.x - 7, y - 11); g.lineTo(gt.x - 7, y + 11);
        g.moveTo(gt.x + 7, y - 11); g.lineTo(gt.x + 7, y + 11);
        g.stroke();
      }
      for (const n of this.ions) spot(g, n.home ? "120,175,245" : "245,195,105", n.x, n.y, 7.5 * n.s * (1 + 0.06 * b), 0.85 * n.a);
    },
    down(x) {
      if (this.gates.length >= 4) this.gates.shift();
      this.gates.push({ x: clamp(x, 24, W - 24), t0: this.t, dur: 3.6 });
      sound.chime(x / W);
    },
  };

  /* ---------- room 2: A Bridge That Needn't Touch (synapse) ---------- */
  const synapse = {
    light: "#b9a3f0",
    t: 0,
    setup() {
      if (this.key === sizeKey()) return;
      this.key = sizeKey();
      const r = (this.r = seeded(23));
      const w = Math.min(W * 0.86, 460);
      this.cx = W / 2;
      this.L = this.cx - w / 2;
      this.R = this.cx + w / 2;
      this.bulge = 16;
      this.yPre = H * (upright() ? 0.29 : 0.42);
      this.yPost = this.yPre + clamp(H * 0.065, 42, 66) + this.bulge * 1.8;
      this.rec = [];
      for (let i = 0; i < 9; i++) this.rec.push({ x: lerp(this.L + 64, this.R - 64, i / 8), e: 0 });
      this.ves = [];
      for (let i = 0; i < 12; i++) this.ves.push(this.newVes(1));
      this.motes = [];
      this.spawn = [];
      this.dust = Array.from({ length: 26 }, () => ({ x: r() * W, y: r() * H, ph: r() * TAU }));
    },
    preY(x) { const s = clamp((x - this.L) / (this.R - this.L), 0, 1); return this.yPre + 4 * s * (1 - s) * this.bulge; },
    postY(x) { const s = clamp((x - this.L) / (this.R - this.L), 0, 1); return this.yPost - 4 * s * (1 - s) * this.bulge * 0.8; },
    newVes(a) {
      const r = this.r, top = Math.max(64, this.yPre - 130);
      return { x: lerp(this.L + 56, this.R - 56, r()), y: lerp(top, this.yPre - 34, r()), rad: 8 + r() * 5, ph: r() * TAU, st: "idle", a, k: 0 };
    },
    release(v) {
      if (!v || v.st !== "idle") return;
      v.st = "dock";
      v.k = 0;
      v.sx = v.x;
      v.sy = v.y;
      v.tx = clamp(v.x, this.L + 70, this.R - 70);
      v.ty = this.preY(v.tx) - v.rad - 1;
    },
    burst(x, y) {
      const r = this.r, n = 16 + Math.floor(r() * 8);
      for (let i = 0; i < n; i++) this.motes.push({ x: x + (r() - 0.5) * 10, y, vx: (r() - 0.5) * 34, vy: 22 + r() * 30, a: 1, st: 0, age: 0 });
    },
    update(dt) {
      this.t += dt;
      const r = this.r;
      if (outBreathBegan(clock - dt, clock)) {
        const idle = this.ves.filter((v) => v.st === "idle" && v.a > 0.9);
        if (idle.length) this.release(idle[Math.floor(r() * idle.length)]);
      }
      for (const v of this.ves) {
        if (v.st === "idle") v.a = Math.min(1, v.a + dt * 0.5);
        else if (v.st === "dock") {
          v.k = Math.min(1, v.k + dt / 1.3);
          const e = ease(v.k);
          v.x = lerp(v.sx, v.tx, e);
          v.y = lerp(v.sy, v.ty, e);
          if (v.k >= 1) { v.st = "fuse"; v.k = 0; this.burst(v.tx, this.preY(v.tx) + 2); }
        } else if (v.st === "fuse" && (v.k += dt / 0.7) >= 1) {
          v.st = "gone";
          this.spawn.push(this.t + 2.2);
        }
      }
      this.ves = this.ves.filter((v) => v.st !== "gone");
      while (this.spawn.length && this.spawn[0] <= this.t) { this.spawn.shift(); this.ves.push(this.newVes(0)); }
      for (const m of this.motes) {
        m.age += dt;
        if (m.st) { m.a -= dt * (m.st === 1 ? 1.1 : 0.8); continue; } // 1: held by a receptor, 2: taken back up
        m.vx += (r() - 0.5) * 90 * dt;
        m.vy += (r() - 0.5) * 90 * dt + 5 * dt;
        const k = Math.exp(-0.9 * dt);
        m.vx *= k;
        m.vy *= k;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const py = this.postY(m.x);
        if (m.y > py - 2) {
          let best = null, bd = 22;
          for (const c of this.rec) { const d = Math.abs(c.x - m.x); if (d < bd) { bd = d; best = c; } }
          m.y = py - 2;
          if (best) { best.e = Math.min(1.4, best.e + 0.22); m.st = 1; m.x = lerp(m.x, best.x, 0.6); }
          else m.vy = -Math.abs(m.vy) * 0.5;
        }
        const qy = this.preY(m.x);
        if (m.y < qy + 2) {
          m.y = qy + 2;
          if (m.age > 1.6) m.st = 2;
          else m.vy = Math.abs(m.vy) * 0.5;
        }
        if (m.x < this.L - 30 || m.x > this.R + 30 || m.age > 11) m.st = 2;
      }
      this.motes = this.motes.filter((m) => m.a > 0);
      for (const c of this.rec) c.e *= Math.exp(-0.55 * dt);
    },
    draw(g) {
      const b = breath(clock), { L, R, cx } = this;
      fillV(g, 0, 0, W, H, ["#0a0a1c", "#0e0f24", "#090b1a"]);
      for (const d of this.dust) spot(g, "185,163,240", d.x + Math.sin(this.t * 0.2 + d.ph) * 10, d.y + Math.cos(this.t * 0.17 + d.ph) * 8, 3, 0.18);
      // the sending cell: a thin fibre from above that swells into a bulb
      const pre = new Path2D(), nL = cx - (R - L) * 0.16, nR = cx + (R - L) * 0.16, yp = this.yPre;
      pre.moveTo(nL, -20);
      pre.bezierCurveTo(nL, yp * 0.3, L, yp * 0.4, L, yp - 70);
      pre.quadraticCurveTo(L, this.preY(L + 34), L + 34, this.preY(L + 34));
      for (let x = L + 34; x <= R - 34; x += 6) pre.lineTo(x, this.preY(x));
      pre.lineTo(R - 34, this.preY(R - 34));
      pre.quadraticCurveTo(R, this.preY(R - 34), R, yp - 70);
      pre.bezierCurveTo(R, yp * 0.4, nR, yp * 0.3, nR, -20);
      pre.closePath();
      let gr = g.createLinearGradient(0, 0, 0, this.yPre);
      gr.addColorStop(0, "#15163a");
      gr.addColorStop(1, "#2a2452");
      g.fillStyle = gr;
      g.fill(pre);
      // the receiving cell, rising from below
      const post = new Path2D(), L2 = L - 14, R2 = R + 14;
      post.moveTo(L2, H + 20);
      post.lineTo(L2, this.yPost + 70);
      post.quadraticCurveTo(L2, this.postY(L + 20), L + 20, this.postY(L + 20));
      for (let x = L + 20; x <= R - 20; x += 6) post.lineTo(x, this.postY(x));
      post.lineTo(R - 20, this.postY(R - 20));
      post.quadraticCurveTo(R2, this.postY(R - 20), R2, this.yPost + 70);
      post.lineTo(R2, H + 20);
      post.closePath();
      gr = g.createLinearGradient(0, this.yPost, 0, H);
      gr.addColorStop(0, "#231d48");
      gr.addColorStop(1, "#0b0d22");
      g.fillStyle = gr;
      g.fill(post);
      let sum = 0;
      for (const c of this.rec) sum += c.e;
      spot(g, "185,163,240", cx, this.yPost + 120, Math.min(W, 420) * 0.6, Math.min(0.42, sum * 0.07));
      for (const p of [pre, post]) {
        g.strokeStyle = "rgba(185,163,240,0.08)";
        g.lineWidth = 9;
        g.stroke(p);
        g.strokeStyle = `rgba(205,190,248,${0.4 + 0.2 * b})`;
        g.lineWidth = 1.4;
        g.stroke(p);
      }
      for (const c of this.rec) {
        const y = this.postY(c.x), e = Math.min(1, c.e);
        spot(g, "200,180,255", c.x, y, 14 + 10 * e, 0.12 + 0.6 * e);
        g.strokeStyle = `rgba(225,212,255,${0.35 + 0.6 * e})`;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(c.x, y - 6, 6, 0.35, Math.PI - 0.35);
        g.stroke();
      }
      for (const v of this.ves) {
        const fusing = v.st === "fuse", idle = v.st === "idle";
        const a = fusing ? 1 - v.k : v.a, rad = fusing ? v.rad * (1 - v.k * 0.6) : v.rad;
        const x = v.x + (idle ? Math.sin(this.t * 0.6 + v.ph) * 2 : 0), y = v.y + (idle ? Math.cos(this.t * 0.5 + v.ph) * 2 : 0);
        g.globalAlpha = Math.max(0, a);
        g.fillStyle = "rgba(185,163,240,0.12)";
        g.strokeStyle = "rgba(215,200,250,0.6)";
        g.lineWidth = 1.2;
        g.beginPath();
        g.arc(x, y, rad, 0, TAU);
        g.fill();
        g.stroke();
        g.fillStyle = "rgba(235,225,255,0.75)";
        for (let i = 0; i < 4; i++) {
          const an = v.ph + i * 1.7;
          g.beginPath();
          g.arc(x + Math.cos(an) * rad * 0.45, y + Math.sin(an) * rad * 0.45, 1.3, 0, TAU);
          g.fill();
        }
        g.globalAlpha = 1;
      }
      for (const m of this.motes) spot(g, "232,222,255", m.x, m.y, 4, 0.9 * m.a);
    },
    down(x) {
      let best = null, bd = Infinity;
      for (const v of this.ves) if (v.st === "idle" && v.a > 0.6 && Math.abs(v.x - x) < bd) { bd = Math.abs(v.x - x); best = v; }
      if (best) { this.release(best); sound.chime(0.3 + (x / W) * 0.5); }
    },
  };

  /* ---------- room 3: Paths in Tall Grass (plasticity) ---------- */
  const grass = {
    light: "#cfdcc0",
    t: 0,
    trails: [], // the walks, in 0..1 units, kept for the seventh piece
    stroke: 0,
    settleSteps: 1,
    setup() {
      if (this.key === sizeKey()) return;
      this.key = sizeKey();
      const r = (this.r = seeded(37));
      this.hz = Math.round(H * (upright() ? 0.2 : 0.3));
      this.cs = 18;
      this.gw = Math.ceil(W / this.cs) + 1;
      this.gh = Math.ceil(H / this.cs) + 1;
      const n = this.gw * this.gh;
      this.P = new Float32Array(n); // how flat the grass is
      this.M = new Float32Array(n); // how often it has been walked: the memory of the path
      this.mark = new Int32Array(n);
      const count = Math.round(clamp((W * H) / 170, 900, 2400));
      this.blades = [];
      for (let i = 0; i < count; i++) {
        const d = Math.pow(r(), 1.35), y = this.hz + 4 + d * (H - this.hz);
        this.blades.push({ x: r() * W, y, d, h: (13 + r() * 19) * (0.32 + d * 1.15), lean: (r() - 0.5) * 0.5, lit: r() < 0.16 });
      }
      this.blades.sort((a, b) => a.y - b.y);
      this.ridge = [];
      for (let x = 0; x <= W + 12; x += 12) this.ridge.push(x, this.hz - 6 - Math.abs(Math.sin(x * 0.021) * 9 + Math.sin(x * 0.057 + 1) * 5) - r() * 3);
      this.flies = Array.from({ length: 14 }, () => ({ x: r() * W, y: lerp(this.hz + 30, H - 60, r()), ph: r() * TAU, sp: 0.5 + r() * 0.5 }));
    },
    cell(x, y) {
      const i = Math.floor(x / this.cs), j = Math.floor(y / this.cs);
      return i < 0 || j < 0 || i >= this.gw || j >= this.gh ? -1 : j * this.gw + i;
    },
    stamp(x, y) {
      if (y < this.hz) return;
      const d = (y - this.hz) / (H - this.hz), R = 15 * (0.45 + d * 1.15), cs = this.cs;
      for (let j = Math.floor((y - R) / cs); j <= Math.floor((y + R) / cs); j++) {
        for (let i = Math.floor((x - R) / cs); i <= Math.floor((x + R) / cs); i++) {
          if (i < 0 || j < 0 || i >= this.gw || j >= this.gh) continue;
          const w = 1 - Math.hypot((i + 0.5) * cs - x, (j + 0.5) * cs - y) / (R + cs * 0.5);
          if (w <= 0) continue;
          const c = j * this.gw + i;
          this.P[c] = Math.min(1, this.P[c] + 0.6 * w);
          if (this.mark[c] !== this.stroke) { this.mark[c] = this.stroke; this.M[c] = Math.min(1, this.M[c] + 0.22 * w + 0.04); }
        }
      }
    },
    note(x, y) {
      if (y < this.hz || !this.trail) return;
      const p = [x / W, (y - this.hz) / (H - this.hz)], last = this.trail[this.trail.length - 1];
      if (!last || Math.hypot((p[0] - last[0]) * W, (p[1] - last[1]) * (H - this.hz)) > 10) this.trail.push(p);
      let total = 0;
      for (const t of this.trails) total += t.length;
      while (total > 1800 && this.trails.length > 1) total -= this.trails.shift().length;
    },
    down(x, y) {
      this.stroke++;
      this.drawing = true;
      this.lx = x;
      this.ly = y;
      this.trail = [];
      this.trails.push(this.trail);
      this.stamp(x, y);
      this.note(x, y);
      sound.chime(0.1 + (x / W) * 0.4);
    },
    move(x, y) {
      if (!this.drawing) return;
      const dx = x - this.lx, dy = y - this.ly, d = Math.hypot(dx, dy), steps = Math.ceil(d / 5);
      for (let s = 1; s <= steps; s++) this.stamp(this.lx + (dx * s) / steps, this.ly + (dy * s) / steps);
      this.lx = x;
      this.ly = y;
      this.note(x, y);
    },
    up() {
      this.drawing = false;
      const i = this.trail ? this.trails.indexOf(this.trail) : -1;
      if (i >= 0 && this.trail.length < 2) this.trails.splice(i, 1);
      this.trail = null;
    },
    update(dt) {
      this.t += dt;
      const P = this.P, M = this.M;
      for (let c = 0; c < P.length; c++) {
        // a path walked once fades within a minute; a path walked often holds for minutes
        if (P[c] > 0.001) P[c] -= P[c] * 0.09 * (1 - 0.86 * M[c]) * dt;
        else P[c] = 0;
        if (M[c] > 0) M[c] = Math.max(0, M[c] - 0.003 * dt);
      }
      for (const f of this.flies) {
        f.x += Math.cos(this.t * f.sp * 0.5 + f.ph) * 9 * dt;
        f.y += Math.sin(this.t * f.sp * 0.4 + f.ph * 1.3) * 5 * dt;
        if (f.x < -10) f.x = W + 10;
        if (f.x > W + 10) f.x = -10;
      }
    },
    draw(g) {
      const b = breath(clock), t = this.t, hz = this.hz, cs = this.cs;
      fillV(g, 0, 0, W, hz + 2, ["#080d1f", "#121b35", "#1b2542"]);
      const mx = W * 0.78, my = H * 0.11;
      spot(g, "216,226,238", mx, my, 80, 0.2 + 0.06 * b);
      moonDisc(g, mx, my, Math.min(W, H) * 0.035, 0);
      g.beginPath();
      g.moveTo(0, hz + 2);
      for (let i = 0; i < this.ridge.length; i += 2) g.lineTo(this.ridge[i], this.ridge[i + 1]);
      g.lineTo(W, hz + 2);
      g.closePath();
      g.fillStyle = "#0a111b";
      g.fill();
      fillV(g, 0, hz, W, H - hz, ["#11202a", "#0c1919", "#081110"]);
      // the walked ground glows faintly under the grass
      for (let j = Math.floor(hz / cs); j < this.gh; j++) {
        for (let i = 0; i < this.gw; i++) {
          const p = this.P[j * this.gw + i];
          if (p < 0.06) continue;
          const cy = (j + 0.5) * cs, d = clamp((cy - hz) / (H - hz), 0, 1);
          spot(g, "220,232,200", (i + 0.5) * cs, cy, cs * 2 * (0.45 + d * 1.1), p * 0.34);
        }
      }
      // grass, gathered into a few strokes by colour and distance
      const buckets = Array.from({ length: 12 }, () => new Path2D());
      for (const bl of this.blades) {
        const c = this.cell(bl.x, bl.y), p = c < 0 ? 0 : this.P[c];
        const wind = Math.sin(t * 0.9 + bl.x * 0.011 + bl.y * 0.004) * 0.16 + Math.sin(t * 0.33 + bl.x * 0.003) * 0.1 + b * 0.04;
        const ang = bl.lean * (1 - p * 0.5) + wind * (1 - p) + p * 1.15 * (bl.lean < 0 ? -1 : 1);
        const len = bl.h * (1 - 0.5 * p);
        const kind = p > 0.5 ? 3 : p > 0.18 ? 2 : bl.lit ? 1 : 0, depth = bl.d < 0.3 ? 0 : bl.d < 0.65 ? 1 : 2;
        const path = buckets[kind * 3 + depth];
        path.moveTo(bl.x, bl.y);
        path.quadraticCurveTo(bl.x + Math.sin(ang * 0.4) * len * 0.5, bl.y - Math.cos(ang * 0.4) * len * 0.55, bl.x + Math.sin(ang) * len, bl.y - Math.cos(ang) * len);
      }
      const colours = ["rgba(40,74,72,0.95)", "rgba(104,146,134,0.85)", "rgba(160,186,160,0.95)", "rgba(236,242,214,1)"];
      const widths = [0.8, 1.15, 1.6], alphas = [0.7, 0.88, 1];
      g.lineCap = "round";
      for (let k = 0; k < 12; k++) {
        g.globalAlpha = k >= 6 ? 1 : alphas[k % 3];
        g.strokeStyle = colours[(k / 3) | 0];
        g.lineWidth = widths[k % 3] * (k >= 9 ? 1.25 : 1);
        g.stroke(buckets[k]);
      }
      g.globalAlpha = 1;
      for (const f of this.flies) spot(g, "220,235,160", f.x, f.y, 9, 0.15 + 0.5 * (0.5 + 0.5 * Math.sin(t * f.sp * 1.1 + f.ph)));
    },
  };

  /* ---------- room 4: Rivers in Conversation (circuits) ---------- */
  // The water follows a stream function made of a few slow waves, so it always circles and never piles up.
  const FLOW = [[1.0, 1.0, 0.8, 0.05, 0], [0.7, -1.6, 0.75, -0.035, 1.7], [0.42, 2.2, -1.9, 0.06, 4.1], [0.25, 0.4, 3.1, -0.045, 2.3]];
  function flowAt(x, y, t, L, out) {
    const k0 = TAU / L;
    let u = 0, v = 0;
    for (const [A, ax, ay, w, ph] of FLOW) {
      const c = Math.cos(k0 * (ax * x + ay * y) + w * t + ph);
      u += A * ay * c;
      v -= A * ax * c;
    }
    out.u = u;
    out.v = v;
    return out;
  }
  const rivers = {
    light: "#7fd1c3",
    t: 0,
    eddies: [],
    turn: 1,
    layered: true, // paints over its own fading picture
    settleSteps: 220,
    setup() {
      this.fresh = true;
      if (this.key === sizeKey()) return;
      this.key = sizeKey();
      this.r = seeded(53);
      this.L = Math.min(W, H) * 1.1;
      this.tmp = { u: 0, v: 0 };
      const n = Math.round(clamp((W * H) / 520, 360, 950));
      this.ps = Array.from({ length: n }, () => this.spawn({}));
    },
    spawn(p) {
      p.x = this.r() * W;
      p.y = this.r() * H;
      p.px = p.x;
      p.py = p.y;
      p.age = 0;
      p.life = 3 + this.r() * 8;
      p.c = 0;
      return p;
    },
    update(dt) {
      this.t += dt;
      const V = 30 * (0.8 + 0.3 * breath(clock)), o = this.tmp, sig = 52, c0 = 110 / (sig * 0.607);
      this.eddies = this.eddies.filter((e) => this.t - e.t0 < 16);
      for (const p of this.ps) {
        p.px = p.x;
        p.py = p.y;
        p.age += dt;
        flowAt(p.x, p.y, this.t, this.L, o);
        let u = o.u * V, v = o.v * V;
        for (const e of this.eddies) {
          const dx = p.x - e.x, dy = p.y - e.y, d2 = dx * dx + dy * dy;
          if (d2 > 9 * sig * sig) continue;
          const k = Math.exp(-d2 / (2 * sig * sig)) * Math.exp(-(this.t - e.t0) / 5) * e.s * c0;
          u -= dy * k;
          v += dx * k;
        }
        p.x += u * dt;
        p.y += v * dt;
        const sp = Math.hypot(u, v);
        p.c = sp < 18 ? 0 : sp < 40 ? 1 : 2;
        if (p.age > p.life || p.x < -4 || p.x > W + 4 || p.y < -4 || p.y > H + 4) this.spawn(p);
      }
    },
    draw(g) {
      if (this.fresh) { g.fillStyle = "#06101a"; g.fillRect(0, 0, W, H); this.fresh = false; }
      g.fillStyle = "rgba(6,16,26,0.07)";
      g.fillRect(0, 0, W, H);
      const cols = ["rgba(60,140,155,0.55)", "rgba(127,209,195,0.6)", "rgba(236,206,150,0.65)"];
      g.lineWidth = 1.1;
      g.lineCap = "round";
      for (let c = 0; c < 3; c++) {
        g.beginPath();
        for (const p of this.ps) if (p.c === c && (p.px !== p.x || p.py !== p.y)) { g.moveTo(p.px, p.py); g.lineTo(p.x, p.y); }
        g.strokeStyle = cols[c];
        g.stroke();
      }
    },
    addEddy(x, y, s) {
      if (this.eddies.length >= 8) this.eddies.shift();
      this.eddies.push({ x, y, s, t0: this.t });
      this.ex = x;
      this.ey = y;
    },
    down(x, y) {
      this.turn = -this.turn;
      this.addEddy(x, y, this.turn);
      this.pressing = true;
      sound.chime(1 - y / H);
    },
    move(x, y) {
      if (this.pressing && Math.hypot(x - this.ex, y - this.ey) > 46) this.addEddy(x, y, this.turn * 0.8);
    },
    up() { this.pressing = false; },
  };

  /* ---------- room 5: The Tree After the Storm (recovery) ---------- */
  // Lengths are in units of U, so the same tree can stand on the screen or on the seventh piece.
  function makeTree(seed) {
    const r = seeded(seed);
    function grow(parent, rel, len, wid, depth, born) {
      const n = { parent, rel, len, wid, depth, born, dur: 1.1 + len * 10, ph: r() * TAU, kids: [], leaves: [] };
      if (parent) parent.kids.push(n);
      if (depth < 6) {
        const k = depth < 2 || r() < 0.72 ? 2 : 1;
        for (let i = 0; i < k; i++) {
          const turn = k === 1 ? (r() - 0.5) * 0.5 : (i ? 1 : -1) * (0.26 + r() * 0.34);
          grow(n, turn, len * (0.7 + r() * 0.12), wid * 0.66, depth + 1, born + n.dur + r() * 0.8);
        }
      }
      if (depth >= 3) {
        const m = depth >= 5 ? 3 : 1;
        for (let i = 0; i < m; i++) n.leaves.push({ at: 0.35 + r() * 0.65, side: r() < 0.5 ? -1 : 1, size: 0.012 + r() * 0.01, tone: r() });
      }
      return n;
    }
    return {
      // two new shoots from the old trunk, both starting near the break
      shoots: [
        { at: 0.9, side: -1, root: grow(null, -0.5, 0.16, 0.02, 1, 1.2) },
        { at: 0.62, side: 1, root: grow(null, 0.62, 0.12, 0.015, 1, 4) },
      ],
    };
  }
  function drawTree(g, plant, bx, by, U, t, b) {
    const th = 0.42 * U;
    // the old trunk, broken by the storm
    g.beginPath();
    g.moveTo(bx - 0.05 * U, by + 2);
    g.quadraticCurveTo(bx - 0.04 * U, by - th * 0.5, bx - 0.032 * U, by - th * 0.96);
    g.lineTo(bx - 0.018 * U, by - th * 1.02);
    g.lineTo(bx - 0.006 * U, by - th * 0.93);
    g.lineTo(bx + 0.006 * U, by - th * 1.05);
    g.lineTo(bx + 0.017 * U, by - th * 0.95);
    g.lineTo(bx + 0.028 * U, by - th * 0.99);
    g.quadraticCurveTo(bx + 0.034 * U, by - th * 0.5, bx + 0.046 * U, by + 2);
    g.closePath();
    g.fillStyle = "#1c181c";
    g.fill();
    g.strokeStyle = "rgba(216,226,238,0.14)";
    g.lineWidth = 1;
    g.stroke();
    // the scar, mended in gold
    g.beginPath();
    g.moveTo(bx - 0.004 * U, by - th * 0.94);
    g.bezierCurveTo(bx + 0.01 * U, by - th * 0.82, bx - 0.012 * U, by - th * 0.72, bx + 0.004 * U, by - th * 0.6);
    g.strokeStyle = "rgba(232,183,90,0.16)";
    g.lineWidth = 5;
    g.stroke();
    g.strokeStyle = "rgba(240,200,120,0.8)";
    g.lineWidth = 1.3;
    g.stroke();
    // the new growth
    const ends = [], leafA = new Path2D(), leafB = new Path2D(), buds = [];
    g.lineCap = "round";
    const walk = (n, x, y, base) => {
      const k = clamp((t - n.born) / n.dur, 0, 1);
      if (k <= 0) return;
      const ang = base + n.rel + Math.sin(t * 0.7 + n.ph) * 0.012 * n.depth * (1 + 0.4 * b);
      const len = n.len * U * easeOut(k), x2 = x + Math.sin(ang) * len, y2 = y - Math.cos(ang) * len;
      g.strokeStyle = n.depth <= 2 ? "#4a3c34" : n.user ? "#b39b70" : "#7c6a55";
      g.lineWidth = Math.max(0.7, n.wid * U * (0.55 + 0.45 * k));
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x2, y2);
      g.stroke();
      ends.push({ n, x: x2, y: y2, ang, done: k >= 1 });
      if (k < 1) return;
      const lk = clamp((t - n.born - n.dur) / 2.5, 0, 1);
      for (const lf of n.leaves) {
        const s = lf.size * U * lk;
        if (s < 0.3) continue;
        const la = ang + lf.side * 0.95 + Math.sin(t * 0.9 + lf.at * 9) * 0.08;
        const cx = x + (x2 - x) * lf.at + Math.sin(la) * s, cy = y + (y2 - y) * lf.at - Math.cos(la) * s, rot = la - Math.PI / 2;
        const p = lf.tone < 0.62 ? leafA : leafB;
        p.moveTo(cx + Math.cos(rot) * s, cy + Math.sin(rot) * s);
        p.ellipse(cx, cy, s, s * 0.45, rot, 0, TAU);
      }
      if (n.bud) buds.push([x2, y2, lk]);
      for (const c of n.kids) walk(c, x2, y2, ang);
    };
    for (const s of plant.shoots) walk(s.root, bx + s.side * 0.03 * U * (1 - s.at * 0.2), by - th * s.at, 0);
    g.fillStyle = "rgba(150,196,128,0.85)";
    g.fill(leafA);
    g.fillStyle = "rgba(217,194,122,0.9)";
    g.fill(leafB);
    for (const [x, y, k] of buds) spot(g, "245,215,150", x, y, 10 + 6 * b, 0.7 * k);
    return ends;
  }
  const tree = {
    light: "#d9c27a",
    t: 0,
    grown: 0,
    settleSteps: 240,
    setup() {
      if (!this.plant) this.plant = makeTree(91);
      if (still) this.t = Math.max(this.t, 40);
      if (this.key === sizeKey()) return;
      this.key = sizeKey();
      const r = seeded(97);
      this.U = Math.min(W * 0.95, H * (upright() ? 0.47 : 0.62));
      this.bx = W * 0.46;
      this.gy = H * (upright() ? 0.58 : 0.8);
      this.stars = Array.from({ length: 70 }, () => ({ x: r() * W, y: r() * H * 0.6, m: Math.pow(r(), 2.5) }));
      this.petals = Array.from({ length: 6 }, () => ({ x: r() * W, y: r() * H, ph: r() * TAU, v: 6 + r() * 8 }));
    },
    ground(x) { return this.gy + Math.sin(x * 0.006 + 1.2) * 10 + Math.sin(x * 0.017) * 3; },
    update(dt) {
      this.t += dt;
      for (const p of this.petals) {
        p.y += p.v * dt;
        p.x += Math.sin(this.t * 0.8 + p.ph) * 10 * dt;
        if (p.y > this.ground(p.x)) { p.y = -10; p.x = Math.random() * W; }
      }
    },
    draw(g) {
      const b = breath(clock);
      fillV(g, 0, 0, W, H, ["#0b1124", "#161a30", "#231f31"]);
      g.fillStyle = "#e6ecf5";
      for (const s of this.stars) { g.globalAlpha = 0.12 + 0.5 * s.m; g.fillRect(s.x, s.y, 1 + s.m, 1 + s.m); }
      g.globalAlpha = 1;
      spot(g, "232,183,90", W * 0.5, this.gy, Math.max(W, H) * 0.5, 0.1 + 0.03 * b); // first light after the storm
      this.ends = drawTree(g, this.plant, this.bx, this.ground(this.bx), this.U, this.t, b);
      g.beginPath();
      g.moveTo(-4, H);
      for (let x = -4; x <= W + 10; x += 10) g.lineTo(x, this.ground(x));
      g.lineTo(W + 10, H);
      g.closePath();
      const gr = g.createLinearGradient(0, this.gy - 12, 0, H);
      gr.addColorStop(0, "#0e1614");
      gr.addColorStop(1, "#060a0a");
      g.fillStyle = gr;
      g.fill();
      for (const p of this.petals) spot(g, "236,206,196", p.x, p.y, 3.2, 0.5);
    },
    down(x, y) {
      if (!this.ends || y > this.ground(x) - 8 || this.grown >= 36) return;
      let best = null, bd = Infinity;
      for (const e of this.ends) {
        if (!e.done || e.n.depth < 2) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) return;
      this.grown++;
      const dir = Math.atan2(x - best.x, -(y - best.y)), dist = Math.min(bd, 0.32 * this.U) / this.U, r = Math.random;
      const a = { rel: dir - best.ang, len: dist * 0.55, wid: Math.max(0.004, best.n.wid * 0.7), depth: best.n.depth + 1, born: this.t, dur: 1.4 + dist * 6, ph: r() * TAU, kids: [], leaves: [{ at: 0.6, side: -1, size: 0.015, tone: 0.3 }], user: true };
      const c = { rel: (r() - 0.5) * 0.4, len: dist * 0.45, wid: a.wid * 0.7, depth: a.depth + 1, born: this.t + a.dur, dur: 1.2 + dist * 5, ph: r() * TAU, kids: [], leaves: [{ at: 0.5, side: 1, size: 0.016, tone: 0.2 }, { at: 0.85, side: -1, size: 0.014, tone: 0.9 }], user: true, bud: true };
      a.kids.push(c);
      best.n.kids.push(a);
      sound.chime(1 - y / H);
    },
  };

  /* ---------- room 6: A Constellation You Name (meaning) ---------- */
  const stars = {
    light: "#dfe7f5",
    t: 0,
    edges: [],
    pen: null,
    name: "",
    setup() {
      if (this.list) return;
      const r = seeded(71);
      this.list = [];
      for (let i = 0; i < 230; i++) this.list.push({ x: r(), y: 0.03 + r() * 0.82, m: Math.pow(r(), 2.6), ph: r() * TAU, w: 0.35 + r() * 0.7 });
      // the milky band, low on the left to high on the right
      for (let i = 0; i < 170; i++) {
        const s = r(), off = (r() + r() + r() - 1.5) * 0.07;
        this.list.push({ x: s + off * 0.5, y: 0.8 - s * 0.68 + off, m: Math.pow(r(), 3) * 0.45, ph: r() * TAU, w: 0.35 + r() * 0.7 });
      }
    },
    used() {
      const set = new Set();
      for (const e of this.edges) { set.add(e.a); set.add(e.b); }
      return set;
    },
    update(dt) { this.t += dt; },
    draw(g) {
      const b = breath(clock), t = this.t;
      fillV(g, 0, 0, W, H, ["#04071a", "#0a1030", "#0d1430"]);
      for (let i = 0; i <= 8; i++) { const s = i / 8; spot(g, "110,130,200", s * W, (0.8 - s * 0.68) * H, Math.max(W, H) * 0.16, 0.045); }
      g.fillStyle = "#e9eefb";
      for (const s of this.list) {
        const a = (0.25 + 0.75 * s.m) * (0.84 + 0.16 * Math.sin(t * s.w + s.ph)), x = s.x * W, y = s.y * H;
        if (s.m > 0.42) spot(g, "225,232,250", x, y, 5 + s.m * 9, a * 0.7);
        const z = 0.7 + s.m * 2.1;
        g.globalAlpha = a;
        g.fillRect(x - z / 2, y - z / 2, z, z);
      }
      g.globalAlpha = 1;
      // the lines you chose
      for (const e of this.edges) {
        const A = this.list[e.a], B = this.list[e.b], k = easeOut(clamp((t - e.t0) / 0.7, 0, 1));
        const x1 = A.x * W, y1 = A.y * H;
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(lerp(x1, B.x * W, k), lerp(y1, B.y * H, k));
        g.strokeStyle = "rgba(232,200,130,0.12)";
        g.lineWidth = 6;
        g.stroke();
        g.strokeStyle = "rgba(240,212,150,0.8)";
        g.lineWidth = 1.3;
        g.stroke();
      }
      const used = this.used();
      for (const i of used) spot(g, "245,222,170", this.list[i].x * W, this.list[i].y * H, 12, 0.5);
      if (this.pen !== null) {
        const s = this.list[this.pen];
        g.strokeStyle = `rgba(240,212,150,${0.45 + 0.3 * b})`;
        g.lineWidth = 1.2;
        g.beginPath();
        g.arc(s.x * W, s.y * H, 10 + 3 * b, 0, TAU);
        g.stroke();
      }
      if (this.name && this.edges.length) {
        let sx = 0, my = 0;
        for (const i of used) { sx += this.list[i].x * W; my = Math.max(my, this.list[i].y * H); }
        g.font = `italic 400 18px ${SERIF}`;
        g.textAlign = "center";
        g.fillStyle = "rgba(240,212,150,0.92)";
        g.fillText(this.name, clamp(sx / used.size, 90, W - 90), Math.min(my + 34, H - 40));
      }
    },
    down(x, y) {
      let best = -1, bd = 34;
      this.list.forEach((s, i) => {
        if (s.m < 0.1) return;
        const d = Math.hypot(s.x * W - x, s.y * H - y);
        if (d < bd) { bd = d; best = i; }
      });
      if (best < 0) { this.pen = null; return; } // empty sky lifts the pen
      const a = this.pen;
      if (a !== null && a !== best && this.edges.length < 48 && !this.edges.some((e) => (e.a === a && e.b === best) || (e.a === best && e.b === a))) {
        this.edges.push({ a, b: best, t0: this.t });
      }
      this.pen = best;
      sound.chime(1 - this.list[best].y);
    },
  };

  /* ---------- room 7: The Seventh Piece, made from what the visitor touched ---------- */
  const today = new Intl.DateTimeFormat("th-TH", { dateStyle: "full" }).format(new Date());

  function composePoster() {
    const PW = 1080, PH = 1920, c = document.createElement("canvas");
    c.width = PW;
    c.height = PH;
    const g = c.getContext("2d");
    fillV(g, 0, 0, PW, PH, ["#060a19", "#0d1430", "#131b33", "#0f1b22", "#08110f"]);
    const rr = seeded(5);

    // the night sky
    stars.setup();
    g.fillStyle = "#e9eefb";
    for (let i = 0; i < 260; i++) {
      const m = Math.pow(rr(), 2.6), z = 1.2 + m * 3;
      g.globalAlpha = 0.18 + 0.6 * m;
      g.fillRect(rr() * PW, 40 + rr() * 1100, z, z);
    }
    g.globalAlpha = 1;

    // the constellation from room six, or a gentle one if none was drawn tonight
    let edges = stars.edges, name = stars.name, faint = false;
    if (!edges.length) {
      const pick = stars.list.map((s, i) => [s, i]).filter(([s]) => s.y < 0.6 && s.x > 0.1 && s.x < 0.9)
        .sort((p, q) => q[0].m - p[0].m).slice(0, 6).sort((p, q) => p[0].x - q[0].x).map(([, i]) => i);
      edges = pick.slice(1).map((b, k) => ({ a: pick[k], b }));
      name = name || "คืนนี้";
      faint = true;
    }
    const ids = [...new Set(edges.flatMap((e) => [e.a, e.b]))];
    const sw = W || 390, sh = H || 844; // keep the shape the visitor saw on their screen
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const i of ids) {
      const x = stars.list[i].x * sw, y = stars.list[i].y * sh;
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    const s = Math.min(800 / Math.max(1, x1 - x0), 520 / Math.max(1, y1 - y0), 2.6);
    const ox = 140 + (800 - (x1 - x0) * s) / 2 - x0 * s, oy = 270 + (520 - (y1 - y0) * s) / 2 - y0 * s;
    const at = (i) => [ox + stars.list[i].x * sw * s, oy + stars.list[i].y * sh * s];
    g.lineCap = "round";
    for (const e of edges) {
      const [ax, ay] = at(e.a), [bx, by] = at(e.b);
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.strokeStyle = `rgba(232,200,130,${faint ? 0.06 : 0.14})`;
      g.lineWidth = 12;
      g.stroke();
      g.strokeStyle = `rgba(240,212,150,${faint ? 0.45 : 0.85})`;
      g.lineWidth = 2.6;
      g.stroke();
    }
    for (const i of ids) {
      const [x, y] = at(i);
      spot(g, "245,225,180", x, y, 26, 0.75);
      g.fillStyle = "#fff6e4";
      g.beginPath();
      g.arc(x, y, 3.4, 0, TAU);
      g.fill();
    }
    g.textAlign = "center";
    g.fillStyle = "rgba(240,212,150,0.92)";
    g.font = `italic 400 46px ${SERIF}`;
    g.fillText(name, PW / 2, Math.min(oy + y1 * s + 92, 900));

    // the rivers from room four, as quiet streamlines
    const o = { u: 0, v: 0 };
    g.lineWidth = 1.6;
    g.strokeStyle = "rgba(127,209,195,0.16)";
    for (let i = 0; i < 46; i++) {
      let x = rr() * PW, y = 940 + rr() * 290;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 140; k++) {
        flowAt(x, y, rivers.t, 1000, o);
        const m = Math.hypot(o.u, o.v) || 1;
        x += (o.u / m) * 5;
        y += (o.v / m) * 5;
        if (y < 920 || y > 1250 || x < 0 || x > PW) break;
        g.lineTo(x, y);
      }
      g.stroke();
    }

    // the line of light from room one, with its two salts
    const mY = (x) => 1300 + Math.sin(x * 0.011) * 6 + Math.sin(x * 0.0043 + 1) * 9;
    g.beginPath();
    g.moveTo(0, mY(0));
    for (let x = 8; x <= PW; x += 8) g.lineTo(x, mY(x));
    g.strokeStyle = "rgba(232,183,90,0.12)";
    g.lineWidth = 16;
    g.stroke();
    g.strokeStyle = "rgba(244,226,190,0.7)";
    g.lineWidth = 2.4;
    g.stroke();
    for (let i = 0; i < 24; i++) { const x = rr() * PW; spot(g, "245,195,105", x, mY(x) - 22 - rr() * 70, 9, 0.7); }
    for (let i = 0; i < 20; i++) { const x = rr() * PW; spot(g, "120,175,245", x, mY(x) + 22 + rr() * 50, 9, 0.7); }

    // the meadow and your walks from room three
    const hz = 1390;
    fillV(g, 0, hz, PW, PH - hz, ["#10202a", "#0b1716", "#070f0d"]);
    g.lineJoin = "round";
    for (const tr of grass.trails) {
      if (tr.length < 2) continue;
      g.beginPath();
      tr.forEach(([nx, d], k) => {
        const x = nx * PW, y = hz + 10 + d * (PH - hz - 10);
        if (k) g.lineTo(x, y);
        else g.moveTo(x, y);
      });
      g.strokeStyle = "rgba(214,226,196,0.1)";
      g.lineWidth = 26;
      g.stroke();
      g.strokeStyle = "rgba(222,232,204,0.6)";
      g.lineWidth = 3;
      g.stroke();
    }

    // the tree from room five, with every branch you asked for
    drawTree(g, tree.plant || makeTree(91), PW * 0.62, 1640, 600, Math.max(tree.t, 90), 0.5);

    const blades = new Path2D();
    for (let i = 0; i < 900; i++) {
      const d = Math.pow(rr(), 1.2), x = rr() * PW, y = hz + 6 + d * (PH - hz), h = (10 + rr() * 16) * (0.5 + d * 1.6), a = (rr() - 0.5) * 0.5;
      blades.moveTo(x, y);
      blades.quadraticCurveTo(x + Math.sin(a * 0.4) * h * 0.5, y - h * 0.55, x + Math.sin(a) * h, y - Math.cos(a) * h);
    }
    g.strokeStyle = "rgba(48,88,80,0.85)";
    g.lineWidth = 1.6;
    g.stroke(blades);

    // the caption
    fillV(g, 0, 1690, PW, 230, ["rgba(5,8,8,0)", "rgba(5,8,8,0.8)"]);
    g.textAlign = "center";
    g.fillStyle = "rgba(236,228,211,0.82)";
    g.font = `300 52px ${SERIF}`;
    g.fillText("แสงที่ไม่รีบ", PW / 2, 150);
    g.fillStyle = "rgba(236,228,211,0.55)";
    g.font = `italic 400 28px ${SERIF}`;
    g.fillText("ชิ้นที่เจ็ด", PW / 2, 200);
    g.fillStyle = "rgba(236,228,211,0.8)";
    g.font = `400 30px ${SERIF}`;
    g.fillText(today, PW / 2, 1806);
    g.fillStyle = "rgba(236,228,211,0.58)";
    g.font = `400 26px ${SANS}`;
    g.fillText("คุณ กับ พี่ซาน ที่หอจิตแจ่มจันทร์", PW / 2, 1856);
    return c;
  }

  const yours = {
    light: "#e8b75a",
    setup() { this.poster = composePoster(); },
    layout() {
      const label = document.querySelector("#seventh .label");
      const top = 62;
      const bottom = root.classList.contains("bare") || !label ? H - 70 : label.getBoundingClientRect().top - 18;
      const availH = Math.max(160, bottom - top), s = Math.min((W - 48) / 1080, availH / 1920);
      this.box = { w: 1080 * s, h: 1920 * s, x: (W - 1080 * s) / 2, y: top + (availH - 1920 * s) / 2 };
    },
    update() {},
    draw(g) {
      const b = breath(clock), { x, y, w, h } = this.box;
      fillV(g, 0, 0, W, H, ["#0b0f1c", "#0e1322", "#0a0d18"]);
      spot(g, "232,200,140", x + w / 2, y + h * 0.2, Math.max(w, h) * 0.95, 0.09 + 0.03 * b); // the lamp over the print
      g.fillStyle = "rgba(0,0,0,0.4)";
      g.fillRect(x + 3, y + 7, w, h);
      if (this.poster) g.drawImage(this.poster, x, y, w, h);
      g.strokeStyle = "rgba(232,200,140,0.5)";
      g.lineWidth = 1;
      g.strokeRect(x - 6.5, y - 6.5, w + 13, h + 13);
    },
  };

  /* ---------- sound: off until the visitor turns it on ---------- */
  const PENTA = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99, 880];
  const sound = {
    ac: null,
    on: false,
    voices: [],
    spec: null,
    lastChime: 0,
    available: !!(window.AudioContext || window.webkitAudioContext),
    start() {
      if (!this.available) return;
      if (!this.ac) {
        const ac = (this.ac = new (window.AudioContext || window.webkitAudioContext)());
        this.out = ac.createGain();
        this.out.gain.value = 0;
        this.out.connect(ac.destination);
        // a small room: a short reverb made of fading noise
        const len = Math.floor(ac.sampleRate * 2.6), ir = ac.createBuffer(2, len, ac.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
          const d = ir.getChannelData(ch);
          for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
        }
        this.verb = ac.createConvolver();
        this.verb.buffer = ir;
        const wet = ac.createGain();
        wet.gain.value = 0.32;
        this.verb.connect(wet);
        wet.connect(this.out);
        // soft brown noise for wind and water
        const nb = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), nd = nb.getChannelData(0);
        let last = 0;
        for (let i = 0; i < nd.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; nd[i] = last * 3.2; }
        this.noise = nb;
      }
      this.ac.resume();
      this.on = true;
      this.out.gain.cancelScheduledValues(this.ac.currentTime);
      this.out.gain.setTargetAtTime(0.9, this.ac.currentTime, 0.8);
      this.room(this.spec);
    },
    stop() {
      if (!this.ac) return;
      this.on = false;
      const t = this.ac.currentTime;
      this.out.gain.setTargetAtTime(0, t, 0.4);
      this.release(t);
      setTimeout(() => { if (!this.on) this.ac.suspend(); }, 2600);
    },
    release(t) {
      for (const v of this.voices) {
        v.g.gain.cancelScheduledValues(t);
        v.g.gain.setTargetAtTime(0, t, 0.9);
        for (const n of v.nodes) { try { n.stop(t + 5); } catch (e) { /* already stopped */ } }
      }
      this.voices = [];
    },
    room(spec) {
      this.spec = spec;
      if (!this.on || !spec) return;
      const ac = this.ac, t = ac.currentTime;
      this.release(t);
      spec.notes.forEach((f, i) => {
        const o = ac.createOscillator(), lfo = ac.createOscillator(), g = ac.createGain(), lg = ac.createGain();
        o.type = i % 2 ? "triangle" : "sine";
        o.frequency.value = f;
        o.detune.value = i % 2 ? 4 : -3;
        g.gain.value = 0;
        g.gain.setTargetAtTime(spec.level || 0.022, t + 0.3, 1.6);
        lfo.frequency.value = 0.05 + i * 0.013;
        lg.gain.value = 0.008;
        lfo.connect(lg);
        lg.connect(g.gain);
        o.connect(g);
        g.connect(this.out);
        g.connect(this.verb);
        o.start(t);
        lfo.start(t);
        this.voices.push({ g, nodes: [o, lfo] });
      });
      if (spec.noise) {
        const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
        src.buffer = this.noise;
        src.loop = true;
        f.type = "lowpass";
        f.frequency.value = spec.noise[1];
        g.gain.value = 0;
        g.gain.setTargetAtTime(spec.noise[0], t + 0.3, 2);
        src.connect(f);
        f.connect(g);
        g.connect(this.out);
        src.start(t);
        this.voices.push({ g, nodes: [src] });
      }
    },
    chime(k) {
      if (!this.on) return;
      const ac = this.ac, t = ac.currentTime;
      if (t - this.lastChime < 0.12) return;
      this.lastChime = t;
      const f = PENTA[Math.round(clamp(k, 0, 1) * (PENTA.length - 1))];
      const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain();
      o.frequency.value = f;
      o2.frequency.value = f * 2.01;
      g2.gain.value = 0.25;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
      o.connect(g);
      o2.connect(g2);
      g2.connect(g);
      g.connect(this.out);
      g.connect(this.verb);
      o.start(t);
      o2.start(t);
      o.stop(t + 2.7);
      o2.stop(t + 2.7);
    },
  };
  // a chord for each room, all in one calm key
  const SOUNDS = {
    entrance: { notes: [146.83, 220, 369.99] },
    salt: { notes: [146.83, 220, 329.63] },
    synapse: { notes: [98, 246.94, 293.66, 369.99], level: 0.018 },
    grass: { notes: [146.83, 185, 220], noise: [0.05, 500] },
    rivers: { notes: [110, 164.81, 246.94], noise: [0.045, 1100] },
    tree: { notes: [196, 246.94, 293.66] },
    stars: { notes: [293.66, 440, 659.25], level: 0.014 },
    yours: { notes: [146.83, 220, 369.99, 554.37], level: 0.018 },
    exit: { notes: [146.83, 220] },
  };

  /* ---------- walking between rooms ---------- */
  const WORKS = { entrance, salt, synapse, grass, rivers, tree, stars, yours, exit };
  const rooms = [...document.querySelectorAll(".room")];
  const numbered = rooms.filter((el) => el.dataset.no).length;
  const prevBtn = document.getElementById("prev"), nextBtn = document.getElementById("next"), where = document.getElementById("where");
  let index = -1, walking = false;

  function paint(steps) {
    if (!current) return;
    if (!still) { current.draw(ctx); return; }
    const n = steps ?? current.settleSteps ?? 90;
    for (let i = 0; i < n; i++) {
      current.update(1 / 30);
      if (current.layered) current.draw(ctx);
    }
    current.draw(ctx);
  }

  function showWhere() {
    const no = rooms[index].dataset.no, last = rooms.length - 1;
    where.textContent = no ? `ห้อง ${thai(no)} จาก ${thai(numbered)}` : index === 0 ? "ทางเข้า" : "ทางออก";
    prevBtn.style.visibility = index === 0 ? "hidden" : "visible";
    nextBtn.style.visibility = index === last ? "hidden" : "visible";
    nextBtn.textContent = index === 0 ? "เข้าห้องแรก" : index === last - 1 ? "ทางออก" : "ห้องถัดไป";
  }

  function setRoom(i, instant) {
    i = clamp(i, 0, rooms.length - 1);
    if (i === index || walking) return;
    const enter = () => {
      rooms.forEach((el, k) => el.classList.toggle("is-here", k === i));
      root.classList.remove("touched");
      index = i;
      const el = rooms[i], kind = el.dataset.work;
      current = WORKS[kind];
      root.dataset.work = kind;
      root.style.setProperty("--room", current.light);
      current.setup();
      current.layout?.();
      paint();
      showWhere();
      history.replaceState(null, "", "#" + el.id);
      sound.room(SOUNDS[kind]);
      walking = false;
      root.classList.remove("walking");
    };
    if (instant || still || index < 0) { enter(); return; }
    walking = true;
    root.classList.add("walking");
    setTimeout(enter, 560);
  }

  let last = 0, running = false;
  function loop(now) {
    if (!running) return;
    requestAnimationFrame(loop);
    const t = now / 1000, dt = last ? Math.min(0.05, t - last) : 1 / 60;
    last = t;
    clock += dt;
    if (!current) return;
    current.update(dt);
    current.draw(ctx);
  }
  function play() {
    if (still || running || document.hidden) return;
    running = true;
    last = 0;
    requestAnimationFrame(loop);
  }
  function pause() { running = false; }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.75);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (current) {
      current.setup();
      current.layout?.();
      paint();
    }
  }

  /* ---------- touch ---------- */
  let pressed = false;
  function labelStepsBack(on) {
    if (on && !rooms[index].dataset.no) return;
    if (root.classList.contains("touched") === on) return;
    root.classList.toggle("touched", on);
    if (current && current.layout) { current.layout(); paint(0); }
  }
  for (const b of document.querySelectorAll(".more")) b.addEventListener("click", () => labelStepsBack(false));

  canvas.addEventListener("pointerdown", (e) => {
    if (walking || !current) return;
    if (!current.down) { labelStepsBack(true); return; }
    pressed = true;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not capturable */ }
    labelStepsBack(true);
    current.down(e.clientX, e.clientY);
    if (still) paint(current.layered ? 30 : undefined);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!pressed || !current || !current.move) return;
    current.move(e.clientX, e.clientY);
    if (still) current.draw(ctx);
  });
  const lift = () => {
    if (!pressed) return;
    pressed = false;
    if (current && current.up) current.up();
  };
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);

  /* ---------- buttons ---------- */
  prevBtn.addEventListener("click", () => setRoom(index - 1));
  nextBtn.addEventListener("click", () => setRoom(index + 1));
  document.getElementById("again").addEventListener("click", () => setRoom(1));
  document.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLInputElement || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowRight" || e.key === "PageDown") setRoom(index + 1);
    if (e.key === "ArrowLeft" || e.key === "PageUp") setRoom(index - 1);
  });

  const labelsBtn = document.getElementById("labels");
  labelsBtn.addEventListener("click", () => {
    const bare = root.classList.toggle("bare");
    labelsBtn.textContent = bare ? "แสดงป้าย" : "ซ่อนป้าย";
    labelsBtn.setAttribute("aria-pressed", String(bare));
    current?.layout?.();
    paint(0);
  });

  const enToggles = [...document.querySelectorAll(".en-toggle")];
  for (const b of enToggles) {
    b.addEventListener("click", () => {
      const on = root.classList.toggle("show-en");
      for (const t of enToggles) {
        t.textContent = on ? "ซ่อนภาษาอังกฤษ" : "อ่านภาษาอังกฤษ";
        t.setAttribute("aria-pressed", String(on));
      }
      current?.layout?.();
      paint(0);
    });
  }

  const soundBtn = document.getElementById("sound");
  soundBtn.addEventListener("click", () => {
    if (sound.on) sound.stop();
    else sound.start();
    soundBtn.textContent = sound.on ? "ปิดเสียง" : "เปิดเสียง";
    soundBtn.setAttribute("aria-pressed", String(sound.on));
  });

  const nameInput = document.getElementById("star-name");
  nameInput.addEventListener("input", () => { stars.name = nameInput.value.trim(); paint(0); });
  document.getElementById("star-clear").addEventListener("click", () => { stars.edges = []; stars.pen = null; paint(0); });

  const keepStatus = document.getElementById("keep-status");
  document.getElementById("keep").addEventListener("click", () => {
    const c = composePoster();
    yours.poster = c;
    paint(0);
    c.toBlob((blob) => {
      if (!blob) { keepStatus.textContent = "เก็บภาพไม่สำเร็จ ลองกดอีกครั้ง"; return; }
      const url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url;
      a.download = "light-that-doesnt-hurry.png";
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      keepStatus.textContent = "เก็บภาพแล้ว ดูได้ในรายการดาวน์โหลดของเบราว์เซอร์";
    }, "image/png");
  });

  /* ---------- start ---------- */
  for (const el of document.querySelectorAll(".today")) el.textContent = today;
  for (const el of document.querySelectorAll(".walk, .bar-tools, .tools, .en-toggle, #again")) el.hidden = false;
  soundBtn.hidden = !sound.available;

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 120);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      pause();
      if (sound.ac) sound.ac.suspend();
    } else {
      play();
      if (sound.on) sound.ac.resume();
    }
  });
  reduceMotion.addEventListener?.("change", () => {
    still = reduceMotion.matches;
    if (still) { pause(); current?.setup(); paint(); }
    else play();
  });

  resize();
  const asked = rooms.findIndex((el) => "#" + el.id === location.hash);
  setRoom(asked > 0 ? asked : 0, true);
  play();
  // Canvas text needs the web fonts; redraw what uses them once they arrive.
  if (document.fonts) {
    document.fonts.ready.then(() => {
      if (current === yours) yours.poster = composePoster();
      paint(0);
    });
  }
})();
