/*
 * Comparators properties — the algorithms-lab property pack for objects.
 *
 * The subject is the current comparison state:
 *   { array, base, key, dir, op, algorithm, n, step, index, steps, done }
 *
 * A witness is what the card canvas draws when a property is focused:
 *   { tones: { position: { tone } } }
 *
 * The pack reads only through Lab.comparators; the registry stays generic.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  var S = (Lab.registry && Lab.registry.STATUS) || { PASS: 'pass', FAIL: 'fail', INFO: 'info', NA: 'na' };
  var C = Lab.comparators;

  function tones(pairs) {
    var out = {};
    (pairs || []).forEach(function (i) { if (i != null) out[i] = { tone: 'compare' }; });
    return out;
  }

  function verdictWords(v) {
    return v < 0 ? 'before' : v > 0 ? 'after' : 'equal';
  }

  function keyLabel(key) {
    return key === 'id' ? 'id' : key;
  }

  var defs = [
    {
      id: 'objects', label: 'objects', group: 'subject', hint: 'how many records are in the array',
      evaluate: function (s) { return { status: S.INFO, value: s.n, detail: 'records' }; },
    },
    {
      id: 'key', label: 'key', group: 'subject', hint: 'the field CompareTo reads',
      evaluate: function (s) {
        var ties = C.equalKeyPairs(s.array, s.key);
        return { status: S.INFO, value: keyLabel(s.key), detail: ties ? ties + ' tied pair' + (ties === 1 ? '' : 's') : 'all distinct' };
      },
    },
    {
      id: 'order', label: 'order', group: 'subject', hint: 'ascending or descending; descending negates the comparator',
      evaluate: function (s) { return { status: S.INFO, value: s.dir === 'desc' ? 'descending' : 'ascending' }; },
    },
    {
      id: 'comparisons', label: 'comparisons', group: 'cost', hint: 'CompareTo calls made so far',
      evaluate: function (s) { return { status: S.INFO, value: s.step ? s.step.comparisons : 0, detail: 'so far' }; },
    },
    {
      id: 'sorted', label: 'sorted', group: 'state', hint: 'is every adjacent pair in comparator order?',
      evaluate: function (s) {
        var a = s.array || [];
        if (a.length < 2) return { status: S.NA, value: '—' };
        for (var i = 1; i < a.length; i++) {
          if (C.compare(a[i - 1], a[i], s.key, s.dir) > 0) {
            var w = {}; w[i - 1] = { tone: 'mismatch' }; w[i] = { tone: 'mismatch' };
            return { status: S.FAIL, value: 'no', detail: 'pair ' + (i - 1) + ' · ' + i + ' out of order', witness: { tones: w } };
          }
        }
        return { status: S.PASS, value: 'yes', detail: 'n − 1 comparisons at most' };
      },
    },
    {
      id: 'stable', label: 'stable', group: 'state', hint: 'do records with equal keys keep their original relative order?',
      evaluate: function (s) {
        if (s.op !== 'sort') return { status: S.NA, value: '—', detail: 'sort only' };
        var ties = C.equalKeyPairs(s.array, s.key);
        if (!ties) return { status: S.NA, value: '—', detail: 'no equal keys' };
        var kept = C.stabilityKept(s.array, s.base, s.key);
        return {
          status: kept ? S.PASS : S.FAIL,
          value: kept ? 'yes' : 'no',
          detail: kept ? 'equal keys kept their order' : (s.algorithm === 'selection' ? 'selection swapped equal keys' : 'equal keys moved'),
        };
      },
    },
    {
      id: 'verdict', label: 'verdict', group: 'result', hint: 'the oriented CompareTo result for the two chosen objects',
      evaluate: function (s) {
        var st = s.step;
        if (s.op !== 'compare' && !(st && st.verdict != null)) return { status: S.NA, value: '—', detail: 'compare only' };
        if (!st || st.verdict == null) return { status: S.INFO, value: '—', detail: 'working' };
        var w = tones(st.pair || st.compare);
        return { status: S.INFO, value: C.verdictText(st.verdict), detail: verdictWords(st.verdict), witness: { tones: w } };
      },
    },
    {
      id: 'equality', label: 'equals', group: 'result', hint: 'value equality, not object identity',
      evaluate: function (s) {
        var st = s.step;
        if (s.op !== 'equals') return { status: S.NA, value: '—', detail: 'equals only' };
        if (!st || st.equal == null) return { status: S.INFO, value: '—', detail: 'working' };
        var w = tones(st.pair);
        return { status: st.equal ? S.PASS : S.FAIL, value: st.equal ? 'true' : 'false', detail: st.equal ? 'same fields' : 'different fields', witness: { tones: w } };
      },
    },
    {
      id: 'identity', label: 'same ref', group: 'result', hint: 'are the two variables the very same object?',
      evaluate: function (s) {
        var st = s.step;
        if (s.op !== 'equals') return { status: S.NA, value: '—', detail: 'equals only' };
        if (!st || st.sameRef == null) return { status: S.INFO, value: '—', detail: 'working' };
        var w = tones(st.pair);
        return { status: st.sameRef ? S.PASS : S.INFO, value: st.sameRef ? 'true' : 'false', detail: st.sameRef ? 'one object' : 'two objects', witness: { tones: w } };
      },
    },
    {
      id: 'done', label: 'finished', group: 'state', hint: 'has the run reached its last step?',
      evaluate: function (s) {
        return s.done ? { status: S.PASS, value: 'yes', detail: 'complete' } : { status: S.INFO, value: 'no', detail: 'step ' + (s.index || 0) + ' of ' + Math.max(0, (s.steps || 1) - 1) };
      },
    },
  ];

  Lab.comparatorsProperties = {
    defs: defs,
    all: function () { return defs.slice(); },
  };
})();
