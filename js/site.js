/* the lab — shared site behaviour */
(() => {
  'use strict';

  const BASE = window.__BASE__ || '';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------------- toast ---------------- */
  function toast(msg) {
    const host = $('[aria-live="polite"].fixed');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 2200);
    setTimeout(() => el.remove(), 2600);
  }

  /* ---------------- theme ---------------- */
  const THEMES = ['noir', 'moss', 'ember', 'paper'];
  const theme = () => document.documentElement.dataset.theme || 'noir';
  function syncThemeButton() {
    const t = theme();
    const btn = $('button[title^="theme:"]');
    if (!btn) return;
    btn.title = `theme: ${t} (t)`;
    btn.setAttribute('aria-label', `Colour theme: ${t}. Switch theme`);
    const label = btn.querySelector('span:last-child');
    if (label && !label.hasAttribute('aria-hidden')) label.textContent = t;
  }
  function setTheme(name, quiet) {
    if (!THEMES.includes(name)) return;
    document.documentElement.dataset.theme = name;
    try { localStorage.setItem('theme', name); } catch (e) {}
    syncThemeButton();
    window.dispatchEvent(new Event('site-theme'));
    if (!quiet) toast(`theme: ${name}`);
  }
  function cycleTheme() {
    setTheme(THEMES[(THEMES.indexOf(theme()) + 1) % THEMES.length]);
  }
  syncThemeButton();

  /* ---------------- scramble ---------------- */
  const SCRAMBLE = '!<>-_\\/[]{}—=+*^?#________';
  function scramble(el, ms = 550) {
    if (reduce) return;
    const final = el.dataset.text || el.textContent;
    el.dataset.text = final;
    const start = performance.now();
    const len = final.length;
    let frame;
    function tick(now) {
      const p = Math.min(1, (now - start) / ms);
      let out = '';
      for (let i = 0; i < len; i++) {
        const done = i / len < p;
        out += done ? final[i] : (final[i] === ' ' ? ' ' : SCRAMBLE[Math.floor(Math.random() * SCRAMBLE.length)]);
      }
      el.textContent = out;
      if (p < 1) frame = requestAnimationFrame(tick);
      else el.textContent = final;
    }
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  }
  $$('[data-scramble]').forEach((el, i) => setTimeout(() => scramble(el), reduce ? 0 : 90 + i * 25));
  $$('header [data-scramble]').forEach((el) => {
    el.addEventListener('pointerenter', () => scramble(el, 350));
  });

  /* ---------------- magnetic ---------------- */
  if (fine && !reduce) {
    const els = $$('[data-magnetic]');
    let mx = 0, my = 0, raf = 0;
    const move = () => {
      for (const el of els) {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        if (mx > r.left - 16 && mx < r.right + 16 && my > r.top - 16 && my < r.bottom + 16) {
          el.style.transform = `translate(${clamp((mx - cx) * .12, -3, 3).toFixed(1)}px, ${clamp((my - cy) * .12, -3, 3).toFixed(1)}px)`;
        } else if (el.style.transform) el.style.transform = '';
      }
      raf = 0;
    };
    window.addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY;
      if (!raf) raf = requestAnimationFrame(move);
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => els.forEach((el) => { el.style.transform = ''; }));
  }

  /* ---------------- ascii dot field ---------------- */
  const fieldStops = {
    rose: [1, .42, .62], ember: [1, .58, .18], moss: [.62, .86, .44], tide: [.32, .76, 1],
  };
  function fieldPalette() {
    let name = '';
    try { name = localStorage.getItem('lab-bloom') || ''; } catch (e) {}
    if (!name || (!fieldStops[name] && name !== 'prism')) {
      const t = document.documentElement.dataset.theme || 'noir';
      name = ({ noir: 'rose', paper: 'rose', moss: 'moss', ember: 'ember' })[t] || 'rose';
    }
    return name;
  }
  function initAsciiField() {
    let canvas = $$('canvas').find((c) => c.classList.contains('-z-10'));
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.className = 'pointer-events-none fixed inset-0 -z-10 h-full w-full';
      document.body.insertBefore(canvas, document.body.firstChild);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = matchMedia('(pointer: fine)').matches;
    const ramp = ' .:-=+*x#%@';
    let W = 0, H = 0, cols = 0, rows = 0;
    let raf = 0, last = 0, time = 100 * Math.random();
    let mx = -9999, my = -9999, sx = -9999, sy = -9999, strength = 0, target = 0;
    let faint = [107, 107, 107], paper = false;
    const colorCache = new Map();
    function readFaint() {
      const raw = (getComputedStyle(document.documentElement).getPropertyValue('--faint') || '#6b6b6b').trim().replace('#', '');
      const hex = raw.length === 3 ? raw.replace(/./g, '$&$&') : raw;
      const n = parseInt(hex, 16);
      faint = [(n >> 16) & 255, (n >> 8) & 255, 255 & n];
      paper = document.documentElement.dataset.theme === 'paper';
    }
    function colorKey(r, g, b, a) {
      const k = `${r},${g},${b},${a}`;
      let s = colorCache.get(k);
      if (!s) { s = `rgba(${k})`; if (colorCache.size > 4000) colorCache.clear(); colorCache.set(k, s); }
      return s;
    }
    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const font = getComputedStyle(document.body).getPropertyValue('--font-jbm').trim();
      ctx.font = `500 11px ${font ? font + ', ' : ''}Consolas, Menlo, monospace`;
      ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      cols = Math.ceil(W / 14) + 1;
      rows = Math.ceil(H / 18) + 2;
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      const scroll = reduced ? 0 : .33 * window.scrollY;
      const baseRow = Math.floor(scroll / 18);
      const off = -(scroll - 18 * baseRow);
      const name = fieldPalette();
      const prism = name === 'prism';
      const base = prism ? [255, 255, 255] : fieldStops[name].map((v) => Math.round(255 * v));
      const groups = new Map();
      const chars = Array(cols * rows);
      for (let r = 0; r < rows; r++) {
        const worldRow = r + baseRow;
        const py = 18 * r + off + 9;
        for (let col = 0; col < cols; col++) {
          const px = 14 * col + 7;
          const wave = .5
            + .25 * Math.sin(.19 * col + .32 * time + 1.6 * Math.sin(.11 * worldRow + .17 * time))
            + .25 * Math.sin(.23 * worldRow - .26 * time + 1.9 * Math.sin(.08 * col - .13 * time));
          let bri = wave * wave * wave * .42;
          let boost = 0;
          if (strength > .01) {
            const dx = px - sx, dy = py - sy;
            const d2 = (dx * dx + dy * dy) / 16900;
            if (d2 < 4) boost = Math.exp(-(1.6 * d2)) * strength;
          }
          bri = Math.min(1, bri + .6 * boost);
          const ci = Math.round(bri * (ramp.length - 1));
          if (ci < 1) continue;
          const sat = Math.round(6 * boost) / 6;
          let cr = base[0], cg = base[1], cb = base[2];
          if (prism && sat > 0) {
            const hue = ((14 * col + 18 * worldRow * .5) / 6 + 20 * time) % 360;
            const hueTo = (n) => {
              const k = (n + hue / 30) % 12;
              return Math.round(255 * (.62 - .38 * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
            };
            cr = hueTo(0); cg = hueTo(8); cb = hueTo(4);
            cr = 32 * Math.round(cr / 32); cg = 32 * Math.round(cg / 32); cb = 32 * Math.round(cb / 32);
          }
          if (paper) { cr *= .55; cg *= .55; cb *= .55; }
          const color = colorKey(
            Math.round(faint[0] + (cr - faint[0]) * sat),
            Math.round(faint[1] + (cg - faint[1]) * sat),
            Math.round(faint[2] + (cb - faint[2]) * sat),
            Math.round(10 * Math.min(1, (.16 + .55 * bri + .15 * boost) * 1)) / 10
          );
          const idx = r * cols + col;
          chars[idx] = ramp[ci];
          let arr = groups.get(color);
          if (!arr) { arr = []; groups.set(color, arr); }
          arr.push(idx);
        }
      }
      for (const [color, cells] of groups) {
        ctx.fillStyle = color;
        for (const idx of cells) {
          const x = idx % cols, y = (idx - x) / cols;
          ctx.fillText(chars[idx], 14 * x + 7, 18 * y + off + 9);
        }
      }
    }
    function loop(ts) {
      raf = requestAnimationFrame(loop);
      if (document.hidden || document.documentElement.dataset.intro === 'on' || ts - last < 33) return;
      const dt = Math.min(.1, (ts - last) / 1000);
      last = ts;
      time += dt;
      const ease = Math.min(1, 9 * dt);
      sx += (mx - sx) * ease;
      sy += (my - sy) * ease;
      strength += (target - strength) * Math.min(1, 4 * dt);
      draw();
    }
    function pointerMove(e) {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      if (strength === 0) { sx = mx; sy = my; }
      target = e.target && e.target.closest && e.target.closest("a, button, input, textarea, select, [role='button'], [role='radio'], kbd") ? .3 : .8;
    }
    function leave() { target = 0; }
    function redraw() { readFaint(); if (reduced) draw(); }
    readFaint();
    resize();
    if (reduced) draw();
    else raf = requestAnimationFrame(loop);
    const observer = new MutationObserver(() => { readFaint(); if (reduced) draw(); });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    addEventListener('resize', () => { resize(); if (reduced) draw(); });
    window.addEventListener('site-theme', redraw);
    if (finePointer && !reduced) {
      window.addEventListener('pointermove', pointerMove, { passive: true });
      document.documentElement.addEventListener('pointerleave', leave);
    }
  }
  initAsciiField();

  /* ---------------- intro ---------------- */
  const INTRO_TEXT = 'the lab()';
  const INTRO_RAMP = ' .:-=+*o#%@';
  const introClamp = (v) => Math.min(1, Math.max(0, v));
  const introSmooth = (a, b, x) => { const t = introClamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  function makeIntroStar() {
    let w = 0, h = 0, cellW = 6, cellH = 12, cols = 0, rows = 0;
    function splat(cx, cy, radius, yaw, pitch, out) {
      if (radius < 2) return;
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
      const x0 = Math.max(0, Math.floor((cx - radius) / cellW));
      const x1 = Math.min(cols - 1, Math.ceil((cx + radius) / cellW));
      const y0 = Math.max(0, Math.floor((cy - radius) / cellH));
      const y1 = Math.min(rows - 1, Math.ceil((cy + radius) / cellH));
      for (let row = y0; row <= y1; row++) {
        for (let col = x0; col <= x1; col++) {
          const dx = (col * cellW + cellW / 2 - cx) / radius;
          const dy = (row * cellH + cellH / 2 - cy) / radius;
          const rx = dx * cosY + dy * sinY;
          const ry = -dx * sinY + dy * cosY;
          const star = Math.pow(Math.abs(rx), .52) + Math.pow(Math.abs(ry), .52);
          if (star > 1) continue;
          const ridges = .5 + .18 * Math.sin((rx - ry) * 7);
          const core = Math.max(0, 1 - 2.4 * Math.hypot(rx, ry));
          const band = Math.exp(-(((rx + ry) * .7 - pitch) ** 2) / .02);
          const rim = .25 * (star > .82 ? 1 : 0);
          out.push([col, row, Math.min(1, .75 * ridges + .6 * core + .7 * band + rim)]);
        }
      }
    }
    return {
      resize(width, height, cw, ch) {
        w = width; h = height; cellW = cw; cellH = ch;
        cols = Math.ceil(w / cellW); rows = Math.ceil(h / cellH);
      },
      draw(ctx, t) {
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, h);
        const cells = [];
        const base = .34 * Math.min(w, h);
        const zoomIn = 1 - Math.pow(1 - introSmooth(.05, .6, t), 3);
        const zoomOut = Math.pow(introSmooth(.72, 1.3, t), 3);
        const yaw = -.35 * Math.PI + .6 * Math.PI * introSmooth(.05, 1.3, t);
        const pitch = -1.2 + 2.4 * introSmooth(.4, .95, t);
        splat(w / 2, h / 2, base * zoomIn * (1 - zoomOut), yaw, pitch, cells);
        const wisp = (a, b) => Math.sin(Math.PI * introClamp((t - a) / (b - a)));
        splat(w / 2 + .95 * base, h / 2 - .7 * base, .16 * base * wisp(.35, .95), 0, 0, cells);
        splat(w / 2 - .85 * base, h / 2 + .75 * base, .11 * base * wisp(.5, 1.1), 0, 0, cells);
        ctx.textBaseline = 'top';
        const groups = new Map();
        for (const [col, row, bright] of cells) {
          const level = Math.max(1, Math.round(12 * bright));
          const rampIdx = Math.max(1, Math.min(INTRO_RAMP.length - 1, Math.round(bright * (INTRO_RAMP.length - 1))));
          const ch = INTRO_RAMP[rampIdx];
          let arr = groups.get(level);
          if (!arr) { arr = []; groups.set(level, arr); }
          arr.push([col, row, ch]);
        }
        for (const [level, list] of groups) {
          const shade = Math.round(120 + level / 12 * 135);
          ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
          for (const [col, row, ch] of list) ctx.fillText(ch, col * cellW, row * cellH);
        }
      },
    };
  }

  function makeIntroBloom(strength) {
    const small = document.createElement('canvas');
    const tiny = document.createElement('canvas');
    return (src, ctx) => {
      if (small.width !== Math.ceil(src.width / 5)) {
        small.width = Math.ceil(src.width / 5); small.height = Math.ceil(src.height / 5);
        tiny.width = Math.ceil(src.width / 18); tiny.height = Math.ceil(src.height / 18);
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = strength;
      for (const off of [small, tiny]) {
        const oc = off.getContext('2d');
        oc.clearRect(0, 0, off.width, off.height);
        oc.drawImage(src, 0, 0, off.width, off.height);
        ctx.drawImage(off, 0, 0, src.width, src.height);
      }
      ctx.restore();
    };
  }

  const intro = $('#intro');
  let introRunning = false;
  let introRaf = 0;
  let introStart = 0;
  let introStopping = 0;

  function runIntro(force) {
    if (!intro) return;
    const canvas = intro.querySelector('canvas');
    const textWrap = intro.querySelector('[data-intro-text]') || intro.querySelector('div');
    const textEl = textWrap ? (textWrap.querySelector('[data-intro-copy]') || textWrap.querySelector('span')) : null;
    if (reduce || !canvas) {
      intro.hidden = true;
      document.documentElement.dataset.intro = 'off';
      return;
    }
    let seen = false;
    try { seen = sessionStorage.getItem('lab-intro') === '1'; } catch (e) {}
    if (!force && seen) {
      intro.hidden = true;
      document.documentElement.dataset.intro = 'off';
      return;
    }
    try { sessionStorage.setItem('lab-intro', '1'); } catch (e) {}
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const star = makeIntroStar();
    const bloom = makeIntroBloom(.7);
    const textStart = .05;
    const perChar = .022;
    const starStart = textStart + INTRO_TEXT.length * perChar + .15;
    let w = 1, h = 1;

    function resize() {
      w = Math.max(1, innerWidth); h = Math.max(1, innerHeight);
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const font = getComputedStyle(document.body).getPropertyValue('--font-jbm').trim();
      const size = w < 640 ? 8 : 10;
      ctx.font = `700 ${size}px ${font ? font + ', ' : ''}Consolas, Menlo, monospace`;
      const cellW = ctx.measureText('M').width;
      const cellH = Math.round(1.2 * size);
      star.resize(w, h, cellW, cellH);
    }

    function finishNow() {
      introRunning = false;
      cancelAnimationFrame(introRaf);
      intro.hidden = true;
      intro.style.opacity = '';
      document.documentElement.dataset.intro = 'off';
    }

    function frame(now) {
      if (!introRunning) return;
      const t = (now - introStart) / 1000;
      if (t >= starStart + 1.85 || (introStopping && now - introStopping > 350)) {
        finishNow();
        return;
      }
      if (textEl) textEl.textContent = INTRO_TEXT.slice(0, Math.max(0, Math.min(INTRO_TEXT.length, Math.floor((t - textStart) / perChar) + 1)));
      if (textWrap) textWrap.style.opacity = String(Math.max(0, Math.min(1, 1 - (t - starStart) / .15)));
      const starTime = t - starStart;
      if (starTime >= 0) {
        star.draw(ctx, starTime);
        bloom(canvas, ctx);
      }
      intro.style.opacity = introStopping
        ? String(Math.max(0, 1 - (now - introStopping) / 350))
        : String(1 - introSmooth(1.2, 1.85, starTime));
      introRaf = requestAnimationFrame(frame);
    }

    if (textWrap) textWrap.style.width = (INTRO_TEXT.length + 1) + 'ch';
    intro.hidden = false;
    resize();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (textEl) textEl.textContent = '';
    if (textWrap) textWrap.style.opacity = '1';
    intro.style.opacity = '1';
    document.documentElement.dataset.intro = 'on';
    introStopping = 0;
    introRunning = true;
    introStart = performance.now();
    cancelAnimationFrame(introRaf);
    introRaf = requestAnimationFrame(frame);
  }

  const introSkip = (e) => {
    if (!introRunning || introStopping) return;
    if (e) { e.preventDefault(); e.stopPropagation(); }
    introStopping = performance.now();
  };
  if (intro) {
    intro.addEventListener('pointerdown', introSkip);
    window.addEventListener('keydown', introSkip, true);
    addEventListener('resize', () => { if (introRunning) { runIntro(true); } });
    window.addEventListener('replay-intro', () => runIntro(true));
  }
  runIntro(false);

  /* ---------------- overlays ---------------- */
  let lockCount = 0;
  const hadOverflow = document.body.style.overflow;
  function lockScroll(on) {
    lockCount = Math.max(0, lockCount + (on ? 1 : -1));
    document.body.style.overflow = lockCount ? 'hidden' : hadOverflow;
  }
  function backdrop(extra) {
    const b = document.createElement('div');
    b.className = 'ui-backdrop' + (extra || '');
    return b;
  }
  function closeOnBackdrop(el, close) {
    el.addEventListener('pointerdown', (e) => { if (e.target === el) close(); });
  }

  /* ---------------- shortcuts ---------------- */
  let shortcutsEl = null;
  function openShortcuts() {
    if (shortcutsEl) return;
    const el = backdrop();
    const rows = [
      ['⌘K / ctrl K', 'open the command menu'],
      ['t', 'switch theme'],
      ['?', 'this sheet'],
      ['esc', 'close whatever is open'],
      ['↑ ↓', 'walk the command menu'],
    ];
    el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">
      <div class="sheet-head"><span style="color:var(--accent)">⌘</span><span>keyboard shortcuts</span><button class="x" type="button" aria-label="Close">×</button></div>
      <div class="sheet-body">${rows.map(([k, v]) => `<div class="shortcut-row"><span>${esc(v)}</span><kbd>${esc(k)}</kbd></div>`).join('')}</div>
      <div class="palette-foot"><span>every page shares the same command menu and theme controls.</span></div>
    </div>`;
    document.body.appendChild(el);
    shortcutsEl = el;
    const close = () => {
      if (!shortcutsEl) return;
      shortcutsEl.remove();
      shortcutsEl = null;
      lockScroll(false);
    };
    el.querySelector('.x').addEventListener('click', close);
    closeOnBackdrop(el, close);
    lockScroll(true);
  }

  /* ---------------- command palette ---------------- */
  let paletteEl = null, paletteInput = null, paletteList = null, paletteItems = [], paletteIndex = 0;
  function goHash(id) {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
      try { history.replaceState(null, '', '#' + id); } catch (e) {}
    } else {
      location.href = BASE + 'index.html#' + id;
    }
  }
  function paletteData() {
    const data = [
      { g: '→', label: 'go to philosophy', hint: 'section', run: () => goHash('about') },
      { g: '→', label: 'go to laboratories', hint: 'section', run: () => goHash('labs') },
      { g: '→', label: 'go to experiments', hint: 'section', run: () => goHash('experiments') },
      { g: '→', label: 'go to notes', hint: 'section', run: () => goHash('notes') },
    ];

    const seen = new Set();
    $$('[data-lab-link]').forEach((a) => {
      const href = a.href;
      if (seen.has(href)) return;
      seen.add(href);
      const label = a.textContent.trim().replace(/\s+/g, ' ');
      data.push({ g: '◇', label: 'open lab · ' + label, hint: 'laboratory', run: () => { location.href = href; } });
    });

    const seenExperiments = new Set();
    $$('[data-experiment-link]').forEach((a) => {
      const key = a.dataset.experimentLink || a.href;
      if (seenExperiments.has(key)) return;
      seenExperiments.add(key);
      const label = a.textContent.trim().replace(/\s+/g, ' ');
      const rawHref = a.getAttribute('href') || '';
      const live = a.dataset.experimentLive === 'true';
      const planned = !live && (!rawHref || rawHref.startsWith('#'));
      data.push({
        g: '▸',
        label: 'open experiment · ' + label,
        hint: live ? 'live' : planned ? 'planned' : 'experiment',
        run: () => {
          if (live) {
            goHash('bench');
            document.dispatchEvent(new CustomEvent('lab:experiment-open', { detail: { id: key } }));
          } else if (planned) {
            goHash('bench');
            toast(label + ' is planned');
          } else {
            location.href = a.href;
          }
        },
      });
    });

    THEMES.forEach((t) => data.push({ g: '◐', label: 'theme: ' + t, hint: 'theme', run: () => setTheme(t) }));
    data.push(
      { g: '↻', label: 'replay the intro', hint: 'intro', run: () => runIntro(true) },
      { g: '⌘', label: 'keyboard shortcuts', hint: '?', run: () => openShortcuts() },
      { g: '↗', label: 'source repository', hint: 'soon', run: () => toast('the source link is not published yet') },
    );
    return data;
  }
  function renderPalette(q = '') {
    const data = paletteData().filter((d) => (d.label + ' ' + d.hint).toLowerCase().includes(q.toLowerCase()));
    paletteItems = data;
    paletteIndex = clamp(paletteIndex, 0, Math.max(0, data.length - 1));
    paletteList.innerHTML = data.length ? data.map((d, i) => `<button type="button" class="palette-item" data-i="${i}" data-active="${i === paletteIndex}"><span class="pi-g">${esc(d.g)}</span><span>${esc(d.label)}</span><span class="pi-k">${esc(d.hint)}</span></button>`).join('') : '<div class="palette-empty">no matches</div>';
    paletteList.querySelectorAll('.palette-item').forEach((b) => {
      b.addEventListener('click', () => { const d = paletteItems[+b.dataset.i]; if (d) { closePalette(); d.run(); } });
      b.addEventListener('pointerenter', () => { paletteIndex = +b.dataset.i; paintActive(); });
    });
  }
  function paintActive() {
    paletteList.querySelectorAll('.palette-item').forEach((b) => b.setAttribute('data-active', String(+b.dataset.i === paletteIndex)));
  }
  function openPalette() {
    if (paletteEl) return;
    const el = backdrop();
    el.innerHTML = `<div class="palette" role="dialog" aria-modal="true" aria-label="Command menu">
      <input class="palette-input" type="text" placeholder="search the lab…" aria-label="Search" autocomplete="off"/>
      <div class="palette-list"></div>
      <div class="palette-foot"><span>↑↓ navigate</span><span>↵ select</span><span>esc close</span><span>cmd k</span></div>
    </div>`;
    document.body.appendChild(el);
    paletteEl = el;
    paletteInput = el.querySelector('.palette-input');
    paletteList = el.querySelector('.palette-list');
    paletteIndex = 0;
    renderPalette('');
    paletteInput.addEventListener('input', () => { paletteIndex = 0; renderPalette(paletteInput.value); });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); paletteIndex = Math.min(paletteIndex + 1, paletteItems.length - 1); paintActive(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); paletteIndex = Math.max(0, paletteIndex - 1); paintActive(); }
      if (e.key === 'Enter') { e.preventDefault(); const d = paletteItems[paletteIndex]; if (d) { closePalette(); d.run(); } }
    });
    closeOnBackdrop(el, closePalette);
    lockScroll(true);
    setTimeout(() => { if (paletteInput) paletteInput.focus(); }, 20);
  }
  function closePalette() {
    if (!paletteEl) return;
    paletteEl.remove(); paletteEl = null; paletteInput = null; paletteList = null;
    lockScroll(false);
  }

  /* ---------------- bloom ---------------- */
  if (window.LabBloom) {
    const heroBloom = $$('canvas[aria-label="An ASCII-art flower, rendered in 3D. Drag to spin it; click to blow it away."]')[0];
    if (heroBloom) window.LabBloom.mount(heroBloom);
  }

  /* ---------------- header / nav ---------------- */
  $$('header button').forEach((btn) => {
    const title = (btn.getAttribute('title') || '').toLowerCase();
    if (btn.getAttribute('aria-label') === 'Open command menu') btn.addEventListener('click', openPalette);
    else if (title.startsWith('theme:')) btn.addEventListener('click', cycleTheme);
  });

  /* ---------------- overlays stack ---------------- */
  function closeTop() {
    if (paletteEl) return closePalette();
    if (shortcutsEl) { shortcutsEl.remove(); shortcutsEl = null; lockScroll(false); return; }
  }
  addEventListener('keydown', (e) => {
    const t = e.target;
    const typing = t && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable);
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); paletteEl ? closePalette() : openPalette(); return; }
    if (e.key === 'Escape') { closeTop(); return; }
    if (typing) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === '?') { e.preventDefault(); openShortcuts(); return; }
    if (e.key.toLowerCase() === 't') { cycleTheme(); return; }
  });

  /* ---------------- public hooks for future experiments ---------------- */
  window.LabSite = {
    theme,
    setTheme,
    cycleTheme,
    toast,
    reduce,
    onTheme(fn) { window.addEventListener('site-theme', () => fn(theme())); },
  };

  console.log('%cthe lab\n%cinteractive mathematics & computation\n\n%cexperiments are built in the open. the source link will be added when the repository is public.', 'color:#ffffff;font:600 13px monospace', 'color:#a1a1aa;font:12px monospace', 'color:#71717a;font:12px monospace');
})();
