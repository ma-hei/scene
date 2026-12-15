// The entry point: the canvas, the runtime that holds the scene, and the view that draws the
// scene every frame, easing every change (view/animation.ts). Input comes with the next step
// (see README.md); until then, demo.ts changes the scene every 2 seconds.

import './style.css'
import { createRuntime } from './core/runtime.ts'
import { circle, sphereGrid } from './scene/appearance.ts'
import type { Color } from './scene/appearance.ts'
import { createObject, emptyScene } from './scene/scene.ts'
import { createSceneUpdate } from './scene/update.ts'
import { alternating } from './demo.ts'
import type { Look, Toggle } from './demo.ts'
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
  update: createSceneUpdate<Toggle>([alternating.rule]),   // only the demo's behaviour so far
  perform: () => {},                                       // no effects yet
})

// While developing: every event and the scene after it, in the browser's console.
if (import.meta.env.DEV) runtime.subscribe((scene, event) => console.debug(event.type, event, scene))

// The view: it reads the latest scene every frame and never changes it. One drawer per kind of
// shape the scene uses.
const renderer = createRenderer(canvas, [circleDrawer, sphereGridDrawer])
startFrameLoop((time) => renderer.draw(placedShapes(runtime.model()), BACKGROUND, time))

// Something to look at until there's input (demo.ts): two objects that switch between two looks
// every 2 seconds. The model jumps from one look to the other; the view eases between them: size,
// position, colour, and the globe's speed of turning.
const middle = { x: innerWidth / 2, y: innerHeight / 2 }
const RED: Color = [0.86, 0.15, 0.15, 1]
const ORANGE: Color = [0.98, 0.55, 0.1, 1]
const WHITE: Color = [1, 1, 1, 0.6]

const circles: [Look, Look] = [
  { position: middle, appearance: [circle(80, RED), circle(30, WHITE, { x: 50, y: -50 })] },
  { position: { x: middle.x + 120, y: middle.y + 40 }, appearance: [circle(55, ORANGE), circle(22, WHITE, { x: -40, y: 35 })] },
]
const globes: [Look, Look] = [
  { position: { x: middle.x - 220, y: middle.y }, appearance: [sphereGrid(110, [0.55, 0.8, 1, 1], { spin: 0.05 })] },
  { position: { x: middle.x - 220, y: middle.y }, appearance: [sphereGrid(80, [0.5, 1, 0.6, 1], { spin: 0.5 })] },
]

for (const [id, looks] of [['example', circles], ['globe', globes]] as const) {
  const object = createObject(id, looks[0])
  runtime.dispatch({ type: 'add', object: alternating.attach(object, { looks, showing: 0 }) })
}
setInterval(() => runtime.dispatch({ type: 'toggle' }), 2000)
