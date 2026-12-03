/*
 * Lab traversal preview — eye candy.
 *
 * Mounts the same Lab.graphEditor used by the toolbox with interaction disabled,
 * then drives a slow loop of real searches: it swaps the graph, picks an
 * algorithm at random, and steps through the run so the frontier, the visited
 * set and the growing tree light up in sequence. Purely for show.
 *
 *   Lab.traversalPreview.mount(canvas, { className: 'preview-traversal' });
 *
 * The step -> overlay mapping is shared with the toolbox (Lab.traversal.overlay),
 * so the preview can never show something the real experiment would not.
 *
 * The loop pauses when the canvas scrolls out of view and freezes (one composed
 * frame) under prefers-reduced-motion.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  if (!Lab.graph || !Lab.ui || !Lab.graphEditor || !Lab.traversal) return;

  var SHOWCASE = ['starter', 'cycle10', 'grid', 'grid4', 'binary', 'bipartite', 'petersen', 'dag', 'network', 'random12'];
  var ALGOS = ['bfs', 'dfs', 'dijkstra', 'prim', 'kruskal', 'eulerian', 'hamiltonian', 'topological', 'critical', 'maxflow', 'bipartite', 'levels'];

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function mount(canvas, options) {
    if (!canvas) throw new Error('Lab.traversalPreview.mount needs a canvas element');
    var opts = options || {};
    var visible = true;
    var timer = 0;
    var steps = [];
    var index = 0;
    var algo = 'bfs';
    var disposed = false;

    var editor = Lab.graphEditor.mount(canvas, {
      graph: Lab.graph.preset(pick(SHOWCASE), { weighted: true }),
      interactive: false,
      deletable: false,
      showWeights: opts.showWeights !== false,
    });

    function apply() {
      editor.setOverlay(Lab.traversal.overlay(steps[index], { badges: opts.badges !== false }));
    }

    function startRun() {
      var graph = editor.graph();
      if (!graph.order) { editor.setOverlay(null); steps = []; return; }
      algo = pick(ALGOS);
      var start = graph.vertices[Math.floor(Math.random() * graph.vertices.length)].id;
      /* a flow network has a designated source at the first vertex */
      if (algo === 'maxflow') start = graph.vertices[0].id;
      steps = Lab.traversal.ALGORITHMS[algo].run(graph, start);
      index = 0;
      apply();
    }

    function beat() {
      if (disposed || !visible || Lab.ui.reduced()) return;
      if (!steps.length || index >= steps.length - 1) {
        /* run finished: hold the result for a beat, then change the graph */
        if (Math.random() < 0.55) {
          editor.setGraph(Lab.graph.preset(pick(SHOWCASE), { weighted: true }), { type: 'preset', reveal: true, history: false });
        }
        startRun();
      } else {
        index++;
        apply();
      }
      schedule();
    }

    function schedule() {
      clearTimeout(timer);
      timer = 0;
      if (disposed || !visible || Lab.ui.reduced()) return;
      var base = steps.length > 10 ? 620 : 780;
      timer = setTimeout(beat, base + Math.random() * 320);
    }

    function start() {
      startRun();
      if (Lab.ui.reduced()) {
        /* one composed frame: the finished route, no motion */
        index = steps.length - 1;
        apply();
        return;
      }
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

  Lab.traversalPreview = { mount: mount };

  function boot() {
    document.querySelectorAll('[data-traversal-preview]').forEach(function (canvas) {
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