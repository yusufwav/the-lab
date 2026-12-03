/*
 * Lab traversal — pure step generators for the MAPV101 graph processes.
 *
 * Every generator returns an ordered list of immutable steps. A step is a
 * complete description of the algorithm's state at one moment, so the view can
 * be scrubbed forwards and backwards without re-running anything:
 *
 *   {
 *     type:     'init' | 'visit' | 'discover' | 'settle' | 'relax' |
 *               'consider' | 'accept' | 'reject' | 'backtrack' | 'augment' |
 *               'colour' | 'cycle' | 'done',
 *     node:     id of the vertex the step is about,
 *     from:     parent vertex id (when the step came from one),
 *     edge:     edge id the step is about,
 *     frontier: ids waiting (queue order, or stack top-last),
 *     visited:  ids already settled / discovered / touched,
 *     order:    ids in the order they were visited,
 *     dist:     { id: distance } for weighted search,
 *     treeEdges:     ids of the search-tree edges accepted so far,
 *     rejectedEdges: ids of edges the algorithm turned down,
 *     pathEdges:     ids of the final route, only on the last step,
 *     pathVertices:  ids of the final route,
 *     flow:     { edgeId: flow } for the flow search,
 *     colors:   { id: 0 | 1 } for the two-colouring,
 *     note:     one short line describing what just happened,
 *   }
 *
 * Nothing here touches the DOM. js/lab/experiments/traversal.js turns steps
 * into an overlay; the graph editor draws it.
 *
 * Weights are only read by the weighted searches. Breadth first, depth first,
 * topological sort and the two-colouring walk the plain adjacency, so a weight
 * of 9 is exactly as far away as a weight of 1.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  var G = Lab.graph;

  function label(g, id) {
    var v = g.vertex(id);
    return v ? v.label : '?';
  }

  function base(type, extra) {
    return Object.assign({
      type: type,
      node: null,
      from: null,
      edge: null,
      frontier: [],
      visited: [],
      order: [],
      dist: null,
      treeEdges: [],
      rejectedEdges: [],
      pathEdges: null,
      pathVertices: null,
      flow: null,
      colors: null,
      conflict: false,
      warn: null,
      note: '',
    }, extra || {});
  }

  function plural(g, order) {
    return order.length + (order.length === 1 ? ' vertex' : ' vertices');
  }

  /* ---------------- breadth first ---------------- */

  function bfs(g, start) {
    var steps = [];
    if (!g.vertex(start)) return steps;
    var adj = G.adjacency(g);
    var seen = new Set([start]);
    var queue = [start];
    var order = [];
    var treeEdges = [];

    function push(type, extra) {
      steps.push(base(type, Object.assign({
        frontier: queue.slice(),
        visited: Array.from(seen),
        order: order.slice(),
        treeEdges: treeEdges.slice(),
      }, extra || {})));
    }

    push('init', { node: start, note: 'start at ' + label(g, start) });

    while (queue.length) {
      var id = queue.shift();
      order.push(id);
      push('visit', { node: id, note: 'visit ' + label(g, id) });

      var next = (adj.get(id) || []).slice();
      for (var i = 0; i < next.length; i++) {
        var n = next[i];
        if (seen.has(n)) continue;
        seen.add(n);
        var edge = g.edgeBetween(id, n);
        if (edge) treeEdges.push(edge.id);
        queue.push(n);
        push('discover', {
          node: n,
          from: id,
          edge: edge ? edge.id : null,
          note: 'discover ' + label(g, n) + ' from ' + label(g, id),
        });
      }
    }

    push('done', { note: 'visited ' + plural(g, order) });
    return steps;
  }

  /* ---------------- depth first ----------------
   * The stack holds frames, not bare ids: a vertex can be pushed more than
   * once, and only the frame that actually pops it unseen may claim its edge
   * as a tree edge. Pushing bare ids and marking every edge at push time is
   * what produces a "tree" with a cycle in it. */

  function dfs(g, start) {
    var steps = [];
    if (!g.vertex(start)) return steps;
    var adj = G.adjacency(g);
    var seen = new Set();
    var stack = [{ id: start, from: null, edge: null }];
    var order = [];
    var treeEdges = [];

    function push(type, extra) {
      steps.push(base(type, Object.assign({
        frontier: stack.map(function (f) { return f.id; }),
        visited: Array.from(seen),
        order: order.slice(),
        treeEdges: treeEdges.slice(),
      }, extra || {})));
    }

    push('init', { node: start, note: 'push ' + label(g, start) });

    while (stack.length) {
      var frame = stack.pop();

      if (seen.has(frame.id)) {
        /* a stale frame: the vertex was reached another way first */
        if (frame.edge) {
          push('reject', {
            node: frame.id,
            from: frame.from,
            edge: frame.edge,
            rejectedEdges: [frame.edge],
            note: label(g, frame.id) + ' already reached',
          });
        }
        continue;
      }

      seen.add(frame.id);
      order.push(frame.id);
      if (frame.edge && treeEdges.indexOf(frame.edge) < 0) treeEdges.push(frame.edge);
      push('visit', {
        node: frame.id,
        from: frame.from,
        edge: frame.edge,
        note: 'visit ' + label(g, frame.id),
      });

      var next = (adj.get(frame.id) || []).slice().reverse();
      for (var i = 0; i < next.length; i++) {
        var n = next[i];
        if (seen.has(n)) continue;
        var edge = g.edgeBetween(frame.id, n);
        stack.push({ id: n, from: frame.id, edge: edge ? edge.id : null });
        push('discover', {
          node: n,
          from: frame.id,
          edge: edge ? edge.id : null,
          note: 'push ' + label(g, n) + ' from ' + label(g, frame.id),
        });
      }
    }

    push('done', { note: 'visited ' + plural(g, order) });
    return steps;
  }

  /* ---------------- dijkstra ---------------- */

  function dijkstra(g, start, target) {
    var steps = [];
    if (!g.vertex(start)) return steps;
    var adj = G.adjacency(g);
    var dist = new Map();
    var prev = new Map();
    var settled = new Set();
    var order = [];

    g.vertices.forEach(function (v) { dist.set(v.id, Infinity); });
    dist.set(start, 0);

    function frontier() {
      return g.vertices
        .filter(function (v) { return !settled.has(v.id) && dist.get(v.id) < Infinity; })
        .map(function (v) { return v.id; })
        .sort(function (a, b) { return dist.get(a) - dist.get(b) || a.localeCompare(b); });
    }

    /* the shortest-path tree is exactly the predecessor map, so it never holds
       more than n-1 edges no matter how many relaxations happened */
    function treeFromPrev() {
      var out = [];
      prev.forEach(function (parent, id) {
        var e = g.edgeBetween(parent, id);
        if (e && out.indexOf(e.id) < 0) out.push(e.id);
      });
      return out;
    }

    function push(type, extra) {
      steps.push(base(type, Object.assign({
        frontier: frontier(),
        visited: Array.from(settled),
        order: order.slice(),
        dist: Object.fromEntries(dist),
        treeEdges: treeFromPrev(),
      }, extra || {})));
    }

    push('init', { node: start, note: 'settle ' + label(g, start) + ' at distance 0' });

    while (settled.size < g.order) {
      var current = null;
      var best = Infinity;
      g.vertices.forEach(function (v) {
        if (settled.has(v.id)) return;
        var d = dist.get(v.id);
        if (d < best) { best = d; current = v.id; }
      });
      if (!current || best === Infinity) break;

      settled.add(current);
      order.push(current);
      push('settle', { node: current, note: 'settle ' + label(g, current) + ' at ' + best });

      var next = adj.get(current) || [];
      for (var i = 0; i < next.length; i++) {
        var n = next[i];
        if (settled.has(n)) continue;
        var edge = g.edgeBetween(current, n);
        var weight = edge ? edge.weight : 1;
        var candidate = best + weight;
        if (candidate < dist.get(n)) {
          dist.set(n, candidate);
          prev.set(n, current);
          push('relax', {
            node: n,
            from: current,
            edge: edge ? edge.id : null,
            note: 'lower ' + label(g, n) + ' to ' + candidate + ' via ' + label(g, current),
          });
        }
      }
    }

    /* the route ends where the user asked, or at the furthest reachable vertex */
    var end = g.vertex(target) ? target : null;
    if (!end || dist.get(end) === Infinity) {
      end = null;
      var far = -1;
      dist.forEach(function (d, id) {
        if (d !== Infinity && d > far) { far = d; end = id; }
      });
    }

    var pathEdges = [];
    var pathVertices = [];
    if (end) {
      var cursor = end;
      var guard = 0;
      pathVertices.push(cursor);
      while (prev.has(cursor) && guard++ < g.order + 1) {
        var parent = prev.get(cursor);
        var e = g.edgeBetween(parent, cursor);
        if (e) pathEdges.unshift(e.id);
        cursor = parent;
        pathVertices.unshift(cursor);
      }
    }

    var summary = end
      ? (g.vertex(target) && end === target
        ? 'route ' + label(g, start) + ' → ' + label(g, end) + ' · distance ' + dist.get(end)
        : 'furthest ' + label(g, end) + ' at distance ' + dist.get(end))
      : 'no reachable vertex';

    var last = steps[steps.length - 1];
    if (last) {
      last.pathEdges = pathEdges;
      last.pathVertices = pathVertices;
      last.note = summary;
    }
    /* append rather than overwrite: the last settle must stay visible */
    steps.push(base('done', {
      pathEdges: pathEdges,
      pathVertices: pathVertices,
      node: end,
      dist: Object.fromEntries(dist),
      visited: Array.from(settled),
      order: order.slice(),
      note: summary,
    }));
    return steps;
  }

  /* ---------------- prim (minimum spanning tree) ---------------- */

  function prim(g, start) {
    var steps = [];
    if (!g.vertex(start)) return steps;
    var inTree = new Set([start]);
    var treeEdges = [];
    var order = [start];
    var total = 0;

    function push(type, extra) {
      steps.push(base(type, Object.assign({
        visited: Array.from(inTree),
        order: order.slice(),
        treeEdges: treeEdges.slice(),
      }, extra || {})));
    }

    push('init', { node: start, note: 'grow the tree from ' + label(g, start) });

    while (inTree.size < g.order) {
      var best = null;
      var bestWeight = Infinity;
      g.edges.forEach(function (e) {
        var u = inTree.has(e.u);
        var v = inTree.has(e.v);
        if (u === v) return;
        if (e.weight < bestWeight || (e.weight === bestWeight && best && e.id < best.id)) {
          bestWeight = e.weight;
          best = e;
        }
      });
      if (!best) break;

      var next = inTree.has(best.u) ? best.v : best.u;
      push('consider', {
        edge: best.id,
        note: 'cheapest crossing edge ' + label(g, best.u) + '—' + label(g, best.v) + ' · ' + bestWeight,
      });

      inTree.add(next);
      treeEdges.push(best.id);
      order.push(next);
      total += bestWeight;
      push('accept', {
        node: next,
        edge: best.id,
        note: 'add ' + label(g, next) + ' · weight ' + total,
      });
    }

    var last = steps[steps.length - 1];
    var summary = inTree.size === g.order
      ? 'spanning tree · weight ' + total
      : 'forest · ' + (g.order - inTree.size) + ' unreachable';
    if (last) last.note = summary;
    steps.push(base('done', {
      visited: Array.from(inTree),
      order: order.slice(),
      treeEdges: treeEdges.slice(),
      note: summary,
    }));
    return steps;
  }

  /* ---------------- kruskal (minimum spanning tree) ---------------- */

  function kruskal(g, start) {
    var steps = [];
    if (!g.order) return steps;
    var parent = new Map();
    var rank = new Map();
    g.vertices.forEach(function (v) { parent.set(v.id, v.id); rank.set(v.id, 0); });

    function find(id) {
      var root = id;
      while (parent.get(root) !== root) root = parent.get(root);
      while (parent.get(id) !== root) { var next = parent.get(id); parent.set(id, root); id = next; }
      return root;
    }

    function union(a, b) {
      var ra = find(a);
      var rb = find(b);
      if (ra === rb) return false;
      if (rank.get(ra) < rank.get(rb)) { parent.set(ra, rb); }
      else if (rank.get(ra) > rank.get(rb)) { parent.set(rb, ra); }
      else { parent.set(rb, ra); rank.set(ra, rank.get(ra) + 1); }
      return true;
    }

    var order = (g.edges.slice()).sort(function (a, b) {
      return a.weight - b.weight || a.id.localeCompare(b.id);
    });
    var treeEdges = [];
    var rejected = [];
    var touched = new Set();
    var total = 0;

    function push(type, extra) {
      steps.push(base(type, Object.assign({
        visited: Array.from(touched),
        treeEdges: treeEdges.slice(),
        rejectedEdges: rejected.slice(),
      }, extra || {})));
    }

    push('init', { note: 'consider edges from cheapest (' + (order.length ? order[0].weight : 0) + ')' });

    for (var i = 0; i < order.length; i++) {
      var e = order[i];
      touched.add(e.u);
      touched.add(e.v);
      var joins = find(e.u) !== find(e.v);
      push('consider', {
        edge: e.id,
        note: 'edge ' + label(g, e.u) + '—' + label(g, e.v) + ' · ' + e.weight,
      });

      if (joins) {
        union(e.u, e.v);
        treeEdges.push(e.id);
        total += e.weight;
        push('accept', { edge: e.id, note: 'accept · weight ' + total });
      } else {
        rejected.push(e.id);
        push('reject', {
          edge: e.id,
          rejectedEdges: rejected.slice(),
          note: 'reject · would make a cycle',
        });
      }
      if (treeEdges.length === g.order - 1) break;
    }

    var last = steps[steps.length - 1];
    var summary = treeEdges.length === g.order - 1
      ? 'spanning tree · weight ' + total
      : 'forest · ' + treeEdges.length + ' of ' + (g.order - 1) + ' edges';
    if (last) last.note = summary;
    steps.push(base('done', {
      visited: Array.from(touched),
      treeEdges: treeEdges.slice(),
      rejectedEdges: rejected.slice(),
      note: summary,
    }));
    return steps;
  }

  /* ---------------- eulerian (hierholzer) ---------------- */

  function eulerian(g, start) {
    var steps = [];
    if (!g.order) return steps;
    var deg = G.degrees(g);
    var odd = g.vertices.filter(function (v) { return deg.get(v.id) % 2 === 1; }).map(function (v) { return v.id; });
    var connected = G.isConnected(g);

    if (!connected || odd.length > 2) {
      steps.push(base('done', {
        note: !connected ? 'not connected · no eulerian walk' : odd.length + ' odd vertices · no eulerian walk',
      }));
      return steps;
    }

    var begin = start;
    if (odd.length === 2 && odd.indexOf(start) < 0) {
      begin = odd[0];
    }
    if (!g.vertex(begin)) begin = g.vertices[0].id;

    /* hierholzer: consume edges, then reverse the vertex walk */
    var adj = new Map();
    g.vertices.forEach(function (v) { adj.set(v.id, []); });
    g.edges.forEach(function (e) {
      if (adj.has(e.u)) adj.get(e.u).push({ to: e.v, id: e.id });
      if (adj.has(e.v)) adj.get(e.v).push({ to: e.u, id: e.id });
    });

    var used = new Set();
    var stack = [begin];
    var walk = [];
    while (stack.length) {
      var id = stack[stack.length - 1];
      var next = (adj.get(id) || []).find(function (e) { return !used.has(e.id); });
      if (next) {
        used.add(next.id);
        stack.push(next.to);
      } else {
        walk.push(stack.pop());
      }
    }
    walk.reverse();

    var pathEdges = G.pathEdges(g, walk);
    var ordered = pathEdges.length === g.size ? pathEdges : [];

    steps.push(base('init', {
      node: begin,
      note: odd.length === 2 ? 'trail must start at an odd vertex · ' + label(g, begin) : 'circuit from ' + label(g, begin),
    }));

    /* reveal the walk one edge at a time */
    var cursor = begin;
    var revealed = [];
    for (var i = 0; i < ordered.length; i++) {
      var edge = g.edge(ordered[i]);
      if (!edge) continue;
      revealed.push(edge.id);
      cursor = edge.u === cursor ? edge.v : edge.u;
      steps.push(base('visit', {
        node: cursor,
        edge: edge.id,
        pathEdges: revealed.slice(),
        pathVertices: walk.slice(0, revealed.length + 1),
        note: 'traverse ' + label(g, edge.u) + '—' + label(g, edge.v),
      }));
    }

    var last = steps[steps.length - 1];
    if (last) {
      last.pathEdges = ordered;
      last.pathVertices = walk;
      last.note = ordered.length === g.size
        ? (odd.length === 2 ? 'eulerian trail' : 'eulerian circuit') + ' · ' + g.size + ' edges'
        : 'no eulerian walk';
    }
    steps.push(base('done', {
      node: walk.length ? walk[walk.length - 1] : begin,
      pathEdges: ordered,
      pathVertices: walk,
      note: ordered.length === g.size
        ? (odd.length === 2 ? 'eulerian trail' : 'eulerian circuit') + ' · ' + g.size + ' edges'
        : 'no eulerian walk',
    }));
    return steps;
  }

  /* ---------------- hamiltonian (backtracking) ---------------- */

  function hamiltonian(g, start) {
    var steps = [];
    if (!g.order) return steps;
    var limit = 14;
    var maxSteps = 220000;
    if (g.order > limit) {
      steps.push(base('done', { note: 'exact search is capped at ' + limit + ' vertices' }));
      return steps;
    }

    var adj = G.adjacency(g);
    var deg = G.degrees(g);
    var path = [];
    var seen = new Set();
    var steps_ = 0;
    var aborted = false;
    var found = null;

    function push(type, extra) {
      steps.push(base(type, Object.assign({
        visited: Array.from(seen),
        order: path.slice(),
        pathVertices: path.slice(),
        pathEdges: G.pathEdges(g, path),
      }, extra || {})));
    }

    function dfs(id) {
      if (++steps_ > maxSteps) { aborted = true; return false; }
      path.push(id);
      seen.add(id);
      push('visit', { node: id, note: 'extend to ' + label(g, id) });

      if (path.length === g.order) {
        if ((adj.get(id) || []).indexOf(start) >= 0) {
          found = path.concat([start]);
          return true;
        }
        push('backtrack', { node: id, note: 'dead end at ' + label(g, id) });
        path.pop();
        seen.delete(id);
        return false;
      }

      var next = (adj.get(id) || [])
        .filter(function (n) { return !seen.has(n); })
        .sort(function (a, b) { return deg.get(a) - deg.get(b); });

      for (var i = 0; i < next.length; i++) {
        if (dfs(next[i])) return true;
        if (aborted) break;
      }
      if (path.length > 1) {
        push('backtrack', { node: id, note: 'back out of ' + label(g, id) });
      }
      path.pop();
      seen.delete(id);
      return false;
    }

    var begin = g.vertex(start) ? start : g.vertices[0].id;
    push('init', { node: begin, note: 'search from ' + label(g, begin) });

    if (deg.get(begin) < 2 && g.order > 2) {
      steps.push(base('done', { note: label(g, begin) + ' has degree below two' }));
      return steps;
    }

    var ok = dfs(begin);
    var last = steps[steps.length - 1];
    var summary;
    var finalVertices = null;
    var finalEdges = null;
    var finalNode = begin;
    if (ok && found) {
      finalVertices = found;
      finalEdges = G.pathEdges(g, found);
      finalNode = found[found.length - 2] || begin;
      summary = 'hamiltonian cycle · ' + g.order + ' vertices';
    } else {
      summary = aborted ? 'search capped' : 'no hamiltonian cycle';
    }
    if (last) last.note = summary;
    steps.push(base('done', {
      node: finalNode,
      visited: ok && found ? Array.from(seen) : Array.from(seen),
      order: path.slice(),
      pathVertices: finalVertices,
      pathEdges: finalEdges,
      note: summary,
    }));
    return steps;
  }

  /* ---------------- topological sort (kahn) ---------------- */

  function topological(g, start) {
    var steps = [];
    if (!g.order) return steps;
    if (!g.hasDirection()) {
      steps.push(base('done', { note: 'needs directed edges · load the dag preset' }));
      return steps;
    }

    var indeg = new Map();
    g.vertices.forEach(function (v) { indeg.set(v.id, 0); });
    g.edges.forEach(function (e) {
      if (e.dir === 'uv' && indeg.has(e.v)) indeg.set(e.v, indeg.get(e.v) + 1);
    });

    var ready = g.vertices.filter(function (v) { return indeg.get(v.id) === 0; }).map(function (v) { return v.id; });
    var order = [];
    var treeEdges = [];

    function push(type, extra) {
      steps.push(base(type, Object.assign({
        frontier: ready.slice(),
        visited: order.slice(),
        order: order.slice(),
        treeEdges: treeEdges.slice(),
      }, extra || {})));
    }

    push('init', { note: 'start with in-degree 0 · ' + ready.length + ' ready' });

    while (ready.length) {
      var id = ready.shift();
      order.push(id);
      push('visit', { node: id, note: 'emit ' + label(g, id) });

      g.edges.forEach(function (e) {
        if (e.dir !== 'uv' || e.u !== id) return;
        treeEdges.push(e.id);
        indeg.set(e.v, indeg.get(e.v) - 1);
        if (indeg.get(e.v) === 0) {
          ready.push(e.v);
          push('discover', { node: e.v, edge: e.id, note: label(g, e.v) + ' is now ready' });
        }
      });
      ready.sort();
    }

    var last = steps[steps.length - 1];
    var summary;
    var finalOrder = order.slice();
    if (order.length === g.order) {
      summary = 'topological order · ' + order.map(function (v) { return label(g, v); }).join(' ');
    } else {
      summary = 'cycle · ' + (g.order - order.length) + ' vertices never became ready';
    }
    if (last) last.note = summary;
    steps.push(base('done', {
      visited: finalOrder,
      order: finalOrder,
      treeEdges: treeEdges.slice(),
      frontier: [],
      note: summary,
    }));
    return steps;
  }

  /* ---------------- critical path (dag longest path) ---------------- */

  function critical(g, start, target) {
    var steps = [];
    if (!g.order) return steps;
    if (!g.hasDirection()) {
      steps.push(base('done', { note: 'needs directed edges · load the dag preset' }));
      return steps;
    }

    var indeg = new Map();
    g.vertices.forEach(function (v) { indeg.set(v.id, 0); });
    g.edges.forEach(function (e) {
      if (e.dir === 'uv' && indeg.has(e.v)) indeg.set(e.v, indeg.get(e.v) + 1);
    });

    var earliest = new Map();
    var prev = new Map();
    g.vertices.forEach(function (v) { earliest.set(v.id, 0); prev.set(v.id, null); });

    var ready = g.vertices.filter(function (v) { return indeg.get(v.id) === 0; }).map(function (v) { return v.id; }).sort();
    var order = [];
    var treeEdges = [];

    function push(type, extra) {
      steps.push(base(type, Object.assign({
        frontier: ready.slice(),
        visited: order.slice(),
        order: order.slice(),
        dist: Object.fromEntries(earliest),
        treeEdges: treeEdges.slice(),
      }, extra || {})));
    }

    push('init', { note: 'earliest finish · durations are the weights' });

    while (ready.length) {
      var id = ready.shift();
      order.push(id);
      push('settle', { node: id, note: 'finish ' + label(g, id) + ' at ' + earliest.get(id) });

      g.edges.forEach(function (e) {
        if (e.dir !== 'uv' || e.u !== id) return;
        treeEdges.push(e.id);
        var candidate = earliest.get(id) + e.weight;
        if (candidate > earliest.get(e.v)) {
          earliest.set(e.v, candidate);
          prev.set(e.v, id);
          push('relax', {
            node: e.v,
            from: id,
            edge: e.id,
            note: 'push ' + label(g, e.v) + ' to ' + candidate,
          });
        }
        indeg.set(e.v, indeg.get(e.v) - 1);
        if (indeg.get(e.v) === 0) {
          ready.push(e.v);
          ready.sort();
          push('discover', { node: e.v, edge: e.id, note: label(g, e.v) + ' is now ready' });
        }
      });
    }

    if (order.length !== g.order) {
      steps.push(base('done', {
        visited: order.slice(),
        order: order.slice(),
        dist: Object.fromEntries(earliest),
        treeEdges: treeEdges.slice(),
        frontier: [],
        note: 'cycle · critical path undefined',
      }));
      return steps;
    }

    var end = g.vertex(target) ? target : null;
    var far = -1;
    earliest.forEach(function (d, v) { if (d > far) { far = d; end = v; } });
    if (g.vertex(target) && earliest.get(target) != null && earliest.get(target) > 0) {
      end = target;
      far = earliest.get(target);
    }
    var pathVertices = [];
    var cursor = end;
    var guard = 0;
    while (cursor != null && guard++ < g.order + 1) {
      pathVertices.unshift(cursor);
      cursor = prev.get(cursor);
    }
    var pathEdges = G.pathEdges(g, pathVertices);
    var summary = 'critical path · ' + far + ' · ' + pathVertices.map(function (v) { return label(g, v); }).join(' → ');
    steps.push(base('done', {
      node: end,
      visited: order.slice(),
      order: order.slice(),
      dist: Object.fromEntries(earliest),
      treeEdges: treeEdges.slice(),
      pathVertices: pathVertices,
      pathEdges: pathEdges,
      frontier: [],
      note: summary,
    }));
    return steps;
  }

  /* ---------------- max flow (edmonds-karp) ---------------- */

  function maxflow(g, start, target) {
    var steps = [];
    if (!g.order) return steps;
    if (!g.hasDirection()) {
      steps.push(base('done', { note: 'needs directed edges · load the flow preset' }));
      return steps;
    }

    var source = g.vertex(start) ? start : g.vertices[0].id;
    var sink = g.vertex(target) && target !== source ? target : g.vertices[g.vertices.length - 1].id;
    if (source === sink && g.order > 1) {
      sink = g.vertices[g.vertices.length - 2].id;
    }

    /* residual capacity per directed pair; an undirected edge is capacity both ways */
    var cap = new Map();
    var original = new Map();
    function key(a, b) { return a + '>' + b; }
    g.edges.forEach(function (e) {
      var c = e.weight;
      original.set(e.id, c);
      cap.set(key(e.u, e.v), (cap.get(key(e.u, e.v)) || 0) + c);
      if (!e.dir) cap.set(key(e.v, e.u), (cap.get(key(e.v, e.u)) || 0) + c);
    });

    var flow = new Map();
    var total = 0;

    function bfsPath() {
      var prev = new Map([[source, null]]);
      var queue = [source];
      while (queue.length) {
        var id = queue.shift();
        if (id === sink) break;
        g.vertices.forEach(function (v) {
          if (prev.has(v.id)) return;
          var c = cap.get(key(id, v.id)) || 0;
          if (c > 0) { prev.set(v.id, id); queue.push(v.id); }
        });
      }
      if (!prev.has(sink)) return null;
      var path = [];
      var cursor = sink;
      while (cursor != null) { path.unshift(cursor); cursor = prev.get(cursor); }
      return path;
    }

    function flowMap() {
      var out = {};
      g.edges.forEach(function (e) {
        var f = (cap.get(key(e.u, e.v)) != null ? original.get(e.id) - cap.get(key(e.u, e.v)) : 0);
        if (f !== 0) out[e.id] = f;
      });
      return out;
    }

    steps.push(base('init', {
      node: source,
      note: 'source ' + label(g, source) + ' → sink ' + label(g, sink),
    }));

    var guard = 0;
    while (guard++ < 200) {
      var path = bfsPath();
      if (!path) break;

      var bottleneck = Infinity;
      var bottleneckEdge = null;
      for (var i = 1; i < path.length; i++) {
        var a = path[i - 1];
        var b = path[i];
        var c = cap.get(key(a, b)) || 0;
        if (c < bottleneck) { bottleneck = c; bottleneckEdge = g.edgeBetween(a, b); }
      }
      if (bottleneck === Infinity || bottleneck <= 0) break;

      for (var j = 1; j < path.length; j++) {
        var u = path[j - 1];
        var v = path[j];
        cap.set(key(u, v), (cap.get(key(u, v)) || 0) - bottleneck);
        cap.set(key(v, u), (cap.get(key(v, u)) || 0) + bottleneck);
      }
      total += bottleneck;

      var pathEdges = G.pathEdges(g, path);
      steps.push(base('augment', {
        node: sink,
        edge: bottleneckEdge ? bottleneckEdge.id : null,
        pathEdges: pathEdges,
        pathVertices: path,
        flow: flowMap(),
        note: 'push ' + bottleneck + ' along ' + path.map(function (v) { return label(g, v); }).join(' → '),
      }));
    }

    steps.push(base('done', {
      node: sink,
      flow: flowMap(),
      note: 'max flow ' + total + ' · no augmenting path remains',
    }));
    return steps;
  }

  /* ---------------- bipartite two-colouring ---------------- */

  function bipartite(g, start) {
    var steps = [];
    if (!g.vertex(start)) return steps;
    var adj = G.adjacency(g);
    var colors = new Map([[start, 0]]);
    var queue = [start];
    var order = [];

    function push(type, extra) {
      steps.push(base(type, Object.assign({
        frontier: queue.slice(),
        visited: Array.from(colors.keys()),
        order: order.slice(),
        colors: Object.fromEntries(colors),
      }, extra || {})));
    }

    push('init', { node: start, note: 'colour ' + label(g, start) + ' with 0' });

    while (queue.length) {
      var id = queue.shift();
      order.push(id);
      var next = adj.get(id) || [];
      for (var i = 0; i < next.length; i++) {
        var n = next[i];
        if (!colors.has(n)) {
          colors.set(n, 1 - colors.get(id));
          queue.push(n);
          push('colour', {
            node: n,
            from: id,
            edge: (g.edgeBetween(id, n) || {}).id || null,
            note: 'colour ' + label(g, n) + ' with ' + colors.get(n),
          });
        } else if (colors.get(n) === colors.get(id)) {
          var clash = g.edgeBetween(id, n);
          /* show the check that fails before the verdict: the edge is drawn as
             the connection being made, the far vertex takes a third colour, and
             only on the next step does the whole graph go red */
          steps.push(base('conflict-check', {
            node: n,
            from: id,
            edge: clash ? clash.id : null,
            colors: Object.fromEntries(colors),
            warn: n,
            note: 'check ' + label(g, id) + '—' + label(g, n) + ' · both are colour ' + colors.get(id),
          }));
          steps.push(base('done', {
            node: n,
            edge: clash ? clash.id : null,
            colors: Object.fromEntries(colors),
            conflict: true,
            note: 'not bipartite · ' + label(g, id) + '—' + label(g, n) + ' sits inside one class',
          }));
          return steps;
        }
      }
    }

    var a = Array.from(colors.values()).filter(function (c) { return c === 0; }).length;
    steps.push(base('done', {
      node: start,
      colors: Object.fromEntries(colors),
      visited: Array.from(colors.keys()),
      order: order.slice(),
      frontier: [],
      note: 'bipartite · ' + a + ' + ' + (colors.size - a) + ' across two sets',
    }));
    return steps;
  }

  /* ---------------- level numbering / eccentricity ---------------- */

  function levels(g, start, target) {
    var steps = [];
    if (!g.vertex(start)) return steps;
    var adj = G.adjacency(g);
    var dist = new Map([[start, 0]]);
    var queue = [start];
    var order = [];

    function push(type, extra) {
      steps.push(base(type, Object.assign({
        frontier: queue.slice(),
        visited: Array.from(dist.keys()),
        order: order.slice(),
        dist: Object.fromEntries(dist),
      }, extra || {})));
    }

    push('init', { node: start, note: 'number levels from ' + label(g, start) });

    while (queue.length) {
      var id = queue.shift();
      order.push(id);
      var next = adj.get(id) || [];
      for (var i = 0; i < next.length; i++) {
        var n = next[i];
        if (dist.has(n)) continue;
        dist.set(n, dist.get(id) + 1);
        queue.push(n);
        push('discover', {
          node: n,
          from: id,
          edge: (g.edgeBetween(id, n) || {}).id || null,
          note: label(g, n) + ' is level ' + dist.get(n),
        });
      }
    }

    var far = 0;
    var end = start;
    dist.forEach(function (d, v) { if (d > far) { far = d; end = v; } });
    if (g.vertex(target) && dist.has(target)) end = target;

    var last = steps[steps.length - 1];
    var summary = end === target && g.vertex(target)
      ? 'level ' + dist.get(end) + ' · ' + label(g, start) + ' → ' + label(g, end)
      : 'eccentricity ' + far + ' · furthest ' + label(g, end);
    if (last) last.note = summary;
    steps.push(base('done', {
      node: end,
      pathVertices: [end],
      visited: Array.from(dist.keys()),
      order: order.slice(),
      dist: Object.fromEntries(dist),
      note: summary,
    }));
    return steps;
  }

  /* ---------------- chromatic colouring ----------------
   * The method must agree with the chromatic-number property, so it runs the
   * exact solver from graph.js (the same one the property uses) and then
   * reveals that colouring one vertex at a time. The greedy pass is only the
   * solver's upper bound; when the search is capped the result is reported as
   * a bound rather than as the chromatic number. */

  function chromatic(g, start) {
    var steps = [];
    if (!g.order) return steps;
    var solved = G.chromatic(g);
    var colors = new Map();
    var k = 0;
    var order = g.vertices.slice().sort(function (a, b) {
      var byColor = solved.colours.get(a.id) - solved.colours.get(b.id);
      if (byColor !== 0) return byColor;
      return a.label.localeCompare(b.label);
    });

    function push(type, extra) {
      steps.push(base(type, Object.assign({
        visited: Array.from(colors.keys()),
        order: order.map(function (v) { return v.id; }),
        colors: Object.fromEntries(colors),
      }, extra || {})));
    }

    push('init', { note: 'find a proper colouring · ' + solved.k + (solved.exact ? ' is optimal' : '*') });

    order.forEach(function (v) {
      var c = solved.colours.get(v.id);
      colors.set(v.id, c);
      if (c + 1 > k) k = c + 1;
      push('colour', {
        node: v.id,
        note: 'colour ' + v.label + ' with ' + c,
      });
    });

    var summary = k + ' colour' + (k === 1 ? '' : 's') + ' · ' +
      (solved.exact ? 'optimal' : 'greedy upper bound (search capped)');
    steps.push(base('done', {
      node: order.length ? order[order.length - 1].id : null,
      colors: Object.fromEntries(colors),
      visited: Array.from(colors.keys()),
      order: order.map(function (v) { return v.id; }),
      note: summary,
    }));
    return steps;
  }

  /* ---------------- registry ---------------- */

  var ALGORITHMS = {
    bfs: { id: 'bfs', label: 'breadth first', short: 'bfs', group: 'search', run: bfs, hint: 'queue · level by level' },
    dfs: { id: 'dfs', label: 'depth first', short: 'dfs', group: 'search', run: dfs, hint: 'stack · dive before climb' },
    topological: { id: 'topological', label: 'topological', short: 'topological', group: 'search', run: topological, hint: 'directed · in-degree zero first' },
    dijkstra: { id: 'dijkstra', label: 'dijkstra', short: 'dijkstra', group: 'routes', run: dijkstra, weighted: true, endpoints: true, hint: 'weights · settle the nearest' },
    critical: { id: 'critical', label: 'critical path', short: 'critical path', group: 'routes', run: critical, weighted: true, endpoints: true, hint: 'directed · longest path through the dag' },
    levels: { id: 'levels', label: 'levels · eccentricity', short: 'levels', group: 'routes', run: levels, endpoints: true, hint: 'level numbers · the furthest vertex' },
    prim: { id: 'prim', label: 'prim', short: 'prim', group: 'trees', run: prim, weighted: true, hint: 'grow a tree · cheapest crossing edge' },
    kruskal: { id: 'kruskal', label: 'kruskal', short: 'kruskal', group: 'trees', run: kruskal, weighted: true, hint: 'cheapest edge first · skip cycles' },
    eulerian: { id: 'eulerian', label: 'eulerian', short: 'eulerian', group: 'circuits', run: eulerian, hint: 'every edge once · hierholzer' },
    hamiltonian: { id: 'hamiltonian', label: 'hamiltonian', short: 'hamiltonian', group: 'circuits', run: hamiltonian, hint: 'every vertex once · backtracking' },
    maxflow: { id: 'maxflow', label: 'max flow', short: 'max flow', group: 'flows', run: maxflow, weighted: true, endpoints: true, hint: 'directed · augmenting paths' },
    bipartite: { id: 'bipartite', label: 'bipartite', short: 'bipartite', group: 'colouring', run: bipartite, hint: 'two colours · one conflict rule' },
    chromatic: { id: 'chromatic', label: 'chromatic', short: 'chromatic', group: 'colouring', run: chromatic, hint: 'colour with the fewest colours' },
  };

  var GROUPS = [
    { id: 'search', label: 'search' },
    { id: 'routes', label: 'routes' },
    { id: 'trees', label: 'trees' },
    { id: 'circuits', label: 'circuits' },
    { id: 'flows', label: 'flows' },
    { id: 'colouring', label: 'colouring' },
  ];

  /* ---------------- step -> overlay ----------------
   * The single mapping from a step to what the editor draws. The toolbox and
   * the eye-candy preview both use it, so the picture can never drift from the
   * mathematics. */
  function overlay(step, options) {
    if (!step) return null;
    var opts = options || {};
    var badges = opts.badges !== false;
    var graph = opts.graph || null;
    var nodes = {};
    var edges = {};

    /* a conflict is total: every vertex and every link goes red */
    if (step.conflict) {
      if (graph) {
        graph.vertices.forEach(function (v) { nodes[v.id] = { tone: 'conflict' }; });
        graph.edges.forEach(function (e) { edges[e.id] = { tone: 'skip' }; });
      } else {
        Object.keys(step.colors || {}).forEach(function (id) { nodes[id] = { tone: 'conflict' }; });
        if (step.edge) edges[step.edge] = { tone: 'skip' };
      }
      return { nodes: nodes, edges: edges, dim: false, ambient: false };
    }

    if (step.pathEdges && step.pathEdges.length) {
      (step.pathVertices || []).forEach(function (id) { nodes[id] = { tone: 'path' }; });
      step.pathEdges.forEach(function (id) { edges[id] = { tone: 'path', draw: 1 }; });
      if (step.node) nodes[step.node] = { tone: 'target' };
      return { nodes: nodes, edges: edges, dim: true, ambient: false };
    }

    (step.visited || []).forEach(function (id) { nodes[id] = { tone: 'visited' }; });
    (step.frontier || []).forEach(function (id) { nodes[id] = { tone: 'frontier' }; });

    /* precedence: rejected beats tree beats candidate */
    if (step.edge && step.type !== 'reject') {
      edges[step.edge] = {
        tone: (step.type === 'consider' || step.type === 'conflict-check') ? 'candidate' : 'tree',
        draw: 1,
      };
    }
    (step.treeEdges || []).forEach(function (id) { edges[id] = { tone: 'tree', draw: 1 }; });
    (step.rejectedEdges || []).forEach(function (id) { edges[id] = { tone: 'skip' }; });

    /* a weighted search keeps a tentative distance on every unsettled vertex,
       so those are the frontier, whether or not a queue holds them */
    if (step.dist) {
      Object.keys(step.dist).forEach(function (id) {
        if (step.dist[id] !== Infinity && !(step.visited || []).some(function (v) { return v === id; })) {
          nodes[id] = { tone: 'frontier' };
        }
      });
    }

    if (step.colors) {
      Object.keys(step.colors).forEach(function (id) {
        nodes[id] = { tone: 'class', classIndex: step.colors[id] };
      });
    }

    if (step.node && step.type !== 'done') nodes[step.node] = { tone: 'current' };

    /* the vertex the failing check lands on takes a third colour, and it wins
       over the generic current highlight */
    if (step.warn) nodes[step.warn] = { tone: 'warn' };

    if (badges) {
      Object.keys(nodes).forEach(function (id) {
        var badge = '';
        if (step.dist) {
          var d = step.dist[id];
          badge = d === undefined || d === Infinity ? '∞' : String(d);
        } else if (step.colors) {
          badge = String(step.colors[id]);
        } else if (step.order && step.order.length) {
          var at = step.order.indexOf(id);
          if (at >= 0) badge = String(at + 1);
        }
        if (badge) nodes[id].badge = badge;
      });
      if (step.flow) {
        Object.keys(step.flow).forEach(function (id) {
          if (edges[id]) edges[id].badge = String(step.flow[id]);
        });
      }
    }

    return { nodes: nodes, edges: edges, dim: true, ambient: false };
  }

  Lab.traversal = {
    ALGORITHMS: ALGORITHMS,
    GROUPS: GROUPS,
    bfs: bfs,
    dfs: dfs,
    dijkstra: dijkstra,
    prim: prim,
    kruskal: kruskal,
    eulerian: eulerian,
    hamiltonian: hamiltonian,
    topological: topological,
    critical: critical,
    maxflow: maxflow,
    bipartite: bipartite,
    chromatic: chromatic,
    levels: levels,
    overlay: overlay,
    label: label,
  };
})();