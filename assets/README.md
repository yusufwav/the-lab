# assets

Asset workflow for the lab. Keep source files here rather than inlining them in pages, so previews can be reused, replaced and cached independently.

## structure

- `previews/` — one illustrative SVG per laboratory, named after the laboratory slug.
- `previews/experiments/<lab-slug>/` — experiment-specific previews, grouped by laboratory.
- future folders should follow the same pattern: `icons/`, `diagrams/`, `media/`, each with kebab-case filenames.

## svg conventions

- use a `viewBox` and no fixed `width`/`height` so the asset can be cropped with `object-fit`.
- lab and experiment previews use `320 180`; small bench strips use `320 44`.
- previews are illustrative, so use neutral strokes (`#a3a3a3`, `#d4d4d4`) that remain visible in every theme. Accent colour belongs to the page, not the asset.
- keep decorative SVGs out of the accessibility tree at the use site: `alt=""` and `aria-hidden="true"`.
- SMIL animation is allowed for small loops; keep it subtle and avoid animating large paths.
- do not put essential information only inside an SVG. The page copy must carry the meaning.

## referencing

From `index.html`:

```html
<img src="assets/previews/graph-theory.svg" alt="" aria-hidden="true" loading="lazy"/>
```

From a page in `labs/`:

```html
<img src="../assets/previews/experiments/graph-theory/graph-builder.svg" alt="" aria-hidden="true" loading="lazy"/>
```

When an experiment becomes interactive, its canvas is the experiment. The SVG preview stays as the card thumbnail and the empty-bench illustration.
