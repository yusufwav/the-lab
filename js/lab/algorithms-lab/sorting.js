/*
 * Lab sorting engine — pure, DOM-free.
 *
 *   Lab.sorting.makeArray(kind, n)        -> number[]   (an input arrangement)
 *   Lab.sorting.ALGORITHMS                -> { bubble, insertion, selection }
 *   Lab.sorting.ALGORITHMS[id].run(a)     -> step[]     (a pure list of snapshots)
 *   Lab.sorting.overlay(step, opts)       -> { bars, dim }  (what the canvas draws)
 *
 * A step is one instant of the algorithm, always a pure function of the input:
 *   {
 *     array: number[],      the array as it stands after this step
 *     line: number,         the source line to highlight (0-based, -1 for none)
 *     note: string,         a short human description of what just happened
 *     compare: number[],    positions being compared
 *     swap: number[],       positions just exchanged
 *     shift: {from,to}|null a value shifted from -> to (insertion)
 *     key: number|null,     the held key position (insertion)
 *     min: number|null,     the running minimum position (selection)
 *     sortedPrefix: number, leading positions that are in their final place
 *     sortedSuffix: number, trailing positions that are in their final place
 *     comparisons: number,  cumulative comparisons so far
 *     writes: number,       cumulative swaps + shifts so far
 *     done: boolean
 *   }
 *
 * The engine knows nothing about canvases, panels or the algorithms page. The
 * same steps drive the toolbox, the cycling preview and the property panel.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});

  /* ---------------- input arrangements ---------------- */

  var KINDS = [
    { id: 'random', label: 'random', blurb: 'a shuffled permutation' },
    { id: 'nearly', label: 'nearly sorted', blurb: 'sorted, then a few swaps' },
    { id: 'sorted', label: 'sorted', blurb: 'already in order' },
    { id: 'reversed', label: 'reversed', blurb: 'worst case for bubble' },
    { id: 'few', label: 'few unique', blurb: 'many repeated values' },
  ];

  function shuffle(list) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = list[i]; list[i] = list[j]; list[j] = t;
    }
    return list;
  }

  function makeArray(kind, n) {
    n = Math.max(1, n | 0);
    var base = [];
    for (var i = 0; i < n; i++) base.push(i + 1);

    if (kind === 'sorted') return base;
    if (kind === 'reversed') return base.slice().reverse();
    if (kind === 'few') {
      /* values drawn from a small palette, so duplicates are common */
      var palette = [2, 4, 6, 8];
      var out = [];
      for (var k = 0; k < n; k++) out.push(palette[Math.floor(Math.random() * palette.length)]);
      return out;
    }
    if (kind === 'nearly') {
      var nearly = base.slice();
      var swaps = Math.max(1, Math.round(n / 5));
      for (var s = 0; s < swaps; s++) {
        var a = Math.floor(Math.random() * n);
        var b = Math.floor(Math.random() * n);
        var t = nearly[a]; nearly[a] = nearly[b]; nearly[b] = t;
      }
      return nearly;
    }
    /* default: random */
    return shuffle(base.slice());
  }

  /* ---------------- step helpers ---------------- */

  function baseStep(array, extra) {
    var step = {
      array: array.slice(),
      line: -1,
      note: '',
      compare: [],
      swap: [],
      shift: null,
      key: null,
      min: null,
      sortedPrefix: 0,
      sortedSuffix: 0,
      comparisons: 0,
      writes: 0,
      done: false,
    };
    if (extra) Object.keys(extra).forEach(function (k) { step[k] = extra[k]; });
    return step;
  }

  /* ---------------- bubble sort ---------------- */

  var BUBBLE_CODE = [
    'for i in 0 .. n-1:',
    '  swapped = false',
    '  for j in 0 .. n-2-i:',
    '    if a[j] > a[j+1]:',
    '      swap a[j], a[j+1]',
    '      swapped = true',
    '  if not swapped: break',
  ];

  function bubble(input) {
    var a = input.slice();
    var n = a.length;
    var steps = [];
    var comparisons = 0;
    var writes = 0;
    var sortedSuffix = 0;

    steps.push(baseStep(a, { note: 'start', sortedSuffix: 0 }));

    for (var i = 0; i < n - 1; i++) {
      var swapped = false;
      for (var j = 0; j < n - 1 - i; j++) {
        comparisons++;
        steps.push(baseStep(a, {
          line: 2, compare: [j, j + 1], comparisons: comparisons, writes: writes,
          sortedSuffix: sortedSuffix, note: 'compare a[' + j + '] and a[' + (j + 1) + ']',
        }));
        if (a[j] > a[j + 1]) {
          var t = a[j]; a[j] = a[j + 1]; a[j + 1] = t;
          writes++;
          swapped = true;
          steps.push(baseStep(a, {
            line: 4, swap: [j, j + 1], comparisons: comparisons, writes: writes,
            sortedSuffix: sortedSuffix, note: 'swap a[' + j + '] and a[' + (j + 1) + ']',
          }));
        }
      }
      sortedSuffix = i + 1;
      steps.push(baseStep(a, {
        line: 6, comparisons: comparisons, writes: writes, sortedSuffix: sortedSuffix,
        note: 'pass ' + (i + 1) + ' done · a[' + (n - 1 - i) + '] is fixed',
      }));
      if (!swapped) break;
    }

    steps.push(baseStep(a, {
      line: 6, comparisons: comparisons, writes: writes, sortedPrefix: n, sortedSuffix: n,
      note: 'sorted', done: true,
    }));
    return steps;
  }

  /* ---------------- selection sort ---------------- */

  var SELECTION_CODE = [
    'for i in 0 .. n-1:',
    '  min = i',
    '  for j in i+1 .. n-1:',
    '    if a[j] < a[min]:',
    '      min = j',
    '  swap a[i], a[min]',
  ];

  function selection(input) {
    var a = input.slice();
    var n = a.length;
    var steps = [];
    var comparisons = 0;
    var writes = 0;

    steps.push(baseStep(a, { note: 'start' }));

    for (var i = 0; i < n - 1; i++) {
      var min = i;
      steps.push(baseStep(a, {
        line: 1, min: min, sortedPrefix: i, comparisons: comparisons, writes: writes,
        note: 'assume a[' + i + '] is the minimum',
      }));
      for (var j = i + 1; j < n; j++) {
        comparisons++;
        steps.push(baseStep(a, {
          line: 3, min: min, compare: [j, min], sortedPrefix: i,
          comparisons: comparisons, writes: writes,
          note: 'compare a[' + j + '] with a[' + min + ']',
        }));
        if (a[j] < a[min]) {
          min = j;
          steps.push(baseStep(a, {
            line: 4, min: min, sortedPrefix: i, comparisons: comparisons, writes: writes,
            note: 'new minimum a[' + min + '] = ' + a[min],
          }));
        }
      }
      if (min !== i) {
        var t = a[i]; a[i] = a[min]; a[min] = t;
        writes++;
        steps.push(baseStep(a, {
          line: 5, swap: [i, min], sortedPrefix: i, comparisons: comparisons, writes: writes,
          note: 'swap a[' + i + '] and a[' + min + ']',
        }));
      }
      steps.push(baseStep(a, {
        line: 5, sortedPrefix: i + 1, comparisons: comparisons, writes: writes,
        note: 'position ' + i + ' is fixed',
      }));
    }

    steps.push(baseStep(a, {
      line: 5, sortedPrefix: n, comparisons: comparisons, writes: writes,
      note: 'sorted', done: true,
    }));
    return steps;
  }

  /* ---------------- insertion sort ---------------- */

  var INSERTION_CODE = [
    'for i in 1 .. n-1:',
    '  key = a[i]',
    '  j = i - 1',
    '  while j >= 0 and a[j] > key:',
    '    a[j+1] = a[j]',
    '    j = j - 1',
    '  a[j+1] = key',
  ];

  function insertion(input) {
    var a = input.slice();
    var n = a.length;
    var steps = [];
    var comparisons = 0;
    var writes = 0;

    steps.push(baseStep(a, { note: 'start', sortedPrefix: n > 0 ? 1 : 0 }));

    for (var i = 1; i < n; i++) {
      var key = a[i];
      var j = i - 1;
      steps.push(baseStep(a, {
        line: 1, key: i, sortedPrefix: i, comparisons: comparisons, writes: writes,
        note: 'key = a[' + i + '] = ' + key,
      }));
      while (j >= 0) {
        comparisons++;
        steps.push(baseStep(a, {
          line: 3, key: i, compare: [j, i], sortedPrefix: i,
          comparisons: comparisons, writes: writes,
          note: 'compare a[' + j + '] with key ' + key,
        }));
        if (a[j] > key) {
          a[j + 1] = a[j];
          writes++;
          steps.push(baseStep(a, {
            line: 4, key: i, shift: { from: j, to: j + 1 }, sortedPrefix: i,
            comparisons: comparisons, writes: writes,
            note: 'shift a[' + j + '] right to ' + (j + 1),
          }));
          j--;
        } else {
          break;
        }
      }
      a[j + 1] = key;
      writes++;
      steps.push(baseStep(a, {
        line: 6, key: j + 1, sortedPrefix: i + 1, comparisons: comparisons, writes: writes,
        note: 'insert key at ' + (j + 1),
      }));
    }

    steps.push(baseStep(a, {
      line: 6, sortedPrefix: n, comparisons: comparisons, writes: writes,
      note: 'sorted', done: true,
    }));
    return steps;
  }

  /* ---------------- registry ---------------- */

  var ALGORITHMS = {
    bubble: {
      id: 'bubble', label: 'bubble sort', short: 'bubble', group: 'sort',
      hint: 'compare neighbours and swap the larger one rightward',
      code: BUBBLE_CODE, run: bubble,
    },
    selection: {
      id: 'selection', label: 'selection sort', short: 'selection', group: 'sort',
      hint: 'find the smallest of the rest and move it into place',
      code: SELECTION_CODE, run: selection,
    },
    insertion: {
      id: 'insertion', label: 'insertion sort', short: 'insertion', group: 'sort',
      hint: 'grow a sorted prefix, shifting larger values right',
      code: INSERTION_CODE, run: insertion,
    },
  };

  var ORDER = ['bubble', 'selection', 'insertion'];

  /* ---------------- overlay mapping ----------------
   * Turn a step into the per-position tones the canvas eases toward. Later
   * assignments win, so the emphatic roles (swap, compare) sit above the
   * quiet ones (sorted). */
  function overlay(step, opts) {
    if (!step) return { bars: {}, dim: false };
    var bars = {};
    var n = step.array.length;
    var i;

    for (i = n - step.sortedSuffix; i < n; i++) if (i >= 0) bars[i] = { tone: 'sorted' };
    for (i = 0; i < step.sortedPrefix; i++) bars[i] = { tone: 'sorted' };

    if (step.min != null) bars[step.min] = { tone: 'min' };
    if (step.key != null && step.key >= 0 && step.key < n) bars[step.key] = { tone: 'key' };

    step.compare.forEach(function (p) { if (p >= 0 && p < n) bars[p] = { tone: 'compare' }; });
    step.swap.forEach(function (p) { if (p >= 0 && p < n) bars[p] = { tone: 'swap' }; });
    if (step.shift) bars[step.shift.to] = { tone: 'swap' };

    return { bars: bars, dim: !!opts && opts.dim };
  }

  /* is the whole array in non-decreasing order? */
  function isSorted(array) {
    for (var i = 1; i < array.length; i++) if (array[i - 1] > array[i]) return false;
    return true;
  }

  /* number of out-of-order pairs (a simple inversion count) */
  function inversions(array) {
    var count = 0;
    for (var i = 0; i < array.length; i++) {
      for (var j = i + 1; j < array.length; j++) if (array[i] > array[j]) count++;
    }
    return count;
  }

  Lab.sorting = {
    KINDS: KINDS,
    ALGORITHMS: ALGORITHMS,
    ORDER: ORDER,
    makeArray: makeArray,
    overlay: overlay,
    isSorted: isSorted,
    inversions: inversions,
  };
})();