# Creative Direction — The Lab

## Repurposing the Laboratory Main Template

Your task is to repurpose `laboratory-main/index.html` into the landing page for **The Lab**, an interactive mathematical and computational laboratory.

The entire `laboratory-main` repository is a template. I deliberately chose it because I like its existing layout, visual identity, animations and overall presentation.

I do not want you to discard that design language and replace it with a generic laboratory website.

Approach this task as a **creative director's assistant**. Understand the intended identity, preserve what works, identify what needs to change, and establish a coherent foundation for future development.

---

# 1. The concept

The Lab is an interactive computational and mathematical laboratory.

It explores mathematics, physics and computer science through visualisations, simulations, animations and interactive experiments.

Its philosophy:

**Understand the mathematics. Explore the behaviour. Inspect the implementation.**

The objective is to make mathematical and computational concepts visually interesting and intuitive.

I am particularly interested in what I would describe as *eye-candy mathematics*: graphs being drawn, paths being traced, points moving through space, physical systems responding to forces, numerical approximations converging, algorithms manipulating data, and mathematical relationships becoming visible.

I want visitors to be able to interact with these systems eventually, rather than simply read explanations.

This is not a conventional personal portfolio, blog or collection of project cards. It is a hub for a collection of independently developed laboratories.

# 2. Preserve the existing design

This is extremely important.

I selected this template because I genuinely like its existing layout, visual identity, animations and overall presentation.

Do not interpret the new subject matter as an instruction to redesign everything.

- Preserve the existing visual identity wherever possible.
- Retain interesting animations, visual elements, transitions and interactions.
- Maintain the typography, spacing, composition and general aesthetic unless an element genuinely conflicts with the new identity.
- Reuse existing components and sections creatively rather than replacing them unnecessarily.
- Do not introduce generic dashboards, conventional SaaS layouts or excessive glassmorphism.
- Avoid making the website look like an automatically generated university project page.

### The flower / 3D visual

The existing flower is an example of an element I would prefer to retain.

I recognise that it may not have an obvious connection to computational mathematics. However, it is visually distinctive, and I do not currently have a suitable replacement in mind.

**Do not remove, simplify or replace it simply because it is not immediately relevant to the subject matter.**

Treat it as an intentional visual element that can be reconsidered in a later iteration.

Potential future directions:

- Retain it as an abstract visual identity.
- Adapt its geometry, movement or interaction to fit the laboratory theme.
- Eventually replace or supplement it with a more technically relevant WebGL, Three.js or shader-based experience.

Do not attempt to recreate complex WebGL visuals unless you can genuinely maintain the existing quality. A weaker replacement is not an improvement.

# 3. The four laboratories

The landing page should establish four distinct laboratory destinations:

1. Mechanics
2. Graph Theory
3. Numerical Methods
4. Algorithms and Programming

These should be separate destinations, not merely sections within the landing page.

Use the following planned paths:

- `labs/mechanics.html`
- `labs/graph-theory.html`
- `labs/numerical-methods.html`
- `labs/algorithms.html`

Do not build all the experiments in this task. The immediate objective is to establish the identity, layout, navigation and placeholders.

However, the following subject inventories are important. They represent the topics I have studied and want the laboratory to eventually cover.

**Use them to inform the website's structure, visual previews, topic labels and future placeholders. Do not omit topics simply because they are not part of the first development milestone.**

---

# 4. Subject inventories and visual direction

## A. Mechanics — MAPV102

The subject is Newtonian mechanics, with an emphasis on visualising the behaviour of physical systems.

### Topics to accommodate

**Kinematics and motion**

- Particle kinematics
- Vector functions and field calculus
- Rectilinear motion
- Constant acceleration
- Time-varying motion
- Acceleration as a function of position
- Curvilinear motion in rectangular coordinates
- Projectile motion and trajectories
- Projectiles over complex terrain
- Normal-tangential coordinates
- Polar coordinates
- Constrained particle paths
- Pulley systems

**Kinetics and forces**

- Newton's laws of motion
- Free-body diagrams
- Gravitational, elastic and contact forces
- Inertial coordinate systems
- Equations of motion in rectangular coordinates
- Equations of motion in polar coordinates
- Normal-tangential equations of motion

**Work, energy and momentum**

- Work performed by forces
- Work-energy principle
- Friction
- Conservative forces
- Potential energy
- Conservation of mechanical energy
- Power
- Impulse
- Linear momentum
- Conservation of momentum
- Collisions
- Integrated mechanical systems

