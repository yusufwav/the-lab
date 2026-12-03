/*
 * Lab data-structures source listings — one per operation per language.
 *
 *   Lab.dataStructuresCode.LANGUAGES        -> [{ id, label }]
 *   Lab.dataStructuresCode.get(op, lang)    -> [ listing, ... ]
 *
 * Each listing is an array of { id, text }. Most operations have a single
 * listing; indexLookup has two (build the index, then search it) so the toolbox
 * can show two source windows. Only the relevant function is shown per
 * operation, and each logical id the engine emits appears on exactly one line,
 * so a step highlights a single line.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});

  var LANGUAGES = [
    { id: 'csharp', label: 'C#' },
    { id: 'rust', label: 'Rust' },
    { id: 'js', label: 'JavaScript' },
    { id: 'python', label: 'Python' },
    { id: 'matlab', label: 'MATLAB' },
    { id: 'r', label: 'R' },
  ];

  function L(id, text) { return { id: id, text: text }; }

  var CODE = {
    append: {
      csharp: [L('grow', 'void Append(List<int> a, int v) {'), L('set', '  a.Add(v);'), L('done', '}')],
      rust: [L('grow', 'fn append(a: &mut Vec<i32>, v: i32) {'), L('set', '  a.push(v);'), L('done', '}')],
      js: [L('grow', 'function append(a, v) {'), L('set', '  a.push(v);'), L('done', '}')],
      python: [L('grow', 'def append(a, v):'), L('set', '  a.append(v)'), L('done', '  # appended')],
      matlab: [L('grow', 'function a = append(a, v)'), L('set', '  a(end+1) = v;'), L('done', 'end')],
      r: [L('grow', 'append <- function(a, v) {'), L('set', '  c(a, v)'), L('done', '}')],
    },
    insertAt: {
      csharp: [L(null, 'void InsertAt(int[] a, int i, int v) {'), L('shift', '  for (int k = a.Length-1; k >= i; k--) a[k] = a[k-1];'), L('place', '  a[i] = v;'), L('done', '}')],
      rust: [L(null, 'fn insert_at(a: &mut Vec<i32>, i: usize, v: i32) {'), L('shift', '  a.insert(i, v);'), L('place', '  // a[i] == v'), L('done', '}')],
      js: [L(null, 'function insertAt(a, i, v) {'), L('shift', '  for (let k = a.length-1; k >= i; k--) a[k] = a[k-1];'), L('place', '  a[i] = v;'), L('done', '}')],
      python: [L(null, 'def insert_at(a, i, v):'), L('shift', '  a.insert(i, v)'), L('place', '  # a[i] == v'), L('done', '  # inserted')],
      matlab: [L(null, 'function a = insertAt(a, i, v)'), L('shift', '  a = [a(1:i-1), v, a(i:end)];'), L('place', '  % a(i) == v'), L('done', 'end')],
      r: [L(null, 'insertAt <- function(a, i, v) {'), L('shift', '  append(a, v, i)'), L('place', '  # a[i] == v'), L('done', '}')],
    },
    remove: {
      csharp: [L(null, 'void RemoveAt(List<int> a, int i) {'), L('shift', '  a.RemoveAt(i);'), L('done', '}')],
      rust: [L(null, 'fn remove_at(a: &mut Vec<i32>, i: usize) {'), L('shift', '  a.remove(i);'), L('done', '}')],
      js: [L(null, 'function removeAt(a, i) {'), L('shift', '  a.splice(i, 1);'), L('done', '}')],
      python: [L(null, 'def remove_at(a, i):'), L('shift', '  a.pop(i)'), L('done', '  # removed')],
      matlab: [L(null, 'function a = removeAt(a, i)'), L('shift', '  a(i) = [];'), L('done', 'end')],
      r: [L(null, 'removeAt <- function(a, i) {'), L('shift', '  a[-i]'), L('done', '}')],
    },
    stackPush: {
      csharp: [L(null, 'void Push(Stack<int> s, int v) {'), L('push', '  s.Push(v);'), L('done', '}')],
      rust: [L(null, 'fn push(s: &mut Vec<i32>, v: i32) {'), L('push', '  s.push(v);'), L('done', '}')],
      js: [L(null, 'function push(s, v) {'), L('push', '  s.push(v);'), L('done', '}')],
      python: [L(null, 'def push(s, v):'), L('push', '  s.append(v)'), L('done', '  # pushed')],
      matlab: [L(null, 'function s = push(s, v)'), L('push', '  s(end+1) = v;'), L('done', 'end')],
      r: [L(null, 'push <- function(s, v) {'), L('push', '  c(s, v)'), L('done', '}')],
    },
    stackPop: {
      csharp: [L(null, 'int Pop(Stack<int> s) {'), L('pop', '  return s.Pop();'), L('done', '}')],
      rust: [L(null, 'fn pop(s: &mut Vec<i32>) -> Option<i32> {'), L('pop', '  s.pop()'), L('done', '}')],
      js: [L(null, 'function pop(s) {'), L('pop', '  return s.pop();'), L('done', '}')],
      python: [L(null, 'def pop(s):'), L('pop', '  return s.pop()'), L('done', '  # popped')],
      matlab: [L(null, 'function v = pop(s)'), L('pop', '  v = s(end); s(end) = [];'), L('done', 'end')],
      r: [L(null, 'pop <- function(s) {'), L('pop', '  v <- s[length(s)]; s[-length(s)]'), L('done', '}')],
    },
    queueEnqueue: {
      csharp: [L(null, 'void Enqueue(Queue<int> q, int v) {'), L('enqueue', '  q.Enqueue(v);'), L('done', '}')],
      rust: [L(null, 'fn enqueue(q: &mut VecDeque<i32>, v: i32) {'), L('enqueue', '  q.push_back(v);'), L('done', '}')],
      js: [L(null, 'function enqueue(q, v) {'), L('enqueue', '  q.push(v);'), L('done', '}')],
      python: [L(null, 'def enqueue(q, v):'), L('enqueue', '  q.append(v)'), L('done', '  # enqueued')],
      matlab: [L(null, 'function q = enqueue(q, v)'), L('enqueue', '  q(end+1) = v;'), L('done', 'end')],
      r: [L(null, 'enqueue <- function(q, v) {'), L('enqueue', '  c(q, v)'), L('done', '}')],
    },
    queueDequeue: {
      csharp: [L(null, 'int Dequeue(Queue<int> q) {'), L('dequeue', '  return q.Dequeue();'), L('done', '}')],
      rust: [L(null, 'fn dequeue(q: &mut VecDeque<i32>) -> Option<i32> {'), L('dequeue', '  q.pop_front()'), L('done', '}')],
      js: [L(null, 'function dequeue(q) {'), L('dequeue', '  return q.shift();'), L('done', '}')],
      python: [L(null, 'def dequeue(q):'), L('dequeue', '  return q.pop(0)'), L('done', '  # dequeued')],
      matlab: [L(null, 'function v = dequeue(q)'), L('dequeue', '  v = q(1); q(1) = [];'), L('done', 'end')],
      r: [L(null, 'dequeue <- function(q) {'), L('dequeue', '  v <- q[1]; q[-1]'), L('done', '}')],
    },
    indexLookup: {
      csharp: [
        [L(null, 'int[] BuildIndex(int[] a) {'), L(null, '  var idx = Enumerable.Range(0, a.Length).ToArray();'), L('build', '  Array.Sort(idx, (x, y) => a[x].CompareTo(a[y]));'), L('done', '  return idx;'), L(null, '}')],
        [L(null, 'int IndexSearch(int[] a, int[] idx, int t) {'), L(null, '  int lo = 0, hi = idx.Length-1;'), L(null, '  while (lo <= hi) {'), L(null, '    int mid = (lo+hi)/2;'), L('compare', '    if (a[idx[mid]] == t)'), L('found', '      return idx[mid];'), L('narrow', '    if (a[idx[mid]] < t) lo = mid+1; else hi = mid-1;'), L('done', '  return -1;'), L(null, '}')],
      ],
      rust: [
        [L(null, 'fn build_index(a: &[i32]) -> Vec<usize> {'), L(null, '  let mut idx: Vec<usize> = (0..a.len()).collect();'), L('build', '  idx.sort_by_key(|&i| a[i]);'), L('done', '  idx'), L(null, '}')],
        [L(null, 'fn index_search(a: &[i32], idx: &[usize], t: i32) -> Option<usize> {'), L(null, '  let (mut lo, mut hi) = (0isize, idx.len() as isize-1);'), L(null, '  while lo <= hi {'), L(null, '    let mid = ((lo+hi)/2) as usize;'), L('compare', '    if a[idx[mid]] == t {'), L('found', '      return Some(idx[mid]);'), L('narrow', '    if a[idx[mid]] < t { lo = mid as isize+1; } else { hi = mid as isize-1; }'), L('done', '  None'), L(null, '}')],
      ],
      js: [
        [L(null, 'function buildIndex(a) {'), L(null, '  const idx = a.map((_, i) => i);'), L('build', '  idx.sort((x, y) => a[x] - a[y]);'), L('done', '  return idx;'), L(null, '}')],
        [L(null, 'function indexSearch(a, idx, t) {'), L(null, '  let lo = 0, hi = idx.length-1;'), L(null, '  while (lo <= hi) {'), L(null, '    const mid = (lo+hi)>>1;'), L('compare', '    if (a[idx[mid]] === t)'), L('found', '      return idx[mid];'), L('narrow', '    a[idx[mid]] < t ? (lo = mid+1) : (hi = mid-1);'), L('done', '  return -1;'), L(null, '}')],
      ],
      python: [
        [L(null, 'def build_index(a):'), L(null, '  idx = list(range(len(a)))'), L('build', '  idx.sort(key=lambda i: a[i])'), L('done', '  return idx')],
        [L(null, 'def index_search(a, idx, t):'), L(null, '  lo, hi = 0, len(idx)-1'), L(null, '  while lo <= hi:'), L(null, '    mid = (lo+hi)//2'), L('compare', '    if a[idx[mid]] == t:'), L('found', '      return idx[mid]'), L('narrow', '    if a[idx[mid]] < t: lo = mid+1'), L(null, '    else: hi = mid-1'), L('done', '  return -1')],
      ],
      matlab: [
        [L(null, 'function idx = buildIndex(a)'), L('build', '  [~, idx] = sort(a);'), L('done', 'end')],
        [L(null, 'function i = indexSearch(a, idx, t)'), L(null, '  lo = 1; hi = numel(idx);'), L(null, '  while lo <= hi'), L(null, '    mid = floor((lo+hi)/2);'), L('compare', '    if a(idx(mid)) == t'), L('found', '      i = idx(mid); return;'), L('narrow', '    elseif a(idx(mid)) < t, lo = mid+1;'), L(null, '    else, hi = mid-1; end'), L('done', '  i = -1;')],
      ],
      r: [
        [L(null, 'buildIndex <- function(a) {'), L('build', '  order(a)'), L('done', '}')],
        [L(null, 'indexSearch <- function(a, idx, t) {'), L(null, '  lo <- 1; hi <- length(idx)'), L(null, '  while (lo <= hi) {'), L(null, '    mid <- (lo+hi) %/% 2'), L('compare', '    if (a[idx[mid]] == t)'), L('found', '      return(idx[mid])'), L('narrow', '    if (a[idx[mid]] < t) lo <- mid+1 else hi <- mid-1'), L('done', '  -1'), L(null, '}')],
      ],
    },
  };

  function get(op, lang) {
    var byOp = CODE[op] || CODE.append;
    var entry = byOp[lang] || byOp.csharp;
    return Array.isArray(entry[0]) ? entry : [entry];
  }

  function label(lang) {
    for (var i = 0; i < LANGUAGES.length; i++) if (LANGUAGES[i].id === lang) return LANGUAGES[i].label;
    return lang;
  }

  Lab.dataStructuresCode = {
    LANGUAGES: LANGUAGES,
    CODE: CODE,
    get: get,
    label: label,
  };
})();