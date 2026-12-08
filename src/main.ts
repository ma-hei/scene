// The entry point. For now only the canvas the scene will be drawn on; the next steps add the
// model, the events, update() and the view (see README.md).

import './style.css'

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('index.html has no #app element')
const canvas = document.createElement('canvas')
app.append(canvas)
