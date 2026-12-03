/*
 * Lab tower editor — a reusable canvas view of one or two "towers".
 *
 * A tower is a list drawn as a vertical stack of small rounded squares (one per
 * value). Two towers sit side by side with a clear gap (e.g. the object list on
 * the left and the sorted index list on the right), each with a bright heading
 * right above it. The group is centred vertically. An element can be slid
 * horizontally out of its tower and highlighted (a "return" / "found").
 *
 *   var ed = Lab.towerEditor.mount(canvas, {
 *     columns: 2, interactive: true,
 *     labels: ['object list', 'index list'],
 *     onReorder: function (values) {}   // column 0 reordered by dragging
 *   });
 *   ed.setTowers([{ values: [...] }, { values: [...] }]);
 *   ed.setTones(0, { 2: { tone: 'probe' } });
 *   ed.setSlideOut(0, { 2: { dir: 'left' } });
 *
 * Change-driven: squares ease to new values, a slid-out square eases out and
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
    var anim = [{}, {}];          /* col -> pos -> { on, tone, born, off, py } */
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
      var pad = 16, headerH = 24, sqGap = 6;
      var availW = Math.max(1, w - pad * 2);
      var availH = Math.max(1, h - pad * 2 - headerH);
      var maxRows = 1;
      for (var c = 0; c < columns; c++) maxRows = Math.max(maxRows, towers[c].values.length);
      /* small rounded squares: narrow (about a tenth of the width) and capped so
         a tall tower still fits with its gaps */
      var box = clamp(Math.min((availH - (maxRows - 1) * sqGap) / maxRows, w * 0.11), 16, 72);
      var centers = columns === 2 ? [w * 0.30, w * 0.70] : [w * 0.5];
      var stackH = maxRows * box + (maxRows - 1) * sqGap;
      var top = pad + headerH + Math.max(0, (availH - stackH) / 2);  /* centred group */
      return { pad: pad, headerH: headerH, sqGap: sqGap, box: box, centers: centers, stackH: stackH, top: top, w: w, h: h };
    }

    function setTowers(next) {
      var fresh = [{ values: [], label: '' }, { values: [], label: '' }];
      (next || []).forEach(function (t, i) { if (i < 2) fresh[i] = { values: (t.values || []).slice(), label: t.label || labels[i] || '' }; });
      for (var c = 0; c < columns; c++) if (!fresh[c].label) fresh[c].label = labels[c] || '';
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

    function colTop(L, c) {
      var n = towers[c].values.length;
      var colStackH = n * L.box + (n - 1) * L.sqGap;
      return L.top + (L.stackH - colStackH) / 2;
    }

    function draw(ctx, w, h, now, dt) {
      var pal = Lab.ui.palette();
      var quiet = Lab.ui.reduced();
      var step = dt || 0.016;
      var L = layout(w, h);
      dirty = false;
      drawGrid(ctx, w, h, pal);

      var revealT = revealAt ? clamp((now - revealAt) / 620, 0, 1) : 1;

      var dragTarget = null;
      if (drag) {
        var n0 = towers[0].values.length;
        var top0 = colTop(L, 0);
        var ni = clamp(Math.round((drag.pointerY - top0 - L.box / 2) / (L.box + L.sqGap)), 0, n0 - 1);
        drag.targetIndex = ni;
        dragTarget = { index: drag.index, ni: ni };
      }

      for (var c = 0; c < columns; c++) {
        var cx = L.centers[c];
        var values = towers[c].values;
        var n = values.length;
        var top = colTop(L, c);

        /* bright heading right above the tower */
        if (towers[c].label) {
          ctx.save();
          ctx.globalAlpha = 0.92; ctx.fillStyle = pal.accent;
          ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
          ctx.fillText(towers[c].label.toUpperCase(), cx, top - 8);
          ctx.restore();
        }

        for (var i = 0; i < n; i++) {
          var baseY = top + i * (L.box + L.sqGap);
          var offGoal = 0;
          var so = slideOut[c][i];
          if (so) offGoal = (so.dir === 'left' ? -1 : 1) * (L.box * 1.5);
          var e = entry(c, i);
          e.off = approach(e.off, offGoal, 14, step);

          var yGoal = baseY, ySpeed = 16;
          if (dragTarget && c === 0) {
            if (i === dragTarget.index) { yGoal = drag.pointerY - L.box / 2; ySpeed = 26; }
            else if (dragTarget.index < dragTarget.ni && i > dragTarget.index && i <= dragTarget.ni) yGoal = baseY - (L.box + L.sqGap);
            else if (dragTarget.index > dragTarget.ni && i < dragTarget.index && i >= dragTarget.ni) yGoal = baseY + (L.box + L.sqGap);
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
          var scale = (0.5 + 0.5 * Lab.ui.easeOutCubic(rt)) * (1 + bloom * 0.06 + (isDragged ? 0.05 : 0));

          var side = L.box * scale;
          var x = cx - side / 2 + e.off;
          var y = e.py + (L.box - side) / 2;

          ctx.save();
          if ((style.glow && mix > 0.02) || isDragged || (so && e.off !== 0)) {
            ctx.shadowColor = isDragged ? pal.accent : style.stroke;
            ctx.shadowBlur = style.glow * mix + bloom * 10 + (isDragged ? 14 : 0);
          }
          ctx.fillStyle = mix > 0.02 ? blend(pal.surface2, style.fill, mix) : pal.surface2;
          ctx.strokeStyle = isDragged ? pal.accent : (mix > 0.02 ? blend(pal.line, style.stroke, mix) : pal.line);
          ctx.lineWidth = (isDragged ? 2 : 1) + (style.weight - 1) * mix;
          roundRect(ctx, x, y, Math.max(3, side), Math.max(3, side), Math.min(side * 0.3, 10));
          ctx.fill(); ctx.stroke();
          ctx.restore();

          /* value */
          var fs = clamp(side * 0.4, 6, 13);
          ctx.save();
          ctx.globalAlpha = quiet ? 1 : clamp(rt * 1.2, 0, 1);
          ctx.fillStyle = (mix > 0.5 || isDragged) ? (isDragged ? pal.accent : style.text) : pal.muted;
          ctx.font = '600 ' + fs.toFixed(1) + 'px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(String(values[i]), x + side / 2, y + side / 2 + 0.5);
          ctx.restore();
        }
      }

      /* drop marker for column 0 */
      if (dragTarget && dragTarget.ni !== dragTarget.index) {
        var my = colTop(L, 0) + dragTarget.ni * (L.box + L.sqGap) + L.box / 2;
        ctx.save();
        ctx.globalAlpha = 0.55; ctx.strokeStyle = pal.accent; ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 5]); ctx.lineDashOffset = -(now / 60) % 9;
        ctx.beginPath();
        ctx.moveTo(L.centers[0] - L.box / 2 - 6, my);
        ctx.lineTo(L.centers[0] + L.box / 2 + 6, my);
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
        var cx = L.centers[c];
        if (px < cx - L.box / 2 - 5 || px > cx + L.box / 2 + 5) continue;
        var top = colTop(L, c);
        var n = towers[c].values.length;
        for (var i = 0; i < n; i++) {
          var y = top + i * (L.box + L.sqGap);
          if (py >= y - 3 && py <= y + L.box + 3) return { col: c, pos: i };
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