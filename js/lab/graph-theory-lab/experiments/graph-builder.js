/*
 * Experiment 01 · graph builder (the toolbox).
 *
 * A full-size graph canvas with floating panels: tools on the left, live
 * properties on the right. The panels overlay the graph and can be closed, so
 * opening one never resizes or moves the drawing. The layout adapts from
 * QHD/widescreen down to mobile.
 *
 * Composition only:
 *   Lab.registry    -> evaluates graph properties
 *   Lab.ui          -> canvas stage, property panel, palette, toast
 *   Lab.graph       -> pure graph model and algorithms
 *   Lab.graphEditor -> reusable canvas editor (grid snap, non-interactive mode)
 *
 * Rendered into any [data-experiment="graph-builder"] mount.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  if (!Lab.graph || !Lab.ui || !Lab.registry || !Lab.graphEditor) return;

  /* the builder is about structure, so it gets the small graphs and leaves the
     big ones and the directed networks to the traversal toolbox */
  var PRESETS = Lab.graph.presets({ tags: ['basic'] });

  var MODES = [
    { id: 'select', label: 'select', key: 'v', hint: 'drag · click · dbl-click weight' },
    { id: 'add', label: 'vertex', key: 'a', hint: 'click to add a vertex' },
    { id: 'connect', label: 'connect', key: 'c', hint: 'click two vertices' },
    { id: 'delete', label: 'delete', key: 'd', hint: 'click to remove' },
  ];

  var MODE_HINT = {};
  MODES.forEach(function (mode) { MODE_HINT[mode.id] = mode.hint; });

  function esc(value) {
    return Lab.ui.escapeHtml(value);
  }

  function shell() {
    var modeButtons = MODES.map(function (mode) {
      return '<button type="button" class="exp-tool exp-tool-wide" data-mode="' + mode.id + '" aria-pressed="' + (mode.id === 'select') + '" title="' + esc(mode.hint) + '">' +
        '<span class="exp-tool-label">' + esc(mode.label) + '</span><kbd>' + mode.key + '</kbd></button>';
    }).join('');

    var options = PRESETS.map(function (preset) {
      return '<option value="' + preset.id + '">' + esc(preset.label) + '</option>';
    }).join('');

    return '' +
      '<div class="exp-workbench" data-collapsed-left="false" data-collapsed-right="false">' +

        /* ---- left: tools ---- */
        '<aside class="exp-panel exp-panel-left" aria-label="tools">' +
          '<div class="exp-panel-head">' +
            '<span class="exp-panel-title">tools</span>' +
            '<button type="button" class="exp-collapse" data-collapse="left" aria-label="collapse tools" title="collapse">‹</button>' +
          '</div>' +
          '<div class="exp-panel-body">' +
            '<p class="exp-group-label">mode</p>' +
            '<div class="exp-tools-col">' + modeButtons + '</div>' +
            '<p class="exp-group-label">edit</p>' +
            '<div class="exp-tools-col">' +
              '<button type="button" class="exp-tool exp-tool-wide" data-action="undo"><span class="exp-tool-label">undo</span><kbd>⌃z</kbd></button>' +
              '<button type="button" class="exp-tool exp-tool-wide" data-action="layout"><span class="exp-tool-label">layout</span></button>' +
              '<button type="button" class="exp-tool exp-tool-wide" data-action="clear"><span class="exp-tool-label">clear</span></button>' +
            '</div>' +
            '<p class="exp-group-label">view</p>' +
            '<div class="exp-tools-col">' +
              '<button type="button" class="exp-tool exp-tool-wide" data-toggle="grid" aria-pressed="false"><span class="exp-tool-label">grid snap</span></button>' +
              '<button type="button" class="exp-tool exp-tool-wide" data-toggle="weights" aria-pressed="false"><span class="exp-tool-label">weights</span></button>' +
              '<button type="button" class="exp-tool exp-tool-wide" data-toggle="badges" aria-pressed="false"><span class="exp-tool-label">badges</span></button>' +
              '<button type="button" class="exp-tool exp-tool-wide" data-toggle="direction" aria-pressed="false"><span class="exp-tool-label">direction</span></button>' +
            '</div>' +
            '<p class="exp-group-label">preset</p>' +
            '<button type="button" class="exp-select-full exp-preset-pick" data-preset-pick aria-label="load a preset graph"><span data-preset-label>preset</span></button>' +
          '</div>' +
        '</aside>' +

        /* ---- centre: graph (fills the workbench, panels float over it) ---- */
        '<div class="exp-center">' +
          '<div class="exp-stage">' +
            '<canvas data-canvas tabindex="0" aria-label="graph toolbox canvas. v select, a vertex, c connect, d delete, g grid, ctrl+z undo."></canvas>' +
            '<div class="exp-hud">' +
              '<span data-hud-mode>select</span>' +
              '<span data-hud-hint>' + esc(MODE_HINT.select) + '</span>' +
              '<span data-hud-focus hidden></span>' +
            '</div>' +
            '<button type="button" class="exp-rail exp-rail-left" data-expand="left" aria-label="show tools">tools ›</button>' +
            '<button type="button" class="exp-rail exp-rail-right" data-expand="right" aria-label="show properties">‹ properties</button>' +
          '</div>' +
        '</div>' +

        /* ---- right: properties (the legend) ---- */
        '<aside class="exp-panel exp-panel-right" aria-label="properties">' +
          '<div class="exp-panel-head">' +
            '<button type="button" class="exp-collapse" data-collapse="right" aria-label="collapse properties" title="collapse">›</button>' +
            '<span class="exp-panel-title">properties</span>' +
            '<span class="exp-head-stats"><span class="exp-stat">n <b data-stat-n>0</b></span><span class="exp-stat">m <b data-stat-m>0</b></span><span class="exp-live"><i aria-hidden="true"></i>live</span></span>' +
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
      var next = id === 'empty' ? new Lab.graph.Graph() : Lab.graph.preset(id);
      editor.setGraph(next, { type: 'preset', label: id });
    }

    function openPresetPicker() {
      if (!Lab.presetPicker) return;
      Lab.presetPicker.open({ current: currentPreset, onSelect: function (id) { loadPreset(id); } });
    }
    var statN = root.querySelector('[data-stat-n]');
    var statM = root.querySelector('[data-stat-m]');
    var hudMode = root.querySelector('[data-hud-mode]');
    var hudHint = root.querySelector('[data-hud-hint]');
    var hudFocus = root.querySelector('[data-hud-focus]');

    var registry = Lab.registry.create(Lab.graphProperties ? Lab.graphProperties.all() : []);
    var lastResults = [];
    var weightsOn = false;
    var degreesOn = false;
    var gridOn = false;
    var directionOn = false;

    var panel = Lab.ui.propertyPanel(propsEl, {
      onFocus: function (id) { applyFocus(id, false); },
    });

    var editor = Lab.graphEditor.mount(canvas, {
      graph: Lab.graph.preset('starter'),
      onChange: onGraphChange,
      onSelect: function () { renderHud(); },
      onMode: onMode,
      onNotice: function (text) { Lab.ui.toast(text); },
    });

    /* ---------------- panels collapse ---------------- */

    function setCollapsed(side, collapsed) {
      /* In drawer mode only one panel may be open at a time, so opening a
         side always closes the other. */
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

    /* start closed on narrow screens so the graph is all you see */
    if (isDrawerMode()) {
      setCollapsed('left', true);
      setCollapsed('right', true);
    }

    /* never leave both drawers open after a resize */
    window.addEventListener('resize', function () {
      if (!isDrawerMode()) return;
      if (workbench.getAttribute('data-collapsed-left') !== 'true' &&
          workbench.getAttribute('data-collapsed-right') !== 'true') {
        setCollapsed('right', true);
      }
    });

    /* ---------------- focus + hud ---------------- */

    function applyFocus(id, quiet) {
      if (!id) { editor.setFocus(null); setHudFocus(''); return; }
      var result = lastResults.find(function (row) { return row.id === id; });
      if (!result) { editor.setFocus(null); setHudFocus(''); return; }
      var witness = result.witness;
      if (witness && ((witness.vertices && witness.vertices.length) || (witness.edges && witness.edges.length))) {
        editor.setFocus({ vertices: witness.vertices || [], edges: witness.edges || [], status: result.status, label: result.label });
        setHudFocus('focus · ' + result.label + ' · ' + result.status);
      } else {
        editor.setFocus(null);
        setHudFocus('focus · ' + result.label + ' · no witness');
      }
    }

    function setHudFocus(text) {
      hudFocus.hidden = !text;
      hudFocus.textContent = text || '';
    }

    function setDirection(on) {
      directionOn = !!on;
      editor.setDirectionMode(directionOn);
      var b = root.querySelector('[data-toggle="direction"]');
      if (b) b.setAttribute('aria-pressed', String(directionOn));
      renderHud();
    }

    function renderHud() {
      hudMode.textContent = editor.getMode();
      hudHint.textContent = directionOn ? 'click an edge to flip its direction' : (MODE_HINT[editor.getMode()] || '');
    }

    /* ---------------- graph change ---------------- */

    function updateStats() {
      var graph = editor.graph();
      statN.textContent = graph.order;
      statM.textContent = graph.size;
    }

    function onGraphChange(graph, change) {
      updateStats();
      if (change.type === 'preset') { currentPreset = change.label || ''; setPresetLabel(currentPreset); }
      var focused = panel.getFocus();
      lastResults = registry.evaluate(editor.graph(), {});
      panel.update(lastResults, focused);
      applyFocus(focused, true);
      renderHud();
    }

    function onMode() {
      root.querySelectorAll('[data-mode]').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button.getAttribute('data-mode') === editor.getMode()));
      });
      renderHud();
    }

    /* ---------------- toolbar ---------------- */

    root.querySelector('.exp-panel-left').addEventListener('click', function (event) {
      var modeButton = event.target.closest('[data-mode]');
      if (modeButton) { editor.setMode(modeButton.getAttribute('data-mode')); return; }

      var toggle = event.target.closest('[data-toggle]');
      if (toggle) {
        var which = toggle.getAttribute('data-toggle');
        if (which === 'grid') {
          gridOn = !gridOn;
          editor.setGrid(gridOn);
          toggle.setAttribute('aria-pressed', String(gridOn));
        } else if (which === 'weights') {
          weightsOn = !weightsOn;
          editor.setShowWeights(weightsOn);
          toggle.setAttribute('aria-pressed', String(weightsOn));
        } else if (which === 'badges') {
          degreesOn = !degreesOn;
          editor.setShowDegrees(degreesOn);
          toggle.setAttribute('aria-pressed', String(degreesOn));
        } else if (which === 'direction') {
          setDirection(!directionOn);
        }
        return;
      }

      var action = event.target.closest('[data-action]');
      if (!action) return;
      switch (action.getAttribute('data-action')) {
        case 'undo': editor.undo(); break;
        case 'layout': editor.layout(); break;
        case 'clear': editor.clear(); break;
        default: break;
      }
    });

    presetEl.addEventListener('click', function () { openPresetPicker(); });

    /* keyboard: g toggles grid */
    canvas.addEventListener('keydown', function (event) {
      if (event.key.toLowerCase() === 'g' && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        gridOn = !gridOn;
        editor.setGrid(gridOn);
        var t = root.querySelector('[data-toggle="grid"]');
        if (t) t.setAttribute('aria-pressed', String(gridOn));
      }
    });

    /* ---------------- boot ---------------- */

    document.addEventListener('lab:experiment-open', function (event) {
      if (!event.detail || event.detail.id !== 'graph-builder') return;
      editor.flash();
      try { canvas.focus({ preventScroll: true }); } catch (err) { canvas.focus(); }
    });

    onMode();
    updateStats();
    currentPreset = 'starter'; setPresetLabel(currentPreset);
    lastResults = registry.evaluate(editor.graph(), {});
    panel.update(lastResults, null);

    return { editor: editor, panel: panel, setCollapsed: setCollapsed };
  }

  function boot() {
    document.querySelectorAll('[data-experiment="graph-builder"]').forEach(mount);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  Lab.experiments = Lab.experiments || {};
  Lab.experiments.graphBuilder = { mount: mount };
})();