### Visual direction

Mechanics should be one of the most visually impressive laboratories.

Potential experiments and visualisations:

- A projectile moving through a two-dimensional environment, with its trajectory being traced and velocity and acceleration vectors displayed.
- Adjustable initial velocity, launch angle and gravitational acceleration.
- Different coordinate systems showing the same physical motion.
- A particle moving along a curved path, with normal and tangential components visualised.
- A pulley system with connected masses, animated movement, tensions and acceleration.
- Free-body diagrams that dynamically update as forces, angles and masses change.
- Inclined planes with gravity, normal force and friction represented visually.
- A spring-mass system with displacement, velocity and acceleration changing over time.
- Collisions showing momentum before and after impact.
- Energy visualisations showing kinetic and potential energy changing throughout motion.

The eventual experience should make it possible to see the relationship between equations, forces and physical behaviour.

Do not reduce the Mechanics laboratory to a collection of static diagrams.

## B. Graph Theory — MAPV101

This is a particularly important laboratory.

I want graph theory to be highly visual and interactive. Graphs should be drawn, transformed, traversed, coloured and manipulated.

### Topics to accommodate

**Fundamentals**

- Graphs: vertices and edges
- Sets, multisets and cardinality
- Formal graph definition (G=(V,E))
- Vertex and edge labelling
- Adjacent and incident vertices and edges
- Parallel edges and loops
- Degree, pendant vertices and edges, isolated vertices
- Graph order and size
- Empty and trivial graphs
- Simple graphs
- Regular graphs
- Bipartite graphs and 2-colour testing
- Complete graphs (K_n)
- Complete bipartite graphs (K\_{r,s})
- Degree and size bounds
- Subgraphs
- Vertex-induced, edge-induced and spanning subgraphs
- Vertex neighbourhoods

**Graph properties**

- Handshaking Theorem
- Odd-degree vertex corollary
- Walks, trails, circuits and paths
- Open and closed walks
- Simple circuits and cycles
- Connectedness
- Adjacency matrices
- Powers of adjacency matrices and walk counting
- Connectivity testing through matrices
- Incidence matrices

**Trees**

- Acyclic graphs, forests and trees
- Leaves
- Tree isomorphism
- Tree theorems
- Unique paths in trees
- Tree size: (|E|=n-1)
- Vertex and edge deletion
- Minimally connected graphs
- Equivalent definitions of a tree
- Spanning trees
- Cayley's formula
- Depth First Search (DFS)
- Breadth First Search (BFS)

**Shortest paths and graph traversal**

- Distance between vertices
- Single-source shortest paths
- Moore's Breadth First Search method
- Level numbering
- Graph and matrix approaches
- Eccentricity

**Weighted graphs and optimisation**

- Weighted graphs
- Weight matrices
- Weight of a tree
- Length of walks, trails and paths
- Minimum spanning trees
- Prim's algorithm
- Kruskal's algorithm
- Dijkstra's algorithm
- Shortest-path reconstruction
- Eccentricity in weighted graphs

**Eulerian graphs**

- Königsberg bridge problem
- Eulerian walks, trails and circuits
- Eulerian graphs
- Fleury's algorithm
- Eulerisation
- Chinese Postman Problem
- Duplicating edges to construct Eulerian walks
- Weighted Eulerian walks

**Hamiltonian graphs**

- Knight's tour
- Hamiltonian paths and cycles
- Hamiltonian graphs
- Necessary and sufficient conditions
- Dirac's theorem
- Graph closure
- Ore's theorem
- Edge-count threshold theorem
- Spanning cycles of complete graphs
- Low-weight spanning cycle algorithm
- Travelling Salesman Problem
- P versus NP awareness

**Planar graphs**

- Planarity and planar embeddings
- Regions and region degrees
- Euler's characteristic
- First Theorem of Planar Graphs
- Euler's Formula
- Maximal planar graphs
- Planar graph size bounds
- Non-planarity of (K_5) and (K\_{3,3})
- Planar graph degree bounds
- Testing planarity
- Planarity of complete graphs

**Graph colouring and digraphs**

- Vertex colouring
- (k)-colouring
- Colour classes and independent sets
- Chromatic number
- Wheel graphs
- Degree-based colouring bounds
- Petersen graph
- Directed graphs
- Arcs, loops and multidigraphs
- In-degree and out-degree
- Digraph size bounds
- Digraph adjacency matrices

