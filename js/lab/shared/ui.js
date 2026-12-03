/*
 * Lab UI — reusable instruments for experiments.
 *
 *   Lab.ui.stage(canvas, draw)      responsive, DPR-aware canvas loop
 *   Lab.ui.propertyPanel(root, {onFocus})   live registry readout
 *   Lab.ui.toast(message)           shared site toast when available
 *
 * Nothing here knows what a graph is. The panel renders whatever the registry
 * evaluates; the stage draws whatever the experiment asks it to draw.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  var ui = (Lab.ui = Lab.ui || {});

  function reduced() {
    if (window.LabSite && typeof window.LabSite.reduce === 'boolean') return window.LabSite.reduce;
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function toast(message) {
    if (window.LabSite && typeof window.LabSite.toast === 'function') {
      window.LabSite.toast(message);
    }
  }

  function cssVar(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }

  function palette() {
    return {
      bg: cssVar('--bg', '#0a0a0a'),
      surface: cssVar('--surface', '#111111'),
      surface2: cssVar('--surface-2', '#171717'),
      line: cssVar('--line', '#262626'),
      fg: cssVar('--fg', '#ededed'),
      muted: cssVar('--muted', '#a3a3a3'),
      faint: cssVar('--faint', '#6b6b6b'),
      accent: cssVar('--accent', '#ffffff'),
      danger: cssVar('--danger', '#f87171'),
      ok: cssVar('--ok', '#d4d4d4'),
    };
  }

  function withAlpha(color, alpha) {
    var hex = String(color || '').trim();
    var m = /^#([0-9a-f]{3})$/i.exec(hex);
    if (m) {
      hex = '#' + m[1].split('').map(function (c) { return c + c; }).join('');
    }
    var m6 = /^#([0-9a-f]{6})$/i.exec(hex);
    if (!m6) return color;
    var n = parseInt(m6[1], 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
  }

  function luminance(color) {
    var hex = String(color || '').trim();
    var m = /^#([0-9a-f]{3})$/i.exec(hex);
    if (m) hex = '#' + m[1].split('').map(function (c) { return c + c; }).join('');
    var m6 = /^#([0-9a-f]{6})$/i.exec(hex);
    if (!m6) return 0.5;
    var n = parseInt(m6[1], 16);
    var rgb = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map(function (v) {
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }

  function inkFor(fill) {
    return luminance(fill) > 0.52 ? '#0a0a0a' : '#fafafa';
  }

  /* ---------------- colour classes ----------------
   * A small, fixed palette for "group these vertices by value" views
   * (bipartite sides, chromatic classes, connected components). The first
   * eight are hand-picked to stay legible on both the dark and the paper
   * themes; beyond that the golden angle keeps hues apart. */
  var CLASS_COLOURS = [
    '#e0892c', '#33c8cc', '#b44ae0', '#3cb54a',
    '#e03a32', '#3150e8', '#d9c14a', '#9aa0ad',
  ];

  function classColours(count) {
    var n = Math.max(1, count || 1);
    var out = [];
    for (var i = 0; i < n; i++) out.push(classColour(i));
    return out;
  }

  function classColour(index) {
    var i = Math.max(0, index || 0);
    if (i < CLASS_COLOURS.length) return CLASS_COLOURS[i];
    return 'hsl(' + Math.round((i * 137.508) % 360) + ' 55% 60%)';
  }

  /* ---------------- tiny tween engine ----------------
   * A tween is { value, target, speed, snap }. advance(now) eases value toward
   * target and reports whether it moved. The stage keeps rendering while any
   * tween is unsettled, so callers only set targets and never run their own
   * animation loop. Under reduced motion tweens snap instantly. */
  function tween(value, speed) {
    return {
      value: value == null ? 0 : value,
      target: value == null ? 0 : value,
      speed: speed || 14,
      snap: 0.0008,
      set: function (target) { this.target = target; },
      jump: function (value) { this.value = value; this.target = value; },
      advance: function (dt, reduced) {
        if (reduced || Math.abs(this.target - this.value) < this.snap) {
          this.value = this.target;
          return false;
        }
        this.value += (this.target - this.value) * (1 - Math.exp(-this.speed * dt));
        return true;
      },
    };
  }

  function approach(value, target, speed, dt, reduced) {
    if (reduced || Math.abs(target - value) < 0.0008) return target;
    return value + (target - value) * (1 - Math.exp(-speed * dt));
  }

  function onTheme(fn) {
    if (window.LabSite && typeof window.LabSite.onTheme === 'function') {
      window.LabSite.onTheme(fn);
      return;
    }
    var obs = new MutationObserver(fn);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }

  /* ---------------- canvas stage ---------------- */
  function stage(canvas, draw) {
    var ctx = canvas.getContext('2d');
    var w = 0;
    var h = 0;
    var dpr = 1;
    var raf = 0;
    var running = false;
    var visible = true;
    var ro = null;
    var last = 0;
    var settle = 0;
    var active = null;

    function render(now) {
      if (!w || !h) return;
      var t = now || performance.now();
      var dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016;
      last = t;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      draw(ctx, w, h, t, dt);
    }

    function resize() {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      w = rect.width;
      h = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      last = 0;
      render();
    }

    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      var busy = active ? active() : false;
      if (busy && !reduced()) settle = 0.5;
      else if (settle > 0) settle -= 1 / 60;
      if (busy || (!reduced() && settle > 0)) render(now);
    }

    function start() {
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    }

    function stop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(resize);
      ro.observe(canvas.parentElement || canvas);
    } else {
      window.addEventListener('resize', resize);
    }

    if (typeof IntersectionObserver === 'function') {
      var io = new IntersectionObserver(function (entries) {
        visible = entries[0] ? entries[0].isIntersecting : true;
      });
      io.observe(canvas);
    }

    resize();
    start();

    return {
      render: render,
      resize: resize,
      start: start,
      stop: stop,
      wake: function () { settle = 0.5; },
      active: function (fn) { active = fn; },
      size: function () { return { w: w, h: h, dpr: dpr }; },
      local: function (event) {
        var rect = canvas.getBoundingClientRect();
        return { x: event.clientX - rect.left, y: event.clientY - rect.top };
      },
      destroy: function () {
        stop();
        if (ro) ro.disconnect();
        window.removeEventListener('resize', resize);
      },
    };
  }

  /* ---------------- property panel ---------------- */
  function propertyPanel(root, opts) {
    opts = opts || {};
    var focused = null;
    var results = [];

    root.innerHTML =
      '<div class="exp-props-head">' +
        '<span class="exp-props-title">live properties</span>' +
        '<span class="exp-props-count" data-count>—</span>' +
        '<span class="exp-live"><i aria-hidden="true"></i>auto</span>' +
      '</div>' +
      '<div class="exp-props-list" data-list role="list"></div>';

    var list = root.querySelector('[data-list]');
    var countEl = root.querySelector('[data-count]');

    function displayValue(r) {
      if (r.status === 'pass') return r.value && r.value !== 'true' ? r.value : 'yes';
      if (r.status === 'fail') return r.value && r.value !== 'false' ? r.value : 'no';
      if (r.status === 'na') return r.value || '—';
      return r.value || '';
    }

    function render() {
      var scroll = list.scrollTop;
      var groups = [];
      var index = {};
      results.forEach(function (r) {
        if (!index[r.group]) {
          index[r.group] = { name: r.group, rows: [] };
          groups.push(index[r.group]);
        }
        index[r.group].rows.push(r);
      });

      var pass = 0;
      var fail = 0;
      results.forEach(function (r) {
        if (r.status === 'pass') pass++;
        if (r.status === 'fail') fail++;
      });
      countEl.innerHTML = '<span class="is-pass">' + pass + '</span> pass · <span class="is-fail">' + fail + '</span> fail';

      list.innerHTML = groups.map(function (group) {
        var rows = group.rows.map(function (r) {
          return '<button type="button" class="exp-prop" data-prop="' + r.id + '" data-status="' + r.status + '"' +
            ' aria-pressed="' + (r.id === focused) + '" title="' + escapeAttr(r.hint || r.detail) + '">' +
            '<span class="exp-dot" data-status="' + r.status + '" aria-hidden="true"></span>' +
            '<span class="exp-prop-name">' + escapeHtml(r.label) + '</span>' +
            '<span class="exp-prop-value">' + escapeHtml(displayValue(r)) + '</span>' +
            '</button>';
        }).join('');
        return '<div class="exp-prop-group" role="group" aria-label="' + escapeAttr(group.name) + '">' +
          '<p class="exp-prop-group-label">' + escapeHtml(group.name) + '</p>' + rows + '</div>';
      }).join('');

      list.scrollTop = scroll;
    }

    list.addEventListener('click', function (event) {
      var row = event.target.closest('[data-prop]');
      if (!row) return;
      var id = row.getAttribute('data-prop');
      focused = focused === id ? null : id;
      render();
      if (typeof opts.onFocus === 'function') opts.onFocus(focused);
    });

    function update(next, focusId) {
      results = next || [];
      focused = focusId && results.some(function (row) { return row.id === focusId; }) ? focusId : null;
      render();
    }

    return {
      update: update,
      getFocus: function () { return focused; },
      focus: function (id) { focused = id || null; render(); },
    };
  }

  /* ---------------- small helpers ---------------- */
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/`/g, '&#96;');
  }

  function el(tag, className, html) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (html != null) node.innerHTML = html;
    return node;
  }

  /* ---------------- playback keys ----------------
   * One convention for every experiment (and future ones): space toggles
   * play/pause, shift+space steps, and the left/right arrows also step/back.
   * Returns 'play', 'step', 'back' or null. */
  function playbackAction(event) {
    var k = event.key;
    if (k === ' ' || k === 'Spacebar' || event.code === 'Space') {
      return event.shiftKey ? 'step' : 'play';
    }
    if (k === 'ArrowRight') return 'step';
    if (k === 'ArrowLeft') return 'back';
    return null;
  }

  ui.stage = stage;
  ui.propertyPanel = propertyPanel;
  ui.palette = palette;
  ui.onTheme = onTheme;
  ui.withAlpha = withAlpha;
  ui.inkFor = inkFor;
  ui.luminance = luminance;
  ui.CLASS_COLOURS = CLASS_COLOURS;
  ui.classColours = classColours;
  ui.classColour = classColour;
  ui.reduced = reduced;
  ui.toast = toast;
  ui.el = el;
  ui.escapeHtml = escapeHtml;
  ui.tween = tween;
  ui.approach = approach;
  ui.clamp = function (value, min, max) { return Math.max(min, Math.min(max, value)); };
  ui.easeOutCubic = function (t) { return 1 - Math.pow(1 - t, 3); };
  ui.easeInOutCubic = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  ui.easeOutBack = function (t) { var c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  ui.playbackAction = playbackAction;
})();
