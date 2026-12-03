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