**Networks: critical path and flows**

- Weighted directed graphs
- Task-dependency networks
- Directed acyclic graphs
- Earliest Finish Time
- Critical paths
- Latest Start Time
- Project scheduling and task delays
- Network flow problems
- Flow and capacity constraints
- Skew-symmetry
- Residual capacity and residual graphs
- Augmenting paths
- Ford-Fulkerson algorithm
- Maximum-flow theorem
- Max-Flow Min-Cut Theorem
- (s-t) cuts
- Edmonds-Karp algorithms
- Bipartite matching through flows
- Min-cost maximum flow (awareness)

### Visual direction

This laboratory should be especially interactive.

Potential experiments and visualisations:

- A graph editor where users can add, remove, connect and reposition vertices.
- Animated BFS and DFS, with nodes highlighting as they are visited and edges being drawn to show the traversal.
- Dijkstra's algorithm, showing tentative distances, visited vertices, the priority queue and the final shortest path.
- Prim's and Kruskal's algorithms constructing a minimum spanning tree, with edges appearing one at a time.
- Eulerian traversal, with an animated line being drawn through each edge.
- Hamiltonian paths and cycles, including a visual Knight's Tour.
- Bipartite graph colouring, with two colour classes visibly separated.
- Graph colouring experiments where colours are assigned to vertices and the chromatic number can be explored.
- Planarity experiments, where graph layouts can be manipulated and crossings identified.
- Adjacency and incidence matrices that update when the graph changes.
- Tree generation, spanning tree construction and DFS/BFS traversal.
- Network flow visualisations, with animated flow moving through edges, capacities filling and residual edges appearing.
- Critical path visualisations, with task durations and the longest dependency path highlighted.

The visual language should make the algorithms understandable without requiring lengthy explanations.

For example, Dijkstra's algorithm should look like a process happening on a graph, not a paragraph describing Dijkstra's algorithm.

A particularly desirable effect is an animated path being traced through the graph: nodes illuminate as they are visited, edges are progressively drawn, and the final route remains highlighted.

## C. Numerical Methods — MAPV112

### Topics to accommodate

- Horner's method
- Bisection method
- Regula Falsi method
- Newton-Raphson method
- Secant method
- Fixed Point iteration

### Visual direction

This laboratory should focus on functions, curves, approximations and convergence.

Potential experiments:

- A plotted function with its roots visible.
- Bisection: an interval shrinking around a root, with each iteration visibly reducing the search region.
- Regula Falsi: a secant line intersecting the x-axis, updating the interval.
- Newton-Raphson: tangent lines being drawn at successive approximations, showing convergence or divergence.
- Secant method: successive secant lines approaching a root.
- Fixed Point iteration: a cobweb diagram showing successive iterations between (y=f(x)) and (y=x).
- Horner's method: polynomial evaluation visualised as a sequence of operations.

Where appropriate, show the function, approximations, iteration count and error evolving together.

I particularly want the graphical behaviour to be prominent. Tangents, secants, intervals and approximation points should be animated rather than simply displayed as equations.

It should eventually be possible to change the function or initial values and observe how the method behaves.

## D. Algorithms and Programming — WRAV102

This laboratory should focus on computational processes and data manipulation.

### Topics to accommodate

**Programming foundations**

- GUI interfaces to applications
- Classes and objects
- Scope of attributes
- Arrays of objects
- IComparable
- Additional class methods
- Text files
- List class
- ArrayLists

**Sorting and searching**

- Bubble Sort
- Selection Sort
- Insertion Sort
- Binary Search
- Sorted state

**Data organisation**

- Indexing
- CompareTo
- Equals

### Visual direction

Potential experiments:

- Sorting algorithms manipulating an array of animated bars.
- Bubble Sort comparing adjacent elements and swapping them.
- Selection Sort highlighting the current minimum and moving it into position.
- Insertion Sort showing elements shifting to make room for insertion.
- Binary Search repeatedly highlighting the active search interval.
- Indexing visualisations showing how array/list elements are accessed.
- Object collections showing objects, their attributes and relationships.
- CompareTo and Equals demonstrations using objects and comparison results.
- List and ArrayList visualisations showing insertion, removal, indexing and resizing where relevant.

The sorting visualisations should ideally include:

- Comparisons
- Swaps and shifts
- Current indices
- Intermediate array states
- Operation counts
- Different input arrangements

Eventually, visitors should be able to compare algorithms on random, sorted, reversed and nearly sorted data.

