/*
 * Lab data-structures engine — pure, DOM-free.  (dual-list model)
 *
 * The world is a list kept two ways at once:
 *   - the array list  : values in insertion order
 *   - the index list  : the same values' positions, kept sorted by value
 *
 *   Lab.dataStructures.OPERATIONS[id].run(array, param) -> step[]
 *   Lab.dataStructures.overlays(step) -> { array, index, slideArray, slideIndex }
 *
 * A step is one instant:
 *   {
 *     array: number[],      the array list after this step
 *     indexList: number[],  positions into the array, sorted by value
 *     line: string|null,    logical source line (data-structures-code.js)
 *     note: string,
 *     probe: number|null,   a position in the index list just inspected
 *     probeTone: string,     tone for that index position
 *     arrayPos: number|null, a position in the array list just touched
 *     arrayTone: string,     tone for that array position
 *     shiftIdx: {from,to}|null, an index entry shifted
 *     placeIdx: number|null,  an index entry written
 *     shiftArr: {from,to}|null, an array value shifted
 *     placeArr: number|null,  an array value written
 *     removedArr: number|null, a value removed from the array
 *     slideOut: [{col,pos,dir}], elements to slide out of their tower
 *     lo, hi: number|null,    the still-possible index range (find)
 *     comparisons: number,
 *     done: boolean
 *   }
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});

  function baseStep(array, indexList, extra) {
    var step = {
      array: array.slice(),
      indexList: indexList.slice(),
      line: null, note: '',
      probe: null, probeTone: null,
      arrayPos: null, arrayTone: null,
      shiftIdx: null, placeIdx: null,
      swapIdx: null, compareIdx: null,
      shiftArr: null, placeArr: null, removedArr: null,
      slideOut: null,
      lo: null, hi: null,
      comparisons: 0, done: false,
    };
    if (extra) Object.keys(extra).forEach(function (k) { step[k] = extra[k]; });
    return step;
  }

  function clampIndex(i, n) { return Math.max(0, Math.min(n, i | 0)); }

  /* positions of 0..n-1, ordered by the values they point at */
  function argsort(a) {
    var idx = [];
    for (var i = 0; i < a.length; i++) idx.push(i);
    idx.sort(function (x, y) { return a[x] - a[y]; });
    return idx;
  }

  /* ---------------- add: array push + sorted index insert ---------------- */

  function add(input, param) {
    var a = input.slice();
    var idx = argsort(a);
    var n = a.length;
    var value = param.value;
    var comparisons = 0;
    var steps = [baseStep(a, idx, { note: 'start · add ' + value })];

    /* 1. plop it on the top of the array list */
    a.push(value);
    steps.push(baseStep(a, idx, { line: 'append', placeArr: n, arrayTone: 'found', note: 'append ' + value + ' to the array (index ' + n + ')' }));

    /* 2. find its sorted position in the index list (binary search) */
    var lo = 0, hi = idx.length - 1, pos = idx.length;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      comparisons++;
      steps.push(baseStep(a, idx, { line: 'search', probe: mid, probeTone: 'probe', lo: lo, hi: hi, comparisons: comparisons, note: 'compare a[' + idx[mid] + '] = ' + a[idx[mid]] }));
      if (a[idx[mid]] < value) lo = mid + 1;
      else { pos = mid; hi = mid - 1; }
    }

    /* 3. shift the index entries right to open the slot */
    for (var i = idx.length; i > pos; i--) {
      idx[i] = idx[i - 1];
      steps.push(baseStep(a, idx, { line: 'shift', shiftIdx: { from: i - 1, to: i }, comparisons: comparisons, note: 'shift index entry ' + (i - 1) + ' → ' + i }));
    }
    idx[pos] = n;
    steps.push(baseStep(a, idx, { line: 'insert', placeIdx: pos, comparisons: comparisons, note: 'insert index ' + pos + ' → array[' + n + '] = ' + value }));
    steps.push(baseStep(a, idx, { line: 'done', comparisons: comparisons, done: true, note: 'added · size ' + a.length }));
    return steps;
  }

  /* ---------------- remove: array unlink + index unlink ---------------- */

  function remove(input, param) {
    var a = input.slice();
    var idx = argsort(a);
    var n = a.length;
    if (!n) return [baseStep(a, idx, { line: 'done', done: true, note: 'empty list' })];
    var pos = clampIndex(param.index, n - 1);
    var value = a[pos];
    var steps = [baseStep(a, idx, { note: 'start · remove index ' + pos + ' (a[' + pos + '] = ' + value + ')' })];

    /* 1. find the value's entry in the index list */
    var ipos = idx.indexOf(pos);
    steps.push(baseStep(a, idx, { line: 'find', probe: ipos, probeTone: 'probe', note: 'index entry ' + ipos + ' points at array[' + pos + '] = ' + value }));

    /* 2. unlink it from the index list (shift left) */
    for (var i = ipos; i < idx.length - 1; i++) {
      idx[i] = idx[i + 1];
      steps.push(baseStep(a, idx, { line: 'unlinkidx', shiftIdx: { from: i + 1, to: i }, note: 'shift index entry ' + (i + 1) + ' → ' + i }));
    }
    idx.pop();
    steps.push(baseStep(a, idx, { line: 'unlinkidx', note: 'removed index entry ' + ipos }));

    /* 3. unlink it from the array list (shift left) */
    var removed = null;
    for (var j = pos; j < n - 1; j++) {
      a[j] = a[j + 1];
      steps.push(baseStep(a, idx, { line: 'unlink', shiftArr: { from: j + 1, to: j }, note: 'shift a[' + (j + 1) + '] left to ' + j }));
    }
    removed = a.pop();
    var finalIdx = argsort(a);
    steps.push(baseStep(a, finalIdx, { line: 'unlink', removedArr: removed, arrayTone: null, note: 'removed ' + removed + ' from the array' }));
    steps.push(baseStep(a, finalIdx, { line: 'done', done: true, note: 'removed · size ' + a.length }));
    return steps;
  }

  /* ---------------- find: binary search the index list ---------------- */

  function find(input, param) {
    var a = input.slice();
    var idx = argsort(a);
    var n = a.length;
    var value = param.value;
    var comparisons = 0;
    var lo = 0, hi = n - 1;
    var steps = [baseStep(a, idx, { note: 'start · find ' + value, lo: lo, hi: hi })];

    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      comparisons++;
      steps.push(baseStep(a, idx, { line: 'compare', probe: mid, probeTone: 'probe', lo: lo, hi: hi, comparisons: comparisons, note: 'compare a[' + idx[mid] + '] = ' + a[idx[mid]] }));
      if (a[idx[mid]] === value) {
        var apos = idx[mid];
        steps.push(baseStep(a, idx, {
          line: 'found', probe: mid, probeTone: 'found', arrayPos: apos, arrayTone: 'found', lo: lo, hi: hi,
          comparisons: comparisons, done: true,
          slideOut: [{ col: 1, pos: mid, dir: 'right' }, { col: 0, pos: apos, dir: 'left' }],
          note: 'found ' + value + ' · index ' + mid + ' → array[' + apos + ']',
        }));
        return steps;
      }
      if (a[idx[mid]] < value) lo = mid + 1; else hi = mid - 1;
      steps.push(baseStep(a, idx, { line: 'narrow', probe: mid, probeTone: 'probe', lo: lo, hi: hi, comparisons: comparisons, note: 'narrow the index range to [' + lo + '..' + hi + ']' }));
    }
    steps.push(baseStep(a, idx, { line: 'done', lo: lo, hi: hi, comparisons: comparisons, done: true, note: value + ' is not in the list' }));
    return steps;
  }

  /* ---------------- find min / max via the sorted index ---------------- */

  function extreme(input, param, wantMax) {
    var a = input.slice();
    var idx = argsort(a);
    var n = a.length;
    var steps = [baseStep(a, idx, { note: 'start · find ' + (wantMax ? 'max' : 'min') })];
    if (!n) return [baseStep(a, idx, { line: 'done', done: true, note: 'empty list' })];
    var ipos = wantMax ? n - 1 : 0;
    var apos = idx[ipos];
    steps.push(baseStep(a, idx, { line: 'read', probe: ipos, probeTone: 'probe', arrayPos: apos, arrayTone: 'probe', note: 'index[' + ipos + '] → array[' + apos + '] = ' + a[apos] }));
    steps.push(baseStep(a, idx, {
      line: 'found', probe: ipos, probeTone: 'found', arrayPos: apos, arrayTone: 'found', done: true,
      slideOut: [{ col: 1, pos: ipos, dir: 'right' }, { col: 0, pos: apos, dir: 'left' }],
      note: (wantMax ? 'max' : 'min') + ' = ' + a[apos] + ' at array[' + apos + ']',
    }));
    return steps;
  }
  function findMin(input, param) { return extreme(input, param, false); }
  function findMax(input, param) { return extreme(input, param, true); }

  /* ---------------- sort: sort the index list (the object list is untouched) ---------------- */

  function sort(input, param, startIdx) {
    var a = input.slice();               /* the object list is NEVER reordered */
    var n = a.length;
    /* start from the current index list, which may already be scrambled */
    var idx = [];
    if (startIdx && startIdx.length === n) idx = startIdx.slice();
    else for (var i = 0; i < n; i++) idx.push(i);
    var comparisons = 0;
    var steps = [baseStep(a, idx, { note: 'start · sort the index list' })];

    for (var i2 = 0; i2 < n - 1; i2++) {
      var min = i2;
      steps.push(baseStep(a, idx, { line: 'read', probe: min, probeTone: 'probe', comparisons: comparisons, note: 'assume index ' + min + ' is the smallest' }));
      for (var j = i2 + 1; j < n; j++) {
        comparisons++;
        steps.push(baseStep(a, idx, {
          line: 'compare', probe: j, probeTone: 'probe', compareIdx: [j, min],
          comparisons: comparisons, note: 'compare a[' + idx[j] + '] and a[' + idx[min] + ']',
        }));
        if (a[idx[j]] < a[idx[min]]) min = j;
      }
      if (min !== i2) {
        var tmp = idx[i2]; idx[i2] = idx[min]; idx[min] = tmp;
        steps.push(baseStep(a, idx, {
          line: 'swap', swapIdx: { from: i2, to: min }, comparisons: comparisons,
          note: 'swap index ' + i2 + ' and ' + min,
        }));
      }
    }
    steps.push(baseStep(a, idx, { line: 'done', comparisons: comparisons, sortedPrefix: n, done: true, note: 'index sorted · object list untouched' }));
    return steps;
  }

  /* ---------------- registry ---------------- */

  var OPERATIONS = {
    add: { id: 'add', label: 'add', short: 'add', group: 'list', hint: 'push onto the array, then insert into the sorted index', run: add },
    remove: { id: 'remove', label: 'remove', short: 'remove', group: 'list', hint: 'unlink a value from the array and the index', run: remove },
    find: { id: 'find', label: 'find', short: 'find', group: 'index', hint: 'binary search the index list, then slide the value out of both towers', run: find },
    findMin: { id: 'findMin', label: 'find min', short: 'min', group: 'index', hint: 'the smallest value is the first index entry', run: findMin },
    findMax: { id: 'findMax', label: 'find max', short: 'max', group: 'index', hint: 'the largest value is the last index entry', run: findMax },
    sort: { id: 'sort', label: 'sort', short: 'sort', group: 'index', hint: 'sort the index list (the object list is never reordered)', run: sort },
  };

  var ORDER = ['add', 'remove', 'find', 'findMin', 'findMax', 'sort'];

  var GROUPS = [
    { id: 'list', label: 'list' },
    { id: 'index', label: 'index' },
  ];

  /* ---------------- overlay mapping ---------------- */

  function overlays(step) {
    var A = {}, I = {}, SA = {}, SI = {};
    if (!step) return { array: A, index: I, slideArray: SA, slideIndex: SI };
    if (step.shiftArr) A[step.shiftArr.to] = { tone: 'swap' };
    if (step.placeArr != null && step.placeArr < step.array.length) A[step.placeArr] = { tone: step.arrayTone || 'found' };
    if (step.arrayPos != null && step.arrayTone) A[step.arrayPos] = { tone: step.arrayTone };
    if (step.shiftIdx) I[step.shiftIdx.to] = { tone: 'swap' };
    if (step.placeIdx != null) I[step.placeIdx] = { tone: 'found' };
    if (step.swapIdx) { I[step.swapIdx.to] = { tone: 'swap' }; I[step.swapIdx.from] = { tone: 'swap' }; }
    if (step.compareIdx) I[step.compareIdx[1]] = { tone: 'compare' };
    if (step.probe != null && step.probeTone) I[step.probe] = { tone: step.probeTone };
    (step.slideOut || []).forEach(function (s) {
      if (s.col === 0) SA[s.pos] = { dir: s.dir }; else SI[s.pos] = { dir: s.dir };
    });
    return { array: A, index: I, slideArray: SA, slideIndex: SI };
  }

  Lab.dataStructures = {
    OPERATIONS: OPERATIONS,
    ORDER: ORDER,
    GROUPS: GROUPS,
    overlays: overlays,
    argsort: argsort,
  };
})();