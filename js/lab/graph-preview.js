/*
 * Lab graph preview — eye candy.
 *
 * Mounts the same Lab.graphEditor used by the toolbox, but with interaction
 * disabled, and drives a slow loop of random animations: it swaps presets,
 * re-lays-out vertices, and focuses random properties so the witness glows and
 * the rest dims. Purely for show; no input is accepted.
 *
 *   Lab.graphPreview.mount(canvas, { className: 'preview-graph' });
 *
 * The loop pauses when the canvas scrolls out of view and freezes (a single
 * composed frame) under prefers-reduced-motion.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  if (!Lab.graph || !Lab.ui || !Lab.graphEditor) return;

  var SHOWCASE = ['starter', 'cycle', 'complete', 'bipartite', 'tree', 'petersen', 'path', 'random'];
  var FOCUS_IDS = ['euler-circuit', 'euler-trail', 'hamiltonian-cycle', 'hamiltonian-path', 'bipartite', 'girth', 'diameter', 'chromatic'];

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function mount(canvas, options) {
    if (!canvas) throw new Error('Lab.graphPreview.mount needs a canvas element');
    var opts = options || {};
    var visible = true;
    var timer = 0;
    var step = 0;
    var disposed = false;

    var registry = Lab.registry && Lab.graphProperties
      ? Lab.registry.create(Lab.graphProperties.all())
      : null;

    var editor = Lab.graphEditor.mount(canvas, {
      graph: Lab.graph.preset(pick(SHOWCASE)),
      interactive: false,
      showWeights: opts.showWeights !== false,
    });

    function clearFocus() {
      editor.setFocus(null);
    }

    function focusRandom() {
      if (!registry) return;
      var graph = editor.graph();
      var rows = registry.evaluate(graph, {});
      var candidates = rows.filter(function (row) {
        if (FOCUS_IDS.indexOf(row.id) < 0) return false;
        return row.witness && ((row.witness.vertices && row.witness.vertices.length) ||
          (row.witness.edges && row.witness.edges.length));
      });
      if (!candidates.length) { clearFocus(); return; }
      var row = pick(candidates);
      editor.setFocus({
        vertices: row.witness.vertices || [],
        edges: row.witness.edges || [],
        status: row.status,
        label: row.label,
      });
    }

    function beat() {
      if (disposed || !visible || Lab.ui.reduced()) return;
      step++;
      /* swap the graph every few beats so the composition keeps changing */
      if (step % 4 === 1 && step > 1) {
        editor.setGraph(Lab.graph.preset(pick(SHOWCASE)), { type: 'preset', reveal: true, history: false });
      } else if (Math.random() < 0.2) {
        /* occasionally re-arrange with a glide */
        editor.layout();
      }
      /* always keep a property focused so the witness glows and flows */
      focusRandom();
      schedule();
    }

    function schedule() {
      clearTimeout(timer);
      timer = 0;
      if (disposed || !visible || Lab.ui.reduced()) return;
      var delay = 2600 + Math.random() * 2200;
      timer = setTimeout(beat, delay);
    }

    function start() {
      if (Lab.ui.reduced()) {
        /* one composed, focused frame — no motion */
        focusRandom();
        return;
      }
      focusRandom();
      schedule();
    }

    function stop() {
      clearTimeout(timer);
      timer = 0;
    }

    if (typeof IntersectionObserver === 'function') {
      var io = new IntersectionObserver(function (entries) {
        var nowVisible = entries[0] ? entries[0].isIntersecting : true;
        if (nowVisible && !visible) { visible = true; schedule(); }
        else if (!nowVisible && visible) { visible = false; stop(); }
      });
      io.observe(canvas);
    }

    if (document.hidden) visible = false;
    function onVisibility() {
      if (document.hidden) { visible = false; stop(); }
      else { visible = true; schedule(); }
    }
    document.addEventListener('visibilitychange', onVisibility);

    start();

    return {
      editor: editor,
      destroy: function () {
        disposed = true;
        stop();
        document.removeEventListener('visibilitychange', onVisibility);
        if (io) io.disconnect();
        editor.destroy();
      },
    };
  }

  Lab.graphPreview = { mount: mount };

  function boot() {
    document.querySelectorAll('[data-graph-preview]').forEach(function (canvas) {
      if (canvas.dataset.previewMounted === 'true') return;
      canvas.dataset.previewMounted = 'true';
      mount(canvas, { showWeights: canvas.dataset.weights !== 'off' });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();