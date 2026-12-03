/*
 * Lab preview cycle — one non-interactive box that wanders through the labs.
 *
 * Mounts a single editor with input off and, every few seconds, switches to a
 * random experiment (graph builder, traversal, theorems, networks), loads a
 * random graph and plays a short run through the shared overlay mapping. The
 * step delay is fixed, so every experiment's preview moves at the same speed.
 *
 * Pure eye candy: no input, pauses off-screen, freezes under reduced motion.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  if (!Lab.graph || !Lab.ui || !Lab.graphEditor) return;

  var G = Lab.graph;
  var STEP_MS = 820;   /* one step, the same 'normal' speed the toolboxes use */
  var HOLD_MS = 1500;  /* rest on the last frame before switching */
  var MAX_STEPS = 12;  /* keep a run short and lively */

  function rand(list) { return list[Math.floor(Math.random() * list.length)]; }

  function cap(steps) {
    if (steps.length <= MAX_STEPS) return steps;
    var out = [], stride = steps.length / MAX_STEPS;
    for (var i = 0; i < MAX_STEPS; i++) out.push(steps[Math.min(steps.length - 1, Math.round(i * stride))]);
    out.push(steps[steps.length - 1]);
    return out;
  }

  function overlayFor(kind, step, g) {
    if (!step) return null;
    if (kind === 'traversal' && Lab.traversal) return Lab.traversal.overlay(step, { badges: true, graph: g });
    if (kind === 'theorems' && Lab.theorems) return Lab.theorems.overlay(step);
    if (kind === 'networks' && Lab.networks) return Lab.networks.overlay(step);
    return null;
  }

  /* build one random act: { kind, graph, steps, overlays } */
  function buildAct() {
    var kind = rand(['graph', 'traversal', 'theorems', 'networks']);

    if (kind === 'traversal' && Lab.traversal) {
      var algos = Object.keys(Lab.traversal.ALGORITHMS);
      var g = G.preset(rand(G.presets().map(function (p) { return p.id; })), { weighted: true });
      if (!g.order) return buildAct();
      var def = Lab.traversal.ALGORITHMS[rand(algos)];
      var src = g.vertices[0].id;
      var tgt = g.vertices[g.vertices.length - 1].id;
      var steps = cap(def.run(g, src, def.endpoints ? tgt : undefined));
      return { kind: kind, graph: g, steps: steps };
    }

    if (kind === 'theorems' && Lab.theorems) {
      var ids = Object.keys(Lab.theorems.THEOREMS);
      var g2 = G.preset(rand(G.presets({ tags: ['theorem'] }).map(function (p) { return p.id; })));
      if (!g2.order) return buildAct();
      var tdef = Lab.theorems.THEOREMS[rand(ids)];
      var steps2 = cap(tdef.run(g2, g2.vertices[0].id, g2.vertices[g2.vertices.length - 1].id));
      return { kind: kind, graph: g2, steps: steps2 };
    }

    if (kind === 'networks' && Lab.networks) {
      var pids = Object.keys(Lab.networks.PROCESSES);
      var g3 = G.preset(rand(G.presets().map(function (p) { return p.id; })));
      if (!g3.order) return buildAct();
      var pdef = Lab.networks.PROCESSES[rand(pids)];
      var steps3 = cap(pdef.run(g3, g3.vertices[0].id, g3.vertices[g3.vertices.length - 1].id));
      return { kind: kind, graph: g3, steps: steps3 };
    }

    /* graph builder: a graph, no overlay */
    var g4 = G.preset(rand(G.presets({ tags: ['basic'] }).map(function (p) { return p.id; })));
    if (!g4.order) return buildAct();
    return { kind: 'graph', graph: g4, steps: [null] };
  }

  function mount(canvas) {
    if (!canvas || canvas.dataset.mounted === 'true') return;
    canvas.dataset.mounted = 'true';

    var editor = Lab.graphEditor.mount(canvas, { interactive: false, showWeights: true, deletable: false });
    var act = null, idx = 0, timer = 0, visible = true;

    function apply() {
      if (!act) return;
      editor.setOverlay(overlayFor(act.kind, act.steps[idx], act.graph));
    }

    function schedule() {
      clearTimeout(timer);
      if (!visible) return;
      timer = setTimeout(function () {
        if (!visible) return;
        if (idx < act.steps.length - 1) {
          idx++;
          apply();
          schedule();
        } else {
          timer = setTimeout(next, HOLD_MS);
        }
      }, STEP_MS);
    }

    function next() {
      act = buildAct();
      idx = 0;
      editor.setGraph(act.graph, { history: false });
      apply();
      schedule();
    }

    if (typeof IntersectionObserver === 'function') {
      var io = new IntersectionObserver(function (entries) {
        visible = entries[0] ? entries[0].isIntersecting : true;
        if (visible) schedule(); else clearTimeout(timer);
      });
      io.observe(canvas);
    }

    next();
    return { editor: editor };
  }

  function boot() {
    document.querySelectorAll('[data-preview-cycle]').forEach(mount);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  Lab.previewCycle = { mount: mount };
})();