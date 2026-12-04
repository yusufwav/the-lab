# lab modules

The experiment layer is split into small, independent pieces, grouped by what
they belong to:

```
js/lab/
  shared/                 used by every laboratory
    registry.js           domain-agnostic property engine
    ui.js                 canvas stage, property panel, palette, toasts
    preset-picker.js      the preset chooser window (group tiles -> preset tiles)
    shark-bg.js           the ASCII ocean driver
    vendor/ascii-sharks.js  the vendored simulation engine it drives
  graph-theory-lab/       everything specific to the graph theory lab
    graph.js              pure model, algorithms, preset catalogue
    graph-properties.js   the 23 graph properties
    traversal.js          pure step generators for the 13 processes
    theorems.js           pure step verifications for the 17 theorems
    networks.js           pure step processors for scheduling and flows
    graph-editor.js       canvas editor + eased overlay layer
    graph-preview.js      eye candy for the bench
    traversal-preview.js    the same, for search
    preview-cycle.js        one box cycling through the experiments
    experiments/          the toolbox compositions
      graph-builder.js
      traversal.js
      theorems.js
      networks.js
  algorithms-lab/         everything specific to the algorithms lab
    sorting.js            pure step generators (six sorting algorithms)
    sorting-code.js       the source listings, one per language
    sorting-properties.js the sorting property pack
    searching.js          pure step generators (linear + binary search)
    searching-code.js     the searching source listings, one per language
    searching-properties.js the searching property pack
    data-structures.js    pure step generators (list, stack, queue, index)
    data-structures-code.js the data-structure source listings, per language
    data-structures-properties.js the data-structure property pack
    comparators.js        pure step generators (sort, compare, equals)
    comparators-code.js   the comparator source listings, per operation/key
    comparators-properties.js the comparator property pack
    array-editor.js       canvas bar view + eased tone overlay
    card-editor.js        identity-keyed record cards + eased reorder
    preview-cycle.js      one box cycling through sorting and searching
    experiments/
      sorting.js
      searching.js
      data-structures.js
      objects.js
```

A new laboratory gets its own `graph-theory-lab`-style folder with the same
shape: engine files at the root, `experiments/` for the toolbox compositions,
and a `vendor/` of its own if it needs a third-party dependency. Nothing shared
moves into a lab folder, and nothing lab-specific moves into `shared/`.

## pieces

