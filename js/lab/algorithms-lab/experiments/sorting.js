/*
 * Experiment 01 · sorting trace.
 *
 * The same shell as the graph-theory toolboxes — controls on the left, live
 * properties on the right, panels floating over the array — but the subject is
 * an array being sorted, not a graph. Pick an algorithm and an input
 * arrangement, then play, step or scrub through the run. The bars glide to each
 * snapshot, the compared / swapped / shifted positions light up, and the source
 * line that produced the current state is highlighted in the source window.
 *
 * The source window is a small glass panel in the bottom-right corner. It shows
 * the whole routine in the chosen language (C#, Rust, JavaScript, Python, MATLAB
 * or R) and highlights the exact line each step runs. It can be hidden from the
 * controls pane; playback speed scales with the element count, so one pass takes
 * the same wall-clock time whether the array holds 8 or 24 values.
 *
 * Composition only:
 *   Lab.registry          -> evaluates sorting properties
 *   Lab.ui                -> canvas stage, property panel, palette, toast
 *   Lab.sorting           -> pure step generators + input arrangements + overlay
 *   Lab.sortingCode       -> the source listings, one per language
 *   Lab.sortingProperties -> the property pack
 *   Lab.arrayEditor       -> reusable canvas bar view + eased overlay layer
 *
 * Rendered into any [data-experiment="sorting"] mount.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  if (!Lab.sorting || !Lab.ui || !Lab.registry || !Lab.arrayEditor || !Lab.sortingProperties || !Lab.sortingCode) return;

  var SORT = Lab.sorting;
  var CODES = Lab.sortingCode;
  var ALGOS = SORT.ALGORITHMS;
  var ORDER = SORT.ORDER;
  var KINDS = SORT.KINDS;

  var SIZES = [8, 12, 16, 20, 24];
  var REF_N = 12;   /* the size the base delays are tuned for */
  var SPEEDS = [
    { id: 'slow', label: 'slow', delay: 1100 },
    { id: 'normal', label: 'normal', delay: 620 },
    { id: 'fast', label: 'fast', delay: 260 },
  ];

  var ALGO_KEYS = {};
  ORDER.forEach(function (id, i) { ALGO_KEYS[String(i + 1)] = id; });

  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function esc(value) { return Lab.ui.escapeHtml(value); }

  function algoButtons() {
    return '<p class="exp-group-label">algorithm</p>' +
      '<div class="exp-tools-col">' +
      ORDER.map(function (id) {
        var algo = ALGOS[id];
        return '<button type="button" class="exp-tool exp-tool-wide" data-algo="' + id + '" aria-pressed="' + (id === 'bubble') + '" title="' + esc(algo.hint) + '">' +
          '<span class="exp-tool-label">' + esc(algo.short) + '</span><kbd>' + (ORDER.indexOf(id) + 1) + '</kbd>' +
          '</button>';
      }).join('') +
      '</div>';
  }

  function kindButtons() {
    return '<p class="exp-group-label">input</p>' +
      '<div class="exp-tools-col">' +
      KINDS.map(function (k) {
        return '<button type="button" class="exp-tool exp-tool-wide" data-kind="' + k.id + '" aria-pressed="' + (k.id === 'random') + '" title="' + esc(k.blurb) + '">' +
          '<span class="exp-tool-label">' + esc(k.label) + '</span></button>';
      }).join('') +
      '<button type="button" class="exp-tool exp-tool-wide" data-action="shuffle" title="a fresh array of this arrangement"><span class="exp-tool-label">regenerate</span><kbd>s</kbd></button>' +
      '</div>';
  }

  function shell() {
    var sizeOptions = SIZES.map(function (n) {
      return '<option value="' + n + '"' + (n === 12 ? ' selected' : '') + '>' + n + ' elements</option>';
    }).join('');
    var speedOptions = SPEEDS.map(function (s) {
      return '<option value="' + s.id + '"' + (s.id === 'normal' ? ' selected' : '') + '>' + esc(s.label) + '</option>';
    }).join('');
    var langOptions = CODES.LANGUAGES.map(function (l) {
      return '<option value="' + l.id + '"' + (l.id === 'csharp' ? ' selected' : '') + '>' + esc(l.label) + '</option>';
    }).join('');

    return '' +
      '<div class="exp-workbench" data-hud="always" data-collapsed-left="false" data-collapsed-right="false">' +

        /* ---- left: controls ---- */
        '<aside class="exp-panel exp-panel-left" aria-label="sorting controls">' +
          '<div class="exp-panel-head">' +
            '<span class="exp-panel-title">controls</span>' +
            '<button type="button" class="exp-collapse" data-collapse="left" aria-label="collapse controls" title="collapse">‹</button>' +
          '</div>' +
          '<div class="exp-panel-body">' +
            algoButtons() +
            kindButtons() +
            '<p class="exp-group-label">size</p>' +
            '<select class="exp-select-full" data-size aria-label="array size">' + sizeOptions + '</select>' +
            '<p class="exp-group-label">playback</p>' +
            '<div class="exp-tools-col">' +
              '<button type="button" class="exp-tool exp-tool-wide" data-action="play" aria-pressed="false"><span class="exp-tool-label">play</span><kbd>␣</kbd></button>' +
              '<button type="button" class="exp-tool exp-tool-wide" data-action="step"><span class="exp-tool-label">step</span><kbd>⇧␣</kbd></button>' +
              '<button type="button" class="exp-tool exp-tool-wide" data-action="reset"><span class="exp-tool-label">reset</span><kbd>r</kbd></button>' +
            '</div>' +
            '<p class="exp-group-label">speed</p>' +
            '<select class="exp-select-full" data-speed aria-label="playback speed">' + speedOptions + '</select>' +
            '<p class="exp-group-label">source</p>' +
            '<select class="exp-select-full" data-lang aria-label="source language">' + langOptions + '</select>' +
            '<div class="exp-tools-col" style="margin-top:6px">' +
              '<button type="button" class="exp-tool exp-tool-wide" data-toggle="code" aria-pressed="true"><span class="exp-tool-label">source window</span></button>' +
            '</div>' +
          '</div>' +
        '</aside>' +

        /* ---- centre: array ---- */
        '<div class="exp-center">' +
          '<div class="exp-stage">' +
            '<canvas data-canvas tabindex="0" aria-label="sorting canvas. 1 to 3 pick an algorithm, space plays or pauses, shift+space steps, r resets, s regenerates. drag a bar to reorder the array."></canvas>' +
            '<div class="exp-hud">' +
              '<span data-hud-mode>bubble</span>' +
              '<span data-hud-hint>press play to sort</span>' +
              '<span data-hud-focus hidden></span>' +
            '</div>' +
            '<button type="button" class="exp-rail exp-rail-left" data-expand="left" aria-label="show controls">controls ›</button>' +
            '<button type="button" class="exp-rail exp-rail-right" data-expand="right" aria-label="show properties">‹ properties</button>' +
          '</div>' +
        '</div>' +

        /* ---- right: properties ---- */
        '<aside class="exp-panel exp-panel-right" aria-label="properties">' +
          '<div class="exp-panel-head">' +
            '<button type="button" class="exp-collapse" data-collapse="right" aria-label="collapse properties" title="collapse">›</button>' +
            '<span class="exp-panel-title">properties</span>' +
            '<span class="exp-head-stats"><span class="exp-stat">n <b data-stat-n>0</b></span><span class="exp-stat">cmp <b data-stat-cmp>0</b></span><span class="exp-stat">step <b data-stat-step>0</b></span><span class="exp-live"><i aria-hidden="true"></i>live</span></span>' +
          '</div>' +
          '<div class="exp-op" data-op>' +
            '<span class="exp-op-label">operation</span>' +
            '<span class="exp-op-note" data-op-note>start</span>' +
          '</div>' +
          '<div class="exp-panel-body exp-panel-body-flush"><div class="exp-props" data-props></div></div>' +
        '</aside>' +

        /* ---- source mini window (bottom-right) ---- */
        '<div class="exp-codewin" data-codewin aria-hidden="false">' +
          '<div class="exp-codewin-head">' +
            '<span class="exp-codewin-title">source · <b data-code-lang>csharp</b></span>' +
            '<button type="button" class="exp-codewin-close" data-code-close aria-label="hide source window">✕</button>' +
          '</div>' +
          '<div class="exp-code" data-code></div>' +
        '</div>' +

      '</div>';
  }

  function mount(root) {
    if (!root || root.dataset.mounted === 'true') return;
    root.dataset.mounted = 'true';
    root.innerHTML = shell();

    var workbench = root.querySelector('.exp-workbench');
    var canvas = root.querySelector('[data-canvas]');
    var propsEl = root.querySelector('[data-props]');
    var codeEl = root.querySelector('[data-code]');
    var codeWin = root.querySelector('[data-codewin]');
    var codeLangEl = root.querySelector('[data-code-lang]');
    var langEl = root.querySelector('[data-lang]');
    var sizeEl = root.querySelector('[data-size]');
    var speedEl = root.querySelector('[data-speed]');
    var statN = root.querySelector('[data-stat-n]');
    var statCmp = root.querySelector('[data-stat-cmp]');
    var statStep = root.querySelector('[data-stat-step]');
    var hudMode = root.querySelector('[data-hud-mode]');
    var hudHint = root.querySelector('[data-hud-hint]');
    var hudFocus = root.querySelector('[data-hud-focus]');
    var opNote = root.querySelector('[data-op-note]');
    var playBtn = root.querySelector('[data-action="play"]');
    var codeToggle = root.querySelector('[data-toggle="code"]');

    var registry = Lab.registry.create(Lab.sortingProperties.all());
    var lastResults = [];

    var algo = 'bubble';
    var kind = 'random';
    var n = 12;
    var lang = 'csharp';
    var codeOn = true;
    var baseArray = SORT.makeArray(kind, n);
    var steps = [];
    var index = 0;
    var playing = false;
    var timer = 0;
    var speed = 'normal';
    var focusBars = null;

    var panel = Lab.ui.propertyPanel(propsEl, {
      onFocus: function (id) { applyFocus(id); },
    });

    var editor = Lab.arrayEditor.mount(canvas, {
      values: baseArray,
      interactive: true,
      onReorder: onReorder,
    });

    /* ---------------- panels collapse ---------------- */

    function isDrawerMode() {
      return !!(window.matchMedia && window.matchMedia('(max-width: 71.99rem)').matches);
    }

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

    root.querySelectorAll('[data-collapse]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var side = btn.getAttribute('data-collapse');
        setCollapsed(side, workbench.getAttribute('data-collapsed-' + side) !== 'true');
      });
    });
    root.querySelectorAll('[data-expand]').forEach(function (btn) {
      btn.addEventListener('click', function () { setCollapsed(btn.getAttribute('data-expand'), false); });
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

    /* ---------------- state helpers ---------------- */

    function currentStep() {
      return steps.length ? steps[Math.max(0, Math.min(index, steps.length - 1))] : null;
    }

    function subject() {
      var step = currentStep();
      return {
        array: step ? step.array : baseArray,
        algorithm: algo,
        kind: kind,
        n: baseArray.length,
        step: step,
        steps: steps.length,
        index: index,
        done: !!(step && step.done),
      };
    }

    function setHudFocus(text) {
      hudFocus.hidden = !text;
      hudFocus.textContent = text || '';
    }

    function renderHud() {
      var def = ALGOS[algo];
      hudMode.textContent = def.short;
      var step = currentStep();
      if (focusBars) {
        hudHint.textContent = 'property focus · click it again to release';
      } else if (!step || index <= 0) {
        hudHint.textContent = def.hint + ' · drag bars to reorder';
      } else if (step.done) {
        hudHint.textContent = 'sorted · ' + step.comparisons + ' comparisons, ' + step.writes + ' writes';
      } else {
        hudHint.textContent = step.note + ' · ' + index + '/' + (steps.length - 1);
      }
      statStep.textContent = Math.max(0, index);
      playBtn.setAttribute('aria-pressed', String(playing));
      playBtn.querySelector('.exp-tool-label').textContent = playing ? 'pause' : 'play';
    }

    function renderOp() {
      var step = currentStep();
      opNote.textContent = step ? step.note : 'start';
    }

    function renderCode() {
      var step = currentStep();
      var activeId = step ? step.line : null;
      var lines = CODES.get(algo, lang);
      codeEl.innerHTML = lines.map(function (line, i) {
        var active = line.id && line.id === activeId;
        return '<div class="exp-code-line' + (active ? ' is-active' : '') + '">' +
          '<span class="exp-code-num">' + (i + 1) + '</span>' +
          '<span class="exp-code-text">' + esc(line.text) + '</span></div>';
      }).join('');
      codeLangEl.textContent = CODES.label(lang);
    }

    function updateStats() {
      var step = currentStep();
      statN.textContent = baseArray.length;
      statCmp.textContent = step ? step.comparisons : 0;
      statStep.textContent = Math.max(0, index);
    }

    /* ---------------- focus + apply ---------------- */

    function applyFocus(id) {
      var result = id ? lastResults.find(function (row) { return row.id === id; }) : null;
      var bars = result && result.witness && result.witness.bars ? result.witness.bars : null;
      focusBars = bars;
      setHudFocus(bars && result ? 'focus · ' + result.label + ' · ' + (result.value || '') : '');
      apply();
    }

    function apply() {
      var step = currentStep();
      editor.setArray(step ? step.array : baseArray);
      editor.setOverlay(focusBars ? { bars: focusBars, dim: true } : SORT.overlay(step, {}));
      var focused = panel.getFocus();
      lastResults = registry.evaluate(subject(), {});
      panel.update(lastResults, focused);
      renderHud();
      renderOp();
      renderCode();
      updateStats();
    }

    function rebuild(keepIndex) {
      stop();
      steps = ALGOS[algo].run(baseArray);
      index = keepIndex ? Math.max(0, Math.min(index, steps.length - 1)) : 0;
      if (!steps.length) index = 0;
      var focused = panel.getFocus();
      lastResults = registry.evaluate(subject(), {});
      panel.update(lastResults, focused);
      if (focusBars) applyFocus(focused); else apply();
      renderCode();
    }

    /* a drag dropped the bars in a new order: adopt it as the new input and
       restart the run from the top */
    function onReorder(values) {
      baseArray = values.slice();
      focusBars = null;
      panel.focus(null);
      setHudFocus('');
      stop();
      rebuild(false);
    }

    /* regenerate the base array for the current kind + size */
    function regenerate(reveal) {
      baseArray = SORT.makeArray(kind, n);
      editor.setArray(baseArray, { reveal: reveal !== false });
      focusBars = null;
      panel.focus(null);
      setHudFocus('');
      rebuild(false);
    }

    /* ---------------- playback ---------------- */

    /* one pass takes the same wall-clock time at any size: the per-step delay
       is inversely proportional to the element count */
    function stepDelay() {
      var base = (SPEEDS.filter(function (s) { return s.id === speed; })[0] || SPEEDS[1]).delay;
      return clamp(base * (REF_N / Math.max(1, n)), 90, 2600);
    }

    function play() {
      if (!steps.length) return;
      focusBars = null;
      panel.focus(null);
      setHudFocus('');
      if (index >= steps.length - 1) index = 0;
      playing = true;
      apply();
      schedule();
    }

    function schedule() {
      clearTimeout(timer);
      timer = 0;
      if (!playing) return;
      timer = setTimeout(function () {
        if (!playing) return;
        if (index >= steps.length - 1) { stop(); apply(); return; }
        index++;
        apply();
        if (index >= steps.length - 1) { stop(); apply(); return; }
        schedule();
      }, stepDelay());
    }

    function stop() {
      playing = false;
      clearTimeout(timer);
      timer = 0;
      renderHud();
    }

    function stepOnce() {
      stop();
      focusBars = null;
      panel.focus(null);
      setHudFocus('');
      if (!steps.length || index >= steps.length - 1) return;
      index++;
      apply();
    }

    function reset() {
      stop();
      focusBars = null;
      panel.focus(null);
      setHudFocus('');
      index = 0;
      apply();
    }

    /* ---------------- algorithm + kind + language ---------------- */

    function setAlgo(next) {
      if (next === algo) return;
      algo = next;
      root.querySelectorAll('[data-algo]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-algo') === algo));
      });
      rebuild(false);
      renderCode();
    }

    function setKind(next) {
      kind = next;
      root.querySelectorAll('[data-kind]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-kind') === kind));
      });
      regenerate(true);
      renderCode();
    }

    function setLang(next) {
      lang = next;
      renderCode();
    }

    function setCode(on) {
      codeOn = !!on;
      codeWin.setAttribute('aria-hidden', String(!codeOn));
      if (codeToggle) codeToggle.setAttribute('aria-pressed', String(codeOn));
    }

    /* ---------------- toolbar ---------------- */

    root.querySelector('.exp-panel-left').addEventListener('click', function (event) {
      var algoButton = event.target.closest('[data-algo]');
      if (algoButton) { setAlgo(algoButton.getAttribute('data-algo')); return; }

      var kindButton = event.target.closest('[data-kind]');
      if (kindButton) { setKind(kindButton.getAttribute('data-kind')); return; }

      var toggle = event.target.closest('[data-toggle]');
      if (toggle) {
        if (toggle.getAttribute('data-toggle') === 'code') setCode(!codeOn);
        return;
      }

      var action = event.target.closest('[data-action]');
      if (!action) return;
      switch (action.getAttribute('data-action')) {
        case 'play': playing ? stop() : play(); break;
        case 'step': stepOnce(); break;
        case 'reset': reset(); break;
        case 'shuffle': regenerate(true); break;
        default: break;
      }
    });

    codeWin.querySelector('[data-code-close]').addEventListener('click', function () { setCode(false); });

    langEl.addEventListener('change', function () { setLang(langEl.value); });

    sizeEl.addEventListener('change', function () {
      n = Number(sizeEl.value) || 12;
      regenerate(true);
      renderCode();
    });

    speedEl.addEventListener('change', function () {
      speed = speedEl.value;
      if (playing) schedule();
    });

    /* ---------------- keyboard ---------------- */

    canvas.addEventListener('keydown', function (event) {
      if (event.ctrlKey || event.metaKey) return;
      var key = event.key;
      if (ALGO_KEYS[key]) {
        event.preventDefault();
        setAlgo(ALGO_KEYS[key]);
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
        focusBars = null;
        panel.focus(null);
        setHudFocus('');
        if (index > 0) { index--; apply(); }
      } else if (key.toLowerCase() === 'r') {
        event.preventDefault();
        reset();
      } else if (key.toLowerCase() === 's') {
        event.preventDefault();
        regenerate(true);
      }
    });

    /* ---------------- boot ---------------- */

    document.addEventListener('lab:experiment-open', function (event) {
      if (!event.detail || event.detail.id !== 'sorting') return;
      editor.flash();
      try { canvas.focus({ preventScroll: true }); } catch (err) { canvas.focus(); }
    });

    root.querySelectorAll('[data-algo]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-algo') === algo));
    });
    lastResults = registry.evaluate(subject(), {});
    panel.update(lastResults, null);
    rebuild(false);
    renderCode();
    setCode(codeOn);

    return { editor: editor, panel: panel, setCollapsed: setCollapsed, play: play, stop: stop };
  }

  function boot() {
    document.querySelectorAll('[data-experiment="sorting"]').forEach(mount);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  Lab.experiments = Lab.experiments || {};
  Lab.experiments.sorting = { mount: mount };
})();