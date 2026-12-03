/* ASCII bloom — ported from the original site's renderer */
(() => {
  const RAMP = '.:;=+*xo%#&@';
  const GLITCH = '01<>{}[]#$%&*+=?!ABXZ';
  const norm = (v) => {
    const t = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / t, v[1] / t, v[2] / t];
  };
  function rng(seed) {
    let t = seed >>> 0;
    const next = () => {
      let e = (t = (t + 0x6d2b79f5) >>> 0);
      e = Math.imul(e ^ (e >>> 15), 1 | e);
      e ^= e + Math.imul(e ^ (e >>> 7), 61 | e);
      return ((e ^ (e >>> 14)) >>> 0) / 4294967296;
    };
    return {
      next,
      normal: () => Math.sqrt(-2 * Math.log(Math.max(next(), 1e-9))) * Math.cos(2 * Math.PI * next()),
      uniform: (a, b) => a + (b - a) * next(),
    };
  }
  const smooth = (a, b, t) => { const r = Math.min(1, Math.max(0, (t - a) / (b - a))); return r * r * (3 - 2 * r); };
  const shadeByte = (e) => 10 * Math.floor(25.5 * Math.min(1, Math.max(0, e)));

  const PALETTES = {
    rose: { stops: [[.7, .02, .2], [1, .12, .38], [1, .42, .62], [1, .8, .84]], centre: [[1, .85, .35], [1, .45, .08]] },
    ember: { stops: [[.6, .06, .02], [1, .28, .04], [1, .58, .18], [1, .9, .62]], centre: [[1, .96, .6], [.85, .3, .04]] },
    moss: { stops: [[.04, .28, .1], [.22, .58, .2], [.62, .86, .44], [.92, 1, .76]], centre: [[1, .92, .32], [.8, .48, .05]] },
    tide: { stops: [[.05, .08, .5], [.14, .34, .96], [.32, .76, 1], [.82, .96, 1]], centre: [[1, .92, .55], [1, .55, .2]] },
    prism: { stops: [], centre: [[1, 1, .9], [1, .7, .2]], prism: true },
  };
  function prism(h, s, l) {
    s /= 100; l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [f(0), f(8), f(4)];
  }
  const LAYERS = [
    [6, 1, .34, 80, 2, 5.2, .7, 0, 1],
    [6, .8, .3, 58, 2.3, 5.5, .5, Math.PI / 6, .95],
    [5, .62, .27, 40, 2.6, 5.8, .35, .3, .9],
    [4, .46, .24, 26, 2.9, 6.1, .2, .9, .85],
  ];

  function makeGeometry(name) {
    const r = rng(11);
    const petals = LAYERS.flatMap(([count, L, W, open, t0, t1, curl, theta, tint], u) =>
      Array.from({ length: count }, (_, m) => ({
        theta: theta + 2 * Math.PI * m / count + r.uniform(-.08, .08),
        L: L * r.uniform(.95, 1.05),
        W,
        open: open * Math.PI / 180,
        t0: t0 + r.uniform(-.1, .1),
        t1,
        curl,
        tint: tint * r.uniform(.8, 1.1),
        delay: 7.6 + .22 * u + r.uniform(0, .35),
      }))
    );
    const np = petals.length;
    const L = 40 * np * 28;
    const total = L + 1400;
    const cloud = new Float32Array(3 * total);
    const seed = new Int32Array(total);
    const pos = new Float32Array(3 * total);
    const color = new Float32Array(3 * total);
    const shade = new Float32Array(total);
    const delay = new Float32Array(total);
    for (let t = 0; t < total; t++) {
      const isDust = t >= L;
      cloud[3 * t] = r.normal() * (isDust ? .5 : .6);
      cloud[3 * t + 1] = r.normal() * (isDust ? .5 : .6);
      cloud[3 * t + 2] = .9 * r.normal();
      seed[t] = Math.floor(1e4 * r.next());
    }
    for (let e = 0; e < np; e++) {
      for (let t = 0; t < 40; t++) {
        const n = .25 + .75 * Math.pow(t / 39, .8);
        for (let q = 0; q < 28; q++) {
          const idx = (40 * e + t) * 28 + q;
          shade[idx] = n * (1 - .35 * Math.pow(Math.abs(-1 + 2 * q / 27), 3));
          delay[idx] = petals[e].delay;
        }
      }
    }
    const dustR = new Float32Array(1400);
    const dustA = new Float32Array(1400);
    for (let e = 0; e < 1400; e++) {
      const t = L + e;
      dustR[e] = Math.sqrt((e + .5) / 1400);
      dustA[e] = 2.39996323 * e;
      shade[t] = 1;
      delay[t] = 8.75;
    }
    const target = new Float32Array(3 * total);
    const current = new Float32Array(3 * total);
    const normals = new Float32Array(3 * total);
    const tmp = new Float32Array(3 * total);

    function paint(name) {
      const pal = PALETTES[name] || PALETTES.rose;
      for (let e = 0; e < np; e++) {
        const stops = pal.prism
          ? (() => { const h = 137.5 * e % 360; return [prism(h, .9, .3), prism(h, 1, .5), prism(h + 25, 1, .66), prism(h + 40, 1, .88)]; })()
          : pal.stops;
        for (let t = 0; t < 40; t++) {
          const q = t / 39 * (stops.length - 1);
          const a = Math.min(Math.floor(q), stops.length - 2);
          const f = q - a;
          const tint = petals[e].tint;
          const sr = (stops[a][0] * (1 - f) + stops[a + 1][0] * f) * tint;
          const sg = (stops[a][1] * (1 - f) + stops[a + 1][1] * f) * tint;
          const sb = (stops[a][2] * (1 - f) + stops[a + 1][2] * f) * tint;
          for (let w = 0; w < 28; w++) {
            const idx = ((40 * e + t) * 28 + w) * 3;
            target[idx] = sr; target[idx + 1] = sg; target[idx + 2] = sb;
          }
        }
      }
      const [a, b] = pal.centre;
      for (let e = 0; e < 1400; e++) {
        const idx = (L + e) * 3;
        const f = dustR[e];
        target[idx] = a[0] * (1 - f) + b[0] * f;
        target[idx + 1] = a[1] * (1 - f) + b[1] * f;
        target[idx + 2] = a[2] * (1 - f) + b[2] * f;
      }
    }
    paint(name);
    current.set(target);

    function frame(renderer, n, opts) {
      opts = opts || {};
      const morph = smooth(.9, 2.6, n) * (1 + .02 * Math.sin(2 * Math.PI * (n - 6) / 2.4) * smooth(6, 6.8, n));
      if (morph <= 0) return;
      for (let e = 0; e < np; e++) {
        const p = petals[e];
        const grow = smooth(p.t0, p.t1, n);
        const base = 6 * Math.PI / 180;
        const angle = base + (p.open - base) * grow;
        let c = 0, u = 0;
        const ct = Math.cos(p.theta), st = Math.sin(p.theta);
        for (let t = 0; t < 40; t++) {
          const q = t / 39;
          const o = angle * (.25 + .75 * q) + p.curl * grow * q * q;
          const so = Math.sin(o), co = Math.cos(o);
          c += so * (1 / 39) * p.L;
          u += co * (1 / 39) * p.L;
          const width = p.W * Math.pow(Math.sin(Math.PI * Math.pow(q, 1.6)), .7);
          for (let w = 0; w < 28; w++) {
            const nn = -1 + 2 * w / 27;
            const across = nn * width;
            const cup = .55 * nn * nn * width;
            const rad = .04 + c - cup * co;
            const idx = ((40 * e + t) * 28 + w) * 3;
            tmp[idx] = rad * ct - across * st;
            tmp[idx + 1] = rad * st + across * ct;
            tmp[idx + 2] = u + cup * so;
          }
        }
        for (let t = 0; t < 40; t++) {
          for (let w = 0; w < 28; w++) {
            const ix = (rr, cc) => ((40 * e + rr) * 28 + cc) * 3;
            const a = ix(Math.min(39, t + 1), w), b = ix(Math.max(0, t - 1), w);
            const cc = ix(t, Math.min(27, w + 1)), d = ix(t, Math.max(0, w - 1));
            const sx = tmp[a] - tmp[b], sy = tmp[a + 1] - tmp[b + 1], sz = tmp[a + 2] - tmp[b + 2];
            const tx = tmp[cc] - tmp[d], ty = tmp[cc + 1] - tmp[d + 1], tz = tmp[cc + 2] - tmp[d + 2];
            const nx = sy * tz - sz * ty, ny = sz * tx - sx * tz, nz = sx * ty - sy * tx;
            const len = Math.hypot(nx, ny, nz) + 1e-9;
            const idx = ix(t, w);
            normals[idx] = nx / len; normals[idx + 1] = ny / len; normals[idx + 2] = nz / len;
          }
        }
      }
      const radius = .17 * smooth(3, 5.5, n);
      const dustAmp = smooth(3, 5.5, n);
      for (let e = 0; e < 1400; e++) {
        const idx = (L + e) * 3;
        const o = dustR[e];
        tmp[idx] = o * radius * Math.cos(dustA[e]);
        tmp[idx + 1] = o * radius * Math.sin(dustA[e]);
        tmp[idx + 2] = .1 + .1 * (1 - o * o) * dustAmp;
        const v = norm([Math.cos(dustA[e]) * o * .7, Math.sin(dustA[e]) * o * .7, 1]);
        normals[idx] = v[0]; normals[idx + 1] = v[1]; normals[idx + 2] = v[2];
      }
      const yaw = opts.yaw != null ? opts.yaw : .4 + .32 * n;
      const cy = Math.cos(yaw), sy2 = Math.sin(yaw);
      const blow = opts.blowT != null ? opts.blowT : n;
      for (let t = 0; t < total; t++) {
        const idx = 3 * t;
        const rx = tmp[idx] * morph, ry = tmp[idx + 1] * morph;
        let x = rx * cy - ry * sy2;
        let y = rx * sy2 + ry * cy;
        let z = tmp[idx + 2] * morph;
        const nx = normals[idx] * cy - normals[idx + 1] * sy2;
        const ny = normals[idx] * sy2 + normals[idx + 1] * cy;
        const w = Math.max(0, blow - delay[t]);
        const v = Math.max(0, w - .3);
        const j = .9 * Math.pow(v, 1.5);
        x += 1.7 * w * w * 1.5 + cloud[idx] * j;
        y += cloud[idx + 1] * j;
        z += .75 * w * w * 1.5 + cloud[idx + 2] * j + .1 * Math.sin(5 * w + seed[t] % 7) * v;
        const flag = (v === 0 || seed[t] % 9 === 0) ? Math.min(1, Math.max(0, 1 - w / 1.5)) : 0;
        renderer.splat(x, y, z, nx, ny, normals[idx + 2], current[idx], current[idx + 1], current[idx + 2], shade[t], flag, v > 0, seed[t]);
      }
    }
    return {
      frame, paint,
      blend(e) {
        if (e >= 1) { current.set(target); return; }
        for (let t = 0; t < current.length; t++) current[t] += (target[t] - current[t]) * e;
      },
    };
  }

  function makeRenderer(opts) {
    const elevation = opts.elev;
    const o = [0, -Math.cos(elevation), Math.sin(elevation)];
    const i = [0, Math.sin(elevation), Math.cos(elevation)];
    const light = norm([-.45, -.75, .9]);
    const half = norm([light[0] + o[0], light[1] + o[1], light[2] + o[2]]);
    const specPow = 24;
    const message = (opts.message || '').replace(/ /g, '') || '*';
    const rand = rng(5);
    let W = 1, H = 1, cw = 6, ch = 12, cols = 1, rows = 1, depth = 265, baseY = 0;
    let bright, rgb, zed, msg, msgIdx, glitch, twinkle;
    function resize(w, h, cellW, cellH, d) {
      W = w; H = h; cw = cellW; ch = cellH;
      cols = Math.max(1, Math.floor(W / cw));
      rows = Math.max(1, Math.floor(H / ch));
      depth = d; baseY = H * (opts.cyFrac != null ? opts.cyFrac : .56);
      const n = cols * rows;
      bright = new Float32Array(n);
      rgb = new Float32Array(3 * n);
      zed = new Float32Array(n);
      msg = new Uint8Array(n);
      msgIdx = new Int32Array(n);
      glitch = new Float32Array(n).fill(Infinity);
      const t = rng(11);
      twinkle = new Float32Array(n).map(() => .12 + .5 * t.next());
    }
    function begin() { bright.fill(0); zed.fill(-99); msg.fill(0); }
    function splat(x, y, z, nx, ny, nz, r, g, b, shade, flag, blowing, seed) {
      if (flag <= 0) return;
      const C = x * o[0] + y * o[1] + z * o[2];
      const R = 5 / (5 - C);
      const F = (x * i[0] + y * i[1] + z * i[2]) * R;
      const col = Math.floor((W / 2 + x * R * depth) / cw);
      const row = Math.floor((baseY - F * depth) / ch);
      if (col < 0 || col >= cols || row < 0 || row >= rows) return;
      const N = row * cols + col;
      if (C <= zed[N]) return;
      let dot = nx * o[0] + ny * o[1] + nz * o[2];
      if (dot < 0) { nx = -nx; ny = -ny; nz = -nz; dot = -dot; }
      const O = Math.max(0, nx * light[0] + ny * light[1] + nz * light[2]);
      const spec = Math.pow(Math.max(0, nx * half[0] + ny * half[1] + nz * half[2]), specPow);
      const lit = (.25 + .95 * O + .3 * Math.pow(1 - dot, 2)) * (.35 + .65 * shade);
      const B = (.55 + .45 * Math.min(1, Math.max(0, (C + .8) / 1.6))) * flag;
      zed[N] = C;
      bright[N] = Math.min(1, (lit + .45 * spec) * B);
      rgb[3 * N] = (r * lit * 1.2 + .45 * spec) * B;
      rgb[3 * N + 1] = (g * lit * 1.2 + .45 * spec) * B;
      rgb[3 * N + 2] = (b * lit * 1.2 + .45 * spec) * B;
      msg[N] = +!!blowing;
      msgIdx[N] = seed;
    }
    function draw(ctx, opts) {
      if (opts.background === null || opts.background === undefined) ctx.clearRect(0, 0, W, H);
      else { ctx.fillStyle = opts.background; ctx.fillRect(0, 0, W, H); }
      const groups = new Map(), chars = [];
      const desat = opts.desaturate != null ? opts.desaturate : 0;
      const text = message;
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const c = row * cols + col;
          if (bright[c] <= .03) {
            if (opts.t < opts.glitchUntil) glitch[c] = Infinity;
            continue;
          }
          const depthHere = zed[c];
          const gn = (rr, cc) => (rr < 0 || rr >= rows || cc < 0 || cc >= cols || bright[rr * cols + cc] <= .03) ? -3 : zed[rr * cols + cc];
          const yR = gn(row, col + 1), yL = gn(row, col - 1), yD = gn(row + 1, col), yU = gn(row - 1, col);
          const grad = Math.max(Math.abs(depthHere - yR), Math.abs(depthHere - yL), Math.abs(depthHere - yD), Math.abs(depthHere - yU));
          const edge = !msg[c] && grad > .35 && (grad > 2 || depthHere >= Math.max(yR, yL, yD, yU));
          let glyph = RAMP[Math.min(RAMP.length - 1, Math.floor(bright[c] * (RAMP.length - 1)))];
          if (bright[c] > .86) glyph = text[(row * cols + col) % text.length];
          if (edge) {
            const deg = (180 * Math.atan2(-(yR - yL) / cw, -(yD - yU) / ch) / Math.PI + 360) % 180;
            glyph = deg < 22.5 || deg >= 157.5 ? '-' : deg < 67.5 ? '/' : deg < 112.5 ? '|' : '\\';
          }
          if (msg[c]) glyph = text[msgIdx[c] % text.length];
          let R = rgb[3 * c], G = rgb[3 * c + 1], B = rgb[3 * c + 2];
          if (edge) { R = 1.25 * R + .06; G = 1.25 * G + .06; B = 1.25 * B + .06; }
          if (opts.t < opts.glitchUntil) {
            if (glitch[c] === Infinity) glitch[c] = opts.t;
            if (opts.t - glitch[c] < twinkle[c]) {
              R = .5 * R + .45; G = .5 * G + .45; B = .5 * B + .45;
              glyph = GLITCH[Math.floor(rand.next() * GLITCH.length)];
            }
          }
          if (desat) { const e = .3 * R + .59 * G + .11 * B; R += (e - R) * desat; G += (e - G) * desat; B += (e - B) * desat; }
          if (opts.ink) { R = .78 * Math.min(1, R); G = .7 * Math.min(1, G); B = .74 * Math.min(1, B); }
          if (glyph === ' ') continue;
          const key = `rgb(${shadeByte(R)},${shadeByte(G)},${shadeByte(B)})`;
          if (key === 'rgb(0,0,0)') continue;
          chars[c] = glyph;
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(c);
        }
      }
      ctx.textBaseline = 'top';
      for (const [color, cells] of groups) {
        ctx.fillStyle = color;
        for (const idx of cells) ctx.fillText(chars[idx], (idx % cols) * cw, Math.floor(idx / cols) * ch);
      }
    }
    return { resize, begin, splat, draw };
  }

  function makeBloom(alpha) {
    const big = document.createElement('canvas');
    const small = document.createElement('canvas');
    return (src, ctx) => {
      if (big.width !== Math.ceil(src.width / 5)) {
        big.width = Math.ceil(src.width / 5); big.height = Math.ceil(src.height / 5);
        small.width = Math.ceil(src.width / 18); small.height = Math.ceil(src.height / 18);
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      for (const c of [big, small]) {
        const cc = c.getContext('2d');
        cc.clearRect(0, 0, c.width, c.height);
        cc.drawImage(src, 0, 0, c.width, c.height);
        ctx.drawImage(c, 0, 0, src.width, src.height);
      }
      ctx.restore();
    };
  }

  function setup(canvas, ctx, w, h, cell) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const font = getComputedStyle(document.body).getPropertyValue('--font-jbm').trim();
    ctx.font = `700 ${cell}px ${font ? font + ', ' : ''}Consolas, Menlo, monospace`;
    return { cw: ctx.measureText('M').width, ch: Math.round(1.2 * cell) };
  }

  function mount(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const themePalette = { noir: 'rose', paper: 'rose', moss: 'moss', ember: 'ember' };
    let palette = null;
    try { const v = localStorage.getItem('lab-bloom'); if (v && PALETTES[v]) palette = v; } catch (e) {}
    if (!palette) palette = themePalette[(document.documentElement.dataset.theme || 'noir')] || 'rose';
    const geometry = makeGeometry(palette);
    const renderer = makeRenderer({ elev: 55 * Math.PI / 180, message: 'the lab ', cyFrac: .64 });
    const bloom = makeBloom(.85);
    let W = 1, H = 1, raf = 0, visible = true;
    let phase = 'grow', growth = 3.4;
    let yawBase = .6, yawVel = .12, aim = 0, aimNow = 0;
    let pressed = null;
    let last = performance.now();
    const canvasEl = canvas;

    function resize() {
      const r = canvasEl.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      const cell = W < 300 ? 6 : 7;
      const { cw, ch } = setup(canvasEl, ctx, W, H, cell);
      const depth = .42 * Math.min(W, 1.15 * H);
      renderer.resize(W, H, cw, ch, depth);
      if (reduced) render(0);
    }
    const ro = new ResizeObserver(resize);
    ro.observe(canvasEl);
    resize();

    function render(dt) {
      growth += dt;
      let scale = 0, blowT;
      if (phase === 'grow') {
        scale = 1 + 2.5 * Math.min(growth, 2.4);
        if (growth >= 2.4) { phase = 'idle'; growth = 0; }
      } else if (phase === 'idle') {
        scale = 6.6 + .5 * Math.sin(.8 * growth);
      } else if (phase === 'blow') {
        scale = 7;
        blowT = 7.6 + 1.1 * growth;
        if (growth > 2.2) { phase = 'grow'; growth = 0; }
      }
      aimNow += (aim - aimNow) * Math.min(1, 2.5 * dt);
      if (!pressed) yawVel += (.12 - yawVel) * Math.min(1, 1.5 * dt);
      yawBase += yawVel * dt;
      renderer.begin();
      geometry.blend(reduced ? 1 : Math.min(1, 3 * dt));
      geometry.frame(renderer, scale, { yaw: yawBase + aimNow, blowT });
      const ink = document.documentElement.dataset.theme === 'paper';
      renderer.draw(ctx, { t: phase === 'grow' ? growth + 1 : 99, glitchUntil: 3.4 * (phase === 'grow' ? 1 : 0), desaturate: 0, ink, background: null });
      if (!ink) bloom(canvasEl, ctx);
      if (!reduced && visible && !document.hidden) {
        raf = requestAnimationFrame(() => {
          const now = performance.now();
          const d = Math.min(.05, Math.max(0, (now - last) / 1000));
          last = now;
          render(d);
        });
      }
    }

    function start() {
      if (reduced) { render(0); return; }
      last = performance.now();
      raf = requestAnimationFrame(() => { last = performance.now(); render(.016); });
    }
    start();
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !reduced) { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(() => render(.016)); }
    });
    io.observe(canvasEl);

    function blow() { if (phase !== 'blow') { phase = 'blow'; growth = 0; } }
    window.addEventListener('hero-bloom', blow);
    const fig = canvasEl.closest('figure');
    const cap = fig && fig.querySelector('figcaption button');
    if (cap) cap.addEventListener('click', blow);

    canvasEl.addEventListener('pointerdown', (e) => {
      pressed = { x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, t: performance.now(), moved: 0, touch: e.pointerType !== 'mouse' };
      try { canvasEl.setPointerCapture(e.pointerId); } catch (err) {}
    });
    canvasEl.addEventListener('pointermove', (e) => {
      if (!pressed) return;
      const dx = e.clientX - pressed.x;
      pressed.x = e.clientX;
      pressed.moved = Math.max(pressed.moved, Math.hypot(e.clientX - pressed.startX, e.clientY - pressed.startY));
      yawBase += .012 * dx;
      yawVel = .6 * dx;
      if (reduced) render(0);
    });
    const release = () => {
      if (pressed) {
        const threshold = pressed.touch ? 10 : 4;
        const quick = !pressed.touch || performance.now() - pressed.t < 300;
        if (pressed.moved < threshold && quick) blow();
      }
      pressed = null;
    };
    canvasEl.addEventListener('pointerup', release);
    canvasEl.addEventListener('pointercancel', () => { pressed = null; });
    window.addEventListener('pointermove', (e) => {
      if (pressed || reduced) return;
      aim = (e.clientX / window.innerWidth - .5) * 1.1;
    }, { passive: true });

    function setPalette(name, save) {
      if (!PALETTES[name]) return;
      palette = name;
      if (save) { try { localStorage.setItem('lab-bloom', name); } catch (e) {} }
      geometry.paint(name);
      syncSwatches();
      if (reduced) render(0);
    }
    function syncSwatches() {
      const group = document.querySelector('[role="radiogroup"][aria-label="flower colours"]');
      if (!group) return;
      group.querySelectorAll('button[role="radio"]').forEach((b) => {
        const on = (b.getAttribute('aria-label') || '').toLowerCase() === palette;
        b.setAttribute('aria-checked', String(on));
        b.classList.toggle('ring-1', on);
        b.classList.toggle('ring-fg', on);
        b.classList.toggle('ring-offset-2', on);
        b.classList.toggle('ring-offset-bg', on);
        b.classList.toggle('opacity-70', !on);
      });
    }
    const group = document.querySelector('[role="radiogroup"][aria-label="flower colours"]');
    if (group) {
      group.querySelectorAll('button[role="radio"]').forEach((b) => {
        b.addEventListener('click', () => setPalette((b.getAttribute('aria-label') || '').toLowerCase(), true));
      });
      syncSwatches();
    }
    window.addEventListener('site-theme', () => {
      let saved = null;
      try { saved = localStorage.getItem('lab-bloom'); } catch (e) {}
      if (!saved) setPalette(themePalette[(document.documentElement.dataset.theme || 'noir')] || 'rose', false);
      if (reduced) render(0);
    });
  }

  window.LabBloom = { mount };
})();
