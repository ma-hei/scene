// What a drawer is: the code that draws one kind of shape. The renderer (renderer.ts) owns the
// canvas and hands each drawer the batches of its kind, in drawing order; how a drawer draws them
// (its shaders, its buffers, its blending) is its own business.
//
//   export const circleDrawer: DrawerFactory<Circle> = (gl) => ({
//     kind: 'circle',
//     draw(shapes, frame) { ... },
//     dispose() { ... },
//   })
//   createRenderer(canvas, [circleDrawer])

import type { Shape } from '../scene/appearance.ts'
import type { CameraMatrices } from './camera.ts'
import type { PlacedShape } from './shapes.ts'

/** What every drawer gets with each batch. */
export interface Frame {
  readonly gl: WebGL2RenderingContext
  /** The canvas in CSS pixels (the units of the scene). */
  readonly width: number
  readonly height: number
  /** Device pixels per CSS pixel. */
  readonly pixelRatio: number
  /** Milliseconds, from the frame loop: for what moves by itself (wobbling, pulsing). */
  readonly time: number
  /** How scene positions reach the screen: vertex shaders use camera.viewProjection. */
  readonly camera: CameraMatrices
}

export interface ShapeDrawer<S extends Shape> {
  readonly kind: S['kind']
  /**
   * For shapes that turn or repeat by themselves: how fast their phase advances, in turns per
   * second, read from the shape (animation.ts adds it up; draw() gets it as each shape's phase).
   */
  rate?(shape: S): number
  /** Draws these shapes, all of this drawer's kind, over what's drawn already. */
  draw(shapes: readonly PlacedShape<S>[], frame: Frame): void
  /** Frees what it put on the GPU. */
  dispose(): void
}

/** Makes a drawer for a WebGL2 context: shaders are compiled and buffers made here, once. */
export type DrawerFactory<S extends Shape> = (gl: WebGL2RenderingContext) => ShapeDrawer<S>

/** A drawer for any one kind of shape (the renderer's list holds drawers of different kinds). */
export type AnyDrawerFactory = { [K in Shape['kind']]: DrawerFactory<Extract<Shape, { kind: K }>> }[Shape['kind']]
