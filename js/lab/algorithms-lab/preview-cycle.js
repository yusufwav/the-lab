/*
 * Lab algorithms preview cycle — one non-interactive box that sorts and
 * searches on a loop.
 *
 * Mounts a single array editor with input off and, every few seconds, picks a
 * random algorithm (a sort or a search) and input arrangement, loads a fresh
 * array and plays a short run through the shared overlay mapping. Pure eye
 * candy: no input, pauses off-screen, freezes on a finished frame under reduced
 * motion.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  if (!Lab.sorting || !Lab.ui || !Lab.arrayEditor) return;

  var SORT = Lab.sorting;
  var SEARCH = Lab.searching || null;
  var STEP_MS = 540;
  var HOLD_MS = 1400;
  var MAX_STEPS = 16;

  function rand(list) { return list[Math.floor(Math.random() * list.length)]; }

  function cap(steps) {
    if (steps.length <= MAX_STEPS) return steps;
    var out = [], stride = steps.length / MAX_STEPS;
    for (var i = 0; i < MAX_STEPS; i++) out.push(steps[Math.min(steps.length - 1, Math.round(i * stride))]);
    out.push(steps[steps.length - 1]);
    return out;
  }

  function buildAct() {
    var n = 14;

    if (SEARCH && Math.random() < 0.45) {
      var sid = rand(SEARCH.ORDER);
      var skind = rand(['random', 'few', 'reversed']);
      var sbase = SORT.makeArray(skind, n);
      var starget = SEARCH.makeTarget(sbase, Math.random() < 0.5 ? 'present' : 'random');
      return { kind: 'search', id: sid, base: sbase, steps: cap(SEARCH.ALGORITHMS[sid].run(sbase, starget)) };
    }

    var id = rand(SORT.ORDER);
    var kind = rand(['random', 'nearly', 'few', 'reversed']);
    var base = SORT.makeArray(kind, n);
    return { kind: 'sort', id: id, base: base, steps: cap(SORT.ALGORITHMS[id].run(base)) };
  }

  function mount(canvas) {
    if (!canvas || canvas.dataset.mounted === 'true') return;
    canvas.dataset.mounted = 'true';

    var editor = Lab.arrayEditor.mount(canvas, { interactive: false });
    var act = null, idx = 0, timer = 0, visible = true;

    function apply() {
      if (!act) return;
      var step = act.steps[idx];
      editor.setArray(step.array);
      editor.setOverlay(act.kind === 'search' && SEARCH ? SEARCH.overlay(step, {}) : SORT.overlay(step, {}));
    }

    function schedule() {
      clearTimeout(timer);
      if (!visible || Lab.ui.reduced()) return;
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
      editor.setArray(act.base, { reveal: true });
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

    if (Lab.ui.reduced()) {
      act = buildAct();
      idx = act.steps.length - 1;
      editor.setArray(act.steps[idx].array, { reveal: false });
      editor.setOverlay(act.kind === 'search' && SEARCH ? SEARCH.overlay(act.steps[idx], {}) : SORT.overlay(act.steps[idx], {}));
    } else {
      next();
    }

    return { editor: editor };
  }

  function boot() {
    document.querySelectorAll('[data-sort-preview]').forEach(mount);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  Lab.sortingPreview = { mount: mount };
})();