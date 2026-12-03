/*
 * Lab networks — pure, step-by-step processors for the MAPV101 networks topic:
 * critical-path scheduling and network flows.
 *
 * Every process is its own module with the same shape:
 *
 *   {
 *     id, label, short, group, description, hint,
 *     endpoints?: true,   // the process needs a start and an end
 *     directed?:  true,   // the process needs directed edges
 *     run(graph, start, end) -> [step, ...]
 *   }
 *
 * A step is a complete description of what the picture shows at one moment:
 *
 *   {
 *     type:  'init' | 'settle' | 'check' | 'augment' | 'cut' | 'done' | 'fail',
 *     node, from, edge,
 *     nodes: { id: { tone, badge?, colour?, classIndex? } },
 *     edges: { id: { tone, draw?, badge? } },
 *     pathEdges / pathVertices,
 *     dim, ambient,
 *     title, description,
 *     metrics: [{ label, value, status: 'pass'|'fail'|'info'|'pending' }],
 *     verdict: 'pass' | 'fail' | 'info' | null,
 *     note,
 *   }
 *
 * Nothing here touches the DOM. experiments/networks.js turns steps into an
 * overlay; the graph editor draws it.
 *
 * Two duals run through the file:
 *   scheduling — an activity-on-edge dag: edges are tasks (weight = duration),
 *                nodes are events. The forward pass gives the earliest event
 *                times, the backward pass the latest, and an edge is critical
 *                when its slack is zero.
 *   flow       — a directed network with capacities (weight = capacity). The
 *                residual graph drives ford-fulkerson / edmonds-karp; the s-t
 *                min cut is read back from the final residual reachability.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  var G = Lab.graph;

  /* ---------------- helpers ---------------- */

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
      type: type, node: null, from: null, edge: null,
      nodes: {}, edges: {}, pathEdges: null, pathVertices: null,
      dim: false, ambient: false, title: '', description: '',
      metrics: null, verdict: null, note: '',
    }, extra || {});
  }
  function allNodes(g, tone, d) {
    var o = {}; ids(g).forEach(function (id) { o[id] = N(tone, d ? d.get(id) : null); }); return o;
  }

  function topoOrder(g) {
    var indeg = new Map();
    g.vertices.forEach(function (v) { indeg.set(v.id, 0); });
    g.edges.forEach(function (e) {
      if (e.dir === 'uv' && indeg.has(e.v)) indeg.set(e.v, indeg.get(e.v) + 1);
    });
    var ready = g.vertices.filter(function (v) { return indeg.get(v.id) === 0; }).map(function (v) { return v.id; }).sort();
    var order = [];
    while (ready.length) {
      var id = ready.shift();
      order.push(id);
      g.edges.forEach(function (e) {
        if (e.dir !== 'uv' || e.u !== id) return;
        indeg.set(e.v, indeg.get(e.v) - 1);
        if (indeg.get(e.v) === 0) { ready.push(e.v); ready.sort(); }
      });
    }
    return order;
  }

  function needsDag(g) {
    return [S('fail', {
      title: 'needs a directed acyclic graph',
      description: 'Scheduling runs on a task-dependency dag.',
      note: 'load the project preset',
      nodes: allNodes(g, 'conflict', deg(g)), dim: true, verdict: 'info',
      metrics: [{ label: 'directed?', status: g.hasDirection() ? 'pass' : 'fail', value: g.hasDirection() ? 'yes' : 'no' }],
    })];
  }

  /* forward pass: earliest event times (activity-on-edge) */
  function earliestTimes(g) {
    var order = topoOrder(g);
    if (order.length !== g.order) return null;
    var E = new Map(), prev = new Map();
    g.vertices.forEach(function (v) { E.set(v.id, 0); prev.set(v.id, null); });
    var T = 0;
    order.forEach(function (id) {
      var best = 0, bp = null;
      g.edges.forEach(function (e) {
        if (e.dir !== 'uv' || e.v !== id) return;
        var cand = E.get(e.u) + e.weight;
        if (cand > best) { best = cand; bp = e.u; }
      });
      E.set(id, best); prev.set(id, bp);
      if (best > T) T = best;
    });
    return { E: E, prev: prev, T: T, order: order };
  }

  /* backward pass: latest event times */
  function latestTimes(g, T) {
    var order = topoOrder(g);
    var L = new Map();
    g.vertices.forEach(function (v) { L.set(v.id, T); });
    for (var i = order.length - 1; i >= 0; i--) {
      var id = order[i];
      var best = T;
      g.edges.forEach(function (e) {
        if (e.dir !== 'uv' || e.u !== id) return;
        var cand = L.get(e.v) - e.weight;
        if (cand < best) best = cand;
      });
      L.set(id, best);
    }
    return L;
  }

  /* ---------------- 1 · earliest finish (forward pass) ---------------- */

  function earliest(g) {
    var steps = [], d = deg(g);
    if (!g.hasDirection()) return needsDag(g);
    var fwd = earliestTimes(g);
    if (!fwd) return needsDag(g);
    steps.push(S('init', {
      title: 'Earliest event times',
      description: 'Forward pass: the earliest time each event can occur.',
      note: 'process events in topological order',
      nodes: allNodes(g, 'visited', d), dim: true,
      metrics: [{ label: 'events', value: String(g.order), status: 'info' }, { label: 'tasks', value: String(g.size), status: 'info' }, { label: 'makespan', status: 'pending', value: '…' }],
    }));
    fwd.order.forEach(function (id) {
      var nodes = allNodes(g, 'visited', d);
      nodes[id] = N('current', fwd.E.get(id));
      steps.push(S('settle', {
        node: id,
        note: 'event ' + L(g, id) + ' earliest ' + fwd.E.get(id),
        nodes: nodes, dim: true,
        metrics: [{ label: 'makespan', value: String(fwd.T), status: 'info' }, { label: L(g, id) + ' earliest', value: String(fwd.E.get(id)), status: 'pass' }],
      }));
    });
    steps.push(S('done', {
      title: 'project duration ' + fwd.T,
      description: 'The project finishes at time ' + fwd.T + '.',
      note: 'the project finishes at time ' + fwd.T,
      nodes: allNodes(g, 'visited', d), dim: true, verdict: 'pass',
      metrics: [{ label: 'makespan', value: String(fwd.T), status: 'pass' }, { label: 'events', value: String(g.order), status: 'info' }, { label: 'tasks', value: String(g.size), status: 'info' }],
    }));
    return steps;
  }

  /* ---------------- 2 · latest start (backward pass) ---------------- */

  function latest(g) {
    var steps = [], d = deg(g);
    if (!g.hasDirection()) return needsDag(g);
    var fwd = earliestTimes(g);
    if (!fwd) return needsDag(g);
    var lat = latestTimes(g, fwd.T);
    steps.push(S('init', {
      title: 'Latest event times',
      description: 'Backward pass: the latest time each event can occur without delaying the project.',
      note: 'process events in reverse topological order',
      nodes: allNodes(g, 'visited', d), dim: true,
      metrics: [{ label: 'makespan', value: String(fwd.T), status: 'info' }, { label: 'latest', status: 'pending', value: '…' }],
    }));
    for (var i = fwd.order.length - 1; i >= 0; i--) {
      var id = fwd.order[i];
      var nodes = allNodes(g, 'visited', d);
      nodes[id] = N('current', lat.get(id));
      steps.push(S('settle', {
        node: id,
        note: 'event ' + L(g, id) + ' latest ' + lat.get(id),
        nodes: nodes, dim: true,
        metrics: [{ label: 'makespan', value: String(fwd.T), status: 'info' }, { label: L(g, id) + ' latest', value: String(lat.get(id)), status: 'pass' }],
      }));
    }
    steps.push(S('done', {
      title: 'latest times fixed',
      description: 'Latest event times leave the makespan at ' + fwd.T + '.',
      note: 'the latest times leave the makespan at ' + fwd.T,
      nodes: allNodes(g, 'visited', d), dim: true, verdict: 'pass',
      metrics: [{ label: 'makespan', value: String(fwd.T), status: 'pass' }, { label: 'latest', value: 'fixed', status: 'pass' }],
    }));
    return steps;
  }

  /* ---------------- 3 · critical path ---------------- */

  function criticalPath(g) {
    var steps = [], d = deg(g);
    if (!g.hasDirection()) return needsDag(g);
    var fwd = earliestTimes(g);
    if (!fwd) return needsDag(g);
    /* the critical path is the longest path: walk back from the end via prev */
    var end = fwd.order[0];
    fwd.E.forEach(function (v, id) { if (v >= fwd.E.get(end)) end = id; });
    var pathV = [], cursor = end, guard = 0;
    while (cursor != null && guard++ < g.order + 1) { pathV.unshift(cursor); cursor = fwd.prev.get(cursor); }
    var pathE = G.pathEdges(g, pathV);

    steps.push(S('init', {
      title: 'Critical path',
      description: 'The longest path through the network fixes the project duration.',
      note: 'makespan ' + fwd.T + ' · find the longest path',
      nodes: allNodes(g, 'visited', d), dim: true,
      metrics: [{ label: 'makespan', value: String(fwd.T), status: 'info' }, { label: 'critical tasks', status: 'pending', value: '…' }],
    }));
    /* reveal the path one edge at a time */
    var accV = [pathV[0]], accE = [];
    for (var i = 1; i < pathV.length; i++) {
      var e = g.edgeBetween(pathV[i - 1], pathV[i]);
      accE.push(e ? e.id : null); accV.push(pathV[i]);
      var pe = {}; accE.forEach(function (x) { if (x) pe[x] = E('path'); });
      var pv = {}; accV.forEach(function (x) { pv[x] = N('visited', d.get(x)); });
      pv[pathV[i]] = N('current', d.get(pathV[i]));
      steps.push(S('check', {
        node: pathV[i], edge: e ? e.id : null,
        note: 'critical task ' + (e ? L(g, e.u) + '→' + L(g, e.v) + ' · ' + e.weight : ''),
        nodes: pv, edges: pe, dim: true,
        metrics: [{ label: 'makespan', value: String(fwd.T), status: 'info' }, { label: 'path length', value: String(accE.length), status: 'pass' }],
      }));
    }
    steps.push(S('done', {
      title: 'critical path · ' + fwd.T,
      description: pathV.map(function (v) { return L(g, v); }).join(' → ') + ' is the longest path.',
      note: pathV.map(function (v) { return L(g, v); }).join(' → '),
      nodes: (function () { var o = allNodes(g, 'visited', d); pathV.forEach(function (x) { o[x] = N('visited', d.get(x)); }); return o; })(),
      edges: (function () { var o = {}; pathE.forEach(function (x) { o[x] = E('path'); }); return o; })(),
      pathEdges: pathE, pathVertices: pathV, dim: true, verdict: 'pass',
      metrics: [{ label: 'makespan', value: String(fwd.T), status: 'pass' }, { label: 'critical tasks', value: String(pathE.length), status: 'pass' }],
    }));
    return steps;
  }

  /* ---------------- 4 · slack / float (task delays) ---------------- */

  function slack(g) {
    var steps = [], d = deg(g);
    if (!g.hasDirection()) return needsDag(g);
    var fwd = earliestTimes(g);
    if (!fwd) return needsDag(g);
    var lat = latestTimes(g, fwd.T);
    /* edge slack = latest[head] - earliest[tail] - duration */
    var rows = g.edges.map(function (e) {
      var s = lat.get(e.v) - fwd.E.get(e.u) - e.weight;
      return { e: e, slack: s };
    });
    var critical = rows.filter(function (r) { return r.slack === 0; });
    steps.push(S('init', {
      title: 'Slack / float',
      description: 'Slack is how long a task can slip without delaying the project; zero slack is critical.',
      note: 'slack = latest − earliest − duration',
      nodes: allNodes(g, 'visited', d), dim: true,
      metrics: [{ label: 'makespan', value: String(fwd.T), status: 'info' }, { label: 'critical tasks', status: 'pending', value: '…' }],
    }));
    rows.forEach(function (r) {
      var nodes = allNodes(g, 'visited', d);
      nodes[r.e.u] = N('current', d.get(r.e.u)); nodes[r.e.v] = N('frontier', d.get(r.e.v));
      var edges = {}; edges[r.e.id] = E(r.slack === 0 ? 'path' : 'candidate', { badge: String(r.slack) });
      steps.push(S('check', {
        edge: r.e.id,
        note: 'task ' + L(g, r.e.u) + '→' + L(g, r.e.v) + ' · slack ' + r.slack + (r.slack === 0 ? ' · critical' : ''),
        nodes: nodes, edges: edges, dim: true,
        metrics: [{ label: 'makespan', value: String(fwd.T), status: 'info' }, { label: 'this slack', value: String(r.slack), status: r.slack === 0 ? 'fail' : 'pass' }],
      }));
    });
    /* final: all edges, critical ones on the path colour */
    var allE = {}; rows.forEach(function (r) { allE[r.e.id] = E(r.slack === 0 ? 'path' : 'candidate', { badge: String(r.slack) }); });
    steps.push(S('done', {
      title: critical.length + ' critical task' + (critical.length === 1 ? '' : 's'),
      description: 'Tasks with zero slack cannot be delayed; the rest have float.',
      note: critical.length + ' critical · ' + (rows.length - critical.length) + ' with float',
      nodes: allNodes(g, 'visited', d), edges: allE, dim: true, verdict: 'pass',
      metrics: [{ label: 'makespan', value: String(fwd.T), status: 'pass' }, { label: 'critical tasks', value: String(critical.length), status: 'pass' }, { label: 'with float', value: String(rows.length - critical.length), status: 'info' }],
    }));
    return steps;
  }

  /* ---------------- flow solver (edmonds-karp) ---------------- */

  function flowSolve(g, s, t) {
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
    var flow = new Map();
    g.edges.forEach(function (e) {
      var f = original.get(e.id) - (cap.get(key(e.u, e.v)) || 0);
      flow.set(e.id, Math.abs(f));
    });
    return { value: total, paths: paths, cap: cap, key: key, reach: reach, cutEdges: cutEdges, cutCap: cutCap, flow: flow, original: original };
  }

  function pickEnds(g, start, target) {
    var s = g.vertex(start) ? start : g.vertices[0].id;
    var t = g.vertex(target) && target !== s ? target : g.vertices[g.vertices.length - 1].id;
    if (s === t && g.order > 1) t = g.vertices[g.vertices.length - 2].id;
    return { s: s, t: t };
  }

  function needsFlow(g) {
    return [S('fail', {
      title: 'needs directed edges',
      description: 'A flow network is directed, with capacities on the arcs.',
      note: 'load the flow preset', nodes: allNodes(g, 'conflict', deg(g)), dim: true, verdict: 'info',
    })];
  }

  /* ---------------- 5 · max flow (augmenting paths) ---------------- */

  function maxFlow(g, start, target) {
    var d = deg(g);
    if (!g.hasDirection()) return needsFlow(g);
    var ends = pickEnds(g, start, target), s = ends.s, t = ends.t;
    var solved = flowSolve(g, s, t);
    var steps = [];
    steps.push(S('init', {
      title: 'Maximum flow',
      description: 'Edmonds–Karp: repeatedly push flow along the shortest augmenting path.',
      note: 'source ' + L(g, s) + ' → sink ' + L(g, t),
      nodes: (function () { var o = allNodes(g, 'visited', d); o[s] = N('current', d.get(s)); o[t] = N('target', d.get(t)); return o; })(), dim: true,
      metrics: [{ label: 'source', value: L(g, s), status: 'info' }, { label: 'sink', value: L(g, t), status: 'info' }, { label: 'flow', status: 'pending', value: '…' }],
    }));
    var acc = 0;
    solved.paths.forEach(function (p) {
      acc += p.value;
      var pe = {}; G.pathEdges(g, p.vertices).forEach(function (id) { pe[id] = E('path'); });
      var pv = {}; p.vertices.forEach(function (id) { pv[id] = N('visited', d.get(id)); });
      steps.push(S('augment', {
        node: t,
        note: 'augment ' + p.value + ' along ' + p.vertices.map(function (v) { return L(g, v); }).join(' → '),
        nodes: pv, edges: pe, dim: true,
        metrics: [{ label: 'flow', value: String(acc), status: 'pass' }, { label: 'augmenting paths', value: String(solved.paths.length), status: 'info' }],
      }));
    });
    /* final: show the flow on every edge */
    var fe = {}; g.edges.forEach(function (e) { var f = solved.flow.get(e.id); if (f) fe[e.id] = E('tree', { badge: String(f) }); });
    steps.push(S('done', {
      title: 'max flow ' + solved.value,
      description: 'No augmenting path remains; the flow is maximum.',
      note: 'max flow ' + solved.value + ' · ' + solved.paths.length + ' augmenting paths',
      nodes: (function () { var o = allNodes(g, 'visited', d); o[s] = N('current', d.get(s)); o[t] = N('target', d.get(t)); return o; })(),
      edges: fe, dim: true, verdict: 'pass',
      metrics: [{ label: 'max flow', value: String(solved.value), status: 'pass' }, { label: 'augmenting paths', value: String(solved.paths.length), status: 'info' }],
    }));
    return steps;
  }

  /* ---------------- 6 · residual graph ---------------- */

  function residual(g, start, target) {
    var d = deg(g);
    if (!g.hasDirection()) return needsFlow(g);
    var ends = pickEnds(g, start, target), s = ends.s, t = ends.t;
    var solved = flowSolve(g, s, t);
    var steps = [];
    steps.push(S('init', {
      title: 'Residual graph',
      description: 'Each arc keeps a forward residual (capacity − flow) and a backward residual (flow).',
      note: 'source ' + L(g, s) + ' → sink ' + L(g, t),
      nodes: (function () { var o = allNodes(g, 'visited', d); o[s] = N('current', d.get(s)); o[t] = N('target', d.get(t)); return o; })(), dim: true,
      metrics: [{ label: 'flow', value: String(solved.value), status: 'info' }],
    }));
    g.edges.forEach(function (e) {
      var f = solved.flow.get(e.id);
      var fwd = e.weight - f;
      var nodes = allNodes(g, 'visited', d);
      nodes[e.u] = N('current', d.get(e.u)); nodes[e.v] = N('frontier', d.get(e.v));
      var edges = {}; edges[e.id] = E('tree', { badge: fwd + '/' + e.weight });
      steps.push(S('check', {
        edge: e.id,
        note: 'arc ' + L(g, e.u) + '→' + L(g, e.v) + ' · residual ' + fwd + ' · flow ' + f,
        nodes: nodes, edges: edges, dim: true,
        metrics: [{ label: 'flow', value: String(solved.value), status: 'info' }, { label: 'residual', value: fwd + '/' + e.weight, status: 'pass' }],
      }));
    });
    steps.push(S('done', {
      title: 'residual graph',
      description: 'The backward residual is the flow that can be cancelled.',
      note: solved.cutEdges.length + ' arcs cross the min cut',
      nodes: allNodes(g, 'visited', d), dim: true, verdict: 'pass',
      metrics: [{ label: 'flow', value: String(solved.value), status: 'pass' }, { label: 'residual arcs', value: String(g.size), status: 'info' }],
    }));
    return steps;
  }

  /* ---------------- 7 · min cut ---------------- */

  function minCut(g, start, target) {
    var d = deg(g);
    if (!g.hasDirection()) return needsFlow(g);
    var ends = pickEnds(g, start, target), s = ends.s, t = ends.t;
    var solved = flowSolve(g, s, t);
    var palette = Lab.ui ? Lab.ui.classColours(2) : ['#e0892c', '#33c8cc'];
    var nodes = {}, i;
    for (i = 0; i < g.vertices.length; i++) {
      var id = g.vertices[i].id;
      nodes[id] = N('class', d.get(id), solved.reach.has(id) ? { classIndex: 0, colour: palette[0] } : { classIndex: 1, colour: palette[1] });
    }
    var steps = [];
    steps.push(S('init', {
      title: 'Minimum cut',
      description: 'Flood the residual from the source; the reachable side and its crossing arcs form the min cut.',
      note: 'source ' + L(g, s) + ' → sink ' + L(g, t),
      nodes: nodes, dim: true,
      metrics: [{ label: 'flow', value: String(solved.value), status: 'info' }],
    }));
    var edges = {}; solved.cutEdges.forEach(function (id) { var e = g.edge(id); edges[id] = E('skip', { badge: String(e ? e.weight : '') }); });
    steps.push(S('cut', {
      title: 'min cut ' + solved.cutCap,
      description: solved.cutEdges.length + ' arcs leave the reachable side.',
      note: solved.cutEdges.length + ' crossing arcs · capacity ' + solved.cutCap,
      nodes: nodes, edges: edges, dim: true, verdict: solved.value === solved.cutCap ? 'pass' : 'info',
      metrics: [{ label: 'cut capacity', value: String(solved.cutCap), status: 'pass' }, { label: 'crossing arcs', value: String(solved.cutEdges.length), status: 'info' }],
    }));
    return steps;
  }

  /* ---------------- 8 · max-flow min-cut ---------------- */

  function maxFlowMinCut(g, start, target) {
    var d = deg(g);
    if (!g.hasDirection()) return needsFlow(g);
    var ends = pickEnds(g, start, target), s = ends.s, t = ends.t;
    var solved = flowSolve(g, s, t);
    var palette = Lab.ui ? Lab.ui.classColours(2) : ['#e0892c', '#33c8cc'];
    var steps = [];
    steps.push(S('init', {
      title: 'Max-Flow Min-Cut',
      description: 'The maximum flow equals the minimum cut capacity.',
      note: 'source ' + L(g, s) + ' → sink ' + L(g, t),
      nodes: (function () { var o = allNodes(g, 'visited', d); o[s] = N('current', d.get(s)); o[t] = N('target', d.get(t)); return o; })(), dim: true,
      metrics: [{ label: 'flow', status: 'pending', value: '…' }, { label: 'cut', status: 'pending', value: '…' }],
    }));
    solved.paths.forEach(function (p) {
      var pe = {}; G.pathEdges(g, p.vertices).forEach(function (id) { pe[id] = E('path'); });
      var pv = {}; p.vertices.forEach(function (id) { pv[id] = N('visited', d.get(id)); });
      steps.push(S('augment', {
        note: 'augment · ' + p.vertices.map(function (v) { return L(g, v); }).join(' → '),
        nodes: pv, edges: pe, dim: true,
        metrics: [{ label: 'flow', value: String(solved.value), status: 'info' }, { label: 'cut', status: 'pending', value: '…' }],
      }));
    });
    var nodes = {}; ids(g).forEach(function (id) { nodes[id] = N('class', d.get(id), solved.reach.has(id) ? { classIndex: 0, colour: palette[0] } : { classIndex: 1, colour: palette[1] }); });
    var edges = {}; solved.cutEdges.forEach(function (id) { edges[id] = E('skip'); });
    steps.push(S('done', {
      title: 'flow = cut = ' + solved.value,
      description: 'The max flow equals the min cut, as the theorem promises.',
      note: 'flow ' + solved.value + ' = cut ' + solved.cutCap,
      nodes: nodes, edges: edges, dim: true, verdict: solved.value === solved.cutCap ? 'pass' : 'fail',
      metrics: [{ label: 'max flow', value: String(solved.value), status: 'pass' }, { label: 'min cut', value: String(solved.cutCap), status: 'pass' }, { label: 'equal?', value: solved.value === solved.cutCap ? 'yes' : 'no', status: solved.value === solved.cutCap ? 'pass' : 'fail' }],
    }));
    return steps;
  }

  /* ---------------- 9 · bipartite matching (through flows) ---------------- */

  function bipartiteMatching(g) {
    var d = deg(g), steps = [];
    var b = G.bipartite(g);
    if (!b.ok) {
      return [S('fail', {
        title: 'needs a bipartite graph',
        description: 'Matching through flows starts from a bipartite graph.',
        note: 'this graph is not bipartite',
        nodes: allNodes(g, 'conflict', d), dim: true, verdict: 'fail',
        metrics: [{ label: 'bipartite?', value: 'no', status: 'fail' }],
      })];
    }
    var left = [], right = {};
    b.colors.forEach(function (side, id) { if (side === 0) left.push(id); else right[id] = true; });
    /* build a unit flow network: s -> L (1), L -> R (1), R -> t (1) */
    var S0 = 's', T0 = 't';
    function key(a, b) { return a + '>' + b; }
    var cap = new Map();
    left.forEach(function (id) { cap.set(key(S0, id), 1); });
    Object.keys(right).forEach(function (id) { cap.set(key(id, T0), 1); });
    g.edges.forEach(function (e) {
      var a = left.indexOf(e.u) >= 0 ? e.u : e.v;
      var b2 = left.indexOf(e.u) >= 0 ? e.v : e.u;
      cap.set(key(a, b2), 1);
    });
    var all = [S0, T0].concat(ids(g));
    var matching = [], total = 0, guard = 0;
    while (guard++ < 100) {
      var prev = new Map([[S0, null]]), q = [S0];
      while (q.length) {
        var id = q.shift();
        if (id === T0) break;
        all.forEach(function (w) {
          if (prev.has(w)) return;
          if ((cap.get(key(id, w)) || 0) > 0) { prev.set(w, id); q.push(w); }
        });
      }
      if (!prev.has(T0)) break;
      var path = [], cur = T0;
      while (cur != null) { path.unshift(cur); cur = prev.get(cur); }
      for (var j = 1; j < path.length; j++) {
        cap.set(key(path[j - 1], path[j]), (cap.get(key(path[j - 1], path[j])) || 0) - 1);
        cap.set(key(path[j], path[j - 1]), (cap.get(key(path[j], path[j - 1])) || 0) + 1);
      }
      /* the matched edge is the L->R hop */
      for (var k = 1; k < path.length - 1; k++) {
        if (left.indexOf(path[k]) >= 0 && right[path[k + 1]]) { matching.push([path[k], path[k + 1]]); break; }
      }
      total++;
    }

    steps.push(S('init', {
      title: 'Bipartite matching',
      description: 'A matching is a flow of value k from a source to a sink through the two sides.',
      note: 'left ' + left.length + ' · right ' + Object.keys(right).length,
      nodes: (function () { var o = {}; ids(g).forEach(function (id) { o[id] = N('class', d.get(id), { classIndex: b.colors.get(id) }); }); return o; })(), dim: true,
      metrics: [{ label: 'matching', status: 'pending', value: '…' }],
    }));
    /* reveal the matching one edge at a time */
    var acc = [];
    matching.forEach(function (pair, idx) {
      acc.push(pair);
      var me = {}; acc.forEach(function (p) { var e = g.edgeBetween(p[0], p[1]); if (e) me[e.id] = E('tree'); });
      var mn = {}; ids(g).forEach(function (id) { mn[id] = N('class', d.get(id), { classIndex: b.colors.get(id) }); });
      acc.forEach(function (p) { mn[p[0]] = N('visited', d.get(p[0])); mn[p[1]] = N('visited', d.get(p[1])); });
      steps.push(S('augment', {
        note: 'match ' + L(g, pair[0]) + '—' + L(g, pair[1]),
        nodes: mn, edges: me, dim: true,
        metrics: [{ label: 'matching', value: String(acc.length), status: 'pass' }],
      }));
    });
    var mn = {}; ids(g).forEach(function (id) { mn[id] = N('class', d.get(id), { classIndex: b.colors.get(id) }); });
    var me = {}; matching.forEach(function (p) { var e = g.edgeBetween(p[0], p[1]); if (e) me[e.id] = E('tree'); });
    steps.push(S('done', {
      title: 'matching · ' + matching.length,
      description: 'A maximum matching pairs ' + matching.length + ' vertices across the two sides.',
      note: matching.length + ' matched edges',
      nodes: mn, edges: me, dim: true, verdict: 'pass',
      metrics: [{ label: 'matching', value: String(matching.length), status: 'pass' }, { label: 'left', value: String(left.length), status: 'info' }],
    }));
    return steps;
  }

  /* ---------------- 10 · min-cost max flow (unit capacities) ---------------- */

  function minCostFlow(g, start, target) {
    var d = deg(g);
    if (!g.hasDirection()) return needsFlow(g);
    var ends = pickEnds(g, start, target), s = ends.s, t = ends.t;
    var steps = [];
    /* unit capacities, cost = weight; successive shortest augmenting path */
    function key(a, b) { return a + '>' + b; }
    var cap = new Map(), cost = new Map();
    g.vertices.forEach(function (v) { cap.set(key(v.id, v.id), 1); });
    g.edges.forEach(function (e) {
      cap.set(key(e.u, e.v), 1);
      cost.set(key(e.u, e.v), e.weight);
    });
    var total = 0, totalCost = 0, paths = [], guard = 0;
    while (guard++ < 100) {
      /* Bellman-Ford cheapest path in the residual */
      var dist = new Map(), prev = new Map();
      g.vertices.forEach(function (v) { dist.set(v.id, Infinity); prev.set(v.id, null); });
      dist.set(s, 0);
      for (var it = 0; it < g.order + 1; it++) {
        var changed = false;
        g.edges.forEach(function (e) {
          var a = e.u, b = e.v;
          if (dist.get(a) !== Infinity && (cap.get(key(a, b)) || 0) > 0 && dist.get(a) + cost.get(key(a, b)) < dist.get(b)) {
            dist.set(b, dist.get(a) + cost.get(key(a, b))); prev.set(b, a); changed = true;
          }
          if (dist.get(b) !== Infinity && (cap.get(key(b, a)) || 0) > 0 && dist.get(b) - cost.get(key(a, b)) < dist.get(a)) {
            dist.set(a, dist.get(b) - cost.get(key(a, b))); prev.set(a, b); changed = true;
          }
        });
        if (!changed) break;
      }
      if (dist.get(t) === Infinity) break;
      var path = [], cur = t;
      while (cur != null) { path.unshift(cur); cur = prev.get(cur); }
      for (var j = 1; j < path.length; j++) {
        cap.set(key(path[j - 1], path[j]), (cap.get(key(path[j - 1], path[j])) || 0) - 1);
        cap.set(key(path[j], path[j - 1]), (cap.get(key(path[j], path[j - 1])) || 0) + 1);
      }
      total++;
      totalCost += dist.get(t);
      paths.push({ vertices: path, cost: dist.get(t) });
    }
    steps.push(S('init', {
      title: 'Min-cost max flow',
      description: 'Unit capacities, cost = weight: push flow along the cheapest path each time.',
      note: 'source ' + L(g, s) + ' → sink ' + L(g, t),
      nodes: (function () { var o = allNodes(g, 'visited', d); o[s] = N('current', d.get(s)); o[t] = N('target', d.get(t)); return o; })(), dim: true,
      metrics: [{ label: 'flow', status: 'pending', value: '…' }, { label: 'cost', status: 'pending', value: '…' }],
    }));
    var accF = 0, accC = 0;
    paths.forEach(function (p) {
      accF++; accC += p.cost;
      var pe = {}; G.pathEdges(g, p.vertices).forEach(function (id) { pe[id] = E('path'); });
      var pv = {}; p.vertices.forEach(function (id) { pv[id] = N('visited', d.get(id)); });
      steps.push(S('augment', {
        note: 'cheapest path · ' + p.vertices.map(function (v) { return L(g, v); }).join(' → ') + ' · cost ' + p.cost,
        nodes: pv, edges: pe, dim: true,
        metrics: [{ label: 'flow', value: String(accF), status: 'pass' }, { label: 'cost', value: String(accC), status: 'pass' }],
      }));
    });
    steps.push(S('done', {
      title: 'flow ' + total + ' · cost ' + totalCost,
      description: 'A maximum flow of ' + total + ' at minimum cost ' + totalCost + '.',
      note: 'max flow ' + total + ' · min cost ' + totalCost,
      nodes: allNodes(g, 'visited', d), dim: true, verdict: total ? 'pass' : 'info',
      metrics: [{ label: 'max flow', value: String(total), status: 'pass' }, { label: 'min cost', value: String(totalCost), status: 'pass' }],
    }));
    return steps;
  }

  /* ---------------- registry ---------------- */

  var PROCESSES = {
    earliest: { id: 'earliest', label: 'earliest finish', short: 'earliest', group: 'schedule', directed: true, description: 'Forward pass: the earliest time each event can occur. The largest earliest time is the project duration.', hint: 'forward pass · earliest event times', run: earliest },
    latest: { id: 'latest', label: 'latest start', short: 'latest', group: 'schedule', directed: true, description: 'Backward pass: the latest time each event can occur without delaying the project.', hint: 'backward pass · latest event times', run: latest },
    criticalPath: { id: 'criticalPath', label: 'critical path', short: 'critical path', group: 'schedule', directed: true, description: 'The longest path through the network fixes the project duration; every task on it is critical.', hint: 'longest path · the critical tasks', run: criticalPath },
    slack: { id: 'slack', label: 'slack · float', short: 'slack', group: 'schedule', directed: true, description: 'Slack is how long a task can slip without delaying the project. Zero slack means critical.', hint: 'latest − earliest − duration', run: slack },
    maxFlow: { id: 'maxFlow', label: 'max flow', short: 'max flow', group: 'flow', directed: true, endpoints: true, description: 'Edmonds–Karp: repeatedly push flow along the shortest augmenting path until none remains.', hint: 'augmenting paths · edmonds-karp', run: maxFlow },
    residual: { id: 'residual', label: 'residual graph', short: 'residual', group: 'flow', directed: true, endpoints: true, description: 'Each arc keeps a forward residual (capacity − flow) and a backward residual (the flow that can be cancelled).', hint: 'capacity − flow · forward and back', run: residual },
    minCut: { id: 'minCut', label: 'min cut', short: 'min cut', group: 'flow', directed: true, endpoints: true, description: 'Flood the residual from the source; the reachable side and its crossing arcs form the minimum s-t cut.', hint: 'reachable side · crossing arcs', run: minCut },
    maxFlowMinCut: { id: 'maxFlowMinCut', label: 'max-flow min-cut', short: 'flow = cut', group: 'flow', directed: true, endpoints: true, description: 'The maximum flow equals the minimum cut capacity — the theorem, seen at once.', hint: 'flow = cut', run: maxFlowMinCut },
    matching: { id: 'matching', label: 'bipartite matching', short: 'matching', group: 'matching', description: 'A matching becomes a flow of value k through the two sides of a bipartite graph.', hint: 'matching through flows', run: bipartiteMatching },
    minCost: { id: 'minCost', label: 'min-cost flow', short: 'min-cost', group: 'cost', directed: true, endpoints: true, description: 'Unit capacities, cost = weight: push flow along the cheapest path each time.', hint: 'cheapest augmenting path', run: minCostFlow },
  };

  var GROUPS = [
    { id: 'schedule', label: 'schedule' },
    { id: 'flow', label: 'flow' },
    { id: 'matching', label: 'matching' },
    { id: 'cost', label: 'cost' },
  ];

  /* ---------------- step -> overlay ---------------- */

  function overlay(step) {
    if (!step) return null;
    return { nodes: step.nodes || {}, edges: step.edges || {}, dim: !!step.dim, ambient: !!step.ambient };
  }

  Lab.networks = {
    PROCESSES: PROCESSES,
    GROUPS: GROUPS,
    overlay: overlay,
    run: function (id, g, start, end) {
      var def = PROCESSES[id];
      if (!def) return [];
      return def.run(g, start, end);
    },
  };
})();