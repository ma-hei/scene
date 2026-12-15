// From the scene to what's drawn: every object's shapes, in drawing order, each with its place on
// the screen (the object's position plus the shape's offset). Then cut into batches: runs of
// consecutive shapes of the same kind, which one drawer can draw in one go. Pure, so it can be
// tested without a browser; the renderer (renderer.ts) hands the batches to the drawers.

import type { Shape, Vec2 } from '../scene/appearance.ts'
import type { ObjectId, Scene } from '../scene/scene.ts'

/** A shape and where it is on the screen (CSS pixels). */
export interface PlacedShape<S extends Shape = Shape> {
  readonly shape: S
  readonly at: Vec2
  /** The object it belongs to, and its place in that object's appearance. */
  readonly object: ObjectId
  readonly index: number
  /**
   * For what turns or repeats by itself (a spin, a wobble): how far it has come, in turns, 0 to 1.
   * The animation (animation.ts) advances it at the speed the shape's drawer reads from the shape.
   */
  readonly phase: number
}

export function placedShapes(scene: Scene): PlacedShape[] {
  const placed: PlacedShape[] = []
  for (const object of scene.objects) {
    object.appearance.forEach((shape, index) => {
      placed.push({
        shape,
        at: { x: object.position.x + shape.offset.x, y: object.position.y + shape.offset.y },
        object: object.id,
        index,
        phase: 0,
      })
    })
  }
  return placed
}

/** Consecutive shapes of the same kind, in drawing order. */
export interface Batch {
  readonly kind: Shape['kind']
  readonly shapes: readonly PlacedShape[]
}

/**
 * The placed shapes cut wherever the kind changes: [circle, circle, path, circle] gives three
 * batches. Not sorted by kind, because the drawing order has to stay as it is.
 */
export function batches(placed: readonly PlacedShape[]): Batch[] {
  const result: { kind: Shape['kind']; shapes: PlacedShape[] }[] = []
  for (const p of placed) {
    const last = result.at(-1)
    if (last && last.kind === p.shape.kind) last.shapes.push(p)
    else result.push({ kind: p.shape.kind, shapes: [p] })
  }
  return result
}
