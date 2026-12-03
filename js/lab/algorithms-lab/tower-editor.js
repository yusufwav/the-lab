/*
 * Lab tower editor — a reusable canvas view of one or two "towers".
 *
 * A tower is a list drawn as a stack of horizontal rectangles (one per value),
 * top to bottom. Two towers sit side by side (e.g. the array list on the left
 * and the sorted index list on the right). An element can be slid horizontally
 * out of its tower and highlighted (a "return" / "found" emphasis).
 *
 *   var ed = Lab.towerEditor.mount(canvas, {
 *     columns: 2, interactive: true,
 *     labels: ['array', 'index'],
 *     onReorder: function (values) {}   // column 0 reordered by dragging
 *   });
 *   ed.setTowers([{ values: [...] }, { values: [...] }]);
 *   ed.setTones(0, { 2: { tone: 'probe' } });
 *   ed.setSlideOut(0, { 2: { dir: 'left' } });
 *
 * Change-driven: rectangles ease to new values, a slid-out element eases out and
 * back, and an idle stage holds a still frame.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  if (!Lab.ui) return;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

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

  function hex(color) {
    var m = /^#([0-9a-f]{6})$/i.exec(String(color || '').trim());
    if (!m) return null;
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function blend(a, b, t) {
    var ca = hex(a), cb = hex(b);
    if (!ca || !cb) return t > 0.5 ? b : a;
    return 'rgb(' + Math.round(ca[0] + (cb[0] - ca[0]) * t) + ',' +
      Math.round(ca[1] + (cb[1] - ca[1]) * t) + ',' +
      Math.round(ca[2] + (cb[2] - ca[2]) * t) + ')';
  }

  function toneStyle(tone, pal) {
    switch (tone) {
      case 'sorted': return { stroke: pal.ok, fill: Lab.ui.withAlpha(pal.ok, 0.16), text: pal.fg, glow: 0, weight: 1.4 };
      case 'compare': return { stroke: pal.accent, fill: Lab.ui.withAlpha(pal.accent, 0.16), text: pal.fg, glow: 8, weight: 1.8 };
      case 'swap': return { stroke: pal.accent, fill: Lab.ui.withAlpha(pal.accent, 0.92), text: '#0a0a0a', glow: 16, weight: 2 };
      case 'key': return { stroke: '#e0892c', fill: 'rgba(224,137,44,0.28)', text: pal.fg, glow: 10, weight: 1.8 };
      case 'min': return { stroke: '#e0a33c', fill: 'rgba(224,163,60,0.26)', text: pal.fg, glow: 10, weight: 1.8 };
      case 'probe': return { stroke: '#33c8cc', fill: 'rgba(51,200,204,0.30)', text: pal.fg, glow: 12, weight: 1.9 };
      case 'found': return { stroke: pal.ok, fill: Lab.ui.withAlpha(pal.ok, 0.92), text: '#0a0a0a', glow: 18, weight: 2.1 };
      default: return { stroke: pal.line, fill: pal.surface2, text: pal.muted, glow: 0, weight: 1 };
    }
  }

  function mount(canvas, options) {
    if (!canvas) throw new Error('Lab.towerEditor.mount needs a canvas element');
    var opts = options || {};
    var columns = clamp(opts.columns | 0 || 1, 1, 2);
    var labels = opts.labels || [];
    var interactive = opts.interactive !== false;

    var towers = [{ values: [], label: '' }, { values: [], label: '' }];
    var tones = [{}, {}];
    var slideOut = [{}, {}];
    var anim = [{}, {}];          /* col -> pos -> { on, tone, born, off } */
    var drag = null;              /* { index, pointerY, startY, moved, targetIndex } */
    var hover = null;             /* { col, pos } */
    var revealAt = 0;
    var flashUntil = 0;
    var dirty = false;
    var stage = null;

    function approach(v, goal, speed, dt) {
      if (Lab.ui.reduced() || Math.abs(goal - v) < 0.0008) return goal;
      dirty = true;
      return v + (goal - v) * (1 - Math.exp(-speed * dt));
    }

    function layout(w, h) {
      var pad = 16, headerH = 18, gap = 4, colGap = 26;
      var availW = Math.max(1, w - pad * 2);
      var availH = Math.max(1, h - pad * 2 - headerH);
      var colW = columns === 2 ? (availW - colGap) / 2 : availW;
      var maxRows = 1;
      for (var c = 0; c < columns; c++) maxRows = Math.max(maxRows, towers[c].values.length);
      var rowH = clamp((availH - (maxRows - 1) * gap) / maxRows, 10, 60);
      var colX = [];
      for (var c2 = 0; c2 < columns; c2++) colX.push(pad + c2 * (colW + colGap));
      return { pad: pad, headerH: headerH, gap: gap, colW: colW, rowH: rowH, colX: colX, top: pad + headerH, w: w, h: h };
    }

    function setTowers(next) {
      var fresh = [{ values: [], label: '' }, { values: [], label: '' }];
      (next || []).forEach(function (t, i) { if (i < 2) fresh[i] = { values: (t.values || []).slice(), label: t.label || labels[i] || '' }; });
      for (var c = 0; c < columns; c++) if (!fresh[c].label) fresh[c].label = labels[c] || '';
      /* keep the easing state for a column whose length is unchanged, so
         per-step updates glide instead of snapping */
      for (var c2 = 0; c2 < columns; c2++) {
        if (!(fresh[c2].values.length === towers[c2].values.length && anim[c2] && Object.keys(anim[c2]).length)) anim[c2] = {};
      }
      towers = fresh;
      if (stage) { stage.wake(); stage.render(); }
    }
    function setTones(col, obj) { tones[col] = obj || {}; if (stage) { stage.wake(); stage.render(); } }
    function setSlideOut(col, obj) { slideOut[col] = obj || {}; if (stage) { stage.wake(); stage.render(); } }

    function entry(col, pos) {
      var e = anim[col][pos];
      if (!e) { e = { on: 0, tone: null, born: 0, off: 0 }; anim[col][pos] = e; }
      return e;
    }

    function drawGrid(ctx, w, h, pal) {
      ctx.save(); ctx.fillStyle = pal.dot || pal.line; ctx.globalAlpha = 0.5;
      var s = 26;
      for (var dx = s / 2; dx < w; dx += s) for (var dy = s / 2; dy < h; dy += s) ctx.fillRect(dx, dy, 1.2, 1.2);
      ctx.restore();
    }

    function draw(ctx, w, h, now, dt) {
      var pal = Lab.ui.palette();
      var quiet = Lab.ui.reduced();
      var step = dt || 0.016;
      var L = layout(w, h);
      dirty = false;
      drawGrid(ctx, w, h, pal);

      var revealT = revealAt ? clamp((now - revealAt) / 620, 0, 1) : 1;

      /* drag target row for column 0 */
      var dragTarget = null;
      if (drag) {
        var n0 = towers[0].values.length;
        var ni = clamp(Math.round((drag.pointerY - L.top - L.rowH / 2) / (L.rowH + L.gap)), 0, n0 - 1);
        drag.targetIndex = ni;
        dragTarget = { index: drag.index, ni: ni };
      }

      for (var c = 0; c < columns; c++) {
        var colX = L.colX[c];
        var values = towers[c].values;
        var n = values.length;

        /* column label */
        if (towers[c].label) {
          ctx.save();
          ctx.globalAlpha = 0.6; ctx.fillStyle = pal.faint;
          ctx.font = '9px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
          ctx.fillText(towers[c].label.toUpperCase(), colX, L.pad + 10);
          ctx.restore();
        }

        for (var i = 0; i < n; i++) {
          var baseY = L.top + i * (L.rowH + L.gap);
          var offGoal = 0, offSpeed = 16;
          var so = slideOut[c][i];
          if (so) offGoal = (so.dir === 'left' ? -1 : 1) * (L.colW * 0.62);
          var e = entry(c, i);
          e.off = approach(e.off, offGoal, 14, step);

          /* drag: the grabbed row follows the pointer, the rows it passes slide */
          var yGoal = baseY, ySpeed = 16;
          if (dragTarget && c === 0) {
            if (i === dragTarget.index) { yGoal = drag.pointerY - L.rowH / 2; ySpeed = 26; }
            else if (dragTarget.index < dragTarget.ni && i > dragTarget.index && i <= dragTarget.ni) yGoal = baseY - (L.rowH + L.gap);
            else if (dragTarget.index > dragTarget.ni && i < dragTarget.index && i >= dragTarget.ni) yGoal = baseY + (L.rowH + L.gap);
          }
          if (e.py == null) e.py = yGoal;
          e.py = approach(e.py, yGoal, ySpeed, step);

          var spec = tones[c][i];
          var tone = spec ? spec.tone : null;
          if (tone !== e.tone) {
            e.tone = tone; e.on = Math.min(e.on, 0.4);
            if (tone === 'swap' || tone === 'compare' || tone === 'probe' || tone === 'found' || tone === 'key' || tone === 'min' || (so && so.dir)) e.born = now;
          }
          e.on = approach(e.on, spec || so ? 1 : 0, 13, step);

          var style = toneStyle(tone, pal);
          var mix = e.on;
          var isDragged = dragTarget && c === 0 && i === dragTarget.index;
          var bloom = 0;
          if (!quiet && e.born) { var bt = (now - e.born) / 480; if (bt < 1) { bloom = (1 - bt) * (1 - bt); dirty = true; } }

          var delay = clamp(i * 0.02, 0, 0.4);
          var rt = quiet ? 1 : clamp((revealT - delay) / (1 - delay || 1), 0, 1);
          if (!quiet && rt < 1) dirty = true;
          var scale = 0.5 + 0.5 * Lab.ui.easeOutCubic(rt);

          var x = colX + e.off;
          var y = e.py;
          var rw = L.colW * scale;
          var rh = (L.rowH - L.gap) * scale;
          var rx = x + (L.colW - rw) / 2;
          var ry = y + ((L.rowH - L.gap) - rh) / 2;

          ctx.save();
          if ((style.glow && mix > 0.02) || isDragged || (so && e.off !== 0)) {
            ctx.shadowColor = isDragged ? pal.accent : style.stroke;
            ctx.shadowBlur = style.glow * mix + bloom * 10 + (isDragged ? 14 : 0);
          }
          ctx.fillStyle = mix > 0.02 ? blend(pal.surface2, style.fill, mix) : pal.surface2;
          ctx.strokeStyle = isDragged ? pal.accent : (mix > 0.02 ? blend(pal.line, style.stroke, mix) : pal.line);
          ctx.lineWidth = (isDragged ? 2 : 1) + (style.weight - 1) * mix;
          roundRect(ctx, rx, ry, Math.max(2, rw), Math.max(2, rh), Math.min(5, rh / 2));
          ctx.fill(); ctx.stroke();
          ctx.restore();

          /* value */
          var fs = clamp((L.rowH - L.gap) * 0.42, 7, 13);
          ctx.save();
          ctx.globalAlpha = quiet ? 1 : clamp(rt * 1.2, 0, 1);
          ctx.fillStyle = (mix > 0.5 || isDragged) ? (isDragged ? pal.accent : style.text) : pal.muted;
          ctx.font = '600 ' + fs.toFixed(1) + 'px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(values[i]), rx + rw / 2, ry + rh / 2 + 0.5);
          ctx.restore();
        }
      }

      /* drop marker for column 0 */
      if (dragTarget && dragTarget.ni !== dragTarget.index) {
        var my = L.top + dragTarget.ni * (L.rowH + L.gap) + (L.rowH - L.gap) / 2;
        ctx.save();
        ctx.globalAlpha = 0.55; ctx.strokeStyle = pal.accent; ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 5]); ctx.lineDashOffset = -(now / 60) % 9;
        ctx.beginPath();
        ctx.moveTo(L.colX[0] - 4, my);
        ctx.lineTo(L.colX[0] + L.colW + 4, my);
        ctx.stroke();
        ctx.restore();
      }

      if (now < flashUntil && !quiet) {
        var progress = 1 - (flashUntil - now) / 900;
        ctx.save(); ctx.globalAlpha = 0.5 * (1 - progress);
        ctx.strokeStyle = pal.accent; ctx.lineWidth = 2; ctx.strokeRect(1, 1, w - 2, h - 2);
        ctx.restore(); dirty = true;
      }
    }

    /* ---------------- pointer ---------------- */

    function localPoint(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function hit(px, py) {
      var r = canvas.getBoundingClientRect();
      var L = layout(r.width, r.height);
      for (var c = 0; c < columns; c++) {
        if (px < L.colX[c] - 3 || px > L.colX[c] + L.colW + 3) continue;
        var n = towers[c].values.length;
        for (var i = 0; i < n; i++) {
          var y = L.top + i * (L.rowH + L.gap);
          if (py >= y - 2 && py <= y + L.rowH) return { col: c, pos: i };
        }
      }
      return null;
    }
    function onDown(e) {
      if (!interactive || e.button !== 0) return;
      var p = localPoint(e);
      var hh = hit(p.x, p.y);
      if (!hh || hh.col !== 0) return;
      drag = { index: hh.pos, pointerY: p.y, startY: p.y, moved: false, targetIndex: hh.pos };
      hover = hh; canvas.style.cursor = 'grabbing';
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      if (stage) stage.wake();
    }
    function onMove(e) {
      if (!interactive) return;
      var p = localPoint(e);
      if (drag) {
        drag.pointerY = p.y;
        if (Math.abs(p.y - drag.startY) > 3) drag.moved = true;
        if (stage) stage.wake();
        return;
      }
      var hh = hit(p.x, p.y);
      var changed = (!hh !== !hover) || (hh && hover && (hh.col !== hover.col || hh.pos !== hover.pos));
      hover = hh;
      canvas.style.cursor = hh && hh.col === 0 ? 'grab' : 'default';
      if (changed && stage) stage.wake();
    }
    function onUp(e) {
      if (!drag) return;
      var from = drag.index, moved = drag.moved, to = drag.targetIndex;
      drag = null;
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
      canvas.style.cursor = hover && hover.col === 0 ? 'grab' : 'default';
      if (moved && to !== from && interactive) {
        var next = towers[0].values.slice();
        var item = next.splice(from, 1)[0];
        next.splice(to, 0, item);
        towers[0].values = next;
        if (typeof opts.onReorder === 'function') opts.onReorder(next.slice());
      }
      if (stage) { stage.wake(); stage.render(); }
    }
    function onLeave() { if (drag) return; hover = null; canvas.style.cursor = 'default'; if (stage) stage.wake(); }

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

    setTowers(towers);
    revealAt = performance.now();

    return {
      setTowers: setTowers,
      setTones: setTones,
      setSlideOut: setSlideOut,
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

  Lab.towerEditor = { mount: mount };
})();