| file | role | knows about graphs? |
| --- | --- | --- |
| `shared/registry.js` | domain-agnostic property engine. Add, remove, evaluate and subscribe to property definitions. | no |
| `shared/ui.js` | canvas stage, live property panel, theme-aware palette helpers, class-colour palette, toast bridge. | no |
| `algorithms-lab/card-editor.js` | reusable record-card canvas: identity-keyed cards that glide between slots, compare/equals badges, tone fills, click-to-pick. | no |
| `algorithms-lab/tower-editor.js` | reusable stacked-rectangle canvas: one or two towers, slide-out of a found value, small square cells. | no |
| `shared/shark-bg.js` | fixed full-viewport ASCII shark ocean (theme-aware, worker/OffscreenCanvas when available) for experiment pages; drives the vendored engine. | no |
| `shared/vendor/ascii-sharks.js` | vendored AsciiSharks simulation engine used by `shark-bg.js`. Third-party, so it lives in `vendor/`. | no |
| `graph.js` | pure graph model and algorithms: vertices, edges, weights, edge direction, BFS/DFS helpers, components, cycles, Euler, Hamilton, colouring, diameter, a preset catalogue (small structural graphs, bigger ones, and directed networks) with `presets({ tags })` so each experiment picks its own slice. `preset(name, { weighted: true })` gives every undirected edge a stable 1–9 cost. | yes, but no DOM |
| `graph-properties.js` | the graph property pack consumed by `registry.js`. | yes |
| `traversal.js` | pure step generators for the MAPV101 graph processes: bfs, dfs, topological, dijkstra, critical path, levels/eccentricity, prim, kruskal, eulerian, hamiltonian, max flow, bipartite, chromatic. Each step is a full snapshot, so a run can be scrubbed either way. | yes, but no DOM |
| `theorems.js` | pure step verifications for the MAPV101 theorems: handshaking, odd-degree corollary, tree theorems, Cayley, Euler, Dirac, Ore, edge-count threshold, graph closure, Euler's formula, the planar size and degree bounds, Kuratowski, max-flow min-cut, Brooks, Menger, Kőnig. Each theorem is its own module with `run(graph, start, end)`; the hypothesis is checked step by step, then the conclusion is drawn or a counterexample shown. | yes, but no DOM |
| `networks.js` | pure step processors for the MAPV101 networks topic: critical-path scheduling (earliest finish, latest start, critical path, slack) and network flows (max flow, residual graph, min cut, max-flow min-cut, bipartite matching, min-cost flow). Each process is its own module with `run(graph, start, end)`. | yes, but no DOM |
| `graph-editor.js` | reusable canvas editor: select, add, connect, delete, drag, weights, undo, focus witnesses, grid snap, non-interactive mode, and a generic eased overlay layer. | yes, but no page |
| `graph-preview.js` | non-interactive eye-candy: mounts the editor with input off and autoplays random graphs/focus on a loop. | yes, but no page |
| `traversal-preview.js` | the same idea for search: autoplays real process runs through the shared overlay mapping. | yes, but no page |
| `experiments/graph-builder.js` | the toolbox: a full-size graph canvas with floating tools/properties panels. | yes |
| `experiments/traversal.js` | the traversal toolbox: pick a process, pick the route ends, then play, step or reset. | yes |
| `experiments/theorems.js` | the theorems toolbox: pick a theorem, then play, step or reset through its verification; the right panel is the theorem readout (statement + live checks + verdict). | yes |
| `experiments/networks.js` | the networks toolbox: pick a process, then play, step or reset; the right panel is the readout (description + live metrics + verdict). | yes |

There are deliberately two `traversal.js` files, in different layers:
`graph-theory-lab/traversal.js` is the **engine** (pure functions, no DOM) and
`graph-theory-lab/experiments/traversal.js` is the **toolbox** that mounts it.
The same split applies to every experiment: engine at the lab root, composition
under `experiments/`.

Likewise `shark-bg.js` and `vendor/ascii-sharks.js` are not duplicates:
`shark-bg.js` is the driver (worker lifecycle, themes, keep-out layout, the
glass layer) and `ascii-sharks.js` is the third-party simulation it runs.

The DOM entry points are `[data-experiment="graph-builder"]`,
`[data-experiment="traversal"]`, `[data-experiment="theorems"]`,
`[data-experiment="sorting"]`,
`[data-experiment="searching"]`,
`[data-experiment="data-structures"]` and
`[data-experiment="objects"]`. Each toolbox
renders the whole workbench inside that element, so the experiment pages contain
no experiment markup.

## the overlay layer

`graph-editor.js` exposes `setOverlay({ nodes, edges, dim })` — a generic eased
layer above the graph. Nodes take a `tone` (`current`, `frontier`, `visited`,
`path`, `target`) and an optional `badge`; edges take a `tone` (`tree`, `path`,
`candidate`, `skip`) and a `draw` progress. The editor only knows how to fade,
draw and bloom; the experiment owns the state. The traversal toolbox is the
first client, and the graph builder is unaffected because it never sets one.

The overlay animates on change and then rests: a role change dips the emphasis
and the current node blooms once, so an idle stage costs nothing. That keeps a
locked 16.7 ms frame at QHD instead of paying for a permanent pulse.

## pages vs previews

- **Each experiment lives on its own page** (the "toolbox"), e.g.
  `labs/graph-builder.html`. The toolbox is the hands-on workspace.
- **Previews are non-interactive eye candy.** `preview-cycle.js` mounts one
  editor with `interactive:false` on `<canvas data-preview-cycle>` and, every
  few seconds, switches to a random experiment (graph builder, traversal,
  theorems, networks), loads a random graph and plays a short run at a fixed
  step speed, so every experiment's preview moves alike. It pauses off-screen
  and freezes under reduced motion. (`graph-preview.js` and
  `traversal-preview.js` remain as single-experiment drivers.)
