/*
 * Lab data-structures engine — pure, DOM-free.
 *
 *   Lab.dataStructures.OPERATIONS          -> { append, insertAt, remove, ... }
 *   Lab.dataStructures.OPERATIONS[id].run(array, param) -> step[]
 *   Lab.dataStructures.overlay(step)       -> { bars, dim }
 *
 * A step is one instant of an operation on a list:
 *   {
 *     array: number[],     the list as it stands after this step
 *     line: string|null,   the logical source line to highlight (data-structures-code.js)
 *     note: string,        a short description
 *     probe: number|null,  the position just inspected
 *     shift: {from,to}|null, a value shifted from -> to (insert/remove)
 *     place: number|null,  the position just written (append/insert)
 *     value: number|null,  the value being added / looked for
 *     indexList: number[]|null, the sorted index list (index lookup only)
 *     lo: number|null, hi: number|null, the still-possible range (index lookup)
 *     found: number|null,  the data index where the value was found
 *     comparisons: number,
 *     done: boolean
 *   }
 *
 * `param` is { value, index } — operations use what they need.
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
      shift: null,
      place: null,
      value: null,
      indexList: null,
      lo: null,
      hi: null,
      found: null,
      comparisons: 0,
      done: false,
    };
    if (extra) Object.keys(extra).forEach(function (k) { step[k] = extra[k]; });
    return step;
  }

  function clampIndex(i, n) { return Math.max(0, Math.min(n, i | 0)); }

  /* ---------------- list: append ---------------- */

  function append(input, param) {
    var a = input.slice();
    var n = a.length;
    var value = param.value;
    var steps = [baseStep(a, { note: 'start · append ' + value })];
    steps.push(baseStep(a, { line: 'grow', note: 'grow the list to ' + (n + 1) }));
    a.push(value);
    steps.push(baseStep(a, { line: 'set', place: n, value: value, note: 'append ' + value + ' at index ' + n }));
    steps.push(baseStep(a, { line: 'done', done: true, note: 'appended · size ' + a.length }));
    return steps;
  }

  /* ---------------- list: insert at ---------------- */

  function insertAt(input, param) {
    var a = input.slice();
    var n = a.length;
    var index = clampIndex(param.index, n);
    var value = param.value;
    var steps = [baseStep(a, { note: 'start · insert ' + value + ' at ' + index })];
    for (var i = n; i > index; i--) {
      a[i] = a[i - 1];
      steps.push(baseStep(a, { line: 'shift', shift: { from: i - 1, to: i }, note: 'shift a[' + (i - 1) + '] right to ' + i }));
    }
    a[index] = value;
    steps.push(baseStep(a, { line: 'place', place: index, value: value, note: 'place ' + value + ' at index ' + index }));
    steps.push(baseStep(a, { line: 'done', done: true, note: 'inserted · size ' + a.length }));
    return steps;
  }

  /* ---------------- list: remove ---------------- */

  function remove(input, param) {
    var a = input.slice();
    var n = a.length;
    if (!n) return [baseStep(a, { line: 'done', done: true, note: 'empty list' })];
    var index = clampIndex(param.index, n - 1);
    var steps = [baseStep(a, { note: 'start · remove index ' + index + ' (a[' + index + '] = ' + a[index] + ')' })];
    for (var i = index; i < n - 1; i++) {
      a[i] = a[i + 1];
      steps.push(baseStep(a, { line: 'shift', shift: { from: i + 1, to: i }, note: 'shift a[' + (i + 1) + '] left to ' + i }));
    }
    a.pop();
    steps.push(baseStep(a, { line: 'done', done: true, note: 'removed · size ' + a.length }));
    return steps;
  }

  /* ---------------- stack: push / pop ---------------- */

  function stackPush(input, param) {
    var a = input.slice();
    var n = a.length;
    var value = param.value;
    var steps = [baseStep(a, { note: 'start · push ' + value })];
    a.push(value);
    steps.push(baseStep(a, { line: 'push', place: n, value: value, note: 'push ' + value + ' · top = ' + value }));
    steps.push(baseStep(a, { line: 'done', done: true, note: 'pushed · size ' + a.length }));
    return steps;
  }

  function stackPop(input) {
    var a = input.slice();
    var n = a.length;
    if (!n) return [baseStep(a, { line: 'done', done: true, note: 'stack empty' })];
    var top = a[n - 1];
    var steps = [baseStep(a, { note: 'start · pop (top = ' + top + ')' })];
    a.pop();
    steps.push(baseStep(a, { line: 'pop', value: top, note: 'pop ' + top + ' · new top = ' + (a.length ? a[a.length - 1] : 'empty') }));
    steps.push(baseStep(a, { line: 'done', done: true, note: 'popped · size ' + a.length }));
    return steps;
  }

  /* ---------------- queue: enqueue / dequeue ---------------- */

  function queueEnqueue(input, param) {
    var a = input.slice();
    var n = a.length;
    var value = param.value;
    var steps = [baseStep(a, { note: 'start · enqueue ' + value })];
    a.push(value);
    steps.push(baseStep(a, { line: 'enqueue', place: n, value: value, note: 'enqueue ' + value + ' at the back' }));
    steps.push(baseStep(a, { line: 'done', done: true, note: 'enqueued · size ' + a.length }));
    return steps;
  }

  function queueDequeue(input) {
    var a = input.slice();
    var n = a.length;
    if (!n) return [baseStep(a, { line: 'done', done: true, note: 'queue empty' })];
    var front = a[0];
    var steps = [baseStep(a, { note: 'start · dequeue (front = ' + front + ')' })];
    a.shift();
    steps.push(baseStep(a, { line: 'dequeue', value: front, note: 'dequeue ' + front + ' from the front' }));
    steps.push(baseStep(a, { line: 'done', done: true, note: 'dequeued · size ' + a.length }));
    return steps;
  }

  /* ---------------- index list: build + lookup ---------------- */

  function indexLookup(input, param) {
    var a = input.slice();
    var n = a.length;
    var value = param.value;
    var comparisons = 0;

    /* the index list: positions sorted by the values they point at */
    var idx = [];
    for (var i = 0; i < n; i++) idx.push(i);
    idx.sort(function (x, y) { return a[x] - a[y]; });

    var steps = [baseStep(a, { note: 'start · index the list, look for ' + value, indexList: idx.slice() })];
    steps.push(baseStep(a, { line: 'build', note: 'sort indices by value → ' + idx.join(' '), indexList: idx.slice() }));

    var lo = 0, hi = n - 1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      comparisons++;
      steps.push(baseStep(a, {
        line: 'compare', probe: mid, lo: lo, hi: hi, indexList: idx.slice(), comparisons: comparisons,
        note: 'compare a[' + idx[mid] + '] = ' + a[idx[mid]],
      }));
      if (a[idx[mid]] === value) {
        steps.push(baseStep(a, {
          line: 'found', probe: mid, found: idx[mid], lo: lo, hi: hi, indexList: idx.slice(),
          comparisons: comparisons, done: true, note: 'found ' + value + ' at data index ' + idx[mid],
        }));
        return steps;
      }
      if (a[idx[mid]] < value) lo = mid + 1; else hi = mid - 1;
      steps.push(baseStep(a, {
        line: 'narrow', probe: mid, lo: lo, hi: hi, indexList: idx.slice(), comparisons: comparisons,
        note: 'narrow the index range to [' + lo + '..' + hi + ']',
      }));
    }
    steps.push(baseStep(a, {
      line: 'done', lo: lo, hi: hi, indexList: idx.slice(), comparisons: comparisons,
      done: true, found: null, note: value + ' is not in the list',
    }));
    return steps;
  }

  /* ---------------- registry ---------------- */

  var OPERATIONS = {
    append: { id: 'append', label: 'append', short: 'append', group: 'list', hint: 'add a value to the end of the list', run: append },
    insertAt: { id: 'insertAt', label: 'insert at', short: 'insert at', group: 'list', hint: 'shift values right and place a new one at an index', run: insertAt },
    remove: { id: 'remove', label: 'remove', short: 'remove', group: 'list', hint: 'shift values left to close the gap', run: remove },
    stackPush: { id: 'stackPush', label: 'stack push', short: 'push', group: 'stack', hint: 'push a value onto the top of the stack', run: stackPush },
    stackPop: { id: 'stackPop', label: 'stack pop', short: 'pop', group: 'stack', hint: 'pop the top value off the stack', run: stackPop },
    queueEnqueue: { id: 'queueEnqueue', label: 'queue enqueue', short: 'enqueue', group: 'queue', hint: 'add a value to the back of the queue', run: queueEnqueue },
    queueDequeue: { id: 'queueDequeue', label: 'queue dequeue', short: 'dequeue', group: 'queue', hint: 'remove the value at the front of the queue', run: queueDequeue },
    indexLookup: { id: 'indexLookup', label: 'index lookup', short: 'index', group: 'index', hint: 'sort an index list, then binary search it to find a value', run: indexLookup },
  };

  var ORDER = ['append', 'insertAt', 'remove', 'stackPush', 'stackPop', 'queueEnqueue', 'queueDequeue', 'indexLookup'];

  var GROUPS = [
    { id: 'list', label: 'list' },
    { id: 'stack', label: 'stack' },
    { id: 'queue', label: 'queue' },
    { id: 'index', label: 'index' },
  ];

  /* ---------------- overlay mapping ---------------- */

  function overlay(step, opts) {
    if (!step) return { bars: {}, dim: false };
    var bars = {};
    var n = step.array.length;
    if (step.shift) bars[step.shift.to] = { tone: 'swap' };
    if (step.place != null && step.place >= 0 && step.place < n) bars[step.place] = { tone: 'found' };
    if (step.probe != null && step.probe >= 0 && step.probe < n) bars[step.probe] = { tone: 'probe' };
    if (step.found != null && step.found >= 0 && step.found < n) bars[step.found] = { tone: 'found' };
    return { bars: bars, dim: !!opts && opts.dim };
  }

  Lab.dataStructures = {
    OPERATIONS: OPERATIONS,
    ORDER: ORDER,
    GROUPS: GROUPS,
    overlay: overlay,
  };
})();