Do not turn this into a generic programming tutorial. The emphasis is on making computational behaviour visible.

---

# 5. How to use these topic inventories

The lists above are the subject scope I want The Lab to accommodate. They are not a requirement to build every experiment immediately.

I want you to distinguish between:

**The complete topic inventory:** Everything the laboratory is intended to cover eventually.

**Featured experiments:** A smaller number of visually compelling experiments that can be highlighted on the website.

**Future placeholders:** Topics and experiments that have a defined place in the design but have not yet been implemented.

Do not try to display every topic as a large list on the landing page.

Instead, use the inventories to inform:

- The descriptions of each laboratory.
- The visual previews and illustrations on each card.
- Topic labels or small topic groupings.
- The intended content hierarchy of each destination.
- Future experiment placeholders.

The landing page should remain visually clean and compelling.

For example, the Graph Theory card might preview a small graph with an animated highlighted path, and mention shortest paths, spanning trees, traversal and networks. It does not need to display every theorem from the module.

The full topic inventory should remain available as a planning reference for future development.

# 6. Landing page sections

Repurpose the existing sections according to the following direction.

### Hero

Introduce The Lab and communicate its purpose.

The hero should establish that this is a place for interactive mathematical and computational exploration.

Retain the existing visual composition and animations wherever possible.

### About / Philosophy

Explain the relationship between mathematical theory, computational implementation and interactive experimentation.

Keep the writing concise. Avoid generic marketing language.

### Laboratory collection

This should become the central focus of the website.

Establish the four laboratory destinations, each with:

- A clear name.
- A concise description.
- A visual preview or placeholder.
- A selection of representative topics.
- A clear navigation link.

The cards should feel like gateways into distinct environments, not ordinary project portfolio cards.

### Future research / notes

If the existing template contains a writing, journal or feed section, consider repurposing it into a future research and notes area.

This could eventually contain mathematical explorations, technical write-ups, experiment findings and implementation notes.

Use intentional placeholders for now.

### Contact / Footer

Remove personal employment-oriented contact sections, availability statements and unrelated social links.

Rebrand the footer appropriately.

A GitHub link may remain if it makes sense as a link to the source code or project repository.

# 7. Placeholder philosophy

This is an early iteration.

I want placeholders to preserve the intended vision, even when the corresponding functionality does not exist yet.

Do not leave sections empty simply because the functionality has not been implemented.

Instead:

- Use meaningful descriptions of planned experiments.
- Establish the intended hierarchy and content structure.
- Indicate what visitors will eventually be able to do.
- Reserve space for future interactive visualisations, controls and mathematical explanations.
- Make placeholders look intentional and integrated into the existing design.

For example, a future Dijkstra experiment could have a graph preview, a source-node selector, a play/step control and a distance table.

Those controls may be represented as designed placeholders for now. They must not falsely imply that the algorithm already works.

**Never present an unimplemented feature as a working experiment.**

# 8. Future experiment design principles

Keep the following eventual experience in mind.

Where appropriate, experiments should provide:

- Interactive visualisations.
- Adjustable parameters and inputs.
- Play, pause, step and reset controls.
- Mathematical equations and reasoning.
- Source code.
- Execution traces and intermediate values.
- Visual feedback when inputs change.
- Comparisons between different algorithms or methods.

A particularly desirable feature is synchronisation between the visualisation and source code.

For example, when an algorithm visits a graph vertex, the corresponding code line could be highlighted and the relevant variable state displayed.

This is a future design direction, not something you need to implement in this task.

# 8a. Page and navigation model (current direction)

The site is organised around destinations, not a single long page:

- **Every experiment lives on its own page.** Clicking an experiment (for
  example "graph builder") navigates to a dedicated, full "toolbox" page for that
  experiment. The toolbox is where the real, hands-on interaction happens and
  should feel like a big, focused workspace — the graph/visualisation is the
  majority of the screen, with supporting panels around it.
- **The little boxes on the index and on each lab page are previews only.** They
  are non-interactive "eye candy": premade graphs/visualisations playing gentle
  random animations on a loop, purely for show. They reuse the same rendering
  code as the real experiment but accept no input.
- Keep the look and feel identical across previews, toolboxes and labs — same
  design language, typography, palette and motion.
- Toolboxes should adapt to every screen size (mobile, laptop, QHD, widescreen)
  and let the user collapse/minimise supporting panels with a clear animated
  affordance so the visualisation can take the whole stage.