- The editor gained `setGrid(on)` (snap vertices while dragging/adding), an
  `interactive` option and a `deletable` option; all three are reused by the
  toolboxes and the preview. The traversal toolbox passes `deletable:false` so a
  stray Delete key cannot remove a vertex mid-run, and uses `onPick` to make a
  clicked vertex the source.

## presets belong to experiments

`Lab.graph.PRESET_CATALOG` lists every graph with a label and tags. Experiments
ask for a slice instead of hard-coding their own list:

```js
Lab.graph.presets({ tags: ['basic'] })   // the graph builder: structure
Lab.graph.presets({ tags: ['theorem'] }) // the theorems toolbox: the full catalogue
Lab.graph.presets({ tags: ['network'] }) // the networks toolbox: dags and flow networks
Lab.graph.presets()                      // the traversal toolbox: everything
```

The toolboxes don't show this as a dropdown: `shared/preset-picker.js` opens a window of group tiles (general, theorems, traversal, networks - each using the experiment's own card illustration); choosing a group animates to that group's presets, each drawn as a small generated SVG of the graph's shape.

Tags are `basic`, `big`, `directed`, `theorem` and `network`. The builder takes the small
structural graphs and leaves the large ones and the directed networks to
traversal, which is often better served by a bigger canvas — a 4 × 4 grid, a
fifteen-vertex binary tree, a ten-vertex flow network. The theorems toolbox takes
the `theorem` slice: the whole catalogue, because every preset is either a
confirmation or a counterexample of some theorem. Labels describe the graph
rather than its intended difficulty, so a new experiment can pick whatever suits
it.

## the traversal toolbox

`labs/traversal.html` mounts `[data-experiment="traversal"]`. It reuses the whole
shell — same panels, same glass, same shark background, same property legend —
and swaps the tools for the MAPV101 graph processes, grouped in the panel:

| group | processes |
| --- | --- |
| search | breadth first, depth first, topological sort |
| routes | dijkstra, critical path, levels · eccentricity |
| trees | prim, kruskal |
| circuits | eulerian, hamiltonian |
| flows | max flow (edmonds-karp) |
| colouring | bipartite, chromatic |

- **playback** — play/pause (`space`), step (`shift+space` or `→`), reset (`r`); `←` steps back.
- **speed** — slow / normal / fast.
- **view** — weights, badges (visit order, tentative distances, colour class,
  or flow on an edge) and direction. A directed edge always draws an arrowhead.
  The direction toggle turns directionality on (every edge becomes an arc, on by
  default for networks) or off (every edge becomes undirected); while it is on,
  clicking an edge alternates that arc forward ↔ reverse. Weights are changed
  from the weight box — hover it for the up/down arrows — and the arc-based
  processes (topological, critical path, flow) read the change on the next step.
- **preset** — the traversal-friendly graphs, from small ones up to a 4 × 4
  grid, a fifteen-vertex binary tree and a ten-vertex flow network. The
  directed `dag` and `flow`/`network` presets exist for the processes that need
  direction; the graph builder only offers the small structural graphs.

### route endpoints

A route needs two ends, so the user picks them rather than the program guessing.
Click a vertex for the **start**, then another for the **end**; the two are
coloured apart while you choose and go back to normal once the run begins. The
properties panel shows the pair above the list (`route ● A → ● F`) for as long as
a route process is selected.

Dijkstra, the critical path, levels and max flow all take the pair. With no end
chosen they fall back to the furthest vertex (or the last one, for a flow
network), and the readout always shows what will actually be used.

### colourings

Two processes and three properties group the vertices instead of walking them:

| process / property | classes |
| --- | --- |
| bipartite | the two sides |
| chromatic | one class per colour, `k` of them |
| components (property) | one class per connected piece |

