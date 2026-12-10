// The entry point: the canvas, the runtime that holds the scene, and the view that draws the
// scene every frame. Input comes with the next steps (see README.md).

import './style.css'
import { createRuntime } from './core/runtime.ts'
import { circle, sphereGrid } from './scene/appearance.ts'
import type { Color } from './scene/appearance.ts'
import { createObject, emptyScene } from './scene/scene.ts'
import { createSceneUpdate } from './scene/update.ts'
import { startFrameLoop } from './view/frameLoop.ts'
import { circleDrawer } from './view/drawers/circle.ts'
import { sphereGridDrawer } from './view/drawers/sphereGrid.ts'
import { createRenderer } from './view/renderer.ts'
import { placedShapes } from './view/shapes.ts'

const BACKGROUND: Color = [0.035, 0.035, 0.043, 1]    // #09090b, as the page behind the canvas

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('index.html has no #app element')
const canvas = document.createElement('canvas')
app.append(canvas)

const runtime = createRuntime({
  model: emptyScene(),
  update: createSceneUpdate([]),   // no behaviours yet
  perform: () => {},               // so no effects either
})

// While developing: every event and the scene after it, in the browser's console.
if (import.meta.env.DEV) runtime.subscribe((scene, event) => console.debug(event.type, event, scene))

// The view: it reads the latest scene every frame and never changes it. One drawer per kind of
// shape the scene uses.
const renderer = createRenderer(canvas, [circleDrawer, sphereGridDrawer])
startFrameLoop((time) => renderer.draw(placedShapes(runtime.model()), BACKGROUND, time))

// Something to look at until there's input: a red circle in the middle, with a smaller one
// overlapping it (to see the drawing order and the smooth edges).
runtime.dispatch({
  type: 'add',
  object: createObject('example', {
    position: { x: innerWidth / 2, y: innerHeight / 2 },
    appearance: [circle(80, [0.86, 0.15, 0.15, 1]), circle(30, [1, 1, 1, 0.6], { x: 50, y: -50 })],
  }),
})

// A second object, of another kind: a sphere made of lines, turning around its vertical axis.
runtime.dispatch({
  type: 'add',
  object: createObject('globe', {
    position: { x: innerWidth / 2 - 220, y: innerHeight / 2 },
    appearance: [sphereGrid(110, [0.55, 0.8, 1, 1], { spin: 0.1, meridians: 12, parallels: 5 })],
  }),
})
