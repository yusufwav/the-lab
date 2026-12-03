/*
 * Lab shark background — modular, theme-aware, off the main thread.
 *
 * A fixed, full-viewport ASCII "shark ocean" rendered behind experiment pages.
 * Reuses the vendored AsciiSharks engine (js/lab/vendor/ascii-sharks.js) and
 * recolours it from the site's CSS custom properties so it matches every theme
 * (noir / moss / ember / paper) and rebuilds on theme change.
 *
 * The engine is CPU-heavy (it paints an ASCII grid cell by cell), so when the
 * browser supports it we hand the canvas to a worker through OffscreenCanvas.
 * That keeps the sharks on their own clock and leaves the main thread free for
 * the graph stage — the two animations no longer share a frame budget.
 *
 * Usage on any page:
 *   <canvas data-shark-bg aria-hidden="true" class="shark-bg"></canvas>
 *   <script src="js/lab/vendor/ascii-sharks.js" defer></script>
 *   <script src="js/lab/shark-bg.js" defer></script>
 *
 * Optional keep-out: sharks are seeded in the visible gutters around an
 * element (e.g. the workbench) instead of behind it:
 *   <canvas data-shark-bg data-shark-keepout=".exp-workbench" ...></canvas>
 *
 * Or mount manually:
 *   Lab.sharkBg.mount(canvas, { keepOut: '.exp-workbench', sharks: 12 });
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  var KINDS = ['whale', 'hammerhead', 'mako', 'tiger', 'thresher', 'nurse', 'zebra', 'greathammer', 'classic'];
  var DEFAULT_SHARKS = 12;          /* same school size as portfolio-main/js/shark-bg.js */
  var DEFAULT_CELL_DIVISOR = 280;   /* finer cells = more resolved sharks */
  var SCRIPT_SRC = (document.currentScript && document.currentScript.src) || '';
  var VENDOR_URL = SCRIPT_SRC ? new URL('vendor/ascii-sharks.js', SCRIPT_SRC).href : '';

  function cssVar(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  function readColors() {
    return {
      bg: cssVar('--bg', '#0a0a0a'),
      fg: cssVar('--fg', '#ededed'),
      muted: cssVar('--muted', '#a3a3a3'),
      line: cssVar('--line', '#262626'),
    };
  }

  function hexToRgb(hex) {
    var h = String(hex || '').trim();
    var m = /^#([0-9a-f]{3})$/i.exec(h);
    if (m) h = '#' + m[1].split('').map(function (c) { return c + c; }).join('');
    var m6 = /^#([0-9a-f]{6})$/i.exec(h);
    if (!m6) return [200, 200, 200];
    var n = parseInt(m6[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgba(rgb, a) {
    return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + a + ')';
  }

  function buildPalette(colors) {
    var c = colors || readColors();
    var ink = hexToRgb(c.fg);
    var dim = hexToRgb(c.muted);
    var bgRgb = hexToRgb(c.bg);
    var lineRgb = hexToRgb(c.line);

    return {
      bg: c.bg,
      grid: rgba(lineRgb, 0.5),
      fish: ink,
      wake: ink,
      wakeAlpha: 0.4,
      heatHot: ink,
      heatCool: ink,
      glyphLit: rgba(bgRgb, 1),
      glyphShadow: rgba(bgRgb, 1),
      eye: c.bg,
      fleck: c.bg,
      spot: c.bg,
      mouth: c.bg,
      accents: [],
      tone: function (level, tr, tg, tb) {
        var k = Math.max(0, Math.min(1, level / 255));
        function ch(i) {
          var v = ink[i] + (dim[i] - ink[i]) * k;
          return Math.max(0, Math.min(255, Math.round(v)));
        }
        return 'rgb(' + ch(0) + ',' + ch(1) + ',' + ch(2) + ')';
      },
      line: rgba(ink, 0.7),
    };
  }

  function buildDotStyles(ink) {
    var styles = [];
    for (var b = 0; b < 5; b++) {
      for (var d = 0; d < 6; d++) {
        var a = ((d + 1) / 6) * (b === 4 ? 0.5 : 0.85);
        styles.push(rgba(ink, a));
      }
    }
    return styles;
  }

  function makeSpecs(count) {
    var specs = [];
    var n = count || DEFAULT_SHARKS;
    for (var i = 0; i < n; i++) {
      specs.push({ kind: KINDS[Math.floor(Math.random() * KINDS.length)], size: 0.3 + Math.random() * 0.3 });
    }
    return specs;
  }

  function prefersReduced() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function onTheme(fn) {
    if (Lab.ui && typeof Lab.ui.onTheme === 'function') return Lab.ui.onTheme(fn);
    if (window.LabSite && typeof window.LabSite.onTheme === 'function') {
      window.LabSite.onTheme(fn);
      return null;
    }
    var obs = new MutationObserver(fn);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return function () { obs.disconnect(); };
  }

  function keepOutRect(canvas, el) {
    if (!el) return null;
    var c = canvas.getBoundingClientRect();
    var r = el.getBoundingClientRect();
    return {
      x: Math.round(r.left - c.left),
      y: Math.round(r.top - c.top),
      w: Math.round(r.width),
      h: Math.round(r.height),
    };
  }

  /* Seed sharks in the visible gutters around the workbench. If the element
     leaves no meaningful side lanes (mobile), spread them over the viewport. */
  function layoutGutters(engine, keepOut) {
    var w = engine.world;
    if (!w || !w.width || !w.sharks.length) return;
    var minSide = Math.min(w.width, w.height);
    var leftEdge = keepOut ? Math.max(8, keepOut.x) : w.width * 0.18;
    var rightEdge = keepOut ? Math.min(w.width - 8, keepOut.x + keepOut.w) : w.width * 0.82;
    if (!keepOut || leftEdge < 24 || (w.width - rightEdge) < 24) {
      leftEdge = 0;
      rightEdge = w.width;
    }
    w.sharks.forEach(function (shark) {
      var rad = minSide * (0.5 + Math.random() * 0.3);
      shark.orbitRadius = rad;
      shark.orbitDir = Math.random() < 0.5 ? 1 : -1;
      var left = Math.random() < 0.5;
      var lane = left ? leftEdge : (w.width - rightEdge);
      var x = lane > 24 ? (left ? Math.random() * lane : rightEdge + Math.random() * lane) : Math.random() * w.width;
      var y = Math.random() * w.height;
      var heading = Math.random() * Math.PI * 2;
      var seg = shark.length / 19;
      for (var k = 0; k < 20; k++) {
        shark.nodes[k * 2] = x - Math.cos(heading) * seg * k;
        shark.nodes[k * 2 + 1] = y - Math.sin(heading) * seg * k;
      }
      shark.heading = heading;
    });
  }

  /* ---------------- worker source ---------------- */

  function workerSource() {
    return [
      'self.window = self;',
      'self.devicePixelRatio = 1;',
      'if (!self.getComputedStyle) self.getComputedStyle = function () { return { fontFamily: "monospace" }; };',
      'if (!self.document) self.document = {',
      '  createElement: function () { return new OffscreenCanvas(1, 1); },',
      '  fonts: { load: function () { return Promise.resolve([]); } },',
      '  documentElement: { addEventListener: function () {}, removeEventListener: function () {} }',
      '};',
      'if (!self.matchMedia) self.matchMedia = function () { return { matches: false, addEventListener: function () {}, removeEventListener: function () {} }; };',
      'if (!self.requestAnimationFrame) {',
      '  self.requestAnimationFrame = function (cb) { return setTimeout(function () { cb(performance.now()); }, 16); };',
      '  self.cancelAnimationFrame = function (id) { clearTimeout(id); };',
      '}',
      'class RO { observe() {} unobserve() {} disconnect() {} }',
      'class IO { constructor(cb) { this.cb = cb; } observe() {} unobserve() {} disconnect() {} }',
      'self.ResizeObserver = self.ResizeObserver || RO;',
      'self.IntersectionObserver = self.IntersectionObserver || IO;',
      'importScripts(' + JSON.stringify(VENDOR_URL) + ');',
      '',
      'function hexToRgb(hex) {',
      '  var h = String(hex || "").trim();',
      '  var m = /^#([0-9a-f]{3})$/i.exec(h);',
      '  if (m) h = "#" + m[1].split("").map(function (c) { return c + c; }).join("");',
      '  var m6 = /^#([0-9a-f]{6})$/i.exec(h);',
      '  if (!m6) return [200, 200, 200];',
      '  var n = parseInt(m6[1], 16);',
      '  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];',
      '}',
      'function rgba(rgb, a) { return "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + a + ")"; }',
      'function makePalette(c) {',
      '  var ink = hexToRgb(c.fg), dim = hexToRgb(c.muted), bgRgb = hexToRgb(c.bg), lineRgb = hexToRgb(c.line);',
      '  return {',
      '    bg: c.bg, grid: rgba(lineRgb, 0.5), fish: ink, wake: ink, wakeAlpha: 0.4,',
      '    heatHot: ink, heatCool: ink, glyphLit: rgba(bgRgb, 1), glyphShadow: rgba(bgRgb, 1),',
      '    eye: c.bg, fleck: c.bg, spot: c.bg, mouth: c.bg, accents: [], line: rgba(ink, 0.7),',
      '    tone: function (level) {',
      '      var k = Math.max(0, Math.min(1, level / 255));',
      '      function ch(i) { var v = ink[i] + (dim[i] - ink[i]) * k; return Math.max(0, Math.min(255, Math.round(v))); }',
      '      return "rgb(" + ch(0) + "," + ch(1) + "," + ch(2) + ")";',
      '    }',
      '  };',
      '}',
      'function makeDotStyles(ink) {',
      '  var out = [];',
      '  for (var b = 0; b < 5; b++) for (var d = 0; d < 6; d++) {',
      '    out.push(rgba(ink, ((d + 1) / 6) * (b === 4 ? 0.5 : 0.85)));',
      '  }',
      '  return out;',
      '}',
      '',
      'var engine = null, rect = { width: 0, height: 0 }, keepOut = null, cellDivisor = 280;',
      'var glass = null, glassCtx = null, glassRect = null, GLASS_SCALE = 0.5, GLASS_BLEED = 40;',
      'var glassSrc = null, glassSrcCtx = null;',
      '',
      'function sizeGlass() {',
      '  if (!glass || !glassRect) return;',
      '  var w = Math.max(1, Math.round((glassRect.w + GLASS_BLEED * 2) * GLASS_SCALE));',
      '  var h = Math.max(1, Math.round((glassRect.h + GLASS_BLEED * 2) * GLASS_SCALE));',
      '  if (glass.width !== w) glass.width = w;',
      '  if (glass.height !== h) glass.height = h;',
      '  if (glassSrc && (glassSrc.width !== w || glassSrc.height !== h)) {',
      '    glassSrc.width = w; glassSrc.height = h;',
      '  }',
      '}',
      'function paintGlass() {',
      '  if (!glassCtx || !glassSrcCtx || !glassRect || !engine) return;',
      '  var s = GLASS_SCALE, b = GLASS_BLEED;',
      '  var cw = engine.canvas.width, ch = engine.canvas.height;',
      '  var ox = (b - glassRect.x) * s, oy = (b - glassRect.y) * s;',
      '  var dw = cw * s, dh = ch * s;',
      '  var src = glassSrcCtx;',
      '  /* pass 1: lay the ocean into an opaque, bleed-padded buffer. The ocean',
      '     canvas stops at the viewport, so the margin is spliced from its edge',
      '     pixels; without this the blur would fade to transparent at the rim. */',
      '  src.setTransform(1, 0, 0, 1, 0, 0);',
      '  src.globalCompositeOperation = "copy";',
      '  src.fillStyle = "#000";',
      '  src.fillRect(0, 0, glass.width, glass.height);',
      '  src.globalCompositeOperation = "source-over";',
      '  src.drawImage(engine.canvas, ox, oy, dw, dh);',
      '  if (ox > 0) src.drawImage(engine.canvas, 0, 0, 1, ch, 0, oy, ox + 1, dh);',
      '  if (oy > 0) src.drawImage(engine.canvas, 0, 0, cw, 1, ox, 0, dw, oy + 1);',
      '  var rx = ox + dw, by = oy + dh;',
      '  if (rx < glass.width) src.drawImage(engine.canvas, cw - 1, 0, 1, ch, rx - 1, oy, glass.width - rx + 1, dh);',
      '  if (by < glass.height) src.drawImage(engine.canvas, 0, ch - 1, cw, 1, ox, by - 1, dw, glass.height - by + 1);',
      '  /* pass 2: one blur over the whole opaque buffer, so there are no seams */',
      '  glassCtx.setTransform(1, 0, 0, 1, 0, 0);',
      '  glassCtx.clearRect(0, 0, glass.width, glass.height);',
      '  glassCtx.filter = "blur(5px)";',
      '  glassCtx.drawImage(glassSrc, 0, 0);',
      '  glassCtx.filter = "none";',
      '}',
      '',
      'function applyColors(c) {',
      '  if (!engine) return;',
      '  var r = engine.renderer;',
      '  r.palette = makePalette(c);',
      '  r.dotStyles = makeDotStyles(hexToRgb(c.fg));',
      '  if (r.cols > 0) r.paintBackground();',
      '  if (engine.frozen) engine.drawStill();',
      '}',
      '',
      'function layout() {',
      '  if (!engine) return;',
      '  var w = engine.world;',
      '  if (!w || !w.width || !w.sharks.length) return;',
      '  var minSide = Math.min(w.width, w.height);',
      '  var leftEdge = keepOut ? Math.max(8, keepOut.x) : w.width * 0.18;',
      '  var rightEdge = keepOut ? Math.min(w.width - 8, keepOut.x + keepOut.w) : w.width * 0.82;',
      '  if (!keepOut || leftEdge < 24 || (w.width - rightEdge) < 24) { leftEdge = 0; rightEdge = w.width; }',
      '  w.sharks.forEach(function (shark) {',
      '    var rad = minSide * (0.5 + Math.random() * 0.3);',
      '    shark.orbitRadius = rad;',
      '    shark.orbitDir = Math.random() < 0.5 ? 1 : -1;',
      '    var left = Math.random() < 0.5;',
      '    var lane = left ? leftEdge : (w.width - rightEdge);',
      '    var x = lane > 24 ? (left ? Math.random() * lane : rightEdge + Math.random() * lane) : Math.random() * w.width;',
      '    var y = Math.random() * w.height;',
      '    var heading = Math.random() * Math.PI * 2;',
      '    var seg = shark.length / 19;',
      '    for (var k = 0; k < 20; k++) {',
      '      shark.nodes[k * 2] = x - Math.cos(heading) * seg * k;',
      '      shark.nodes[k * 2 + 1] = y - Math.sin(heading) * seg * k;',
      '    }',
      '    shark.heading = heading;',
      '  });',
      '}',
      '',
      'self.onmessage = function (e) {',
      '  var d = e.data;',
      '  if (!d) return;',
      '  if (d.type === "init") {',
      '    rect.width = d.width; rect.height = d.height;',
      '    keepOut = d.keepOut; cellDivisor = d.cellDivisor || 280;',
      '    var canvas = d.canvas;',
      '    canvas.getBoundingClientRect = function () {',
      '      return { left: 0, top: 0, width: rect.width, height: rect.height, right: rect.width, bottom: rect.height };',
      '    };',
      '    engine = new self.AsciiSharks.OceanEngine(canvas, d.specs, d.options);',
      '    glass = d.glass || null;',
      '    glassRect = d.glassRect || null;',
      '    if (glass) {',
      '      glassCtx = glass.getContext("2d");',
      '      glassSrc = new OffscreenCanvas(1, 1);',
      '      glassSrcCtx = glassSrc.getContext("2d");',
      '      sizeGlass();',
      '    }',
      '    try {',
      '      Object.defineProperty(engine.renderer, "cw", {',
      '        configurable: true,',
      '        get: function () { return Math.max(4, Math.round(engine.renderer.width / cellDivisor)); },',
      '        set: function () {}',
      '      });',
      '    } catch (err) {}',
      '    var nativeRender = engine.renderer.render.bind(engine.renderer);',
      '    var lastPaint = 0, frameMs = 1000 / (d.fps || 24);',
      '    engine.renderer.render = function (world, dt) {',
      '      if (!engine.frozen) {',
      '        var now = performance.now();',
      '        if (now - lastPaint < frameMs) return;',
      '        lastPaint = now;',
      '      }',
      '      nativeRender(world, dt);',
      '      paintGlass();',
      '    };',
      '    applyColors(d.colors);',
      '    engine.resize();',
      '    layout();',
      '    if (d.reduced) { engine.still = true; cancelAnimationFrame(engine.raf); engine.drawStill(); }',
      '  } else if (d.type === "theme") {',
      '    applyColors(d.colors);',
      '  } else if (d.type === "resize") {',
      '    rect.width = d.width; rect.height = d.height;',
      '    keepOut = d.keepOut;',
      '    glassRect = d.glassRect || glassRect;',
      '    sizeGlass();',
      '    if (engine) { engine.resize(); layout(); }',
      '  } else if (d.type === "layout") {',
      '    keepOut = d.keepOut;',
      '    if (d.glassRect) { glassRect = d.glassRect; sizeGlass(); }',
      '    layout();',
      '    if (engine && engine.frozen) engine.drawStill();',
      '  } else if (d.type === "motion") {',
      '    if (!engine) return;',
      '    engine.still = !!d.reduced;',
      '    if (d.reduced) { cancelAnimationFrame(engine.raf); engine.drawStill(); }',
      '    else engine.schedule();',
      '  } else if (d.type === "pause") {',
      '    if (engine) { engine.visible = false; cancelAnimationFrame(engine.raf); }',
      '  } else if (d.type === "resume") {',
      '    if (engine) { engine.visible = true; engine.schedule(); }',
      '  }',
      '};',
    ].join('\n');
  }

  /* ---------------- worker mount ---------------- */

  function mountWorker(canvas, opts, keepEl) {
    var worker;
    try {
      worker = new Worker(URL.createObjectURL(new Blob([workerSource()], { type: 'text/javascript' })));
    } catch (err) {
      return null;
    }
    var offscreen;
    try {
      offscreen = canvas.transferControlToOffscreen();
    } catch (err) {
      worker.terminate();
      return null;
    }
    canvas.dataset.sharkMode = 'worker';

    /* the blurred glass layer lives inside the keep-out element (the
       workbench) and is painted by the worker, so the main thread never
       pays for a live backdrop blur */
    var glass = null, glassOffscreen = null;
    if (keepEl) {
      glass = document.createElement('canvas');
      glass.className = 'shark-glass';
      glass.setAttribute('aria-hidden', 'true');
      keepEl.insertBefore(glass, keepEl.firstChild);
      try {
        glassOffscreen = glass.transferControlToOffscreen();
        keepEl.dataset.glass = 'canvas';
      } catch (err) {
        glass.remove();
        glass = null;
        keepEl.dataset.glass = 'backdrop';
      }
    }

    var rect = canvas.getBoundingClientRect();
    var transfer = [offscreen];
    if (glassOffscreen) transfer.push(glassOffscreen);
    worker.postMessage({
      type: 'init',
      canvas: offscreen,
      glass: glassOffscreen,
      width: Math.max(1, Math.round(rect.width)),
      height: Math.max(1, Math.round(rect.height)),
      cellDivisor: opts.cellDivisor,
      specs: makeSpecs(opts.sharks),
      options: { theme: 'dark', fish: 0, pointer: false, clearCentre: false, contain: false },
      colors: readColors(),
      keepOut: keepOutRect(canvas, keepEl),
      glassRect: keepOutRect(canvas, keepEl),
      reduced: prefersReduced(),
      fps: opts.fps || 24,
    }, transfer);
    if (document.hidden) worker.postMessage({ type: 'pause' });

    function postResize() {
      var r = canvas.getBoundingClientRect();
      var keep = keepOutRect(canvas, keepEl);
      worker.postMessage({
        type: 'resize',
        width: Math.max(1, Math.round(r.width)),
        height: Math.max(1, Math.round(r.height)),
        keepOut: keep,
        glassRect: keep,
      });
    }

    var ro = new ResizeObserver(postResize);
    ro.observe(canvas);
    var kro = null;
    if (keepEl && typeof ResizeObserver === 'function') {
      kro = new ResizeObserver(function () {
        var keep = keepOutRect(canvas, keepEl);
        worker.postMessage({ type: 'layout', keepOut: keep, glassRect: keep });
      });
      kro.observe(keepEl);
    }
    window.addEventListener('resize', postResize);

    var off = onTheme(function () {
      worker.postMessage({ type: 'theme', colors: readColors() });
    });

    var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    function onMotion() { worker.postMessage({ type: 'motion', reduced: prefersReduced() }); }
    if (mq && mq.addEventListener) mq.addEventListener('change', onMotion);

    function onVisibility() {
      worker.postMessage({ type: document.hidden ? 'pause' : 'resume' });
    }
    document.addEventListener('visibilitychange', onVisibility);

    return {
      worker: worker,
      destroy: function () {
        if (off) off();
        ro.disconnect();
        if (kro) kro.disconnect();
        window.removeEventListener('resize', postResize);
        if (mq && mq.removeEventListener) mq.removeEventListener('change', onMotion);
        document.removeEventListener('visibilitychange', onVisibility);
        worker.terminate();
        if (glass) glass.remove();
        if (keepEl) delete keepEl.dataset.glass;
        canvas.dataset.sharkMounted = 'false';
      },
    };
  }

  /* ---------------- main-thread fallback ---------------- */

  function mountMain(canvas, opts, keepEl) {
    canvas.dataset.sharkMode = 'main';
    if (keepEl) keepEl.dataset.glass = 'backdrop';
    var engine = new window.AsciiSharks.OceanEngine(canvas, makeSpecs(opts.sharks), {
      theme: 'dark',
      fish: 0,
      pointer: false,
      clearCentre: false,
      contain: false,
    });

    try {
      Object.defineProperty(engine.renderer, 'cw', {
        configurable: true,
        get: function () { return Math.max(5, Math.round(engine.renderer.width / Math.max(opts.cellDivisor, 200))); },
        set: function () {},
      });
    } catch (e) { /* property may be non-configurable; ignore */ }

    /* paint the ocean at a steady low rate; the world still simulates every
       frame, but the expensive ASCII pass no longer runs on every rAF */
    var nativeRender = engine.renderer.render.bind(engine.renderer);
    var lastPaint = 0, frameMs = 1000 / (opts.fps || 24);
    engine.renderer.render = function (world, dt) {
      if (!engine.frozen) {
        var now = performance.now();
        if (now - lastPaint < frameMs) return;
        lastPaint = now;
      }
      nativeRender(world, dt);
    };

    /* cap the backing store at 1x so the fallback stays affordable */
    engine.resize = function () {
      var r = canvas.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      engine.renderer.resize(r.width, r.height, 1);
      engine.world.resize(r.width, r.height, engine.renderer.cellWidth, engine.renderer.cellHeight);
      layoutGutters(engine, keepOutRect(canvas, keepEl));
      if (engine.frozen) engine.drawStill();
    };

    engine.renderer.palette = buildPalette();
    engine.renderer.dotStyles = buildDotStyles(hexToRgb(cssVar('--fg', '#ededed')));
    engine.resize();
    if (engine.renderer.cols > 0) engine.renderer.paintBackground();

    var off = onTheme(function () {
      engine.renderer.palette = buildPalette();
      engine.renderer.dotStyles = buildDotStyles(hexToRgb(cssVar('--fg', '#ededed')));
      if (engine.renderer.cols > 0) engine.renderer.paintBackground();
      if (engine.frozen) engine.drawStill();
    });

    return {
      engine: engine,
      destroy: function () {
        if (off) off();
        engine.destroy();
        canvas.dataset.sharkMounted = 'false';
      },
    };
  }

  function canUseWorker(canvas) {
    /* file:// pages cannot reliably start blob workers, so use the
       optimised main-thread fallback there and the worker on real hosts */
    return !!VENDOR_URL &&
      location.protocol !== 'file:' &&
      typeof Worker === 'function' &&
      typeof OffscreenCanvas === 'function' &&
      typeof canvas.transferControlToOffscreen === 'function';
  }

  function mount(canvas, options) {
    if (!canvas) throw new Error('Lab.sharkBg.mount needs a canvas element');
    if (!window.AsciiSharks || !window.AsciiSharks.OceanEngine) return null;
    if (canvas.dataset.sharkMounted === 'true') return null;
    canvas.dataset.sharkMounted = 'true';

    var opts = options || {};
    if (!opts.keepOut && canvas.dataset.sharkKeepout) opts.keepOut = canvas.dataset.sharkKeepout;
    opts.sharks = opts.sharks || DEFAULT_SHARKS;
    opts.cellDivisor = opts.cellDivisor || DEFAULT_CELL_DIVISOR;

    var keepEl = opts.keepOut ? document.querySelector(opts.keepOut) : null;

    if (canUseWorker(canvas)) {
      var workerMount = mountWorker(canvas, opts, keepEl);
      if (workerMount) return workerMount;
    }
    return mountMain(canvas, opts, keepEl);
  }

  Lab.sharkBg = { mount: mount };

  function boot() {
    /* wait one frame so deferred experiment scripts have mounted their
       workbench before we measure the keep-out rect */
    requestAnimationFrame(function () {
      document.querySelectorAll('[data-shark-bg]').forEach(function (canvas) {
        mount(canvas);
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
