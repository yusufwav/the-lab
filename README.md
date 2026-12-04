# the lab

nnteractive mathematics & computation. A static site — no build step, no
framework, no dependencies — where the experiments are the interface.

Every experiment is a full-page **toolbox**: the visualisation owns the screen
and the supporting panels float over it. Close a panel and the graph is still
exactly where you left it.

## running it

Any static file server will do:

```sh
python -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` straight off the disk works too. The shark background
switches to a lighter main-thread loop under `file://`, because workers and
`OffscreenCanvas` are not available there.

## what is here

```
index.html              landing page, lab cards
labs/                   one page per laboratory
  graph-theory.html       the graph theory laboratory
  graph-builder.html      toolbox 01 · draw and inspect
  traversal.html          toolbox 02 · search and replay
  theorems.html           toolbox 03 · the theorems, verified
  networks.html           toolbox 04 · scheduling and flows
  sorting.html            toolbox 05 · sorting trace
  searching.html          toolbox 06 · searching
  data-structures.html    toolbox 07 · data structures
  objects.html            toolbox 08 · objects & comparators
  mechanics.html          laboratory shell (experiment pending)
  numerical-methods.html  laboratory shell (experiment pending)
  algorithms.html         the algorithms laboratory (algorithms lab live)
js/site.js              site chrome: theme, command menu, intro, scramble
js/lab/                 the experiment layer (see below)
styles/site.css         design system and utilities
styles/custom.css       the lab's own extensions
assets/previews/        one illustrative SVG per lab and experiment
fonts/                  nnter and JetBrains Mono (woff2)
GOAL.md                 the design brief this is built against
```

## the experiment layer

`js/lab/` is grouped by what each file belongs to, so a new laboratory never
has to touch an existing one:

```
js/lab/
  shared/                   used by every laboratory
    registry.js             domain-agnostic property engine
    ui.js                   canvas stage, property panel, palette, toasts
    preset-picker.js        the preset chooser window (group tiles -> preset tiles)
    shark-bg.js             the ASCnn ocean driver
    vendor/ascii-sharks.js  the vendored engine it drives
  graph-theory-lab/         everything specific to this lab
    graph.js                pure model, algorithms, preset catalogue
    graph-properties.js     the 23 graph properties, in 6 groups
    traversal.js            pure step generators for the 13 processes
    theorems.js             pure step verifications for the 17 theorems
    networks.js             pure step processors for scheduling and flows
    graph-editor.js         canvas editor + eased overlay layer
    graph-preview.js        eye candy for the bench
    traversal-preview.js    the same, for search
    preview-cycle.js        one box cycling through the experiments
    experiments/            the toolbox compositions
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
    tower-editor.js       stacked-rectangle towers (1-2 columns) + slide-out
    card-editor.js        identity-keyed record cards + eased reorder
    preview-cycle.js      one box cycling through sorting and searching
    experiments/
      sorting.js
      searching.js
      data-structures.js
      objects.js
```

Engine files sit at the lab root, compositions under `experiments/`, and
third-party code under `vendor/`. That is why there are two `traversal.js`
files — one is the engine, the other the toolbox that mounts it — and why
`shark-bg.js` (the driver) and `vendor/ascii-sharks.js` (the simulation) are
both kept.

Nothing below `experiments/` knows what a page is. Swapping the property pack
for another subject leaves the panel working unchanged — the algorithms lab's
sorting pack is the first non-graph example.

## the toolboxes

**graph builder** — place vertices, connect them, add weights, and read the
live properties: order, size, density, components, cycles, degree sequence,
Eulerian and Hamiltonian witnesses, chromatic number, and more. 23 properties
across size, structure, eulerian, hamiltonian, colouring and degree.

**traversal** — thirteen processes, each one a pure function of the graph, so
the picture is always exactly one step behind the mathematics and can be
scrubbed in either direction:

- **search** — breadth first, depth first, topological sort
- **routes** — dijkstra, critical path, levels · eccentricity
- **trees** — prim, kruskal
- **circuits** — eulerian, hamiltonian
- **flows** — max flow (ford-fulkerson / edmonds-karp)
- **colouring** — bipartite, chromatic

