/*
 * Lab comparators source listings — per operation per language.
 *
 *   Lab.comparatorsCode.get(op, lang, settings) -> [{ id, text }, ...]
 *
 *   settings = { algorithm: 'bubble' | 'selection', key: 'name' | 'score' | 'id' }
 *
 * Each logical id the engine emits (comparators.js) appears on the line that
 * really runs it: 'compare', 'swap', 'pass', 'read', 'newmin', 'done',
 * 'equals', 'sameRef'. The toolbox highlights every line whose id is in the
 * current step, so CompareTo and Equals read correctly in all six languages.
 *
 * The listings are illustrative but runnable in shape: a comparator normalises
 * the field comparison to -1 / 0 / +1, and a sort consumes it. Direction is a
 * parameter, so descending is a negation, not a second algorithm.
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

  function keyOf(settings) {
    var k = settings && settings.key;
    return k === 'name' || k === 'id' ? k : 'score';
  }
  function algoOf(settings) {
    return settings && settings.algorithm === 'selection' ? 'selection' : 'bubble';
  }

  /* the field comparison, normalised to -1 / 0 / +1 */
  var CMP = {
    csharp: function (k) {
      if (k === 'name') return 'Math.Sign(string.CompareOrdinal(a.name, b.name))';
      return 'Math.Sign(a.' + k + '.CompareTo(b.' + k + '))';
    },
    rust: function (k) { return 'a.' + k + '.cmp(&b.' + k + ') as i32'; },
    js: function (k) { return 'a.' + k + ' < b.' + k + ' ? -1 : a.' + k + ' > b.' + k + ' ? 1 : 0'; },
    python: function (k) { return '(a.' + k + ' > b.' + k + ') - (a.' + k + ' < b.' + k + ')'; },
    matlab: function (k) { return 'sign((a.' + k + ' > b.' + k + ') - (a.' + k + ' < b.' + k + '))'; },
    r: function (k) { return 'sign((a$' + k + ' > b$' + k + ') - (a$' + k + ' < b$' + k + '))'; },
  };

  function bubble(lang, k) {
    switch (lang) {
      case 'csharp': return [
        L(null, 'static int Cmp(Person a, Person b, bool desc) {'),
        L(null, '  int c = ' + CMP.csharp(k) + ';'),
        L(null, '  return desc ? -c : c;'),
        L(null, '}'),
        L(null, 'void Bubble(Person[] a, bool desc) {'),
        L(null, '  for (int i = 0; i < a.Length - 1; i++) {'),
        L(null, '    bool moved = false;'),
        L(null, '    for (int j = 0; j < a.Length - 1 - i; j++) {'),
        L('compare', '      if (Cmp(a[j], a[j + 1], desc) > 0) {'),
        L('swap', '        (a[j], a[j + 1]) = (a[j + 1], a[j]);'),
        L(null, '        moved = true;'),
        L(null, '      }'),
        L(null, '    }'),
        L('pass', '    // pass i locked'),
        L(null, '    if (!moved) break;'),
        L(null, '  }'),
        L('done', '}'),
      ];
      case 'rust': return [
        L(null, 'fn cmp(a: &Person, b: &Person, desc: bool) -> i32 {'),
        L(null, '  let c = ' + CMP.rust(k) + ';'),
        L(null, '  if desc { -c } else { c }'),
        L(null, '}'),
        L(null, 'fn bubble(a: &mut Vec<Person>, desc: bool) {'),
        L(null, '  for i in 0..a.len().saturating_sub(1) {'),
        L(null, '    let mut moved = false;'),
        L(null, '    for j in 0..a.len() - 1 - i {'),
        L('compare', '      if cmp(&a[j], &a[j + 1], desc) > 0 {'),
        L('swap', '        a.swap(j, j + 1);'),
        L(null, '        moved = true;'),
        L(null, '      }'),
        L(null, '    }'),
        L('pass', '    // pass i locked'),
        L(null, '    if !moved { break; }'),
        L(null, '  }'),
        L('done', '}'),
      ];
      case 'js': return [
        L(null, 'function cmp(a, b, desc) {'),
        L(null, '  const c = ' + CMP.js(k) + ';'),
        L(null, '  return desc ? -c : c;'),
        L(null, '}'),
        L(null, 'function bubble(a, desc) {'),
        L(null, '  for (let i = 0; i < a.length - 1; i++) {'),
        L(null, '    let moved = false;'),
        L(null, '    for (let j = 0; j < a.length - 1 - i; j++) {'),
        L('compare', '      if (cmp(a[j], a[j + 1], desc) > 0) {'),
        L('swap', '        [a[j], a[j + 1]] = [a[j + 1], a[j]];'),
        L(null, '        moved = true;'),
        L(null, '      }'),
        L(null, '    }'),
        L('pass', '    // pass i locked'),
        L(null, '    if (!moved) break;'),
        L(null, '  }'),
        L('done', '}'),
      ];
      case 'python': return [
        L(null, 'def cmp(a, b, desc):'),
        L(null, '    c = ' + CMP.python(k)),
        L(null, '    return -c if desc else c'),
        L(null, ''),
        L(null, 'def bubble(a, desc):'),
        L(null, '    for i in range(len(a) - 1):'),
        L(null, '        moved = False'),
        L(null, '        for j in range(len(a) - 1 - i):'),
        L('compare', '            if cmp(a[j], a[j + 1], desc) > 0:'),
        L('swap', '                a[j], a[j + 1] = a[j + 1], a[j]'),
        L(null, '                moved = True'),
        L(null, '        # pass i locked'),
        L('pass', '        if not moved: break'),
        L('done', '    return a'),
      ];
      case 'matlab': return [
        L(null, 'function c = cmp(a, b, desc)'),
        L(null, '  c = ' + CMP.matlab(k) + ';'),
        L(null, '  if desc, c = -c; end'),
        L(null, 'end'),
        L(null, 'function a = bubble(a, desc)'),
        L(null, '  for i = 1:numel(a)-1'),
        L(null, '    moved = false;'),
        L(null, '    for j = 1:numel(a)-i'),
        L('compare', '      if cmp(a(j), a(j+1), desc) > 0'),
        L('swap', '        t = a(j); a(j) = a(j+1); a(j+1) = t;'),
        L(null, '        moved = true;'),
        L(null, '      end'),
        L(null, '    end'),
        L('pass', '    % pass i locked'),
        L(null, '    if ~moved, break; end'),
        L(null, '  end'),
        L('done', 'end'),
      ];
      case 'r': return [
        L(null, 'cmp <- function(a, b, desc) {'),
        L(null, '  c <- ' + CMP.r(k)),
        L(null, '  if (desc) -c else c'),
        L(null, '}'),
        L(null, 'bubble <- function(a, desc) {'),
        L(null, '  for (i in 1:(length(a) - 1)) {'),
        L(null, '    moved <- FALSE'),
        L(null, '    for (j in 1:(length(a) - i)) {'),
        L('compare', '      if (cmp(a[[j]], a[[j+1]], desc) > 0) {'),
        L('swap', '        tmp <- a[[j]]; a[[j]] <- a[[j+1]]; a[[j+1]] <- tmp'),
        L(null, '        moved <- TRUE'),
        L(null, '      }'),
        L(null, '    }'),
        L('pass', '    # pass i locked'),
        L(null, '    if (!moved) break'),
        L(null, '  }'),
        L('done', '  a'),
        L(null, '}'),
      ];
      default: return [];
    }
  }

  function selection(lang, k) {
    switch (lang) {
      case 'csharp': return [
        L(null, 'static int Cmp(Person a, Person b, bool desc) {'),
        L(null, '  int c = ' + CMP.csharp(k) + ';'),
        L(null, '  return desc ? -c : c;'),
        L(null, '}'),
        L(null, 'void Selection(Person[] a, bool desc) {'),
        L(null, '  for (int i = 0; i < a.Length - 1; i++) {'),
        L('read', '    int min = i;'),
        L(null, '    for (int j = i + 1; j < a.Length; j++) {'),
        L('compare', '      if (Cmp(a[j], a[min], desc) < 0)'),
        L('newmin', '        min = j;'),
        L(null, '    }'),
        L('swap', '    if (min != i) (a[i], a[min]) = (a[min], a[i]);'),
        L('pass', '    // position i locked'),
        L(null, '  }'),
        L('done', '}'),
      ];
      case 'rust': return [
        L(null, 'fn cmp(a: &Person, b: &Person, desc: bool) -> i32 {'),
        L(null, '  let c = ' + CMP.rust(k) + ';'),
        L(null, '  if desc { -c } else { c }'),
        L(null, '}'),
        L(null, 'fn selection(a: &mut Vec<Person>, desc: bool) {'),
        L(null, '  for i in 0..a.len().saturating_sub(1) {'),
        L('read', '    let mut min = i;'),
        L(null, '    for j in i + 1..a.len() {'),
        L('compare', '      if cmp(&a[j], &a[min], desc) < 0 {'),
        L('newmin', '        min = j;'),
        L(null, '      }'),
        L(null, '    }'),
        L('swap', '    if min != i { a.swap(i, min); }'),
        L('pass', '    // position i locked'),
        L(null, '  }'),
        L('done', '}'),
      ];
      case 'js': return [
        L(null, 'function cmp(a, b, desc) {'),
        L(null, '  const c = ' + CMP.js(k) + ';'),
        L(null, '  return desc ? -c : c;'),
        L(null, '}'),
        L(null, 'function selection(a, desc) {'),
        L(null, '  for (let i = 0; i < a.length - 1; i++) {'),
        L('read', '    let min = i;'),
        L(null, '    for (let j = i + 1; j < a.length; j++) {'),
        L('compare', '      if (cmp(a[j], a[min], desc) < 0)'),
        L('newmin', '        min = j;'),
        L(null, '    }'),
        L('swap', '    if (min !== i) [a[i], a[min]] = [a[min], a[i]];'),
        L('pass', '    // position i locked'),
        L(null, '  }'),
        L('done', '}'),
      ];
      case 'python': return [
        L(null, 'def cmp(a, b, desc):'),
        L(null, '    c = ' + CMP.python(k)),
        L(null, '    return -c if desc else c'),
        L(null, ''),
        L(null, 'def selection(a, desc):'),
        L(null, '    for i in range(len(a) - 1):'),
        L('read', '        small = i'),
        L(null, '        for j in range(i + 1, len(a)):'),
        L('compare', '            if cmp(a[j], a[small], desc) < 0:'),
        L('newmin', '                small = j'),
        L('swap', '        if small != i: a[i], a[small] = a[small], a[i]'),
        L('pass', '        # position i locked'),
        L('done', '    return a'),
      ];
      case 'matlab': return [
        L(null, 'function c = cmp(a, b, desc)'),
        L(null, '  c = ' + CMP.matlab(k) + ';'),
        L(null, '  if desc, c = -c; end'),
        L(null, 'end'),
        L(null, 'function a = selection(a, desc)'),
        L(null, '  for i = 1:numel(a)-1'),
        L('read', '    small = i;'),
        L(null, '    for j = i+1:numel(a)'),
        L('compare', '      if cmp(a(j), a(small), desc) < 0'),
        L('newmin', '        small = j;'),
        L(null, '      end'),
        L(null, '    end'),
        L('swap', '    if small ~= i, t = a(i); a(i) = a(small); a(small) = t; end'),
        L('pass', '    % position i locked'),
        L(null, '  end'),
        L('done', 'end'),
      ];
      case 'r': return [
        L(null, 'cmp <- function(a, b, desc) {'),
        L(null, '  c <- ' + CMP.r(k)),
        L(null, '  if (desc) -c else c'),
        L(null, '}'),
        L(null, 'selection <- function(a, desc) {'),
        L(null, '  for (i in 1:(length(a) - 1)) {'),
        L('read', '    small <- i'),
        L(null, '    for (j in (i + 1):length(a)) {'),
        L('compare', '      if (cmp(a[[j]], a[[small]], desc) < 0)'),
        L('newmin', '        small <- j'),
        L(null, '    }'),
        L('swap', '    if (small != i) { tmp <- a[[i]]; a[[i]] <- a[[small]]; a[[small]] <- tmp }'),
        L('pass', '    # position i locked'),
        L(null, '  }'),
        L('done', '  a'),
        L(null, '}'),
      ];
      default: return [];
    }
  }

  function compare(lang, k) {
    switch (lang) {
      case 'csharp': return [
        L(null, 'static int CompareTo(Person a, Person b, bool desc) {'),
        L('compare', '  int c = ' + CMP.csharp(k) + ';'),
        L(null, '  return desc ? -c : c;   // -1, 0 or +1'),
        L(null, '}'),
        L(null, 'int verdict = CompareTo(a, b, false);'),
        L('done', 'Console.WriteLine(verdict);'),
      ];
      case 'rust': return [
        L(null, 'fn compare_to(a: &Person, b: &Person, desc: bool) -> i32 {'),
        L('compare', '  let c = ' + CMP.rust(k) + ';'),
        L(null, '  if desc { -c } else { c }'),
        L(null, '}'),
        L(null, 'let verdict = compare_to(&a, &b, false);'),
        L('done', 'println!("{verdict}");'),
      ];
      case 'js': return [
        L(null, 'function compareTo(a, b, desc) {'),
        L('compare', '  const c = ' + CMP.js(k) + ';'),
        L(null, '  return desc ? -c : c;   // -1, 0 or +1'),
        L(null, '}'),
        L(null, 'const verdict = compareTo(a, b, false);'),
        L('done', 'console.log(verdict);'),
      ];
      case 'python': return [
        L(null, 'def compare_to(a, b, desc):'),
        L('compare', '    c = ' + CMP.python(k)),
        L(null, '    return -c if desc else c'),
        L(null, ''),
        L(null, 'verdict = compare_to(a, b, False)'),
        L('done', 'print(verdict)'),
      ];
      case 'matlab': return [
        L(null, 'function c = compareTo(a, b, desc)'),
        L('compare', '  c = ' + CMP.matlab(k) + ';'),
        L(null, '  if desc, c = -c; end'),
        L(null, 'end'),
        L(null, 'verdict = compareTo(a, b, false);'),
        L('done', 'disp(verdict);'),
      ];
      case 'r': return [
        L(null, 'compareTo <- function(a, b, desc) {'),
        L('compare', '  c <- ' + CMP.r(k)),
        L(null, '  if (desc) -c else c'),
        L(null, '}'),
        L(null, 'verdict <- compareTo(a, b, FALSE)'),
        L('done', 'print(verdict)'),
      ];
      default: return [];
    }
  }

  function equals(lang) {
    switch (lang) {
      case 'csharp': return [
        L(null, 'static bool ValueEquals(Person a, Person b) {'),
        L('equals', '  return a.name == b.name && a.score == b.score;'),
        L(null, '}'),
        L(null, 'static bool SameRef(Person a, Person b) {'),
        L('sameRef', '  return ReferenceEquals(a, b);'),
        L(null, '}'),
        L(null, 'bool eq = ValueEquals(a, b);'),
        L(null, 'bool same = SameRef(a, b);'),
        L('done', 'Console.WriteLine(eq + " " + same);'),
      ];
      case 'rust': return [
        L(null, 'fn value_equals(a: &Person, b: &Person) -> bool {'),
        L('equals', '  a.name == b.name && a.score == b.score'),
        L(null, '}'),
        L(null, 'fn same_ref(a: &Person, b: &Person) -> bool {'),
        L('sameRef', '  std::ptr::eq(a, b)'),
        L(null, '}'),
        L(null, 'let eq = value_equals(&a, &b);'),
        L(null, 'let same = same_ref(&a, &b);'),
        L('done', 'println!("{eq} {same}");'),
      ];
      case 'js': return [
        L(null, 'function valueEquals(a, b) {'),
        L('equals', '  return a.name === b.name && a.score === b.score;'),
        L(null, '}'),
        L(null, 'function sameRef(a, b) {'),
        L('sameRef', '  return a === b;'),
        L(null, '}'),
        L(null, 'const eq = valueEquals(a, b);'),
        L(null, 'const same = sameRef(a, b);'),
        L('done', 'console.log(eq, same);'),
      ];
      case 'python': return [
        L(null, 'def value_equals(a, b):'),
        L('equals', '    return a["name"] == b["name"] and a["score"] == b["score"]'),
        L(null, ''),
        L(null, 'def same_ref(a, b):'),
        L('sameRef', '    return a is b'),
        L(null, ''),
        L(null, 'eq = value_equals(a, b)'),
        L(null, 'same = same_ref(a, b)'),
        L('done', 'print(eq, same)'),
      ];
      case 'matlab': return [
        L(null, 'function tf = valueEquals(a, b)'),
        L('equals', '  tf = strcmp(a.name, b.name) && a.score == b.score;'),
        L(null, 'end'),
        L(null, 'function tf = sameRef(a, b)'),
        L('sameRef', '  tf = a == b;   % handle objects'),
        L(null, 'end'),
        L(null, 'eq = valueEquals(a, b);'),
        L(null, 'same = sameRef(a, b);'),
        L('done', 'disp([eq, same]);'),
      ];
      case 'r': return [
        L(null, 'valueEquals <- function(a, b) {'),
        L('equals', '  a$name == b$name && a$score == b$score'),
        L(null, '}'),
        L(null, 'sameRef <- function(a, b) {'),
        L('sameRef', '  identical(a, b)'),
        L(null, '}'),
        L(null, 'eq <- valueEquals(a, b)'),
        L(null, 'same <- sameRef(a, b)'),
        L('done', 'c(eq, same)'),
      ];
      default: return [];
    }
  }

  function get(op, lang, settings) {
    var id = LANGUAGES.some(function (l) { return l.id === lang; }) ? lang : 'csharp';
    var k = keyOf(settings);
    if (op === 'compare') return compare(id, k);
    if (op === 'equals') return equals(id);
    if (algoOf(settings) === 'selection') return selection(id, k);
    return bubble(id, k);
  }

  function title(op, settings) {
    var k = keyOf(settings);
    if (op === 'compare') return 'CompareTo · ' + k;
    if (op === 'equals') return 'Equals · value vs reference';
    return (algoOf(settings) === 'selection' ? 'selection sort · ' : 'bubble sort · ') + k;
  }

  function label(lang) {
    for (var i = 0; i < LANGUAGES.length; i++) if (LANGUAGES[i].id === lang) return LANGUAGES[i].label;
    return lang;
  }

  Lab.comparatorsCode = {
    LANGUAGES: LANGUAGES,
    get: get,
    title: title,
    label: label,
  };
})();
