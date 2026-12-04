/*
 * Lab comparators engine — pure, DOM-free.  (objects & comparators)
 *
 * The subject is an array of objects (records) ordered with CompareTo. The
 * experiment is about the comparison, not the sort:
 *
 *   - each record is a small object with a name, a score and an id;
 *   - CompareTo reads one field (the key) and returns -1, 0 or +1;
 *   - sorting by that key reorders the records, never the fields;
 *   - two distinct records can be Equal by value but not the same reference.
 *
 *   Lab.comparators.OPERATIONS[id].run(array, param) -> step[]
 *   Lab.comparators.view(step) -> the object-editor view
 *
 * A step is one instant:
 *   {
 *     array: record[],      the objects in their current order
 *     line: string|null,    logical source line (comparators-code.js)
 *     note: string,
 *     compare: [i,j]|null,  the two positions being compared
 *     verdict: -1|0|1|null, the oriented CompareTo result
 *     swap: [i,j]|null,     the two positions exchanged in this step
 *     min: number|null,     the current minimum (selection)
 *     candidate: number|null, the candidate just compared (selection)
 *     pair: [i,j]|null,     a settled comparison pair (compare / equals)
 *     equal: boolean|null,  value equality (equals)
 *     sameRef: boolean|null, reference equality (equals)
 *     sortedPrefix: number, first k positions locked
 *     sortedSuffix: number, last k positions locked
 *     comparisons, writes,
 *     done: boolean
 *   }
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});

  /* ---------------- the records ---------------- */

  var PEOPLE = [
    { id: 1, name: 'Ada', score: 88 },
    { id: 2, name: 'Blaise', score: 74 },
    { id: 3, name: 'Curie', score: 96 },
    { id: 4, name: 'Dijkstra', score: 88 },
    { id: 5, name: 'Euler', score: 61 },
    { id: 6, name: 'Fourier', score: 74 },
    { id: 7, name: 'Gauss', score: 99 },
    { id: 8, name: 'Hopper', score: 82 },
    { id: 9, name: 'Ada', score: 88 },
  ];

  function makeList() {
    return PEOPLE.map(function (p) { return { id: p.id, name: p.name, score: p.score }; });
  }

  function shuffle(list) {
    var a = (list || []).slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function clone(list) {
    return (list || []).map(function (p) { return { id: p.id, name: p.name, score: p.score }; });
  }

  /* ---------------- comparison ---------------- */

  var KEYS = [
    { id: 'name', label: 'name', hint: 'compare the string name' },
    { id: 'score', label: 'score', hint: 'compare the numeric score' },
    { id: 'id', label: 'id', hint: 'compare the object id' },
  ];

  var DIRECTIONS = [
    { id: 'asc', label: 'ascending', hint: 'smallest first' },
    { id: 'desc', label: 'descending', hint: 'largest first' },
  ];

  function field(record, key) {
    if (key === 'name') return record.name;
    if (key === 'score') return record.score;
    return record.id;
  }

  function rawCompare(x, y, key) {
    var a = field(x, key), b = field(y, key);
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function orient(value, dir) {
    return dir === 'desc' ? -value : value;
  }

  function compare(x, y, key, dir) {
    return orient(rawCompare(x, y, key || 'score'), dir || 'asc');
  }

  function valueEquals(x, y) {
    return !!x && !!y && x.name === y.name && x.score === y.score;
  }

  function sameRef(x, y) { return x === y; }

  function label(record) {
    return record.name + ' #' + record.id;
  }

  function verdictText(v) {
    return v < 0 ? '-1' : v > 0 ? '+1' : '0';
  }

  function verdictWords(v) {
    return v < 0 ? 'comes before' : v > 0 ? 'comes after' : 'equal';
  }

  /* is the array ordered by the key? */
  function isSorted(array, key, dir) {
    for (var i = 1; i < array.length; i++) {
      if (compare(array[i - 1], array[i], key, dir) > 0) return false;
    }
    return true;
  }

  /* how many pairs of records share the current key */
  function equalKeyPairs(array, key) {
    var counts = {}, pairs = 0;
    (array || []).forEach(function (p) {
      var k = String(field(p, key));
      counts[k] = (counts[k] || 0) + 1;
    });
    Object.keys(counts).forEach(function (k) {
      var n = counts[k];
      pairs += n * (n - 1) / 2;
    });
    return pairs;
  }

  /* do equal-key records keep their original relative order? */
  function stabilityKept(array, base, key) {
    var order = {};
    (base || []).forEach(function (p, i) { order[p.id] = i; });
    for (var i = 0; i < array.length; i++) {
      for (var j = i + 1; j < array.length; j++) {
        if (field(array[i], key) === field(array[j], key)) {
          if (order[array[i].id] > order[array[j].id]) return false;
        }
      }
    }
    return true;
  }

  /* ---------------- steps ---------------- */

  function baseStep(array, extra) {
    var step = {
      array: array.slice(),
      line: null, note: '',
      compare: null, verdict: null, swap: null,
      min: null, candidate: null, pair: null,
      equal: null, sameRef: null,
      sortedPrefix: 0, sortedSuffix: 0,
      comparisons: 0, writes: 0,
      key: null, dir: null,
      done: false,
    };
    if (extra) Object.keys(extra).forEach(function (k) { step[k] = extra[k]; });
    return step;
  }

  function indexOfId(array, id) {
    for (var i = 0; i < array.length; i++) if (array[i].id === id) return i;
    return -1;
  }

  function pairIndices(array, param) {
    var i = indexOfId(array, param.a);
    var j = indexOfId(array, param.b);
    return [i, j];
  }

  /* ---------------- bubble sort: stable ---------------- */

  function bubbleSort(input, param) {
    var a = input.slice();
    var key = param.key || 'score';
    var dir = param.dir || 'asc';
    var n = a.length;
    var comparisons = 0, writes = 0;
    var steps = [baseStep(a, { key: key, dir: dir, note: 'start · bubble sort by ' + key + ' · ' + dir })];

    for (var pass = 0; pass < n - 1; pass++) {
      var swapped = false;
      for (var j = 0; j < n - 1 - pass; j++) {
        comparisons++;
        var v = compare(a[j], a[j + 1], key, dir);
        steps.push(baseStep(a, {
          line: 'compare', compare: [j, j + 1], verdict: v,
          comparisons: comparisons, writes: writes, sortedSuffix: pass,
          key: key, dir: dir,
          note: 'CompareTo(' + label(a[j]) + ', ' + label(a[j + 1]) + ') = ' + verdictText(v) + ' · ' + verdictWords(v),
        }));
        if (v > 0) {
          var t = a[j]; a[j] = a[j + 1]; a[j + 1] = t;
          writes++; swapped = true;
          steps.push(baseStep(a, {
            line: 'swap', swap: [j, j + 1],
            comparisons: comparisons, writes: writes, sortedSuffix: pass,
            key: key, dir: dir,
            note: 'swap ' + label(a[j]) + ' ⇄ ' + label(a[j + 1]),
          }));
        }
      }
      steps.push(baseStep(a, {
        line: 'pass', sortedSuffix: pass + 1,
        comparisons: comparisons, writes: writes, key: key, dir: dir,
        note: 'pass ' + (pass + 1) + ' done · last ' + (pass + 1) + ' locked',
      }));
      if (!swapped) {
        steps.push(baseStep(a, {
          line: 'pass', sortedSuffix: n,
          comparisons: comparisons, writes: writes, key: key, dir: dir,
          note: 'no swaps · already in order',
        }));
        break;
      }
    }

    steps.push(baseStep(a, {
      line: 'done', sortedPrefix: n, sortedSuffix: n,
      comparisons: comparisons, writes: writes, key: key, dir: dir, done: true,
      note: 'sorted · ' + comparisons + ' comparisons, ' + writes + ' swaps',
    }));
    return steps;
  }

  /* ---------------- selection sort: not stable ---------------- */

  function selectionSort(input, param) {
    var a = input.slice();
    var key = param.key || 'score';
    var dir = param.dir || 'asc';
    var n = a.length;
    var comparisons = 0, writes = 0;
    var steps = [baseStep(a, { key: key, dir: dir, note: 'start · selection sort by ' + key + ' · ' + dir })];

    for (var i = 0; i < n - 1; i++) {
      var min = i;
      steps.push(baseStep(a, {
        line: 'read', min: min, sortedPrefix: i,
        comparisons: comparisons, writes: writes, key: key, dir: dir,
        note: 'assume ' + label(a[min]) + ' is the smallest',
      }));
      for (var j = i + 1; j < n; j++) {
        comparisons++;
        var v = compare(a[j], a[min], key, dir);
        steps.push(baseStep(a, {
          line: 'compare', compare: [j, min], verdict: v, min: min, candidate: j,
          sortedPrefix: i, comparisons: comparisons, writes: writes, key: key, dir: dir,
          note: 'CompareTo(' + label(a[j]) + ', ' + label(a[min]) + ') = ' + verdictText(v),
        }));
        if (v < 0) {
          min = j;
          steps.push(baseStep(a, {
            line: 'newmin', min: min, candidate: j, sortedPrefix: i,
            comparisons: comparisons, writes: writes, key: key, dir: dir,
            note: 'new minimum · ' + label(a[min]),
          }));
        }
      }
      if (min !== i) {
        var t = a[i]; a[i] = a[min]; a[min] = t;
        writes++;
        steps.push(baseStep(a, {
          line: 'swap', swap: [i, min], sortedPrefix: i,
          comparisons: comparisons, writes: writes, key: key, dir: dir,
          note: 'swap ' + label(a[i]) + ' into position ' + i,
        }));
      }
      steps.push(baseStep(a, {
        line: 'pass', sortedPrefix: i + 1,
        comparisons: comparisons, writes: writes, key: key, dir: dir,
        note: 'position ' + i + ' locked · ' + label(a[i]),
      }));
    }

    steps.push(baseStep(a, {
      line: 'done', sortedPrefix: n, sortedSuffix: n,
      comparisons: comparisons, writes: writes, key: key, dir: dir, done: true,
      note: 'sorted · ' + comparisons + ' comparisons, ' + writes + ' swaps',
    }));
    return steps;
  }

  var ALGORITHMS = {
    bubble: {
      id: 'bubble', label: 'bubble', short: 'bubble', stable: true,
      hint: 'compare neighbours, swap when out of order · stable',
      run: bubbleSort,
    },
    selection: {
      id: 'selection', label: 'selection', short: 'selection', stable: false,
      hint: 'find the next smallest, swap it into place · not stable',
      run: selectionSort,
    },
  };

  var ALGO_ORDER = ['bubble', 'selection'];

  function sort(input, param) {
    var algo = ALGORITHMS[param.algorithm] || ALGORITHMS.bubble;
    return algo.run(input, param);
  }

  /* ---------------- compare: a single CompareTo ---------------- */

  function compareOp(input, param) {
    var a = input.slice();
    var pair = pairIndices(a, param);
    var key = param.key || 'score';
    var dir = param.dir || 'asc';
    if (pair[0] < 0 || pair[1] < 0 || pair[0] === pair[1]) {
      return [baseStep(a, { key: key, dir: dir, note: 'pick two different objects' })];
    }
    var x = a[pair[0]], y = a[pair[1]];
    var v = compare(x, y, key, dir);
    return [
      baseStep(a, { key: key, dir: dir, pair: pair, note: 'compare ' + label(x) + ' and ' + label(y) }),
      baseStep(a, {
        line: 'compare', key: key, dir: dir, pair: pair, compare: pair, verdict: v, comparisons: 1,
        note: 'CompareTo(' + field(x, key) + ', ' + field(y, key) + ') = ' + verdictText(v) + ' · ' + verdictWords(v),
      }),
      baseStep(a, {
        line: 'done', key: key, dir: dir, pair: pair, compare: pair, verdict: v, comparisons: 1, done: true,
        note: label(x) + ' ' + (v < 0 ? '<' : v > 0 ? '>' : '=') + ' ' + label(y) + ' by ' + key,
      }),
    ];
  }

  /* ---------------- equals: value vs reference ---------------- */

  function equalsOp(input, param) {
    var a = input.slice();
    var pair = pairIndices(a, param);
    if (pair[0] < 0 || pair[1] < 0) {
      return [baseStep(a, { note: 'pick two objects to test' })];
    }
    var x = a[pair[0]], y = a[pair[1]];
    var equal = valueEquals(x, y);
    var ref = sameRef(x, y);
    return [
      baseStep(a, { pair: pair, note: 'test ' + label(x) + ' against ' + label(y) }),
      baseStep(a, {
        line: 'equals', lines: ['equals', 'sameRef'], pair: pair, compare: pair,
        equal: equal, sameRef: ref, comparisons: 2,
        note: 'Equals = ' + (equal ? 'true' : 'false') + ' · ReferenceEquals = ' + (ref ? 'true' : 'false'),
      }),
      baseStep(a, {
        line: 'done', lines: ['equals', 'sameRef'], pair: pair, equal: equal, sameRef: ref, comparisons: 2, done: true,
        note: equal
          ? (ref ? 'same object' : 'same value · different object')
          : 'different values',
      }),
    ];
  }

  /* ---------------- registry ---------------- */

  var OPERATIONS = {
    sort: { id: 'sort', label: 'sort', short: 'sort', hint: 'order the objects with CompareTo', run: sort },
    compare: { id: 'compare', label: 'compare', short: 'compare', hint: 'CompareTo on two chosen objects', run: compareOp },
    equals: { id: 'equals', label: 'equals', short: 'equals', hint: 'Equals vs ReferenceEquals on two objects', run: equalsOp },
  };

  var ORDER = ['sort', 'compare', 'equals'];

  var GROUPS = [
    { id: 'process', label: 'process' },
  ];

  /* ---------------- editor view ---------------- */

  function view(step) {
    var out = {
      tones: {}, compare: null, verdict: null, swap: null,
      equal: null, sameRef: null, pair: null,
      sortedPrefix: 0, sortedSuffix: 0,
      key: null, dir: null,
    };
    if (!step) return out;
    var n = step.array.length;
    out.compare = step.compare || null;
    out.verdict = step.verdict == null ? null : step.verdict;
    out.swap = step.swap || null;
    out.equal = step.equal == null ? null : step.equal;
    out.sameRef = step.sameRef == null ? null : step.sameRef;
    out.pair = step.pair || null;
    out.sortedPrefix = step.sortedPrefix || 0;
    out.sortedSuffix = step.sortedSuffix || 0;
    out.key = step.key || null;
    out.dir = step.dir || null;

    var i;
    for (i = 0; i < Math.min(n, out.sortedPrefix); i++) out.tones[i] = { tone: 'sorted' };
    for (i = Math.max(0, n - out.sortedSuffix); i < n; i++) out.tones[i] = { tone: 'sorted' };

    if (step.candidate != null) out.tones[step.candidate] = { tone: 'compare' };
    if (out.compare) {
      out.tones[out.compare[0]] = { tone: 'compare' };
      out.tones[out.compare[1]] = { tone: 'compare' };
    }
    /* the running minimum stays orange even while it is being compared */
    if (step.min != null) out.tones[step.min] = { tone: 'key' };
    if (out.swap) {
      out.tones[out.swap[0]] = { tone: 'swap' };
      out.tones[out.swap[1]] = { tone: 'swap' };
    }
    if (step.line === 'done' && out.equal != null) {
      var tone = out.equal ? 'equal' : 'mismatch';
      out.tones[out.pair[0]] = { tone: tone };
      out.tones[out.pair[1]] = { tone: tone };
    }
    return out;
  }

  Lab.comparators = {
    PEOPLE: PEOPLE,
    makeList: makeList,
    clone: clone,
    shuffle: shuffle,
    KEYS: KEYS,
    DIRECTIONS: DIRECTIONS,
    ALGORITHMS: ALGORITHMS,
    ALGO_ORDER: ALGO_ORDER,
    OPERATIONS: OPERATIONS,
    ORDER: ORDER,
    GROUPS: GROUPS,
    field: field,
    compare: compare,
    rawCompare: rawCompare,
    valueEquals: valueEquals,
    sameRef: sameRef,
    label: label,
    verdictText: verdictText,
    isSorted: isSorted,
    equalKeyPairs: equalKeyPairs,
    stabilityKept: stabilityKept,
    view: view,
  };
})();