The classes come from a shared palette (`Lab.ui.classColours`), so the bipartite
*process* and the bipartite *property* show the same two colours. Pressing play
or step hands the stage back to the algorithm.

A bipartite conflict is total: every vertex **and** every link turns red, so a
non-bipartite graph cannot be mistaken for a slow run.

**Weights.** The presets are weighted, so dijkstra, prim, kruskal and the
critical path have real costs to reason about. Breadth first, depth first,
topological sort and the two-colouring read the plain adjacency and ignore
weights entirely. Picking a weighted process turns the weights on for you.

**Direction.** Topological sort, the critical path and max flow need directed
edges; the `dag` and `flow` presets provide them, and the others answer "needs
directed edges" rather than guessing. A flow network uses the first vertex as
the source and the last as the sink.

## the theorems toolbox

`labs/theorems.html` mounts `[data-experiment="theorems"]`. It reuses the same
shell — panels, glass, shark background — and swaps the tools for the MAPV101
theorems, grouped in the panel. Pick one, then play, step or scrub: the
**hypothesis** is verified piece by piece (degrees tick against the bound,
non-adjacent pairs get checked, faces get counted), and the **conclusion** then
draws itself over the graph — or a counterexample lights up in red.

| group | theorems |
| --- | --- |
| parity | handshaking, odd-degree corollary |
| trees | tree theorems, Cayley's formula |
| eulerian | Euler's theorem |
| hamiltonian | Dirac, Ore, edge-count threshold, graph closure |
| planar | Euler's formula, planar size bound, planar degree bound, Kuratowski |
| flows | max-flow min-cut (Ford–Fulkerson) |
| colouring | Brooks' theorem |
| connectivity | Menger's theorem, Kőnig's theorem |

- **playback** — play/pause (`space`), step (`shift+space` or `→`), reset (`r`); `←` steps back.
- **speed** — slow / normal / fast.
- **view** — degrees (badges on the vertices).
- **preset** — the `theorem` slice: the whole catalogue, since each graph is a
  confirmation or a counterexample of something.
- **the readout** (right panel) — the theorem's statement, the live checks with
  pass / fail / pending dots, and a verdict on the last step.

Theorems that need two ends (max-flow min-cut, Menger) take a **start** and an
**end** from the user, exactly like the traversal routes: click a vertex for each,
coloured apart while choosing, shown in the route bar above the readout.

### adding a theorem

Append a module to `theorems.js` and register it in `THEOREMS`:

```js
function myTheorem(g) {
  return [
    S('init', { title: 'My theorem', note: '…', nodes: allNodes(g, 'visited', deg(g)), dim: true,
      checks: [{ label: 'hypothesis', status: 'pending', detail: '…' }] }),
    S('done', { title: 'conclusion', note: '…', nodes: …, dim: true, verdict: 'pass',
      checks: [{ label: 'hypothesis', status: 'pass', detail: 'holds' }] }),
  ];
}
THEOREMS.myTheorem = { id: 'myTheorem', label: 'my theorem', short: 'my theorem',
  group: 'parity', statement: '…', hint: '…', run: myTheorem };
```

A step's `nodes` / `edges` are the editor's overlay vocabulary (`current`,
`frontier`, `visited`, `warn`, `conflict`, `target`, `class`, `tree`, `candidate`,
`path`, `skip`), so the picture and the mathematics can never drift apart. The
toolbox, the readout and the keyboard shortcuts pick the new theorem up with no
other change.

## the networks toolbox

`labs/networks.html` mounts `[data-experiment="networks"]`. It reuses the same
shell and swaps the tools for the MAPV101 network processes, grouped in the
panel. Pick one, then play, step or scrub:

| group | processes |
| --- | --- |
| schedule | earliest finish, latest start, critical path, slack / float |
| flow | max flow, residual graph, min cut, max-flow min-cut |
| matching | bipartite matching through flows |
| cost | min-cost max flow |

- **scheduling** is activity-on-edge: edges are tasks (weight = duration),
  nodes are events. The forward pass gives the earliest event times, the
  backward pass the latest, and an edge is critical when its slack is zero.
