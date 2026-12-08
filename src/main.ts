// The entry point: the canvas the scene will be drawn on, and the runtime that holds the scene.
// Nothing dispatches events yet; input and drawing come with the next steps (see README.md).

import './style.css'
import { createRuntime } from './core/runtime.ts'
import { emptyScene } from './scene/scene.ts'
import { createSceneUpdate } from './scene/update.ts'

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
