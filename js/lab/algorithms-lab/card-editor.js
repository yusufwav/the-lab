/*
 * Lab card editor — a reusable, canvas-based view of an array of records.
 *
 *   var editor = Lab.cardEditor.mount(canvas, {
 *     interactive: true,
 *     onPick: function (index, record) {}
 *   });
 *
 *   editor.show(records, view);
 *   editor.flash();
 *
 * Each record is an object with a stable `id` and the fields the experiment
 * wants to show (`name`, `score`, `id`). The view carries what the current
 * step means:
 *
 *   {
 *     tones: { position: { tone } },   // sorted | compare | swap | key |
 *                                      // equal | mismatch
 *     compare: [i, j] | null,          // the pair being compared
 *     verdict: -1 | 0 | 1 | null,      // the oriented CompareTo result
 *     pair: [i, j] | null,             // a settled pair (compare / equals)
 *     swap: [i, j] | null,
 *     equal: boolean | null,           // value equality
 *     sameRef: boolean | null,         // reference identity
 *     key: 'name' | 'score' | 'id',
 *     dir: 'asc' | 'desc'
 *   }
 *
 * Cards are keyed by record id, so reordering the array makes them glide to
 * their new slots instead of teleporting. A comparison floats a verdict badge
 * over the pair; swapping fills both cards; equal cards turn green and unequal
 * cards red. Animation is change-driven: the stage holds a still frame when
 * nothing is moving.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  if (!Lab.ui) return;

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

  function parseColour(color) {
    var s = String(color || '').trim();
    var m = /^#([0-9a-f]{3})$/i.exec(s);
    if (m) {
      var h = m[1];
      return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16), 1];
    }
    m = /^#([0-9a-f]{6})$/i.exec(s);
    if (m) {
      var n = parseInt(m[1], 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
    }
    m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(s);
    if (m) return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] == null ? 1 : Number(m[4])];
    return null;
  }
  function blend(a, b, t) {
    var ca = parseColour(a), cb = parseColour(b);
    if (!ca || !cb) return t > 0.5 ? b : a;
    var r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
    var g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
    var bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
    var al = ca[3] + (cb[3] - ca[3]) * t;
    return 'rgba(' + r + ',' + g + ',' + bl + ',' + al.toFixed(3) + ')';
  }

  function toneStyle(tone, pal) {
    switch (tone) {
      case 'sorted': return { stroke: pal.ok, fill: Lab.ui.withAlpha(pal.ok, 0.10), text: pal.fg, glow: 0, weight: 1.2 };
      case 'compare': return { stroke: pal.accent, fill: Lab.ui.withAlpha(pal.accent, 0.12), text: pal.fg, glow: 11, weight: 1.7 };
      case 'swap': return { stroke: pal.accent, fill: Lab.ui.withAlpha(pal.accent, 0.86), text: '#0a0a0a', glow: 18, weight: 1.9 };
      case 'key': return { stroke: '#e0892c', fill: 'rgba(224,137,44,0.18)', text: pal.fg, glow: 9, weight: 1.5 };
      case 'equal': return { stroke: pal.ok, fill: Lab.ui.withAlpha(pal.ok, 0.86), text: '#0a0a0a', glow: 16, weight: 1.8 };
      case 'mismatch': return { stroke: pal.danger, fill: Lab.ui.withAlpha(pal.danger, 0.16), text: pal.fg, glow: 12, weight: 1.6 };
      default: return { stroke: pal.line, fill: pal.surface2, text: pal.fg, glow: 0, weight: 1 };
    }
  }

  /* ---------------- layout ---------------- */
  /* The control and property panels float over the canvas, so the card grid
     is inset by their widths. Cards then choose the largest readable size
     that fits the free middle, preferring a grid over a long thin line. */
  function layout(w, h, n, insets) {
    var left = insets ? insets.left : 0;
    var right = insets ? insets.right : 0;
    var availW = Math.max(120, w - left - right);
    var padX = clamp(availW * 0.025, 8, 22);
    var padTop = 46, padBottom = 18;
    var gapX = 10, gapY = 10, minCard = 52;
    var availH = Math.max(80, h - padTop - padBottom);

    var best = null;
    for (var rows = 1; rows <= n; rows++) {
      var cols = Math.ceil(n / rows);
      var cw = (availW - padX * 2 - (cols - 1) * gapX) / cols;
      if (cw < minCard) continue;
      cw = Math.min(cw, 156);
      var ch = Math.min(cw * 1.28, 148);
      var totalH = rows * ch + (rows - 1) * gapY;
      if (totalH > availH) continue;
      var score = cw - rows * 8;
      if (!best || score > best.score) best = { rows: rows, cols: cols, cw: cw, ch: ch, score: score };
    }
    if (!best) {
      var fallbackCols = Math.max(1, Math.min(n, Math.floor(availW / (minCard + gapX))));
      var fallbackRows = Math.ceil(n / fallbackCols);
      var fcw = Math.max(30, Math.min(156, (availW - padX * 2 - (fallbackCols - 1) * gapX) / fallbackCols));
      var maxH = (availH - (fallbackRows - 1) * gapY) / fallbackRows;
      best = { rows: fallbackRows, cols: fallbackCols, cw: fcw, ch: Math.max(48, Math.min(fcw * 1.28, maxH, 148)), score: 0 };
    }

    var gridW = best.cols * best.cw + (best.cols - 1) * gapX;
    var gridH = best.rows * best.ch + (best.rows - 1) * gapY;
    var startX = left + (availW - gridW) / 2;
    var startY = padTop + Math.max(0, (availH - gridH) / 2);
    var pos = [];
    for (var i = 0; i < n; i++) {
      pos.push({
        x: startX + (i % best.cols) * (best.cw + gapX),
        y: startY + Math.floor(i / best.cols) * (best.ch + gapY),
      });
    }
    return {
      n: n, cols: best.cols, rows: best.rows, cw: best.cw, ch: best.ch,
      gapX: gapX, gapY: gapY, pos: pos, padX: padX + left, top: startY,
    };
  }

  function mount(canvas, options) {
    if (!canvas) throw new Error('Lab.cardEditor.mount needs a canvas element');
    var opts = options || {};
    var interactive = opts.interactive !== false;

    var records = [];
    var view = {};
    var sprites = new Map();       /* id -> { x, y, tx, ty, mix, tone, born } */
    var revealAt = 0;
    var flashUntil = 0;
    var dirty = false;
    var hover = -1;
    var badge = { key: '', born: 0 };
    var stage = null;

    function approach(value, goal, speed, dt) {
      if (Lab.ui.reduced() || Math.abs(goal - value) < 0.0008) return goal;
      dirty = true;
      return value + (goal - value) * (1 - Math.exp(-speed * dt));
    }

    function tonesById() {
      var byId = {};
      var t = view.tones || {};
      Object.keys(t).forEach(function (pos) {
        var record = records[Number(pos)];
        if (record) byId[record.id] = t[pos].tone || null;
      });
      return byId;
    }

    /* the floating panels cover the canvas; keep the cards in the free middle */
    function contentInsets(w) {
      var wb = canvas.closest ? canvas.closest('.exp-workbench') : null;
      if (!wb) return { left: 0, right: 0 };
      var cs = getComputedStyle(wb);
      var left = wb.getAttribute('data-collapsed-left') === 'true' ? 0 : (parseFloat(cs.getPropertyValue('--lw')) || 0);
      var right = wb.getAttribute('data-collapsed-right') === 'true' ? 0 : (parseFloat(cs.getPropertyValue('--rw')) || 0);
      if (left + right > w - 160) {
        var k = Math.max(0, (w - 160) / (left + right));
        left *= k;
        right *= k;
      }
      return { left: left, right: right };
    }

    function show(next, nextView, settings) {
      var before = records.length;
      records = (next || []).slice();
      view = nextView || {};
      var reveal = settings && settings.reveal;
      if (next.length !== before || reveal) revealAt = performance.now();
      if (stage) { stage.wake(); stage.render(); }
    }

    function setView(nextView) {
      view = nextView || {};
      if (stage) { stage.wake(); stage.render(); }
    }

    /* ---------------- drawing ---------------- */
    function drawGrid(ctx, w, h, pal) {
      ctx.save();
      ctx.fillStyle = pal.dot || pal.line;
      ctx.globalAlpha = 0.45;
      var s = 26;
      for (var dx = s / 2; dx < w; dx += s) {
        for (var dy = s / 2; dy < h; dy += s) ctx.fillRect(dx, dy, 1.2, 1.2);
      }
      ctx.restore();
    }

    function ellipsize(ctx, text, maxW) {
      if (ctx.measureText(text).width <= maxW) return text;
      var out = String(text);
      while (out.length && ctx.measureText(out + '…').width > maxW) out = out.slice(0, -1);
      return out + '…';
    }

    function keyColour(pal, mix, style) {
      return mix > 0.55 ? style.text : '#e0892c';
    }

    function drawCard(ctx, sp, record, L, pal, now, quiet, revealT, index, dt) {
      var cw = L.cw, ch = L.ch;
      var style = toneStyle(sp.tone, pal);
      var mix = sp.mix;

      sp.x = approach(sp.x, sp.tx, 15, dt || 0.016);
      sp.y = approach(sp.y, sp.ty, 15, dt || 0.016);

      var delay = clamp(index * 0.02, 0, 0.4);
      var rt = quiet ? 1 : clamp((revealT - delay) / (1 - delay || 1), 0, 1);
      if (!quiet && rt < 1) dirty = true;
      var scale = 0.84 + 0.16 * Lab.ui.easeOutCubic(rt);
      var drawW = cw * scale, drawH = ch * scale;
      var x = sp.x - (drawW - cw) / 2;
      var y = sp.y - (drawH - ch) / 2;

      ctx.save();
      ctx.globalAlpha = quiet ? 1 : clamp(rt * 1.5, 0, 1);
      if (style.glow && mix > 0.02) {
        ctx.shadowColor = style.stroke;
        ctx.shadowBlur = style.glow * mix;
      }
      ctx.fillStyle = mix > 0.02 ? blend(pal.surface2, style.fill, mix) : pal.surface2;
      ctx.strokeStyle = mix > 0.02 ? blend(pal.line, style.stroke, mix) : pal.line;
      ctx.lineWidth = 1 + (style.weight - 1) * mix;
      roundRect(ctx, x, y, drawW, drawH, Math.min(drawW * 0.09, 8));
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      var pad = Math.max(6, drawW * 0.1);
      var innerW = drawW - pad * 2;
      var fg = mix > 0.55 ? style.text : pal.fg;
      var faint = mix > 0.55 ? style.text : pal.faint;

      /* id / reference tag */
      var keyIsId = view.key === 'id';
      ctx.save();
      ctx.globalAlpha = quiet ? 1 : clamp(rt * 1.5, 0, 1);
      ctx.font = '600 ' + clamp(drawW * 0.105, 7, 9.5).toFixed(1) + 'px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillStyle = keyIsId ? keyColour(pal, mix, style) : faint;
      ctx.fillText('#' + record.id, x + drawW - pad, y + pad * 0.7);
      ctx.restore();

      /* name */
      var nameSize = clamp(drawW * 0.155, 8.5, 14.5);
      ctx.save();
      ctx.globalAlpha = quiet ? 1 : clamp(rt * 1.5, 0, 1);
      ctx.font = '600 ' + nameSize.toFixed(1) + 'px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = view.key === 'name' ? keyColour(pal, mix, style) : fg;
      ctx.fillText(ellipsize(ctx, record.name, innerW), x + pad, y + drawH * 0.33);
      ctx.restore();

      /* rule */
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = mix > 0.55 ? style.text : pal.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + pad, y + drawH * 0.52);
      ctx.lineTo(x + drawW - pad, y + drawH * 0.52);
      ctx.stroke();
      ctx.restore();

      /* score row */
      var rowY = y + drawH * 0.72;
      ctx.save();
      ctx.globalAlpha = quiet ? 1 : clamp(rt * 1.5, 0, 1);
      ctx.font = '600 ' + clamp(drawW * 0.09, 6.5, 8.5).toFixed(1) + 'px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = faint;
      ctx.fillText('SCORE', x + pad, rowY);
      ctx.font = '600 ' + clamp(drawW * 0.2, 11, 22).toFixed(1) + 'px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = view.key === 'score' ? keyColour(pal, mix, style) : fg;
      ctx.fillText(String(record.score), x + drawW - pad, rowY);
      ctx.restore();

      /* position */
      ctx.save();
      ctx.globalAlpha = quiet ? 1 : clamp(rt * 1.4, 0, 1) * 0.7;
      ctx.font = '9px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = pal.faint;
      ctx.fillText(String(index), x + drawW / 2, y + drawH + 5);
      ctx.restore();
    }

    function pairCentres(pair, L) {
      if (!pair) return null;
      var a = L.pos[pair[0]], b = L.pos[pair[1]];
      if (!a || !b) return null;
      return {
        x: (a.x + b.x) / 2 + L.cw / 2,
        y: Math.min(a.y, b.y) - 16,
        ax: a.x + L.cw / 2, ay: a.y,
        bx: b.x + L.cw / 2, by: b.y,
      };
    }

    function badgeSpec() {
      var pair = view.compare || view.pair || view.swap;
      if (!pair) return null;
      var text = null, tone = 'compare';
      if (view.equal != null) {
        text = 'Equals ' + (view.equal ? '✓' : '✗') + ' · ref ' + (view.sameRef ? '✓' : '✗');
        tone = view.equal ? 'equal' : 'mismatch';
      } else if (view.verdict != null) {
        var v = view.verdict;
        text = (v < 0 ? '−1' : v > 0 ? '+1' : '0') + ' · ' + (v < 0 ? 'before' : v > 0 ? 'after' : 'equal');
        tone = v < 0 ? 'compare' : v > 0 ? 'key' : 'equal';
      } else if (view.swap) {
        text = 'swap';
        tone = 'swap';
      } else if (view.compare) {
        text = 'CompareTo';
        tone = 'compare';
      }
      if (!text) return null;
      return { pair: pair, text: text, tone: tone };
    }

    function drawBadge(ctx, spec, L, pal, now, quiet) {
      var c = pairCentres(spec.pair, L);
      if (!c) return;
      var style = toneStyle(spec.tone, pal);
      var key = spec.text + '|' + spec.pair.join(',');
      if (key !== badge.key) { badge.key = key; badge.born = now; }
      var t = quiet ? 1 : clamp((now - badge.born) / 220, 0, 1);
      if (t < 1) dirty = true;

      ctx.save();
      ctx.globalAlpha = t;
      ctx.strokeStyle = pal.accent;
      ctx.globalAlpha = 0.28 * t;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(c.ax, c.ay - 4);
      ctx.lineTo(c.x, c.y + 20);
      ctx.moveTo(c.bx, c.by - 4);
      ctx.lineTo(c.x, c.y + 20);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = t;
      ctx.font = '600 ' + clamp(L.cw * 0.1, 8.5, 11).toFixed(1) + 'px "JetBrains Mono", ui-monospace, monospace';
      var tw = ctx.measureText(spec.text).width;
      var bw = tw + 18, bh = 20;
      var bx = clamp(c.x - bw / 2, 6, L.n && L.pos.length ? (L.pos[L.pos.length - 1].x + L.cw) - bw + 6 : 6);
      bx = Math.max(6, bx);
      var by = Math.max(24, c.y - (1 - t) * 5);
      if (style.glow) { ctx.shadowColor = style.stroke; ctx.shadowBlur = 10; }
      ctx.fillStyle = pal.surface;
      ctx.strokeStyle = style.stroke;
      ctx.lineWidth = 1.2;
      roundRect(ctx, bx, by, bw, bh, 6);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = style.stroke;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(spec.text, bx + bw / 2, by + bh / 2 + 0.5);
      ctx.restore();
    }

    function draw(ctx, w, h, now, dt) {
      var pal = Lab.ui.palette();
      var quiet = Lab.ui.reduced();
      var step = dt || 0.016;
      dirty = false;

      drawGrid(ctx, w, h, pal);

      var L = layout(w, h, records.length, contentInsets(w));
      var byId = tonesById();
      var seen = {};

      records.forEach(function (record, i) {
        var target = L.pos[i];
        var sp = sprites.get(record.id);
        if (!sp) {
          sp = { x: target.x, y: target.y - 18, tx: target.x, ty: target.y, mix: 0, tone: null, born: now };
          sprites.set(record.id, sp);
        }
        sp.tx = target.x;
        sp.ty = target.y;
        seen[record.id] = true;
        var want = byId[record.id] || null;
        if (sp.tone !== want) {
          sp.tone = want;
          sp.mix = Math.min(sp.mix, 0.3);
          if (want) sp.born = now;
        }
        sp.mix = approach(sp.mix, want ? 1 : 0, 12, step);
      });
      sprites.forEach(function (sp, id) { if (!seen[id]) sprites.delete(id); });

      /* key legend */
      if (view.key) {
        ctx.save();
        ctx.font = '9px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = pal.faint;
        var label = 'KEY · ' + view.key.toUpperCase() + ' · ' + (view.dir === 'desc' ? 'DESCENDING' : 'ASCENDING');
        ctx.fillText(label, L.padX, 18);
        ctx.restore();
      }

      var revealT = revealAt ? clamp((now - revealAt) / 520, 0, 1) : 1;
      records.forEach(function (record, i) {
        var sp = sprites.get(record.id);
        if (sp) drawCard(ctx, sp, record, L, pal, now, quiet, revealT, i, step);
      });

      var spec = badgeSpec();
      if (spec) drawBadge(ctx, spec, L, pal, now, quiet);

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

    /* ---------------- pointer ---------------- */
    function localPoint(event) {
      var rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }
    function hit(px, py) {
      var rect = canvas.getBoundingClientRect();
      var L = layout(rect.width, rect.height, records.length, contentInsets(rect.width));
      for (var i = 0; i < L.n; i++) {
        var p = L.pos[i];
        if (px >= p.x && px <= p.x + L.cw && py >= p.y && py <= p.y + L.ch) return i;
      }
      return -1;
    }
    function onMove(event) {
      if (!interactive) return;
      var p = localPoint(event);
      var i = hit(p.x, p.y);
      if (i !== hover) { hover = i; canvas.style.cursor = i >= 0 ? 'pointer' : 'default'; if (stage) stage.wake(); }
    }
    function onLeave() {
      hover = -1;
      canvas.style.cursor = 'default';
      if (stage) stage.wake();
    }
    function onPickPointer(event) {
      if (!interactive || event.button !== 0) return;
      var p = localPoint(event);
      var i = hit(p.x, p.y);
      if (i < 0) return;
      if (typeof opts.onPick === 'function') opts.onPick(i, records[i]);
      if (stage) { stage.wake(); stage.render(); }
    }

    stage = Lab.ui.stage(canvas, draw);
    stage.active(function () {
      if (dirty) return true;
      if (revealAt && performance.now() - revealAt < 600) return true;
      if (badge.born && performance.now() - badge.born < 300) return true;
      var moving = false;
      sprites.forEach(function (sp) {
        if (Math.abs(sp.x - sp.tx) > 0.5 || Math.abs(sp.y - sp.ty) > 0.5) moving = true;
      });
      return moving;
    });

    if (interactive) {
      canvas.style.touchAction = 'manipulation';
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerup', onPickPointer);
      canvas.addEventListener('pointerleave', onLeave);
    } else {
      canvas.style.pointerEvents = 'none';
    }

    return {
      show: show,
      setView: setView,
      records: function () { return records.slice(); },
      flash: function () { flashUntil = performance.now() + 900; if (stage) { stage.wake(); stage.render(); } },
      resize: function () { if (stage) stage.resize(); },
      destroy: function () {
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onPickPointer);
        canvas.removeEventListener('pointerleave', onLeave);
        if (stage) stage.destroy();
      },
    };
  }

  Lab.cardEditor = { mount: mount };
})();
