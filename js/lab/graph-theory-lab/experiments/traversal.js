/*
 * Experiment 02 · traversal.
 *
 * The same shell as the graph builder — tools on the left, live properties on
 * the right, panels floating over the graph — but the tools are the MAPV101
 * graph processes, not an editor. Pick a search, choose a source vertex, then
 * play, step or scrub through the run.
 *
 * The graph is never edited here: vertices can be dragged, and clicking one
 * makes it the source. Everything else is a pure function of the graph, so the
 * animation is always one step behind the mathematics and never ahead of it.
 *
 * Composition only:
 *   Lab.registry    -> evaluates graph properties
 *   Lab.ui          -> canvas stage, property panel, palette, toast
 *   Lab.graph       -> pure graph model and algorithms
 *   Lab.traversal   -> pure step generators + the step -> overlay mapping
 *   Lab.graphEditor -> reusable canvas editor + eased overlay layer
 *
 * Rendered into any [data-experiment="traversal"] mount.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  if (!Lab.graph || !Lab.ui || !Lab.registry || !Lab.graphEditor || !Lab.traversal) return;

  var ALGOS = Lab.traversal.ALGORITHMS;
  var GROUPS = Lab.traversal.GROUPS;

  /* the traversal toolbox is often better served by bigger graphs, and it is
     the only place the directed networks make sense */
  var PRESETS = Lab.graph.presets();

  var SPEEDS = [
    { id: 'slow', label: 'slow', delay: 1500 },
    { id: 'normal', label: 'normal', delay: 820 },
    { id: 'fast', label: 'fast', delay: 380 },
  ];

  /* numeric shortcuts, dished out in panel order (1..9) */
  var ALGO_KEYS = {};
  (function () {
    var n = 0;
    GROUPS.forEach(function (group) {
      Object.keys(ALGOS).forEach(function (id) {
        if (ALGOS[id].group !== group.id) return;
        n++;
        if (n <= 9) ALGO_KEYS[String(n)] = id;
      });
    });
  })();

  function esc(value) {
    return Lab.ui.escapeHtml(value);
  }

  function algoButtons() {
    return GROUPS.map(function (group) {
      var rows = Object.keys(ALGOS).filter(function (id) { return ALGOS[id].group === group.id; });
      if (!rows.length) return '';
      var buttons = rows.map(function (id) {
        var algo = ALGOS[id];
        var key = Object.keys(ALGO_KEYS).filter(function (k) { return ALGO_KEYS[k] === id; })[0];
        return '<button type="button" class="exp-tool exp-tool-wide" data-algo="' + id + '" aria-pressed="' + (id === 'bfs') + '" title="' + esc(algo.hint) + '">' +
          '<span class="exp-tool-label">' + esc(algo.label) + '</span>' +
          (key ? '<kbd>' + key + '</kbd>' : '') +
          '</button>';
      }).join('');
      return '<p class="exp-group-label">' + esc(group.label) + '</p>' +
        '<div class="exp-tools-col">' + buttons + '</div>';
    }).join('');
  }

  function shell() {
    var speedOptions = SPEEDS.map(function (speed) {
      return '<option value="' + speed.id + '"' + (speed.id === 'normal' ? ' selected' : '') + '>' + esc(speed.label) + '</option>';
    }).join('');

    var options = PRESETS.map(function (preset) {
      return '<option value="' + preset.id + '">' + esc(preset.label) + '</option>';
    }).join('');

    return '' +
      '<div class="exp-workbench" data-hud="always" data-collapsed-left="false" data-collapsed-right="false">' +

        /* ---- left: search controls ---- */
        '<aside class="exp-panel exp-panel-left" aria-label="search controls">' +
          '<div class="exp-panel-head">' +
            '<span class="exp-panel-title">search</span>' +
            '<button type="button" class="exp-collapse" data-collapse="left" aria-label="collapse search" title="collapse">‹</button>' +
          '</div>' +
          '<div class="exp-panel-body">' +
            algoButtons() +
            '<p class="exp-group-label">playback</p>' +
            '<div class="exp-tools-col">' +
              '<button type="button" class="exp-tool exp-tool-wide" data-action="play" aria-pressed="false"><span class="exp-tool-label">play</span><kbd>␣</kbd></button>' +
              '<button type="button" class="exp-tool exp-tool-wide" data-action="step"><span class="exp-tool-label">step</span><kbd>⇧␣</kbd></button>' +
              '<button type="button" class="exp-tool exp-tool-wide" data-action="reset"><span class="exp-tool-label">reset</span><kbd>r</kbd></button>' +
            '</div>' +
            '<p class="exp-group-label">speed</p>' +
            '<select class="exp-select-full" data-speed aria-label="playback speed">' + speedOptions + '</select>' +
            '<p class="exp-group-label">view</p>' +
            '<div class="exp-tools-col">' +
              '<button type="button" class="exp-tool exp-tool-wide" data-toggle="weights" aria-pressed="false"><span class="exp-tool-label">weights</span></button>' +
              '<button type="button" class="exp-tool exp-tool-wide" data-toggle="badges" aria-pressed="true"><span class="exp-tool-label">badges</span></button>' +
              '<button type="button" class="exp-tool exp-tool-wide" data-toggle="direction" aria-pressed="false"><span class="exp-tool-label">direction</span></button>' +
            '</div>' +
            '<p class="exp-group-label">preset</p>' +
            '<button type="button" class="exp-select-full exp-preset-pick" data-preset-pick aria-label="load a preset graph"><span data-preset-label>preset</span></button>' +
          '</div>' +
        '</aside>' +

        /* ---- centre: graph ---- */
        '<div class="exp-center">' +
          '<div class="exp-stage">' +
            '<canvas data-canvas tabindex="0" aria-label="graph traversal canvas. 1 to 9 pick an algorithm, space plays or pauses, shift+space steps, r resets. click a vertex to make it the source."></canvas>' +
            '<div class="exp-hud">' +
              '<span data-hud-mode>breadth first</span>' +
              '<span data-hud-hint>click a vertex to set the source</span>' +
              '<span data-hud-focus hidden></span>' +
            '</div>' +
            '<button type="button" class="exp-rail exp-rail-left" data-expand="left" aria-label="show search controls">search ›</button>' +
            '<button type="button" class="exp-rail exp-rail-right" data-expand="right" aria-label="show properties">‹ properties</button>' +
          '</div>' +
        '</div>' +

        /* ---- right: properties (the legend) ---- */
        '<aside class="exp-panel exp-panel-right" aria-label="properties">' +
          '<div class="exp-panel-head">' +
            '<button type="button" class="exp-collapse" data-collapse="right" aria-label="collapse properties" title="collapse">›</button>' +
            '<span class="exp-panel-title">properties</span>' +
            '<span class="exp-head-stats"><span class="exp-stat">n <b data-stat-n>0</b></span><span class="exp-stat">m <b data-stat-m>0</b></span><span class="exp-stat">step <b data-stat-step>0</b></span><span class="exp-live"><i aria-hidden="true"></i>live</span></span>' +
          '</div>' +
          '<div class="exp-route" data-route hidden>' +
            '<span class="exp-route-label">route</span>' +
            '<span class="exp-route-end"><i class="exp-route-dot exp-route-dot-start" aria-hidden="true"></i><b data-route-start>—</b></span>' +
            '<span class="exp-route-arrow" aria-hidden="true">→</span>' +
            '<span class="exp-route-end"><i class="exp-route-dot exp-route-dot-end" aria-hidden="true"></i><b data-route-end>—</b></span>' +
          '</div>' +
          '<div class="exp-panel-body exp-panel-body-flush"><div class="exp-props" data-props></div></div>' +
        '</aside>' +

      '</div>';
  }

  function mount(root) {
    if (!root || root.dataset.mounted === 'true') return;
    root.dataset.mounted = 'true';
    root.innerHTML = shell();

    var workbench = root.querySelector('.exp-workbench');
    var canvas = root.querySelector('[data-canvas]');
    var propsEl = root.querySelector('[data-props]');
    var presetEl = root.querySelector('[data-preset-pick]');
    var currentPreset = 'starter';

    function setPresetLabel(id) {
      var p = null;
      for (var i = 0; i < Lab.graph.PRESET_CATALOG.length; i++) {
        if (Lab.graph.PRESET_CATALOG[i].id === id) { p = Lab.graph.PRESET_CATALOG[i]; break; }
      }
      var lbl = root.querySelector('[data-preset-label]');
      if (lbl) lbl.textContent = p ? p.label : 'preset';
    }

    function loadPreset(id) {
      if (!id) return;
      var next = id === 'empty' ? new Lab.graph.Graph() : Lab.graph.preset(id, { weighted: true });
      source = null;
      editor.setGraph(next, { type: 'preset', label: id });
    }

    function openPresetPicker() {
      if (!Lab.presetPicker) return;
      Lab.presetPicker.open({ current: currentPreset, onSelect: function (id) { loadPreset(id); } });
    }
    var speedEl = root.querySelector('[data-speed]');
    var statN = root.querySelector('[data-stat-n]');
    var statM = root.querySelector('[data-stat-m]');
    var statStep = root.querySelector('[data-stat-step]');
    var hudMode = root.querySelector('[data-hud-mode]');
    var hudHint = root.querySelector('[data-hud-hint]');
    var hudFocus = root.querySelector('[data-hud-focus]');
    var playBtn = root.querySelector('[data-action="play"]');
    var weightsBtn = root.querySelector('[data-toggle="weights"]');
    var routeEl = root.querySelector('[data-route]');
    var routeStart = root.querySelector('[data-route-start]');
    var routeEnd = root.querySelector('[data-route-end]');

    var registry = Lab.registry.create(Lab.graphProperties ? Lab.graphProperties.all() : []);
    var lastResults = [];

    var algo = 'bfs';
    var source = null;
    var target = null;
    var pickMode = 'source';
    var steps = [];
    var index = 0;
    var playing = false;
    var timer = 0;
    var speed = 'normal';
    var weightsOn = false;
    var badgesOn = true;
    var directionOn = false;
    var focusedColours = null;
    var focusedConflict = false;

    var panel = Lab.ui.propertyPanel(propsEl, {
      onFocus: function (id) { applyFocus(id, false); },
    });

    var editor = Lab.graphEditor.mount(canvas, {
      graph: Lab.graph.preset('starter', { weighted: true }),
      deletable: false,
      onChange: onGraphChange,
      onSelect: function () { renderHud(); },
      onPick: onPickVertex,
      onNotice: function (text) { Lab.ui.toast(text); },
    });

    /* ---------------- panels collapse ---------------- */

    function setCollapsed(side, collapsed) {
      if (!collapsed && isDrawerMode()) {
        var other = side === 'left' ? 'right' : 'left';
        workbench.setAttribute('data-collapsed-' + other, 'true');
        var otherBtn = root.querySelector('[data-collapse="' + other + '"]');
        if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
      }
      workbench.setAttribute('data-collapsed-' + side, String(collapsed));
      var btn = root.querySelector('[data-collapse="' + side + '"]');
      if (btn) btn.setAttribute('aria-expanded', String(!collapsed));
    }

    function isDrawerMode() {
      return !!(window.matchMedia && window.matchMedia('(max-width: 71.99rem)').matches);
    }

    root.querySelectorAll('[data-collapse]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var side = btn.getAttribute('data-collapse');
        setCollapsed(side, workbench.getAttribute('data-collapsed-' + side) !== 'true');
      });
    });
    root.querySelectorAll('[data-expand]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setCollapsed(btn.getAttribute('data-expand'), false);
      });
    });

    if (isDrawerMode()) {
      setCollapsed('left', true);
      setCollapsed('right', true);
    }

    window.addEventListener('resize', function () {
      if (!isDrawerMode()) return;
      if (workbench.getAttribute('data-collapsed-left') !== 'true' &&
          workbench.getAttribute('data-collapsed-right') !== 'true') {
        setCollapsed('right', true);
      }
    });

    /* ---------------- focus + hud ---------------- */

    function applyFocus(id, quiet) {
      var result = id ? lastResults.find(function (row) { return row.id === id; }) : null;
      var meta = result && result.meta ? result.meta : null;
      var colours = meta && meta.colours ? meta.colours : null;
      var conflict = !!(meta && meta.conflict);

      /* a property that groups the vertices (bipartite sides, chromatic
         classes, components) takes the stage over as a colouring; a conflict
         takes it over in red */
      if (conflict || colours) {
        focusedConflict = conflict;
        focusedColours = colours;
        editor.setFocus(null);
        setHudFocus(conflict
          ? 'conflict · ' + result.label + ' · ' + (result.value || '')
          : 'colour · ' + result.label + ' · ' + (result.value || ''));
        apply();
        return;
      }

      focusedConflict = false;
      focusedColours = null;
      if (!result) { editor.setFocus(null); setHudFocus(''); apply(); return; }
      var w = result.witness;
      if (w && ((w.vertices && w.vertices.length) || (w.edges && w.edges.length))) {
        editor.setFocus({ vertices: w.vertices || [], edges: w.edges || [], status: result.status, label: result.label });
        setHudFocus('focus · ' + result.label + ' · ' + result.status);
      } else {
        editor.setFocus(null);
        setHudFocus('focus · ' + result.label + ' · no witness');
      }
      apply();
    }

    function setHudFocus(text) {
      hudFocus.hidden = !text;
      hudFocus.textContent = text || '';
    }

    function renderHud() {
      var algoDef = ALGOS[algo];
      hudMode.textContent = algoDef.short;
      if (directionOn && !playing && index <= 0 && !picking()) {
        hudHint.textContent = 'click an edge to flip its direction';
      } else if (picking()) {
        hudHint.textContent = pickMode === 'target'
          ? 'click a vertex for the end'
          : 'click a vertex for the start';
      } else if (index <= 0) {
        hudHint.textContent = algoDef.hint;
      } else if (index >= steps.length - 1) {
        hudHint.textContent = steps[index] ? steps[index].note : algoDef.hint;
      } else {
        hudHint.textContent = (steps[index] ? steps[index].note : algoDef.hint) + ' · ' + index + '/' + (steps.length - 1);
      }
      statStep.textContent = Math.max(0, index);
      playBtn.setAttribute('aria-pressed', String(playing));
      playBtn.querySelector('.exp-tool-label').textContent = playing ? 'pause' : 'play';
    }

    /* ---------------- route endpoints ---------------- */

    function needsEnd() {
      return !!(ALGOS[algo] && ALGOS[algo].endpoints);
    }

    /* while the run has not started, an endpoints process shows the two ends
       in their own colours so the user can see what will be routed */
    function picking() {
      return needsEnd() && !playing && index === 0 && !focusedColours && !focusedConflict;
    }

    function ensureTarget() {
      var graph = editor.graph();
      if (!graph.order) { target = null; return; }
      if (!target || !graph.vertex(target) || target === source) {
        var last = graph.vertices[graph.vertices.length - 1];
        target = last.id === source && graph.order > 1
          ? graph.vertices[graph.vertices.length - 2].id
          : last.id;
      }
    }

    function renderRoute() {
      if (!needsEnd()) { routeEl.hidden = true; return; }
      routeEl.hidden = false;
      var graph = editor.graph();
      routeStart.textContent = source && graph.vertex(source) ? graph.vertex(source).label : '—';
      routeEnd.textContent = target && graph.vertex(target) ? graph.vertex(target).label : '—';
    }

    /* ---------------- traversal state ---------------- */

    function currentStep() {
      return steps.length ? steps[Math.max(0, Math.min(index, steps.length - 1))] : null;
    }

    function overlayFor(step) {
      return Lab.traversal.overlay(step, { badges: badgesOn, graph: editor.graph() });
    }

    /* group the vertices by the property's colour classes */
    function colourOverlay(classes) {
      var ids = Object.keys(classes || {});
      var k = 1;
      ids.forEach(function (id) {
        var c = Number(classes[id]) || 0;
        if (c + 1 > k) k = c + 1;
      });
      var palette = Lab.ui.classColours(k);
      var nodes = {};
      ids.forEach(function (id) {
        var c = Number(classes[id]) || 0;
        nodes[id] = { tone: 'class', classIndex: c, colour: palette[c % palette.length], badge: String(c) };
      });
      return { nodes: nodes, edges: {}, dim: false, ambient: false };
    }

    /* the whole graph in red: the property found a conflict */
    function conflictOverlay() {
      var graph = editor.graph();
      var nodes = {};
      var edges = {};
      graph.vertices.forEach(function (v) { nodes[v.id] = { tone: 'conflict' }; });
      graph.edges.forEach(function (e) { edges[e.id] = { tone: 'skip' }; });
      return { nodes: nodes, edges: edges, dim: false, ambient: false };
    }

    /* the two ends, coloured apart, before the run starts */
    function pickingOverlay() {
      var graph = editor.graph();
      var palette = Lab.ui.classColours(2);
      var nodes = {};
      if (source && graph.vertex(source)) nodes[source] = { tone: 'class', classIndex: 0, colour: palette[0], badge: 'start' };
      if (needsEnd() && target && graph.vertex(target) && target !== source) {
        nodes[target] = { tone: 'class', classIndex: 1, colour: palette[1], badge: 'end' };
      }
      return { nodes: nodes, edges: {}, dim: true, ambient: false };
    }

    function apply() {
      if (focusedConflict) {
        editor.setOverlay(conflictOverlay());
        renderHud();
        return;
      }
      if (focusedColours) {
        editor.setOverlay(colourOverlay(focusedColours));
        renderHud();
        return;
      }
      editor.setOverlay(picking() ? pickingOverlay() : overlayFor(currentStep()));
      renderHud();
    }

    function rebuild(keepIndex) {
      stop();
      var graph = editor.graph();
      if (!source || !graph.vertex(source)) {
        source = graph.vertices.length ? graph.vertices[0].id : null;
      }
      ensureTarget();
      steps = source ? ALGOS[algo].run(graph, source, needsEnd() ? target : undefined) : [];
      index = keepIndex ? Math.max(0, Math.min(index, steps.length - 1)) : 0;
      if (!steps.length) index = 0;
      renderRoute();
      apply();
      updateStats();
    }

    /* a colouring is an inspection, not a run: starting playback hands the
       stage back to the algorithm */
    function clearColourFocus() {
      if (!focusedColours && !focusedConflict) return;
      focusedColours = null;
      focusedConflict = false;
      panel.focus(null);
      editor.setFocus(null);
      setHudFocus('');
    }

    function play() {
      if (!steps.length) return;
      clearColourFocus();
      if (index >= steps.length - 1) index = 0;
      playing = true;
      apply();
      schedule();
    }

    function schedule() {
      clearTimeout(timer);
      timer = 0;
      if (!playing) return;
      var delay = (SPEEDS.filter(function (s) { return s.id === speed; })[0] || SPEEDS[1]).delay;
      timer = setTimeout(function () {
        if (!playing) return;
        if (index >= steps.length - 1) { stop(); apply(); return; }
        index++;
        apply();
        if (index >= steps.length - 1) { stop(); apply(); return; }
        schedule();
      }, delay);
    }

    function stop() {
      playing = false;
      clearTimeout(timer);
      timer = 0;
      renderHud();
    }

    function stepOnce() {
      stop();
      if (!steps.length) return;
      clearColourFocus();
      if (index >= steps.length - 1) return;
      index++;
      apply();
    }

    function reset() {
      stop();
      index = 0;
      apply();
    }

    function setWeights(on) {
      weightsOn = !!on;
      editor.setShowWeights(weightsOn);
      if (weightsBtn) weightsBtn.setAttribute('aria-pressed', String(weightsOn));
    }

    function setDirection(on) {
      directionOn = !!on;
      editor.setDirectionMode(directionOn);
      var b = root.querySelector('[data-toggle="direction"]');
      if (b) b.setAttribute('aria-pressed', String(directionOn));
      rebuild(false);
      renderRoute();
      renderHud();
    }

    function updateStats() {
      var graph = editor.graph();
      statN.textContent = graph.order;
      statM.textContent = graph.size;
      statStep.textContent = Math.max(0, index);
    }

    /* ---------------- graph change ---------------- */

    function onGraphChange(graph, change) {
      if (change.type === 'move') { updateStats(); renderHud(); return; }
      if (change.type === 'preset') { currentPreset = change.label || ''; setPresetLabel(currentPreset); }
      var focused = panel.getFocus();
      lastResults = registry.evaluate(editor.graph(), {});
      panel.update(lastResults, focused);
      applyFocus(focused, true);
      updateStats();
      if (change.type === 'clear' || change.type === 'preset' || change.type === 'undo') {
        source = null;
      }
      rebuild(change.type === 'weight');
    }

    /* clicking a vertex sets the start, then the end, then starts over */
    function onPickVertex(id) {
      if (!id || id === source) {
        if (id && id === source && needsEnd() && pickMode === 'target') {
          pickMode = 'source';
          renderHud();
        }
        return;
      }
      if (needsEnd() && pickMode === 'target') {
        target = id;
        pickMode = 'source';
      } else {
        source = id;
        target = null;
        pickMode = needsEnd() ? 'target' : 'source';
      }
      rebuild(false);
      renderRoute();
      renderHud();
    }

    function onMode() {
      root.querySelectorAll('[data-algo]').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button.getAttribute('data-algo') === algo));
      });
    }

    /* ---------------- toolbar ---------------- */

    root.querySelector('.exp-panel-left').addEventListener('click', function (event) {
      var algoButton = event.target.closest('[data-algo]');
      if (algoButton) {
        var next = algoButton.getAttribute('data-algo');
        if (next !== algo) {
          algo = next;
          pickMode = 'source';
          onMode();
          /* a weighted process is unreadable without its weights */
          if (ALGOS[algo].weighted && !weightsOn) setWeights(true);
          rebuild(false);
          renderRoute();
        }
        return;
      }

      var toggle = event.target.closest('[data-toggle]');
      if (toggle) {
        var which = toggle.getAttribute('data-toggle');
        if (which === 'weights') {
          setWeights(!weightsOn);
        } else if (which === 'badges') {
          badgesOn = !badgesOn;
          toggle.setAttribute('aria-pressed', String(badgesOn));
          apply();
        } else if (which === 'direction') {
          setDirection(!directionOn);
        }
        return;
      }

      var action = event.target.closest('[data-action]');
      if (!action) return;
      switch (action.getAttribute('data-action')) {
        case 'play': playing ? stop() : play(); break;
        case 'step': stepOnce(); break;
        case 'reset': reset(); break;
        default: break;
      }
    });

    presetEl.addEventListener('click', function () { openPresetPicker(); });

    speedEl.addEventListener('change', function () {
      speed = speedEl.value;
      if (playing) schedule();
    });

    /* keyboard: 1..9 algorithm, space play, arrows step, r reset */
    canvas.addEventListener('keydown', function (event) {
      if (event.ctrlKey || event.metaKey) return;
      var key = event.key;
      if (ALGO_KEYS[key]) {
        event.preventDefault();
        var next = ALGO_KEYS[key];
        if (next === algo) return;
        algo = next;
        pickMode = 'source';
        onMode();
        if (ALGOS[algo].weighted && !weightsOn) setWeights(true);
        rebuild(false);
        renderRoute();
        return;
      }
      var playback = Lab.ui.playbackAction(event);
      if (playback === 'play') {
        event.preventDefault();
        playing ? stop() : play();
      } else if (playback === 'step') {
        event.preventDefault();
        stepOnce();
      } else if (playback === 'back') {
        event.preventDefault();
        stop();
        if (index > 0) { index--; apply(); }
      } else if (key.toLowerCase() === 'r') {
        event.preventDefault();
        reset();
      }
    });

    /* ---------------- boot ---------------- */

    document.addEventListener('lab:experiment-open', function (event) {
      if (!event.detail || event.detail.id !== 'traversal') return;
      editor.flash();
      try { canvas.focus({ preventScroll: true }); } catch (err) { canvas.focus(); }
    });

    onMode();
    updateStats();
    currentPreset = 'starter'; setPresetLabel(currentPreset);
    source = editor.graph().vertices.length ? editor.graph().vertices[0].id : null;
    lastResults = registry.evaluate(editor.graph(), {});
    panel.update(lastResults, null);
    rebuild(false);
    renderRoute();

    return { editor: editor, panel: panel, setCollapsed: setCollapsed, play: play, stop: stop };
  }

  function boot() {
    document.querySelectorAll('[data-experiment="traversal"]').forEach(mount);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  Lab.experiments = Lab.experiments || {};
  Lab.experiments.traversal = { mount: mount };
})();