- **flow** is directed with capacities (weight = capacity). Edmonds-Karp
  pushes flow along shortest augmenting paths; the residual graph keeps a
  forward and backward residual; the min cut is the reachable side of the
  final residual.
- **matching** turns a bipartite graph into a unit flow network and reads the
  matching off the flow.
- **min-cost** uses unit capacities and cost = weight, pushing flow along the
  cheapest path each time.

The flow processes (max flow, residual, min cut, max-flow min-cut, min-cost)
take a **start** and an **end** from the user, exactly like the traversal routes.

## the sorting toolbox

`labs/sorting.html` mounts `[data-experiment="sorting"]`. It reuses the whole
shell — panels, glass, shark background, property legend — and swaps the subject
for an array being sorted. The bars glide to each snapshot; the compared,
swapped, shifted, key and minimum positions light up, and the source line that
produced the current state is highlighted in the panel.

- **algorithm** — bubble, selection, insertion, merge, quick, heap (`1`–`6`).
- **input** — random, nearly sorted, sorted, reversed, few unique; regenerate
  (`s`) for a fresh array of the current arrangement.
- **drag** — grab any bar and drop it elsewhere to reorder the array by hand; the
  run restarts from the top. The dragged bar follows the pointer, its neighbours
  slide aside, and everything eases into place on drop.
- **size** — 8 to 24 elements.
- **playback** — play/pause (`space`), step (`shift+space` or `→`), reset (`r`); `←` steps back.
- **speed** — slow / normal / fast. The per-step delay scales with the
  element count, so one pass takes the same wall-clock time at 8 or 24 elements.
- **source** — a glass mini window in the bottom-right corner showing the
  whole routine in C#, Rust, JavaScript, Python, MATLAB or R (default C#), with the
  exact line each step runs highlighted. Toggle it from the controls pane; on by default.
- **properties** (right panel) — elements, distinct values, permutation 1..n,
  comparisons, writes, sorted, inversions, locked-in-place and finished. The
  current operation sits above the list.

The engine is `algorithms-lab/sorting.js` (pure `run(array) -> step[]`, plus
input arrangements and an `overlay(step)` mapping); `sorting-code.js` holds the
source listings (one per language, each line tagged with the logical id the
engine emits, so the same run highlights correctly in any language);
`array-editor.js` is the reusable eased bar view; `sorting-properties.js` is the
registry pack. The lab
bench runs `preview-cycle.js`, a non-interactive loop through the algorithms.

## the searching toolbox

`labs/searching.html` mounts `[data-experiment="searching"]`. It reuses the
sorting shell — panels, glass, shark background, source window — and swaps the
subject for a search. Elements are **rounded square tiles** (not bars); drag one
to reorder them by hand. Pick one of six searches, an input arrangement and a target
(the stepper, or a random one), then play, step or scrub:

- **algorithm** — linear, binary, jump, interpolation, exponential, ternary.
- **target** — the value to find; binary sorts a copy first.
- **input** — random, nearly sorted, sorted, reversed, few unique.
- **size** — few (10), default (25), more (50), max (75) elements.
- **drag** — grab a tile and drop it elsewhere to reorder the elements; the search
  restarts. The dragged tile follows the pointer and the rest ease into place.
- **playback / speed** — as the sorting toolbox, but faster; the per-step delay is
  still inversely proportional to the element count, so a pass takes the same
  wall-clock time at any size.
- **source** — the same six-language window, highlighting the running line.
- **properties** (right panel) — elements, target, comparisons, current index,
  range left, found, sorted and finished.

The canvas lights the probed index, keeps the still-possible range bright and
rules out the discarded side. The engine is `algorithms-lab/searching.js` (pure
`run(array, target) -> step[]` plus `overlay`), with `searching-code.js` and
`searching-properties.js`.

## the data structures toolbox

`labs/data-structures.html` mounts `[data-experiment="data-structures"]`. The
subject is a list kept two ways at once, drawn as two towers side by side: the
object list (insertion order, never sorted) on the left and the index list on
the right. A returned element slides horizontally out of its tower and is
highlighted.

