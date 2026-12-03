/*
 * Experiment 03 · theorems.
 *
 * The same shell as the other two toolboxes — tools on the left, the theorem
 * readout on the right, panels floating over the graph — but the tools are the
 * MAPV101 theorems, not an editor or a search. Pick a theorem, then play, step
 * or scrub through its verification: the hypothesis is checked piece by piece,
 * and the conclusion either draws itself over the graph or a counterexample is
 * highlighted.
 *
 * The graph is never edited here: vertices can be dragged, and the presets are
 * the counterexamples and confirmations the theorems need. Every step is a pure
 * function of the graph, so the picture is always one step behind the
 * mathematics and can be scrubbed in either direction.
 *
 * Composition only:
 *   Lab.registry    -> (unused here; the readout is the theorem, not a pack)
 *   Lab.ui          -> canvas stage, palette, toast
 *   Lab.graph       -> pure graph model and algorithms
 *   Lab.theorems    -> pure step generators + the step -> overlay mapping
 *   Lab.graphEditor -> reusable canvas editor + eased overlay layer
 *
 * Rendered into any [data-experiment="theorems"] mount.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  if (!Lab.graph || !Lab.ui || !Lab.graphEditor || !Lab.theorems) return;

  var THEOREMS = Lab.theorems.THEOREMS;
  var GROUPS = Lab.theorems.GROUPS;

  /* the theorem toolbox wants the whole catalogue: confirmations and
     counterexamples both come from the same preset list */
  var PRESETS = Lab.graph.presets({ tags: ['theorem'] });
  if (!PRESETS.length) PRESETS = Lab.graph.presets();

  var SPEEDS = [
    { id: 'slow', label: 'slow', delay: 1500 },
    { id: 'normal', label: 'normal', delay: 820 },
    { id: 'fast', label: 'fast', delay: 380 },
  ];

  /* numeric shortcuts, dished out in panel order (1..9) */
  var THEOREM_KEYS = {};
  (function () {
    var n = 0;
    GROUPS.forEach(function (group) {
      Object.keys(THEOREMS).forEach(function (id) {
        if (THEOREMS[id].group !== group.id) return;
        n++;
        if (n <= 9) THEOREM_KEYS[String(n)] = id;
      });
    });
  })();

  function esc(value) {
    return Lab.ui.escapeHtml(value);
  }

  function theoremButtons() {
    return GROUPS.map(function (group) {
      var rows = Object.keys(THEOREMS).filter(function (id) { return THEOREMS[id].group === group.id; });
      if (!rows.length) return '';
      var buttons = rows.map(function (id) {
        var def = THEOREMS[id];
        var key = Object.keys(THEOREM_KEYS).filter(function (k) { return THEOREM_KEYS[k] === id; })[0];
        return '<button type="button" class="exp-tool exp-tool-wide" data-theorem="' + id + '" aria-pressed="' + (id === 'handshaking') + '" title="' + esc(def.hint) + '">' +
          '<span class="exp-tool-label">' + esc(def.label) + '</span>' +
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

        /* ---- left: theorem controls ---- */
        '<aside class="exp-panel exp-panel-left" aria-label="theorem controls">' +
          '<div class="exp-panel-head">' +
            '<span class="exp-panel-title">theorems</span>' +
            '<button type="button" class="exp-collapse" data-collapse="left" aria-label="collapse theorems" title="collapse">‹</button>' +
          '</div>' +
          '<div class="exp-panel-body">' +
            theoremButtons() +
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
              '<button type="button" class="exp-tool exp-tool-wide" data-toggle="badges" aria-pressed="true"><span class="exp-tool-label">degrees</span></button>' +
              '<button type="button" class="exp-tool exp-tool-wide" data-toggle="direction" aria-pressed="false"><span class="exp-tool-label">direction</span></button>' +
            '</div>' +
            '<p class="exp-group-label">preset</p>' +
            '<button type="button" class="exp-select-full exp-preset-pick" data-preset-pick aria-label="load a preset graph"><span data-preset-label>preset</span></button>' +
          '</div>' +
        '</aside>' +

        /* ---- centre: graph ---- */
        '<div class="exp-center">' +
          '<div class="exp-stage">' +
            '<canvas data-canvas tabindex="0" aria-label="graph theorem canvas. 1 to 9 pick a theorem, space plays or pauses, shift+space steps, r resets. click a vertex to set the source."></canvas>' +
            '<div class="exp-hud">' +
              '<span data-hud-mode>handshaking</span>' +
              '<span data-hud-hint>sum the degrees</span>' +
              '<span data-hud-focus hidden></span>' +
            '</div>' +
            '<button type="button" class="exp-rail exp-rail-left" data-expand="left" aria-label="show theorem controls">theorems ›</button>' +
            '<button type="button" class="exp-rail exp-rail-right" data-expand="right" aria-label="show the theorem">‹ theorem</button>' +
          '</div>' +
        '</div>' +

        /* ---- right: the theorem readout ---- */
        '<aside class="exp-panel exp-panel-right" aria-label="the theorem">' +
          '<div class="exp-panel-head">' +
            '<button type="button" class="exp-collapse" data-collapse="right" aria-label="collapse the theorem" title="collapse">›</button>' +
            '<span class="exp-panel-title">theorem</span>' +
            '<span class="exp-head-stats"><span class="exp-stat">n <b data-stat-n>0</b></span><span class="exp-stat">m <b data-stat-m>0</b></span><span class="exp-stat">step <b data-stat-step>0</b></span></span>' +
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
    var currentPreset = 'complete';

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
      var next = id === 'empty' ? new Lab.graph.Graph() : Lab.graph.preset(id, { weighted: false });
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
    var badgesBtn = root.querySelector('[data-toggle="badges"]');
    var routeEl = root.querySelector('[data-route]');
    var routeStart = root.querySelector('[data-route-start]');
    var routeEnd = root.querySelector('[data-route-end]');

    var theorem = 'handshaking';
    var source = null;
    var target = null;
    var pickMode = 'source';
    var steps = [];
    var index = 0;
    var playing = false;
    var timer = 0;
    var speed = 'normal';
    var badgesOn = true;
    var weightsOn = false;
    var directionOn = false;
    var lastChecks = [];

    var editor = Lab.graphEditor.mount(canvas, {
      graph: Lab.graph.preset('complete', { weighted: false }),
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

    /* ---------------- readout + hud ---------------- */

    function renderReadout(step) {
      var def = THEOREMS[theorem];
      var checks = (step && step.checks) || lastChecks || [];
      var verdict = step && step.verdict;
      var rows = checks.map(function (c) {
        return '<div class="exp-prop exp-check" data-status="' + (c.status || 'info') + '">' +
          '<span class="exp-dot" data-status="' + (c.status || 'info') + '" aria-hidden="true"></span>' +
          '<span class="exp-prop-name">' + esc(c.label) + '</span>' +
          '<span class="exp-prop-value">' + esc(c.detail == null ? '' : c.detail) + '</span>' +
          '</div>';
      }).join('');
      propsEl.innerHTML =
        '<div class="exp-props-head">' +
          '<span class="exp-props-title">the theorem</span>' +
          '<span class="exp-live"><i aria-hidden="true"></i>live</span>' +
        '</div>' +
        '<div class="exp-theorem-statement">' + esc(def.statement) + '</div>' +
        '<div class="exp-props-list" role="list">' + rows + '</div>' +
        (verdict ? '<div class="exp-verdict" data-status="' + verdict + '">' + esc(verdict) + '</div>' : '');
      if (step && step.checks) lastChecks = step.checks;
    }

    function setHudFocus(text) {
      hudFocus.hidden = !text;
      hudFocus.textContent = text || '';
    }

    function renderHud() {
      var def = THEOREMS[theorem];
      hudMode.textContent = def.short;
      var step = currentStep();
      if (directionOn && !playing && index <= 0 && !picking()) {
        hudHint.textContent = 'click an edge to flip its direction';
      } else if (picking()) {
        hudHint.textContent = pickMode === 'target' ? 'click a vertex for the end' : 'click a vertex for the start';
      } else if (index <= 0 || !step) {
        hudHint.textContent = def.hint;
      } else if (index >= steps.length - 1) {
        hudHint.textContent = step.note || def.hint;
      } else {
        hudHint.textContent = (step.note || def.hint) + ' · ' + index + '/' + (steps.length - 1);
      }
      statStep.textContent = Math.max(0, index);
      playBtn.setAttribute('aria-pressed', String(playing));
      playBtn.querySelector('.exp-tool-label').textContent = playing ? 'pause' : 'play';
    }

    /* ---------------- route endpoints ---------------- */

    function needsEnd() {
      return !!(THEOREMS[theorem] && THEOREMS[theorem].endpoints);
    }

    function picking() {
      return needsEnd() && !playing && index === 0;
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

    /* ---------------- theorem state ---------------- */

    function currentStep() {
      return steps.length ? steps[Math.max(0, Math.min(index, steps.length - 1))] : null;
    }

    function overlayFor(step) {
      var overlay = Lab.theorems.overlay(step);
      if (!overlay) return null;
      if (!badgesOn) {
        Object.keys(overlay.nodes).forEach(function (id) { delete overlay.nodes[id].badge; });
        Object.keys(overlay.edges).forEach(function (id) { delete overlay.edges[id].badge; });
      }
      return overlay;
    }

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
      editor.setOverlay(picking() ? pickingOverlay() : overlayFor(currentStep()));
      renderHud();
      renderReadout(currentStep());
    }

    function rebuild(keepIndex) {
      stop();
      var graph = editor.graph();
      if (!source || !graph.vertex(source)) {
        source = graph.vertices.length ? graph.vertices[0].id : null;
      }
      ensureTarget();
      var def = THEOREMS[theorem];
      steps = source || !def.endpoints
        ? def.run(graph, source, needsEnd() ? target : undefined)
        : [];
      if (!steps.length) steps = def.run(graph, source, needsEnd() ? target : undefined);
      index = keepIndex ? Math.max(0, Math.min(index, steps.length - 1)) : 0;
      if (!steps.length) index = 0;
      lastChecks = [];
      renderRoute();
      apply();
      updateStats();
    }

    function play() {
      if (!steps.length) return;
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
      if (index >= steps.length - 1) return;
      index++;
      apply();
    }

    function reset() {
      stop();
      index = 0;
      lastChecks = [];
      apply();
    }

    function setBadges(on) {
      badgesOn = !!on;
      if (badgesBtn) badgesBtn.setAttribute('aria-pressed', String(badgesOn));
      /* re-run the overlay mapping without the badges */
      apply();
    }

    function setWeights(on) {
      weightsOn = !!on;
      editor.setShowWeights(weightsOn);
      var b = root.querySelector('[data-toggle="weights"]');
      if (b) b.setAttribute('aria-pressed', String(weightsOn));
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
      if (change.type === 'clear' || change.type === 'preset' || change.type === 'undo') source = null;
      rebuild(change.type === 'weight');
    }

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
      root.querySelectorAll('[data-theorem]').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button.getAttribute('data-theorem') === theorem));
      });
    }

    /* ---------------- toolbar ---------------- */

    root.querySelector('.exp-panel-left').addEventListener('click', function (event) {
      var theoremButton = event.target.closest('[data-theorem]');
      if (theoremButton) {
        var next = theoremButton.getAttribute('data-theorem');
        if (next !== theorem) {
          theorem = next;
          pickMode = 'source';
          onMode();
          rebuild(false);
          renderRoute();
        }
        return;
      }

      var toggle = event.target.closest('[data-toggle]');
      if (toggle) {
        var which = toggle.getAttribute('data-toggle');
        if (which === 'badges') {
          setBadges(!badgesOn);
        } else if (which === 'weights') {
          setWeights(!weightsOn);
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

    /* keyboard: 1..9 theorem, space play, arrows step, r reset */
    canvas.addEventListener('keydown', function (event) {
      if (event.ctrlKey || event.metaKey) return;
      var key = event.key;
      if (THEOREM_KEYS[key]) {
        event.preventDefault();
        var next = THEOREM_KEYS[key];
        if (next === theorem) return;
        theorem = next;
        pickMode = 'source';
        onMode();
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
      if (!event.detail || event.detail.id !== 'theorems') return;
      editor.flash();
      try { canvas.focus({ preventScroll: true }); } catch (err) { canvas.focus(); }
    });

    onMode();
    updateStats();
    currentPreset = 'complete'; setPresetLabel(currentPreset);
    source = editor.graph().vertices.length ? editor.graph().vertices[0].id : null;
    rebuild(false);
    renderRoute();

    return { editor: editor, setCollapsed: setCollapsed, play: play, stop: stop };
  }

  function boot() {
    document.querySelectorAll('[data-experiment="theorems"]').forEach(mount);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  Lab.experiments = Lab.experiments || {};
  Lab.experiments.theorems = { mount: mount };
})();