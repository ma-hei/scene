# Scene

A foundation for interactive scenes in the browser, built as model, events, update and view
(README.md explains the architecture and holds the plan of steps). Plain TypeScript with Vite and
WebGL2; no React.

## How we work

- **The project is built step by step, following the plan in README.md.** One step at a time;
  each step small enough to review on its own, with the page working after it.
- **Never commit before the user has reviewed the code.** Finish a step, run the checks (below),
  then stop with the changes uncommitted, report what changed, how it was checked, the files in a
  sensible review order, and decisions worth a look. Commit only when the user says so, as one
  commit per step ("Scene step N: ..."), and mark the step "done" in README.md's table ("in review"
  while it waits).
- **The user pushes to GitHub themselves** (git@github.com:ma-hei/Scene.git, branch main).
- Unrelated changes (tidying, docs) go in their own commit, not into a step.
- When the user asks how something works, explain it; don't change code unless asked.

## Commands

```bash
npm install          # once
npm run dev          # http://localhost:5174
npm test             # Vitest, no browser needed
npm run build        # type-checks (tsc) and builds
npm run example      # examples/behaviours.ts in the terminal: a dispatch traced step by step
```

Checks before handing over a step: `npm test`, `npm run build`, `npm run example`, and for anything
visible a look at the page in the browser (no console errors). Shaders can't be unit-tested; check
them in the browser.

## The architecture's rules

- **The model is plain data, never changed in place.** Helpers return new values; unchanged parts
  are reused. No functions or classes in the model.
- **`update` is pure.** It returns the next model and a list of effects. It never touches the
  outside world (timers, devices, servers, audio); `perform` does, and reports back with events.
- **The runtime** (`src/core/runtime.ts`) handles one event at a time: update, then listeners, then
  effects; events dispatched meanwhile are queued. It knows nothing about scenes.
- **Behaviours** (`src/scene/behaviour.ts`) are how functionality reaches objects: their own data
  on each object, the events they react to, and a reaction (new data, position, appearance,
  effects, events). They change only their own object and never know each other; they work
  together through events, which `createSceneUpdate` (`src/scene/update.ts`) handles within the
  same update. "add" and "remove" are the scene's own event types.
- **Events vs effects:** an event says something happened and goes into `update`; an effect is a
  job for the outside world and comes out of it.
- **The view only reads the model.** Every frame: place the shapes, ease them towards what the
  model says (`src/view/animation.ts`: easing, and phases for what turns by itself), cut them into
  batches by kind, and hand each batch to its kind's drawer. The view's memory (eased values,
  phases) stays in the view, never in the model.
- **A new kind of shape** = a type in `src/scene/appearance.ts` (added to the `Shape` union) plus a
  drawer in `src/view/drawers/`, registered in `main.ts`. The renderer knows no kind of shape.
- **Drawers** own their shaders, buffers and GPU state (they set blending themselves), position
  everything through `frame.camera.viewProjection`, and output premultiplied colour.
- Units are CSS pixels, (0, 0) top left, y downwards (the screen camera).
- `src/demo.ts` and the timer in `main.ts` are a temporary demo until input exists (step 6) and
  sources (step 7).

## Code style

- Small modules, each starting with a comment that says what it is for and how to use it (a short
  usage example where it helps).
- Comments in plain English that explain the why, not the what; match the density of the
  surrounding code.
- Strict TypeScript (tsconfig.json): no `any`; `!` (non-null assertion) avoided in favour of
  explicit checks; type casts only where unavoidable, in one place, with a comment saying why it's
  safe. Discriminated unions instead of enums (`erasableSyntaxOnly`).
- Imports with the `.ts` extension; type-only imports as `import type`.
- Tests next to the code (`*.test.ts`), written so they also show how the code is used.
