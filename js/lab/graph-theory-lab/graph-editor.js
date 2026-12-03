/*
 * Lab graph editor — a reusable, canvas-based graph maker.
 *
 *   var editor = Lab.graphEditor.mount(canvas, {
 *     graph: Lab.graph.preset('starter'),
 *     onChange(graph, change) {},
 *     onSelect(selection, graph) {},
 *     onMode(mode) {},
 *     onNotice(text) {}
 *   });
 *
 * The editor owns interaction and drawing. It does not know about properties,
 * panels or the graph-theory page. The algorithms lab can mount the same editor
 * on its own canvas and reuse every gesture.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  if (!Lab.graph || !Lab.ui) return;

  var G = Lab.graph;
  var TAU = Math.PI * 2;
  var MODES = ['select', 'add', 'connect', 'delete'];

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function edgeLabel(graph, edge) {
    var u = graph.vertex(edge.u);
    var v = graph.vertex(edge.v);
    return (u ? u.label : '?') + '—' + (v ? v.label : '?');
  }

  function segmentDistance(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var length = dx * dx + dy * dy;
    if (!length) return Math.hypot(px - x1, py - y1);
    var t = clamp(((px - x1) * dx + (py - y1) * dy) / length, 0, 1);
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function roundRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawArrow(ctx, x, y, angle, size, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    var a1 = angle + Math.PI - 0.42;
    var a2 = angle + Math.PI + 0.42;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a1) * size, y + Math.sin(a1) * size);
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a2) * size, y + Math.sin(a2) * size);
    ctx.stroke();
    ctx.restore();
  }

  function view(w, h) {
    /*
     * Vertices live in normalised 0..1 space, so mapping them onto a
     * non-square box would stretch the drawing whenever the viewport
     * changes shape. Lock the drawing to a centred square instead: the
     * graph keeps its proportions and simply gains margin when the
     * canvas is wider or taller than it is.
     */
    var side = Math.max(1, Math.min(w, h));
    var pad = clamp(side * 0.06, 20, 56);
    var size = Math.max(1, side - pad * 2);
    return { x: (w - size) / 2, y: (h - size) / 2, w: size, h: size };
  }

  function screenPoint(vertex, box) {
    return { x: box.x + vertex.x * box.w, y: box.y + vertex.y * box.h };
  }

  function modelPoint(px, py, box) {
    return {
      x: clamp((px - box.x) / box.w, 0.035, 0.965),
      y: clamp((py - box.y) / box.h, 0.035, 0.965),
    };
  }

  function nodeRadius(w, h) {
    return clamp(Math.min(w, h) * 0.03, 12, 18);
  }

  function mount(canvas, options) {
    if (!canvas) throw new Error('Lab.graphEditor.mount needs a canvas element');

    var opts = options || {};
    var graph = opts.graph instanceof G.Graph ? opts.graph : new G.Graph(opts.graph || null);
    var mode = MODES.indexOf(opts.mode) >= 0 ? opts.mode : 'select';
    var selection = null;
    var hover = null;
    var hoverPill = '';
    var hoverPillEdge = null;
    var pillAnim = new Map();
    var edgeFlip = new Map();
    var connectFrom = null;
    var dragging = null;
    var dragMoved = false;
    var dragSnapshot = null;
    var pointer = { x: 0, y: 0, inside: false };
    var showWeights = !!opts.showWeights;
    var showDegrees = !!opts.showDegrees;
    var gridOn = !!opts.grid;
    var gridSize = opts.gridSize || 0.05;
    var interactive = opts.interactive !== false;
    var deletable = opts.deletable !== false;
    var directionMode = !!opts.directionMode;
    var focus = null;
    var overlay = null;
    var overlayAnim = new Map();
    var history = [];
    var flashUntil = 0;
    var revealAt = 0;
    var stage = null;
    var anim = new Map();
    var edgeAnim = new Map();
    var bornAt = new Map();
    var dirty = false;

    var GROW = 0.34;
    var HOVER = 0.16;
    var SELECT = 0.22;
    var FOCUS = 0.26;
    var DIM = 0.82;
    var GHOST = 0.55;

    /* ---------------- animation helpers ---------------- */

    function approach(value, target, speed, dt) {
      if (Lab.ui.reduced() || Math.abs(target - value) < 0.0006) return target;
      dirty = true;
      return value + (target - value) * (1 - Math.exp(-speed * dt));
    }

    function vertexAnim(id) {
      var a = anim.get(id);
      if (!a) {
        a = { grow: 0, hover: 0, select: 0, focus: 0, dim: 0 };
        anim.set(id, a);
      }
      return a;
    }

    function edgeAnimFor(id) {
      var a = edgeAnim.get(id);
      if (!a) {
        a = { draw: 0, hover: 0, select: 0, focus: 0, dim: 0 };
        edgeAnim.set(id, a);
      }
      return a;
    }

    function pruneAnim() {
      var liveV = new Set(graph.vertices.map(function (v) { return v.id; }));
      var liveE = new Set(graph.edges.map(function (e) { return e.id; }));
      anim.forEach(function (_, id) { if (!liveV.has(id)) anim.delete(id); });
      edgeAnim.forEach(function (_, id) { if (!liveE.has(id)) edgeAnim.delete(id); });
      bornAt.forEach(function (_, id) { if (!liveV.has(id)) bornAt.delete(id); });
      overlayAnim.forEach(function (_, key) {
        var id = key.slice(2);
        if (key.charAt(0) === 'n' ? !liveV.has(id) : !liveE.has(id)) overlayAnim.delete(key);
      });
      pillAnim.forEach(function (_, id) { if (!liveE.has(id)) pillAnim.delete(id); });
      edgeFlip.forEach(function (_, id) { if (!liveE.has(id)) edgeFlip.delete(id); });
    }

    function markBorn(id) {
      bornAt.set(id, performance.now());
    }

    function resetAnim(reveal) {
      anim.clear();
      edgeAnim.clear();
      bornAt.clear();
      graph.vertices.forEach(function (v) { vertexAnim(v.id); });
      graph.edges.forEach(function (e) {
        var a = edgeAnimFor(e.id);
        a.draw = Lab.ui.reduced() ? 1 : (reveal ? 0 : 1);
      });
      if (reveal) {
        revealAt = performance.now();
        graph.vertices.forEach(function (v, i) {
          var a = vertexAnim(v.id);
          a.grow = Lab.ui.reduced() ? GROW : 0;
          a.revealDelay = i * 0.045;
        });
      }
      if (stage) stage.wake();
    }

    function requestRender() {
      if (stage) { stage.wake(); stage.render(); }
    }

    function snapModel(point) {
      if (!gridOn) return point;
      var step = gridSize;
      return {
        x: clamp(Math.round(point.x / step) * step, 0.035, 0.965),
        y: clamp(Math.round(point.y / step) * step, 0.035, 0.965),
      };
    }

    function notice(text) {
      if (typeof opts.onNotice === 'function') opts.onNotice(text);
    }

    function emitChange(type, extra) {
      var change = Object.assign({ type: type }, extra || {});
      if (typeof opts.onChange === 'function') opts.onChange(graph, change);
      requestRender();
    }

    function emitSelect() {
      if (typeof opts.onSelect === 'function') opts.onSelect(selection, graph);
      requestRender();
    }

    function pushSnapshot(snapshot) {
      history.push(snapshot || graph.toJSON());
      if (history.length > 80) history.shift();
    }

    function setSelection(next) {
      if (!next) {
        selection = null;
      } else if (next.type === 'vertex' && graph.vertex(next.id)) {
        selection = { type: 'vertex', id: next.id };
      } else if (next.type === 'edge' && graph.edge(next.id)) {
        selection = { type: 'edge', id: next.id };
      } else {
        selection = null;
      }
      emitSelect();
    }

    /* ---------------- mutations ---------------- */

    function addVertexAtModel(px, py) {
      if (graph.order >= 40) {
        notice('vertex limit reached (40)');
        return null;
      }
      var size = stage.size();
      var box = view(size.w, size.h);
      var point = snapModel(modelPoint(px, py, box));
      pushSnapshot();
      var vertex = graph.addVertex(point.x, point.y);
      markBorn(vertex.id);
      vertexAnim(vertex.id).grow = Lab.ui.reduced() ? GROW : 0;
      selection = { type: 'vertex', id: vertex.id };
      emitChange('add-vertex', { vertex: vertex });
      emitSelect();
      return vertex;
    }

    function connect(u, v) {
      if (!u || !v || u === v) return null;
      if (graph.edgeBetween(u, v)) {
        notice('those vertices are already connected');
        return null;
      }
      pushSnapshot();
      var edge = graph.addEdge(u, v);
      if (!edge) {
        history.pop();
        notice('could not connect those vertices');
        return null;
      }
      edgeAnimFor(edge.id).draw = Lab.ui.reduced() ? 1 : 0;
      selection = { type: 'edge', id: edge.id };
      emitChange('connect', { edge: edge });
      emitSelect();
      return edge;
    }

    function removeVertex(id) {
      var vertex = graph.vertex(id);
      if (!vertex) return;
      pushSnapshot();
      graph.removeVertex(id);
      if (selection && selection.type === 'vertex' && selection.id === id) selection = null;
      if (selection && selection.type === 'edge' && !graph.edge(selection.id)) selection = null;
      if (dragging === id) {
        dragging = null;
        dragMoved = false;
        dragSnapshot = null;
      }
      if (connectFrom === id) connectFrom = null;
      emitChange('delete-vertex', { vertex: vertex });
      emitSelect();
      pruneAnim();
    }

    function removeEdge(id) {
      var edge = graph.edge(id);
      if (!edge) return;
      pushSnapshot();
      graph.removeEdge(id);
      if (selection && selection.type === 'edge' && selection.id === id) selection = null;
      emitChange('delete-edge', { edge: edge });
      emitSelect();
      pruneAnim();
    }

    function removeSelection() {
      if (!selection) return;
      if (selection.type === 'vertex') removeVertex(selection.id);
      else removeEdge(selection.id);
    }

    function setEdgeWeight(id, weight) {
      var edge = graph.edge(id);
      if (!edge) return null;
      var next = clamp(Math.round(Number(weight) || 1), 1, 99);
      if (next === edge.weight) return edge;
      pushSnapshot();
      graph.setWeight(id, next);
      emitChange('weight', { edge: edge });
      emitSelect();
      return edge;
    }

    function setVertexLabel(id, label) {
      var vertex = graph.vertex(id);
      if (!vertex) return false;
      var name = String(label == null ? '' : label).trim().slice(0, 4);
      if (!name) return false;
      if (name === vertex.label) return true;
      pushSnapshot();
      if (!graph.setLabel(id, name)) {
        history.pop();
        notice('the label “' + name + '” is already in use');
        return false;
      }
      emitChange('label', { vertex: vertex });
      emitSelect();
      return true;
    }

    function cycleDirection(id) {
      var edge = graph.edge(id);
      if (!edge) return;
      /* alternate the arc, never remove it: forward <-> reverse */
      var next = (edge.dir === 'uv' && edge.rev) ? 'forward' : 'reverse';
      pushSnapshot();
      graph.setDirection(id, next);
      edgeFlip.set(id, performance.now());
      selection = { type: 'edge', id: id };
      emitChange('direction', { edge: edge });
      emitSelect();
      requestRender();
    }

    function clear() {
      if (!graph.order && !graph.size) {
        notice('the graph is already empty');
        return;
      }
      pushSnapshot();
      graph = new G.Graph();
      selection = null;
      connectFrom = null;
      dragging = null;
      hover = null;
      emitChange('clear');
      emitSelect();
      resetAnim(false);
    }

    function arrange() {
      if (graph.order < 2) {
        notice('add at least two vertices to arrange them');
        return;
      }
      pushSnapshot();
      var count = graph.order;
      graph.vertices.forEach(function (vertex, index) {
        var angle = -Math.PI / 2 + (TAU * index) / count;
        graph.moveVertex(vertex.id, 0.5 + Math.cos(angle) * 0.34, 0.5 + Math.sin(angle) * 0.34);
      });
      emitChange('layout');
    }

    function undo() {
      if (!history.length) {
        notice('nothing to undo');
        return;
      }
      graph = new G.Graph(history.pop());
      selection = null;
      connectFrom = null;
      dragging = null;
      hover = null;
      emitChange('undo');
      emitSelect();
      resetAnim(true);
    }

    function setGraph(next, options) {
      var settings = options || {};
      if (settings.history !== false) pushSnapshot();
      graph = next instanceof G.Graph ? next : new G.Graph(next);
      if (directionMode) graph.edges.forEach(function (e) { if (!e.dir) graph.setDirection(e.id, 'forward'); });
      selection = null;
      connectFrom = null;
      dragging = null;
      hover = null;
      emitChange(settings.type || 'set', settings);
      emitSelect();
      resetAnim(settings.reveal !== false);
    }

    /* ---------------- hit testing ---------------- */

    function hitTest(px, py) {
      var size = stage.size();
      var box = view(size.w, size.h);
      var radius = nodeRadius(size.w, size.h) + 5;
      var bestVertex = null;
      var bestDistance = Infinity;

      for (var i = graph.vertices.length - 1; i >= 0; i--) {
        var vertex = graph.vertices[i];
        var point = screenPoint(vertex, box);
        var distance = Math.hypot(px - point.x, py - point.y);
        if (distance <= radius && distance < bestDistance) {
          bestVertex = { type: 'vertex', id: vertex.id };
          bestDistance = distance;
        }
      }
      if (bestVertex) return bestVertex;

      var bestEdge = null;
      var bestEdgeDistance = 7;
      graph.edges.forEach(function (edge) {
        var u = graph.vertex(edge.u);
        var v = graph.vertex(edge.v);
        if (!u || !v) return;
        var a = screenPoint(u, box);
        var b = screenPoint(v, box);
        var distance = segmentDistance(px, py, a.x, a.y, b.x, b.y);
        if (distance < bestEdgeDistance) {
          bestEdgeDistance = distance;
          bestEdge = { type: 'edge', id: edge.id };
        }
      });
      return bestEdge;
    }

    /* the weight pill, in CSS pixels, for hover + hit testing */
    function weightPill(edge) {
      if (!showWeights) return null;
      var size = stage.size();
      var box = view(size.w, size.h);
      var u = graph.vertex(edge.u), v = graph.vertex(edge.v);
      if (!u || !v) return null;
      var a = screenPoint(u, box), b = screenPoint(v, box);
      var mx = a.x + (b.x - a.x) * 0.5, my = a.y + (b.y - a.y) * 0.5;
      var mctx = canvas.getContext('2d');
      mctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
      var pw = mctx.measureText(String(edge.weight)).width + 10;
      return { id: edge.id, mx: mx, my: my, pw: pw, ph: 16 };
    }

    /* up/down arrow zones above and below a weight pill */
    function weightHit(px, py) {
      for (var i = 0; i < graph.edges.length; i++) {
        var p = weightPill(graph.edges[i]);
        if (!p) continue;
        var scale = 1 + 2 * (pillAnim.get(p.id) || 0);
        var hw = p.pw * scale / 2 + 2, hh = p.ph * scale / 2;
        if (px < p.mx - hw || px > p.mx + hw) continue;
        if (py >= p.my - hh - 12 && py <= p.my - hh - 2) return { id: p.id, delta: 1 };
        if (py >= p.my + hh + 2 && py <= p.my + hh + 12) return { id: p.id, delta: -1 };
      }
      return null;
    }

    /* ---------------- pointer ---------------- */

    function updateCursor() {
      var cursor = 'default';
      if (mode === 'add' || mode === 'connect') {
        cursor = 'crosshair';
      } else if (mode === 'delete') {
        cursor = hover ? 'pointer' : 'default';
      } else if (hover && hover.type === 'vertex') {
        cursor = dragging ? 'grabbing' : 'grab';
      } else if (hover && hover.type === 'edge') {
        cursor = 'pointer';
      }
      canvas.style.cursor = cursor;
    }

    function onPointerDown(event) {
      if (event.button !== 0) return;
      event.preventDefault();
      try { canvas.focus({ preventScroll: true }); } catch (err) { canvas.focus(); }

      var point = stage.local(event);

      var wh = weightHit(point.x, point.y);
      if (wh) {
        var wEdge = graph.edge(wh.id);
        if (wEdge) setEdgeWeight(wEdge.id, wEdge.weight + wh.delta);
        return;
      }

      var hit = hitTest(point.x, point.y);

      if (directionMode && hit && hit.type === 'edge') {
        cycleDirection(hit.id);
        return;
      }

      if (mode === 'add') {
        if (hit && hit.type === 'vertex') setSelection(hit);
        else addVertexAtModel(point.x, point.y);
        return;
      }

      if (mode === 'connect') {
        if (!hit || hit.type !== 'vertex') {
          connectFrom = null;
          requestRender();
          return;
        }
        if (!connectFrom) {
          connectFrom = hit.id;
          setSelection({ type: 'vertex', id: hit.id });
          requestRender();
          return;
        }
        if (connectFrom === hit.id) {
          connectFrom = null;
          requestRender();
          return;
        }
        connect(connectFrom, hit.id);
        connectFrom = null;
        requestRender();
        return;
      }

      if (mode === 'delete') {
        if (hit && hit.type === 'vertex') removeVertex(hit.id);
        else if (hit && hit.type === 'edge') removeEdge(hit.id);
        return;
      }

      if (hit && hit.type === 'vertex') {
        selection = { type: 'vertex', id: hit.id };
        dragging = hit.id;
        dragMoved = false;
        dragSnapshot = graph.toJSON();
        if (typeof opts.onPick === 'function') opts.onPick(hit.id);
        emitSelect();
        try { canvas.setPointerCapture(event.pointerId); } catch (err) { /* optional */ }
      } else if (hit && hit.type === 'edge') {
        setSelection({ type: 'edge', id: hit.id });
      } else {
        setSelection(null);
      }
      requestRender();
    }

    function onPointerMove(event) {
      var point = stage.local(event);
      pointer.x = point.x;
      pointer.y = point.y;
      pointer.inside = true;

      if (dragging) {
        var size = stage.size();
        var box = view(size.w, size.h);
        var model = snapModel(modelPoint(point.x, point.y, box));
        if (graph.vertex(dragging)) {
          graph.moveVertex(dragging, model.x, model.y);
          dragMoved = true;
          requestRender();
        }
        return;
      }

      var hit = hitTest(point.x, point.y);
      var before = hover ? hover.type + ':' + hover.id : '';
      var after = hit ? hit.type + ':' + hit.id : '';
      hover = hit;
      updateCursor();
      var hp = null;
      for (var pi = 0; pi < graph.edges.length; pi++) {
        var pp = weightPill(graph.edges[pi]);
        if (!pp) continue;
        var hw = pp.pw * 1.5 + 4, hh = pp.ph * 1.5 + 14;
        if (point.x > pp.mx - hw && point.x < pp.mx + hw && point.y > pp.my - hh && point.y < pp.my + hh) { hp = pp.id; break; }
      }
      if (hp !== hoverPillEdge) { hoverPillEdge = hp; requestRender(); }
      if (before !== after || connectFrom) requestRender();
    }

    function onPointerUp(event) {
      if (!dragging) return;
      var moved = dragMoved;
      var vertex = graph.vertex(dragging);
      if (moved) {
        if (vertex) {
          pushSnapshot(dragSnapshot);
          emitChange('move', { vertex: vertex });
          emitSelect();
        }
      }
      dragging = null;
      dragMoved = false;
      dragSnapshot = null;
      try { canvas.releasePointerCapture(event.pointerId); } catch (err) { /* optional */ }
      updateCursor();
      requestRender();
    }

    function onPointerLeave() {
      hover = null;
      pointer.inside = false;
      updateCursor();
      requestRender();
    }

    function onDoubleClick(event) {
      /* weight is changed from the weight-box arrows, not by double-clicking */
    }

    function onContextMenu(event) {
      event.preventDefault();
      connectFrom = null;
      requestRender();
    }

    function onKeyDown(event) {
      if (event.ctrlKey || event.metaKey) {
        if (event.key.toLowerCase() === 'z') {
          event.preventDefault();
          undo();
        }
        return;
      }

      if (event.key === 'Escape') {
        connectFrom = null;
        setSelection(null);
        return;
      }

      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (deletable && selection) {
          event.preventDefault();
          removeSelection();
        }
        return;
      }

      var key = event.key.toLowerCase();
      if (key === 'v') { event.preventDefault(); setMode('select'); }
      else if (key === 'a') { event.preventDefault(); setMode('add'); }
      else if (key === 'c') { event.preventDefault(); setMode('connect'); }
      else if (key === 'd') { event.preventDefault(); setMode('delete'); }
    }

    function setMode(next) {
      if (MODES.indexOf(next) < 0 || next === mode) return;
      mode = next;
      connectFrom = null;
      if (typeof opts.onMode === 'function') opts.onMode(mode);
      updateCursor();
      requestRender();
    }

    /* ---------------- drawing ---------------- */

    function drawGrid(ctx, w, h, pal) {
      ctx.save();
      if (gridOn) {
        var step = gridSize;
        var box = view(w, h);
        ctx.strokeStyle = pal.line;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (var i = 0; i <= Math.round(1 / step); i++) {
          var gx = box.x + i * step * box.w;
          ctx.moveTo(gx, box.y);
          ctx.lineTo(gx, box.y + box.h);
        }
        for (var j = 0; j <= Math.round(1 / step); j++) {
          var gy = box.y + j * step * box.h;
          ctx.moveTo(box.x, gy);
          ctx.lineTo(box.x + box.w, gy);
        }
        ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = pal.dot;
        for (var x = box.x; x <= box.x + box.w + 0.5; x += step * box.w) {
          for (var y = box.y; y <= box.y + box.h + 0.5; y += step * box.h) {
            ctx.fillRect(x - 1, y - 1, 2, 2);
          }
        }
      } else {
        ctx.fillStyle = pal.dot;
        ctx.globalAlpha = 0.72;
        var s = 26;
        for (var dx = s / 2; dx < w; dx += s) {
          for (var dy = s / 2; dy < h; dy += s) {
            ctx.fillRect(dx, dy, 1.25, 1.25);
          }
        }
      }
      ctx.restore();
    }

    function draw(ctx, w, h, now, dt) {
      var pal = Lab.ui.palette();
      var box = view(w, h);
      var baseRadius = nodeRadius(w, h);
      var degrees = G.degrees(graph);
      var hasFocus = !!(focus && (focus.vertices.size || focus.edges.size));
      var focusFail = !!(focus && focus.status === 'fail');
      var focusColor = focusFail ? pal.danger : pal.accent;
      var quiet = Lab.ui.reduced();
      var step = dt || 0.016;
      dirty = false;

      drawGrid(ctx, w, h, pal);

      /* eased display positions (layout glide + drag follow) */
      var pos = new Map();
      graph.vertices.forEach(function (vertex) {
        var target = screenPoint(vertex, box);
        var cur = vertexAnim(vertex.id);
        if (cur.px == null) { cur.px = target.x; cur.py = target.y; }
        cur.px = approach(cur.px, target.x, 16, step);
        cur.py = approach(cur.py, target.y, 16, step);
        pos.set(vertex.id, { x: cur.px, y: cur.py });
      });

      /* reveal progress for mount / preset load */
      var revealT = revealAt ? clamp((now - revealAt) / 620, 0, 1) : 1;
      var revealEase = Lab.ui.easeOutCubic(revealT);

      /* edges */
      graph.edges.forEach(function (edge) {
        var u = pos.get(edge.u);
        var v = pos.get(edge.v);
        if (!u || !v) return;
        var ea = edgeAnimFor(edge.id);
        var selected = !!(selection && selection.type === 'edge' && selection.id === edge.id);
        var hovered = !!(hover && hover.type === 'edge' && hover.id === edge.id);
        var inFocus = hasFocus && focus.edges.has(edge.id);
        var dimmed = hasFocus && !inFocus && !selected;

        ea.draw = approach(ea.draw, 1, 15, step);
        ea.hover = approach(ea.hover, hovered ? 1 : 0, 16, step);
        ea.select = approach(ea.select, selected ? 1 : 0, 16, step);
        ea.focus = approach(ea.focus, inFocus ? 1 : 0, 14, step);
        ea.dim = approach(ea.dim, dimmed ? 1 : 0, 14, step);

        var draw = quiet ? 1 : ea.draw;
        var ex = u.x + (v.x - u.x) * draw;
        var ey = u.y + (v.y - u.y) * draw;
        var emphasis = Math.max(ea.select, ea.focus);
        var color = emphasis > 0.02 ? focusColor : hovered ? pal.fg : pal.muted;
        var baseAlpha = 0.48 + ea.hover * 0.37 + ea.select * 0.5 + ea.focus * 0.47;
        var alpha = baseAlpha * (1 - ea.dim * 0.86);
        var width = 1.4 + ea.hover * 0.7 + ea.select * 1.1 + ea.focus * 0.7;

        ctx.save();
        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        if (emphasis > 0.02 && !quiet) {
          ctx.shadowColor = color;
          ctx.shadowBlur = 6 * emphasis;
        }
        ctx.beginPath();
        ctx.moveTo(u.x, u.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.restore();

        /* direction arrowhead near the head vertex; swings round when flipped */
        if (edge.dir === 'uv' && draw > 0.6 && ea.dim < 0.5) {
          var ang = Math.atan2(v.y - u.y, v.x - u.x);
          var rr = nodeRadius(w, h) + 5;
          var fa = 1;
          var flipStart = edgeFlip.get(edge.id);
          if (flipStart) {
            var ft = clamp((now - flipStart) / 340, 0, 1);
            fa = Lab.ui.easeInOutCubic(ft);
            if (ft >= 1) edgeFlip.delete(edge.id); else dirty = true;
          }
          drawArrow(ctx, v.x - Math.cos(ang) * rr, v.y - Math.sin(ang) * rr, ang - Math.PI * (1 - fa), 7, color, clamp(alpha, 0, 1));
        }

        /* flowing dash on focused edges */
        if (inFocus && !focusFail && !quiet && draw > 0.98) {
          ctx.save();
          ctx.globalAlpha = 0.5 * ea.focus;
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.setLineDash([4, 10]);
          ctx.lineDashOffset = -(now / 55) % 14;
          ctx.beginPath();
          ctx.moveTo(u.x, u.y);
          ctx.lineTo(v.x, v.y);
          ctx.stroke();
          ctx.restore();
        }

        /* travelling spark while the edge draws on */
        if (!quiet && draw > 0.02 && draw < 0.985) {
          ctx.save();
          ctx.globalAlpha = 0.9 * (1 - draw);
          ctx.fillStyle = pal.accent;
          ctx.shadowColor = pal.accent;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(ex, ey, 2.4, 0, TAU);
          ctx.fill();
          ctx.restore();
        }

        if (showWeights && ea.dim < 0.5 && draw > 0.6) {
          var mx = u.x + (v.x - u.x) * 0.5;
          var my = u.y + (v.y - u.y) * 0.5;
          var text = String(edge.weight);
          ctx.save();
          ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
          var baseW = ctx.measureText(text).width + 10;
          var baseH = 16;
          var paT = (hoverPillEdge === edge.id) ? 1 : 0;
          var pa = approach(pillAnim.get(edge.id) || 0, paT, 16, step);
          if (paT > 0 || pa > 0.001) { pillAnim.set(edge.id, pa); if (Math.abs(pa - paT) > 0.001) dirty = true; }
          var scale = 1 + 2 * pa;
          var pillWidth = baseW * scale;
          var pillHeight = baseH * scale;
          var hot = pa > 0.02;
          ctx.globalAlpha = clamp((0.9 + emphasis * 0.1) * (1 - ea.dim * 0.8), 0, 1) * draw;
          if (hot && !quiet) { ctx.shadowColor = pal.accent; ctx.shadowBlur = 14 * pa; }
          ctx.fillStyle = hot ? pal.surface2 : pal.bg;
          ctx.strokeStyle = hot ? pal.accent : (emphasis > 0.02 ? color : pal.line);
          ctx.lineWidth = hot ? 1.6 : 1;
          roundRect(ctx, mx - pillWidth / 2, my - pillHeight / 2, pillWidth, pillHeight, 4 * Math.min(scale, 2));
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.fillStyle = hot ? pal.fg : (emphasis > 0.02 ? color : pal.muted);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, mx, my + 0.5);
          if (hot && !quiet) {
            var topY = my - pillHeight / 2;
            var botY = my + pillHeight / 2;
            ctx.fillStyle = pal.accent;
            ctx.beginPath();
            ctx.moveTo(mx, topY - 11);
            ctx.lineTo(mx - 5, topY - 2);
            ctx.lineTo(mx + 5, topY - 2);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(mx, botY + 11);
            ctx.lineTo(mx - 5, botY + 2);
            ctx.lineTo(mx + 5, botY + 2);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
      });

      /* pending connection */
      if (connectFrom && pointer.inside) {
        var source = pos.get(connectFrom);
        if (source) {
          ctx.save();
          ctx.globalAlpha = 0.7;
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([5, 5]);
          ctx.lineDashOffset = -(now / 45) % 10;
          ctx.beginPath();
          ctx.moveTo(source.x, source.y);
          ctx.lineTo(pointer.x, pointer.y);
          ctx.stroke();
          ctx.restore();
        }
      }

      /* vertices */
      graph.vertices.forEach(function (vertex) {
        var point = pos.get(vertex.id);
        if (!point) return;
        var va = vertexAnim(vertex.id);
        var selected = !!(selection && selection.type === 'vertex' && selection.id === vertex.id);
        var hovered = !!(hover && hover.type === 'vertex' && hover.id === vertex.id);
        var inFocus = hasFocus && focus.vertices.has(vertex.id);
        var dimmed = hasFocus && !inFocus && !selected;
        var isDragging = dragging === vertex.id;

        va.hover = approach(va.hover, hovered ? 1 : 0, 16, step);
        va.select = approach(va.select, selected ? 1 : 0, 15, step);
        va.focus = approach(va.focus, inFocus ? 1 : 0, 14, step);
        va.dim = approach(va.dim, dimmed ? 1 : 0, 14, step);

        /* birth / reveal pop */
        var born = bornAt.get(vertex.id);
        var pop = 1;
        var growTarget = 0;
        if (isDragging) growTarget = 0.12;
        va.grow = approach(va.grow, growTarget, 12, step);
        if (!quiet && born) {
          var bt = clamp((now - born) / 340, 0, 1);
          pop = Lab.ui.easeOutBack(bt);
          if (bt < 1) dirty = true;
        } else if (!quiet && revealT < 1) {
          var delay = va.revealDelay || 0;
          var rt = clamp((revealT - delay) / (1 - delay || 1), 0, 1);
          pop = 0.6 + 0.4 * Lab.ui.easeOutBack(rt);
          if (rt < 1) dirty = true;
        }

        var emphasis = Math.max(va.select, va.focus);
        var scale = pop * (1 + va.grow * GROW + va.hover * HOVER + va.select * SELECT + va.focus * FOCUS);
        var r = baseRadius * scale;
        var color = emphasis > 0.02 ? focusColor : hovered || isDragging ? pal.fg : Lab.ui.withAlpha(pal.fg, 0.35);
        var alpha = (1 - va.dim * DIM) * (0.55 + 0.45 * revealEase);

        ctx.save();
        ctx.globalAlpha = clamp(alpha, 0, 1);
        if ((emphasis > 0.02 || isDragging) && !quiet) {
          ctx.shadowColor = color;
          ctx.shadowBlur = (8 + emphasis * 16) * (0.75 + 0.25 * Math.sin(now / 500));
        }
        ctx.beginPath();
        ctx.arc(point.x, point.y, Math.max(1, r), 0, TAU);
        ctx.fillStyle = emphasis > 0.02 || isDragging ? Lab.ui.withAlpha(color, 0.14) : pal.surface;
        ctx.fill();
        ctx.lineWidth = 1.2 + emphasis * 0.9 + va.hover * 0.5 + (isDragging ? 0.6 : 0);
        ctx.strokeStyle = color;
        ctx.stroke();
        ctx.restore();

        /* connect-source halo */
        if (connectFrom === vertex.id) {
          ctx.save();
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 4]);
          ctx.lineDashOffset = -(now / 45) % 8;
          ctx.beginPath();
          ctx.arc(point.x, point.y, r + 6, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.fillStyle = emphasis > 0.02 ? color : pal.fg;
        ctx.font = '600 ' + Math.max(9, Math.round(baseRadius * 0.72)) + 'px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(vertex.label, point.x, point.y + 0.5);
        ctx.restore();

        if (showDegrees) {
          ctx.save();
          ctx.globalAlpha = clamp(alpha * 0.9, 0, 1);
          ctx.fillStyle = pal.faint;
          ctx.font = '9px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('d=' + (degrees.get(vertex.id) || 0), point.x, point.y + r + 10);
          ctx.restore();
        }
      });

      /* ---------------- overlay (traversal state, step counters, ...) ----------------
       * A generic, eased layer above the graph. The experiment owns the state;
       * the editor only knows how to fade, draw and pulse it. */
      function overlayEntry(key, init) {
        var entry = overlayAnim.get(key);
        if (!entry) { entry = init; overlayAnim.set(key, entry); }
        return entry;
      }

      function drawOverlay(ctx, w, h, pos, baseRadius, now, dt, pal, quiet) {
        if (!overlay) return;
        var nodes = overlay.nodes || {};
        var edges = overlay.edges || {};
        var step = dt || 0.016;

        if (overlay.dim && !quiet) {
          ctx.save();
          ctx.globalAlpha = 0.5;
          ctx.fillStyle = pal.bg;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }

        graph.edges.forEach(function (edge) {
          var spec = edges[edge.id];
          var u = pos.get(edge.u);
          var v = pos.get(edge.v);
          if (!u || !v) return;
          var key = 'e:' + edge.id;
          var entry = overlayEntry(key, { on: 0, draw: 0 });
          entry.on = approach(entry.on, spec ? 1 : 0, 13, step);
          if (!spec && entry.on < 0.004) { overlayAnim.delete(key); return; }
          var tone = (spec && spec.tone) || 'tree';
          var color = tone === 'skip' ? pal.danger : (tone === 'candidate' ? pal.muted : pal.accent);
          var width = tone === 'path' ? 3 : tone === 'tree' ? 2.2 : 1.4;
          var alpha = tone === 'path' ? 1 : tone === 'tree' ? 0.9 : 0.5;
          var drawTarget = spec && spec.draw != null ? spec.draw : 1;
          entry.draw = approach(entry.draw, drawTarget, 9, step);
          var draw = quiet ? drawTarget : entry.draw;
          var ex = u.x + (v.x - u.x) * draw;
          var ey = u.y + (v.y - u.y) * draw;

          ctx.save();
          ctx.globalAlpha = alpha * entry.on;
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(u.x, u.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.restore();

          /* travelling head while the edge draws itself on */
          if (!quiet && spec && draw > 0.02 && draw < 0.985) {
            ctx.save();
            ctx.globalAlpha = 0.95 * entry.on;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(ex, ey, 2.6, 0, TAU);
            ctx.fill();
            ctx.restore();
          }

          /* edge badge (flow on a network edge), set off the midpoint so it
             never collides with the weight pill */
          if (spec && spec.badge != null && spec.badge !== '' && draw > 0.6) {
            var bx = u.x + (v.x - u.x) * 0.34;
            var by = u.y + (v.y - u.y) * 0.34;
            var text = String(spec.badge);
            ctx.save();
            ctx.globalAlpha = entry.on;
            ctx.font = '9px "JetBrains Mono", ui-monospace, monospace';
            var pw = ctx.measureText(text).width + 8;
            var ph = 14;
            ctx.fillStyle = pal.bg;
            ctx.strokeStyle = Lab.ui.withAlpha(color, 0.55);
            ctx.lineWidth = 1;
            roundRect(ctx, bx - pw / 2, by - ph / 2, pw, ph, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = color;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, bx, by + 0.5);
            ctx.restore();
          }

          /* flowing dash is deliberately not continuous: the route draws itself on
             once and then rests, so an idle stage costs nothing */
        });

        graph.vertices.forEach(function (vertex) {
          var spec = nodes[vertex.id];
          var point = pos.get(vertex.id);
          if (!point) return;
          var key = 'n:' + vertex.id;
          var entry = overlayEntry(key, { on: 0, tone: null, born: 0 });
          /* a change of role dips the emphasis briefly, so the eye reads it as a
             settle rather than a jump cut */
          if (spec && (entry.tone !== spec.tone || entry.colour !== spec.colour)) {
            entry.tone = spec.tone;
            entry.colour = spec.colour;
            entry.on = Math.min(entry.on, 0.45);
            if (spec.tone === 'current' || spec.tone === 'target' || spec.tone === 'conflict' || spec.tone === 'warn') entry.born = now;
          }
          entry.on = approach(entry.on, spec ? 1 : 0, 13, step);
          if (!spec && entry.on < 0.004) { overlayAnim.delete(key); return; }
          if (!spec) return;

          var tone = spec.tone || 'visited';
          var color = spec.colour
            || (spec.classIndex != null ? Lab.ui.classColour(spec.classIndex)
              : tone === 'target' || tone === 'conflict' ? pal.danger
              : tone === 'warn' ? '#e0a33c'
              : tone === 'sideB' ? Lab.ui.CLASS_COLOURS[1]
              : tone === 'sideA' ? Lab.ui.CLASS_COLOURS[0]
              : tone === 'visited' ? pal.muted
              : pal.accent);
          var scale = tone === 'current' ? 1.2 : tone === 'frontier' ? 1.08
            : tone === 'conflict' ? 1.14 : tone === 'warn' ? 1.14 : 1;
          /* one-shot bloom when the node becomes the current one */
          var bloom = 0;
          if (!quiet && entry.born) {
            var bt = (now - entry.born) / 460;
            if (bt < 1) { bloom = (1 - bt) * (1 - bt); dirty = true; }
          }
          var r = baseRadius * scale * (1 + bloom * 0.16);

          ctx.save();
          ctx.globalAlpha = entry.on;
          if (tone === 'current' || tone === 'target' || tone === 'conflict' || tone === 'warn') {
            ctx.shadowColor = color;
            ctx.shadowBlur = 8 + bloom * 12;
          }
          ctx.beginPath();
          ctx.arc(point.x, point.y, Math.max(1, r), 0, TAU);
          /* fade the fill by alpha rather than by a translucent colour, so
             hsl() class colours work as well as hex */
          ctx.globalAlpha = entry.on * (tone === 'current' ? 0.22 : 0.14);
          ctx.fillStyle = color;
          ctx.fill();
          ctx.globalAlpha = entry.on;
          ctx.lineWidth = tone === 'current' ? 2.1 : 1.5;
          ctx.strokeStyle = color;
          if (tone === 'frontier') {
            ctx.setLineDash([4, 4]);
            ctx.lineDashOffset = -(now / 60) % 8;
          }
          ctx.stroke();
          ctx.restore();

          if (tone === 'frontier' && !quiet) {
            ctx.save();
            ctx.globalAlpha = 0.32 * entry.on;
            ctx.strokeStyle = color;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(point.x, point.y, r + 5, 0, TAU);
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          ctx.globalAlpha = entry.on;
          ctx.fillStyle = tone === 'visited' ? pal.muted : pal.fg;
          ctx.font = '600 ' + Math.max(9, Math.round(baseRadius * 0.72)) + 'px "JetBrains Mono", ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(vertex.label, point.x, point.y + 0.5);
          ctx.restore();

          if (spec.badge != null && spec.badge !== '') {
            var text = String(spec.badge);
            ctx.save();
            ctx.globalAlpha = entry.on;
            ctx.font = '9px "JetBrains Mono", ui-monospace, monospace';
            var pw = ctx.measureText(text).width + 8;
            var ph = 14;
            var bx = point.x - pw / 2;
            var by = point.y + r + 5;
            ctx.fillStyle = pal.bg;
            ctx.strokeStyle = Lab.ui.withAlpha(color, 0.55);
            ctx.lineWidth = 1;
            roundRect(ctx, bx, by, pw, ph, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = color;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, point.x, by + ph / 2 + 0.5);
            ctx.restore();
          }
        });
      }

      drawOverlay(ctx, w, h, pos, baseRadius, now, step, pal, quiet);

      /* mount flash */
      if (now < flashUntil && !quiet) {
        var progress = 1 - (flashUntil - now) / 900;
        ctx.save();
        ctx.globalAlpha = 0.55 * (1 - progress);
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, w - 2, h - 2);
        ctx.restore();
      }
    }

    /* ---------------- lifecycle ---------------- */

    stage = Lab.ui.stage(canvas, draw);

    function anyUnsettled() {
      if (dirty) return true;
      if (revealAt && performance.now() - revealAt < 700) return true;
      /* ambient motion (flowing dashes, pulsing glow) while a property is focused */
      if (!Lab.ui.reduced() && focus && (focus.vertices.size || focus.edges.size)) return true;
      return false;
    }
    stage.active(anyUnsettled);

    if (interactive) {
      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerUp);
      canvas.addEventListener('pointerleave', onPointerLeave);
      canvas.addEventListener('dblclick', onDoubleClick);
      canvas.addEventListener('contextmenu', onContextMenu);
      canvas.addEventListener('keydown', onKeyDown);
    } else {
      canvas.style.pointerEvents = 'none';
    }

    updateCursor();
    resetAnim(true);
    requestRender();

    return {
      graph: function () { return graph; },
      getMode: function () { return mode; },
      getSelection: function () { return selection ? { type: selection.type, id: selection.id } : null; },
      setMode: setMode,
      select: setSelection,
      setGraph: setGraph,
      addVertexAt: addVertexAtModel,
      connect: connect,
      removeSelection: removeSelection,
      setEdgeWeight: setEdgeWeight,
      setVertexLabel: setVertexLabel,
      setShowWeights: function (on) { showWeights = !!on; requestRender(); },
      setShowDegrees: function (on) { showDegrees = !!on; requestRender(); },
      setGrid: function (on) { gridOn = !!on; requestRender(); },
      setDirectionMode: function (on) {
        directionMode = !!on;
        if (directionMode) {
          graph.edges.forEach(function (e) { if (!e.dir) graph.setDirection(e.id, 'forward'); });
        } else {
          graph.edges.forEach(function (e) { if (e.dir) graph.setDirection(e.id, 'none'); });
        }
        updateCursor();
        requestRender();
      },
      isDirectionMode: function () { return directionMode; },
      cycleDirection: cycleDirection,
      isGrid: function () { return gridOn; },
      setFocus: function (next) {
        if (!next) {
          focus = null;
        } else {
          focus = {
            vertices: new Set(next.vertices || []),
            edges: new Set(next.edges || []),
            status: next.status || 'info',
            label: next.label || '',
          };
        }
        requestRender();
      },
      /* generic eased overlay: { nodes: {id:{tone,badge}}, edges: {id:{tone,draw}}, dim, ambient } */
      setOverlay: function (next) {
        overlay = next || null;
        if (stage) stage.wake();
        requestRender();
      },
      undo: undo,
      clear: clear,
      layout: arrange,
      flash: function () { flashUntil = performance.now() + 900; requestRender(); },
      edgeLabel: function (edge) { return edgeLabel(graph, edge); },
      destroy: function () {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
        canvas.removeEventListener('pointerleave', onPointerLeave);
        canvas.removeEventListener('dblclick', onDoubleClick);
        canvas.removeEventListener('contextmenu', onContextMenu);
        canvas.removeEventListener('keydown', onKeyDown);
        if (stage) stage.destroy();
      },
    };
  }

  Lab.graphEditor = { mount: mount };
})();
