/*
 * Graph properties — the graph-theory property pack for the Lab registry.
 *
 * Every definition is a plain object consumed by js/lab/registry.js:
 *   { id, label, group, hint, evaluate(graph) -> {status, value, detail, witness} }
 *
 * The witness is what the canvas draws when a property is focused:
 *   { vertices: [id], edges: [id] }
 *
 * This file knows about graphs. The registry does not. Swap this pack for a
 * numerical-methods pack and the panel keeps working.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  var G = Lab.graph;
  var S = (Lab.registry && Lab.registry.STATUS) || { PASS: 'pass', FAIL: 'fail', INFO: 'info', NA: 'na' };

  function unique(list) {
    return Array.from(new Set(list || []));
  }

  function witness(vertices, edges) {
    var v = unique(vertices);
    var e = unique(edges);
    if (!v.length && !e.length) return null;
    return { vertices: v, edges: e };
  }

  function allWitness(g) {
    return witness(g.vertices.map(function (v) { return v.id; }), g.edges.map(function (e) { return e.id; }));
  }

  function disconnectedWitness(g) {
    var comps = G.components(g);
    if (comps.count <= 1) return null;
    var groups = comps.groups.slice().sort(function (a, b) { return b.ids.length - a.ids.length; });
    var rest = groups.slice(1);
    var vertices = [];
    var edges = [];
    rest.forEach(function (group) {
      vertices = vertices.concat(group.ids);
      edges = edges.concat(group.edges);
    });
    return witness(vertices, edges);
  }

  function pathOrder(g) {
    if (!G.isPath(g)) return null;
    if (g.order === 1) return [g.vertices[0].id];
    var deg = G.degrees(g);
    var start = g.vertices.find(function (v) { return deg.get(v.id) === 1; });
    if (!start) return null;
    var order = [start.id];
    var previous = null;
    var current = start.id;
    while (order.length < g.order) {
      var next = g.neighbors(current).find(function (n) { return n !== previous; });
      if (!next) break;
      order.push(next);
      previous = current;
      current = next;
    }
    return order.length === g.order ? order : null;
  }

  function oddVertices(g) {
    var deg = G.degrees(g);
    return g.vertices.filter(function (v) { return deg.get(v.id) % 2 === 1; }).map(function (v) { return v.id; });
  }

  function lowDegree(g, threshold) {
    var deg = G.degrees(g);
    return g.vertices.filter(function (v) { return deg.get(v.id) < threshold; }).map(function (v) { return v.id; });
  }

  var defs = [
    {
      id: 'order',
      label: 'vertices',
      group: 'size',
      hint: 'the order of the graph: how many vertices it has',
      evaluate: function (g) {
        return { status: S.INFO, value: g.order, detail: '|V|' };
      },
    },
    {
      id: 'size',
      label: 'edges',
      group: 'size',
      hint: 'the size of the graph: how many edges it has',
      evaluate: function (g) {
        return { status: S.INFO, value: g.size, detail: '|E|' };
      },
    },
    {
      id: 'density',
      label: 'density',
      group: 'size',
      hint: 'edges present as a fraction of the possible edges',
      evaluate: function (g) {
        if (g.order < 2) return { status: S.NA, value: '—', detail: 'needs at least two vertices' };
        var d = G.density(g);
        return { status: S.INFO, value: Math.round(d * 100) + '%', detail: d.toFixed(3) };
      },
    },
    {
      id: 'connected',
      label: 'connected',
      group: 'structure',
      hint: 'is there a walk between every pair of vertices?',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        var comps = G.components(g);
        if (comps.count === 1) return { status: S.PASS, value: 'yes', detail: 'one component' };
        return {
          status: S.FAIL,
          value: 'no',
          detail: comps.count + ' components',
          witness: disconnectedWitness(g),
        };
      },
    },
    {
      id: 'components',
      label: 'components',
      group: 'structure',
      hint: 'the number of connected pieces',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        var comps = G.components(g);
        var colours = {};
        comps.groups.forEach(function (group, index) {
          group.ids.forEach(function (id) { colours[id] = index; });
        });
        return { status: S.INFO, value: comps.count, meta: { colours: colours } };
      },
    },
    {
      id: 'tree',
      label: 'tree',
      group: 'structure',
      hint: 'connected with exactly n − 1 edges',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        if (G.isTree(g)) return { status: S.PASS, value: 'yes', witness: allWitness(g) };
        var cycle = G.findCycle(g);
        if (cycle) {
          return { status: S.FAIL, value: 'no', detail: 'contains a cycle', witness: witness(cycle.vertices, cycle.edges) };
        }
        return { status: S.FAIL, value: 'no', detail: 'disconnected', witness: disconnectedWitness(g) };
      },
    },
    {
      id: 'forest',
      label: 'forest',
      group: 'structure',
      hint: 'contains no cycle',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        var cycle = G.findCycle(g);
        if (!cycle) return { status: S.PASS, value: 'yes', witness: allWitness(g) };
        return { status: S.FAIL, value: 'no', detail: 'cycle found', witness: witness(cycle.vertices, cycle.edges) };
      },
    },
    {
      id: 'path',
      label: 'path graph',
      group: 'structure',
      hint: 'connected, acyclic, and every degree is at most two',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        if (G.isPath(g)) {
          var order = pathOrder(g);
          return {
            status: S.PASS,
            value: 'yes',
            witness: order ? witness(order, G.pathEdges(g, order)) : allWitness(g),
          };
        }
        var deg = G.degrees(g);
        var branch = g.vertices.filter(function (v) { return deg.get(v.id) > 2; }).map(function (v) { return v.id; });
        if (branch.length) {
          return { status: S.FAIL, value: 'no', detail: 'a vertex has degree above two', witness: witness(branch, []) };
        }
        var cycle = G.findCycle(g);
        if (cycle) {
          return { status: S.FAIL, value: 'no', detail: 'contains a cycle', witness: witness(cycle.vertices, cycle.edges) };
        }
        return { status: S.FAIL, value: 'no', detail: 'disconnected', witness: disconnectedWitness(g) };
      },
    },
    {
      id: 'cycle',
      label: 'contains cycle',
      group: 'structure',
      hint: 'does the graph contain a cycle?',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        var cycle = G.findCycle(g);
        if (cycle) {
          return { status: S.PASS, value: 'yes', detail: 'cycle length ' + cycle.edges.length, witness: witness(cycle.vertices, cycle.edges) };
        }
        return { status: S.FAIL, value: 'no', detail: 'acyclic' };
      },
    },
    {
      id: 'bipartite',
      label: 'bipartite',
      group: 'structure',
      hint: 'can the vertices be split into two independent sets?',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        var b = G.bipartite(g);
        if (b.ok) {
          var colours = {};
          b.colors.forEach(function (side, id) { colours[id] = side; });
          return { status: S.PASS, value: 'yes', detail: '2-colourable', meta: { colours: colours } };
        }
        return {
          status: S.FAIL,
          value: 'no',
          detail: 'odd cycle found',
          meta: { conflict: true },
          witness: b.oddCycle ? witness(b.oddCycle.vertices, b.oddCycle.edges) : null,
        };
      },
    },
    {
      id: 'complete',
      label: 'complete',
      group: 'structure',
      hint: 'every pair of distinct vertices is adjacent',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        if (G.isComplete(g)) return { status: S.PASS, value: 'yes', witness: allWitness(g) };
        var deg = G.degrees(g);
        var short = g.vertices.filter(function (v) { return deg.get(v.id) < g.order - 1; }).map(function (v) { return v.id; });
        return {
          status: S.FAIL,
          value: 'no',
          detail: (g.order * (g.order - 1) / 2 - g.size) + ' edges missing',
          witness: witness(short, []),
        };
      },
    },
    {
      id: 'regular',
      label: 'regular',
      group: 'structure',
      hint: 'every vertex has the same degree',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        var deg = G.degrees(g);
        var counts = new Map();
        deg.forEach(function (d) { counts.set(d, (counts.get(d) || 0) + 1); });
        var mode = 0;
        var best = -1;
        counts.forEach(function (count, d) {
          if (count > best) { best = count; mode = d; }
        });
        var off = g.vertices.filter(function (v) { return deg.get(v.id) !== mode; }).map(function (v) { return v.id; });
        var range = G.degreeRange(g);
        if (!off.length) return { status: S.PASS, value: 'yes', detail: mode + '-regular', witness: allWitness(g) };
        return {
          status: S.FAIL,
          value: 'no',
          detail: 'degrees ' + range.min + '–' + range.max,
          witness: witness(off, []),
        };
      },
    },
    {
      id: 'isolated',
      label: 'isolated vertices',
      group: 'structure',
      hint: 'vertices with no incident edge',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        var deg = G.degrees(g);
        var ids = g.vertices.filter(function (v) { return deg.get(v.id) === 0; }).map(function (v) { return v.id; });
        return { status: S.INFO, value: ids.length, witness: witness(ids, []) };
      },
    },
    {
      id: 'girth',
      label: 'girth',
      group: 'structure',
      hint: 'the length of the shortest cycle',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        var c = G.girth(g);
        if (!c) return { status: S.INFO, value: '∞', detail: 'acyclic' };
        return { status: S.INFO, value: c.length, detail: 'shortest cycle', witness: witness(c.vertices, c.edges) };
      },
    },
    {
      id: 'diameter',
      label: 'diameter',
      group: 'structure',
      hint: 'the longest shortest-path distance between two vertices',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        var d = G.diameter(g);
        if (!d.connected) {
          return { status: S.FAIL, value: '∞', detail: 'graph is disconnected', witness: disconnectedWitness(g) };
        }
        return {
          status: S.INFO,
          value: d.value,
          detail: 'longest shortest path',
          witness: d.path ? witness(d.path, G.pathEdges(g, d.path)) : null,
        };
      },
    },
    {
      id: 'euler-circuit',
      label: 'eulerian circuit',
      group: 'eulerian',
      hint: 'a closed walk that uses every edge exactly once',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        var e = G.euler(g);
        if (e.circuit && e.walk) {
          return {
            status: S.PASS,
            value: 'yes',
            detail: 'all degrees even',
            witness: witness(e.walk.vertices, e.walk.edges),
          };
        }
        var odd = oddVertices(g);
        return {
          status: S.FAIL,
          value: 'no',
          detail: odd.length ? odd.length + ' odd-degree vertices' : 'graph is disconnected',
          witness: odd.length ? witness(odd, []) : disconnectedWitness(g),
        };
      },
    },
    {
      id: 'euler-trail',
      label: 'eulerian trail',
      group: 'eulerian',
      hint: 'a walk that uses every edge exactly once',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        var e = G.euler(g);
        if (e.trail && e.walk) {
          return {
            status: S.PASS,
            value: 'yes',
            detail: e.odd.length ? 'two odd endpoints' : 'closed trail',
            witness: witness(e.walk.vertices, e.walk.edges),
          };
        }
        var odd = oddVertices(g);
        return {
          status: S.FAIL,
          value: 'no',
          detail: odd.length > 2 ? odd.length + ' odd-degree vertices' : 'graph is disconnected',
          witness: odd.length > 2 ? witness(odd, []) : disconnectedWitness(g),
        };
      },
    },
    {
      id: 'odd-vertices',
      label: 'odd-degree vertices',
      group: 'eulerian',
      hint: 'an eulerian trail exists only when there are zero or two',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        var odd = oddVertices(g);
        return { status: S.INFO, value: odd.length, witness: witness(odd, []) };
      },
    },
    {
      id: 'hamiltonian-path',
      label: 'hamiltonian path',
      group: 'hamiltonian',
      hint: 'a path that visits every vertex exactly once',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        var h = G.hamiltonianPath(g);
        if (h.skipped) {
          return { status: S.INFO, value: 'skipped', detail: 'exact search is capped at 14 vertices' };
        }
        if (h.path) {
          return { status: S.PASS, value: 'yes', detail: h.path.length + ' vertices', witness: witness(h.path, h.edges) };
        }
        var degrees = G.degrees(g);
        var isolated = g.vertices.filter(function (v) { return degrees.get(v.id) === 0; }).map(function (v) { return v.id; });
        var leaves = g.vertices.filter(function (v) { return degrees.get(v.id) === 1; }).map(function (v) { return v.id; });
        return {
          status: S.FAIL,
          value: 'no',
          detail: isolated.length ? 'an isolated vertex cannot be visited' : leaves.length > 2 ? 'too many degree-one vertices' : 'no spanning path found',
          witness: isolated.length ? witness(isolated, []) : leaves.length > 2 ? witness(leaves, []) : null,
        };
      },
    },
    {
      id: 'hamiltonian-cycle',
      label: 'hamiltonian cycle',
      group: 'hamiltonian',
      hint: 'a cycle that visits every vertex exactly once',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        if (g.order < 3) return { status: S.NA, value: 'n < 3' };
        var h = G.hamiltonianCycle(g);
        if (h.skipped) {
          return { status: S.INFO, value: 'skipped', detail: 'exact search is capped at 14 vertices' };
        }
        if (h.cycle) {
          return { status: S.PASS, value: 'yes', detail: h.cycle.length - 1 + ' vertices', witness: witness(h.cycle, h.edges) };
        }
        var low = lowDegree(g, 2);
        return {
          status: S.FAIL,
          value: 'no',
          detail: low.length ? 'a vertex has degree below two' : 'no spanning cycle found',
          witness: low.length ? witness(low, []) : null,
        };
      },
    },
    {
      id: 'chromatic',
      label: 'chromatic number',
      group: 'colouring',
      hint: 'the fewest colours needed for a proper vertex colouring',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        var c = G.chromatic(g);
        var colours = {};
        c.colours.forEach(function (k, id) { colours[id] = k; });
        return {
          status: S.INFO,
          value: c.k + (c.exact ? '' : '*'),
          detail: c.exact ? 'exact' : 'greedy upper bound (search capped)',
          meta: { colours: colours, exact: c.exact, k: c.k },
        };
      },
    },
    {
      id: 'degree-sequence',
      label: 'degree sequence',
      group: 'degree',
      hint: 'vertex degrees in non-increasing order',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        return { status: S.INFO, value: g.degreeSequence().join(' ') };
      },
    },
    {
      id: 'degree-range',
      label: 'degree range',
      group: 'degree',
      hint: 'minimum and maximum degree, with the average',
      evaluate: function (g) {
        if (!g.order) return { status: S.NA, value: '—' };
        var r = G.degreeRange(g);
        return { status: S.INFO, value: r.min + '–' + r.max, detail: 'average ' + r.avg.toFixed(2) };
      },
    },
  ];

  Lab.graphProperties = {
    defs: defs,
    all: function () { return defs.slice(); },
  };
})();
