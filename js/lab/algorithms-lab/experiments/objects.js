/*
 * Experiment 04 · objects & comparators.
 *
 * The same shell as the other algorithms toolboxes — controls on the left,
 * live properties on the right, a source window in the corner — but the
 * subject is an array of records ordered by CompareTo.
 *
 *   sort    : bubble (stable) or selection (not stable) by name, score or id
 *   compare : CompareTo on two chosen objects, showing -1 / 0 / +1
 *   equals  : value equality vs reference identity on two chosen objects
 *
 * Cards are keyed by object id, so a sort makes them glide between slots
 * rather than jump. The compared pair floats a verdict badge above the cards;
 * swapping fills both cards; equal values turn green and unequal turn red.
 * Click any card in compare/equals to choose A and then B (the same card twice
 * tests identity). Playback and shortcuts are the shared lab conventions.
 *
 * Composition only:
 *   Lab.registry, Lab.ui, Lab.comparators, Lab.comparatorsCode,
 *   Lab.comparatorsProperties, Lab.cardEditor
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  if (!Lab.comparators || !Lab.comparatorsCode || !Lab.comparatorsProperties || !Lab.cardEditor || !Lab.ui || !Lab.registry) return;

  var C = Lab.comparators;
  var CODES = Lab.comparatorsCode;
  var OPS = C.OPERATIONS;
  var ORDER = C.ORDER;

  var SPEEDS = [
    { id: 'slow', label: 'slow', delay: 900 },
    { id: 'normal', label: 'normal', delay: 520 },
    { id: 'fast', label: 'fast', delay: 220 },
  ];
  var OP_KEYS = { '1': 'sort', '2': 'compare', '3': 'equals' };
  var KEY_ORDER = ['name', 'score', 'id'];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(v) { return Lab.ui.escapeHtml(v); }

  function shell() {
    var speedOptions = SPEEDS.map(function (s) {
      return '<option value="' + s.id + '"' + (s.id === 'normal' ? ' selected' : '') + '>' + esc(s.label) + '</option>';
    }).join('');
    var langOptions = CODES.LANGUAGES.map(function (l) {
      return '<option value="' + l.id + '"' + (l.id === 'csharp' ? ' selected' : '') + '>' + esc(l.label) + '</option>';
    }).join('');

    var opButtons = ORDER.map(function (id, i) {
      return '<button type="button" class="exp-tool exp-tool-wide" data-op="' + id + '" aria-pressed="false" title="' + esc(OPS[id].hint) + '">' +
        '<span class="exp-tool-label">' + esc(OPS[id].short) + '</span><kbd>' + (i + 1) + '</kbd></button>';
    }).join('');

    var keyButtons = KEY_ORDER.map(function (id) {
      return '<button type="button" class="exp-tool" data-key="' + id + '" aria-pressed="' + (id === 'score') + '">' + esc(id) + '</button>';
    }).join('');

    return '' +
      '<div class="exp-workbench" data-hud="always" data-collapsed-left="false" data-collapsed-right="false">' +
        '<aside class="exp-panel exp-panel-left" aria-label="comparator controls">' +
          '<div class="exp-panel-head"><span class="exp-panel-title">controls</span><button type="button" class="exp-collapse" data-collapse="left" aria-label="collapse controls" title="collapse">‹</button></div>' +
          '<div class="exp-panel-body">' +
            '<p class="exp-group-label">operation</p>' +
            '<div class="exp-tools-col">' + opButtons + '</div>' +

            '<div data-algo-row>' +
              '<p class="exp-group-label">algorithm</p>' +
              '<div class="exp-tools">' +
                '<button type="button" class="exp-tool" data-algo="bubble" aria-pressed="true" title="compare neighbours, swap when out of order · stable">bubble</button>' +
                '<button type="button" class="exp-tool" data-algo="selection" aria-pressed="false" title="find the next smallest, swap it into place · not stable">selection</button>' +
              '</div>' +
            '</div>' +

            '<p class="exp-group-label">compare by</p>' +
            '<div class="exp-tools">' + keyButtons + '</div>' +

            '<p class="exp-group-label">direction <kbd>d</kbd></p>' +
            '<div class="exp-tools">' +
              '<button type="button" class="exp-tool" data-dir="asc" aria-pressed="true">ascending</button>' +
              '<button type="button" class="exp-tool" data-dir="desc" aria-pressed="false">descending</button>' +
            '</div>' +

            '<div data-pair-row hidden>' +
              '<p class="exp-group-label">pair · click cards</p>' +
              '<div class="exp-target" style="margin-bottom:3px"><span class="exp-target-value" data-pair-a>A · —</span></div>' +
              '<div class="exp-target"><span class="exp-target-value" data-pair-b>B · —</span></div>' +
              '<p class="exp-pair-hint" data-pair-hint>click a card to set A</p>' +
            '</div>' +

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
          '<canvas data-canvas tabindex="0" aria-label="objects and comparators canvas. Pick sort, compare or equals with 1 to 3, choose a key and direction, then play with space, step with shift+space, reset with r, randomize with s. In compare and equals, click cards to choose the pair."></canvas>' +
          '<div class="exp-hud"><span data-hud-mode>sort</span><span data-hud-hint>press play</span><span data-hud-focus hidden></span></div>' +
          '<button type="button" class="exp-rail exp-rail-left" data-expand="left" aria-label="show controls">controls ›</button>' +
          '<button type="button" class="exp-rail exp-rail-right" data-expand="right" aria-label="show properties">‹ properties</button>' +
        '</div></div>' +

        '<aside class="exp-panel exp-panel-right" aria-label="properties">' +
          '<div class="exp-panel-head"><button type="button" class="exp-collapse" data-collapse="right" aria-label="collapse properties" title="collapse">›</button><span class="exp-panel-title">properties</span>' +
          '<span class="exp-head-stats"><span class="exp-stat">n <b data-stat-n>0</b></span><span class="exp-stat">cmp <b data-stat-cmp>0</b></span><span class="exp-stat">step <b data-stat-step>0</b></span><span class="exp-live"><i aria-hidden="true"></i>live</span></span></div>' +
          '<div class="exp-op" data-op-read><span class="exp-op-label">operation</span><span class="exp-op-note" data-op-note>start</span></div>' +
          '<div class="exp-panel-body exp-panel-body-flush"><div class="exp-props" data-props></div></div>' +
        '</aside>' +

        '<div class="exp-codewin" data-codewin aria-hidden="false">' +
          '<div class="exp-codewin-head">' +
            '<span class="exp-codewin-title"><span data-code-title>source</span> · <b data-code-lang>C#</b></span>' +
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
    var codeTitle = root.querySelector('[data-code-title]');
    var codeLang = root.querySelector('[data-code-lang]');
    var codeClose = root.querySelector('[data-code-close]');
    var algoRow = root.querySelector('[data-algo-row]');
    var pairRow = root.querySelector('[data-pair-row]');
    var pairAEl = root.querySelector('[data-pair-a]');
    var pairBEl = root.querySelector('[data-pair-b]');
    var pairHint = root.querySelector('[data-pair-hint]');
    var langEl = root.querySelector('[data-lang]');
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

    var registry = Lab.registry.create(Lab.comparatorsProperties.all());
    var lastResults = [];

    var op = 'sort';
    var algorithm = 'bubble';
    var key = 'score';
    var dir = 'asc';
    var baseArray = C.shuffle(C.makeList());
    var pairA = 1, pairB = 9;
    var pickSlot = 0;
    var lang = 'csharp';
    var codeOn = true;
    var steps = [];
    var stepIndex = 0;
    var playing = false;
    var timer = 0;
    var speed = 'normal';
    var focusTones = null;

    var panel = Lab.ui.propertyPanel(propsEl, { onFocus: function (id) { applyFocus(id); } });
    var editor = Lab.cardEditor.mount(canvas, { interactive: true, onPick: onPick });

    /* panels collapse (same drawer convention as every toolbox) */
    function isDrawerMode() { return !!(window.matchMedia && window.matchMedia('(max-width: 71.99rem)').matches); }
    function focusCanvas() {
      try { canvas.focus({ preventScroll: true }); } catch (err) { canvas.focus(); }
    }
    function setCollapsed(side, collapsed) {
      if (!collapsed && isDrawerMode()) {
        var o = side === 'left' ? 'right' : 'left';
        workbench.setAttribute('data-collapsed-' + o, 'true');
        var ob = root.querySelector('[data-collapse="' + o + '"]');
        if (ob) ob.setAttribute('aria-expanded', 'false');
      }
      workbench.setAttribute('data-collapsed-' + side, String(collapsed));
      var b = root.querySelector('[data-collapse="' + side + '"]');
      if (b) b.setAttribute('aria-expanded', String(!collapsed));
    }
    root.querySelectorAll('[data-collapse]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var s = btn.getAttribute('data-collapse');
        setCollapsed(s, workbench.getAttribute('data-collapsed-' + s) !== 'true');
      });
    });
    root.querySelectorAll('[data-expand]').forEach(function (btn) {
      btn.addEventListener('click', function () { setCollapsed(btn.getAttribute('data-expand'), false); });
    });
    if (isDrawerMode()) { setCollapsed('left', true); setCollapsed('right', true); }
    window.addEventListener('resize', function () {
      if (!isDrawerMode()) return;
      if (workbench.getAttribute('data-collapsed-left') !== 'true' && workbench.getAttribute('data-collapsed-right') !== 'true') setCollapsed('right', true);
    });

    /* ---------------- state ---------------- */
    function currentStep() { return steps.length ? steps[Math.max(0, Math.min(stepIndex, steps.length - 1))] : null; }
    function recordById(id) {
      for (var i = 0; i < baseArray.length; i++) if (baseArray[i].id === id) return baseArray[i];
      return null;
    }
    function subject() {
      var st = currentStep();
      return {
        array: st ? st.array : baseArray,
        base: baseArray,
        key: key,
        dir: dir,
        op: op,
        algorithm: algorithm,
        n: baseArray.length,
        step: st,
        index: stepIndex,
        steps: steps.length,
        done: !!(st && st.done),
      };
    }
    function setHudFocus(t) { hudFocus.hidden = !t; hudFocus.textContent = t || ''; }

    function renderHud() {
      hudMode.textContent = OPS[op].short;
      var st = currentStep();
      if (focusTones) hudHint.textContent = 'property focus · click it again to release';
      else if (!st || (stepIndex <= 0 && op === 'sort')) hudHint.textContent = OPS[op].hint;
      else if (st.done) hudHint.textContent = st.note;
      else hudHint.textContent = st.note + (stepIndex > 0 ? ' · ' + stepIndex + '/' + (steps.length - 1) : '');
      statStep.textContent = Math.max(0, stepIndex);
      playBtn.setAttribute('aria-pressed', String(playing));
      playBtn.querySelector('.exp-tool-label').textContent = playing ? 'pause' : 'play';
    }
    function renderOp() { var st = currentStep(); opNote.textContent = st ? st.note : 'start'; }

    function renderPair() {
      var a = recordById(pairA), b = recordById(pairB);
      pairAEl.textContent = 'A · ' + (a ? C.label(a) : '—');
      pairBEl.textContent = 'B · ' + (b ? C.label(b) : '—');
      pairRow.hidden = op === 'sort';
      pairHint.textContent = op === 'equals'
        ? (pickSlot === 0 ? 'click a card to set A · same card twice tests identity' : 'click a card to set B')
        : (pickSlot === 0 ? 'click a card to set A' : 'click a card to set B');
    }

    function renderCode() {
      var st = currentStep();
      var active = {};
      if (st) {
        if (st.line) active[st.line] = true;
        (st.lines || []).forEach(function (id) { if (id) active[id] = true; });
      }
      var lines = CODES.get(op, lang, { algorithm: algorithm, key: key });
      codeEl.innerHTML = lines.map(function (line, i) {
        var on = line.id && active[line.id];
        return '<div class="exp-code-line' + (on ? ' is-active' : '') + '">' +
          '<span class="exp-code-num">' + (i + 1) + '</span>' +
          '<span class="exp-code-text">' + esc(line.text) + '</span></div>';
      }).join('');
      codeTitle.textContent = CODES.title(op, { algorithm: algorithm, key: key });
      codeLang.textContent = CODES.label(lang);
      var activeEl = codeEl.querySelector('.is-active');
      if (activeEl) {
        var top = activeEl.offsetTop - codeEl.offsetTop;
        var bottom = top + activeEl.offsetHeight;
        if (top < codeEl.scrollTop || bottom > codeEl.scrollTop + codeEl.clientHeight) {
          codeEl.scrollTop = Math.max(0, top - codeEl.clientHeight / 2);
        }
      }
    }

    function updateStats() {
      var st = currentStep();
      statN.textContent = baseArray.length;
      statCmp.textContent = st ? st.comparisons : 0;
      statStep.textContent = Math.max(0, stepIndex);
    }

    function applyFocus(id) {
      var result = id ? lastResults.find(function (r) { return r.id === id; }) : null;
      var w = result && result.witness && result.witness.tones ? result.witness.tones : null;
      focusTones = w;
      setHudFocus(w && result ? 'focus · ' + result.label + ' · ' + (result.value || '') : '');
      apply();
    }

    function apply() {
      var st = currentStep();
      var v = C.view(st);
      if (focusTones) {
        v.tones = focusTones;
        v.compare = null; v.pair = null; v.swap = null;
        v.verdict = null; v.equal = null; v.sameRef = null;
      }
      editor.show(st ? st.array : baseArray, v);

      var focused = panel.getFocus();
      lastResults = registry.evaluate(subject(), {});
      panel.update(lastResults, focused);

      renderHud(); renderOp(); renderPair(); renderCode(); updateStats();
    }

    function rebuild() {
      stop();
      steps = OPS[op].run(baseArray, {
        algorithm: algorithm,
        key: key,
        dir: dir,
        a: pairA,
        b: pairB,
      });
      stepIndex = 0;
      if (!steps.length) steps = [];
      algoRow.hidden = op !== 'sort';
      apply();
    }

    function onPick(index, record) {
      if (!record) return;
      focusCanvas();
      if (op === 'sort') { editor.flash(); return; }
      if (pickSlot === 0) { pairA = record.id; pickSlot = 1; }
      else { pairB = record.id; pickSlot = 0; }
      rebuild();
    }

    /* ---------------- controls ---------------- */
    function setOp(next) {
      if (!OPS[next] || next === op) return;
      op = next;
      pickSlot = 0;
      root.querySelectorAll('[data-op]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-op') === op)); });
      rebuild();
      editor.flash();
    }
    function setAlgorithm(next) {
      if (!C.ALGORITHMS[next] || next === algorithm) return;
      algorithm = next;
      root.querySelectorAll('[data-algo]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-algo') === algorithm)); });
      rebuild();
    }
    function setKey(next) {
      if (KEY_ORDER.indexOf(next) < 0 || next === key) return;
      key = next;
      root.querySelectorAll('[data-key]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-key') === key)); });
      rebuild();
    }
    function setDir(next) {
      if (next !== 'asc' && next !== 'desc') return;
      if (next === dir) return;
      dir = next;
      root.querySelectorAll('[data-dir]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-dir') === dir)); });
      rebuild();
    }
    function cycleKey() { setKey(KEY_ORDER[(KEY_ORDER.indexOf(key) + 1) % KEY_ORDER.length]); }
    function toggleDir() { setDir(dir === 'asc' ? 'desc' : 'asc'); }
    function setLang(next) { lang = next; renderCode(); }
    function setCode(on) {
      codeOn = !!on;
      codeWin.setAttribute('aria-hidden', String(!codeOn));
      if (codeToggle) codeToggle.setAttribute('aria-pressed', String(codeOn));
    }
    function newList() {
      stop();
      baseArray = C.shuffle(C.makeList());
      pickSlot = 0;
      rebuild();
      editor.flash();
    }

    /* ---------------- playback ---------------- */
    function play() {
      if (!steps.length) return;
      clearFocus();
      if (stepIndex >= steps.length - 1) stepIndex = 0;
      playing = true;
      apply();
      schedule();
    }
    function schedule() {
      clearTimeout(timer); timer = 0;
      if (!playing) return;
      timer = setTimeout(function () {
        if (!playing) return;
        if (stepIndex >= steps.length - 1) { stop(); apply(); return; }
        stepIndex++; apply();
        if (stepIndex >= steps.length - 1) { stop(); apply(); return; }
        schedule();
      }, speedDelay());
    }
    function speedDelay() {
      return (SPEEDS.filter(function (s) { return s.id === speed; })[0] || SPEEDS[1]).delay;
    }
    function stop() { playing = false; clearTimeout(timer); timer = 0; renderHud(); }
    function clearFocus() { focusTones = null; panel.focus(null); setHudFocus(''); }
    function stepOnce() {
      stop(); clearFocus();
      if (!steps.length) return;
      if (stepIndex >= steps.length - 1) return;
      stepIndex++; apply();
    }
    function reset() { stop(); clearFocus(); rebuild(); }

    /* ---------------- wiring ---------------- */
    root.querySelector('.exp-panel-left').addEventListener('click', function (event) {
      var opBtn = event.target.closest('[data-op]');
      if (opBtn) { setOp(opBtn.getAttribute('data-op')); return; }
      var algoBtn = event.target.closest('[data-algo]');
      if (algoBtn) { setAlgorithm(algoBtn.getAttribute('data-algo')); return; }
      var keyBtn = event.target.closest('[data-key]');
      if (keyBtn) { setKey(keyBtn.getAttribute('data-key')); return; }
      var dirBtn = event.target.closest('[data-dir]');
      if (dirBtn) { setDir(dirBtn.getAttribute('data-dir')); return; }
      var tg = event.target.closest('[data-toggle]');
      if (tg) { if (tg.getAttribute('data-toggle') === 'code') setCode(!codeOn); return; }
      var action = event.target.closest('[data-action]');
      if (!action) return;
      switch (action.getAttribute('data-action')) {
        case 'play': playing ? stop() : play(); break;
        case 'step': stepOnce(); break;
        case 'reset': reset(); break;
        case 'shuffle': newList(); break;
        default: break;
      }
    });
    /* A button keeps focus after a click; return it to the canvas so the shared
       playback keys keep working without a second click. */
    root.querySelector('.exp-panel-left').addEventListener('click', function (event) {
      if (event.target.closest('button')) focusCanvas();
    });
    codeClose.addEventListener('click', function () { setCode(false); focusCanvas(); });
    langEl.addEventListener('change', function () { setLang(langEl.value); });
    speedEl.addEventListener('change', function () { speed = speedEl.value; if (playing) schedule(); });

    /* Playback keys work anywhere except while typing or on a focused control
       (where space / arrows keep their native meaning). */
    document.addEventListener('keydown', function (event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      var target = event.target;
      if (target && (target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(target.tagName))) return;
      if (target && target.closest && target.closest('button, a, [role="button"]')) return;

      var k = event.key;
      if (OP_KEYS[k]) { event.preventDefault(); setOp(OP_KEYS[k]); return; }
      if (k === 'k' || k === 'K') { event.preventDefault(); cycleKey(); return; }
      if (k === 'd' || k === 'D') { event.preventDefault(); toggleDir(); return; }
      var playback = Lab.ui.playbackAction(event);
      if (playback === 'play') { event.preventDefault(); playing ? stop() : play(); }
      else if (playback === 'step') { event.preventDefault(); stepOnce(); }
      else if (playback === 'back') { event.preventDefault(); stop(); clearFocus(); if (stepIndex > 0) { stepIndex--; apply(); } }
      else if (k.toLowerCase() === 'r') { event.preventDefault(); reset(); }
      else if (k.toLowerCase() === 's') { event.preventDefault(); newList(); }
    });

    document.addEventListener('lab:experiment-open', function (event) {
      if (!event.detail || event.detail.id !== 'objects') return;
      editor.flash();
      focusCanvas();
    });

    root.querySelectorAll('[data-op]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-op') === op)); });
    root.querySelectorAll('[data-algo]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-algo') === algorithm)); });
    root.querySelectorAll('[data-key]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-key') === key)); });
    root.querySelectorAll('[data-dir]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-dir') === dir)); });

    rebuild();
    setCode(codeOn);

    return { editor: editor, panel: panel, setCollapsed: setCollapsed, play: play, stop: stop };
  }

  function boot() { document.querySelectorAll('[data-experiment="objects"]').forEach(mount); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  Lab.experiments = Lab.experiments || {};
  Lab.experiments.objects = { mount: mount };
})();