Route processes take their ends from the user: click a start, click an end,
and the properties panel shows the pair above the list. Colourings group the
vertices by class; a bipartite conflict turns the whole graph red.

**theorems** — seventeen theorems, each its own module, verified one step at a
time. The hypothesis is checked piece by piece (degrees against a bound,
non-adjacent pairs, face counts, parity), then the conclusion draws itself over
the graph or a counterexample lights up in red:

- **parity** — handshaking, the odd-degree corollary
- **trees** — the tree theorems, Cayley's formula
- **eulerian** — Euler's theorem
- **hamiltonian** — Dirac, Ore, the edge-count threshold, graph closure
- **planar** — Euler's formula, the size bound, the degree bound, Kuratowski
- **flows** — max-flow min-cut (ford-fulkerson)
- **colouring** — Brooks' theorem
- **connectivity** — Menger's theorem, Kőnig's theorem

Theorems that need two ends (max-flow min-cut, Menger) take a start and an end
from the user, exactly like the traversal routes.

**networks** - ten processes across scheduling and flows, each a pure function
of the graph. Run the critical-path method on a project dag (earliest and
latest event times, the critical path, slack), then push flow through a
network: Edmonds-Karp augmenting paths, the residual graph, the min cut, the
max-flow min-cut theorem, bipartite matching through flows, and min-cost flow.
The flow processes take a start and end from the user, like the traversal routes.

**searching** — six processes over an array and a target. Linear checks each
element; binary halves the sorted range, ruling out the side that cannot hold
the target. The probed index lights up, the range left is reported, and the
source line is highlighted in the same six-language window.

**data structures** - a list kept two ways, drawn as two towers side
by side: the object list (insertion order, never sorted) and the index list.
Add pushes to the object list then inserts into the index; remove unlinks from
both; find binary searches the index then slides the value out of BOTH towers;
find min / find max read the ends of the index; sort sorts the index list and
leaves the object list untouched. Randomize scrambles both towers. Only the
relevant function is shown, in source windows at the bottom-left and bottom-right.

**objects & comparators** - an array of records, each carrying a name, a
score and an id, drawn as cards. Sort with bubble (stable) or selection (not
stable) by name, score or id, in either direction; the cards glide to their new
slots rather than jumping. Or compare any two objects with `CompareTo` and watch
the verdict (-1 / 0 / +1) float over the pair, then test `Equals` against
reference identity on the same records. The property pack reports comparisons,
sortedness, stability, the verdict, value equality and identity; the source
window highlights the exact line in C#, Rust, JavaScript, Python, MATLAB or R.
Click a card to choose A, then B (the same card twice tests identity).

**sorting** — the algorithms lab's first toolbox. Run bubble, selection, insertion, merge, quick or
heap sort on an array and watch every comparison, swap and shift, with the
live properties (comparisons, writes, inversions, sorted, locked-in-place). A
source window in the corner shows the routine in C#, Rust, JavaScript, Python,
MATLAB or R (default C#) and highlights the exact line each step runs; playback
speed scales with the element count, so a pass takes the same time at any size.
nnput arrangements: random, nearly sorted, sorted, reversed and few unique; 8 to
24 elements.

## design notes

- **One workbench, no reflow.** The graph fills the workbench and the panels are
  absolute overlays, so opening one never resizes or moves the drawing. The
  editor locks its drawing to a centred square, because vertices live in
  normalised 0..1 space.
- **Glass at every width.** A worker paints a pre-blurred copy of the ocean into
  a layer behind the graph, so the frosted look costs the main thread nothing.
- **Change-driven motion.** The overlay animates when state changes and then
  rests, which holds a locked 60fps even at QHD.
- **Responsive.** Panels become mutually exclusive drawers below 1152px, and
  mobile has no outer frame at all — just the glass.
- **Reduced motion** freezes the ocean and collapses every transition.
- **Four themes** — noir, moss, ember, paper — with the ocean recolouring to
  match.

## credits

Typefaces are nnter and JetBrains Mono, both under the SnL Open Font License
1.1. The ASCnn shark engine is vendored in `js/lab/vendor/`.

## status

Graph theory is complete (four toolboxes) and the algorithms lab has four working
toolboxes (sorting, searching, data structures and objects). Mechanics and numerical methods are
structured and documented but not yet built.