| group | operations |
| --- | --- |
| list | add (push to the object list, then insert into the index), remove (unlink from both) |
| index | find (binary search the index, then slide the value out of both towers), find min, find max, sort (sort the index list; the object list is never reordered) |

- **value / array index** — steppers set the operand; the array-index stepper
  appears for remove.
- **randomize** (`s`) — scrambles BOTH towers (the object list and the index
  list) and selects **sort**, so the scrambled index can be seen being ordered.
- **source** — only the relevant function is shown (add / remove show the object
  function and the index function). The two windows sit at the bottom corners,
  one left, one right; each step highlights a single line.
- **drag** — drag a value in the object tower to reorder the list.
- **playback / speed** — as the other toolboxes (space play/pause, shift+space
  step); a finished operation's result becomes the list the next one builds on.
- **properties** (right panel) — elements, value, index, comparisons, object
  sorted, index sorted, found, finished.

Engine `algorithms-lab/data-structures.js` (pure `run(array, param, index) ->
step[]`), `data-structures-code.js`, `data-structures-properties.js`, and the
reusable `tower-editor.js` (small rounded squares, one or two towers, slide-out).

## the objects toolbox

`labs/objects.html` mounts `[data-experiment="objects"]`. Nine records
(`{ id, name, score }`, including duplicate names and scores) are drawn as
identity-keyed cards. An operation is chosen with 1/2/3:

| operation | controls | what it shows |
| --- | --- | --- |
| sort | bubble / selection, key name·score·id, direction asc·desc | full sort trace; bubble is stable, selection is not |
| compare | key + direction, pair A/B | one `CompareTo` call and its -1 / 0 / +1 verdict |
| equals | pair A/B | value `Equals` vs reference identity on the same objects |

- **cards** — click a card to set A, then B; clicking the same card twice tests
  identity. Cards glide between slots with the shared eased motion, and the
  compared pair floats a verdict badge above them.
- **sort** — the stage shows the array being reordered; comparisons, sortedness
  and stability update in the properties panel while the source line tracks the
  step.
- **keys / direction** (`k`, `d`) — cycle the key or flip ascending/descending;
  direction simply negates the comparison.
- **randomize** (`s`) — reshuffles the records and rebuilds the run.
- **playback / speed** — the shared conventions: space play/pause, shift+space
  step, arrows step/back, r reset.
- **source** — C#, Rust, JavaScript, Python, MATLAB or R (default C#), one
  listing per operation/key/algorithm; each step highlights its own line id.

Engine `algorithms-lab/comparators.js` (pure `run()` per operation, `view()`),
`comparators-code.js`, `comparators-properties.js`, and the reusable
`card-editor.js`.

## experiment page background

Experiment pages use the shared shark background. Add to any experiment page:

```html
<canvas data-shark-bg aria-hidden="true" class="shark-bg"></canvas>
...
<script src="js/lab/vendor/ascii-sharks.js" defer></script>
<script src="js/lab/shark-bg.js" defer></script>
```

`shark-bg.js` recolours the ocean from the active theme's CSS variables and
rebuilds on theme change, so it works in noir / moss / ember / paper. It is a
fixed, non-interactive backdrop; the toolbox workbench sits on top.

On hosts where it is available, the engine runs in a worker through
`OffscreenCanvas`, so the ASCII pass never shares the main thread with the graph
stage. The worker also paints a pre-blurred copy of the ocean into a
`.shark-glass` canvas inside the keep-out element, which gives the workbench its
frosted-glass look without a live `backdrop-filter` on the main thread. Where
workers are unavailable (e.g. `file://`) it falls back to a 1x backing store, a
steady 24fps paint cap, and a `backdrop-filter` on the stage.

Add `data-shark-keepout=".exp-workbench"` to the canvas to seed the sharks in the
visible frame gutters around the workbench instead of behind it. The workbench
page also sets this so the sharks swim in the ocean border. Without a keep-out
(or on mobile, where the workbench fills the screen) they roam the whole canvas.

