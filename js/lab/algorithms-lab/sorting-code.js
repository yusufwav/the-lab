/*
 * Lab sorting source listings — one per algorithm per language.
 *
 *   Lab.sortingCode.LANGUAGES          -> [{ id, label }]
 *   Lab.sortingCode.get(algo, lang)    -> [{ id, text }]
 *
 * Each line carries the logical `id` the engine puts on a step (see
 * sorting.js): 'compare', 'swap', 'break', 'min', 'newmin', 'key', 'while',
 * 'shift', 'insert'. The toolbox highlights the line whose id matches the
 * current step, so the same run reads correctly in every language. Lines with
 * a null id are never highlighted (braces, declarations, and so on).
 *
 * The listings are line-aligned to the algorithm, not compiled: they are the
 * running source, kept short so the whole routine fits the mini window.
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
    /* ---------------- bubble ---------------- */
    bubble: {
      csharp: [
        L('outer', 'for (int i = 0; i < n - 1; i++) {'),
        L('init', '  bool swapped = false;'),
        L('inner', '  for (int j = 0; j < n - 1 - i; j++) {'),
        L('compare', '    if (a[j] > a[j + 1]) {'),
        L('swap', '      (a[j], a[j + 1]) = (a[j + 1], a[j]);'),
        L('settrue', '      swapped = true;'),
        L('break', '  if (!swapped) break;'),
      ],
      rust: [
        L('outer', 'for i in 0..n - 1 {'),
        L('init', '  let mut swapped = false;'),
        L('inner', '  for j in 0..n - 1 - i {'),
        L('compare', '    if a[j] > a[j + 1] {'),
        L('swap', '      a.swap(j, j + 1);'),
        L('settrue', '      swapped = true;'),
        L('break', '  if !swapped { break; }'),
      ],
      js: [
        L('outer', 'for (let i = 0; i < n - 1; i++) {'),
        L('init', '  let swapped = false;'),
        L('inner', '  for (let j = 0; j < n - 1 - i; j++) {'),
        L('compare', '    if (a[j] > a[j + 1]) {'),
        L('swap', '      [a[j], a[j + 1]] = [a[j + 1], a[j]];'),
        L('settrue', '      swapped = true;'),
        L('break', '  if (!swapped) break;'),
      ],
      python: [
        L('outer', 'for i in range(n - 1):'),
        L('init', '  swapped = False'),
        L('inner', '  for j in range(n - 1 - i):'),
        L('compare', '    if a[j] > a[j + 1]:'),
        L('swap', '      a[j], a[j + 1] = a[j + 1], a[j]'),
        L('settrue', '      swapped = True'),
        L('break', '  if not swapped: break'),
      ],
      matlab: [
        L('outer', 'for i = 1:n-1'),
        L('init', '  swapped = false;'),
        L('inner', '  for j = 1:n-1-i'),
        L('compare', '    if a(j) > a(j+1)'),
        L('swap', '      a([j, j+1]) = a([j+1, j]);'),
        L('settrue', '      swapped = true;'),
        L('break', '  if ~swapped, break; end'),
      ],
      r: [
        L('outer', 'for (i in 1:(n - 1)) {'),
        L('init', '  swapped <- FALSE'),
        L('inner', '  for (j in 1:(n - 1 - i)) {'),
        L('compare', '    if (a[j] > a[j + 1]) {'),
        L('swap', '      a[c(j, j + 1)] <- a[c(j + 1, j)]'),
        L('settrue', '      swapped <- TRUE'),
        L('break', '  if (!swapped) break'),
      ],
    },

    /* ---------------- selection ---------------- */
    selection: {
      csharp: [
        L('outer', 'for (int i = 0; i < n - 1; i++) {'),
        L('min', '  int min = i;'),
        L('inner', '  for (int j = i + 1; j < n; j++) {'),
        L('compare', '    if (a[j] < a[min]) {'),
        L('newmin', '      min = j;'),
        L('swap', '  (a[i], a[min]) = (a[min], a[i]);'),
      ],
      rust: [
        L('outer', 'for i in 0..n - 1 {'),
        L('min', '  let mut min = i;'),
        L('inner', '  for j in i + 1..n {'),
        L('compare', '    if a[j] < a[min] {'),
        L('newmin', '      min = j;'),
        L('swap', '  a.swap(i, min);'),
      ],
      js: [
        L('outer', 'for (let i = 0; i < n - 1; i++) {'),
        L('min', '  let min = i;'),
        L('inner', '  for (let j = i + 1; j < n; j++) {'),
        L('compare', '    if (a[j] < a[min]) {'),
        L('newmin', '      min = j;'),
        L('swap', '  [a[i], a[min]] = [a[min], a[i]];'),
      ],
      python: [
        L('outer', 'for i in range(n - 1):'),
        L('min', '  min = i'),
        L('inner', '  for j in range(i + 1, n):'),
        L('compare', '    if a[j] < a[min]:'),
        L('newmin', '      min = j'),
        L('swap', '  a[i], a[min] = a[min], a[i]'),
      ],
      matlab: [
        L('outer', 'for i = 1:n-1'),
        L('min', '  min = i;'),
        L('inner', '  for j = i+1:n'),
        L('compare', '    if a(j) < a(min)'),
        L('newmin', '      min = j;'),
        L('swap', '  a([i, min]) = a([min, i]);'),
      ],
      r: [
        L('outer', 'for (i in 1:(n - 1)) {'),
        L('min', '  min <- i'),
        L('inner', '  for (j in (i + 1):n) {'),
        L('compare', '    if (a[j] < a[min]) {'),
        L('newmin', '      min <- j'),
        L('swap', '  a[c(i, min)] <- a[c(min, i)]'),
      ],
    },

    /* ---------------- insertion ---------------- */
    insertion: {
      csharp: [
        L('outer', 'for (int i = 1; i < n; i++) {'),
        L('key', '  int key = a[i];'),
        L('j', '  int j = i - 1;'),
        L('while', '  while (j >= 0 && a[j] > key) {'),
        L('shift', '    a[j + 1] = a[j];'),
        L('dec', '    j--;'),
        L('insert', '  a[j + 1] = key;'),
      ],
      rust: [
        L('outer', 'for i in 1..n {'),
        L('key', '  let key = a[i];'),
        L('j', '  let mut j = i as isize - 1;'),
        L('while', '  while j >= 0 && a[j as usize] > key {'),
        L('shift', '    a[j as usize + 1] = a[j as usize];'),
        L('dec', '    j -= 1;'),
        L('insert', '  a[j as usize + 1] = key;'),
      ],
      js: [
        L('outer', 'for (let i = 1; i < n; i++) {'),
        L('key', '  const key = a[i];'),
        L('j', '  let j = i - 1;'),
        L('while', '  while (j >= 0 && a[j] > key) {'),
        L('shift', '    a[j + 1] = a[j];'),
        L('dec', '    j--;'),
        L('insert', '  a[j + 1] = key;'),
      ],
      python: [
        L('outer', 'for i in range(1, n):'),
        L('key', '  key = a[i]'),
        L('j', '  j = i - 1'),
        L('while', '  while j >= 0 and a[j] > key:'),
        L('shift', '    a[j + 1] = a[j]'),
        L('dec', '    j -= 1'),
        L('insert', '  a[j + 1] = key'),
      ],
      matlab: [
        L('outer', 'for i = 2:n'),
        L('key', '  key = a(i);'),
        L('j', '  j = i - 1;'),
        L('while', '  while j >= 1 && a(j) > key'),
        L('shift', '    a(j + 1) = a(j);'),
        L('dec', '    j = j - 1;'),
        L('insert', '  a(j + 1) = key;'),
      ],
      r: [
        L('outer', 'for (i in 2:n) {'),
        L('key', '  key <- a[i]'),
        L('j', '  j <- i - 1'),
        L('while', '  while (j >= 1 && a[j] > key) {'),
        L('shift', '    a[j + 1] <- a[j]'),
        L('dec', '    j <- j - 1'),
        L('insert', '  a[j + 1] <- key'),
      ],
    },

    /* ---------------- merge ---------------- */
    merge: {
      csharp: [
        L('call', 'void MergeSort(int[] a, int lo, int hi) {'),
        L('split', '  if (hi - lo <= 1) return;'),
        L('split', '  int mid = (lo + hi) / 2;'),
        L('split', '  MergeSort(a, lo, mid); MergeSort(a, mid, hi);'),
        L('merge', '  int[] buf = new int[hi - lo]; int i = lo, j = mid, k = 0;'),
        L('compare', '  while (i < mid && j < hi)'),
        L('compare', '    buf[k++] = a[i] <= a[j] ? a[i++] : a[j++];'),
        L('copy', '  for (int t = lo; t < hi; t++) a[t] = buf[t - lo];'),
        L('done', '}'),
      ],
      rust: [
        L('call', 'fn merge_sort(a: &mut [i32], lo: usize, hi: usize) {'),
        L('split', '  if hi - lo <= 1 { return; }'),
        L('split', '  let mid = (lo + hi) / 2;'),
        L('split', '  merge_sort(a, lo, mid); merge_sort(a, mid, hi);'),
        L('merge', '  let mut buf = a[lo..hi].to_vec(); let (mut i, mut j) = (lo, mid); let mut k = 0;'),
        L('compare', '  while i < mid && j < hi {'),
        L('compare', '    buf[k] = if a[i] <= a[j] { let v = a[i]; i += 1; v } else { let v = a[j]; j += 1; v }; k += 1;'),
        L('copy', '  for t in lo..hi { a[t] = buf[t - lo]; }'),
        L('done', '}'),
      ],
      js: [
        L('call', 'function mergeSort(a, lo, hi) {'),
        L('split', '  if (hi - lo <= 1) return;'),
        L('split', '  const mid = (lo + hi) >> 1;'),
        L('split', '  mergeSort(a, lo, mid); mergeSort(a, mid, hi);'),
        L('merge', '  const buf = []; let i = lo, j = mid;'),
        L('compare', '  while (i < mid && j < hi)'),
        L('compare', '    buf.push(a[i] <= a[j] ? a[i++] : a[j++]);'),
        L('copy', '  for (let t = lo; t < hi; t++) a[t] = buf[t - lo];'),
        L('done', '}'),
      ],
      python: [
        L('call', 'def merge_sort(a, lo, hi):'),
        L('split', '  if hi - lo <= 1: return'),
        L('split', '  mid = (lo + hi) // 2'),
        L('split', '  merge_sort(a, lo, mid); merge_sort(a, mid, hi)'),
        L('merge', '  buf = []; i, j = lo, mid'),
        L('compare', '  while i < mid and j < hi:'),
        L('compare', '    if a[i] <= a[j]: buf.append(a[i]); i += 1'),
        L('compare', '    else: buf.append(a[j]); j += 1'),
        L('copy', '  a[lo:hi] = buf'),
        L('done', '  # merged'),
      ],
      matlab: [
        L('call', 'function a = mergeSort(a, lo, hi)'),
        L('split', '  if hi - lo <= 1, return; end'),
        L('split', '  mid = floor((lo + hi) / 2);'),
        L('split', '  a = mergeSort(a, lo, mid); a = mergeSort(a, mid, hi);'),
        L('merge', '  buf = []; i = lo; j = mid;'),
        L('compare', '  while i < mid && j < hi'),
        L('compare', '    if a(i) <= a(j), buf(end+1) = a(i); i = i+1;'),
        L('compare', '    else, buf(end+1) = a(j); j = j+1; end'),
        L('copy', '  a(lo:hi-1) = buf;'),
        L('done', 'end'),
      ],
      r: [
        L('call', 'mergeSort <- function(a, lo, hi) {'),
        L('split', '  if (hi - lo <= 1) return(a)'),
        L('split', '  mid <- (lo + hi) %/% 2'),
        L('split', '  a <- mergeSort(a, lo, mid); a <- mergeSort(a, mid, hi)'),
        L('merge', '  buf <- c(); i <- lo; j <- mid'),
        L('compare', '  while (i < mid && j < hi) {'),
        L('compare', '    if (a[i] <= a[j]) { buf <- c(buf, a[i]); i <- i + 1 }'),
        L('compare', '    else { buf <- c(buf, a[j]); j <- j + 1 }'),
        L('copy', '  a[lo:hi] <- buf'),
        L('done', '}'),
      ],
    },

    /* ---------------- quick ---------------- */
    quick: {
      csharp: [
        L('call', 'void QuickSort(int[] a, int lo, int hi) {'),
        L('pivot', '  if (lo >= hi) return;'),
        L('pivot', '  int pivot = a[hi], i = lo - 1;'),
        L('compare', '  for (int j = lo; j < hi; j++)'),
        L('compare', '    if (a[j] < pivot) {'),
        L('swap', '      int tmp = a[++i]; a[i] = a[j]; a[j] = tmp;'),
        L('swap', '  (a[i + 1], a[hi]) = (a[hi], a[i + 1]);'),
        L('place', '  int p = i + 1;'),
        L('call', '  QuickSort(a, lo, p - 1); QuickSort(a, p + 1, hi);'),
        L('done', '}'),
      ],
      rust: [
        L('call', 'fn quick_sort(a: &mut [i32], lo: isize, hi: isize) {'),
        L('pivot', '  if lo >= hi { return; }'),
        L('pivot', '  let pivot = a[hi as usize]; let mut i = lo - 1;'),
        L('compare', '  for j in lo..hi {'),
        L('compare', '    if a[j as usize] < pivot {'),
        L('swap', '      i += 1; a.swap(i as usize, j as usize);'),
        L('swap', '  a.swap((i + 1) as usize, hi as usize);'),
        L('place', '  let p = i + 1;'),
        L('call', '  quick_sort(a, lo, p - 1); quick_sort(a, p + 1, hi);'),
        L('done', '}'),
      ],
      js: [
        L('call', 'function quickSort(a, lo, hi) {'),
        L('pivot', '  if (lo >= hi) return;'),
        L('pivot', '  const pivot = a[hi]; let i = lo - 1;'),
        L('compare', '  for (let j = lo; j < hi; j++)'),
        L('compare', '    if (a[j] < pivot) {'),
        L('swap', '      const t = a[++i]; a[i] = a[j]; a[j] = t;'),
        L('swap', '  [a[i + 1], a[hi]] = [a[hi], a[i + 1]];'),
        L('place', '  const p = i + 1;'),
        L('call', '  quickSort(a, lo, p - 1); quickSort(a, p + 1, hi);'),
        L('done', '}'),
      ],
      python: [
        L('call', 'def quick_sort(a, lo, hi):'),
        L('pivot', '  if lo >= hi: return'),
        L('pivot', '  pivot, i = a[hi], lo - 1'),
        L('compare', '  for j in range(lo, hi):'),
        L('compare', '    if a[j] < pivot:'),
        L('swap', '      i += 1; a[i], a[j] = a[j], a[i]'),
        L('swap', '  i += 1; a[i], a[hi] = a[hi], a[i]'),
        L('place', '  p = i'),
        L('call', '  quick_sort(a, lo, p - 1); quick_sort(a, p + 1, hi)'),
        L('done', '  # placed'),
      ],
      matlab: [
        L('call', 'function a = quickSort(a, lo, hi)'),
        L('pivot', '  if lo >= hi, return; end'),
        L('pivot', '  pivot = a(hi); i = lo - 1;'),
        L('compare', '  for j = lo:hi-1'),
        L('compare', '    if a(j) < pivot'),
        L('swap', '      i = i + 1; a([i, j]) = a([j, i]);'),
        L('swap', '  a([i+1, hi]) = a([hi, i+1]);'),
        L('place', '  p = i + 1;'),
        L('call', '  a = quickSort(a, lo, p-1); a = quickSort(a, p+1, hi);'),
        L('done', 'end'),
      ],
      r: [
        L('call', 'quickSort <- function(a, lo, hi) {'),
        L('pivot', '  if (lo >= hi) return(a)'),
        L('pivot', '  pivot <- a[hi]; i <- lo - 1'),
        L('compare', '  for (j in lo:(hi - 1)) {'),
        L('compare', '    if (a[j] < pivot) {'),
        L('swap', '      i <- i + 1; a[c(i, j)] <- a[c(j, i)]'),
        L('swap', '  a[c(i + 1, hi)] <- a[c(hi, i + 1)]'),
        L('place', '  p <- i + 1'),
        L('call', '  a <- quickSort(a, lo, p - 1); a <- quickSort(a, p + 1, hi)'),
        L('done', '}'),
      ],
    },

    /* ---------------- heap ---------------- */
    heap: {
      csharp: [
        L('call', 'void HeapSort(int[] a) {'),
        L('heapify', '  for (int i = n / 2 - 1; i >= 0; i--) Sift(a, i, n);'),
        L('swap', '  for (int end = n - 1; end > 0; end--) {'),
        L('swap', '    (a[0], a[end]) = (a[end], a[0]);'),
        L('call', '    Sift(a, 0, end);'),
        L('done', '}'),
        L('heapify', 'void Sift(int[] a, int root, int size) {'),
        L('compare', '  int l = 2*root+1, r = 2*root+2, big = root;'),
        L('compare', '  if (l < size && a[l] > a[big]) big = l;'),
        L('compare', '  if (r < size && a[r] > a[big]) big = r;'),
        L('swap', '  if (big != root) { (a[root], a[big]) = (a[big], a[root]); Sift(a, big, size); }'),
        L('done', '}'),
      ],
      rust: [
        L('call', 'fn heap_sort(a: &mut [i32]) {'),
        L('heapify', '  let n = a.len();'),
        L('heapify', '  for i in (0..n / 2).rev() { sift(a, i, n); }'),
        L('swap', '  for end in (1..n).rev() {'),
        L('swap', '    a.swap(0, end);'),
        L('call', '    sift(a, 0, end);'),
        L('done', '}'),
        L('heapify', 'fn sift(a: &mut [i32], mut root: usize, size: usize) {'),
        L('compare', '  loop {'),
        L('compare', '    let (l, r, mut big) = (2*root+1, 2*root+2, root);'),
        L('compare', '    if l < size && a[l] > a[big] { big = l; }'),
        L('compare', '    if r < size && a[r] > a[big] { big = r; }'),
        L('swap', '    if big == root { break; } a.swap(root, big); root = big;'),
        L('done', '}'),
      ],
      js: [
        L('call', 'function heapSort(a) {'),
        L('heapify', '  const n = a.length;'),
        L('heapify', '  for (let i = (n >> 1) - 1; i >= 0; i--) sift(a, i, n);'),
        L('swap', '  for (let end = n - 1; end > 0; end--) {'),
        L('swap', '    [a[0], a[end]] = [a[end], a[0]];'),
        L('call', '    sift(a, 0, end);'),
        L('done', '}'),
        L('heapify', 'function sift(a, root, size) {'),
        L('compare', '  let l = 2*root+1, r = 2*root+2, big = root;'),
        L('compare', '  if (l < size && a[l] > a[big]) big = l;'),
        L('compare', '  if (r < size && a[r] > a[big]) big = r;'),
        L('swap', '  if (big !== root) { [a[root], a[big]] = [a[big], a[root]]; sift(a, big, size); }'),
        L('done', '}'),
      ],
      python: [
        L('call', 'def heap_sort(a):'),
        L('heapify', '  n = len(a)'),
        L('heapify', '  for i in range(n // 2 - 1, -1, -1): sift(a, i, n)'),
        L('swap', '  for end in range(n - 1, 0, -1):'),
        L('swap', '    a[0], a[end] = a[end], a[0]'),
        L('call', '    sift(a, 0, end)'),
        L('done', '  # sifted'),
        L('heapify', 'def sift(a, root, size):'),
        L('compare', '  l, r, big = 2*root+1, 2*root+2, root'),
        L('compare', '  if l < size and a[l] > a[big]: big = l'),
        L('compare', '  if r < size and a[r] > a[big]: big = r'),
        L('swap', '  if big != root: a[root], a[big] = a[big], a[root]; sift(a, big, size)'),
      ],
      matlab: [
        L('call', 'function a = heapSort(a)'),
        L('heapify', '  n = numel(a);'),
        L('heapify', '  for i = floor(n/2):-1:1, a = sift(a, i, n); end'),
        L('swap', '  for end = n:-1:2'),
        L('swap', '    a([1, end]) = a([end, 1]);'),
        L('call', '    a = sift(a, 1, end);'),
        L('done', '  end'),
        L('heapify', 'function a = sift(a, root, size)'),
        L('compare', '  l = 2*root; r = 2*root+1; big = root;'),
        L('compare', '  if l <= size && a(l) > a(big), big = l; end'),
        L('compare', '  if r <= size && a(r) > a(big), big = r; end'),
        L('swap', '  if big ~= root, a([root, big]) = a([big, root]); a = sift(a, big, size); end'),
      ],
      r: [
        L('call', 'heapSort <- function(a) {'),
        L('heapify', '  n <- length(a)'),
        L('heapify', '  for (i in (n %/% 2):1) a <- sift(a, i, n)'),
        L('swap', '  for (end in n:2) {'),
        L('swap', '    a[c(1, end)] <- a[c(end, 1)]'),
        L('call', '    a <- sift(a, 1, end)'),
        L('done', '  }'),
        L('heapify', 'sift <- function(a, root, size) {'),
        L('compare', '  l <- 2*root; r <- 2*root+1; big <- root'),
        L('compare', '  if (l <= size && a[l] > a[big]) big <- l'),
        L('compare', '  if (r <= size && a[r] > a[big]) big <- r'),
        L('swap', '  if (big != root) { a[c(root,big)] <- a[c(big,root)]; a <- sift(a,big,size) }'),
      ],
    },
  };

  function get(algo, lang) {
    var byAlgo = CODE[algo] || CODE.bubble;
    return byAlgo[lang] || byAlgo.csharp;
  }

  function label(lang) {
    for (var i = 0; i < LANGUAGES.length; i++) if (LANGUAGES[i].id === lang) return LANGUAGES[i].label;
    return lang;
  }

  Lab.sortingCode = {
    LANGUAGES: LANGUAGES,
    CODE: CODE,
    get: get,
    label: label,
  };
})();