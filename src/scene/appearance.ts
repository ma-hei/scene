// How objects look, as plain data in the model: a list of shapes per object, each placed relative
// to the object's position. The view (view/) draws them; the model never draws anything itself.
//
// Units are CSS pixels, with (0, 0) at the top left of the screen and y growing downwards, like
// the browser's own coordinates (pointer events use them too).
//
// Every shape has a kind, and every kind has a drawer in the view (view/drawers/) that knows how
// to draw it. A new kind of shape is a new type here, added to Shape, plus its drawer: nothing
// else changes. For now there is one kind, a filled circle.

export interface Vec2 {
  readonly x: number
  readonly y: number
}

/** Red, green, blue and opacity, each from 0 to 1. */
export type Color = readonly [r: number, g: number, b: number, a: number]

/** What every kind of shape has. */
export interface ShapeBase {
  readonly kind: string
  /** Where the shape sits, relative to the object's position (for a circle: its centre). */
  readonly offset: Vec2
}

/** Every kind of shape there is. */
export type Shape = Circle | SphereGrid

export interface Circle extends ShapeBase {
  readonly kind: 'circle'
  readonly radius: number
  readonly color: Color
}

/**
 * A sphere drawn as a grid of lines (meridians from pole to pole, parallels around it), seen
 * through: the lines on the far side show fainter. It turns around its vertical axis by itself.
 */
export interface SphereGrid extends ShapeBase {
  readonly kind: 'sphereGrid'
  readonly radius: number
  readonly color: Color
  /** Turns per second around the vertical axis; negative: the other way. */
  readonly spin: number
  /** Lines from pole to pole. */
  readonly meridians: number
  /** Lines around the sphere, between the poles. */
  readonly parallels: number
}

export const ORIGIN: Vec2 = { x: 0, y: 0 }

export function circle(radius: number, color: Color, offset: Vec2 = ORIGIN): Circle {
  return { kind: 'circle', offset, radius, color }
}

export function sphereGrid(
  radius: number,
  color: Color,
  { spin = 0.1, meridians = 12, parallels = 5, offset = ORIGIN }:
    { spin?: number; meridians?: number; parallels?: number; offset?: Vec2 } = {},
): SphereGrid {
  return { kind: 'sphereGrid', offset, radius, color, spin, meridians, parallels }
}
