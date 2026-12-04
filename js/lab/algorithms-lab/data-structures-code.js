/*
 * Lab data-structures source listings — per operation per language.
 *
 *   Lab.dataStructuresCode.get(op, lang) -> [ listing, ... ]
 *
 * add and remove each have two listings (the array-list function and the
 * index-list function) so the toolbox can show one window on the left and one
 * on the right. The others have a single listing. Each logical id the engine
 * emits appears on exactly one line.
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
    add: {
      csharp: [
        [L(null, 'void Add(List<int> a, int v) {'), L('append', '  a.Add(v);'), L('done', '}')],
        [L(null, 'int IndexInsert(int[] a, int[] idx, int v) {'), L(null, '  int lo = 0, hi = idx.Length-1, pos = idx.Length;'), L('search', '  while (lo <= hi) { int mid=(lo+hi)/2; if (a[idx[mid]] < v) lo=mid+1; else { pos=mid; hi=mid-1; } }'), L('shift', '  for (int k = idx.Length; k > pos; k--) idx[k] = idx[k-1];'), L('insert', '  idx[pos] = a.Length-1;'), L('done', '  return pos;'), L(null, '}')],
      ],
      rust: [
        [L(null, 'fn add(a: &mut Vec<i32>, v: i32) {'), L('append', '  a.push(v);'), L('done', '}')],
        [L(null, 'fn index_insert(a: &[i32], idx: &mut Vec<usize>, v: i32) {'), L(null, '  let (mut lo, mut hi, mut pos) = (0isize, idx.len() as isize-1, idx.len());'), L('search', '  while lo <= hi { let mid=((lo+hi)/2) as usize; if a[idx[mid]] < v { lo=mid as isize+1; } else { pos=mid; hi=mid as isize-1; } }'), L('shift', '  idx.insert(pos, a.len()-1);'), L('insert', '  // idx[pos] == a.len()-1'), L('done', '}')],
      ],
      js: [
        [L(null, 'function add(a, v) {'), L('append', '  a.push(v);'), L('done', '}')],
        [L(null, 'function indexInsert(a, idx, v) {'), L(null, '  let lo = 0, hi = idx.length-1, pos = idx.length;'), L('search', '  while (lo <= hi) { const mid=(lo+hi)>>1; a[idx[mid]] < v ? (lo=mid+1) : (pos=mid, hi=mid-1); }'), L('shift', '  idx.splice(pos, 0, a.length-1);'), L('insert', '  // idx[pos] == a.length-1'), L('done', '  return pos;'), L(null, '}')],
      ],
      python: [
        [L(null, 'def add(a, v):'), L('append', '  a.append(v)'), L('done', '  # appended')],
        [L(null, 'def index_insert(a, idx, v):'), L(null, '  lo, hi, pos = 0, len(idx)-1, len(idx)'), L('search', '  while lo <= hi:'), L(null, '    mid = (lo+hi)//2'), L(null, '    if a[idx[mid]] < v: lo = mid+1'), L(null, '    else: pos, hi = mid, mid-1'), L('shift', '  idx.insert(pos, len(a)-1)'), L('insert', '  # idx[pos] == len(a)-1'), L('done', '  return pos')],
      ],
      matlab: [
        [L(null, 'function a = add(a, v)'), L('append', '  a(end+1) = v;'), L('done', 'end')],
        [L(null, 'function idx = indexInsert(a, idx, v)'), L(null, '  lo = 1; hi = numel(idx); pos = numel(idx)+1;'), L('search', '  while lo <= hi, mid = floor((lo+hi)/2); if a(idx(mid)) < v, lo = mid+1; else, pos = mid; hi = mid-1; end, end'), L('shift', '  idx = [idx(1:pos-1), numel(a), idx(pos:end)];'), L('insert', '  % idx(pos) == numel(a)'), L('done', 'end')],
      ],
      r: [
        [L(null, 'add <- function(a, v) {'), L('append', '  c(a, v)'), L('done', '}')],
        [L(null, 'indexInsert <- function(a, idx, v) {'), L(null, '  lo <- 1; hi <- length(idx); pos <- length(idx)+1'), L('search', '  while (lo <= hi) { mid <- (lo+hi) %/% 2; if (a[idx[mid]] < v) lo <- mid+1 else { pos <- mid; hi <- mid-1 } }'), L('shift', '  append(idx, length(a), pos)'), L('insert', '  # idx[pos] == length(a)'), L('done', '  pos'), L(null, '}')],
      ],
    },
    remove: {
      csharp: [
        [L(null, 'void RemoveAt(List<int> a, int i) {'), L('unlink', '  a.RemoveAt(i);'), L('done', '}')],
        [L(null, 'void IndexRemove(int[] idx, int i) {'), L('find', '  int p = Array.IndexOf(idx, i);'), L('unlinkidx', '  for (int k = p; k < idx.Length-1; k++) idx[k] = idx[k+1];'), L('done', '}')],
      ],
      rust: [
        [L(null, 'fn remove_at(a: &mut Vec<i32>, i: usize) {'), L('unlink', '  a.remove(i);'), L('done', '}')],
        [L(null, 'fn index_remove(idx: &mut Vec<usize>, i: usize) {'), L('find', '  let p = idx.iter().position(|&x| x == i).unwrap();'), L('unlinkidx', '  idx.remove(p);'), L('done', '}')],
      ],
      js: [
        [L(null, 'function removeAt(a, i) {'), L('unlink', '  a.splice(i, 1);'), L('done', '}')],
        [L(null, 'function indexRemove(idx, i) {'), L('find', '  const p = idx.indexOf(i);'), L('unlinkidx', '  idx.splice(p, 1);'), L('done', '}')],
      ],
      python: [
        [L(null, 'def remove_at(a, i):'), L('unlink', '  a.pop(i)'), L('done', '  # removed')],
        [L(null, 'def index_remove(idx, i):'), L('find', '  p = idx.index(i)'), L('unlinkidx', '  idx.pop(p)'), L('done', '  # removed')],
      ],
      matlab: [
        [L(null, 'function a = removeAt(a, i)'), L('unlink', '  a(i) = [];'), L('done', 'end')],
        [L(null, 'function idx = indexRemove(idx, i)'), L('find', '  p = find(idx == i, 1);'), L('unlinkidx', '  idx(p) = [];'), L('done', 'end')],
      ],
      r: [
        [L(null, 'removeAt <- function(a, i) {'), L('unlink', '  a[-i]'), L('done', '}')],
        [L(null, 'indexRemove <- function(idx, i) {'), L('find', '  p <- which(idx == i)'), L('unlinkidx', '  idx[-p]'), L('done', '}')],
      ],
    },
    find: {
      csharp: [[L(null, 'int IndexSearch(int[] a, int[] idx, int t) {'), L(null, '  int lo = 0, hi = idx.Length-1;'), L(null, '  while (lo <= hi) {'), L(null, '    int mid = (lo+hi)/2;'), L('compare', '    if (a[idx[mid]] == t)'), L('found', '      return idx[mid];'), L('narrow', '    if (a[idx[mid]] < t) lo = mid+1; else hi = mid-1;'), L('done', '  return -1;'), L(null, '}')]],
      rust: [[L(null, 'fn index_search(a: &[i32], idx: &[usize], t: i32) -> Option<usize> {'), L(null, '  let (mut lo, mut hi) = (0isize, idx.len() as isize-1);'), L(null, '  while lo <= hi {'), L(null, '    let mid = ((lo+hi)/2) as usize;'), L('compare', '    if a[idx[mid]] == t {'), L('found', '      return Some(idx[mid]);'), L('narrow', '    if a[idx[mid]] < t { lo = mid as isize+1; } else { hi = mid as isize-1; }'), L('done', '  None'), L(null, '}')]],
      js: [[L(null, 'function indexSearch(a, idx, t) {'), L(null, '  let lo = 0, hi = idx.length-1;'), L(null, '  while (lo <= hi) {'), L(null, '    const mid = (lo+hi)>>1;'), L('compare', '    if (a[idx[mid]] === t)'), L('found', '      return idx[mid];'), L('narrow', '    a[idx[mid]] < t ? (lo = mid+1) : (hi = mid-1);'), L('done', '  return -1;'), L(null, '}')]],
      python: [[L(null, 'def index_search(a, idx, t):'), L(null, '  lo, hi = 0, len(idx)-1'), L(null, '  while lo <= hi:'), L(null, '    mid = (lo+hi)//2'), L('compare', '    if a[idx[mid]] == t:'), L('found', '      return idx[mid]'), L('narrow', '    if a[idx[mid]] < t: lo = mid+1'), L(null, '    else: hi = mid-1'), L('done', '  return -1')]],
      matlab: [[L(null, 'function i = indexSearch(a, idx, t)'), L(null, '  lo = 1; hi = numel(idx);'), L(null, '  while lo <= hi'), L(null, '    mid = floor((lo+hi)/2);'), L('compare', '    if a(idx(mid)) == t'), L('found', '      i = idx(mid); return;'), L('narrow', '    elseif a(idx(mid)) < t, lo = mid+1;'), L(null, '    else, hi = mid-1; end'), L('done', '  i = -1;')]],
      r: [[L(null, 'indexSearch <- function(a, idx, t) {'), L(null, '  lo <- 1; hi <- length(idx)'), L(null, '  while (lo <= hi) {'), L(null, '    mid <- (lo+hi) %/% 2'), L('compare', '    if (a[idx[mid]] == t)'), L('found', '      return(idx[mid])'), L('narrow', '    if (a[idx[mid]] < t) lo <- mid+1 else hi <- mid-1'), L('done', '  -1'), L(null, '}')]],
    },
    findMin: {
      csharp: [[L(null, 'int FindMin(int[] idx) {'), L('read', '  int p = idx[0];'), L('found', '  return p;'), L(null, '}')]],
      rust: [[L(null, 'fn find_min(idx: &[usize]) -> usize {'), L('read', '  let p = idx[0];'), L('found', '  p'), L(null, '}')]],
      js: [[L(null, 'function findMin(idx) {'), L('read', '  const p = idx[0];'), L('found', '  return p;'), L(null, '}')]],
      python: [[L(null, 'def find_min(idx):'), L('read', '  p = idx[0]'), L('found', '  return p')]],
      matlab: [[L(null, 'function p = findMin(idx)'), L('read', '  i = idx(1);'), L('found', '  p = i;'), L('done', 'end')]],
      r: [[L(null, 'findMin <- function(idx) {'), L('read', '  p <- idx[1]'), L('found', '  p'), L(null, '}')]],
    },
    findMax: {
      csharp: [[L(null, 'int FindMax(int[] idx) {'), L('read', '  int p = idx[idx.Length-1];'), L('found', '  return p;'), L(null, '}')]],
      rust: [[L(null, 'fn find_max(idx: &[usize]) -> usize {'), L('read', '  let p = idx[idx.len()-1];'), L('found', '  p'), L(null, '}')]],
      js: [[L(null, 'function findMax(idx) {'), L('read', '  const p = idx[idx.length-1];'), L('found', '  return p;'), L(null, '}')]],
      python: [[L(null, 'def find_max(idx):'), L('read', '  p = idx[-1]'), L('found', '  return p')]],
      matlab: [[L(null, 'function p = findMax(idx)'), L('read', '  i = idx(end);'), L('found', '  p = i;'), L('done', 'end')]],
      r: [[L(null, 'findMax <- function(idx) {'), L('read', '  p <- idx[length(idx)]'), L('found', '  p'), L(null, '}')]],
    },
    sort: {
      csharp: [[L(null, 'void SortIndex(int[] a, int[] idx) {'), L('read', '  for (int i = 0; i < idx.Length-1; i++) {'), L(null, '    int min = i;'), L('compare', '    for (int j = i+1; j < idx.Length; j++) if (a[idx[j]] < a[idx[min]]) min = j;'), L('swap', '    (idx[i], idx[min]) = (idx[min], idx[i]);'), L('done', '  }'), L(null, '}')]],
      rust: [[L(null, 'fn sort_index(a: &[i32], idx: &mut [usize]) {'), L('read', '  for i in 0..idx.len()-1 {'), L(null, '    let mut min = i;'), L('compare', '    for j in i+1..idx.len() { if a[idx[j]] < a[idx[min]] { min = j; } }'), L('swap', '    idx.swap(i, min);'), L('done', '  }'), L(null, '}')]],
      js: [[L(null, 'function sortIndex(a, idx) {'), L('read', '  for (let i = 0; i < idx.length-1; i++) {'), L(null, '    let min = i;'), L('compare', '    for (let j = i+1; j < idx.length; j++) if (a[idx[j]] < a[idx[min]]) min = j;'), L('swap', '    [idx[i], idx[min]] = [idx[min], idx[i]];'), L('done', '  }'), L(null, '}')]],
      python: [[L(null, 'def sort_index(a, idx):'), L('read', '  for i in range(len(idx)-1):'), L(null, '    min = i'), L('compare', '    for j in range(i+1, len(idx)):'), L(null, '      if a[idx[j]] < a[idx[min]]: min = j'), L('swap', '    idx[i], idx[min] = idx[min], idx[i]'), L('done', '  # sorted')]],
      matlab: [[L(null, 'function idx = sortIndex(a, idx)'), L('read', '  for i = 1:numel(idx)-1'), L(null, '    min = i;'), L('compare', '    for j = i+1:numel(idx), if a(idx(j)) < a(idx(min)), min = j; end, end'), L('swap', '    idx([i, min]) = idx([min, i]);'), L('done', '  end'), L(null, 'end')]],
      r: [[L(null, 'sortIndex <- function(a, idx) {'), L('read', '  for (i in 1:(length(idx)-1)) {'), L(null, '    min <- i'), L('compare', '    for (j in (i+1):length(idx)) if (a[idx[j]] < a[idx[min]]) min <- j'), L('swap', '    idx[c(i, min)] <- idx[c(min, i)]'), L('done', '  }'), L(null, '}')]],
    },
  };

  function get(op, lang) {
    var byOp = CODE[op] || CODE.add;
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