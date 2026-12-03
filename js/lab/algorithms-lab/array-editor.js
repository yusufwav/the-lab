/*
 * Lab array editor — a reusable, canvas-based bar view of a number array.
 *
 *   var editor = Lab.arrayEditor.mount(canvas, {
 *     values: [3, 1, 2],
 *     interactive: false,
 *     onPick: function (index) {}
 *   });
 *
 *   editor.setArray(values, { reveal: true });   // ease bars to a new snapshot
 *   editor.setOverlay({ bars: { 0: { tone: 'compare' } }, dim: false });
 *   editor.flash();
 *
 * The editor owns drawing and easing. It does not know about sorting, panels
 * or the algorithms page: it just shows an array and whatever tones it is
 * handed. Animation is change-driven — bars glide to a new snapshot, a role
 * change blooms once, and an idle stage holds a still frame (no loop).
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  if (!Lab.ui) return;

  var TAU = Math.PI * 2;

  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

  function roundRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  /* tone -> how a bar is painted */
  function toneStyle(tone, pal) {
    switch (tone) {
      case 'sorted': return { stroke: pal.ok, fill: Lab.ui.withAlpha(pal.ok, 0.16), text: pal.fg, glow: 0, lift: 0, weight: 1.4 };
      case 'compare': return { stroke: pal.accent, fill: Lab.ui.withAlpha(pal.accent, 0.14), text: pal.fg, glow: 8, lift: 5, weight: 1.8 };
      case 'swap': return { stroke: pal.accent, fill: Lab.ui.withAlpha(pal.accent, 0.92), text: '#0a0a0a', glow: 16, lift: 7, weight: 2 };
      case 'key': return { stroke: '#e0892c', fill: 'rgba(224,137,44,0.28)', text: pal.fg, glow: 10, lift: 5, weight: 1.8 };
      case 'min': return { stroke: '#e0a33c', fill: 'rgba(224,163,60,0.26)', text: pal.fg, glow: 10, lift: 5, weight: 1.8 };
      default: return { stroke: pal.line, fill: pal.surface2, text: pal.muted, glow: 0, lift: 0, weight: 1 };
    }
  }

  function mount(canvas, options) {
    if (!canvas) throw new Error('Lab.arrayEditor.mount needs a canvas element');
    var opts = options || {};

    var target = (opts.values || []).slice();
    var display = target.slice();      /* eased heights, in value units */
    var maxTarget = Math.max.apply(null, target.concat([1]));
    var tones = {};                    /* position -> tone (target) */
    var toneAnim = new Map();          /* position -> { on, tone, born } */
    var revealAt = 0;
    var flashUntil = 0;
    var dirty = false;
    var hover = -1;
    var interactive = opts.interactive !== false;
    var stage = null;

    function approach(value, goal, speed, dt) {
      if (Lab.ui.reduced() || Math.abs(goal - value) < 0.0008) return goal;
      dirty = true;
      return value + (goal - value) * (1 - Math.exp(-speed * dt));
    }

    function layout(w, h) {
      var n = target.length;
      var padL = 22, padR = 22, padT = 30, padB = 24;
      var innerW = Math.max(1, w - padL - padR);
      var innerH = Math.max(1, h - padT - padB);
      var slot = n ? innerW / n : innerW;
      var barW = clamp(slot * 0.64, 3, 72);
      return { n: n, padL: padL, padT: padT, innerW: innerW, innerH: innerH, slot: slot, barW: barW, baseY: padT + innerH };
    }

    function setArray(values, settings) {
      var next = (values || []).slice();
      var config = settings || {};
      var lengthChanged = next.length !== target.length;
      target = next;
      maxTarget = Math.max.apply(null, target.concat([1]));
      if (lengthChanged) {
        display = target.map(function () { return 0; });
        toneAnim.clear();
        if (config.reveal !== false) revealAt = performance.now();
      } else if (config.reveal) {
        display = target.map(function () { return 0; });
        revealAt = performance.now();
      }
      /* keep display length in step with target */
      while (display.length < target.length) display.push(0);
      if (display.length > target.length) display.length = target.length;
      if (stage) { stage.wake(); stage.render(); }
    }

    function setOverlay(next) {
      tones = (next && next.bars) ? next.bars : {};
      overlayDim = !!(next && next.dim);
      if (stage) { stage.wake(); stage.render(); }
    }
    var overlayDim = false;

    function toneEntry(pos) {
      var entry = toneAnim.get(pos);
      if (!entry) { entry = { on: 0, tone: null, born: 0 }; toneAnim.set(pos, entry); }
      return entry;
    }

    function drawGrid(ctx, w, h, pal) {
      ctx.save();
      ctx.fillStyle = pal.dot || pal.line;
      ctx.globalAlpha = 0.5;
      var s = 26;
      for (var dx = s / 2; dx < w; dx += s) {
        for (var dy = s / 2; dy < h; dy += s) ctx.fillRect(dx, dy, 1.2, 1.2);
      }
      ctx.restore();
    }

    function draw(ctx, w, h, now, dt) {
      var pal = Lab.ui.palette();
      var quiet = Lab.ui.reduced();
      var step = dt || 0.016;
      var L = layout(w, h);
      dirty = false;

      drawGrid(ctx, w, h, pal);

      /* baseline */
      ctx.save();
      ctx.strokeStyle = pal.line;
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(L.padL - 6, L.baseY + 0.5);
      ctx.lineTo(w - L.padR + 6, L.baseY + 0.5);
      ctx.stroke();
      ctx.restore();

      if (overlayDim && !quiet) {
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = pal.bg;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      var revealT = revealAt ? clamp((now - revealAt) / 640, 0, 1) : 1;
      var revealEase = Lab.ui.easeOutCubic(revealT);
      var n = L.n;

      for (var i = 0; i < n; i++) {
        var goalH = target[i];
        display[i] = approach(display[i] == null ? 0 : display[i], goalH, 15, step);

        var spec = tones[i];
        var tone = spec ? spec.tone : null;
        var entry = toneEntry(i);
        if (tone !== entry.tone) {
          entry.tone = tone;
          entry.on = Math.min(entry.on, 0.4);
          if (tone === 'swap' || tone === 'compare' || tone === 'key' || tone === 'min') entry.born = now;
        }
        entry.on = approach(entry.on, spec ? 1 : 0, 13, step);

        var style = toneStyle(tone, pal);
        var mix = entry.on;                 /* how much the tone shows */
        var barH = L.innerH * (maxTarget ? display[i] / maxTarget : 0);
        /* reveal grows the bar up from the baseline with a slight stagger */
        var delay = clamp(i * 0.028, 0, 0.5);
        var rt = quiet ? 1 : clamp((revealT - delay) / (1 - delay || 1), 0, 1);
        if (!quiet && rt < 1) dirty = true;
        barH *= (0.2 + 0.8 * Lab.ui.easeOutCubic(rt));

        var lift = style.lift * mix;
        var x = L.padL + L.slot * i + (L.slot - L.barW) / 2;
        var y = L.baseY - barH - lift;

        /* one-shot bloom when the bar takes an emphatic role */
        var bloom = 0;
        if (!quiet && entry.born) {
          var bt = (now - entry.born) / 480;
          if (bt < 1) { bloom = (1 - bt) * (1 - bt); dirty = true; }
        }

        /* bar body */
        ctx.save();
        if (style.glow && mix > 0.02 && !quiet) {
          ctx.shadowColor = style.stroke;
          ctx.shadowBlur = style.glow * mix + bloom * 10;
        }
        var fill = mix > 0.02 ? blend(pal.surface2, style.fill, mix) : pal.surface2;
        var stroke = mix > 0.02 ? blend(pal.line, style.stroke, mix) : pal.line;
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1 + (style.weight - 1) * mix;
        var grow = 1 + bloom * 0.05;
        var drawW = L.barW * grow;
        var drawX = x - (drawW - L.barW) / 2;
        roundRect(ctx, drawX, y, drawW, Math.max(1, barH), Math.min(4, L.barW / 2));
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        /* value label */
        if (n <= 20 && L.barW >= 12) {
          ctx.save();
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = mix > 0.5 ? style.text : pal.muted;
          ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(String(target[i]), x + L.barW / 2, y - 4);
          ctx.restore();
        }

        /* index label */
        if (n <= 24) {
          ctx.save();
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = mix > 0.5 ? style.stroke : pal.faint;
          ctx.font = '9px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(String(i), x + L.barW / 2, L.baseY + 6);
          ctx.restore();
        }
      }

      /* mount flash */
      if (now < flashUntil && !quiet) {
        var progress = 1 - (flashUntil - now) / 900;
        ctx.save();
        ctx.globalAlpha = 0.5 * (1 - progress);
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, w - 2, h - 2);
        ctx.restore();
        dirty = true;
      }
    }

    /* mix two css colours; both are hex, so parse and lerp */
    function blend(a, b, t) {
      var ca = hex(a), cb = hex(b);
      if (!ca || !cb) return t > 0.5 ? b : a;
      var r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
      var g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
      var bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
      return 'rgb(' + r + ',' + g + ',' + bl + ')';
    }
    function hex(color) {
      var m = /^#([0-9a-f]{6})$/i.exec(String(color || '').trim());
      if (!m) return null;
      var n = parseInt(m[1], 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }

    /* ---------------- pointer (optional) ---------------- */

    function hit(px, py) {
      var rect = canvas.getBoundingClientRect();
      var w = rect.width, h = rect.height;
      var L = layout(w, h);
      if (py > L.baseY + 8 || py < L.padT - 20) return -1;
      var i = Math.floor((px - L.padL) / L.slot);
      if (i < 0 || i >= L.n) return -1;
      return i;
    }
    function onMove(event) {
      if (!interactive) return;
      var rect = canvas.getBoundingClientRect();
      var i = hit(event.clientX - rect.left, event.clientY - rect.top);
      if (i !== hover) { hover = i; canvas.style.cursor = i >= 0 ? 'pointer' : 'default'; if (stage) stage.wake(); }
    }
    function onLeave() { hover = -1; canvas.style.cursor = 'default'; if (stage) stage.wake(); }
    function onClick(event) {
      if (!interactive) return;
      var rect = canvas.getBoundingClientRect();
      var i = hit(event.clientX - rect.left, event.clientY - rect.top);
      if (i >= 0 && typeof opts.onPick === 'function') opts.onPick(i);
    }

    stage = Lab.ui.stage(canvas, draw);
    stage.active(function () {
      if (dirty) return true;
      if (revealAt && performance.now() - revealAt < 700) return true;
      return false;
    });

    if (interactive) {
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerleave', onLeave);
      canvas.addEventListener('click', onClick);
    } else {
      canvas.style.pointerEvents = 'none';
    }

    setArray(target, { reveal: true });

    return {
      setArray: setArray,
      setOverlay: setOverlay,
      values: function () { return target.slice(); },
      flash: function () { flashUntil = performance.now() + 900; if (stage) { stage.wake(); stage.render(); } },
      resize: function () { if (stage) stage.resize(); },
      destroy: function () {
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerleave', onLeave);
        canvas.removeEventListener('click', onClick);
        if (stage) stage.destroy();
      },
    };
  }

  Lab.arrayEditor = { mount: mount };
})();