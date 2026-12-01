// scene.js: the living sky behind หอจิตแจ่มจันทร์.
// A moonlit lake drawn in code: stars, slow clouds, the mended moon and its reflection, white lotus,
// fireflies, and ripples where you touch the open water. Calm by design: slow motion, nothing flashes,
// a still picture under prefers-reduced-motion, and sound only after the person turns it on.
// Nothing here is sent anywhere. Words given to the water live only in this tab, for a few seconds.
(() => {
  "use strict";
  const canvas = document.getElementById("sky");
  const ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
  if (!ctx) return;

  const root = document.documentElement;
  const still = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  root.classList.add("has-scene");

  // ---------- small helpers ----------
  let seed = 20261201;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sine = (k) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(k, 0, 1));
  const TAU = Math.PI * 2;
  const off = (w, h) => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  };

  // ---------- one night, tinted by the real hour ----------
  const hour = new Date().getHours();
  const tint = hour >= 16 && hour < 20 ? "dusk" : hour >= 4 && hour < 7 ? "dawn" : "night";
  const C = {
    top: "#050912",
    mid: "#0b1325",
    low: tint === "dusk" ? "#2a2236" : tint === "dawn" ? "#2a2034" : "#15223a",
    glow: tint === "dusk" ? "232,160,96" : tint === "dawn" ? "236,150,166" : "130,178,214",
    ridgeFar: "#101a2f",
    ridgeNear: "#0a1120",
    waterTop: "#101b31",
    waterBottom: "#04070f",
    moon: "216,226,238",
    gold: "232,183,90",
    fly: "247,213,142",
    cream: "239,230,210",
  };

  // The gold seam, in moon radii from the centre (the same line as the hall's emblem).
  const SEAM = [[0.643, -0.75], [0.381, -0.345], [0.488, -0.19], [0.19, 0.071], [0.286, 0.25], [-0.083, 0.512], [0, 0.631], [-0.333, 0.929]];
  const BRANCH = [[0.19, 0.071], [-0.048, 0.012], [-0.167, 0.131]];
  const CRATERS = [[-0.333, -0.262, 0.143], [0.345, 0.25, 0.095], [0.119, -0.429, 0.06], [-0.226, 0.381, 0.071], [0.476, -0.19, 0.048]];
  const pathLen = (pts) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
  const SEAM_LEN = pathLen(SEAM);
  const BRANCH_LEN = pathLen(BRANCH);

  // ---------- state ----------
  let W = 0;
  let H = 0;
  let DPR = 1;
  let horizon = 0;
  let sizedW = 0;
  let sizedH = 0;
  const home = { x: 0, y: 0, r: 40 };
  const moon = { x: 0, y: 0, r: 40 };
  let focus = 0;
  let focusTo = 0;
  const breath = { v: 0, from: 0, to: 0, t0: 0, dur: 1 };
  let mend = still ? 1 : 0;
  let t = 0;
  let last = 0;
  let frame = 0;
  let acc = 0;
  let raf = 0;
  let stars = [];
  let clouds = [];
  let flies = [];
  let shimmer = [];
  let lotus = [];
  const ripples = [];
  const sparks = [];
  let motes = [];
  let word = null;
  let skyCache = null;
  let vignette = null;
  let moonCache = null;
  let flySprite = null;
  let cloudSprite = null;
  let padSprite = null;
  let flowerSprite = null;

  const focusSpot = () => {
    const r = Math.min(W, H) * 0.19;
    return { x: W / 2, y: Math.min(H * 0.34, horizon - r * 1.45), r };
  };

  function measure() {
    const box = document.querySelector(".hero-moon");
    const r = box && box.getBoundingClientRect();
    if (r && r.width > 10) {
      home.x = r.left + r.width / 2;
      home.y = r.top + window.scrollY + r.height / 2;
      home.r = r.width * 0.35;
    } else {
      home.x = W * 0.72;
      home.y = H * 0.2;
      home.r = Math.min(W, H) * 0.16;
    }
    home.y = Math.min(home.y, horizon - home.r * 1.35);
  }

  // ---------- pictures drawn once per size ----------
  function ridge(g, amp, color, freq, phase) {
    g.beginPath();
    g.moveTo(0, horizon);
    for (let x = 0; x <= W + 8; x += 8) {
      const y = horizon - amp * (0.45 + 0.35 * Math.sin(x * freq + phase) + 0.2 * Math.sin(x * freq * 2.7 + phase * 1.9));
      g.lineTo(x, y);
    }
    g.lineTo(W, horizon);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  }

  function buildSky() {
    const c = off(W * DPR, H * DPR);
    const g = c.getContext("2d");
    g.scale(DPR, DPR);
    let gr = g.createLinearGradient(0, 0, 0, horizon);
    gr.addColorStop(0, C.top);
    gr.addColorStop(0.55, C.mid);
    gr.addColorStop(1, C.low);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, horizon);
    gr = g.createRadialGradient(W * 0.5, horizon, 0, W * 0.5, horizon, Math.max(W, H) * 0.62);
    gr.addColorStop(0, `rgba(${C.glow},0.22)`);
    gr.addColorStop(1, `rgba(${C.glow},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, W, horizon);
    gr = g.createLinearGradient(0, horizon, 0, H);
    gr.addColorStop(0, C.waterTop);
    gr.addColorStop(1, C.waterBottom);
    g.fillStyle = gr;
    g.fillRect(0, horizon, W, H - horizon);
    ridge(g, H * 0.055, C.ridgeFar, 0.004, 1.7);
    ridge(g, H * 0.03, C.ridgeNear, 0.009, 4.1);
    g.fillStyle = `rgba(${C.moon},0.08)`;
    g.fillRect(0, horizon, W, 1);
    skyCache = c;

    const v = off(W * DPR, H * DPR);
    const vg = v.getContext("2d");
    vg.scale(DPR, DPR);
    gr = vg.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H * 0.45, Math.max(W, H) * 0.85);
    gr.addColorStop(0, "rgba(3,5,10,0)");
    gr.addColorStop(1, "rgba(3,5,10,0.55)");
    vg.fillStyle = gr;
    vg.fillRect(0, 0, W, H);
    vignette = v;
  }

  function drawSeam(g, x, y, r, amount) {
    const main = clamp(amount / 0.85, 0, 1) * SEAM_LEN * r;
    const side = clamp((amount - 0.5) / 0.5, 0, 1) * BRANCH_LEN * r;
    const stroke = (pts, shown, total) => {
      if (shown <= 0.01) return;
      g.setLineDash([shown, total + r]);
      g.beginPath();
      pts.forEach(([u, w], i) => (i ? g.lineTo(x + u * r, y + w * r) : g.moveTo(x + u * r, y + w * r)));
      for (const [width, alpha] of [[0.12, 0.16], [0.065, 0.34], [0.03, 1]]) {
        g.lineWidth = r * width;
        g.strokeStyle = `rgba(${C.gold},${alpha})`;
        g.stroke();
      }
    };
    g.save();
    g.lineCap = "round";
    g.lineJoin = "round";
    stroke(SEAM, main, SEAM_LEN * r);
    stroke(BRANCH, side, BRANCH_LEN * r);
    g.restore();
  }

  function buildMoon() {
    const R = Math.max(home.r, focusSpot().r);
    const s = Math.ceil(R * 2.4 * DPR);
    const c = off(s, s);
    const g = c.getContext("2d");
    const cx = s / 2;
    const r = R * DPR;
    const gr = g.createRadialGradient(cx - r * 0.3, cx - r * 0.34, r * 0.05, cx, cx, r);
    gr.addColorStop(0, "#f5f7fa");
    gr.addColorStop(0.55, "#d8e2ee");
    gr.addColorStop(1, "#8e9fb6");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(cx, cx, r, 0, TAU);
    g.fill();
    g.fillStyle = "rgba(127,144,168,0.32)";
    for (const [u, w, k] of CRATERS) {
      g.beginPath();
      g.arc(cx + u * r, cx + w * r, k * r, 0, TAU);
      g.fill();
    }
    if (mend >= 1) drawSeam(g, cx, cx, r, 1);
    moonCache = { c, R, sealed: mend >= 1 };
  }

  function makePad() {
    const c = off(140, 44);
    const g = c.getContext("2d");
    g.translate(70, 22);
    g.beginPath();
    g.ellipse(0, 0, 64, 17, 0, 0.2, TAU - 0.2);
    g.lineTo(0, 0);
    g.closePath();
    const gr = g.createLinearGradient(0, -17, 0, 17);
    gr.addColorStop(0, "#2a4842");
    gr.addColorStop(1, "#12231e");
    g.fillStyle = gr;
    g.fill();
    g.strokeStyle = "rgba(216,226,238,0.16)";
    g.lineWidth = 1.2;
    g.beginPath();
    g.ellipse(0, 0, 64, 17, 0, Math.PI * 1.05, Math.PI * 1.95);
    g.stroke();
    return c;
  }

  function makeFlower() {
    const c = off(120, 110);
    const g = c.getContext("2d");
    g.translate(60, 96);
    const petal = (angle, len, wide, from, to) => {
      g.save();
      g.rotate(angle);
      const gr = g.createLinearGradient(0, 0, 0, -len);
      gr.addColorStop(0, from);
      gr.addColorStop(1, to);
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(wide, -len * 0.35, wide * 0.7, -len * 0.8, 0, -len);
      g.bezierCurveTo(-wide * 0.7, -len * 0.8, -wide, -len * 0.35, 0, 0);
      g.fill();
      g.restore();
    };
    for (const a of [-1.15, 1.15]) petal(a, 50, 18, "#a3958c", "#e2d7ca");
    for (const a of [-0.75, 0.75]) petal(a, 62, 20, "#c4b5a8", "#f3e9dc");
    for (const a of [-0.35, 0.35]) petal(a, 72, 21, "#d9ccbf", "#fbf3e8");
    petal(0, 78, 22, "#e4d8cc", "#fff8ee");
    const gr = g.createRadialGradient(0, -14, 0, 0, -14, 22);
    gr.addColorStop(0, "rgba(232,183,90,0.75)");
    gr.addColorStop(1, "rgba(232,183,90,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, -14, 22, 0, TAU);
    g.fill();
    return c;
  }

  function buildSprites() {
    const s = 32;
    let c = off(s, s);
    let g = c.getContext("2d");
    let gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, `rgba(${C.fly},1)`);
    gr.addColorStop(0.25, `rgba(${C.fly},0.5)`);
    gr.addColorStop(1, `rgba(${C.fly},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    flySprite = c;
    c = off(256, 64);
    g = c.getContext("2d");
    g.translate(128, 32);
    g.scale(4, 1);
    gr = g.createRadialGradient(0, 0, 0, 0, 0, 32);
    gr.addColorStop(0, "rgba(200,212,232,0.16)");
    gr.addColorStop(1, "rgba(200,212,232,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, 32, 0, TAU);
    g.fill();
    cloudSprite = c;
    padSprite = makePad();
    flowerSprite = makeFlower();
  }

  function buildLife() {
    seed = 20261201;
    stars = Array.from({ length: clamp(Math.round((W * H) / 4200), 60, 240) }, () => ({
      x: rand() * W,
      y: Math.pow(rand(), 1.6) * (horizon - 16),
      r: 0.35 + Math.pow(rand(), 3) * 1.3,
      a: 0.25 + rand() * 0.55,
      f: 0.3 + rand() * 1.1,
      p: rand() * TAU,
    }));
    clouds = Array.from({ length: 4 }, (_, i) => ({
      x: rand() * W,
      y: lerp(H * 0.08, horizon - H * 0.22, rand()),
      w: lerp(W * 0.5, W * 0.95, rand()),
      h: lerp(H * 0.035, H * 0.07, rand()),
      v: lerp(2.5, 6, rand()),
      front: i % 2 === 0,
    }));
    flies = Array.from({ length: clamp(Math.round((W * H) / 26000), 12, 38) }, () => ({
      x: rand() * W,
      y: lerp(horizon - H * 0.26, H, rand()),
      fx: 0.1 + rand() * 0.25,
      fy: 0.08 + rand() * 0.2,
      p: rand() * TAU,
      b: 0.5 + rand() * 1.2,
      s: 0.6 + rand() * 0.8,
    }));
    shimmer = Array.from({ length: clamp(Math.round(W / 16), 16, 60) }, () => ({
      x: rand() * W,
      y: lerp(horizon + 4, H, Math.pow(rand(), 0.8)),
      w: 12 + rand() * 60,
      p: rand() * TAU,
      f: 0.4 + rand() * 0.8,
    }));
    const k = clamp(W / 700, 0.55, 1);
    const wy = (f) => horizon + (H - horizon) * f;
    lotus = [
      { pad: true, x: W * 0.09, y: wy(0.74), s: 0.8 * k },
      { pad: true, x: W * 0.25, y: wy(0.9), s: 1.0 * k },
      { pad: true, x: W * 0.9, y: wy(0.94), s: 0.7 * k },
      { pad: false, x: W * 0.11, y: wy(0.72), s: 0.62 * k },
      { pad: false, x: W * 0.26, y: wy(0.88), s: 0.78 * k },
    ];
  }

  function setup() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.75);
    W = window.innerWidth;
    H = window.innerHeight;
    sizedW = W;
    sizedH = H;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    horizon = Math.round(H * (W < H ? 0.7 : 0.66));
    measure();
    buildSky();
    buildSprites();
    buildMoon();
    buildLife();
    placeMoon();
  }

  function placeMoon() {
    const s = focusSpot();
    const k = sine(focus);
    moon.x = lerp(home.x, s.x, k);
    moon.y = lerp(home.y, s.y, k);
    moon.r = lerp(home.r, s.r, k);
  }

  // ---------- one frame ----------
  function update(dt) {
    t += dt;
    focus = still ? focusTo : focus + (focusTo - focus) * Math.min(1, dt * 1.7);
    if (Math.abs(focus - focusTo) < 0.001) focus = focusTo;
    placeMoon();
    breath.v = still ? breath.to : lerp(breath.from, breath.to, sine((t - breath.t0) / breath.dur));
    if (mend < 1 && t > 0.5) {
      mend = Math.min(1, mend + dt / 2.4);
      if (mend >= 1) buildMoon();
    }
    for (const c of clouds) {
      c.x += c.v * dt;
      if (c.x - c.w / 2 > W) c.x = -c.w / 2;
    }
    const top = horizon - H * 0.32;
    for (const f of flies) {
      f.x += (Math.sin(t * f.fx + f.p) * 10 + 3) * dt;
      f.y += (Math.cos(t * f.fy + f.p * 1.3) * 7 - breath.v * 9) * dt;
      if (f.x > W + 10) f.x = -10;
      if (f.y < top) f.y = H + 8;
      if (f.y > H + 10) f.y = top + 4;
    }
    for (const m of motes) {
      const age = t - m.t0;
      if (age > 1.6) {
        m.x += (m.vx + Math.sin(t * 1.3 + m.p) * 6) * dt;
        m.y += m.vy * dt;
      }
    }
    if (word && t > word.until) {
      motes = [];
      const done = word.done;
      word = null;
      done();
    }
  }

  function drawStars() {
    ctx.fillStyle = `rgb(${C.cream})`;
    for (const s of stars) {
      ctx.globalAlpha = s.a * (0.62 + 0.38 * Math.sin(t * s.f + s.p)) * (1 - 0.35 * focus);
      if (s.r < 0.8) ctx.fillRect(s.x, s.y, s.r * 1.6, s.r * 1.6);
      else {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawClouds(front) {
    for (const c of clouds) {
      if (c.front !== front) continue;
      ctx.globalAlpha = front ? 0.55 : 0.85;
      ctx.drawImage(cloudSprite, c.x - c.w / 2, c.y - c.h / 2, c.w, c.h);
    }
    ctx.globalAlpha = 1;
  }

  function drawMoon() {
    const halo = moon.r * (2.3 + 1.0 * breath.v);
    const gr = ctx.createRadialGradient(moon.x, moon.y, moon.r * 0.9, moon.x, moon.y, halo);
    gr.addColorStop(0, `rgba(${C.moon},${0.16 + 0.18 * breath.v})`);
    gr.addColorStop(1, `rgba(${C.moon},0)`);
    ctx.fillStyle = gr;
    ctx.fillRect(moon.x - halo, moon.y - halo, halo * 2, halo * 2);
    const size = (moonCache.c.width / DPR) * (moon.r / moonCache.R);
    ctx.drawImage(moonCache.c, moon.x - size / 2, moon.y - size / 2, size, size);
    if (!moonCache.sealed) drawSeam(ctx, moon.x, moon.y, moon.r, mend);
    else {
      // the mended seam breathes very slightly
      ctx.globalAlpha = 0.12 + 0.1 * Math.sin(t * 0.6) + 0.2 * breath.v;
      drawSeam(ctx, moon.x, moon.y, moon.r, 1);
      ctx.globalAlpha = 1;
    }
  }

  function drawWater() {
    for (const s of shimmer) {
      const d = (s.y - horizon) / (H - horizon);
      ctx.fillStyle = `rgba(${C.moon},${(0.04 + 0.08 * (0.5 + 0.5 * Math.sin(t * s.f + s.p))).toFixed(3)})`;
      ctx.fillRect(s.x + Math.sin(t * 0.3 + s.p) * 6, s.y, s.w * (1 - d * 0.3), 1);
    }
    if (moon.y + moon.r > horizon) return;
    const top = horizon + 2;
    const depth = H - top;
    for (let y = top; y < H; y += 3) {
      const d = (y - top) / depth;
      const wob = Math.sin(y * 0.11 - t * 1.4 + Math.sin(y * 0.031 + t * 0.4) * 2);
      const w = moon.r * (0.5 + 0.9 * d) * (0.62 + 0.38 * wob);
      const jit = Math.sin(y * 0.045 + t * 0.8) * (2 + 9 * d);
      const a = (0.3 - 0.22 * d) * (0.55 + 0.45 * Math.sin(y * 0.37 + t * 2.1)) * (0.75 + 0.5 * breath.v);
      if (a <= 0.01) continue;
      ctx.fillStyle = `rgba(${C.moon},${a.toFixed(3)})`;
      ctx.fillRect(moon.x - w / 2 + jit, y, w, 1.5);
      if (mend > 0.6 && Math.round(y) % 21 < 3) {
        ctx.fillStyle = `rgba(${C.gold},${(a * 0.9).toFixed(3)})`;
        ctx.fillRect(moon.x + jit + Math.sin(y * 0.2) * w * 0.25, y, Math.max(2, w * 0.12), 1.5);
      }
    }
  }

  function drawLotus() {
    for (const l of lotus) {
      const bob = Math.sin(t * 0.6 + l.x * 0.01) * 1.5;
      const img = l.pad ? padSprite : flowerSprite;
      const w = img.width * l.s;
      const h = img.height * l.s;
      if (l.pad) ctx.drawImage(img, l.x - w / 2, l.y - h / 2 + bob, w, h);
      else ctx.drawImage(img, l.x - w / 2, l.y - h * 0.87 + bob, w, h);
    }
  }

  function drawRipples() {
    ctx.lineWidth = 1.2;
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      const age = t - rp.t0;
      if (age > 3.4) {
        ripples.splice(i, 1);
        continue;
      }
      for (let k = 0; k < 3; k++) {
        const a2 = age - k * 0.42;
        if (a2 <= 0) continue;
        const rad = a2 * 46 * rp.s;
        const al = Math.max(0, 1 - a2 / 3) * (k === 0 ? 0.5 : 0.3);
        ctx.strokeStyle = k === 0 ? `rgba(${C.gold},${al.toFixed(3)})` : `rgba(${C.moon},${al.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rad, rad * 0.3, 0, 0, TAU);
        ctx.stroke();
      }
    }
  }

  function drawSparks() {
    ctx.fillStyle = `rgb(${C.cream})`;
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      const age = (t - sp.t0) / 1.8;
      if (age >= 1) {
        sparks.splice(i, 1);
        continue;
      }
      const out = 1 - Math.pow(1 - age, 3);
      ctx.globalAlpha = 1 - age;
      for (const p of sp.pts) {
        ctx.beginPath();
        ctx.arc(sp.x + Math.cos(p.a) * p.d * out, sp.y + Math.sin(p.a) * p.d * out, p.r, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawLights() {
    ctx.globalCompositeOperation = "lighter";
    for (const f of flies) {
      const a = 0.15 + 0.85 * Math.pow(Math.max(0, Math.sin(t * f.b + f.p)), 2);
      const s = 14 * f.s;
      ctx.globalAlpha = a * (1 - 0.4 * focus);
      ctx.drawImage(flySprite, f.x - s / 2, f.y - s / 2, s, s);
    }
    for (const m of motes) {
      const age = t - m.t0;
      const a = age < 0.6 ? age / 0.6 : age < 1.6 ? 1 : Math.max(0, 1 - (age - 1.6) / (m.life - 1.6));
      if (a <= 0) continue;
      const warm = clamp((age - 1.2) / 2, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = `rgb(${Math.round(lerp(239, 247, warm))},${Math.round(lerp(230, 213, warm))},${Math.round(lerp(210, 142, warm))})`;
      ctx.fillRect(m.x, m.y, 1.7, 1.7);
      if (warm > 0.5 && m.glow) ctx.drawImage(flySprite, m.x - 5, m.y - 5, 10, 10);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function draw() {
    ctx.drawImage(skyCache, 0, 0, W, H);
    drawStars();
    drawClouds(false);
    drawMoon();
    drawClouds(true);
    drawWater();
    drawLotus();
    drawRipples();
    drawLights();
    drawSparks();
    if (word && still) {
      ctx.fillStyle = `rgb(${C.cream})`;
      ctx.font = word.font;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(word.text, W / 2, word.y);
    }
    ctx.drawImage(vignette, 0, 0, W, H);
  }

  // ---------- the loop ----------
  function tick(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    frame++;
    acc += dt;
    // When the sky sits behind the reading panels, draw a third as often to save the battery.
    const behind = window.scrollY > H * 0.9 && focus === 0 && focusTo === 0 && !word;
    if (!behind || frame % 3 === 0) {
      update(acc);
      acc = 0;
      draw();
    }
    if (!document.hidden) raf = requestAnimationFrame(tick);
  }

  function wake() {
    if (still) {
      update(0);
      draw();
      return;
    }
    if (!raf && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) wake();
  });

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      // Phones resize a little when the address bar slides; only redraw for real changes.
      if (window.innerWidth !== sizedW || Math.abs(window.innerHeight - sizedH) > 120) {
        setup();
        if (still) draw();
      }
    }, 160);
  });

  // ---------- sound: off until the person turns it on ----------
  const Sound = (() => {
    const AC = window.AudioContext || window.webkitAudioContext;
    let ac = null;
    let master = null;
    let wet = null;
    let on = false;
    let pad = null;
    const ramp = (param, value, sec) => {
      const now = ac.currentTime;
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
      param.linearRampToValueAtTime(value, now + sec);
    };
    function init() {
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0;
      master.connect(ac.destination);
      // a soft echo for the chimes
      wet = ac.createGain();
      const echo = ac.createDelay(1.5);
      echo.delayTime.value = 0.34;
      const feedback = ac.createGain();
      feedback.gain.value = 0.32;
      const dull = ac.createBiquadFilter();
      dull.type = "lowpass";
      dull.frequency.value = 1800;
      wet.connect(master);
      wet.connect(echo);
      echo.connect(dull);
      dull.connect(feedback);
      feedback.connect(echo);
      dull.connect(master);
      // water: brown noise through a low filter, swelling slowly
      const len = ac.sampleRate * 6;
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      let lastSample = 0;
      for (let i = 0; i < len; i++) {
        lastSample = (lastSample + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        d[i] = lastSample * 3.2;
      }
      const edge = Math.floor(ac.sampleRate * 0.05);
      for (let i = 0; i < edge; i++) {
        d[i] *= i / edge;
        d[len - 1 - i] *= i / edge;
      }
      const water = ac.createBufferSource();
      water.buffer = buf;
      water.loop = true;
      const low = ac.createBiquadFilter();
      low.type = "lowpass";
      low.frequency.value = 480;
      const level = ac.createGain();
      level.gain.value = 0.22;
      const swell = ac.createOscillator();
      swell.frequency.value = 0.07;
      const depth = ac.createGain();
      depth.gain.value = 0.08;
      swell.connect(depth);
      depth.connect(level.gain);
      water.connect(low);
      low.connect(level);
      level.connect(master);
      water.start();
      swell.start();
    }
    return {
      available: !!AC,
      get on() {
        return on;
      },
      toggle() {
        if (!AC) return false;
        try {
          if (!ac) init();
          on = !on;
          if (ac.state === "suspended") ac.resume();
          ramp(master.gain, on ? 0.9 : 0, on ? 1.6 : 0.6);
        } catch {
          on = false;
        }
        return on;
      },
      chime(xf, onWater) {
        if (!on || !ac) return;
        const notes = [392, 440, 523.25, 587.33, 659.25, 783.99];
        const f = notes[clamp(Math.floor(xf * notes.length), 0, notes.length - 1)] * (onWater ? 1 : 2);
        const now = ac.currentTime;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.07, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
        g.connect(wet);
        for (const [mul, amp] of [[1, 1], [2.01, 0.25], [3, 0.08]]) {
          const o = ac.createOscillator();
          const og = ac.createGain();
          o.type = "sine";
          o.frequency.value = f * mul;
          og.gain.value = amp;
          o.connect(og);
          og.connect(g);
          o.start(now);
          o.stop(now + 2.8);
        }
      },
      breath(inhale, sec) {
        if (!on || !ac) return;
        if (!pad) {
          pad = { g: ac.createGain(), f: ac.createBiquadFilter(), oscs: [] };
          pad.g.gain.value = 0;
          pad.f.type = "lowpass";
          pad.f.frequency.value = 300;
          pad.f.connect(pad.g);
          pad.g.connect(master);
          for (const fr of [196, 293.66, 392]) {
            const o = ac.createOscillator();
            o.type = "sine";
            o.frequency.value = fr;
            o.connect(pad.f);
            o.start();
            pad.oscs.push(o);
          }
        }
        ramp(pad.g.gain, inhale ? 0.05 : 0.012, sec);
        ramp(pad.f.frequency, inhale ? 900 : 300, sec);
      },
      padOff() {
        if (!pad || !ac) return;
        const p = pad;
        pad = null;
        ramp(p.g.gain, 0, 1.2);
        p.oscs.forEach((o) => o.stop(ac.currentTime + 1.3));
      },
    };
  })();

  const soundButton = document.querySelector(".sound");
  if (soundButton && Sound.available) {
    soundButton.hidden = false;
    soundButton.addEventListener("click", () => {
      soundButton.setAttribute("aria-pressed", String(Sound.toggle()));
    });
  }

  // ---------- touch the open water or the sky ----------
  function touch(x, y) {
    if (y > horizon) ripples.push({ x, y, t0: t, s: 0.8 + rand() * 0.5 });
    else sparks.push({ x, y, t0: t, pts: Array.from({ length: 7 }, () => ({ a: rand() * TAU, d: 8 + rand() * 26, r: 0.6 + rand() * 1.2 })) });
    for (const f of flies) {
      const dx = f.x - x;
      const dy = f.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist < 90 && dist > 0) {
        f.x += (dx / dist) * 18;
        f.y += (dy / dist) * 18;
      }
    }
    Sound.chime(x / W, y > horizon);
    wake();
  }

  document.addEventListener(
    "pointerdown",
    (e) => {
      if (still || (e.button && e.button > 0)) return;
      const tgt = e.target;
      if (tgt.closest && tgt.closest("a,button,input,textarea,select,label,summary,main,.foot,.stage,.phases")) return;
      touch(e.clientX, e.clientY);
    },
    { passive: true },
  );

  // ---------- give a word to the water ----------
  function release(text) {
    return new Promise((resolve) => {
      const size = clamp(Math.min(W, H) * 0.1, 30, 64);
      const family = '"Trirong", "Noto Serif Thai", Georgia, serif';
      const go = () => {
        const cy = horizon + (H - horizon) * 0.38;
        const c = off(W * DPR, size * 2.4 * DPR);
        const g = c.getContext("2d");
        g.scale(DPR, DPR);
        let fs = size;
        g.font = `400 ${fs}px ${family}`;
        while (g.measureText(text).width > W * 0.86 && fs > 16) {
          fs -= 2;
          g.font = `400 ${fs}px ${family}`;
        }
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = "#fff";
        const y0 = size * 1.2;
        g.fillText(text, W / 2, y0);
        if (still) {
          word = { text, font: `400 ${fs}px ${family}`, y: cy, until: Infinity, done: resolve };
          draw();
          setTimeout(() => {
            word = null;
            draw();
            resolve();
          }, 3500);
          return;
        }
        const data = g.getImageData(0, 0, c.width, c.height).data;
        let step = Math.max(2, Math.round(2.2 * DPR));
        let pts = [];
        const sample = () => {
          pts = [];
          for (let y = 0; y < c.height; y += step) {
            for (let x = 0; x < c.width; x += step) if (data[(y * c.width + x) * 4 + 3] > 120) pts.push([x / DPR, y / DPR]);
          }
        };
        sample();
        while (pts.length > 900) {
          step += 1;
          sample();
        }
        motes = pts.map(([x, y]) => ({
          x,
          y: cy + (y - y0),
          vx: (rand() - 0.5) * 8,
          vy: -(8 + rand() * 22),
          p: rand() * TAU,
          t0: t,
          life: 6 + rand() * 2.5,
          glow: rand() < 0.04,
        }));
        word = { text, until: t + 8.8, done: resolve };
        wake();
      };
      if (document.fonts && document.fonts.load) document.fonts.load(`400 ${size}px ${family}`).then(go, go);
      else go();
    });
  }

  // ---------- what the rest of the hall can ask of the sky ----------
  window.hallScene = {
    still,
    focus(on) {
      focusTo = on ? 1 : 0;
      wake();
    },
    breathe(to, sec) {
      breath.from = breath.v;
      breath.to = to;
      breath.t0 = t;
      breath.dur = Math.max(0.1, sec);
      wake();
    },
    spot: () => focusSpot(),
    release,
    sound: Sound,
  };

  setup();
  if (still) draw();
  else wake();
  // Web fonts can shift the hero a little; measure the moon again once they are in.
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      measure();
      buildMoon();
      placeMoon();
      if (still) draw();
    });
  }
})();