- **The visualisation is independent of the panels.** The graph/visualisation
  fills the whole workbench and the tools/properties panels are absolute
  overlays. Opening or closing a panel must never resize, reflow or move the
  drawing — the user closes panels to work on the visualisation underneath.
  Panels start open on desktop and closed on mobile; on narrow screens they are
  mutually exclusive drawers.
- The workbench is framed by a narrow band of the animated background so the
  page never feels edge-to-edge on desktop. On mobile there is no frame at all.
  At every width the stage is a translucent glass sheet (same treatment as the
  header) so the background still reads through it.
- The ASCII background runs in a Web Worker with `OffscreenCanvas` where the
  browser allows it, so its per-frame ASCII pass does not compete with the
  graph canvas on the main thread. The worker also paints a pre-blurred copy of
  the ocean into a `.shark-glass` layer inside the workbench, so the glass is
  blurred off the main thread. It falls back to a 1x, 24fps-capped main-thread
  loop with `backdrop-filter` on `file://` and older browsers.
- **Two toolboxes now exist** and share the whole shell: `graph-builder` (draw
  and inspect) and `traversal` (search and replay). Both are plain pages —
  `labs/graph-builder.html` and `labs/traversal.html` — and both mount through a
  single `[data-experiment]` element.
- The traversal toolbox covers the MAPV101 graph processes: breadth first and
  depth first (frontier, visited set, tree edges, visit order), topological sort
  and the critical path (directed, in-degree zero first, longest path through a
  dag), dijkstra and level numbering / eccentricity (tentative distances,
  settling order, the reconstructed route), prim and kruskal (a tree grown one
  edge at a time, with rejected edges shown), eulerian and hamiltonian circuits
  (every edge once, every vertex once), max flow by augmenting paths
  (ford-fulkerson / edmonds-karp), and two colouring processes — bipartite
  two-colouring and a greedy chromatic colouring that reports how many colours
  the graph needs. The step list is a pure function of the graph, so the picture
  is always one step behind the mathematics and can be scrubbed in either
  direction.
- **Route processes take their ends from the user.** Dijkstra, the critical
  path, levels and max flow ask for a start and an end: the user clicks one
  vertex for each, the two are coloured apart while choosing, and the
  properties panel shows the pair above the list. Nothing is inferred silently —
  with no end chosen the readout still says which vertex will be used.
- A bipartite conflict is total: the whole graph, vertices and links, turns red,
  so a non-bipartite graph is unmistakable.
- Presets are weighted so the cost-based processes have something to reason
  about; the unweighted processes ignore the weights entirely. Directed presets
  (`dag`, `flow`, `network`) exist for the processes that need direction.
- **Presets belong to experiments.** A single catalogue in `graph.js` carries
  tags, and each toolbox asks for its own slice: the graph builder takes the
  small structural graphs, the traversal toolbox takes everything including the
  larger ones and the directed networks. Future experiments pick their own tags
  rather than editing a shared list.
- Overlay motion is change-driven, not continuous: a role change dips the
  emphasis and the current node blooms once. An idle stage therefore holds a
  locked 16.7 ms frame even at QHD, which a permanent pulse did not.

# 9. Scope and implementation constraints

For this iteration:

- Only modify `laboratory-main/index.html`.
- Do not unnecessarily restructure the repository.
- Do not introduce dependencies or frameworks without a clear reason.
- Do not remove existing functionality unless it is directly related to the old template identity.
- Preserve existing animations and complex visual implementations wherever possible.
- Do not fabricate working experiments or functional pages.
- Establish sensible navigation links to the planned laboratory destinations.
- Use appropriate placeholders where those destinations or features do not yet exist.
- Ensure the resulting page remains responsive and functional.

This is an initial transformation, not the finished website.

Prioritise the website's identity, structure, navigation and visual direction over implementing complex functionality.

# 10. Suggestions and observations

After completing the requested changes, provide a separate section containing:

- Existing design elements you recommend preserving.
- Elements that could eventually be adapted to fit The Lab.
- Elements that may eventually benefit from replacement.
- Suggestions for future visual features and interactions.
- Which topics would make the strongest first experiments, based on visual potential and implementation complexity.
- Any structural decisions that may create problems as the project grows.

Do not implement speculative redesigns without first explaining them.

**The objective is to repurpose a design I already like into the foundation of a much larger project. Preserve its visual quality, communicate the full academic scope, and establish placeholders that make the future direction obvious without pretending the work is already finished.**