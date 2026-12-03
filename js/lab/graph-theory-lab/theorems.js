/*
 * Lab theorems — pure, step-by-step verifications of the MAPV101 theorems.
 *
 * Every theorem is its own module with the same shape:
 *
 *   {
 *     id, label, short, group, statement, hint,
 *     endpoints?:  true            // the theorem needs a start and an end
 *     directed?:   true            // the theorem needs directed edges
 *     run(graph, start, end) -> [step, ...]
 *   }
 *
 * A step is a complete description of what the picture shows at one moment:
 *
 *   {
 *     type:    'init' | 'check' | 'pair' | 'count' | 'add-edge' | 'augment' |
 *              'cut' | 'conclude' | 'counterexample' | 'done',
 *     node:    id the step is about,
 *     nodes:   { id: { tone, badge?, colour?, classIndex? } },
 *     edges:   { id: { tone, draw?, badge? } },
 *     pathEdges / pathVertices:  the conclusion, drawn over the graph,
 *     dim, ambient,
 *     title:   the readout headline for this step,
 *     checks:  [{ label, status: 'pass'|'fail'|'info'|'pending', detail }],
 *     verdict: 'pass' | 'fail' | 'info' | null,
 *     note:    one short line for the HUD,
 *   }
 *
 * Nothing here touches the DOM. experiments/theorems.js turns steps into an
 * overlay; the graph editor draws it. The picture is always one step behind
 * the mathematics and can be scrubbed in either direction.
 *
 * The tones are the editor's overlay vocabulary:
 *   current  – the vertex under the microscope (accent, blooms once)
 *   frontier – a vertex that satisfies the condition (dashed ring)
 *   visited  – a vertex already counted / settled (muted)
 *   warn     – the vertex that breaks the condition (amber)
 *   conflict – a counterexample (red)
 *   target   – the far end of a route (red)
 *   class    – a colour class (classIndex / colour)
 *   tree     – an accepted / structural edge (accent)
 *   candidate– the pair or edge being examined (muted)
 *   path     – the conclusion (thick accent)
 *   skip     – a rejected edge (red)
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  var G = Lab.graph;

  /* ---------------- tiny helpers ---------------- */

  function L(g, id) { var v = g.vertex(id); return v ? v.label : '?'; }
  function ids(g) { return g.vertices.map(function (v) { return v.id; }); }
  function deg(g) { return G.degrees(g); }

  function N(tone, badge, extra) {
    var o = { tone: tone };
    if (badge !== undefined && badge !== null) o.badge = String(badge);
    if (extra) { for (var k in extra) o[k] = extra[k]; }
    return o;
  }
  function E(tone, extra) {
    var o = { tone: tone };
    if (extra) { for (var k in extra) o[k] = extra[k]; }
    return o;
  }
  function S(type, extra) {
    return Object.assign({
      type: type, node: null, nodes: {}, edges: {},
      pathEdges: null, pathVertices: null,
      dim: false, ambient: false,
      title: '', checks: null, verdict: null, note: '',
    }, extra || {});
  }
  function cloneNodes(map) { var o = {}; for (var k in map) o[k] = map[k]; return o; }

  /* all vertices at once, with a shared tone + degree badge */
  function allNodes(g, tone, d) {
    var o = {}; ids(g).forEach(function (id) { o[id] = N(tone, d ? d.get(id) : null); }); return o;
  }

  function isOddCycle(g) {
    if (!g.order || g.order % 2 === 0) return false;
    var d = deg(g);
    for (var i = 0; i < g.vertices.length; i++) if (d.get(g.vertices[i].id) !== 2) return false;
    return g.size === g.order && G.isConnected(g);
  }

  /* ---------------- 1 · handshaking ---------------- */

  function handshaking(g) {
    var steps = [], d = deg(g), m = g.size, twoM = 2 * m, running = 0;
    steps.push(S('init', {
      title: 'Handshaking theorem',
      note: 'sum the degrees · 2m = ' + twoM,
      nodes: allNodes(g, 'visited', d), dim: true,
      checks: [{ label: 'Σ deg(v)', status: 'pending', detail: '…' }, { label: '2m', status: 'info', detail: String(twoM) }],
    }));
    g.vertices.forEach(function (v) {
      running += d.get(v.id);
      var nodes = allNodes(g, 'visited', d);
      nodes[v.id] = N('current', d.get(v.id));
      steps.push(S('check', {
        node: v.id,
        note: 'deg(' + v.label + ') = ' + d.get(v.id) + ' · running ' + running,
        nodes: nodes, dim: true,
        checks: [{ label: 'Σ deg(v)', status: 'pending', detail: String(running) }, { label: '2m', status: 'info', detail: String(twoM) }],
      }));
    });
    steps.push(S('done', {
      title: 'Σ deg(v) = 2m',
      note: 'sum ' + twoM + ' = 2·' + m + ' = ' + twoM,
      nodes: allNodes(g, 'visited', d), dim: true, verdict: 'pass',
      checks: [{ label: 'Σ deg(v) = ' + twoM, status: 'pass', detail: String(twoM) }, { label: '2m = ' + twoM, status: 'pass', detail: String(twoM) }],
    }));
    return steps;
  }

  /* ---------------- 2 · odd-degree corollary ---------------- */

  function oddDegree(g) {
    var steps = [], d = deg(g), odds = [], counted = {};
    ids(g).forEach(function (id) { if (d.get(id) % 2 === 1) odds.push(id); });
    steps.push(S('init', {
      title: 'Odd-degree corollary',
      note: 'count the odd-degree vertices',
      nodes: allNodes(g, 'visited', d), dim: true,
      checks: [{ label: 'odd vertices', status: 'pending', detail: '…' }, { label: 'even count?', status: 'pending', detail: '…' }],
    }));
    g.vertices.forEach(function (v) {
      counted[v.id] = true;
      var nodes = allNodes(g, 'visited', d);
      nodes[v.id] = N(d.get(v.id) % 2 === 1 ? 'warn' : 'current', d.get(v.id));
      var seenOdds = odds.filter(function (id) { return counted[id]; }).length;
      steps.push(S('check', {
        node: v.id,
        note: 'deg(' + v.label + ') = ' + d.get(v.id) + (d.get(v.id) % 2 === 1 ? ' · odd' : ' · even'),
        nodes: nodes, dim: true,
        checks: [{ label: 'odd vertices', status: 'pending', detail: String(seenOdds) }, { label: 'even count?', status: 'pending', detail: '…' }],
      }));
    });
    var even = odds.length % 2 === 0;
    var nodes = allNodes(g, 'visited', d);
    odds.forEach(function (id) { nodes[id] = N('warn', d.get(id)); });
    steps.push(S('done', {
      title: 'odd vertices: ' + odds.length + ' (' + (even ? 'even' : 'odd') + ')',
      note: odds.length + ' odd-degree vertices · ' + (even ? 'even, as the corollary requires' : 'odd — impossible'),
      nodes: nodes, dim: true, verdict: even ? 'pass' : 'fail',
      checks: [{ label: 'odd vertices = ' + odds.length, status: 'pass', detail: String(odds.length) }, { label: 'even count?', status: even ? 'pass' : 'fail', detail: even ? 'even' : 'odd' }],
    }));
    return steps;
  }

  /* ---------------- 3 · tree theorems ---------------- */

  function treeTheorem(g) {
    var steps = [], n = g.order, m = g.size, d = deg(g);
    var connected = G.isConnected(g);
    var cycle = G.findCycle(g);
    var sizeOK = (m === n - 1);
    steps.push(S('init', {
      title: 'Tree theorems',
      note: 'n = ' + n + ' · m = ' + m + ' · a tree needs m = n − 1',
      nodes: allNodes(g, 'visited', d), dim: true,
      checks: [
        { label: 'm = n − 1', status: sizeOK ? 'pass' : 'fail', detail: m + ' vs ' + (n - 1) },
        { label: 'connected', status: connected ? 'pass' : 'fail', detail: connected ? 'one piece' : G.components(g).count + ' pieces' },
        { label: 'acyclic', status: cycle ? 'fail' : 'pass', detail: cycle ? 'has a cycle' : 'no cycle' },
      ],
    }));

    /* connected check: flood from one vertex */
    if (n) {
      var adj = G.adjacency(g), seen = new Set([g.vertices[0].id]), q = [g.vertices[0].id], order = [];
      while (q.length) { var id = q.shift(); order.push(id); (adj.get(id) || []).forEach(function (x) { if (!seen.has(x)) { seen.add(x); q.push(x); } }); }
      var nodes = allNodes(g, 'visited', d);
      order.forEach(function (x) { nodes[x] = N('frontier', d.get(x)); });
      nodes[g.vertices[0].id] = N('current', d.get(g.vertices[0].id));
      steps.push(S('check', {
        node: g.vertices[0].id,
        note: connected ? 'every vertex is reachable' : (n - seen.size) + ' vertices unreachable',
        nodes: nodes, dim: true,
        checks: [
          { label: 'm = n − 1', status: sizeOK ? 'pass' : 'fail', detail: m + ' vs ' + (n - 1) },
          { label: 'connected', status: connected ? 'pass' : 'fail', detail: connected ? 'one piece' : G.components(g).count + ' pieces' },
          { label: 'acyclic', status: cycle ? 'fail' : 'pass', detail: cycle ? 'has a cycle' : 'no cycle' },
        ],
      }));
    }

    /* acyclic check: show the cycle if there is one */
    if (cycle) {
      var cn = {}; cycle.vertices.forEach(function (x) { cn[x] = N('conflict', d.get(x)); });
      var ce = {}; cycle.edges.forEach(function (x) { ce[x] = E('skip'); });
      steps.push(S('counterexample', {
        note: 'a cycle of length ' + cycle.edges.length + ' · not acyclic',
        nodes: cn, edges: ce, dim: true, verdict: 'fail',
        checks: [
          { label: 'm = n − 1', status: sizeOK ? 'pass' : 'fail', detail: m + ' vs ' + (n - 1) },
          { label: 'connected', status: connected ? 'pass' : 'fail', detail: connected ? 'one piece' : G.components(g).count + ' pieces' },
          { label: 'acyclic', status: 'fail', detail: 'cycle ' + cycle.edges.length },
        ],
      }));
    }

    var isTree = connected && !cycle && sizeOK;
    if (isTree) {
      var en = {}; ids(g).forEach(function (x) { en[x] = N('visited', d.get(x)); });
      var ee = {}; g.edges.forEach(function (x) { ee[x] = E('tree'); });
      steps.push(S('done', {
        title: 'G is a tree',
        note: 'connected · acyclic · m = n − 1',
        nodes: en, edges: ee, dim: true, verdict: 'pass',
        checks: [
          { label: 'm = n − 1', status: 'pass', detail: m + ' = ' + (n - 1) },
          { label: 'connected', status: 'pass', detail: 'one piece' },
          { label: 'acyclic', status: 'pass', detail: 'no cycle' },
        ],
      }));
    } else {
      steps.push(S('done', {
        title: 'G is not a tree',
        note: !connected ? 'disconnected' : (cycle ? 'contains a cycle' : 'wrong edge count'),
        nodes: allNodes(g, 'visited', d), dim: true, verdict: 'fail',
        checks: [
          { label: 'm = n − 1', status: sizeOK ? 'pass' : 'fail', detail: m + ' vs ' + (n - 1) },
          { label: 'connected', status: connected ? 'pass' : 'fail', detail: connected ? 'one piece' : G.components(g).count + ' pieces' },
          { label: 'acyclic', status: cycle ? 'fail' : 'pass', detail: cycle ? 'has a cycle' : 'no cycle' },
        ],
      }));
    }
    return steps;
  }

  /* ---------------- 4 · cayley's formula ---------------- */

  function spanningTrees(g, cap) {
    /* brute-force every (n-1)-edge subset that connects and is acyclic */
    var n = g.order, out = [];
    if (!n) return out;
    if (n === 1) return [[]];
    var m = g.edges.length, choose = n - 1;
    if (choose > m) return out;
    var adj = G.adjacency(g);
    function connectedWith(edgeSet) {
      var a = new Map(ids(g).map(function (id) { return [id, []]; }));
      edgeSet.forEach(function (e) { a.get(e.u).push(e.v); a.get(e.v).push(e.u); });
      var seen = new Set([g.vertices[0].id]), q = [g.vertices[0].id];
      while (q.length) { var id = q.shift(); (a.get(id) || []).forEach(function (x) { if (!seen.has(x)) { seen.add(x); q.push(x); } }); }
      return seen.size === n;
    }
    var idx = [];
    for (var i = 0; i < choose; i++) idx.push(i);
    while (idx.length) {
      var set = idx.map(function (k) { return g.edges[k]; });
      if (connectedWith(set)) out.push(set.map(function (e) { return e.id; }));
      if (out.length >= cap) return out;
      /* next combination */
      var k = choose - 1;
      while (k >= 0 && idx[k] === m - choose + k) k--;
      if (k < 0) break;
      idx[k]++;
      for (var j = k + 1; j < choose; j++) idx[j] = idx[j - 1] + 1;
    }
    return out;
  }

  function cayley(g) {
    var steps = [], n = g.order, d = deg(g);
    var complete = G.isComplete(g);
    var formula = n >= 2 ? Math.pow(n, n - 2) : (n === 1 ? 1 : 0);
    steps.push(S('init', {
      title: 'Cayley’s formula',
      note: complete ? 'K' + n + ' has n^(n−2) = ' + formula + ' spanning trees' : 'Cayley counts the spanning trees of K' + n,
      nodes: allNodes(g, 'visited', d), dim: true,
      checks: [
        { label: 'complete graph?', status: complete ? 'pass' : 'info', detail: complete ? 'K' + n : 'not complete' },
        { label: 'n^(n−2)', status: 'info', detail: String(formula) },
      ],
    }));
    var trees = spanningTrees(g, 24);
    trees.forEach(function (tree, i) {
      var en = {}; ids(g).forEach(function (x) { en[x] = N('visited', d.get(x)); });
      var ee = {}; tree.forEach(function (id) { ee[id] = E('tree'); });
      steps.push(S('check', {
        note: 'spanning tree ' + (i + 1) + (trees.length >= 24 ? '+' : '') + ' · ' + tree.length + ' edges',
        nodes: en, edges: ee, dim: true,
        checks: [
          { label: 'complete graph?', status: complete ? 'pass' : 'info', detail: complete ? 'K' + n : 'not complete' },
          { label: 'shown', status: 'info', detail: (i + 1) + (trees.length >= 24 ? '+' : '') },
        ],
      }));
    });
    var shown = trees.length;
    var match = complete && shown === formula;
    steps.push(S('done', {
      title: complete ? 'K' + n + ': ' + formula + ' spanning trees' : shown + ' spanning tree' + (shown === 1 ? '' : 's') + ' shown',
      note: complete
        ? (match ? 'n^(n−2) = ' + formula + ' ✓' : 'n^(n−2) = ' + formula + ' (showing ' + shown + ')')
        : 'Cayley’s n^(n−2) counts K' + n + ', not this graph',
      nodes: allNodes(g, 'visited', d), dim: true, verdict: complete ? 'pass' : 'info',
      checks: [
        { label: 'complete graph?', status: complete ? 'pass' : 'info', detail: complete ? 'K' + n : 'not complete' },
        { label: 'n^(n−2) = ' + formula, status: complete ? 'pass' : 'info', detail: complete ? String(formula) : 'K' + n + ' only' },
        { label: 'shown', status: 'info', detail: shown + (shown >= 24 ? '+' : '') },
      ],
    }));
    return steps;
  }

  /* ---------------- 5 · euler's theorem ---------------- */

  function eulerTheorem(g) {
    var steps = [], d = deg(g), n = g.order;
    var odd = g.vertices.filter(function (v) { return d.get(v.id) % 2 === 1; }).map(function (v) { return v.id; });
    var connected = G.isConnected(g);
    var e = G.euler(g);
    steps.push(S('init', {
      title: 'Euler’s theorem',
      note: 'connected · count the odd-degree vertices',
      nodes: allNodes(g, 'visited', d), dim: true,
      checks: [
        { label: 'connected', status: connected ? 'pass' : 'fail', detail: connected ? 'one piece' : G.components(g).count + ' pieces' },
        { label: 'odd vertices', status: odd.length <= 2 ? 'pass' : 'fail', detail: String(odd.length) },
      ],
    }));
    /* parity sweep */
    var counted = {};
    g.vertices.forEach(function (v) {
      counted[v.id] = true;
      var nodes = allNodes(g, 'visited', d);
      nodes[v.id] = N(d.get(v.id) % 2 === 1 ? 'warn' : 'current', d.get(v.id));
      steps.push(S('check', {
        node: v.id,
        note: 'deg(' + v.label + ') = ' + d.get(v.id) + (d.get(v.id) % 2 === 1 ? ' · odd' : ' · even'),
        nodes: nodes, dim: true,
        checks: [
          { label: 'connected', status: connected ? 'pass' : 'fail', detail: connected ? 'one piece' : G.components(g).count + ' pieces' },
          { label: 'odd vertices', status: odd.length <= 2 ? 'pass' : 'fail', detail: String(odd.length) },
        ],
      }));
    });

    if (!connected) {
      steps.push(S('counterexample', {
        title: 'no eulerian walk',
        note: 'the graph is disconnected',
        nodes: allNodes(g, 'conflict', d), dim: true, verdict: 'fail',
        checks: [{ label: 'connected', status: 'fail', detail: G.components(g).count + ' pieces' }, { label: 'odd vertices', status: 'info', detail: String(odd.length) }],
      }));
      return steps;
    }
    if (odd.length > 2) {
      var on = allNodes(g, 'visited', d); odd.forEach(function (id) { on[id] = N('conflict', d.get(id)); });
      steps.push(S('counterexample', {
        title: 'no eulerian walk',
        note: odd.length + ' odd-degree vertices · more than two',
        nodes: on, dim: true, verdict: 'fail',
        checks: [{ label: 'connected', status: 'pass', detail: 'one piece' }, { label: 'odd vertices = ' + odd.length, status: 'fail', detail: 'more than two' }],
      }));
      return steps;
    }
    /* conclusion: draw the walk */
    var walk = e.walk;
    var pathVertices = walk ? walk.vertices : [];
    var pathEdges = walk ? walk.edges : [];
    var reveal = Math.max(1, pathEdges.length);
    for (var i = 1; i <= reveal; i++) {
      var pe = {}; pathEdges.slice(0, i).forEach(function (id) { pe[id] = E('path'); });
      var pv = {}; pathVertices.slice(0, i + 1).forEach(function (id) { pv[id] = N('visited', d.get(id)); });
      if (pathVertices[i]) pv[pathVertices[i]] = N('current', d.get(pathVertices[i]));
      steps.push(S('check', {
        node: pathVertices[i] || null,
        note: 'traverse edge ' + i + ' / ' + reveal,
        nodes: pv, edges: pe, dim: true,
        checks: [{ label: 'connected', status: 'pass', detail: 'one piece' }, { label: 'odd vertices', status: 'pass', detail: String(odd.length) }],
      }));
    }
    steps.push(S('done', {
      title: odd.length === 2 ? 'eulerian trail' : 'eulerian circuit',
      note: (odd.length === 2 ? 'trail' : 'circuit') + ' · ' + g.size + ' edges, each once',
      nodes: allNodes(g, 'visited', d), edges: (function () { var o = {}; pathEdges.forEach(function (id) { o[id] = E('path'); }); return o; })(), dim: true, verdict: 'pass',
      pathEdges: pathEdges, pathVertices: pathVertices,
      checks: [{ label: 'connected', status: 'pass', detail: 'one piece' }, { label: 'odd vertices', status: 'pass', detail: String(odd.length) }, { label: 'walk uses ' + g.size + ' edges', status: 'pass', detail: 'each once' }],
    }));
    return steps;
  }

  /* ---------------- 6 · dirac's theorem ---------------- */

  function dirac(g) {
    var steps = [], n = g.order, d = deg(g), threshold = n / 2;
    var low = g.vertices.filter(function (v) { return d.get(v.id) < threshold; });
    var minDeg = n ? Math.min.apply(null, g.vertices.map(function (v) { return d.get(v.id); })) : 0;
    steps.push(S('init', {
      title: 'Dirac’s theorem',
      note: 'n = ' + n + ' · need every degree ≥ n/2 = ' + threshold,
      nodes: allNodes(g, 'visited', d), dim: true,
      checks: [{ label: 'n ≥ 3', status: n >= 3 ? 'pass' : 'fail', detail: 'n = ' + n }, { label: 'min deg ≥ n/2', status: low.length ? 'fail' : 'pass', detail: 'min ' + minDeg + ' vs ' + threshold }],
    }));
    g.vertices.forEach(function (v) {
      var nodes = allNodes(g, 'visited', d);
      nodes[v.id] = N(d.get(v.id) < threshold ? 'warn' : 'current', d.get(v.id));
      steps.push(S('check', {
        node: v.id,
        note: 'deg(' + v.label + ') = ' + d.get(v.id) + (d.get(v.id) < threshold ? ' < ' + threshold : ' ≥ ' + threshold),
        nodes: nodes, dim: true,
        checks: [{ label: 'n ≥ 3', status: n >= 3 ? 'pass' : 'fail', detail: 'n = ' + n }, { label: 'min deg ≥ ' + threshold, status: low.length ? 'fail' : 'pass', detail: 'min ' + minDeg }],
      }));
    });

    var h = G.hamiltonianCycle(g);
    var hypothesis = n >= 3 && low.length === 0;
    if (h.cycle && !h.skipped) {
      var pe = {}; h.edges.forEach(function (id) { pe[id] = E('path'); });
      var pv = {}; h.cycle.forEach(function (id) { pv[id] = N('visited', d.get(id)); });
      steps.push(S('done', {
        title: 'hamiltonian cycle',
        note: hypothesis ? 'Dirac’s bound holds · cycle exists' : 'cycle exists, though Dirac’s bound is not met',
        nodes: pv, edges: pe, pathEdges: h.edges, pathVertices: h.cycle, dim: true, verdict: hypothesis ? 'pass' : 'info',
        checks: [{ label: 'min deg ≥ ' + threshold, status: hypothesis ? 'pass' : 'fail', detail: 'min ' + minDeg }, { label: 'hamiltonian cycle', status: 'pass', detail: n + ' vertices' }],
      }));
    } else {
      steps.push(S('done', {
        title: hypothesis ? 'hypothesis holds' : 'Dirac’s bound not met',
        note: hypothesis ? 'search capped · no cycle shown' : 'min degree ' + minDeg + ' < ' + threshold + ' · inconclusive',
        nodes: (function () { var o = allNodes(g, 'visited', d); low.forEach(function (id) { o[id] = N('warn', d.get(id)); }); return o; })(), dim: true, verdict: hypothesis ? 'info' : 'info',
        checks: [{ label: 'min deg ≥ ' + threshold, status: hypothesis ? 'pass' : 'fail', detail: 'min ' + minDeg }, { label: 'hamiltonian cycle', status: 'info', detail: hypothesis ? 'capped' : 'not required' }],
      }));
    }
    return steps;
  }

  /* ---------------- 7 · ore's theorem ---------------- */

  function ore(g) {
    var steps = [], n = g.order, d = deg(g);
    var pairs = [];
    for (var i = 0; i < g.vertices.length; i++) {
      for (var j = i + 1; j < g.vertices.length; j++) {
        var a = g.vertices[i].id, b = g.vertices[j].id;
        if (!g.edgeBetween(a, b)) pairs.push([a, b]);
      }
    }
    var worst = null, worstSum = Infinity;
    pairs.forEach(function (p) { var s = d.get(p[0]) + d.get(p[1]); if (s < worstSum) { worstSum = s; worst = p; } });
    var ok = n >= 3 && pairs.every(function (p) { return d.get(p[0]) + d.get(p[1]) >= n; });

    steps.push(S('init', {
      title: 'Ore’s theorem',
      note: pairs.length ? 'check every non-adjacent pair · need deg sum ≥ n = ' + n : 'no non-adjacent pairs · complete graph',
      nodes: allNodes(g, 'visited', d), dim: true,
      checks: [{ label: 'n ≥ 3', status: n >= 3 ? 'pass' : 'fail', detail: 'n = ' + n }, { label: 'non-adjacent pairs', status: 'info', detail: String(pairs.length) }],
    }));

    pairs.forEach(function (p) {
      var sum = d.get(p[0]) + d.get(p[1]);
      var pass = sum >= n;
      var nodes = allNodes(g, 'visited', d);
      nodes[p[0]] = N('current', d.get(p[0]));
      nodes[p[1]] = N(pass ? 'frontier' : 'warn', d.get(p[1]));
      steps.push(S('pair', {
        node: p[1], from: p[0],
        note: 'deg(' + L(g, p[0]) + ')+deg(' + L(g, p[1]) + ') = ' + sum + (pass ? ' ≥ ' : ' < ') + n,
        nodes: nodes, dim: true,
        checks: [{ label: 'n ≥ 3', status: n >= 3 ? 'pass' : 'fail', detail: 'n = ' + n }, { label: 'min pair sum ≥ ' + n, status: pass ? 'pass' : 'fail', detail: 'this pair ' + sum }],
      }));
    });

    var h = G.hamiltonianCycle(g);
    if (h.cycle && !h.skipped) {
      var pe = {}; h.edges.forEach(function (id) { pe[id] = E('path'); });
      var pv = {}; h.cycle.forEach(function (id) { pv[id] = N('visited', d.get(id)); });
      steps.push(S('done', {
        title: 'hamiltonian cycle',
        note: ok ? 'Ore’s condition holds · cycle exists' : 'cycle exists, though Ore’s condition is not met',
        nodes: pv, edges: pe, pathEdges: h.edges, pathVertices: h.cycle, dim: true, verdict: ok ? 'pass' : 'info',
        checks: [{ label: 'every pair sum ≥ ' + n, status: ok ? 'pass' : 'fail', detail: worst ? 'worst ' + worstSum : '—' }, { label: 'hamiltonian cycle', status: 'pass', detail: n + ' vertices' }],
      }));
    } else {
      var nodes = allNodes(g, 'visited', d);
      if (worst) { nodes[worst[0]] = N('warn', d.get(worst[0])); nodes[worst[1]] = N('warn', d.get(worst[1])); }
      steps.push(S('done', {
        title: ok ? 'Ore’s condition holds' : 'Ore’s condition fails',
        note: ok ? 'search capped · no cycle shown' : 'pair ' + (worst ? L(g, worst[0]) + '—' + L(g, worst[1]) + ' sums to ' + worstSum : '') + ' < ' + n,
        nodes: nodes, dim: true, verdict: 'info',
        checks: [{ label: 'every pair sum ≥ ' + n, status: ok ? 'pass' : 'fail', detail: worst ? 'worst ' + worstSum : '—' }, { label: 'hamiltonian cycle', status: 'info', detail: ok ? 'capped' : 'not required' }],
      }));
    }
    return steps;
  }

  /* ---------------- 8 · edge-count threshold ---------------- */

  function edgeThreshold(g) {
    var steps = [], n = g.order, m = g.size;
    var bound = n >= 3 ? (n * n - 3 * n + 6) / 2 : 0;
    var ok = n >= 3 && m >= bound;
    var d = deg(g);
    steps.push(S('init', {
      title: 'Edge-count threshold',
      note: 'n = ' + n + ' · m = ' + m + ' · need m ≥ (n²−3n+6)/2 = ' + bound,
      nodes: allNodes(g, 'visited', d), dim: true,
      checks: [{ label: 'n ≥ 3', status: n >= 3 ? 'pass' : 'fail', detail: 'n = ' + n }, { label: 'm ≥ ' + bound, status: ok ? 'pass' : 'fail', detail: m + ' vs ' + bound }],
    }));
    /* sweep edges to show the count */
    var counted = 0;
    g.edges.forEach(function (edge) {
      counted++;
      var edges = {}; g.edges.slice(0, counted).forEach(function (e) { edges[e.id] = E('tree'); });
      steps.push(S('count', {
        edge: edge.id,
        note: 'edge ' + counted + ' / ' + m + ' · threshold ' + bound,
        nodes: allNodes(g, 'visited', d), edges: edges, dim: true,
        checks: [{ label: 'm ≥ ' + bound, status: counted >= bound ? 'pass' : 'pending', detail: counted + ' / ' + bound }],
      }));
    });
    var h = G.hamiltonianCycle(g);
    if (h.cycle && !h.skipped) {
      var pe = {}; h.edges.forEach(function (id) { pe[id] = E('path'); });
      var pv = {}; h.cycle.forEach(function (id) { pv[id] = N('visited', d.get(id)); });
      steps.push(S('done', {
        title: 'hamiltonian cycle',
        note: ok ? 'm is above the threshold · cycle exists' : 'cycle exists, though m is below the threshold',
        nodes: pv, edges: pe, pathEdges: h.edges, pathVertices: h.cycle, dim: true, verdict: ok ? 'pass' : 'info',
        checks: [{ label: 'm ≥ ' + bound, status: ok ? 'pass' : 'fail', detail: m + ' vs ' + bound }, { label: 'hamiltonian cycle', status: 'pass', detail: n + ' vertices' }],
      }));
    } else {
      steps.push(S('done', {
        title: ok ? 'threshold met' : 'threshold not met',
        note: ok ? 'search capped · no cycle shown' : 'm = ' + m + ' < ' + bound + ' · inconclusive',
        nodes: allNodes(g, 'visited', d), dim: true, verdict: 'info',
        checks: [{ label: 'm ≥ ' + bound, status: ok ? 'pass' : 'fail', detail: m + ' vs ' + bound }, { label: 'hamiltonian cycle', status: 'info', detail: ok ? 'capped' : 'not required' }],
      }));
    }
    return steps;
  }

  /* ---------------- 9 · graph closure (bondy–chvátal) ---------------- */

  function closure(g) {
    var steps = [], n = g.order, d = deg(g);
    /* work on a copy; add edges between non-adjacent pairs with degree sum ≥ n */
    var work = g.clone();
    var added = [];
    steps.push(S('init', {
      title: 'Graph closure',
      note: 'add edges between non-adjacent pairs whose degree sum ≥ n = ' + n,
      nodes: allNodes(g, 'visited', d), dim: true,
      checks: [{ label: 'n ≥ 3', status: n >= 3 ? 'pass' : 'fail', detail: 'n = ' + n }, { label: 'closure edges', status: 'pending', detail: '0' }],
    }));
    var guard = 0;
    while (guard++ < 200) {
      var dw = deg(work), found = null;
      for (var i = 0; i < work.vertices.length && !found; i++) {
        for (var j = i + 1; j < work.vertices.length; j++) {
          var a = work.vertices[i].id, b = work.vertices[j].id;
          if (work.edgeBetween(a, b)) continue;
          if (dw.get(a) + dw.get(b) >= n) { found = [a, b]; break; }
        }
      }
      if (!found) break;
      var edge = work.addEdge(found[0], found[1]);
      if (!edge) break;
      added.push(edge.id);
      var nodes = allNodes(work, 'visited', dw);
      nodes[found[0]] = N('current', dw.get(found[0]));
      nodes[found[1]] = N('frontier', dw.get(found[1]));
      var edges = {}; added.forEach(function (id) { edges[id] = E('tree'); });
      steps.push(S('add-edge', {
        node: found[1], from: found[0], edge: edge.id,
        note: 'add ' + L(work, found[0]) + '—' + L(work, found[1]) + ' · sum ' + (dw.get(found[0]) + dw.get(found[1])) + ' ≥ ' + n,
        nodes: nodes, edges: edges, dim: true,
        checks: [{ label: 'n ≥ 3', status: n >= 3 ? 'pass' : 'fail', detail: 'n = ' + n }, { label: 'closure edges', status: 'info', detail: String(added.length) }],
      }));
    }
    var h = G.hamiltonianCycle(work);
    if (h.cycle && !h.skipped) {
      var pe = {}; h.edges.forEach(function (id) { pe[id] = E('path'); });
      var pv = {}; h.cycle.forEach(function (id) { pv[id] = N('visited', deg(work).get(id)); });
      steps.push(S('done', {
        title: 'closure is hamiltonian',
        note: 'added ' + added.length + ' edges · closure has a spanning cycle',
        nodes: pv, edges: pe, pathEdges: h.edges, pathVertices: h.cycle, dim: true, verdict: 'pass',
        checks: [{ label: 'closure edges added', status: 'info', detail: String(added.length) }, { label: 'hamiltonian cycle', status: 'pass', detail: 'in the closure' }],
      }));
    } else {
      steps.push(S('done', {
        title: 'closure: ' + (G.isComplete(work) ? 'complete' : 'not complete'),
        note: 'added ' + added.length + ' edges · no spanning cycle found',
        nodes: allNodes(work, 'visited', deg(work)), dim: true, verdict: 'info',
        checks: [{ label: 'closure edges added', status: 'info', detail: String(added.length) }, { label: 'hamiltonian cycle', status: 'info', detail: 'none found' }],
      }));
    }
    return steps;
  }

  /* ---------------- planar helpers ---------------- */

  function segmentCross(a, b, c, d) {
    function orient(p, q, r) { return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); }
    var d1 = orient(a, b, c), d2 = orient(a, b, d), d3 = orient(c, d, a), d4 = orient(c, d, b);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }

  function crossings(g) {
    var pos = new Map(g.vertices.map(function (v) { return [v.id, v]; }));
    var out = [];
    for (var i = 0; i < g.edges.length; i++) {
      var e1 = g.edges[i], a = pos.get(e1.u), b = pos.get(e1.v);
      if (!a || !b) continue;
      for (var j = i + 1; j < g.edges.length; j++) {
        var e2 = g.edges[j];
        if (e2.u === e1.u || e2.u === e1.v || e2.v === e1.u || e2.v === e1.v) continue;
        var c = pos.get(e2.u), d = pos.get(e2.v);
        if (!c || !d) continue;
        if (segmentCross(a, b, c, d)) out.push({ e1: e1.id, e2: e2.id });
      }
    }
    return out;
  }

  function faces(g) {
    /* rotation system: sort neighbours by angle, walk "next = previous in the
       clockwise order around the head". Works for a crossing-free drawing. */
    var pos = new Map(g.vertices.map(function (v) { return [v.id, v]; }));
    var adj = new Map(ids(g).map(function (id) { return [id, []]; }));
    g.edges.forEach(function (e) {
      adj.get(e.u).push({ to: e.v, edge: e.id });
      adj.get(e.v).push({ to: e.u, edge: e.id });
    });
    adj.forEach(function (list, id) {
      var p = pos.get(id);
      list.sort(function (A, B) {
        var pa = pos.get(A.to), pb = pos.get(B.to);
        return Math.atan2(pa.y - p.y, pa.x - p.x) - Math.atan2(pb.y - p.y, pb.x - p.x);
      });
    });
    function nextHalf(from, to) {
      var list = adj.get(to);
      var idx = 0;
      for (var i = 0; i < list.length; i++) if (list[i].to === from) { idx = i; break; }
      var n = list[(idx - 1 + list.length) % list.length];
      return { from: to, to: n.to };
    }
    var seen = new Set(), out = [];
    g.edges.forEach(function (e) {
      [[e.u, e.v], [e.v, e.u]].forEach(function (pair) {
        var f = pair[0], t = pair[1];
        if (seen.has(f + '>' + t)) return;
        var face = [], cur = { from: f, to: t }, guard = 0;
        while (!seen.has(cur.from + '>' + cur.to) && guard++ < 2000) {
          seen.add(cur.from + '>' + cur.to);
          face.push(cur.from);
          cur = nextHalf(cur.from, cur.to);
        }
        if (face.length) out.push(face);
      });
    });
    return out;
  }

  /* ---------------- 10 · euler's formula (planar) ---------------- */

  function eulerFormula(g) {
    var steps = [], n = g.order, m = g.size, d = deg(g);
    var cross = crossings(g);
    steps.push(S('init', {
      title: 'Euler’s formula',
      note: 'v − e + f = 2 · v = ' + n + ' · e = ' + m,
      nodes: allNodes(g, 'visited', d), dim: true,
      checks: [{ label: 'v = ' + n, status: 'info', detail: String(n) }, { label: 'e = ' + m, status: 'info', detail: String(m) }, { label: 'planar drawing?', status: cross.length ? 'fail' : 'pass', detail: cross.length ? cross.length + ' crossings' : 'no crossings' }],
    }));
    if (cross.length) {
      var ce = {}; cross.forEach(function (c) { ce[c.e1] = E('skip'); ce[c.e2] = E('skip'); });
      var cn = {}; ids(g).forEach(function (id) { cn[id] = N('visited', d.get(id)); });
      steps.push(S('counterexample', {
        title: 'the drawing crosses itself',
        note: cross.length + ' crossing' + (cross.length === 1 ? '' : 's') + ' · not a planar embedding',
        nodes: cn, edges: ce, dim: true, verdict: 'fail',
        checks: [{ label: 'v = ' + n, status: 'info', detail: String(n) }, { label: 'e = ' + m, status: 'info', detail: String(m) }, { label: 'planar drawing?', status: 'fail', detail: cross.length + ' crossings' }],
      }));
      return steps;
    }
    var fl = faces(g), f = fl.length;
    var palette = Lab.ui ? Lab.ui.classColours(Math.max(1, f)) : [];
    /* colour the faces one at a time */
    fl.forEach(function (face, i) {
      var nodes = {}; face.forEach(function (id) { nodes[id] = N('class', null, { classIndex: i, colour: palette[i % palette.length] }); });
      steps.push(S('check', {
        note: 'face ' + (i + 1) + ' · ' + face.length + ' sides',
        nodes: nodes, dim: true,
        checks: [{ label: 'v − e + f', status: 'pending', detail: n + ' − ' + m + ' + ' + (i + 1) }, { label: 'faces so far', status: 'info', detail: String(i + 1) }],
      }));
    });
    var good = (n - m + f === 2);
    steps.push(S('done', {
      title: 'v − e + f = ' + (n - m + f),
      note: n + ' − ' + m + ' + ' + f + ' = ' + (n - m + f) + (good ? ' ✓' : ''),
      nodes: allNodes(g, 'visited', d), dim: true, verdict: good ? 'pass' : 'fail',
      checks: [{ label: 'v = ' + n, status: 'info', detail: String(n) }, { label: 'e = ' + m, status: 'info', detail: String(m) }, { label: 'f = ' + f, status: 'info', detail: String(f) }, { label: 'v − e + f = 2', status: good ? 'pass' : 'fail', detail: String(n - m + f) }],
    }));
    return steps;
  }

  /* ---------------- 11 · first theorem of planar graphs ---------------- */

  function planarBound(g) {
    var steps = [], n = g.order, m = g.size, bound = n >= 3 ? 3 * n - 6 : 0;
    var ok = n >= 3 && m <= bound;
    var d = deg(g);
    steps.push(S('init', {
      title: 'First theorem of planar graphs',
      note: 'n = ' + n + ' · m = ' + m + ' · a simple planar graph needs m ≤ 3n − 6 = ' + bound,
      nodes: allNodes(g, 'visited', d), dim: true,
      checks: [{ label: 'n ≥ 3', status: n >= 3 ? 'pass' : 'fail', detail: 'n = ' + n }, { label: 'm ≤ ' + bound, status: ok ? 'pass' : 'fail', detail: m + ' vs ' + bound }],
    }));
    var counted = 0;
    g.edges.forEach(function (edge) {
      counted++;
      var edges = {}; g.edges.slice(0, counted).forEach(function (e) { edges[e.id] = E(counted > bound ? 'skip' : 'tree'); });
      steps.push(S('count', {
        edge: edge.id,
        note: 'edge ' + counted + ' / ' + m + ' · bound ' + bound + (counted > bound ? ' · exceeded' : ''),
        nodes: allNodes(g, 'visited', d), edges: edges, dim: true,
        checks: [{ label: 'm ≤ ' + bound, status: counted > bound ? 'fail' : 'pending', detail: counted + ' / ' + bound }],
      }));
    });
    steps.push(S('done', {
      title: ok ? 'm ≤ 3n − 6' : 'm > 3n − 6 · non-planar',
      note: ok ? m + ' ≤ ' + bound + ' · the bound is satisfied' : m + ' > ' + bound + ' · too many edges to be planar',
      nodes: allNodes(g, 'visited', d), dim: true, verdict: ok ? 'pass' : 'fail',
      checks: [{ label: 'n ≥ 3', status: n >= 3 ? 'pass' : 'fail', detail: 'n = ' + n }, { label: 'm ≤ ' + bound, status: ok ? 'pass' : 'fail', detail: m + ' vs ' + bound }],
    }));
    return steps;
  }

  /* ---------------- 12 · planar degree bound ---------------- */

  function planarDegree(g) {
    var steps = [], d = deg(g), n = g.order;
    var minId = null, minVal = Infinity;
    g.vertices.forEach(function (v) { if (d.get(v.id) < minVal) { minVal = d.get(v.id); minId = v.id; } });
    var cross = crossings(g);
    var planar = cross.length === 0;
    var ok = minVal <= 5;
    steps.push(S('init', {
      title: 'Planar degree bound',
      note: 'every simple planar graph has a vertex of degree ≤ 5',
      nodes: allNodes(g, 'visited', d), dim: true,
      checks: [{ label: 'planar drawing?', status: planar ? 'pass' : 'info', detail: planar ? 'no crossings' : cross.length + ' crossings' }, { label: 'min degree ≤ 5', status: ok ? 'pass' : 'fail', detail: 'min ' + minVal }],
    }));
    g.vertices.forEach(function (v) {
      var nodes = allNodes(g, 'visited', d);
      nodes[v.id] = N(d.get(v.id) <= 5 ? 'frontier' : 'current', d.get(v.id));
      steps.push(S('check', {
        node: v.id,
        note: 'deg(' + v.label + ') = ' + d.get(v.id) + (d.get(v.id) <= 5 ? ' ≤ 5' : ' > 5'),
        nodes: nodes, dim: true,
        checks: [{ label: 'min degree ≤ 5', status: d.get(v.id) <= 5 ? 'pass' : 'pending', detail: 'this ' + d.get(v.id) }],
      }));
    });
    var nodes = allNodes(g, 'visited', d);
    if (minId) nodes[minId] = N('current', minVal);
    steps.push(S('done', {
      title: ok ? 'a vertex of degree ' + minVal : 'minimum degree ' + minVal,
      note: ok ? L(g, minId) + ' has degree ' + minVal + ' ≤ 5' : 'min degree ' + minVal + ' > 5 · the graph cannot be planar',
      nodes: nodes, dim: true, verdict: ok ? 'pass' : 'fail',
      checks: [{ label: 'planar drawing?', status: planar ? 'pass' : 'info', detail: planar ? 'no crossings' : cross.length + ' crossings' }, { label: 'min degree = ' + minVal, status: ok ? 'pass' : 'fail', detail: ok ? '≤ 5' : '> 5' }],
    }));
    return steps;
  }

  /* ---------------- 13 · kuratowski (k5 / k3,3) ---------------- */

  function findK5(g) {
    var vs = g.vertices, n = vs.length;
    for (var a = 0; a < n - 4; a++)
      for (var b = a + 1; b < n - 3; b++)
        for (var c = b + 1; c < n - 2; c++)
          for (var e = c + 1; e < n - 1; e++)
            for (var f = e + 1; f < n; f++) {
              var set = [vs[a].id, vs[b].id, vs[c].id, vs[e].id, vs[f].id], good = true;
              for (var i = 0; i < 5 && good; i++) for (var j = i + 1; j < 5; j++) if (!g.edgeBetween(set[i], set[j])) { good = false; break; }
              if (good) return set;
            }
    return null;
  }

  function findK33(g) {
    var vs = g.vertices, n = vs.length;
    for (var a = 0; a < n - 5; a++)
      for (var b = a + 1; b < n - 4; b++)
        for (var c = b + 1; c < n - 3; c++)
          for (var e = c + 1; e < n - 2; e++)
            for (var f = e + 1; f < n - 1; f++)
              for (var h = f + 1; h < n; h++) {
                var six = [vs[a].id, vs[b].id, vs[c].id, vs[e].id, vs[f].id, vs[h].id];
                /* try every 3+3 split */
                for (var mask = 1; mask < 63; mask++) {
                  var bits = 0; for (var k = 0; k < 6; k++) if (mask & (1 << k)) bits++;
                  if (bits !== 3) continue;
                  var left = [], right = [];
                  for (var k2 = 0; k2 < 6; k2++) ((mask & (1 << k2)) ? left : right).push(six[k2]);
                  var good = true;
                  for (var i = 0; i < 3 && good; i++) for (var j = 0; j < 3; j++) if (!g.edgeBetween(left[i], right[j])) { good = false; break; }
                  if (good) return { left: left, right: right };
                }
              }
    return null;
  }

  function kuratowski(g) {
    var steps = [], d = deg(g), n = g.order;
    var cross = crossings(g);
    var k5 = findK5(g), k33 = k5 ? null : findK33(g);
    steps.push(S('init', {
      title: 'Kuratowski’s theorem',
      note: 'planar ⇔ no subdivision of K5 or K3,3',
      nodes: allNodes(g, 'visited', d), dim: true,
      checks: [{ label: 'contains K5?', status: k5 ? 'fail' : 'pass', detail: k5 ? 'yes' : 'no' }, { label: 'contains K3,3?', status: k33 ? 'fail' : 'pass', detail: k33 ? 'yes' : 'no' }],
    }));
    if (k5) {
      var nodes = allNodes(g, 'visited', d); k5.forEach(function (id) { nodes[id] = N('conflict', d.get(id)); });
      var edges = {}; g.edges.forEach(function (e) { if (k5.indexOf(e.u) >= 0 && k5.indexOf(e.v) >= 0) edges[e.id] = E('skip'); });
      steps.push(S('counterexample', {
        title: 'contains K5',
        note: 'five mutually adjacent vertices · non-planar',
        nodes: nodes, edges: edges, dim: true, verdict: 'fail',
        checks: [{ label: 'contains K5?', status: 'fail', detail: 'yes' }, { label: 'contains K3,3?', status: 'info', detail: '—' }],
      }));
      return steps;
    }
    if (k33) {
      var nodes = allNodes(g, 'visited', d);
      k33.left.forEach(function (id) { nodes[id] = N('class', d.get(id), { classIndex: 0 }); });
      k33.right.forEach(function (id) { nodes[id] = N('class', d.get(id), { classIndex: 1 }); });
      var edges = {}; g.edges.forEach(function (e) {
        var l = k33.left.indexOf(e.u) >= 0 ? e.u : (k33.left.indexOf(e.v) >= 0 ? e.v : null);
        var r = k33.right.indexOf(e.u) >= 0 ? e.u : (k33.right.indexOf(e.v) >= 0 ? e.v : null);
        if (l && r) edges[e.id] = E('skip');
      });
      steps.push(S('counterexample', {
        title: 'contains K3,3',
        note: 'two sets of three, all nine edges present · non-planar',
        nodes: nodes, edges: edges, dim: true, verdict: 'fail',
        checks: [{ label: 'contains K5?', status: 'pass', detail: 'no' }, { label: 'contains K3,3?', status: 'fail', detail: 'yes' }],
      }));
      return steps;
    }
    if (cross.length) {
      var ce = {}; cross.forEach(function (c) { ce[c.e1] = E('skip'); ce[c.e2] = E('skip'); });
      steps.push(S('counterexample', {
        title: 'this drawing is not planar',
        note: cross.length + ' crossings · a planar embedding may still exist',
        nodes: allNodes(g, 'visited', d), edges: ce, dim: true, verdict: 'info',
        checks: [{ label: 'contains K5?', status: 'pass', detail: 'no' }, { label: 'contains K3,3?', status: 'pass', detail: 'no' }, { label: 'drawing crossings', status: 'info', detail: String(cross.length) }],
      }));
      return steps;
    }
    steps.push(S('done', {
      title: 'planar',
      note: 'no K5 or K3,3 obstruction · this drawing has no crossings',
      nodes: allNodes(g, 'visited', d), dim: true, verdict: 'pass',
      checks: [{ label: 'contains K5?', status: 'pass', detail: 'no' }, { label: 'contains K3,3?', status: 'pass', detail: 'no' }, { label: 'drawing crossings', status: 'pass', detail: 'none' }],
    }));
    return steps;
  }

  /* ---------------- max-flow (edmonds–karp) ---------------- */

  function maxflowSolve(g, s, t) {
    function key(a, b) { return a + '>' + b; }
    var cap = new Map(), original = new Map();
    g.edges.forEach(function (e) {
      original.set(e.id, e.weight);
      cap.set(key(e.u, e.v), (cap.get(key(e.u, e.v)) || 0) + e.weight);
      if (!e.dir) cap.set(key(e.v, e.u), (cap.get(key(e.v, e.u)) || 0) + e.weight);
    });
    var total = 0, paths = [], guard = 0;
    while (guard++ < 500) {
      var prev = new Map([[s, null]]), q = [s];
      while (q.length) {
        var id = q.shift();
        if (id === t) break;
        g.vertices.forEach(function (v) {
          if (prev.has(v.id)) return;
          if ((cap.get(key(id, v.id)) || 0) > 0) { prev.set(v.id, id); q.push(v.id); }
        });
      }
      if (!prev.has(t)) break;
      var path = [], cur = t;
      while (cur != null) { path.unshift(cur); cur = prev.get(cur); }
      var bn = Infinity;
      for (var i = 1; i < path.length; i++) bn = Math.min(bn, cap.get(key(path[i - 1], path[i])) || 0);
      if (bn === Infinity || bn <= 0) break;
      for (var j = 1; j < path.length; j++) {
        var u = path[j - 1], v = path[j];
        cap.set(key(u, v), (cap.get(key(u, v)) || 0) - bn);
        cap.set(key(v, u), (cap.get(key(v, u)) || 0) + bn);
      }
      total += bn;
      paths.push({ vertices: path, value: bn });
    }
    var reach = new Set([s]), q2 = [s];
    while (q2.length) {
      var id2 = q2.shift();
      g.vertices.forEach(function (v) {
        if (reach.has(v.id)) return;
        if ((cap.get(key(id2, v.id)) || 0) > 0) { reach.add(v.id); q2.push(v.id); }
      });
    }
    var cutEdges = [], cutCap = 0;
    g.edges.forEach(function (e) {
      if (reach.has(e.u) && !reach.has(e.v)) { cutEdges.push(e.id); cutCap += e.weight; }
      else if (!e.dir && reach.has(e.v) && !reach.has(e.u)) { cutEdges.push(e.id); cutCap += e.weight; }
    });
    return { value: total, paths: paths, reach: reach, cutEdges: cutEdges, cutCap: cutCap, cap: cap, key: key };
  }

  /* ---------------- 14 · max-flow min-cut ---------------- */

  function maxflowMinCut(g, start, target) {
    var steps = [], d = deg(g);
    if (!g.hasDirection()) {
      return [S('done', { title: 'needs directed edges', note: 'load the flow preset', nodes: allNodes(g, 'visited', d), dim: true, verdict: 'info' })];
    }
    var s = g.vertex(start) ? start : g.vertices[0].id;
    var t = g.vertex(target) && target !== s ? target : g.vertices[g.vertices.length - 1].id;
    if (s === t && g.order > 1) t = g.vertices[g.vertices.length - 2].id;
    steps.push(S('init', {
      title: 'Max-Flow Min-Cut',
      note: 'source ' + L(g, s) + ' → sink ' + L(g, t),
      nodes: (function () { var o = allNodes(g, 'visited', d); o[s] = N('current', d.get(s)); o[t] = N('target', d.get(t)); return o; })(), dim: true,
      checks: [{ label: 'source', status: 'info', detail: L(g, s) }, { label: 'sink', status: 'info', detail: L(g, t) }],
    }));
    var solved = maxflowSolve(g, s, t);
    solved.paths.forEach(function (p, i) {
      var pe = {}; G.pathEdges(g, p.vertices).forEach(function (id) { pe[id] = E('path'); });
      var pv = {}; p.vertices.forEach(function (id) { pv[id] = N('visited', d.get(id)); });
      steps.push(S('augment', {
        node: t,
        note: 'augment ' + p.value + ' along ' + p.vertices.map(function (v) { return L(g, v); }).join(' → '),
        nodes: pv, edges: pe, dim: true,
        checks: [{ label: 'flow so far', status: 'info', detail: String(solved.value) }, { label: 'augmenting paths', status: 'info', detail: String(i + 1) }],
      }));
    });
    /* the min cut: reachable side vs the rest */
    var nodes = {}, palette = Lab.ui ? Lab.ui.classColours(2) : ['#e0892c', '#33c8cc'];
    ids(g).forEach(function (id) { nodes[id] = N('class', d.get(id), solved.reach.has(id) ? { classIndex: 0, colour: palette[0] } : { classIndex: 1, colour: palette[1] }); });
    var edges = {}; solved.cutEdges.forEach(function (id) { edges[id] = E('skip', { badge: String((g.edge(id) || {}).weight || '') }); });
    steps.push(S('cut', {
      title: 'min cut = ' + solved.cutCap,
      note: solved.cutEdges.length + ' crossing edges · capacity ' + solved.cutCap,
      nodes: nodes, edges: edges, dim: true,
      checks: [{ label: 'max flow', status: 'pass', detail: String(solved.value) }, { label: 'min cut', status: 'pass', detail: String(solved.cutCap) }],
    }));
    steps.push(S('done', {
      title: 'max flow = min cut = ' + solved.value,
      note: 'flow ' + solved.value + ' = cut ' + solved.cutCap,
      nodes: nodes, edges: edges, dim: true, verdict: solved.value === solved.cutCap ? 'pass' : 'fail',
      checks: [{ label: 'max flow = ' + solved.value, status: 'pass', detail: String(solved.value) }, { label: 'min cut = ' + solved.cutCap, status: 'pass', detail: String(solved.cutCap) }, { label: 'equal?', status: solved.value === solved.cutCap ? 'pass' : 'fail', detail: solved.value === solved.cutCap ? 'yes' : 'no' }],
    }));
    return steps;
  }

  /* ---------------- 15 · brooks' theorem (extra) ---------------- */

  function brooks(g) {
    var steps = [], d = deg(g), n = g.order;
    var maxDeg = n ? Math.max.apply(null, g.vertices.map(function (v) { return d.get(v.id); })) : 0;
    var complete = G.isComplete(g), odd = isOddCycle(g);
    var c = G.chromatic(g);
    var exception = complete || odd;
    steps.push(S('init', {
      title: 'Brooks’ theorem',
      note: 'χ ≤ Δ unless G is complete or an odd cycle · Δ = ' + maxDeg,
      nodes: allNodes(g, 'visited', d), dim: true,
      checks: [{ label: 'Δ = ' + maxDeg, status: 'info', detail: String(maxDeg) }, { label: 'complete?', status: complete ? 'fail' : 'pass', detail: complete ? 'yes (exception)' : 'no' }, { label: 'odd cycle?', status: odd ? 'fail' : 'pass', detail: odd ? 'yes (exception)' : 'no' }],
    }));
    /* colour the vertices with the chromatic colouring */
    var palette = Lab.ui ? Lab.ui.classColours(Math.max(1, c.k)) : [];
    var nodes = {};
    c.colours.forEach(function (k, id) { nodes[id] = N('class', d.get(id), { classIndex: k, colour: palette[k % palette.length] }); });
    steps.push(S('check', {
      note: 'a proper colouring uses ' + c.k + ' colours',
      nodes: nodes, dim: true,
      checks: [{ label: 'χ = ' + c.k, status: 'info', detail: c.exact ? 'exact' : 'bound' }, { label: 'Δ = ' + maxDeg, status: 'info', detail: String(maxDeg) }],
    }));
    var ok = exception ? (c.k === maxDeg + 1) : (c.k <= maxDeg);
    steps.push(S('done', {
      title: exception ? 'exception: χ = Δ + 1' : 'χ ≤ Δ',
      note: exception
        ? (complete ? 'complete graph K' + n : 'odd cycle') + ' · χ = ' + c.k + ' = Δ + 1'
        : 'χ = ' + c.k + ' ≤ Δ = ' + maxDeg,
      nodes: nodes, dim: true, verdict: ok ? 'pass' : 'info',
      checks: [{ label: 'χ = ' + c.k, status: 'info', detail: c.exact ? 'exact' : 'bound' }, { label: 'Δ = ' + maxDeg, status: 'info', detail: String(maxDeg) }, { label: exception ? 'χ = Δ + 1' : 'χ ≤ Δ', status: ok ? 'pass' : 'info', detail: exception ? 'exception' : 'holds' }],
    }));
    return steps;
  }

  /* ---------------- 16 · menger's theorem (extra) ---------------- */

  function menger(g, start, target) {
    var steps = [], d = deg(g);
    if (!g.order) return [S('done', { title: 'empty graph', note: 'load a preset', nodes: {}, dim: true, verdict: 'info' })];
    var s = g.vertex(start) ? start : g.vertices[0].id;
    var t = g.vertex(target) && target !== s ? target : g.vertices[g.vertices.length - 1].id;
    if (s === t && g.order > 1) t = g.vertices[g.vertices.length - 2].id;

    /* split each vertex v into v#in -> v#out (capacity 1), s/t infinite.
       an undirected edge u—v becomes u#out->v#in and v#out->u#in (∞). */
    var IN = function (v) { return v + '#i'; }, OUT = function (v) { return v + '#o'; };
    var nodes = {}, cap = new Map();
    function key(a, b) { return a + '>' + b; }
    g.vertices.forEach(function (v) {
      nodes[IN(v.id)] = { x: v.x, y: v.y, vertex: v.id };
      nodes[OUT(v.id)] = { x: v.x, y: v.y, vertex: v.id };
      /* unit capacity on every internal vertex: one unit of flow per vertex,
         so the max flow value is exactly the number of disjoint paths */
      cap.set(key(IN(v.id), OUT(v.id)), 1);
    });
    g.edges.forEach(function (e) {
      cap.set(key(OUT(e.u), IN(e.v)), (cap.get(key(OUT(e.u), IN(e.v))) || 0) + 1);
      cap.set(key(OUT(e.v), IN(e.u)), (cap.get(key(OUT(e.v), IN(e.u))) || 0) + 1);
    });
    var all = Object.keys(nodes);
    var source = OUT(s), sink = IN(t);
    var paths = [], total = 0, guard = 0;
    while (guard++ < 100) {
      var prev = new Map([[source, null]]), q = [source];
      while (q.length) {
        var id = q.shift();
        if (id === sink) break;
        all.forEach(function (w) {
          if (prev.has(w)) return;
          if ((cap.get(key(id, w)) || 0) > 0) { prev.set(w, id); q.push(w); }
        });
      }
      if (!prev.has(sink)) break;
      var path = [], cur = sink;
      while (cur != null) { path.unshift(cur); cur = prev.get(cur); }
      var bn = Infinity;
      for (var i = 1; i < path.length; i++) bn = Math.min(bn, cap.get(key(path[i - 1], path[i])) || 0);
      if (bn === Infinity || bn <= 0) break;
      for (var j = 1; j < path.length; j++) {
        cap.set(key(path[j - 1], path[j]), (cap.get(key(path[j - 1], path[j])) || 0) - bn);
        cap.set(key(path[j], path[j - 1]), (cap.get(key(path[j], path[j - 1])) || 0) + bn);
      }
      /* original vertex sequence: take the OUT->IN hops' vertices */
      var seq = [];
      path.forEach(function (node) { var v = nodes[node].vertex; if (v && seq[seq.length - 1] !== v) seq.push(v); });
      paths.push(seq);
      total += bn;
    }

    steps.push(S('init', {
      title: 'Menger’s theorem',
      note: 'max vertex-disjoint ' + L(g, s) + '→' + L(g, t) + ' paths = min separator',
      nodes: (function () { var o = allNodes(g, 'visited', d); o[s] = N('current', d.get(s)); o[t] = N('target', d.get(t)); return o; })(), dim: true,
      checks: [{ label: 'source', status: 'info', detail: L(g, s) }, { label: 'sink', status: 'info', detail: L(g, t) }],
    }));
    paths.forEach(function (seq, i) {
      var pe = {}; G.pathEdges(g, seq).forEach(function (id) { pe[id] = E('path'); });
      var pv = {}; seq.forEach(function (id) { pv[id] = N('visited', d.get(id)); });
      steps.push(S('augment', {
        note: 'disjoint path ' + (i + 1) + ' · ' + seq.map(function (v) { return L(g, v); }).join(' → '),
        nodes: pv, edges: pe, dim: true,
        checks: [{ label: 'disjoint paths', status: 'info', detail: String(i + 1) }, { label: 'separator ≥ paths', status: 'info', detail: String(total) }],
      }));
    });
    /* a separator of that size: the saturated internal vertices */
    var separator = {};
    paths.forEach(function (seq) { seq.forEach(function (v) { if (v !== s && v !== t) separator[v] = true; }); });
    var nodes = allNodes(g, 'visited', d);
    Object.keys(separator).forEach(function (id) { nodes[id] = N('warn', d.get(id)); });
    nodes[s] = N('current', d.get(s)); nodes[t] = N('target', d.get(t));
    steps.push(S('done', {
      title: 'max disjoint paths = ' + total,
      note: total + ' internally vertex-disjoint paths · a separator of the same size exists',
      nodes: nodes, dim: true, verdict: 'pass',
      checks: [{ label: 'disjoint paths = ' + total, status: 'pass', detail: String(total) }, { label: 'min separator = ' + total, status: 'pass', detail: 'equal' }],
    }));
    return steps;
  }

  /* ---------------- 17 · kőnig's theorem (extra) ---------------- */

  function konig(g) {
    var steps = [], d = deg(g);
    var b = G.bipartite(g);
    if (!b.ok) {
      return [S('counterexample', {
        title: 'Kőnig needs a bipartite graph',
        note: 'this graph is not bipartite',
        nodes: allNodes(g, 'conflict', d), dim: true, verdict: 'fail',
        checks: [{ label: 'bipartite?', status: 'fail', detail: 'no' }],
      })];
    }
    var left = [], right = {}, colour = {};
    b.colors.forEach(function (side, id) { colour[id] = side; if (side === 0) left.push(id); else right[id] = true; });
    var matchOf = {}, matched = {};
    function tryKuhn(v, seen) {
      (G.adjacency(g).get(v) || []).forEach(function (w) {
        if (seen.has(w)) return;
        seen.add(w);
        if (matchOf[w] == null || tryKuhn(matchOf[w], seen)) { matchOf[w] = v; return true; }
      });
      return false;
    }
    left.forEach(function (v) { tryKuhn(v, new Set()); });
    var matching = [];
    Object.keys(matchOf).forEach(function (w) { matching.push([matchOf[w], w]); matched[w] = true; matched[matchOf[w]] = true; });

    steps.push(S('init', {
      title: 'Kőnig’s theorem',
      note: 'bipartite · max matching = min vertex cover',
      nodes: (function () { var o = {}; ids(g).forEach(function (id) { o[id] = N('class', d.get(id), { classIndex: colour[id] }); }); return o; })(), dim: true,
      checks: [{ label: 'bipartite?', status: 'pass', detail: 'two sides' }, { label: 'matching', status: 'pending', detail: '…' }],
    }));

    /* show the matching edges */
    var me = {}; matching.forEach(function (p) { var e = g.edgeBetween(p[0], p[1]); if (e) me[e.id] = E('tree'); });
    var mn = {}; ids(g).forEach(function (id) { mn[id] = N(matched[id] ? 'visited' : 'frontier', d.get(id), { classIndex: colour[id] }); });
    steps.push(S('check', {
      note: 'maximum matching · ' + matching.length + ' edges',
      nodes: mn, edges: me, dim: true,
      checks: [{ label: 'bipartite?', status: 'pass', detail: 'two sides' }, { label: 'matching = ' + matching.length, status: 'pass', detail: String(matching.length) }],
    }));

    /* min vertex cover via alternating reachability from unmatched left vertices */
    var adj = G.adjacency(g);
    var reach = new Set(), q = [];
    left.forEach(function (v) { if (!matched[v]) { reach.add(v); q.push(v); } });
    while (q.length) {
      var v = q.shift();
      (adj.get(v) || []).forEach(function (w) {
        if (matchOf[w] === v) return; /* matched edge: do not cross left->right */
        if (!reach.has(w)) { reach.add(w); q.push(w); if (matchOf[w] != null && !reach.has(matchOf[w])) { reach.add(matchOf[w]); q.push(matchOf[w]); } }
      });
    }
    var cover = {};
    left.forEach(function (v) { if (!reach.has(v)) cover[v] = true; });
    Object.keys(right).forEach(function (w) { if (reach.has(w)) cover[w] = true; });

    var cn = {}; ids(g).forEach(function (id) { cn[id] = N(cover[id] ? 'warn' : 'visited', d.get(id), { classIndex: colour[id] }); });
    var ce = {}; matching.forEach(function (p) { var e = g.edgeBetween(p[0], p[1]); if (e) ce[e.id] = E('tree'); });
    steps.push(S('done', {
      title: 'matching = cover = ' + matching.length,
      note: matching.length + ' matching edges · ' + Object.keys(cover).length + ' cover vertices',
      nodes: cn, edges: ce, dim: true, verdict: matching.length === Object.keys(cover).length ? 'pass' : 'fail',
      checks: [{ label: 'max matching = ' + matching.length, status: 'pass', detail: String(matching.length) }, { label: 'min cover = ' + Object.keys(cover).length, status: 'pass', detail: String(Object.keys(cover).length) }, { label: 'equal?', status: matching.length === Object.keys(cover).length ? 'pass' : 'fail', detail: matching.length === Object.keys(cover).length ? 'yes' : 'no' }],
    }));
    return steps;
  }

  /* ---------------- registry ---------------- */

  var THEOREMS = {
    handshaking: { id: 'handshaking', label: 'handshaking', short: 'handshaking', group: 'parity', statement: 'The sum of the vertex degrees equals twice the number of edges: Σ deg(v) = 2m.', hint: 'sum the degrees · each edge counts twice', run: handshaking },
    oddDegree: { id: 'oddDegree', label: 'odd-degree corollary', short: 'odd-degree', group: 'parity', statement: 'The number of vertices of odd degree is even.', hint: 'count the odd degrees · the total is even', run: oddDegree },
    tree: { id: 'tree', label: 'tree theorems', short: 'tree', group: 'trees', statement: 'For an n-vertex graph the following are equivalent: it is a tree; it is connected with n − 1 edges; it is acyclic with n − 1 edges; every pair of vertices has a unique path.', hint: 'connected · acyclic · m = n − 1', run: treeTheorem },
    cayley: { id: 'cayley', label: 'cayley’s formula', short: 'cayley', group: 'trees', statement: 'The complete graph Kₙ has n^(n−2) distinct spanning trees.', hint: 'count the spanning trees of Kₙ', run: cayley },
    euler: { id: 'euler', label: 'euler’s theorem', short: 'euler', group: 'eulerian', statement: 'A connected graph has an Eulerian circuit iff every vertex has even degree; it has an Eulerian trail iff exactly two vertices have odd degree.', hint: 'connected · 0 or 2 odd degrees', run: eulerTheorem },
    dirac: { id: 'dirac', label: 'dirac’s theorem', short: 'dirac', group: 'hamiltonian', statement: 'If G is simple with n ≥ 3 and every vertex has degree at least n/2, then G has a Hamiltonian cycle.', hint: 'every degree ≥ n/2 · a spanning cycle', run: dirac },
    ore: { id: 'ore', label: 'ore’s theorem', short: 'ore', group: 'hamiltonian', statement: 'If G is simple with n ≥ 3 and deg(u) + deg(v) ≥ n for every pair of non-adjacent vertices u, v, then G has a Hamiltonian cycle.', hint: 'every non-adjacent pair sums to ≥ n', run: ore },
    edgeThreshold: { id: 'edgeThreshold', label: 'edge-count threshold', short: 'edge count', group: 'hamiltonian', statement: 'If G is simple with n ≥ 3 and m ≥ (n² − 3n + 6)/2 edges, then G has a Hamiltonian cycle.', hint: 'enough edges force a spanning cycle', run: edgeThreshold },
    closure: { id: 'closure', label: 'graph closure', short: 'closure', group: 'hamiltonian', statement: 'Repeatedly join non-adjacent vertices whose degree sum is at least n. The closure is Hamiltonian iff the original graph is (Bondy–Chvátal).', hint: 'add edges until no pair qualifies', run: closure },
    eulerFormula: { id: 'eulerFormula', label: 'euler’s formula', short: 'euler’s formula', group: 'planar', statement: 'For a connected planar graph drawn without crossings, v − e + f = 2, where f counts the faces (including the outer one).', hint: 'count the faces · v − e + f = 2', run: eulerFormula },
    planarBound: { id: 'planarBound', label: 'planar size bound', short: 'planar bound', group: 'planar', statement: 'A simple planar graph with n ≥ 3 vertices has at most 3n − 6 edges (the First Theorem of Planar Graphs).', hint: 'm ≤ 3n − 6', run: planarBound },
    planarDegree: { id: 'planarDegree', label: 'planar degree bound', short: 'planar degree', group: 'planar', statement: 'Every simple planar graph has a vertex of degree at most 5.', hint: 'some vertex has degree ≤ 5', run: planarDegree },
    kuratowski: { id: 'kuratowski', label: 'kuratowski’s theorem', short: 'kuratowski', group: 'planar', statement: 'A graph is planar iff it contains no subdivision of K₅ or K₃,₃. In particular K₅ and K₃,₃ are non-planar.', hint: 'look for a K₅ or K₃,₃ obstruction', run: kuratowski },
    maxflowMinCut: { id: 'maxflowMinCut', label: 'max-flow min-cut', short: 'max-flow', group: 'flows', statement: 'In a flow network the maximum value of an s-t flow equals the minimum capacity of an s-t cut.', hint: 'augment, then read the cut', endpoints: true, directed: true, run: maxflowMinCut },
    brooks: { id: 'brooks', label: 'brooks’ theorem', short: 'brooks', group: 'colouring', statement: 'For a connected graph that is neither complete nor an odd cycle, the chromatic number is at most the maximum degree: χ ≤ Δ.', hint: 'χ ≤ Δ, with two exceptions', run: brooks },
    menger: { id: 'menger', label: 'menger’s theorem', short: 'menger', group: 'connectivity', statement: 'The maximum number of internally vertex-disjoint s-t paths equals the minimum number of vertices separating s from t.', hint: 'disjoint paths = separating vertices', endpoints: true, run: menger },
    konig: { id: 'konig', label: 'kőnig’s theorem', short: 'kőnig', group: 'connectivity', statement: 'In a bipartite graph the maximum size of a matching equals the minimum size of a vertex cover.', hint: 'matching = vertex cover', run: konig },
  };

  var GROUPS = [
    { id: 'parity', label: 'parity' },
    { id: 'trees', label: 'trees' },
    { id: 'eulerian', label: 'eulerian' },
    { id: 'hamiltonian', label: 'hamiltonian' },
    { id: 'planar', label: 'planar' },
    { id: 'flows', label: 'flows' },
    { id: 'colouring', label: 'colouring' },
    { id: 'connectivity', label: 'connectivity' },
  ];

  /* ---------------- step -> overlay ---------------- */

  function overlay(step) {
    if (!step) return null;
    return {
      nodes: step.nodes || {},
      edges: step.edges || {},
      dim: !!step.dim,
      ambient: !!step.ambient,
    };
  }

  Lab.theorems = {
    THEOREMS: THEOREMS,
    GROUPS: GROUPS,
    overlay: overlay,
    run: function (id, g, start, end) {
      var def = THEOREMS[id];
      if (!def) return [];
      return def.run(g, start, end);
    },
  };
})();