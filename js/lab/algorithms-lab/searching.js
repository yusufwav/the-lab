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

  /* ---------------- jump search ---------------- */

  function jump(input, target) {
    var a = input.slice().sort(function (x, y) { return x - y; });
    var n = a.length;
    var steps = [];
    var comparisons = 0;
    var lo = 0, hi = n - 1;

    steps.push(baseStep(a, { note: 'start · sorted, look for ' + target, lo: lo, hi: hi }));
    if (!n) { steps.push(baseStep(a, { line: 'done', done: true, note: 'empty array' })); return steps; }

    var step = Math.max(1, Math.floor(Math.sqrt(n)));
    var prev = 0, curr = step;
    while (curr < n) {
      comparisons++;
      if (a[curr] === target) {
        steps.push(baseStep(a, { line: 'compare', probe: curr, lo: prev, hi: curr, comparisons: comparisons, note: 'check a[' + curr + '] = ' + a[curr] }));
        steps.push(baseStep(a, { line: 'found', probe: curr, found: curr, lo: prev, hi: curr, comparisons: comparisons, done: true, note: 'found ' + target + ' at ' + curr }));
        return steps;
      }
      steps.push(baseStep(a, { line: 'jump', probe: curr, lo: prev, hi: curr, comparisons: comparisons, note: 'a[' + curr + '] = ' + a[curr] + ' < ' + target + ' · jump' }));
      if (a[curr] > target) break;
      prev = curr;
      curr += step;
    }
    var end = Math.min(curr, n - 1);
    for (var i = prev; i <= end; i++) {
      comparisons++;
      steps.push(baseStep(a, { line: 'compare', probe: i, lo: prev, hi: end, comparisons: comparisons, note: 'check a[' + i + '] = ' + a[i] }));
      if (a[i] === target) {
        steps.push(baseStep(a, { line: 'found', probe: i, found: i, lo: prev, hi: end, comparisons: comparisons, done: true, note: 'found ' + target + ' at ' + i }));
        return steps;
      }
      if (a[i] > target) break;
    }
    steps.push(baseStep(a, { line: 'done', lo: prev, hi: end, comparisons: comparisons, done: true, found: null, note: target + ' is not in the array' }));
    return steps;
  }

  /* ---------------- interpolation search ---------------- */

  function interpolation(input, target) {
    var a = input.slice().sort(function (x, y) { return x - y; });
    var n = a.length;
    var steps = [];
    var comparisons = 0;
    var lo = 0, hi = n - 1;

    steps.push(baseStep(a, { note: 'start · sorted, look for ' + target, lo: lo, hi: hi }));
    while (lo <= hi && a[lo] <= target && target <= a[hi]) {
      comparisons++;
      steps.push(baseStep(a, { line: 'loop', probe: lo, lo: lo, hi: hi, comparisons: comparisons, note: 'range [' + lo + '..' + hi + ']' }));
      if (a[lo] === a[hi]) {
        if (a[lo] === target) {
          steps.push(baseStep(a, { line: 'found', probe: lo, found: lo, lo: lo, hi: hi, comparisons: comparisons, done: true, note: 'found ' + target + ' at ' + lo }));
          return steps;
        }
        break;
      }
      var pos = lo + Math.floor((hi - lo) * (target - a[lo]) / (a[hi] - a[lo]));
      comparisons++;
      steps.push(baseStep(a, { line: 'estimate', probe: pos, lo: lo, hi: hi, comparisons: comparisons, note: 'estimate index ' + pos }));
      comparisons++;
      steps.push(baseStep(a, { line: 'compare', probe: pos, lo: lo, hi: hi, comparisons: comparisons, note: 'check a[' + pos + '] = ' + a[pos] }));
      if (a[pos] === target) {
        steps.push(baseStep(a, { line: 'found', probe: pos, found: pos, lo: lo, hi: hi, comparisons: comparisons, done: true, note: 'found ' + target + ' at ' + pos }));
        return steps;
      }
      if (a[pos] < target) lo = pos + 1; else hi = pos - 1;
      steps.push(baseStep(a, { line: 'narrow', probe: pos, lo: lo, hi: hi, comparisons: comparisons, note: 'narrow to [' + lo + '..' + hi + ']' }));
    }
    steps.push(baseStep(a, { line: 'done', lo: lo, hi: hi, comparisons: comparisons, done: true, found: null, note: target + ' is not in the array' }));
    return steps;
  }

  /* ---------------- exponential search ---------------- */

  function exponential(input, target) {
    var a = input.slice().sort(function (x, y) { return x - y; });
    var n = a.length;
    var steps = [];
    var comparisons = 0;

    steps.push(baseStep(a, { note: 'start · sorted, look for ' + target }));
    if (!n) { steps.push(baseStep(a, { line: 'done', done: true, note: 'empty array' })); return steps; }

    var bound = 1;
    while (bound < n) {
      comparisons++;
      steps.push(baseStep(a, { line: 'bound', probe: bound, lo: 0, hi: Math.min(bound, n - 1), comparisons: comparisons, note: 'a[' + bound + '] = ' + a[bound] + (a[bound] < target ? ' < ' + target : ' ≥ ' + target) }));
      if (a[bound] >= target) break;
      bound *= 2;
    }
    var lo = Math.floor(bound / 2), hi = Math.min(bound, n - 1);
    steps.push(baseStep(a, { line: 'binary', lo: lo, hi: hi, comparisons: comparisons, note: 'binary search [' + lo + '..' + hi + ']' }));
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      comparisons++;
      steps.push(baseStep(a, { line: 'compare', probe: mid, lo: lo, hi: hi, comparisons: comparisons, note: 'check a[' + mid + '] = ' + a[mid] }));
      if (a[mid] === target) {
        steps.push(baseStep(a, { line: 'found', probe: mid, found: mid, lo: lo, hi: hi, comparisons: comparisons, done: true, note: 'found ' + target + ' at ' + mid }));
        return steps;
      }
      if (a[mid] < target) lo = mid + 1; else hi = mid - 1;
      steps.push(baseStep(a, { line: 'narrow', probe: mid, lo: lo, hi: hi, comparisons: comparisons, note: 'narrow to [' + lo + '..' + hi + ']' }));
    }
    steps.push(baseStep(a, { line: 'done', lo: lo, hi: hi, comparisons: comparisons, done: true, found: null, note: target + ' is not in the array' }));
    return steps;
  }

  /* ---------------- ternary search ---------------- */

  function ternary(input, target) {
    var a = input.slice().sort(function (x, y) { return x - y; });
    var n = a.length;
    var steps = [];
    var comparisons = 0;
    var lo = 0, hi = n - 1;

    steps.push(baseStep(a, { note: 'start · sorted, look for ' + target, lo: lo, hi: hi }));
    while (lo <= hi) {
      var third = Math.floor((hi - lo) / 3);
      var m1 = lo + third, m2 = hi - third;
      comparisons++;
      steps.push(baseStep(a, { line: 'mid', probe: m1, lo: lo, hi: hi, comparisons: comparisons, note: 'm1 = ' + m1 }));
      comparisons++;
      steps.push(baseStep(a, { line: 'mid', probe: m2, lo: lo, hi: hi, comparisons: comparisons, note: 'm2 = ' + m2 }));
      comparisons++;
      steps.push(baseStep(a, { line: 'compare', probe: m1, lo: lo, hi: hi, comparisons: comparisons, note: 'check a[' + m1 + '] = ' + a[m1] }));
      if (a[m1] === target) {
        steps.push(baseStep(a, { line: 'found', probe: m1, found: m1, lo: lo, hi: hi, comparisons: comparisons, done: true, note: 'found ' + target + ' at ' + m1 }));
        return steps;
      }
      comparisons++;
      steps.push(baseStep(a, { line: 'compare', probe: m2, lo: lo, hi: hi, comparisons: comparisons, note: 'check a[' + m2 + '] = ' + a[m2] }));
      if (a[m2] === target) {
        steps.push(baseStep(a, { line: 'found', probe: m2, found: m2, lo: lo, hi: hi, comparisons: comparisons, done: true, note: 'found ' + target + ' at ' + m2 }));
        return steps;
      }
      if (target < a[m1]) hi = m1 - 1;
      else if (target > a[m2]) lo = m2 + 1;
      else { lo = m1 + 1; hi = m2 - 1; }
      steps.push(baseStep(a, { line: 'narrow', lo: lo, hi: hi, comparisons: comparisons, note: 'narrow to [' + lo + '..' + hi + ']' }));
    }
    steps.push(baseStep(a, { line: 'done', lo: lo, hi: hi, comparisons: comparisons, done: true, found: null, note: target + ' is not in the array' }));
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
    jump: {
      id: 'jump', label: 'jump search', short: 'jump', group: 'search',
      hint: 'hop in sqrt(n) strides, then scan the block that must hold the target',
      run: jump,
    },
    interpolation: {
      id: 'interpolation', label: 'interpolation search', short: 'interp', group: 'search',
      hint: 'estimate the position from the values, assuming an even spread',
      run: interpolation,
    },
    exponential: {
      id: 'exponential', label: 'exponential search', short: 'expo', group: 'search',
      hint: 'double a bound to bracket the target, then binary search the range',
      run: exponential,
    },
    ternary: {
      id: 'ternary', label: 'ternary search', short: 'ternary', group: 'search',
      hint: 'split the range into thirds with two midpoints each step',
      run: ternary,
    },
  };

  var ORDER = ['linear', 'binary', 'jump', 'interpolation', 'exponential', 'ternary'];

  Lab.searching = {
    ALGORITHMS: ALGORITHMS,
    ORDER: ORDER,
    makeTarget: makeTarget,
    overlay: overlay,
    isSorted: isSorted,
  };
})();