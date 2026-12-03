/*
 * Lab graph — a small, pure graph model plus algorithms.
 *
 * No DOM, no canvas, no experiment state. The algorithms lab can reuse this
 * unchanged; the graph builder is only one possible client.
 *
 * Coordinates are normalised (0..1) so the model survives canvas resizes.
 */
(function () {
  'use strict';

  const Lab = (window.Lab = window.Lab || {});
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let vseq = 0;
  let eseq = 0;

  function labelAt(index) {
    let n = index;
    let out = '';
    do {
      out = LETTERS[n % 26] + out;
      n = Math.floor(n / 26) - 1;
    } while (n >= 0);
    return out;
  }

  function idNumber(id) {
    const m = /(\d+)$/.exec(id || '');
    return m ? parseInt(m[1], 10) : 0;
  }

  function clamp01(v) {
    return Math.max(0.035, Math.min(0.965, v));
  }

  class Graph {
    constructor(data) {
      this.vertices = [];
      this.edges = [];
      this._v = new Map();
      this._e = new Map();
      if (data) this.load(data);
    }

    get order() { return this.vertices.length; }
    get size() { return this.edges.length; }

    vertex(id) { return this._v.get(id) || null; }
    edge(id) { return this._e.get(id) || null; }

    nextLabel() {
      const used = new Set(this.vertices.map((v) => v.label));
      let i = 0;
      while (used.has(labelAt(i))) i++;
      return labelAt(i);
    }

    addVertex(x, y, label) {
      const id = 'v' + (++vseq);
      let name = (label || '').trim();
      if (!name || this.vertices.some((v) => v.label === name)) name = this.nextLabel();
      const vertex = { id: id, label: name.slice(0, 4), x: clamp01(x), y: clamp01(y) };
      this.vertices.push(vertex);
      this._v.set(id, vertex);
      return vertex;
    }

    removeVertex(id) {
      const vertex = this._v.get(id);
      if (!vertex) return null;
      this.edges.filter((e) => e.u === id || e.v === id).forEach((e) => this.removeEdge(e.id));
      this.vertices = this.vertices.filter((v) => v.id !== id);
      this._v.delete(id);
      return vertex;
    }

    moveVertex(id, x, y) {
      const vertex = this._v.get(id);
      if (!vertex) return null;
      vertex.x = clamp01(x);
      vertex.y = clamp01(y);
      return vertex;
    }

    setLabel(id, label) {
      const vertex = this._v.get(id);
      if (!vertex) return false;
      const name = String(label || '').trim().slice(0, 4);
      if (!name) return false;
      if (this.vertices.some((v) => v.id !== id && v.label.toLowerCase() === name.toLowerCase())) return false;
      vertex.label = name;
      return true;
    }

    edgeBetween(u, v) {
      return this.edges.find((e) => (e.u === u && e.v === v) || (e.u === v && e.v === u)) || null;
    }

    addEdge(u, v, weight, dir) {
      if (!this._v.has(u) || !this._v.has(v) || u === v) return null;
      if (this.edgeBetween(u, v)) return null;
      const edge = {
        id: 'e' + (++eseq),
        u: u,
        v: v,
        weight: Math.max(1, Math.min(99, Math.round(weight || 1))),
        /* null = undirected; 'uv' = directed from u to v. Directed edges are
           what the topological, critical-path and flow searches need. Reversing
           a directed edge swaps its endpoints and sets rev, so 'uv' always
           means "from the stored u to the stored v". */
        dir: dir === 'uv' ? 'uv' : null,
        rev: false,
      };
      this.edges.push(edge);
      this._e.set(edge.id, edge);
      return edge;
    }

    /* change an edge's direction: 'forward' (u to v), 'reverse' (v to u) or 'none' */
    setDirection(id, dir) {
      const edge = this._e.get(id);
      if (!edge) return null;
      /* idempotent on the rev flag, so forward always restores the stored
         orientation and reverse always flips it, no matter the history */
      if (dir === 'reverse') {
        if (!edge.rev) {
          const swap = edge.u;
          edge.u = edge.v;
          edge.v = swap;
          edge.rev = true;
        }
        edge.dir = 'uv';
      } else if (dir === 'forward') {
        if (edge.rev) {
          const swap = edge.u;
          edge.u = edge.v;
          edge.v = swap;
          edge.rev = false;
        }
        edge.dir = 'uv';
      } else {
        edge.dir = null;
        edge.rev = false;
      }
      return edge;
    }

    hasDirection() {
      return this.edges.some((e) => e.dir === 'uv');
    }

    removeEdge(id) {
      const edge = this._e.get(id);
      if (!edge) return null;
      this.edges = this.edges.filter((e) => e.id !== id);
      this._e.delete(id);
      return edge;
    }

    setWeight(id, weight) {
      const edge = this._e.get(id);
      if (!edge) return null;
      edge.weight = Math.max(1, Math.min(99, Math.round(weight)));
      return edge;
    }

    neighbors(id) {
      const out = [];
      this.edges.forEach((e) => {
        if (e.u === id) out.push(e.v);
        else if (e.v === id) out.push(e.u);
      });
      return out;
    }

    degree(id) {
      return this.neighbors(id).length;
    }

    degreeSequence() {
      return this.vertices.map((v) => this.degree(v.id)).sort((a, b) => b - a);
    }

    matrix() {
      const ids = this.vertices.map((v) => v.id);
      const index = new Map(ids.map((id, i) => [id, i]));
      const cells = ids.map(() => ids.map(() => 0));
      this.edges.forEach((e) => {
        const i = index.get(e.u);
        const j = index.get(e.v);
        if (i == null || j == null) return;
        cells[i][j] = e.weight;
        cells[j][i] = e.weight;
      });
      return { ids: ids, labels: this.vertices.map((v) => v.label), cells: cells };
    }

    toJSON() {
      return {
        vertices: this.vertices.map((v) => ({ id: v.id, label: v.label, x: v.x, y: v.y })),
        edges: this.edges.map((e) => ({ id: e.id, u: e.u, v: e.v, weight: e.weight, dir: e.dir, rev: e.rev })),
      };
    }

    load(data) {
      this.vertices = [];
      this.edges = [];
      this._v = new Map();
      this._e = new Map();
      const source = data || {};
      (source.vertices || []).forEach((v) => {
        if (!v || !v.id) return;
        const vertex = {
          id: String(v.id),
          label: String(v.label || this.nextLabel()).slice(0, 4),
          x: clamp01(Number(v.x)),
          y: clamp01(Number(v.y)),
        };
        this.vertices.push(vertex);
        this._v.set(vertex.id, vertex);
      });
      (source.edges || []).forEach((e) => {
        if (!e || !e.id || !this._v.has(e.u) || !this._v.has(e.v) || e.u === e.v) return;
        if (this.edgeBetween(e.u, e.v)) return;
        const edge = {
          id: String(e.id),
          u: String(e.u),
          v: String(e.v),
          weight: Math.max(1, Math.min(99, Math.round(Number(e.weight) || 1))),
          dir: e.dir === 'uv' ? 'uv' : null,
          rev: e.rev === true,
        };
        this.edges.push(edge);
        this._e.set(edge.id, edge);
      });
      vseq = Math.max(vseq, ...this.vertices.map((v) => idNumber(v.id)));
      eseq = Math.max(eseq, ...this.edges.map((e) => idNumber(e.id)));
      return this;
    }

    clone() {
      return new Graph(this.toJSON());
    }
  }

  /* ---------------- algorithms ---------------- */

  function adjacency(g, directed) {
    const map = new Map(g.vertices.map((v) => [v.id, []]));
    g.edges.forEach((e) => {
      if (!map.has(e.u)) return;
      if (!directed || e.dir === 'uv') {
        if (map.has(e.v)) map.get(e.u).push(e.v);
      }
      if (!directed || !e.dir) {
        if (map.has(e.v)) map.get(e.v).push(e.u);
      }
    });
    return map;
  }

  function degrees(g) {
    const map = new Map();
    g.vertices.forEach((v) => map.set(v.id, 0));
    g.edges.forEach((e) => {
      if (map.has(e.u)) map.set(e.u, map.get(e.u) + 1);
      if (map.has(e.v)) map.set(e.v, map.get(e.v) + 1);
    });
    return map;
  }

  function edgesWithin(g, ids) {
    const set = new Set(ids);
    return g.edges.filter((e) => set.has(e.u) && set.has(e.v)).map((e) => e.id);
  }

  function components(g) {
    const adj = adjacency(g);
    const seen = new Set();
    const groups = [];
    g.vertices.forEach((start) => {
      if (seen.has(start.id)) return;
      const ids = [];
      const queue = [start.id];
      seen.add(start.id);
      while (queue.length) {
        const id = queue.shift();
        ids.push(id);
        (adj.get(id) || []).forEach((n) => {
          if (!seen.has(n)) { seen.add(n); queue.push(n); }
        });
      }
      groups.push({ ids: ids, edges: edgesWithin(g, ids) });
    });
    return { count: groups.length, groups: groups };
  }

  function isConnected(g) {
    if (!g.order) return false;
    return components(g).count === 1;
  }

  function pathEdges(g, vertices) {
    const out = [];
    for (let i = 1; i < vertices.length; i++) {
      const e = g.edgeBetween(vertices[i - 1], vertices[i]);
      if (e) out.push(e.id);
    }
    return out;
  }

  function bipartite(g) {
    const adj = adjacency(g);
    const colors = new Map();
    const parent = new Map();
    const depth = new Map();
    let conflict = null;

    g.vertices.forEach((start) => {
      if (colors.has(start.id)) return;
      colors.set(start.id, 0);
      parent.set(start.id, null);
      depth.set(start.id, 0);
      const queue = [start.id];
      while (queue.length && !conflict) {
        const id = queue.shift();
        (adj.get(id) || []).forEach((n) => {
          if (!colors.has(n)) {
            colors.set(n, 1 - colors.get(id));
            parent.set(n, id);
            depth.set(n, depth.get(id) + 1);
            queue.push(n);
          } else if (colors.get(n) === colors.get(id)) {
            conflict = { u: id, v: n };
          }
        });
      }
    });

    let oddCycle = null;
    if (conflict) {
      const u = conflict.u;
      const v = conflict.v;
      const up = [];
      const vp = [];
      let a = u;
      let b = v;
      while (a != null) { up.push(a); a = parent.get(a); }
      while (b != null) { vp.push(b); b = parent.get(b); }
      const setA = new Map(up.map((id, i) => [id, i]));
      let join = null;
      let best = Infinity;
      vp.forEach((id) => {
        if (setA.has(id) && setA.get(id) < best) { best = setA.get(id); join = id; }
      });
      const left = [];
      a = u;
      while (a !== join) { left.push(a); a = parent.get(a); }
      left.push(join);
      const right = [];
      b = v;
      while (b !== join) { right.push(b); b = parent.get(b); }
      const cycle = left.concat(right.reverse());
      oddCycle = { vertices: cycle, edges: pathEdges(g, cycle).concat(g.edgeBetween(u, v) ? [g.edgeBetween(u, v).id] : []) };
    }

    return { ok: !conflict, colors: colors, conflict: conflict, oddCycle: oddCycle };
  }

  function findCycle(g) {
    const adj = adjacency(g);
    const state = new Map();
    const parent = new Map();
    let found = null;

    function walk(start) {
      const stack = [{ id: start, i: 0 }];
      state.set(start, 1);
      parent.set(start, null);
      while (stack.length && !found) {
        const frame = stack[stack.length - 1];
        const neighbors = adj.get(frame.id) || [];
        if (frame.i >= neighbors.length) {
          state.set(frame.id, 2);
          stack.pop();
          continue;
        }
        const next = neighbors[frame.i++];
        if (!state.has(next)) {
          state.set(next, 1);
          parent.set(next, frame.id);
          stack.push({ id: next, i: 0 });
        } else if (state.get(next) === 1 && next !== parent.get(frame.id)) {
          const cycle = [next];
          let cursor = frame.id;
          while (cursor != null && cursor !== next) {
            cycle.push(cursor);
            cursor = parent.get(cursor);
          }
          cycle.push(next);
          cycle.reverse();
          found = { vertices: cycle, edges: pathEdges(g, cycle) };
        }
      }
    }

    g.vertices.forEach((v) => {
      if (!state.has(v.id) && !found) walk(v.id);
    });
    return found;
  }

  function girth(g) {
    let best = null;
    g.edges.forEach((edge) => {
      const adj = adjacency(g);
      adj.set(edge.u, (adj.get(edge.u) || []).filter((n) => n !== edge.v));
      adj.set(edge.v, (adj.get(edge.v) || []).filter((n) => n !== edge.u));
      const parent = new Map([[edge.u, null]]);
      const queue = [edge.u];
      let found = null;
      while (queue.length && !found) {
        const id = queue.shift();
        for (const next of adj.get(id) || []) {
          if (!parent.has(next)) {
            parent.set(next, id);
            queue.push(next);
          }
          if (next === edge.v) {
            const path = [];
            let cursor = id;
            while (cursor != null) { path.push(cursor); cursor = parent.get(cursor); }
            path.reverse();
            path.push(edge.v);
            found = { vertices: path, edges: pathEdges(g, path).concat(edge.id) };
            break;
          }
        }
      }
      if (found && (!best || found.edges.length < best.edges.length)) best = found;
    });
    return best ? { length: best.edges.length, vertices: best.vertices, edges: best.edges } : null;
  }

  function isTree(g) {
    return g.order > 0 && isConnected(g) && g.size === g.order - 1;
  }

  function isForest(g) {
    return !findCycle(g);
  }

  function isPath(g) {
    if (!g.order) return false;
    if (g.order === 1) return true;
    if (!isConnected(g) || g.size !== g.order - 1) return false;
    const deg = degrees(g);
    return Array.from(deg.values()).every((d) => d <= 2);
  }

  function isComplete(g) {
    if (!g.order) return false;
    return g.size === (g.order * (g.order - 1)) / 2;
  }

  function isRegular(g) {
    if (!g.order) return false;
    const seq = g.degreeSequence();
    return seq.every((d) => d === seq[0]);
  }

  function hierholzer(g, start) {
    const adj = new Map();
    g.vertices.forEach((v) => adj.set(v.id, []));
    g.edges.forEach((e) => {
      if (adj.has(e.u)) adj.get(e.u).push({ to: e.v, id: e.id });
      if (adj.has(e.v)) adj.get(e.v).push({ to: e.u, id: e.id });
    });
    const used = new Set();
    const stack = [start];
    const vertices = [];
    const edges = [];
    while (stack.length) {
      const id = stack[stack.length - 1];
      const next = (adj.get(id) || []).find((e) => !used.has(e.id));
      if (next) {
        used.add(next.id);
        edges.push(next.id);
        stack.push(next.to);
      } else {
        vertices.push(stack.pop());
      }
    }
    vertices.reverse();
    // Hierholzer gives edges in traversal order; rebuild them from the vertex walk
    // so the sequence is guaranteed to line up with the drawing.
    const orderedEdges = pathEdges(g, vertices);
    return { vertices: vertices, edges: orderedEdges.length === g.size ? orderedEdges : edges.reverse() };
  }

  function euler(g) {
    const empty = { circuit: false, trail: false, odd: [], walk: null };
    if (!g.order) return empty;
    const deg = degrees(g);
    const odd = g.vertices.filter((v) => deg.get(v.id) % 2 === 1).map((v) => v.id);
    const connected = isConnected(g);
    const circuit = connected && odd.length === 0;
    const trail = connected && (odd.length === 0 || odd.length === 2);
    let walk = null;
    if (trail) {
      const start = odd.length ? odd[0] : g.vertices[0].id;
      walk = hierholzer(g, start);
    }
    return { circuit: circuit, trail: trail, odd: odd, walk: walk };
  }

  function hamiltonianPath(g, options) {
    const limit = (options && options.limit) || 14;
    const maxSteps = (options && options.maxSteps) || 220000;
    if (!g.order) return { path: null, skipped: false };
    if (g.order > limit) return { path: null, skipped: true };
    const adj = adjacency(g);
    const deg = degrees(g);
    const path = [];
    const seen = new Set();
    let steps = 0;
    let aborted = false;

    function dfs(id) {
      if (++steps > maxSteps) { aborted = true; return false; }
      path.push(id);
      seen.add(id);
      if (path.length === g.order) return true;
      const next = (adj.get(id) || [])
        .filter((n) => !seen.has(n))
        .sort((a, b) => deg.get(a) - deg.get(b));
      for (const n of next) {
        if (dfs(n)) return true;
        if (aborted) break;
      }
      path.pop();
      seen.delete(id);
      return false;
    }

    const starts = g.vertices.slice().sort((a, b) => deg.get(a.id) - deg.get(b.id));
    for (const start of starts) {
      if (g.order > 1 && deg.get(start.id) < 1) continue;
      if (dfs(start.id)) return { path: path.slice(), edges: pathEdges(g, path), skipped: false };
      if (aborted) break;
    }
    return { path: null, edges: [], skipped: aborted };
  }

  function hamiltonianCycle(g, options) {
    const limit = (options && options.limit) || 14;
    const maxSteps = (options && options.maxSteps) || 260000;
    if (g.order < 3) return { cycle: null, skipped: false };
    if (g.order > limit) return { cycle: null, skipped: true };
    const adj = adjacency(g);
    const deg = degrees(g);
    const start = g.vertices.slice().sort((a, b) => deg.get(a.id) - deg.get(b.id))[0].id;
    if (deg.get(start) < 2) return { cycle: null, skipped: false };
    const path = [start];
    const seen = new Set([start]);
    let steps = 0;
    let aborted = false;

    function dfs(id) {
      if (++steps > maxSteps) { aborted = true; return false; }
      if (path.length === g.order) {
        if ((adj.get(id) || []).includes(start)) {
          const closed = path.concat([start]);
          return { vertices: closed, edges: pathEdges(g, closed) };
        }
        return false;
      }
      const next = (adj.get(id) || [])
        .filter((n) => !seen.has(n))
        .sort((a, b) => deg.get(a) - deg.get(b));
      for (const n of next) {
        path.push(n);
        seen.add(n);
        const done = dfs(n);
        if (done) return done;
        seen.delete(n);
        path.pop();
        if (aborted) break;
      }
      return false;
    }

    const found = dfs(start);
    if (found && found.vertices) return { cycle: found.vertices, edges: found.edges, skipped: false };
    return { cycle: null, skipped: aborted };
  }

  function greedyColours(g) {
    const adj = adjacency(g);
    const order = g.vertices.slice().sort((a, b) => (adj.get(b.id) || []).length - (adj.get(a.id) || []).length);
    const colours = new Map();
    let used = 0;
    order.forEach((v) => {
      const banned = new Set((adj.get(v.id) || []).map((n) => colours.get(n)).filter((c) => c != null));
      let c = 0;
      while (banned.has(c)) c++;
      colours.set(v.id, c);
      used = Math.max(used, c + 1);
    });
    return { colours: colours, k: used };
  }

  function chromatic(g, options) {
    const limit = (options && options.limit) || 12;
    const maxSteps = (options && options.maxSteps) || 160000;
    if (!g.order) return { k: 0, colours: new Map(), exact: true };
    if (isComplete(g)) {
      const colours = new Map(g.vertices.map((v, i) => [v.id, i]));
      return { k: g.order, colours: colours, exact: true };
    }
    const greedy = greedyColours(g);
    if (g.order > limit) return { k: greedy.k, colours: greedy.colours, exact: false };
    const adj = adjacency(g);
    const ids = g.vertices.map((v) => v.id);
    const colours = new Map();
    let best = greedy.k;
    let bestColours = greedy.colours;
    let steps = 0;
    let aborted = false;

    function dfs(coloured, used) {
      if (++steps > maxSteps) { aborted = true; return; }
      if (used >= best) return;
      if (coloured === ids.length) {
        best = used;
        bestColours = new Map(colours);
        return;
      }
      let pick = null;
      let pickSat = -1;
      let pickDeg = -1;
      ids.forEach((id) => {
        if (colours.has(id)) return;
        const neighbourColours = new Set((adj.get(id) || []).map((n) => colours.get(n)).filter((c) => c != null));
        const sat = neighbourColours.size;
        const deg = (adj.get(id) || []).length;
        if (sat > pickSat || (sat === pickSat && deg > pickDeg)) {
          pick = id;
          pickSat = sat;
          pickDeg = deg;
        }
      });
      if (!pick) return;
      const banned = new Set((adj.get(pick) || []).map((n) => colours.get(n)).filter((c) => c != null));
      for (let c = 0; c < best; c++) {
        if (banned.has(c)) continue;
        colours.set(pick, c);
        dfs(coloured + 1, Math.max(used, c + 1));
        colours.delete(pick);
        if (aborted) return;
      }
    }

    dfs(0, 0);
    if (aborted) return { k: greedy.k, colours: greedy.colours, exact: false };
    return { k: best, colours: bestColours, exact: true };
  }

  function diameter(g) {
    if (!g.order) return { connected: false, value: Infinity, path: null };
    if (!isConnected(g)) return { connected: false, value: Infinity, path: null };
    const adj = adjacency(g);
    let best = { value: -1, path: null };
    g.vertices.forEach((start) => {
      const parent = new Map([[start.id, null]]);
      const dist = new Map([[start.id, 0]]);
      const queue = [start.id];
      while (queue.length) {
        const id = queue.shift();
        for (const next of adj.get(id) || []) {
          if (!dist.has(next)) {
            dist.set(next, dist.get(id) + 1);
            parent.set(next, id);
            queue.push(next);
          }
        }
      }
      dist.forEach((d, id) => {
        if (d > best.value) {
          const path = [];
          let cursor = id;
          while (cursor != null) { path.push(cursor); cursor = parent.get(cursor); }
          best = { value: d, path: path.reverse() };
        }
      });
    });
    return { connected: true, value: best.value, path: best.path };
  }

  function density(g) {
    if (g.order < 2) return 0;
    return (2 * g.size) / (g.order * (g.order - 1));
  }

  function degreeRange(g) {
    if (!g.order) return { min: 0, max: 0, avg: 0 };
    const seq = g.degreeSequence();
    return {
      min: seq[seq.length - 1],
      max: seq[0],
      avg: seq.reduce((a, b) => a + b, 0) / seq.length,
    };
  }

  /* ---------------- presets ---------------- */

  function circlePoint(i, n, radius, cx, cy, offset) {
    const angle = (Math.PI * 2 * i) / n - Math.PI / 2 + (offset || 0);
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  }

  /* deterministic 1..9 weight from a seed and an index, so a preset always
     looks and behaves the same on every run and every reset */
  function seededWeight(seed, index) {
    const x = Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453;
    return 1 + Math.floor((x - Math.floor(x)) * 9);
  }

  function seedOf(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h) / 4294967296;
  }

  function preset(name, options) {
    const opts = options || {};
    const g = new Graph();
    if (name === 'path') {
      const n = 6;
      for (let i = 0; i < n; i++) {
        const p = circlePoint(i, n, 0.36, 0.5, 0.5);
        g.addVertex(p[0], p[1]);
      }
      for (let i = 1; i < n; i++) g.addEdge(g.vertices[i - 1].id, g.vertices[i].id);
    } else if (name === 'cycle') {
      const n = 6;
      for (let i = 0; i < n; i++) {
        const p = circlePoint(i, n, 0.34, 0.5, 0.5);
        g.addVertex(p[0], p[1]);
      }
      for (let i = 0; i < n; i++) g.addEdge(g.vertices[i].id, g.vertices[(i + 1) % n].id);
    } else if (name === 'complete') {
      const n = 5;
      for (let i = 0; i < n; i++) {
        const p = circlePoint(i, n, 0.34, 0.5, 0.5);
        g.addVertex(p[0], p[1]);
      }
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) g.addEdge(g.vertices[i].id, g.vertices[j].id);
      }
    } else if (name === 'bipartite') {
      const left = [0.28, 0.28, 0.28];
      const right = [0.72, 0.72, 0.72];
      [0.25, 0.5, 0.75].forEach((y, i) => g.addVertex(left[i], y));
      [0.25, 0.5, 0.75].forEach((y, i) => g.addVertex(right[i], y));
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) g.addEdge(g.vertices[i].id, g.vertices[j + 3].id);
      }
    } else if (name === 'tree') {
      const spots = [
        [0.5, 0.14], [0.3, 0.42], [0.7, 0.42],
        [0.2, 0.74], [0.4, 0.74], [0.6, 0.74], [0.8, 0.74],
      ];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      g.addEdge(g.vertices[0].id, g.vertices[1].id);
      g.addEdge(g.vertices[0].id, g.vertices[2].id);
      g.addEdge(g.vertices[1].id, g.vertices[3].id);
      g.addEdge(g.vertices[1].id, g.vertices[4].id);
      g.addEdge(g.vertices[2].id, g.vertices[5].id);
      g.addEdge(g.vertices[2].id, g.vertices[6].id);
    } else if (name === 'petersen') {
      const outer = [];
      const inner = [];
      for (let i = 0; i < 5; i++) {
        const p = circlePoint(i, 5, 0.36, 0.5, 0.5);
        outer.push(g.addVertex(p[0], p[1]));
      }
      for (let i = 0; i < 5; i++) {
        const p = circlePoint(i, 5, 0.17, 0.5, 0.5, Math.PI / 5);
        inner.push(g.addVertex(p[0], p[1]));
      }
      for (let i = 0; i < 5; i++) {
        g.addEdge(outer[i].id, outer[(i + 1) % 5].id);
        g.addEdge(outer[i].id, inner[i].id);
        g.addEdge(inner[i].id, inner[(i + 2) % 5].id);
      }
    } else if (name === 'grid') {
      /* the classic breadth-first playground: a 3x3 lattice */
      const n = 3;
      const at = (r, c) => g.vertices[r * n + c].id;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) g.addVertex(0.24 + c * 0.26, 0.24 + r * 0.26);
      }
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (c < n - 1) g.addEdge(at(r, c), at(r, c + 1));
          if (r < n - 1) g.addEdge(at(r, c), at(r + 1, c));
        }
      }
    } else if (name === 'dag') {
      /* a small directed acyclic graph: topological order, critical path */
      const spots = [
        [0.16, 0.2], [0.42, 0.4], [0.16, 0.62],
        [0.68, 0.5], [0.42, 0.8], [0.88, 0.74],
      ];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      const [a, b, c, d, e, f] = g.vertices.map((v) => v.id);
      g.addEdge(a, b, 1, 'uv');
      g.addEdge(a, c, 1, 'uv');
      g.addEdge(b, d, 1, 'uv');
      g.addEdge(c, d, 1, 'uv');
      g.addEdge(c, e, 1, 'uv');
      g.addEdge(d, f, 1, 'uv');
      g.addEdge(e, f, 1, 'uv');
    } else if (name === 'flow') {
      /* a directed flow network: source s, sink t, capacities as weights */
      const spots = [
        [0.1, 0.5], [0.34, 0.26], [0.34, 0.74],
        [0.62, 0.5], [0.9, 0.5],
      ];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      const [s, a, b, c, t] = g.vertices.map((v) => v.id);
      g.addEdge(s, a, 3, 'uv');
      g.addEdge(s, b, 2, 'uv');
      g.addEdge(a, b, 1, 'uv');
      g.addEdge(a, c, 3, 'uv');
      g.addEdge(b, c, 2, 'uv');
      g.addEdge(c, t, 4, 'uv');
    } else if (name === 'cycle10') {
      const n = 10;
      for (let i = 0; i < n; i++) {
        const p = circlePoint(i, n, 0.37, 0.5, 0.5);
        g.addVertex(p[0], p[1]);
      }
      for (let i = 0; i < n; i++) g.addEdge(g.vertices[i].id, g.vertices[(i + 1) % n].id);
    } else if (name === 'complete7') {
      const n = 7;
      for (let i = 0; i < n; i++) {
        const p = circlePoint(i, n, 0.36, 0.5, 0.5);
        g.addVertex(p[0], p[1]);
      }
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) g.addEdge(g.vertices[i].id, g.vertices[j].id);
      }
    } else if (name === 'star') {
      g.addVertex(0.5, 0.5);
      for (let i = 0; i < 8; i++) {
        const p = circlePoint(i, 8, 0.35, 0.5, 0.5);
        g.addVertex(p[0], p[1]);
      }
      for (let i = 1; i < g.vertices.length; i++) g.addEdge(g.vertices[0].id, g.vertices[i].id);
    } else if (name === 'wheel') {
      g.addVertex(0.5, 0.5);
      for (let i = 0; i < 8; i++) {
        const p = circlePoint(i, 8, 0.35, 0.5, 0.5);
        g.addVertex(p[0], p[1]);
      }
      for (let i = 1; i <= 8; i++) {
        g.addEdge(g.vertices[0].id, g.vertices[i].id);
        g.addEdge(g.vertices[i].id, g.vertices[i === 8 ? 1 : i + 1].id);
      }
    } else if (name === 'binary') {
      /* a complete binary tree of depth three: fifteen vertices, fourteen edges */
      const levels = [[0.5], [0.3, 0.7], [0.15, 0.38, 0.62, 0.85],
        [0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92]];
      const ys = [0.1, 0.36, 0.62, 0.88];
      levels.forEach(function (xs, depth) {
        xs.forEach(function (x) { g.addVertex(x, ys[depth]); });
      });
      for (let i = 0; i < 7; i++) {
        g.addEdge(g.vertices[i].id, g.vertices[2 * i + 1].id);
        g.addEdge(g.vertices[i].id, g.vertices[2 * i + 2].id);
      }
    } else if (name === 'grid4') {
      const n = 4;
      const at = (r, c) => g.vertices[r * n + c].id;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) g.addVertex(0.14 + c * 0.24, 0.14 + r * 0.24);
      }
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (c < n - 1) g.addEdge(at(r, c), at(r, c + 1));
          if (r < n - 1) g.addEdge(at(r, c), at(r + 1, c));
        }
      }
    } else if (name === 'network') {
      /* a layered directed network: source, three columns, sink */
      const spots = [
        [0.06, 0.5],
        [0.28, 0.18], [0.28, 0.5], [0.28, 0.82],
        [0.52, 0.18], [0.52, 0.5], [0.52, 0.82],
        [0.76, 0.34], [0.76, 0.66],
        [0.95, 0.5],
      ];
      spots.forEach(function (p) { g.addVertex(p[0], p[1]); });
      const [s, a, b, c, d, e, f, h, i, t] = g.vertices.map(function (v) { return v.id; });
      g.addEdge(s, a, 4, 'uv');
      g.addEdge(s, b, 3, 'uv');
      g.addEdge(s, c, 2, 'uv');
      g.addEdge(a, d, 3, 'uv');
      g.addEdge(a, e, 2, 'uv');
      g.addEdge(b, d, 2, 'uv');
      g.addEdge(b, f, 4, 'uv');
      g.addEdge(c, e, 3, 'uv');
      g.addEdge(c, f, 2, 'uv');
      g.addEdge(d, h, 3, 'uv');
      g.addEdge(e, h, 2, 'uv');
      g.addEdge(e, i, 3, 'uv');
      g.addEdge(f, i, 4, 'uv');
      g.addEdge(h, t, 4, 'uv');
      g.addEdge(i, t, 3, 'uv');
    } else if (name === 'bowtie') {
      /* two triangles sharing a vertex: every degree even (so an Eulerian
         circuit exists) yet the shared vertex is a cut vertex, so no
         Hamiltonian cycle - the classic Ore / Dirac counterexample */
      const spots = [[0.28, 0.24], [0.72, 0.24], [0.5, 0.5], [0.28, 0.76], [0.72, 0.76]];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      const [a, b, c, d, e] = g.vertices.map((v) => v.id);
      g.addEdge(a, b); g.addEdge(a, c); g.addEdge(b, c);
      g.addEdge(d, e); g.addEdge(d, c); g.addEdge(e, c);
    } else if (name === 'paw') {
      /* a triangle with a pendant: exactly two odd vertices (3 and 1), so an
         Eulerian trail exists but no Eulerian circuit */
      const spots = [[0.3, 0.34], [0.7, 0.34], [0.5, 0.62], [0.5, 0.86]];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      const [a, b, c, d] = g.vertices.map((v) => v.id);
      g.addEdge(a, b); g.addEdge(a, c); g.addEdge(b, c); g.addEdge(c, d);
    } else if (name === 'bull') {
      /* a triangle with two pendants: four odd vertices, so no Eulerian walk */
      const spots = [[0.3, 0.42], [0.7, 0.42], [0.5, 0.7], [0.14, 0.16], [0.86, 0.16]];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      const [a, b, c, d, e] = g.vertices.map((v) => v.id);
      g.addEdge(a, b); g.addEdge(a, c); g.addEdge(b, c);
      g.addEdge(a, d); g.addEdge(b, e);
    } else if (name === 'diamond') {
      /* K4 minus an edge: the two degree-2 vertices are non-adjacent and sum
         to n, so the closure adds their edge and becomes K4 (Hamiltonian) */
      const spots = [[0.5, 0.16], [0.5, 0.84], [0.18, 0.5], [0.82, 0.5]];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      const [a, b, c, d] = g.vertices.map((v) => v.id);
      g.addEdge(a, b); g.addEdge(a, c); g.addEdge(a, d);
      g.addEdge(b, c); g.addEdge(b, d);
    } else if (name === 'c5') {
      /* the 5-cycle: an odd cycle, so Brooks' exception applies (chi = 3 = D + 1) */
      const n = 5;
      for (let i = 0; i < n; i++) {
        const p = circlePoint(i, n, 0.34, 0.5, 0.5);
        g.addVertex(p[0], p[1]);
      }
      for (let i = 0; i < n; i++) g.addEdge(g.vertices[i].id, g.vertices[(i + 1) % n].id);
    } else if (name === 'k4') {
      /* complete K4: satisfies Dirac and Ore, planar (v - e + f = 4 - 6 + 4 = 2),
         and a Brooks exception (complete, chi = 4 = D + 1) */
      const n = 4;
      for (let i = 0; i < n; i++) {
        const p = circlePoint(i, n, 0.34, 0.5, 0.5);
        g.addVertex(p[0], p[1]);
      }
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) g.addEdge(g.vertices[i].id, g.vertices[j].id);
      }
    } else if (name === 'prism') {
      /* the triangular prism: 3-regular and planar (f = 5), so it meets Dirac
         exactly (min degree 3 = n/2) and has a Hamiltonian cycle */
      const spots = [
        [0.5, 0.12], [0.16, 0.72], [0.84, 0.72],
        [0.5, 0.38], [0.34, 0.62], [0.66, 0.62],
      ];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      const [a, b, c, d, e, f] = g.vertices.map((v) => v.id);
      g.addEdge(a, b); g.addEdge(b, c); g.addEdge(c, a);
      g.addEdge(d, e); g.addEdge(e, f); g.addEdge(f, d);
      g.addEdge(a, d); g.addEdge(b, e); g.addEdge(c, f);
    } else if (name === 'cube') {
      /* the cube Q3: 3-regular, bipartite and planar (f = 6); a Konig graph,
         and a Dirac counterexample (min degree 3 < n/2 = 4) that is still
         Hamiltonian */
      const spots = [
        [0.2, 0.2], [0.8, 0.2], [0.8, 0.8], [0.2, 0.8],
        [0.38, 0.38], [0.62, 0.38], [0.62, 0.62], [0.38, 0.62],
      ];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      const [a, b, c, d, e, f, h, i] = g.vertices.map((v) => v.id);
      g.addEdge(a, b); g.addEdge(b, c); g.addEdge(c, d); g.addEdge(d, a);
      g.addEdge(e, f); g.addEdge(f, h); g.addEdge(h, i); g.addEdge(i, e);
      g.addEdge(a, e); g.addEdge(b, f); g.addEdge(c, h); g.addEdge(d, i);
    } else if (name === 'ladder') {
      /* a 2 x 4 ladder: bipartite and planar (f = 5), a Konig graph */
      const xs = [0.2, 0.4, 0.6, 0.8];
      xs.forEach((x) => g.addVertex(x, 0.3));
      xs.forEach((x) => g.addVertex(x, 0.7));
      for (let k = 0; k < 3; k++) {
        g.addEdge(g.vertices[k].id, g.vertices[k + 1].id);
        g.addEdge(g.vertices[k + 4].id, g.vertices[k + 5].id);
      }
      for (let k = 0; k < 4; k++) g.addEdge(g.vertices[k].id, g.vertices[k + 4].id);
    } else if (name === 'claw') {
      /* the claw K1,3: a tree, and the simplest bipartite matching example */
      g.addVertex(0.5, 0.5);
      const spots = [[0.5, 0.16], [0.16, 0.74], [0.84, 0.74]];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      for (let i = 1; i < g.vertices.length; i++) g.addEdge(g.vertices[0].id, g.vertices[i].id);
    } else if (name === 'house') {
      /* the house graph: a square with a triangular roof, planar and Hamiltonian */
      const spots = [[0.3, 0.45], [0.7, 0.45], [0.7, 0.82], [0.3, 0.82], [0.5, 0.14]];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      const [a, b, c, d, e] = g.vertices.map((v) => v.id);
      g.addEdge(a, b); g.addEdge(b, c); g.addEdge(c, d); g.addEdge(d, a);
      g.addEdge(a, e); g.addEdge(b, e);
    } else if (name === 'project') {
      /* an activity-on-edge project dag: edges are tasks (weight = duration),
         nodes are events. The longest path S-B-D-T fixes the makespan at 10 */
      const spots = [[0.08, 0.5], [0.3, 0.22], [0.3, 0.78], [0.55, 0.22], [0.55, 0.78], [0.9, 0.5]];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      const [s, a, b, c, d, t] = g.vertices.map((v) => v.id);
      g.addEdge(s, a, 4, 'uv'); g.addEdge(s, b, 3, 'uv');
      g.addEdge(a, c, 2, 'uv'); g.addEdge(b, c, 1, 'uv');
      g.addEdge(b, d, 5, 'uv'); g.addEdge(c, d, 1, 'uv');
      g.addEdge(c, t, 3, 'uv'); g.addEdge(d, t, 2, 'uv');
    } else if (name === 'matching') {
      /* a bipartite graph with a perfect matching: four left, four right */
      const ys = [0.2, 0.4, 0.6, 0.8];
      ys.forEach((y) => g.addVertex(0.26, y));
      ys.forEach((y) => g.addVertex(0.74, y));
      const [l0, l1, l2, l3, r0, r1, r2, r3] = g.vertices.map((v) => v.id);
      g.addEdge(l0, r0); g.addEdge(l0, r1);
      g.addEdge(l1, r0); g.addEdge(l1, r2);
      g.addEdge(l2, r1); g.addEdge(l2, r3);
      g.addEdge(l3, r2); g.addEdge(l3, r3);
    } else if (name === 'mincost') {
      /* a directed network with costs (weight = cost): two edge-disjoint
         paths, the cheaper one S-B-T, so min-cost max flow is not just max flow */
      const spots = [[0.08, 0.5], [0.4, 0.22], [0.4, 0.78], [0.9, 0.5]];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      const [s, a, b, t] = g.vertices.map((v) => v.id);
      g.addEdge(s, a, 2, 'uv'); g.addEdge(s, b, 1, 'uv');
      g.addEdge(a, b, 1, 'uv'); g.addEdge(a, t, 4, 'uv');
      g.addEdge(b, t, 1, 'uv');
    } else if (name === 'project2') {
      /* a second activity-on-edge project dag with several critical paths */
      const spots = [[0.08, 0.5], [0.3, 0.2], [0.3, 0.8], [0.55, 0.35], [0.55, 0.7], [0.9, 0.5]];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      const [s, a, b, c, d, t] = g.vertices.map((v) => v.id);
      g.addEdge(s, a, 2, 'uv'); g.addEdge(s, b, 4, 'uv');
      g.addEdge(a, c, 5, 'uv'); g.addEdge(b, c, 1, 'uv');
      g.addEdge(b, d, 2, 'uv'); g.addEdge(c, d, 1, 'uv');
      g.addEdge(c, t, 3, 'uv'); g.addEdge(d, t, 4, 'uv');
    } else if (name === 'bottleneck') {
      /* a flow network whose min cut is the pair of arcs into a single node */
      const spots = [[0.08, 0.5], [0.35, 0.25], [0.35, 0.75], [0.62, 0.5], [0.9, 0.5]];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      const [s, a, b, c, t] = g.vertices.map((v) => v.id);
      g.addEdge(s, a, 4, 'uv'); g.addEdge(s, b, 4, 'uv');
      g.addEdge(a, c, 2, 'uv'); g.addEdge(b, c, 2, 'uv');
      g.addEdge(c, t, 10, 'uv');
    } else if (name === 'twopath') {
      /* two edge-disjoint routes: max flow is the sum of both */
      const spots = [[0.1, 0.5], [0.4, 0.22], [0.4, 0.78], [0.9, 0.5]];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      const [s, a, b, t] = g.vertices.map((v) => v.id);
      g.addEdge(s, a, 3, 'uv'); g.addEdge(a, t, 3, 'uv');
      g.addEdge(s, b, 2, 'uv'); g.addEdge(b, t, 2, 'uv');
    } else if (name === 'matching2') {
      /* a larger bipartite graph with a perfect matching */
      const ys = [0.15, 0.325, 0.5, 0.675, 0.85];
      ys.forEach((y) => g.addVertex(0.24, y));
      ys.forEach((y) => g.addVertex(0.76, y));
      const [l0, l1, l2, l3, l4, r0, r1, r2, r3, r4] = g.vertices.map((v) => v.id);
      g.addEdge(l0, r0); g.addEdge(l0, r1);
      g.addEdge(l1, r1); g.addEdge(l1, r2);
      g.addEdge(l2, r2); g.addEdge(l2, r3);
      g.addEdge(l3, r3); g.addEdge(l3, r4);
      g.addEdge(l4, r4); g.addEdge(l4, r0);
    } else if (name === 'bipartite2') {
      /* K2,3: a complete bipartite graph with parts of size 2 and 3 */
      const left = [[0.3, 0.35], [0.3, 0.65]];
      const right = [[0.7, 0.25], [0.7, 0.5], [0.7, 0.75]];
      left.forEach((p) => g.addVertex(p[0], p[1]));
      right.forEach((p) => g.addVertex(p[0], p[1]));
      for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) g.addEdge(g.vertices[i].id, g.vertices[2 + j].id);
    } else if (name === 'components') {
      /* three connected pieces: two triangles and an isolated vertex */
      const spots = [[0.2, 0.28], [0.33, 0.5], [0.2, 0.72], [0.67, 0.28], [0.8, 0.5], [0.67, 0.72], [0.5, 0.9]];
      spots.forEach((p) => g.addVertex(p[0], p[1]));
      const v = g.vertices.map((x) => x.id);
      g.addEdge(v[0], v[1]); g.addEdge(v[1], v[2]); g.addEdge(v[2], v[0]);
      g.addEdge(v[3], v[4]); g.addEdge(v[4], v[5]); g.addEdge(v[5], v[3]);
    } else if (name === 'faces') {
      /* a 2 x 3 lattice: planar, with several bounded faces */
      const xs = [0.2, 0.5, 0.8], ys = [0.33, 0.66];
      ys.forEach((y) => xs.forEach((x) => g.addVertex(x, y)));
      const at = (r, c) => g.vertices[r * 3 + c].id;
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
        if (c < 2) g.addEdge(at(r, c), at(r, c + 1));
        if (r < 1) g.addEdge(at(r, c), at(r + 1, c));
      }
    } else if (name === 'tree2') {
      /* a balanced binary tree of depth two: seven vertices */
      g.addVertex(0.5, 0.12);
      g.addVertex(0.3, 0.45); g.addVertex(0.7, 0.45);
      [[0.18, 0.8], [0.42, 0.8], [0.58, 0.8], [0.82, 0.8]].forEach((p) => g.addVertex(p[0], p[1]));
      const v = g.vertices.map((x) => x.id);
      g.addEdge(v[0], v[1]); g.addEdge(v[0], v[2]);
      g.addEdge(v[1], v[3]); g.addEdge(v[1], v[4]);
      g.addEdge(v[2], v[5]); g.addEdge(v[2], v[6]);
    } else if (name === 'random') {
      const n = 7;
      for (let i = 0; i < n; i++) {
        const p = circlePoint(i, n, 0.34, 0.5, 0.5);
        g.addVertex(p[0] + (Math.random() - 0.5) * 0.12, p[1] + (Math.random() - 0.5) * 0.12);
      }
      for (let i = 1; i < n; i++) g.addEdge(g.vertices[i - 1].id, g.vertices[i].id);
      for (let i = 0; i < n; i++) {
        for (let j = i + 2; j < n; j++) {
          if (i === 0 && j === n - 1) continue;
          if (Math.random() < 0.28) g.addEdge(g.vertices[i].id, g.vertices[j].id);
        }
      }
    } else if (name === 'random12') {
      const n = 12;
      for (let i = 0; i < n; i++) {
        const p = circlePoint(i, n, 0.36, 0.5, 0.5);
        g.addVertex(p[0] + (Math.random() - 0.5) * 0.1, p[1] + (Math.random() - 0.5) * 0.1);
      }
      for (let i = 1; i < n; i++) g.addEdge(g.vertices[i - 1].id, g.vertices[i].id);
      for (let i = 0; i < n; i++) {
        for (let j = i + 2; j < n; j++) {
          if (i === 0 && j === n - 1) continue;
          if (Math.random() < 0.22) g.addEdge(g.vertices[i].id, g.vertices[j].id);
        }
      }
    } else if (name === 'starter') {
      const n = 6;
      for (let i = 0; i < n; i++) {
        const p = circlePoint(i, n, 0.34, 0.5, 0.5);
        g.addVertex(p[0], p[1]);
      }
      for (let i = 0; i < n; i++) g.addEdge(g.vertices[i].id, g.vertices[(i + 1) % n].id);
      g.addEdge(g.vertices[1].id, g.vertices[4].id);
    }
    /* weighted presets: give every undirected edge a stable 1..9 cost so the
       weighted searches (dijkstra, prim, kruskal, critical path) have something
       to reason about. Directed presets keep the capacities they were built
       with, and the unweighted option leaves everything at 1. */
    if (opts.weighted) {
      const seed = seedOf(name);
      g.edges.forEach((e, i) => {
        if (e.dir === 'uv') return;
        e.weight = seededWeight(seed, i + 1);
      });
    }
    return g;
  }

  /* ---------------- preset catalogue ----------------
   * Every experiment gets its own slice of this list, so the graph builder can
   * offer the small structural graphs while the traversal toolbox offers the
   * bigger ones and the directed networks. `tags` is the only thing an
   * experiment needs to know about; the labels are written for a human. */
  var PRESET_CATALOG = [
    { id: 'empty', label: 'empty graph', tags: ['basic'] },
    { id: 'starter', label: 'starter · C6 + chord', tags: ['basic', 'theorem'] },
    { id: 'path', label: 'path · P6', tags: ['basic', 'theorem'] },
    { id: 'cycle', label: 'cycle · C6', tags: ['basic', 'theorem'] },
    { id: 'cycle10', label: 'cycle · C10', tags: ['basic', 'big', 'theorem'] },
    { id: 'complete', label: 'complete · K5', tags: ['basic', 'theorem'] },
    { id: 'complete7', label: 'complete · K7', tags: ['big', 'theorem'] },
    { id: 'bipartite', label: 'bipartite · K3,3', tags: ['basic', 'theorem'] },
    { id: 'star', label: 'star · K1,8', tags: ['basic', 'theorem'] },
    { id: 'wheel', label: 'wheel · W9', tags: ['basic', 'theorem'] },
    { id: 'tree', label: 'tree · 7 vertices', tags: ['basic', 'theorem'] },
    { id: 'binary', label: 'binary tree · 15 vertices', tags: ['big', 'theorem'] },
    { id: 'grid', label: 'grid · 3 × 3', tags: ['basic', 'theorem'] },
    { id: 'grid4', label: 'grid · 4 × 4', tags: ['big', 'theorem'] },
    { id: 'petersen', label: 'petersen graph', tags: ['basic', 'theorem'] },
    { id: 'bowtie', label: 'bowtie', tags: ['theorem'] },
    { id: 'paw', label: 'paw', tags: ['theorem'] },
    { id: 'bull', label: 'bull', tags: ['theorem'] },
    { id: 'diamond', label: 'diamond · K4 − e', tags: ['theorem'] },
    { id: 'c5', label: 'cycle · C5', tags: ['theorem'] },
    { id: 'k4', label: 'complete · K4', tags: ['theorem'] },
    { id: 'prism', label: 'prism', tags: ['theorem'] },
    { id: 'cube', label: 'cube · Q3', tags: ['theorem'] },
    { id: 'ladder', label: 'ladder · 2 × 4', tags: ['theorem'] },
    { id: 'claw', label: 'claw · K1,3', tags: ['theorem'] },
    { id: 'house', label: 'house', tags: ['theorem'] },
    { id: 'random', label: 'random · 7 vertices', tags: ['basic', 'theorem'] },
    { id: 'random12', label: 'random · 12 vertices', tags: ['big', 'theorem'] },
    { id: 'bipartite2', label: 'bipartite · K2,3', tags: ['basic'] },
    { id: 'components', label: 'components · 3 pieces', tags: ['basic'] },
    { id: 'faces', label: 'faces · 2 × 3 grid', tags: ['basic'] },
    { id: 'tree2', label: 'tree · binary depth 2', tags: ['basic'] },
    { id: 'dag', label: 'dag · directed', tags: ['directed', 'theorem', 'network'] },
    { id: 'flow', label: 'flow · network', tags: ['directed', 'theorem', 'network'] },
    { id: 'network', label: 'network · 10 vertices', tags: ['directed', 'big', 'theorem', 'network'] },
    { id: 'project', label: 'project · 6 events', tags: ['directed', 'network'] },
    { id: 'matching', label: 'matching · bipartite', tags: ['network'] },
    { id: 'mincost', label: 'min-cost · network', tags: ['directed', 'network'] },
    { id: 'project2', label: 'project · 6 events', tags: ['directed', 'network'] },
    { id: 'bottleneck', label: 'bottleneck · flow', tags: ['directed', 'network'] },
    { id: 'twopath', label: 'two paths · flow', tags: ['directed', 'network'] },
    { id: 'matching2', label: 'matching · 5 + 5', tags: ['network'] },
  ];

  function presets(options) {
    var opts = options || {};
    var include = opts.tags || null;
    var exclude = opts.excludeTags || [];
    return PRESET_CATALOG.filter(function (preset) {
      var tags = preset.tags || [];
      if (exclude.length && tags.some(function (t) { return exclude.indexOf(t) >= 0; })) return false;
      if (include && !tags.some(function (t) { return include.indexOf(t) >= 0; })) return false;
      return true;
    });
  }

  Lab.graph = {
    Graph: Graph,
    adjacency: adjacency,
    degrees: degrees,
    components: components,
    isConnected: isConnected,
    bipartite: bipartite,
    findCycle: findCycle,
    girth: girth,
    isTree: isTree,
    isForest: isForest,
    isPath: isPath,
    isComplete: isComplete,
    isRegular: isRegular,
    euler: euler,
    hamiltonianPath: hamiltonianPath,
    hamiltonianCycle: hamiltonianCycle,
    chromatic: chromatic,
    diameter: diameter,
    density: density,
    degreeRange: degreeRange,
    pathEdges: pathEdges,
    preset: preset,
    presets: presets,
    PRESET_CATALOG: PRESET_CATALOG,
    labelAt: labelAt,
  };
})();
