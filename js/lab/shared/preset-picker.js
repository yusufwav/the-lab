/*
 * Lab preset picker — a small square window for choosing a preset graph.
 *
 * Opens a square modal with four GROUP tiles (2 x 2): general, theorems,
 * traversal, networks. Each group tile is a small montage of representative
 * graphs, drawn in the same minimal style as the preset thumbnails. Clicking
 * a group animates (the same animation) to a 5 x 5 grid of that group's
 * presets, each a small generated SVG of the graph's shape. Picking one calls
 * back with the preset id.
 *
 * Shared by every toolbox; depends only on Lab.graph and Lab.ui.
 */
(function () {
  'use strict';

  var Lab = (window.Lab = window.Lab || {});
  if (!Lab.graph || !Lab.ui) return;
  var G = Lab.graph;

  var GROUPS = [
    { id: 'general', label: 'general', blurb: 'generic graphs',
      reps: ['complete', 'petersen', 'grid', 'bipartite2'],
      ids: ['starter', 'path', 'cycle', 'cycle10', 'complete', 'complete7', 'bipartite', 'bipartite2', 'star', 'wheel', 'tree', 'tree2', 'binary', 'grid', 'grid4', 'faces', 'components', 'petersen', 'random', 'random12'] },
    { id: 'theorems', label: 'theorems', blurb: 'one per theorem',
      reps: ['bowtie', 'prism', 'cube', 'house'],
      ids: ['bowtie', 'paw', 'bull', 'diamond', 'c5', 'k4', 'prism', 'cube', 'ladder', 'claw', 'house'] },
    { id: 'traversal', label: 'traversal', blurb: 'search & replay',
      reps: ['cycle10', 'grid4', 'binary', 'dag'],
      ids: ['cycle10', 'complete7', 'binary', 'grid4', 'random12', 'dag', 'flow', 'network'] },
    { id: 'networks', label: 'networks', blurb: 'scheduling & flows',
      reps: ['project', 'flow', 'matching', 'network'],
      ids: ['project', 'project2', 'flow', 'network', 'dag', 'matching', 'matching2', 'mincost', 'bottleneck', 'twopath'] },
  ];

  var byId = {};
  G.PRESET_CATALOG.forEach(function (p) { byId[p.id] = p; });

  function esc(v) { return Lab.ui.escapeHtml(v); }

  /* the shapes of one graph, in a 0..100 box (thin edges, small nodes) */
  function graphShapes(g) {
    var pad = 14, span = 100 - pad * 2;
    var px = function (v) { return pad + v.x * span; };
    var py = function (v) { return pad + v.y * span; };
    var out = [];
    g.edges.forEach(function (e) {
      var u = g.vertex(e.u), v = g.vertex(e.v);
      if (!u || !v) return;
      var x1 = px(u), y1 = py(u), x2 = px(v), y2 = py(v);
      out.push('<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"/>');
      if (e.dir === 'uv') {
        var ang = Math.atan2(y2 - y1, x2 - x1);
        var ax = x2 - Math.cos(ang) * 6, ay = y2 - Math.sin(ang) * 6;
        var a1 = ang + Math.PI - 0.5, a2 = ang + Math.PI + 0.5;
        out.push('<polyline points="' + (ax + Math.cos(a1) * 4).toFixed(1) + ',' + (ay + Math.sin(a1) * 4).toFixed(1) + ' ' + ax.toFixed(1) + ',' + ay.toFixed(1) + ' ' + (ax + Math.cos(a2) * 4).toFixed(1) + ',' + (ay + Math.sin(a2) * 4).toFixed(1) + '"/>');
      }
    });
    g.vertices.forEach(function (v) {
      out.push('<circle cx="' + px(v).toFixed(1) + '" cy="' + py(v).toFixed(1) + '" r="3" fill="var(--surface, #111)" stroke="currentColor"/>');
    });
    return out.join('');
  }

  var svgCache = {};
  function presetSvg(id) {
    if (svgCache[id]) return svgCache[id];
    svgCache[id] = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + graphShapes(G.preset(id)) + '</svg>';
    return svgCache[id];
  }

  /* a 2 x 2 montage of representative graphs, same style */
  function groupSvg(groupId) {
    var grp = null;
    for (var i = 0; i < GROUPS.length; i++) if (GROUPS[i].id === groupId) grp = GROUPS[i];
    if (!grp) return '';
    var quads = [[0, 0], [50, 0], [0, 50], [50, 50]];
    var body = grp.reps.map(function (id, i) {
      var q = quads[i % 4];
      return '<g transform="translate(' + q[0] + ',' + q[1] + ') scale(0.5)">' + graphShapes(G.preset(id)) + '</g>';
    }).join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
  }

  var modal = null, content = null, titleEl = null, backBtn = null;
  var state = { view: 'groups', current: null, onSelect: null };

  function build() {
    if (modal) return;
    modal = document.createElement('div');
    modal.className = 'preset-modal';
    modal.setAttribute('data-open', 'false');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'choose a preset graph');
    modal.innerHTML =
      '<div class="preset-backdrop" data-close></div>' +
      '<div class="preset-panel">' +
        '<div class="preset-head">' +
          '<button type="button" class="preset-back" data-back aria-label="back to groups">‹</button>' +
          '<span class="preset-title" data-title>presets</span>' +
          '<button type="button" class="preset-close" data-close aria-label="close">✕</button>' +
        '</div>' +
        '<div class="preset-content" data-content></div>' +
      '</div>';
    document.body.appendChild(modal);
    content = modal.querySelector('[data-content]');
    titleEl = modal.querySelector('[data-title]');
    backBtn = modal.querySelector('[data-back]');

    modal.addEventListener('click', function (event) {
      if (event.target.closest('[data-close]')) { close(); return; }
      if (event.target.closest('[data-back]')) { show('groups'); return; }
      var group = event.target.closest('[data-group]');
      if (group) { show(group.getAttribute('data-group')); return; }
      var pick = event.target.closest('[data-preset]');
      if (pick) { choose(pick.getAttribute('data-preset')); }
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && modal.getAttribute('data-open') === 'true') close();
    });
  }

  function restartAnim() {
    content.classList.remove('is-anim');
    void content.offsetWidth;
    content.classList.add('is-anim');
  }

  function render() {
    if (state.view === 'groups') {
      titleEl.textContent = 'presets';
      backBtn.hidden = true;
      content.innerHTML =
        '<p class="preset-hint">choose a group</p>' +
        '<div class="preset-grid preset-grid--groups">' +
        GROUPS.map(function (g) {
          return '<button type="button" class="preset-tile preset-group" data-group="' + g.id + '">' +
            groupSvg(g.id) +
            '<span class="preset-tile-label">' + esc(g.label) + '</span>' +
            '<span class="preset-tile-count">' + g.ids.length + ' graphs</span>' +
            '</button>';
        }).join('') +
        '</div>';
    } else {
      var grp = groupById(state.view) || GROUPS[0];
      titleEl.textContent = grp.label;
      backBtn.hidden = false;
      content.innerHTML =
        '<p class="preset-hint">' + esc(grp.blurb) + ' · ' + grp.ids.length + ' graphs</p>' +
        '<div class="preset-grid preset-grid--graphs">' +
        grp.ids.map(function (id) {
          var p = byId[id];
          if (!p) return '';
          return '<button type="button" class="preset-tile preset-graph' + (id === state.current ? ' is-current' : '') + '" data-preset="' + id + '">' +
            presetSvg(id) +
            '<span class="preset-tile-label">' + esc(p.label) + '</span>' +
            '</button>';
        }).join('') +
        '</div>';
    }
    restartAnim();
  }

  function groupById(id) {
    for (var i = 0; i < GROUPS.length; i++) if (GROUPS[i].id === id) return GROUPS[i];
    return null;
  }

  function show(view) { state.view = view; render(); }

  function choose(id) {
    if (typeof state.onSelect === 'function') state.onSelect(id);
    close();
  }

  function open(opts) {
    build();
    state.current = opts.current || null;
    state.onSelect = opts.onSelect || null;
    state.view = 'groups';
    render();
    modal.setAttribute('data-open', 'true');
  }

  function close() { if (modal) modal.setAttribute('data-open', 'false'); }

  Lab.presetPicker = { open: open, close: close, groups: GROUPS };
})();