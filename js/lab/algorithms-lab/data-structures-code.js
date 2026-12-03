/*
 * Lab data-structures source listings — one per operation per language.
 *
 *   Lab.dataStructuresCode.LANGUAGES        -> [{ id, label }]
 *   Lab.dataStructuresCode.get(op, lang)    -> [ listing, ... ]
 *
 * Each listing is an array of { id, text }. Most operations have a single
 * listing; indexLookup has two (build the index, then search it) so the toolbox
 * can show two source windows. Only the relevant function is shown per
 * operation — append never shows remove, and so on.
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
      csharp: [L('shift', 'void InsertAt(int[] a, int i, int v) {'), L('shift', '  for (int k = a.Length-1; k >= i; k--) a[k] = a[k-1];'), L('place', '  a[i] = v;'), L('done', '}')],
      rust: [L('shift', 'fn insert_at(a: &mut Vec<i32>, i: usize, v: i32) {'), L('shift', '  a.insert(i, v);'), L('place', '  // a[i] == v'), L('done', '}')],
      js: [L('shift', 'function insertAt(a, i, v) {'), L('shift', '  for (let k = a.length-1; k >= i; k--) a[k] = a[k-1];'), L('place', '  a[i] = v;'), L('done', '}')],
      python: [L('shift', 'def insert_at(a, i, v):'), L('shift', '  a.insert(i, v)'), L('place', '  # a[i] == v'), L('done', '  # inserted')],
      matlab: [L('shift', 'function a = insertAt(a, i, v)'), L('shift', '  a = [a(1:i-1), v, a(i:end)];'), L('place', '  % a(i) == v'), L('done', 'end')],
      r: [L('shift', 'insertAt <- function(a, i, v) {'), L('shift', '  append(a, v, i)'), L('place', '  # a[i] == v'), L('done', '}')],
    },
    remove: {
      csharp: [L('shift', 'void RemoveAt(List<int> a, int i) {'), L('shift', '  a.RemoveAt(i);'), L('done', '}')],
      rust: [L('shift', 'fn remove_at(a: &mut Vec<i32>, i: usize) {'), L('shift', '  a.remove(i);'), L('done', '}')],
      js: [L('shift', 'function removeAt(a, i) {'), L('shift', '  a.splice(i, 1);'), L('done', '}')],
      python: [L('shift', 'def remove_at(a, i):'), L('shift', '  a.pop(i)'), L('done', '  # removed')],
      matlab: [L('shift', 'function a = removeAt(a, i)'), L('shift', '  a(i) = [];'), L('done', 'end')],
      r: [L('shift', 'removeAt <- function(a, i) {'), L('shift', '  a[-i]'), L('done', '}')],
    },
    stackPush: {
      csharp: [L('push', 'void Push(Stack<int> s, int v) {'), L('push', '  s.Push(v);'), L('done', '}')],
      rust: [L('push', 'fn push(s: &mut Vec<i32>, v: i32) {'), L('push', '  s.push(v);'), L('done', '}')],
      js: [L('push', 'function push(s, v) {'), L('push', '  s.push(v);'), L('done', '}')],
      python: [L('push', 'def push(s, v):'), L('push', '  s.append(v)'), L('done', '  # pushed')],
      matlab: [L('push', 'function s = push(s, v)'), L('push', '  s(end+1) = v;'), L('done', 'end')],
      r: [L('push', 'push <- function(s, v) {'), L('push', '  c(s, v)'), L('done', '}')],
    },
    stackPop: {
      csharp: [L('pop', 'int Pop(Stack<int> s) {'), L('pop', '  return s.Pop();'), L('done', '}')],
      rust: [L('pop', 'fn pop(s: &mut Vec<i32>) -> Option<i32> {'), L('pop', '  s.pop()'), L('done', '}')],
      js: [L('pop', 'function pop(s) {'), L('pop', '  return s.pop();'), L('done', '}')],
      python: [L('pop', 'def pop(s):'), L('pop', '  return s.pop()'), L('done', '  # popped')],
      matlab: [L('pop', 'function v = pop(s)'), L('pop', '  v = s(end); s(end) = [];'), L('done', 'end')],
      r: [L('pop', 'pop <- function(s) {'), L('pop', '  v <- s[length(s)]; s[-length(s)]'), L('done', '}')],
    },
    queueEnqueue: {
      csharp: [L('enqueue', 'void Enqueue(Queue<int> q, int v) {'), L('enqueue', '  q.Enqueue(v);'), L('done', '}')],
      rust: [L('enqueue', 'fn enqueue(q: &mut VecDeque<i32>, v: i32) {'), L('enqueue', '  q.push_back(v);'), L('done', '}')],
      js: [L('enqueue', 'function enqueue(q, v) {'), L('enqueue', '  q.push(v);'), L('done', '}')],
      python: [L('enqueue', 'def enqueue(q, v):'), L('enqueue', '  q.append(v)'), L('done', '  # enqueued')],
      matlab: [L('enqueue', 'function q = enqueue(q, v)'), L('enqueue', '  q(end+1) = v;'), L('done', 'end')],
      r: [L('enqueue', 'enqueue <- function(q, v) {'), L('enqueue', '  c(q, v)'), L('done', '}')],
    },
    queueDequeue: {
      csharp: [L('dequeue', 'int Dequeue(Queue<int> q) {'), L('dequeue', '  return q.Dequeue();'), L('done', '}')],
      rust: [L('dequeue', 'fn dequeue(q: &mut VecDeque<i32>) -> Option<i32> {'), L('dequeue', '  q.pop_front()'), L('done', '}')],
      js: [L('dequeue', 'function dequeue(q) {'), L('dequeue', '  return q.shift();'), L('done', '}')],
      python: [L('dequeue', 'def dequeue(q):'), L('dequeue', '  return q.pop(0)'), L('done', '  # dequeued')],
      matlab: [L('dequeue', 'function v = dequeue(q)'), L('dequeue', '  v = q(1); q(1) = [];'), L('done', 'end')],
      r: [L('dequeue', 'dequeue <- function(q) {'), L('dequeue', '  v <- q[1]; q[-1]'), L('done', '}')],
    },
    indexLookup: {
      csharp: [
        [L('build', 'int[] BuildIndex(int[] a) {'), L('build', '  var idx = Enumerable.Range(0, a.Length).ToArray();'), L('build', '  Array.Sort(idx, (x, y) => a[x].CompareTo(a[y]));'), L('done', '  return idx;'), L('done', '}')],
        [L('compare', 'int IndexSearch(int[] a, int[] idx, int t) {'), L('compare', '  int lo = 0, hi = idx.Length-1;'), L('compare', '  while (lo <= hi) {'), L('compare', '    int mid = (lo+hi)/2;'), L('compare', '    if (a[idx[mid]] == t)'), L('found', '      return idx[mid];'), L('narrow', '    if (a[idx[mid]] < t) lo = mid+1; else hi = mid-1;'), L('done', '  return -1;'), L('done', '}')],
      ],
      rust: [
        [L('build', 'fn build_index(a: &[i32]) -> Vec<usize> {'), L('build', '  let mut idx: Vec<usize> = (0..a.len()).collect();'), L('build', '  idx.sort_by_key(|&i| a[i]);'), L('done', '  idx'), L('done', '}')],
        [L('compare', 'fn index_search(a: &[i32], idx: &[usize], t: i32) -> Option<usize> {'), L('compare', '  let (mut lo, mut hi) = (0isize, idx.len() as isize-1);'), L('compare', '  while lo <= hi {'), L('compare', '    let mid = ((lo+hi)/2) as usize;'), L('compare', '    if a[idx[mid]] == t {'), L('found', '      return Some(idx[mid]);'), L('narrow', '    if a[idx[mid]] < t { lo = mid as isize+1; } else { hi = mid as isize-1; }'), L('done', '  None'), L('done', '}')],
      ],
      js: [
        [L('build', 'function buildIndex(a) {'), L('build', '  const idx = a.map((_, i) => i);'), L('build', '  idx.sort((x, y) => a[x] - a[y]);'), L('done', '  return idx;'), L('done', '}')],
        [L('compare', 'function indexSearch(a, idx, t) {'), L('compare', '  let lo = 0, hi = idx.length-1;'), L('compare', '  while (lo <= hi) {'), L('compare', '    const mid = (lo+hi)>>1;'), L('compare', '    if (a[idx[mid]] === t)'), L('found', '      return idx[mid];'), L('narrow', '    a[idx[mid]] < t ? (lo = mid+1) : (hi = mid-1);'), L('done', '  return -1;'), L('done', '}')],
      ],
      python: [
        [L('build', 'def build_index(a):'), L('build', '  idx = list(range(len(a)))'), L('build', '  idx.sort(key=lambda i: a[i])'), L('done', '  return idx')],
        [L('compare', 'def index_search(a, idx, t):'), L('compare', '  lo, hi = 0, len(idx)-1'), L('compare', '  while lo <= hi:'), L('compare', '    mid = (lo+hi)//2'), L('compare', '    if a[idx[mid]] == t:'), L('found', '      return idx[mid]'), L('narrow', '    if a[idx[mid]] < t: lo = mid+1'), L('narrow', '    else: hi = mid-1'), L('done', '  return -1')],
      ],
      matlab: [
        [L('build', 'function idx = buildIndex(a)'), L('build', '  [~, idx] = sort(a);'), L('done', 'end')],
        [L('compare', 'function i = indexSearch(a, idx, t)'), L('compare', '  lo = 1; hi = numel(idx);'), L('compare', '  while lo <= hi'), L('compare', '    mid = floor((lo+hi)/2);'), L('compare', '    if a(idx(mid)) == t'), L('found', '      i = idx(mid); return;'), L('narrow', '    elseif a(idx(mid)) < t, lo = mid+1;'), L('narrow', '    else, hi = mid-1; end'), L('done', '  i = -1;')],
      ],
      r: [
        [L('build', 'buildIndex <- function(a) {'), L('build', '  order(a)'), L('done', '}')],
        [L('compare', 'indexSearch <- function(a, idx, t) {'), L('compare', '  lo <- 1; hi <- length(idx)'), L('compare', '  while (lo <= hi) {'), L('compare', '    mid <- (lo+hi) %/% 2'), L('compare', '    if (a[idx[mid]] == t)'), L('found', '      return(idx[mid])'), L('narrow', '    if (a[idx[mid]] < t) lo <- mid+1 else hi <- mid-1'), L('done', '  -1'), L('done', '}')],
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