## toolbox layout (no stretch)

The graph fills the whole workbench. The tools and properties panels are
absolute overlays: opening or closing one never resizes or moves the canvas, so
the graph is completely independent of the panels. The editor locks the drawing
to a centred square (`view()` in `graph-editor.js`) because vertices live in
normalised 0..1 space: mapping them onto a non-square box would distort the graph
whenever the viewport changes shape. A square box keeps the proportions and
letterboxes the drawing instead.

The workbench is framed by a responsive band of shark ocean
(`padding: clamp(16px, 5vw, 88px)`), so the background is visible around the
edges without stealing much from the graph.

Below ~1152px the panels become drawers: they overlay the graph, are mutually
exclusive (opening one closes the other) and start closed, so the default view is
just the graph. Rails on the stage edges reopen them. On mobile there is no outer
frame at all.

At every width the stage is a translucent glass sheet: `color-mix` tints the
ocean and the worker-painted `.shark-glass` layer supplies the blur, so sharks
read through the background on desktop and mobile alike. The `file://` fallback
uses `backdrop-filter` instead.

## adding a property

Append a definition to `graph-properties.js`:

```js
{
  id: 'eulerian-circuit',
  label: 'eulerian circuit',
  group: 'eulerian',
  hint: 'a closed walk that uses every edge exactly once',
  evaluate: function (graph) {
    return {
      status: 'pass',        // 'pass' | 'fail' | 'info' | 'na'
      value: 'yes',
      detail: 'all degrees even',
      witness: {             // optional: drawn when the row is focused
        vertices: ['v1', 'v2'],
        edges: ['e7'],
      },
    };
  },
}
```

Nothing else changes. The panel picks up the row, the pass/fail counters update,
and focusing the row dims everything outside the witness. `status: 'fail'` draws
the witness in the danger colour instead of the accent colour.

## reusing the editor in another lab

```html
<canvas data-algo-canvas></canvas>
<script src="../js/lab/graph.js" defer></script>
<script src="../js/lab/ui.js" defer></script>
<script src="../js/lab/graph-editor.js" defer></script>
```

```js
var editor = Lab.graphEditor.mount(canvas, {
  graph: Lab.graph.preset('starter'),
  onChange: function (graph, change) { /* graph changed */ },
  onSelect: function (selection, graph) { /* vertex or edge selected */ },
});
```

The editor owns gestures and drawing only. A shortest-path experiment can mount
it, then run its own algorithm over `editor.graph()` and call
`editor.setFocus({ vertices, edges, status })` to trace a route. No graph-theory
code is imported.

## reusing the property engine outside graph theory

`registry.js` and `ui.js` are domain-agnostic. A numerical-methods pack can define
properties such as `continuous`, `polynomial`, `monotone` or `convergent` and pass
a different subject to `evaluate`:

```js
var registry = Lab.registry.create([
  { id: 'continuous', label: 'continuous', group: 'analysis',
    evaluate: function (fn) { return { status: 'pass', value: 'yes' }; } },
]);

var panel = Lab.ui.propertyPanel(root, {
  onFocus: function (id) { /* highlight the witness in the plot */ },
});
panel.update(registry.evaluate(currentFunction), null);
```

The panel, status dots, counters, focus behaviour and theme handling are shared,
so a numerical-methods bench looks and behaves like this one. The algorithms
lab is the first non-graph consumer: `algorithms-lab/sorting-properties.js`
does exactly this, passing a sort-state subject to `evaluate`.

## conventions

- Keep experiment state out of the model. `graph.js` has no DOM, canvas or page.
- Keep the registry ignorant of graphs. Domain packs define `evaluate`.
- Prefer `witness` over custom drawing. The editor already handles dimming and
  highlight colour.
- Add new shared styles to `styles/custom.css`; `styles/site.css` is a frozen
  generated build.
- SVG assets live under `assets/previews/` and use the neutral `#a3a3a3` /
  `#d4d4d4` palette so they survive every theme.
