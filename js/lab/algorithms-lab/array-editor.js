/*
 * Lab array editor — a reusable, canvas-based view of a number array.
 *
 *   var editor = Lab.arrayEditor.mount(canvas, {
 *     values: [3, 1, 2],
 *     mode: 'bar',            // 'bar' (default) or 'box' (rounded square tiles)
 *     interactive: true,
 *     onPick: function (index) {},
 *     onReorder: function (values) {}   // a drag dropped the elements in a new order
 *   });
 *
 *   editor.setArray(values, { reveal: true });   // ease to a new snapshot
 *   editor.setOverlay({ bars: { 0: { tone: 'compare' } }, dim: false });
 *   editor.flash();
 *
 * The editor owns drawing, easing and (optionally) dragging. It does not know
 * about sorting, searching, panels or the algorithms page: it just shows an
 * array and whatever tones it is handed. Animation is change-driven — elements
 * glide to a new snapshot, a dragged element follows the pointer while its
 * neighbours make room, a role change blooms once, and an idle stage holds a
 * still frame (no loop).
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

  /* tone -> how an element is painted */
  function toneStyle(tone, pal) {
    switch (tone) {
      case 'sorted': return { stroke: pal.ok, fill: Lab.ui.withAlpha(pal.ok, 0.16), text: pal.fg, glow: 0, lift: 0, weight: 1.4 };
      case 'compare': return { stroke: pal.accent, fill: Lab.ui.withAlpha(pal.accent, 0.14), text: pal.fg, glow: 8, lift: 5, weight: 1.8 };
      case 'swap': return { stroke: pal.accent, fill: Lab.ui.withAlpha(pal.accent, 0.92), text: '#0a0a0a', glow: 16, lift: 7, weight: 2 };
      case 'key': return { stroke: '#e0892c', fill: 'rgba(224,137,44,0.28)', text: pal.fg, glow: 10, lift: 5, weight: 1.8 };
      case 'min': return { stroke: '#e0a33c', fill: 'rgba(224,163,60,0.26)', text: pal.fg, glow: 10, lift: 5, weight: 1.8 };
      case 'probe': return { stroke: '#33c8cc', fill: 'rgba(51,200,204,0.30)', text: pal.fg, glow: 12, lift: 6, weight: 1.9 };
      case 'found': return { stroke: pal.ok, fill: Lab.ui.withAlpha(pal.ok, 0.92), text: '#0a0a0a', glow: 18, lift: 8, weight: 2.1 };
      case 'ruledout': return { stroke: pal.line, fill: Lab.ui.withAlpha(pal.faint, 0.10), text: pal.faint, glow: 0, lift: 0, weight: 1 };
      default: return { stroke: pal.line, fill: pal.surface2, text: pal.muted, glow: 0, lift: 0, weight: 1 };
    }
  }

  function mount(canvas, options) {
    if (!canvas) throw new Error('Lab.arrayEditor.mount needs a canvas element');
    var opts = options || {};

    var mode = opts.mode === 'box' ? 'box' : 'bar';
    var target = (opts.values || []).slice();
    var display = target.slice();      /* eased heights (bar) / values (box) */
    var maxTarget = Math.max.apply(null, target.concat([1]));
    var tones = {};                    /* position -> tone (target) */
    var toneAnim = new Map();          /* position -> { on, tone, born } */
    var offX = [];                     /* eased horizontal offset per slot (bar drag) */
    var posX = [];                     /* eased x per slot (box) */
    var posY = [];                     /* eased y per slot (box) */
    var revealAt = 0;
    var flashUntil = 0;
    var dirty = false;
    var hover = -1;
    var interactive = opts.interactive !== false;
    var drag = null;                   /* { index, pointerX, pointerY, startX, startY, moved, targetIndex } */
    var stage = null;

    function approach(value, goal, speed, dt) {
      if (Lab.ui.reduced() || Math.abs(goal - value) < 0.0008) return goal;
      dirty = true;
      return value + (goal - value) * (1 - Math.exp(-speed * dt));
    }

    function layoutBar(w, h) {
      var n = target.length;
      var padL = 22, padR = 22, padT = 30, padB = 24;
      var innerW = Math.max(1, w - padL - padR);
      var innerH = Math.max(1, h - padT - padB);
      var slot = n ? innerW / n : innerW;
      var barW = clamp(slot * 0.64, 3, 72);
      return { n: n, padL: padL, padR: padR, padT: padT, innerW: innerW, innerH: innerH, slot: slot, barW: barW, baseY: padT + innerH };
    }

    /* the most square factor pair of n (cols >= rows): 25 -> 5x5, 10 -> 5x2 */
    function factorGrid(n) {
      var bestC = n, bestR = 1, bestDiff = Infinity;
      for (var r = 1; r <= Math.sqrt(n); r++) {
        if (n % r === 0) {
          var c = n / r, diff = c - r;
          if (diff < bestDiff) { bestDiff = diff; bestC = c; bestR = r; }
        }
      }
      if (bestR === 1 && n > 1) { var cc = Math.ceil(Math.sqrt(n)); bestC = cc; bestR = Math.ceil(n / cc); }
      return { cols: Math.max(1, bestC), rows: Math.max(1, bestR) };
    }

    function layoutBox(w, h) {
      var n = target.length;
      var pad = 18;
      var availW = Math.max(1, w - pad * 2);
      var availH = Math.max(1, h - pad * 2);

      /* the tile size it would be if it filled the stage (the old behaviour),
         then a quarter of that: small tiles, evenly spaced in a square-ish grid */
      var oldCols = Math.min(Math.max(1, n), Math.max(1, Math.round(Math.sqrt(n * availW / Math.max(1, availH)))));
      var oldRows = Math.max(1, Math.ceil(n / oldCols));
      var oldCellW = (availW - (oldCols - 1) * 6) / oldCols;
      var oldCellH = (availH - (oldRows - 1) * 6) / oldRows;
      var oldBox = Math.max(8, Math.min(oldCellW, oldCellH));
      var box = Math.max(6, oldBox / 4);
      var gap = box / 2;

      var fg = factorGrid(n);
      var cols = fg.cols, rows = fg.rows;
      var gridW = cols * box + (cols - 1) * gap;
      var gridH = rows * box + (rows - 1) * gap;
      var startX = pad + (availW - gridW) / 2;
      var startY = pad + (availH - gridH) / 2;

      var pos = [];
      for (var i = 0; i < n; i++) {
        var rr = Math.floor(i / cols), cc = i % cols;
        pos.push({ x: startX + cc * (box + gap), y: startY + rr * (box + gap) });
      }
      return { n: n, cols: cols, rows: rows, box: box, gap: gap, pos: pos, w: w, h: h };
    }

    function baseX(i, L) { return L.padL + L.slot * i + (L.slot - L.barW) / 2; }

    function setArray(values, settings) {
      var next = (values || []).slice();
      var config = settings || {};
      var lengthChanged = next.length !== target.length;
      target = next;
      maxTarget = Math.max.apply(null, target.concat([1]));
      if (lengthChanged) {
        display = target.map(function () { return 0; });
        offX = target.map(function () { return 0; });
        posX = target.map(function () { return null; });
        posY = target.map(function () { return null; });
        toneAnim.clear();
        if (config.reveal !== false) revealAt = performance.now();
      } else if (config.reveal) {
        display = target.map(function () { return 0; });
        revealAt = performance.now();
      }
      while (display.length < target.length) display.push(0);
      if (display.length > target.length) display.length = target.length;
      while (offX.length < target.length) offX.push(0);
      if (offX.length > target.length) offX.length = target.length;
      while (posX.length < target.length) { posX.push(null); posY.push(null); }
      if (posX.length > target.length) { posX.length = target.length; posY.length = target.length; }
      if (stage) { stage.wake(); stage.render(); }
    }

    var overlayDim = false;
    function setOverlay(next) {
      tones = (next && next.bars) ? next.bars : {};
      overlayDim = !!(next && next.dim);
      if (stage) { stage.wake(); stage.render(); }
    }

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

    /* shared: ease the tone for a slot and return { style, mix, bloom } */
    function toneFor(i, now, quiet, step) {
      var spec = tones[i];
      var tone = spec ? spec.tone : null;
      var entry = toneEntry(i);
      if (tone !== entry.tone) {
        entry.tone = tone;
        entry.on = Math.min(entry.on, 0.4);
        if (tone === 'swap' || tone === 'compare' || tone === 'key' || tone === 'min' || tone === 'probe' || tone === 'found') entry.born = now;
      }
      entry.on = approach(entry.on, spec ? 1 : 0, 13, step);
      var bloom = 0;
      if (!quiet && entry.born) {
        var bt = (now - entry.born) / 480;
        if (bt < 1) { bloom = (1 - bt) * (1 - bt); dirty = true; }
      }
      return { style: toneStyle(tone, Lab.ui.palette()), mix: entry.on, bloom: bloom, tone: tone };
    }

    function draw(ctx, w, h, now, dt) {
      var pal = Lab.ui.palette();
      var quiet = Lab.ui.reduced();
      var step = dt || 0.016;
      dirty = false;

      drawGrid(ctx, w, h, pal);

      if (overlayDim && !quiet) {
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = pal.bg;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      var revealT = revealAt ? clamp((now - revealAt) / 640, 0, 1) : 1;
      var n = target.length;

      if (mode === 'box') { drawBoxes(ctx, w, h, now, step, pal, quiet, revealT); }
      else { drawBars(ctx, w, h, now, step, pal, quiet, revealT); }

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

    /* ---------------- bar rendering ---------------- */

    function drawBars(ctx, w, h, now, step, pal, quiet, revealT) {
      var L = layoutBar(w, h);
      var n = L.n;

      ctx.save();
      ctx.strokeStyle = pal.line;
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(L.padL - 6, L.baseY + 0.5);
      ctx.lineTo(w - L.padR + 6, L.baseY + 0.5);
      ctx.stroke();
      ctx.restore();

      var dragTarget = null;
      if (drag) {
        var ni = clamp(Math.round((drag.pointerX - L.padL - L.slot / 2) / L.slot), 0, n - 1);
        drag.targetIndex = ni;
        var draggedOff = clamp(drag.pointerX - (baseX(drag.index, L) + L.barW / 2), L.padL - baseX(drag.index, L), (w - L.padR - L.barW) - baseX(drag.index, L));
        dragTarget = { index: drag.index, ni: ni, off: draggedOff };
      }

      for (var i = 0; i < n; i++) {
        display[i] = approach(display[i] == null ? 0 : display[i], target[i], 15, step);

        var goalOff = 0, speedOff = 16;
        if (dragTarget) {
          if (i === dragTarget.index) { goalOff = dragTarget.off; speedOff = 24; }
          else if (dragTarget.index < dragTarget.ni && i > dragTarget.index && i <= dragTarget.ni) goalOff = -L.slot;
          else if (dragTarget.index > dragTarget.ni && i < dragTarget.index && i >= dragTarget.ni) goalOff = L.slot;
        }
        offX[i] = approach(offX[i] || 0, goalOff, speedOff, step);

        var t = toneFor(i, now, quiet, step);
        var style = t.style, mix = t.mix;
        var barH = L.innerH * (maxTarget ? display[i] / maxTarget : 0);
        var delay = clamp(i * 0.02, 0, 0.5);
        var rt = quiet ? 1 : clamp((revealT - delay) / (1 - delay || 1), 0, 1);
        if (!quiet && rt < 1) dirty = true;
        barH *= (0.2 + 0.8 * Lab.ui.easeOutCubic(rt));

        var isDragged = dragTarget && i === dragTarget.index;
        var lift = style.lift * mix + (isDragged ? 6 : 0);
        var x = baseX(i, L) + (offX[i] || 0);
        var y = L.baseY - barH - lift;

        ctx.save();
        if ((style.glow && mix > 0.02) || isDragged) {
          ctx.shadowColor = isDragged ? pal.accent : style.stroke;
          ctx.shadowBlur = (style.glow * mix + t.bloom * 10) + (isDragged ? 14 : 0);
        }
        ctx.fillStyle = mix > 0.02 ? blend(pal.surface2, style.fill, mix) : pal.surface2;
        ctx.strokeStyle = isDragged ? pal.accent : (mix > 0.02 ? blend(pal.line, style.stroke, mix) : pal.line);
        ctx.lineWidth = (isDragged ? 2 : 1) + (style.weight - 1) * mix;
        var grow = 1 + t.bloom * 0.05 + (isDragged ? 0.04 : 0);
        var drawW = L.barW * grow;
        roundRect(ctx, x - (drawW - L.barW) / 2, y, drawW, Math.max(1, barH), Math.min(4, L.barW / 2));
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        if (n <= 20 && L.barW >= 12) {
          ctx.save();
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = (mix > 0.5 || isDragged) ? (isDragged ? pal.accent : style.text) : pal.muted;
          ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(String(target[i]), x + L.barW / 2, y - 4);
          ctx.restore();
        }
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

      if (dragTarget && dragTarget.ni !== dragTarget.index) {
        var markX = L.padL + L.slot * dragTarget.ni + L.slot / 2;
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 5]);
        ctx.lineDashOffset = -(now / 60) % 9;
        ctx.beginPath();
        ctx.moveTo(markX, L.padT - 8);
        ctx.lineTo(markX, L.baseY);
        ctx.stroke();
        ctx.restore();
      }
    }

    /* ---------------- box rendering ---------------- */

    function drawBoxes(ctx, w, h, now, step, pal, quiet, revealT) {
      var L = layoutBox(w, h);
      var n = L.n;
      var box = L.box;

      /* drag target cell = nearest cell centre to the pointer */
      var dragTarget = null;
      if (drag) {
        var best = 0, bd = Infinity;
        for (var c = 0; c < n; c++) {
          var dx = (L.pos[c].x + box / 2) - drag.pointerX;
          var dy = (L.pos[c].y + box / 2) - drag.pointerY;
          var d = dx * dx + dy * dy;
          if (d < bd) { bd = d; best = c; }
        }
        drag.targetIndex = best;
        dragTarget = { index: drag.index, ni: best };
      }

      for (var i = 0; i < n; i++) {
        var cell = L.pos[i];
        var tx = cell.x, ty = cell.y, speed = 16;
        if (dragTarget && i === dragTarget.index) {
          tx = clamp(drag.pointerX - box / 2, 4, w - box - 4);
          ty = clamp(drag.pointerY - box / 2, 4, h - box - 4);
          speed = 26;
        }
        if (posX[i] == null) { posX[i] = tx; posY[i] = ty; }
        posX[i] = approach(posX[i], tx, speed, step);
        posY[i] = approach(posY[i], ty, speed, step);

        var t = toneFor(i, now, quiet, step);
        var style = t.style, mix = t.mix;
        var delay = clamp(i * 0.012, 0, 0.5);
        var rt = quiet ? 1 : clamp((revealT - delay) / (1 - delay || 1), 0, 1);
        if (!quiet && rt < 1) dirty = true;
        var scale = (0.4 + 0.6 * Lab.ui.easeOutCubic(rt)) * (1 + t.bloom * 0.06);

        var isDragged = dragTarget && i === dragTarget.index;
        var lift = style.lift * mix * 0.5 + (isDragged ? 4 : 0);
        var drawBox = box * scale * (isDragged ? 1.06 : 1);
        var x = posX[i] - (drawBox - box) / 2;
        var y = posY[i] - (drawBox - box) / 2 - lift;

        ctx.save();
        if ((style.glow && mix > 0.02) || isDragged) {
          ctx.shadowColor = isDragged ? pal.accent : style.stroke;
          ctx.shadowBlur = (style.glow * mix + t.bloom * 10) + (isDragged ? 16 : 0);
        }
        ctx.fillStyle = mix > 0.02 ? blend(pal.surface2, style.fill, mix) : pal.surface2;
        ctx.strokeStyle = isDragged ? pal.accent : (mix > 0.02 ? blend(pal.line, style.stroke, mix) : pal.line);
        ctx.lineWidth = (isDragged ? 2 : 1) + (style.weight - 1) * mix;
        roundRect(ctx, x, y, drawBox, drawBox, Math.min(drawBox * 0.28, 10));
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        /* value */
        var fs = clamp(drawBox * 0.3, 6, 14);
        ctx.save();
        ctx.globalAlpha = quiet ? 1 : clamp(rt * 1.2, 0, 1);
        ctx.fillStyle = (mix > 0.5 || isDragged) ? (isDragged ? pal.accent : style.text) : pal.muted;
        ctx.font = '600 ' + fs.toFixed(1) + 'px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(target[i]), x + drawBox / 2, y + drawBox / 2 + 0.5);
        ctx.restore();
      }

      /* drop target cell marker */
      if (dragTarget && dragTarget.ni !== dragTarget.index) {
        var cell = L.pos[dragTarget.ni];
        ctx.save();
        ctx.globalAlpha = 0.6;
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -(now / 60) % 8;
        roundRect(ctx, cell.x - 2, cell.y - 2, box + 4, box + 4, Math.min(box * 0.3, 10));
        ctx.stroke();
        ctx.restore();
      }
    }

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

    function localPoint(event) {
      var rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }
    function hit(px, py) {
      var rect = canvas.getBoundingClientRect();
      var w = rect.width, h = rect.height;
      if (mode === 'box') {
        var L = layoutBox(w, h);
        for (var i = 0; i < L.n; i++) {
          var p = L.pos[i];
          if (px >= p.x - 3 && px <= p.x + L.box + 3 && py >= p.y - 3 && py <= p.y + L.box + 3) return i;
        }
        return -1;
      }
      var B = layoutBar(w, h);
      if (py > B.baseY + 10 || py < B.padT - 24) return -1;
      var j = Math.floor((px - B.padL) / B.slot);
      if (j < 0 || j >= B.n) return -1;
      return j;
    }
    function onDown(event) {
      if (!interactive || event.button !== 0) return;
      var p = localPoint(event);
      var i = hit(p.x, p.y);
      if (i < 0) { hover = -1; return; }
      drag = { index: i, pointerX: p.x, pointerY: p.y, startX: p.x, startY: p.y, moved: false, targetIndex: i };
      hover = i;
      canvas.style.cursor = 'grabbing';
      try { canvas.setPointerCapture(event.pointerId); } catch (err) { /* optional */ }
      if (stage) stage.wake();
    }
    function onMove(event) {
      if (!interactive) return;
      var p = localPoint(event);
      if (drag) {
        drag.pointerX = p.x;
        drag.pointerY = p.y;
        if (Math.abs(p.x - drag.startX) > 3 || Math.abs(p.y - drag.startY) > 3) drag.moved = true;
        if (stage) stage.wake();
        return;
      }
      var i = hit(p.x, p.y);
      if (i !== hover) { hover = i; canvas.style.cursor = i >= 0 ? 'grab' : 'default'; if (stage) stage.wake(); }
    }
    function onUp(event) {
      if (!drag) return;
      var from = drag.index;
      var moved = drag.moved;
      var to = drag.targetIndex;
      drag = null;
      try { canvas.releasePointerCapture(event.pointerId); } catch (err) { /* optional */ }
      canvas.style.cursor = hover >= 0 ? 'grab' : 'default';
      if (moved && to !== from) {
        var next = target.slice();
        var item = next.splice(from, 1)[0];
        next.splice(to, 0, item);
        target = next;
        if (typeof opts.onReorder === 'function') opts.onReorder(target.slice());
      } else if (!moved && typeof opts.onPick === 'function') {
        opts.onPick(from);
      }
      if (stage) { stage.wake(); stage.render(); }
    }
    function onLeave() {
      if (drag) return;
      hover = -1;
      canvas.style.cursor = 'default';
      if (stage) stage.wake();
    }

    stage = Lab.ui.stage(canvas, draw);
    stage.active(function () {
      if (dirty) return true;
      if (revealAt && performance.now() - revealAt < 700) return true;
      if (drag) return true;
      return false;
    });

    if (interactive) {
      canvas.style.touchAction = 'none';
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('pointercancel', onUp);
      canvas.addEventListener('pointerleave', onLeave);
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
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointercancel', onUp);
        canvas.removeEventListener('pointerleave', onLeave);
        if (stage) stage.destroy();
      },
    };
  }

  Lab.arrayEditor = { mount: mount };
})();