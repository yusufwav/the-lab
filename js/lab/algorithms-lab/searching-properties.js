/*
 * Searching properties — the algorithms-lab property pack for the Lab registry.
 *
 * The subject is the current search state:
 *   { array, target, algorithm, n, step, done }
 *
 * A witness is what the canvas draws when a property is focused:
 *   { bars: { position: { tone } } }
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  var S = (Lab.registry && Lab.registry.STATUS) || { PASS: 'pass', FAIL: 'fail', INFO: 'info', NA: 'na' };
  var searching = Lab.searching;

  function firstBreak(array) {
    for (var i = 1; i < array.length; i++) if (array[i - 1] > array[i]) return i;
    return -1;
  }

  var defs = [
    {
      id: 'size',
      label: 'elements',
      group: 'size',
      hint: 'how many values are being searched',
      evaluate: function (s) { return { status: S.INFO, value: s.n, detail: 'n' }; },
    },
    {
      id: 'target',
      label: 'target',
      group: 'size',
      hint: 'the value being looked for',
      evaluate: function (s) { return { status: S.INFO, value: s.target, detail: 'find this' }; },
    },
    {
      id: 'comparisons',
      label: 'comparisons',
      group: 'cost',
      hint: 'how many element checks the search has made',
      evaluate: function (s) { return { status: S.INFO, value: s.step ? s.step.comparisons : 0, detail: 'so far' }; },
    },
    {
      id: 'position',
      label: 'current index',
      group: 'cost',
      hint: 'the index just inspected',
      evaluate: function (s) {
        var p = s.step ? s.step.probe : null;
        if (p == null) return { status: S.INFO, value: '—' };
        var bars = {}; bars[p] = { tone: 'probe' };
        return { status: S.INFO, value: p, detail: 'a[' + p + '] = ' + s.array[p], witness: { bars: bars } };
      },
    },
    {
      id: 'remaining',
      label: 'range left',
      group: 'cost',
      hint: 'how many positions the search still considers (binary)',
      evaluate: function (s) {
        var st = s.step;
        if (!st || st.lo == null || st.hi == null) return { status: S.NA, value: '—', detail: 'linear scans all' };
        var left = Math.max(0, st.hi - st.lo + 1);
        return { status: S.INFO, value: left, detail: '[' + st.lo + '..' + st.hi + ']' };
      },
    },
    {
      id: 'found',
      label: 'found',
      group: 'state',
      hint: 'was the target found, and where?',
      evaluate: function (s) {
        var st = s.step;
        if (st && st.found != null) {
          var bars = {}; bars[st.found] = { tone: 'found' };
          return { status: S.PASS, value: 'yes · ' + st.found, detail: 'index ' + st.found, witness: { bars: bars } };
        }
        if (s.done) return { status: S.FAIL, value: 'no', detail: 'not present' };
        return { status: S.INFO, value: '—', detail: 'searching' };
      },
    },
    {
      id: 'sorted',
      label: 'sorted',
      group: 'state',
      hint: 'is the array in non-decreasing order? (binary search needs it)',
      evaluate: function (s) {
        var array = s.array || [];
        if (!array.length) return { status: S.NA, value: '—' };
        if (searching.isSorted(array)) return { status: S.PASS, value: 'yes', detail: 'non-decreasing' };
        var at = firstBreak(array);
        var bars = {}; bars[at - 1] = { tone: 'probe' }; bars[at] = { tone: 'probe' };
        return { status: S.FAIL, value: 'no', detail: 'a[' + (at - 1) + '] > a[' + at + ']', witness: { bars: bars } };
      },
    },
    {
      id: 'done',
      label: 'finished',
      group: 'state',
      hint: 'has the search finished?',
      evaluate: function (s) {
        return s.done
          ? { status: S.PASS, value: 'yes', detail: 'search complete' }
          : { status: S.INFO, value: 'no', detail: 'step ' + (s.index || 0) + ' of ' + Math.max(0, (s.steps || 1) - 1) };
      },
    },
  ];

  Lab.searchingProperties = {
    defs: defs,
    all: function () { return defs.slice(); },
  };
})();