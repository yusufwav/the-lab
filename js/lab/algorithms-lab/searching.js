/*
 * Lab searching engine — pure, DOM-free.
 *
 *   Lab.searching.ALGORITHMS               -> { linear, binary }
 *   Lab.searching.ALGORITHMS[id].run(a, t) -> step[]   (a pure list of snapshots)
 *   Lab.searching.makeTarget(array, mode)  -> number     (a value to look for)
 *   Lab.searching.overlay(step, opts)      -> { bars, dim }
 *
 * A step is one instant of the search:
 *   {
 *     array: number[],    the array being searched (sorted, for binary)
 *     line: string|null,  the logical source line to highlight (see searching-code.js)
 *     note: string,       a short human description
 *     probe: number|null, the index just inspected
 *     lo: number|null,    the low end of the still-possible range (binary)
 *     hi: number|null,    the high end of the still-possible range (binary)
 *     found: number|null, the index where the target was found
 *     comparisons: number,
 *     done: boolean
 *   }
 *
 * The engine knows nothing about canvases, panels or the algorithms page.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});

  function baseStep(array, extra) {
    var step = {
      array: array.slice(),
      line: null,
      note: '',
      probe: null,
      lo: null,
      hi: null,
      found: null,
      comparisons: 0,
      done: false,
    };
    if (extra) Object.keys(extra).forEach(function (k) { step[k] = extra[k]; });
    return step;
  }

  /* ---------------- linear search ---------------- */

  function linear(input, target) {
    var a = input.slice();
    var n = a.length;
    var steps = [];
    var comparisons = 0;

    steps.push(baseStep(a, { note: 'start · look for ' + target }));

    for (var i = 0; i < n; i++) {
      comparisons++;
      steps.push(baseStep(a, {
        line: 'check', probe: i, comparisons: comparisons,
        note: 'check a[' + i + '] = ' + a[i],
      }));
      if (a[i] === target) {
        steps.push(baseStep(a, {
          line: 'found', probe: i, found: i, comparisons: comparisons, done: true,
          note: 'found ' + target + ' at index ' + i,
        }));
        return steps;
      }
    }

    steps.push(baseStep(a, {
      line: 'done', comparisons: comparisons, done: true, found: null,
      note: target + ' is not in the array',
    }));
    return steps;
  }

  /* ---------------- binary search ---------------- */

  function binary(input, target) {
    var a = input.slice().sort(function (x, y) { return x - y; });
    var n = a.length;
    var steps = [];
    var comparisons = 0;
    var lo = 0, hi = n - 1;

    steps.push(baseStep(a, {
      note: 'start · sorted, look for ' + target, lo: lo, hi: hi,
    }));

    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      comparisons++;
      steps.push(baseStep(a, {
        line: 'compare', probe: mid, lo: lo, hi: hi, comparisons: comparisons,
        note: 'check a[' + mid + '] = ' + a[mid],
      }));
      if (a[mid] === target) {
        steps.push(baseStep(a, {
          line: 'found', probe: mid, found: mid, lo: lo, hi: hi,
          comparisons: comparisons, done: true,
          note: 'found ' + target + ' at index ' + mid,
        }));
        return steps;
      }
      if (a[mid] < target) {
        lo = mid + 1;
        steps.push(baseStep(a, {
          line: 'narrow', probe: mid, lo: lo, hi: hi, comparisons: comparisons,
          note: target + ' is to the right · lo = ' + lo,
        }));
      } else {
        hi = mid - 1;
        steps.push(baseStep(a, {
          line: 'narrow', probe: mid, lo: lo, hi: hi, comparisons: comparisons,
          note: target + ' is to the left · hi = ' + hi,
        }));
      }
    }

    steps.push(baseStep(a, {
      line: 'done', lo: lo, hi: hi, comparisons: comparisons, done: true, found: null,
      note: target + ' is not in the array',
    }));
    return steps;
  }

  /* ---------------- target selection ---------------- */

  function makeTarget(array, mode) {
    var n = array.length;
    if (!n) return 1;
    var min = Math.min.apply(null, array);
    var max = Math.max.apply(null, array);
    if (mode === 'absent') {
      /* a value just outside the range, guaranteed missing */
      return max + 1;
    }
    if (mode === 'random') {
      return min + Math.floor(Math.random() * (max - min + 3));
    }
    /* default: a value that is present */
    return array[Math.floor(Math.random() * n)];
  }

  /* ---------------- overlay mapping ---------------- */

  function overlay(step, opts) {
    if (!step) return { bars: {}, dim: false };
    var bars = {};
    var n = step.array.length;
    var i;

    if (step.lo != null && step.hi != null) {
      for (i = 0; i < n; i++) {
        if (i < step.lo || i > step.hi) bars[i] = { tone: 'ruledout' };
      }
    }
    if (step.probe != null && step.probe >= 0 && step.probe < n) bars[step.probe] = { tone: 'probe' };
    if (step.found != null && step.found >= 0 && step.found < n) bars[step.found] = { tone: 'found' };

    return { bars: bars, dim: !!opts && opts.dim };
  }

  function isSorted(array) {
    for (var i = 1; i < array.length; i++) if (array[i - 1] > array[i]) return false;
    return true;
  }

  var ALGORITHMS = {
    linear: {
      id: 'linear', label: 'linear search', short: 'linear', group: 'search',
      hint: 'check each element in turn until the target turns up',
      run: linear,
    },
    binary: {
      id: 'binary', label: 'binary search', short: 'binary', group: 'search',
      hint: 'halve the sorted range, discarding the side that cannot hold the target',
      run: binary,
    },
  };

  var ORDER = ['linear', 'binary'];

  Lab.searching = {
    ALGORITHMS: ALGORITHMS,
    ORDER: ORDER,
    makeTarget: makeTarget,
    overlay: overlay,
    isSorted: isSorted,
  };
})();