/*
 * Data-structures properties — the algorithms-lab property pack for the registry.
 *
 * The subject is the current operation state:
 *   { array, param, op, n, step, indexList, index, steps, done }
 *
 * A witness is what the canvas draws when a property is focused:
 *   { bars: { position: { tone } } }
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  var S = (Lab.registry && Lab.registry.STATUS) || { PASS: 'pass', FAIL: 'fail', INFO: 'info', NA: 'na' };

  function isSorted(array) {
    for (var i = 1; i < array.length; i++) if (array[i - 1] > array[i]) return false;
    return true;
  }

  var defs = [
    {
      id: 'size',
      label: 'elements',
      group: 'size',
      hint: 'how many values the list holds',
      evaluate: function (s) { return { status: S.INFO, value: s.n, detail: 'size' }; },
    },
    {
      id: 'value',
      label: 'value',
      group: 'size',
      hint: 'the value being added or looked for',
      evaluate: function (s) { return { status: S.INFO, value: s.param.value, detail: 'operand' }; },
    },
    {
      id: 'index',
      label: 'index',
      group: 'size',
      hint: 'the position used by insert-at / remove',
      evaluate: function (s) {
        if (s.param.index == null) return { status: S.NA, value: '—' };
        return { status: S.INFO, value: s.param.index, detail: 'position' };
      },
    },
    {
      id: 'comparisons',
      label: 'comparisons',
      group: 'cost',
      hint: 'element comparisons the operation has made',
      evaluate: function (s) { return { status: S.INFO, value: s.step ? s.step.comparisons : 0, detail: 'so far' }; },
    },
    {
      id: 'sorted',
      label: 'list sorted',
      group: 'state',
      hint: 'is the list in non-decreasing order?',
      evaluate: function (s) {
        var a = s.array || [];
        if (!a.length) return { status: S.NA, value: '—' };
        if (isSorted(a)) return { status: S.PASS, value: 'yes' };
        return { status: S.FAIL, value: 'no', detail: 'unsorted' };
      },
    },
    {
      id: 'indexSorted',
      label: 'index sorted',
      group: 'state',
      hint: 'is the index list ordered by value? (index lookup)',
      evaluate: function (s) {
        var idx = s.indexList;
        if (!idx || !idx.length) return { status: S.NA, value: '—', detail: 'not an index op' };
        for (var i = 1; i < idx.length; i++) if (s.array[idx[i - 1]] > s.array[idx[i]]) return { status: S.FAIL, value: 'no' };
        return { status: S.PASS, value: 'yes', detail: idx.length + ' entries' };
      },
    },
    {
      id: 'found',
      label: 'found',
      group: 'state',
      hint: 'was the value found, and at which data index?',
      evaluate: function (s) {
        var st = s.step;
        if (st && st.found != null) {
          var bars = {}; bars[st.found] = { tone: 'found' };
          return { status: S.PASS, value: 'yes · ' + st.found, detail: 'data index ' + st.found, witness: { bars: bars } };
        }
        if (s.done) return { status: S.FAIL, value: 'no', detail: 'not present' };
        return { status: S.INFO, value: '—', detail: 'working' };
      },
    },
    {
      id: 'done',
      label: 'finished',
      group: 'state',
      hint: 'has the operation finished?',
      evaluate: function (s) {
        return s.done
          ? { status: S.PASS, value: 'yes', detail: 'complete' }
          : { status: S.INFO, value: 'no', detail: 'step ' + (s.index || 0) + ' of ' + Math.max(0, (s.steps || 1) - 1) };
      },
    },
  ];

  Lab.dataStructuresProperties = {
    defs: defs,
    all: function () { return defs.slice(); },
  };
})();