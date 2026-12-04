/*
 * Experiment 03 · data structures.  (dual-list model)
 *
 * A list kept two ways at once, drawn as two towers side by side: the array
 * list (insertion order) on the left and the sorted index list on the right.
 * Pick an operation, set the operand, then play, step or scrub:
 *
 *   list  : add (push to the array, then insert into the sorted index),
 *           remove (unlink from both towers)
 *   index : find (binary search the index, then slide the value out of BOTH
 *           towers), find min, find max, sort (sort the index list — the
 *           object list is never reordered)
 *
 * A returned element slides horizontally out of its tower and is highlighted.
 * The source window(s) sit at the bottom corners — one on the left, one on the
 * right — and show only the relevant function(s) for the operation (add/remove
 * show the array function and the index function).
 *
 * Composition only:
 *   Lab.registry, Lab.ui, Lab.sorting (makeArray),
 *   Lab.dataStructures, Lab.dataStructuresCode, Lab.dataStructuresProperties,
 *   Lab.towerEditor
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  if (!Lab.dataStructures || !Lab.sorting || !Lab.ui || !Lab.registry || !Lab.towerEditor || !Lab.dataStructuresProperties || !Lab.dataStructuresCode) return;

  var DS = Lab.dataStructures;
  var CODES = Lab.dataStructuresCode;
  var OPS = DS.OPERATIONS;
  var ORDER = DS.ORDER;
  var GROUPS = DS.GROUPS;

  var SPEEDS = [
    { id: 'slow', label: 'slow', delay: 900 },
    { id: 'normal', label: 'normal', delay: 480 },
    { id: 'fast', label: 'fast', delay: 200 },
  ];
  var OP_KEYS = {};
  ORDER.forEach(function (id, i) { if (i < 9) OP_KEYS[String(i + 1)] = id; });

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(v) { return Lab.ui.escapeHtml(v); }

  /* a random permutation of 0..n-1; never the already-sorted one, so the index
     tower really does start scrambled */
  function shuffleIndex(n, values) {
    var idx = [];
    for (var i = 0; i < n; i++) idx.push(i);
    for (var j = n - 1; j > 0; j--) {
      var k = Math.floor(Math.random() * (j + 1));
      var t = idx[j]; idx[j] = idx[k]; idx[k] = t;
    }
    if (values && n > 1) {
      var ordered = true;
      for (var q = 1; q < n; q++) if (values[idx[q - 1]] > values[idx[q]]) { ordered = false; break; }
      if (ordered) { var t2 = idx[0]; idx[0] = idx[1]; idx[1] = t2; }
    }
    return idx;
  }

  function opButtons() {
    return GROUPS.map(function (g) {
      var rows = ORDER.filter(function (id) { return OPS[id].group === g.id; });
      if (!rows.length) return '';
      return '<p class="exp-group-label">' + esc(g.label) + '</p><div class="exp-tools-col">' +
        rows.map(function (id) {
          var key = Object.keys(OP_KEYS).filter(function (k) { return OP_KEYS[k] === id; })[0];
          return '<button type="button" class="exp-tool exp-tool-wide" data-op="' + id + '" aria-pressed="' + (id === 'add') + '" title="' + esc(OPS[id].hint) + '">' +
            '<span class="exp-tool-label">' + esc(OPS[id].short) + '</span>' + (key ? '<kbd>' + key + '</kbd>' : '') + '</button>';
        }).join('') + '</div>';
    }).join('');
  }

  function shell() {
    var speedOptions = SPEEDS.map(function (s) { return '<option value="' + s.id + '"' + (s.id === 'normal' ? ' selected' : '') + '>' + esc(s.label) + '</option>'; }).join('');
    var langOptions = CODES.LANGUAGES.map(function (l) { return '<option value="' + l.id + '"' + (l.id === 'csharp' ? ' selected' : '') + '>' + esc(l.label) + '</option>'; }).join('');
    return '' +
      '<div class="exp-workbench" data-hud="always" data-collapsed-left="false" data-collapsed-right="false">' +
        '<aside class="exp-panel exp-panel-left" aria-label="data structure controls">' +
          '<div class="exp-panel-head"><span class="exp-panel-title">controls</span><button type="button" class="exp-collapse" data-collapse="left" aria-label="collapse controls" title="collapse">‹</button></div>' +
          '<div class="exp-panel-body">' +
            opButtons() +
            '<p class="exp-group-label">value</p>' +
            '<div class="exp-target"><button type="button" class="exp-target-btn" data-action="value-down" aria-label="decrease value">−</button><span class="exp-target-value" data-value>—</span><button type="button" class="exp-target-btn" data-action="value-up" aria-label="increase value">+</button></div>' +
            '<div data-index-row hidden><p class="exp-group-label">array index</p>' +
            '<div class="exp-target"><button type="button" class="exp-target-btn" data-action="index-down" aria-label="decrease index">−</button><span class="exp-target-value" data-index>—</span><button type="button" class="exp-target-btn" data-action="index-up" aria-label="increase index">+</button></div></div>' +
            '<p class="exp-group-label">playback</p>' +
            '<div class="exp-tools-col">' +
              '<button type="button" class="exp-tool exp-tool-wide" data-action="play" aria-pressed="false"><span class="exp-tool-label">play</span><kbd>␣</kbd></button>' +
              '<button type="button" class="exp-tool exp-tool-wide" data-action="step"><span class="exp-tool-label">step</span><kbd>⇧␣</kbd></button>' +
              '<button type="button" class="exp-tool exp-tool-wide" data-action="reset"><span class="exp-tool-label">reset</span><kbd>r</kbd></button>' +
              '<button type="button" class="exp-tool exp-tool-wide" data-action="shuffle"><span class="exp-tool-label">randomize</span><kbd>s</kbd></button>' +
            '</div>' +
            '<p class="exp-group-label">speed</p><select class="exp-select-full" data-speed aria-label="playback speed">' + speedOptions + '</select>' +
            '<p class="exp-group-label">source</p><select class="exp-select-full" data-lang aria-label="source language">' + langOptions + '</select>' +
            '<div class="exp-tools-col" style="margin-top:6px"><button type="button" class="exp-tool exp-tool-wide" data-toggle="code" aria-pressed="true"><span class="exp-tool-label">source window</span></button></div>' +
          '</div>' +
        '</aside>' +
        '<div class="exp-center"><div class="exp-stage">' +
          '<canvas data-canvas tabindex="0" aria-label="data structure canvas. 1 to 6 pick an operation, space plays, shift+space steps, r resets, s randomizes both lists. drag a value in the array tower to reorder."></canvas>' +
          '<div class="exp-hud"><span data-hud-mode>add</span><span data-hud-hint>press play</span><span data-hud-focus hidden></span></div>' +
          '<button type="button" class="exp-rail exp-rail-left" data-expand="left" aria-label="show controls">controls ›</button>' +
          '<button type="button" class="exp-rail exp-rail-right" data-expand="right" aria-label="show properties">‹ properties</button>' +
        '</div></div>' +
        '<aside class="exp-panel exp-panel-right" aria-label="properties">' +
          '<div class="exp-panel-head"><button type="button" class="exp-collapse" data-collapse="right" aria-label="collapse properties" title="collapse">›</button><span class="exp-panel-title">properties</span>' +
          '<span class="exp-head-stats"><span class="exp-stat">n <b data-stat-n>0</b></span><span class="exp-stat">cmp <b data-stat-cmp>0</b></span><span class="exp-stat">step <b data-stat-step>0</b></span><span class="exp-live"><i aria-hidden="true"></i>live</span></span></div>' +
          '<div class="exp-op" data-op-read><span class="exp-op-label">operation</span><span class="exp-op-note" data-op-note>start</span></div>' +
          '<div class="exp-panel-body exp-panel-body-flush"><div class="exp-props" data-props></div></div>' +
        '</aside>' +
        '<div class="exp-codewins" data-codewins data-count="1" aria-hidden="false"></div>' +
      '</div>';
  }

  function mount(root) {
    if (!root || root.dataset.mounted === 'true') return;
    root.dataset.mounted = 'true';
    root.innerHTML = shell();

    var workbench = root.querySelector('.exp-workbench');
    var canvas = root.querySelector('[data-canvas]');
    var propsEl = root.querySelector('[data-props]');
    var codeWins = root.querySelector('[data-codewins]');
    var langEl = root.querySelector('[data-lang]');
    var speedEl = root.querySelector('[data-speed]');
    var valueEl = root.querySelector('[data-value]');
    var indexEl = root.querySelector('[data-index]');
    var indexRow = root.querySelector('[data-index-row]');
    var statN = root.querySelector('[data-stat-n]');
    var statCmp = root.querySelector('[data-stat-cmp]');
    var statStep = root.querySelector('[data-stat-step]');
    var hudMode = root.querySelector('[data-hud-mode]');
    var hudHint = root.querySelector('[data-hud-hint]');
    var hudFocus = root.querySelector('[data-hud-focus]');
    var opNote = root.querySelector('[data-op-note]');
    var playBtn = root.querySelector('[data-action="play"]');
    var codeToggle = root.querySelector('[data-toggle="code"]');

    var registry = Lab.registry.create(Lab.dataStructuresProperties.all());
    var lastResults = [];

    var op = 'add';
    var baseArray = Lab.sorting.makeArray('random', 8);
    var baseIndex = shuffleIndex(baseArray.length, baseArray);   /* the index list, possibly scrambled */
    var value = Math.max.apply(null, baseArray) + 1;
    var index = 0;
    var lang = 'csharp';
    var codeOn = true;
    var steps = [];
    var stepIndex = 0;
    var playing = false;
    var timer = 0;
    var speed = 'normal';
    var focusBars = null;

    var panel = Lab.ui.propertyPanel(propsEl, { onFocus: function (id) { applyFocus(id); } });
    var editor = Lab.towerEditor.mount(canvas, { columns: 2, interactive: true, labels: ['object list', 'index list'], onReorder: onReorder });

    /* panels collapse */
    function isDrawerMode() { return !!(window.matchMedia && window.matchMedia('(max-width: 71.99rem)').matches); }
    function setCollapsed(side, collapsed) {
      if (!collapsed && isDrawerMode()) { var o = side === 'left' ? 'right' : 'left'; workbench.setAttribute('data-collapsed-' + o, 'true'); var ob = root.querySelector('[data-collapse="' + o + '"]'); if (ob) ob.setAttribute('aria-expanded', 'false'); }
      workbench.setAttribute('data-collapsed-' + side, String(collapsed));
      var b = root.querySelector('[data-collapse="' + side + '"]'); if (b) b.setAttribute('aria-expanded', String(!collapsed));
    }
    root.querySelectorAll('[data-collapse]').forEach(function (btn) { btn.addEventListener('click', function () { var s = btn.getAttribute('data-collapse'); setCollapsed(s, workbench.getAttribute('data-collapsed-' + s) !== 'true'); }); });
    root.querySelectorAll('[data-expand]').forEach(function (btn) { btn.addEventListener('click', function () { setCollapsed(btn.getAttribute('data-expand'), false); }); });
    if (isDrawerMode()) { setCollapsed('left', true); setCollapsed('right', true); }
    window.addEventListener('resize', function () { if (!isDrawerMode()) return; if (workbench.getAttribute('data-collapsed-left') !== 'true' && workbench.getAttribute('data-collapsed-right') !== 'true') setCollapsed('right', true); });

    /* state */
    function currentStep() { return steps.length ? steps[Math.max(0, Math.min(stepIndex, steps.length - 1))] : null; }
    function needsIndexParam() { return op === 'remove'; }
    function subject() {
      var st = currentStep();
      return { array: st ? st.array : baseArray, indexList: st ? st.indexList : baseIndex, param: { value: value, index: index }, op: op, n: baseArray.length, step: st, index: stepIndex, steps: steps.length, done: !!(st && st.done) };
    }
    function setHudFocus(t) { hudFocus.hidden = !t; hudFocus.textContent = t || ''; }

    function renderHud() {
      hudMode.textContent = OPS[op].short;
      var st = currentStep();
      if (focusBars) hudHint.textContent = 'property focus · click it again to release';
      else if (!st || stepIndex <= 0) hudHint.textContent = OPS[op].hint;
      else if (st.done) hudHint.textContent = st.note;
      else hudHint.textContent = st.note + ' · ' + stepIndex + '/' + (steps.length - 1);
      statStep.textContent = Math.max(0, stepIndex);
      playBtn.setAttribute('aria-pressed', String(playing));
      playBtn.querySelector('.exp-tool-label').textContent = playing ? 'pause' : 'play';
    }
    function renderOp() { var st = currentStep(); opNote.textContent = st ? st.note : 'start'; }

    function codeWindow(title, lines, activeId) {
      var body = lines.map(function (line, i) {
        var active = line.id && line.id === activeId;
        return '<div class="exp-code-line' + (active ? ' is-active' : '') + '"><span class="exp-code-num">' + (i + 1) + '</span><span class="exp-code-text">' + esc(line.text) + '</span></div>';
      }).join('');
      return '<div class="exp-codewin"><div class="exp-codewin-head"><span class="exp-codewin-title">' + esc(title) + ' · <b>' + esc(CODES.label(lang)) + '</b></span></div><div class="exp-code">' + body + '</div></div>';
    }
    function renderCode() {
      var st = currentStep();
      var activeId = st ? st.line : null;
      var listings = CODES.get(op, lang);
      if (listings.length >= 2) {
        codeWins.innerHTML = codeWindow('array', listings[0], activeId) + codeWindow('index', listings[1], activeId);
        codeWins.setAttribute('data-count', '2');
      } else {
        codeWins.innerHTML = codeWindow('source', listings[0], activeId);
        codeWins.setAttribute('data-count', '1');
      }
      codeWins.setAttribute('aria-hidden', String(!codeOn));
      if (codeToggle) codeToggle.setAttribute('aria-pressed', String(codeOn));
    }
    function renderValue() { valueEl.textContent = value; }
    function renderIndex() { indexEl.textContent = index; }
    function updateStats() { var st = currentStep(); statN.textContent = baseArray.length; statCmp.textContent = st ? st.comparisons : 0; statStep.textContent = Math.max(0, stepIndex); }

    function applyFocus(id) {
      var result = id ? lastResults.find(function (r) { return r.id === id; }) : null;
      var w = result && result.witness ? result.witness : null;
      focusBars = w;
      setHudFocus(w && result ? 'focus · ' + result.label + ' · ' + (result.value || '') : '');
      apply();
    }

    function apply() {
      var st = currentStep();
      var ov = DS.overlays(st);
      var arr = st ? st.array : baseArray;
      var idxVals = (st ? st.indexList : baseIndex).map(function (i) { return arr[i]; });
      if (focusBars) {
        editor.setTowers([{ values: arr, label: 'object list' }, { values: idxVals, label: 'index list' }]);
        editor.setTones(0, focusBars.array || {});
        editor.setTones(1, focusBars.index || {});
        editor.setSlideOut(0, {}); editor.setSlideOut(1, {});
      } else {
        editor.setTowers([{ values: arr, label: 'object list' }, { values: idxVals, label: 'index list' }]);
        editor.setTones(0, ov.array);
        editor.setTones(1, ov.index);
        editor.setSlideOut(0, ov.slideArray);
        editor.setSlideOut(1, ov.slideIndex);
      }
      var focused = panel.getFocus();
      lastResults = registry.evaluate(subject(), {});
      panel.update(lastResults, focused);
      renderHud(); renderOp(); renderCode(); renderValue(); renderIndex(); updateStats();
    }

    function rebuild(keep) {
      stop();
      steps = OPS[op].run(baseArray, { value: value, index: index }, baseIndex);
      stepIndex = keep ? Math.max(0, Math.min(stepIndex, steps.length - 1)) : 0;
      if (!steps.length) stepIndex = 0;
      indexRow.hidden = !needsIndexParam();
      var focused = panel.getFocus();
      lastResults = registry.evaluate(subject(), {});
      panel.update(lastResults, focused);
      if (focusBars) applyFocus(focused); else apply();
      renderCode();
    }

    function commit() {
      var st = currentStep();
      if (!st || !st.done || !st.array) return;
      baseArray = st.array.slice();
      /* add / remove change the object list, so rebuild a matching sorted index;
         sort leaves the index scrambled so the run can replay from the start */
      if (op === 'add' || op === 'remove') baseIndex = DS.argsort(baseArray);
    }

    function newList() {
      stop();
      baseArray = Lab.sorting.makeArray('random', 8);
      baseIndex = shuffleIndex(baseArray.length, baseArray);   /* scramble both towers */
      value = Math.max.apply(null, baseArray) + 1;
      index = 0;
      focusBars = null; panel.focus(null); setHudFocus('');
      /* show the scrambled index list, ready to be sorted */
      if (op !== 'sort') {
        op = 'sort';
        root.querySelectorAll('[data-op]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-op') === op)); });
      }
      rebuild(false);
      editor.flash();
    }
    function onReorder(values) {
      baseArray = values.slice();
      baseIndex = DS.argsort(baseArray);   /* keep the index valid for the new order */
      focusBars = null; panel.focus(null); setHudFocus('');
      stop(); rebuild(false);
    }

    /* playback */
    function play() { if (!steps.length) return; clearFocus(); if (stepIndex >= steps.length - 1) stepIndex = 0; playing = true; apply(); schedule(); }
    function schedule() {
      clearTimeout(timer); timer = 0; if (!playing) return;
      timer = setTimeout(function () {
        if (!playing) return;
        if (stepIndex >= steps.length - 1) { stop(); commit(); apply(); return; }
        stepIndex++; apply();
        if (stepIndex >= steps.length - 1) { stop(); commit(); apply(); return; }
        schedule();
      }, speedDelay());
    }
    function speedDelay() { return (SPEEDS.filter(function (s) { return s.id === speed; })[0] || SPEEDS[1]).delay; }
    function stop() { playing = false; clearTimeout(timer); timer = 0; renderHud(); }
    function clearFocus() { focusBars = null; panel.focus(null); setHudFocus(''); }
    function stepOnce() { stop(); clearFocus(); if (!steps.length) return; if (stepIndex >= steps.length - 1) { commit(); return; } stepIndex++; apply(); if (stepIndex >= steps.length - 1) commit(); }
    function reset() { stop(); clearFocus(); if (currentStep() && currentStep().done) commit(); stepIndex = 0; rebuild(false); }

    /* operation + params */
    function setOp(next) { if (next === op) return; commit(); op = next; root.querySelectorAll('[data-op]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-op') === op)); }); index = clamp(index, 0, Math.max(0, baseArray.length - 1)); rebuild(false); renderCode(); }
    function setValue(v) { commit(); var max = baseArray.length ? Math.max.apply(null, baseArray) : 0; value = clamp(v, 0, max + 5); renderValue(); rebuild(false); }
    function setIndex(v) { commit(); index = clamp(v, 0, Math.max(0, baseArray.length - 1)); renderIndex(); rebuild(false); }
    function setLang(next) { lang = next; renderCode(); }
    function setCode(on) { codeOn = !!on; codeWins.setAttribute('aria-hidden', String(!codeOn)); if (codeToggle) codeToggle.setAttribute('aria-pressed', String(codeOn)); }

    /* toolbar */
    root.querySelector('.exp-panel-left').addEventListener('click', function (event) {
      var ob = event.target.closest('[data-op]'); if (ob) { setOp(ob.getAttribute('data-op')); return; }
      var tg = event.target.closest('[data-toggle]'); if (tg) { if (tg.getAttribute('data-toggle') === 'code') setCode(!codeOn); return; }
      var action = event.target.closest('[data-action]'); if (!action) return;
      switch (action.getAttribute('data-action')) {
        case 'play': playing ? stop() : play(); break;
        case 'step': stepOnce(); break;
        case 'reset': reset(); break;
        case 'shuffle': newList(); break;
        case 'value-down': setValue(value - 1); break;
        case 'value-up': setValue(value + 1); break;
        case 'index-down': setIndex(index - 1); break;
        case 'index-up': setIndex(index + 1); break;
        default: break;
      }
    });
    langEl.addEventListener('change', function () { setLang(langEl.value); });
    speedEl.addEventListener('change', function () { speed = speedEl.value; if (playing) schedule(); });

    canvas.addEventListener('keydown', function (event) {
      if (event.ctrlKey || event.metaKey) return;
      var key = event.key;
      if (OP_KEYS[key]) { event.preventDefault(); setOp(OP_KEYS[key]); return; }
      var playback = Lab.ui.playbackAction(event);
      if (playback === 'play') { event.preventDefault(); playing ? stop() : play(); }
      else if (playback === 'step') { event.preventDefault(); stepOnce(); }
      else if (playback === 'back') { event.preventDefault(); stop(); clearFocus(); if (stepIndex > 0) { stepIndex--; apply(); } }
      else if (key.toLowerCase() === 'r') { event.preventDefault(); reset(); }
      else if (key.toLowerCase() === 's') { event.preventDefault(); newList(); }
    });

    document.addEventListener('lab:experiment-open', function (event) { if (!event.detail || event.detail.id !== 'data-structures') return; editor.flash(); try { canvas.focus({ preventScroll: true }); } catch (err) { canvas.focus(); } });

    root.querySelectorAll('[data-op]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-op') === op)); });
    lastResults = registry.evaluate(subject(), {});
    panel.update(lastResults, null);
    rebuild(false);
    renderCode(); renderValue(); renderIndex();
    setCode(codeOn);

    return { editor: editor, panel: panel, setCollapsed: setCollapsed, play: play, stop: stop };
  }

  function boot() { document.querySelectorAll('[data-experiment="data-structures"]').forEach(mount); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  Lab.experiments = Lab.experiments || {};
  Lab.experiments['data-structures'] = { mount: mount };
})();