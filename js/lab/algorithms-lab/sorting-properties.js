/*
 * Sorting properties — the algorithms-lab property pack for the Lab registry.
 *
 * Every definition is a plain object consumed by js/lab/registry.js:
 *   { id, label, group, hint, evaluate(subject) -> {status, value, detail, witness} }
 *
 * The subject is the current sort state:
 *   { array, algorithm, kind, n, step, steps, index, done }
 *
 * A witness is what the canvas draws when a property is focused:
 *   { bars: { position: { tone } } }
 *
 * This file knows about arrays and sorting. The registry does not.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  var S = (Lab.registry && Lab.registry.STATUS) || { PASS: 'pass', FAIL: 'fail', INFO: 'info', NA: 'na' };
  var sorting = Lab.sorting;

  function firstBreak(array) {
    for (var i = 1; i < array.length; i++) if (array[i - 1] > array[i]) return i;
    return -1;
  }

  function isPermutation(array) {
    var n = array.length;
    var seen = {};
    for (var i = 0; i < n; i++) {
      var v = array[i];
      if (v < 1 || v > n || seen[v]) return false;
      seen[v] = true;
    }
    return true;
  }

  var defs = [
    {
      id: 'size',
      label: 'elements',
      group: 'size',
      hint: 'how many values the array holds',
      evaluate: function (s) {
        return { status: S.INFO, value: s.n, detail: 'n' };
      },
    },
    {
      id: 'distinct',
      label: 'distinct values',
      group: 'size',
      hint: 'how many different values appear',
      evaluate: function (s) {
        var seen = {};
        (s.array || []).forEach(function (v) { seen[v] = true; });
        return { status: S.INFO, value: Object.keys(seen).length };
      },
    },
    {
      id: 'permutation',
      label: 'permutation 1..n',
      group: 'size',
      hint: 'are the values exactly 1..n with no repeats?',
      evaluate: function (s) {
        if (isPermutation(s.array || [])) return { status: S.PASS, value: 'yes', detail: 'each value once' };
        return { status: S.INFO, value: 'repeats', detail: 'values are not 1..n' };
      },
    },
    {
      id: 'comparisons',
      label: 'comparisons',
      group: 'cost',
      hint: 'how many element comparisons the run has made',
      evaluate: function (s) {
        return { status: S.INFO, value: s.step ? s.step.comparisons : 0, detail: 'so far' };
      },
    },
    {
      id: 'writes',
      label: 'writes',
      group: 'cost',
      hint: 'swaps and shifts performed so far',
      evaluate: function (s) {
        return { status: S.INFO, value: s.step ? s.step.writes : 0, detail: 'swaps + shifts' };
      },
    },
    {
      id: 'sorted',
      label: 'sorted',
      group: 'state',
      hint: 'is the whole array in non-decreasing order?',
      evaluate: function (s) {
        var array = s.array || [];
        if (!array.length) return { status: S.NA, value: '—' };
        if (sorting.isSorted(array)) return { status: S.PASS, value: 'yes', detail: 'non-decreasing' };
        var at = firstBreak(array);
        var bars = {};
        bars[at - 1] = { tone: 'compare' };
        bars[at] = { tone: 'compare' };
        return { status: S.FAIL, value: 'no', detail: 'a[' + (at - 1) + '] > a[' + at + ']', witness: { bars: bars } };
      },
    },
    {
      id: 'inversions',
      label: 'inversions',
      group: 'state',
      hint: 'pairs out of order — how far the array is from sorted',
      evaluate: function (s) {
        var array = s.array || [];
        if (array.length < 2) return { status: S.INFO, value: 0 };
        return { status: S.INFO, value: sorting.inversions(array), detail: 'pairs out of order' };
      },
    },
    {
      id: 'progress',
      label: 'locked in place',
      group: 'state',
      hint: 'positions already in their final place, as a percentage',
      evaluate: function (s) {
        var step = s.step || {};
        var n = s.n || 0;
        if (!n) return { status: S.NA, value: '—' };
        var locked = Math.min(n, (step.sortedPrefix || 0) + (step.sortedSuffix || 0));
        var pct = Math.round((locked / n) * 100);
        return { status: S.INFO, value: pct + '%', detail: locked + ' of ' + n + ' fixed' };
      },
    },
    {
      id: 'done',
      label: 'finished',
      group: 'state',
      hint: 'has the algorithm finished?',
      evaluate: function (s) {
        return s.done
          ? { status: S.PASS, value: 'yes', detail: 'run complete' }
          : { status: S.INFO, value: 'no', detail: 'step ' + (s.index || 0) + ' of ' + Math.max(0, (s.steps || 1) - 1) };
      },
    },
  ];

  Lab.sortingProperties = {
    defs: defs,
    all: function () { return defs.slice(); },
  };
})();