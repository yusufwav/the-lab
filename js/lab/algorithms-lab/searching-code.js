/*
 * Lab searching source listings — one per algorithm per language.
 *
 *   Lab.searchingCode.LANGUAGES        -> [{ id, label }]
 *   Lab.searchingCode.get(algo, lang)  -> [{ id, text }]
 *
 * Each line carries the logical `id` the engine puts on a step (see
 * searching.js): 'loop', 'check', 'found', 'done' for linear; 'init', 'loop',
 * 'mid', 'compare', 'found', 'narrow', 'done' for binary. The toolbox
 * highlights the line whose id matches the current step. A null id is never
 * highlighted.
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
    linear: {
      csharp: [
        L('loop', 'int LinearSearch(int[] a, int target) {'),
        L('loop', '  for (int i = 0; i < a.Length; i++) {'),
        L('check', '    if (a[i] == target)'),
        L('found', '      return i;'),
        L('done', '  }'),
        L('done', '  return -1;'),
      ],
      rust: [
        L('loop', 'fn linear_search(a: &[i32], target: i32) -> Option<usize> {'),
        L('loop', '  for i in 0..a.len() {'),
        L('check', '    if a[i] == target {'),
        L('found', '      return Some(i);'),
        L('done', '  }'),
        L('done', '  None'),
      ],
      js: [
        L('loop', 'function linearSearch(a, target) {'),
        L('loop', '  for (let i = 0; i < a.length; i++) {'),
        L('check', '    if (a[i] === target)'),
        L('found', '      return i;'),
        L('done', '  }'),
        L('done', '  return -1;'),
      ],
      python: [
        L('loop', 'def linear_search(a, target):'),
        L('loop', '  for i in range(len(a)):'),
        L('check', '    if a[i] == target:'),
        L('found', '      return i'),
        L('done', '  return -1'),
      ],
      matlab: [
        L('loop', 'function i = linearSearch(a, target)'),
        L('loop', '  for i = 1:numel(a)'),
        L('check', '    if a(i) == target'),
        L('found', '      return;'),
        L('done', '  end'),
        L('done', '  i = -1;'),
      ],
      r: [
        L('loop', 'linearSearch <- function(a, target) {'),
        L('loop', '  for (i in seq_along(a)) {'),
        L('check', '    if (a[i] == target)'),
        L('found', '      return(i)'),
        L('done', '  }'),
        L('done', '  -1'),
      ],
    },

    binary: {
      csharp: [
        L('init', 'int BinarySearch(int[] a, int target) {'),
        L('init', '  int lo = 0, hi = a.Length - 1;'),
        L('loop', '  while (lo <= hi) {'),
        L('mid', '    int mid = (lo + hi) / 2;'),
        L('compare', '    if (a[mid] == target)'),
        L('found', '      return mid;'),
        L('narrow', '    if (a[mid] < target) lo = mid + 1; else hi = mid - 1;'),
        L('done', '  }'),
        L('done', '  return -1;'),
      ],
      rust: [
        L('init', 'fn binary_search(a: &[i32], target: i32) -> Option<usize> {'),
        L('init', '  let (mut lo, mut hi) = (0isize, a.len() as isize - 1);'),
        L('loop', '  while lo <= hi {'),
        L('mid', '    let mid = ((lo + hi) / 2) as usize;'),
        L('compare', '    if a[mid] == target {'),
        L('found', '      return Some(mid);'),
        L('narrow', '    if a[mid] < target { lo = mid as isize + 1; } else { hi = mid as isize - 1; }'),
        L('done', '  }'),
        L('done', '  None'),
      ],
      js: [
        L('init', 'function binarySearch(a, target) {'),
        L('init', '  let lo = 0, hi = a.length - 1;'),
        L('loop', '  while (lo <= hi) {'),
        L('mid', '    const mid = (lo + hi) >> 1;'),
        L('compare', '    if (a[mid] === target)'),
        L('found', '      return mid;'),
        L('narrow', '    a[mid] < target ? (lo = mid + 1) : (hi = mid - 1);'),
        L('done', '  }'),
        L('done', '  return -1;'),
      ],
      python: [
        L('init', 'def binary_search(a, target):'),
        L('init', '  lo, hi = 0, len(a) - 1'),
        L('loop', '  while lo <= hi:'),
        L('mid', '    mid = (lo + hi) // 2'),
        L('compare', '    if a[mid] == target:'),
        L('found', '      return mid'),
        L('narrow', '    if a[mid] < target: lo = mid + 1'),
        L('narrow', '    else: hi = mid - 1'),
        L('done', '  return -1'),
      ],
      matlab: [
        L('init', 'function i = binarySearch(a, target)'),
        L('init', '  lo = 1; hi = numel(a);'),
        L('loop', '  while lo <= hi'),
        L('mid', '    mid = floor((lo + hi) / 2);'),
        L('compare', '    if a(mid) == target'),
        L('found', '      i = mid; return;'),
        L('narrow', '    elseif a(mid) < target, lo = mid + 1;'),
        L('narrow', '    else, hi = mid - 1; end'),
        L('done', '  i = -1;'),
      ],
      r: [
        L('init', 'binarySearch <- function(a, target) {'),
        L('init', '  lo <- 1; hi <- length(a)'),
        L('loop', '  while (lo <= hi) {'),
        L('mid', '    mid <- (lo + hi) %/% 2'),
        L('compare', '    if (a[mid] == target)'),
        L('found', '      return(mid)'),
        L('narrow', '    if (a[mid] < target) lo <- mid + 1 else hi <- mid - 1'),
        L('done', '  }'),
        L('done', '  -1'),
      ],
    },
  };

  function get(algo, lang) {
    var byAlgo = CODE[algo] || CODE.linear;
    return byAlgo[lang] || byAlgo.csharp;
  }

  function label(lang) {
    for (var i = 0; i < LANGUAGES.length; i++) if (LANGUAGES[i].id === lang) return LANGUAGES[i].label;
    return lang;
  }

  Lab.searchingCode = {
    LANGUAGES: LANGUAGES,
    CODE: CODE,
    get: get,
    label: label,
  };
})();