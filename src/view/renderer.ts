// Draws the scene's shapes on a canvas with WebGL2, through drawers: one per kind of shape
// (drawer.ts, drawers/). The renderer itself knows no kind of shape. It keeps the canvas at its
// size on the page, clears it, eases the shapes towards what the model says (animation.ts, with
// the drawers' rates for what turns by itself), and hands each batch of shapes to its kind's
// drawer, in drawing order.
//
//   const renderer = createRenderer(canvas, [circleDrawer])
//   renderer.draw(placedShapes(scene), background, time)   // every frame
//   renderer.dispose()
//
// The canvas is sized in device pixels (CSS pixels × devicePixelRatio), so edges stay sharp on
// dense screens; the drawers get both, and the scene's units stay CSS pixels. The drawers also get
// the camera (camera.ts): for now always the screen camera.

import type { Color } from '../scene/appearance.ts'
import { createAnimator } from './animation.ts'
import type { Rates } from './animation.ts'
import { screenCamera } from './camera.ts'
import type { AnyDrawerFactory, Frame, ShapeDrawer } from './drawer.ts'
import { batches } from './shapes.ts'
import type { PlacedShape } from './shapes.ts'

export interface Renderer {
  draw(shapes: readonly PlacedShape[], background: Color, time: number): void
  dispose(): void
}

export function createRenderer(
  canvas: HTMLCanvasElement,
  factories: readonly AnyDrawerFactory[],
  { settleMs }: { settleMs?: number } = {},
): Renderer {
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false })
  if (!gl) throw new Error("this browser can't draw with WebGL2")

  // Keyed by kind. Typed for any shape: each drawer only ever gets batches of its own kind
  // (batches() cuts by kind, the lookup below is by kind).
  const drawers = new Map<string, ShapeDrawer<PlacedShape['shape']>>()
  for (const factory of factories) {
    const drawer = factory(gl)
    if (drawers.has(drawer.kind)) throw new Error(`two drawers for "${drawer.kind}"`)
    drawers.set(drawer.kind, drawer)
  }

  const rates: Record<string, (shape: PlacedShape['shape']) => number> = {}
  for (const drawer of drawers.values()) if (drawer.rate) rates[drawer.kind] = drawer.rate.bind(drawer)
  const animator = createAnimator({ settleMs, rates: rates as Rates })

  return {
    draw(shapes, background, time) {
      // The canvas follows its size on the page; checked every frame, it's cheap.
      const pixelRatio = devicePixelRatio || 1
      const width = Math.max(1, Math.round(canvas.clientWidth * pixelRatio))
      const height = Math.max(1, Math.round(canvas.clientHeight * pixelRatio))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      gl.viewport(0, 0, width, height)
      const [r, g, b, a] = background
      gl.clearColor(r * a, g * a, b * a, a)               // premultiplied, like everything drawn
      gl.clear(gl.COLOR_BUFFER_BIT)

      const cssWidth = width / pixelRatio
      const cssHeight = height / pixelRatio
      const camera = screenCamera(cssWidth, cssHeight)      // the only camera so far (camera.ts)
      const frame: Frame = { gl, width: cssWidth, height: cssHeight, pixelRatio, time, camera }
      for (const batch of batches(animator.step(shapes, time))) {
        const drawer = drawers.get(batch.kind)
        if (!drawer) throw new Error(`no drawer for shapes of kind "${batch.kind}"`)
        drawer.draw(batch.shapes, frame)
      }
    },

    dispose() {
      for (const drawer of drawers.values()) drawer.dispose()
      drawers.clear()
    },
  }
}
