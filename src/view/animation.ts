// Animation: the model says what each shape should look like now; the view eases towards it.
//
//   const animator = createAnimator({ settleMs: 250, rates: { sphereGrid: (s) => s.spin } })
//   const shown = animator.step(placedShapes(scene), time)     // every frame, before drawing
//
// The model changes in jumps: update() sets a radius from 80 to 90, a position from here to
// there, at once. Drawn as it is, the shape would jump too. The animator remembers what it showed
// last, per shape, and each frame moves it part of the way towards what the model says now, so
// changes play out smoothly. Every number in a shape is eased (sizes, positions, colours, offsets,
// speeds); anything else (its kind) is taken as it is.
//
// It also keeps each shape's phase: how far something that turns or repeats by itself has come
// (in turns, 0 to 1). A rate per kind of shape says how fast (turns per second, read from the
// shape, eased like everything else), and the phase is added up frame by frame. So a change of
// speed speeds the turning up or slows it down from where it is, instead of jumping.
//
// What the animator remembers is the view's, not the model's: the model stays plain data, and a
// shape that appears for the first time is shown as it is, without easing in from anywhere.

import type { Shape } from '../scene/appearance.ts'
import type { PlacedShape } from './shapes.ts'

/** How fast a shape's phase advances, in turns per second. */
export type Rate<S extends Shape> = (shape: S) => number

/** Rates by kind of shape; kinds without one keep phase 0. */
export type Rates = { [K in Shape['kind']]?: Rate<Extract<Shape, { kind: K }>> }

export interface Animator {
  /** The shapes as they should be shown at this time (milliseconds, from the frame loop). */
  step(placed: readonly PlacedShape[], time: number): PlacedShape[]
}

interface Shown {
  shape: Shape
  at: PlacedShape['at']
  phase: number
}

export function createAnimator({ settleMs = 250, rates = {} }: { settleMs?: number; rates?: Rates } = {}): Animator {
  // Easing towards the target: each millisecond closes the same share of the gap, so it looks the
  // same at any frame rate. After settleMs, about 95 % of a change is done (3 time constants).
  const timeConstant = settleMs / 3
  let memory = new Map<string, Shown>()
  let lastTime: number | undefined

  return {
    step(placed, time) {
      const elapsed = lastTime === undefined ? 0 : Math.max(0, time - lastTime)
      lastTime = time
      const share = elapsed === 0 ? 0 : 1 - Math.exp(-elapsed / timeConstant)

      const next = new Map<string, Shown>()
      const result = placed.map((p) => {
        const key = `${p.object}#${p.index}`
        const before = memory.get(key)
        let shown: Shown
        if (!before || before.shape.kind !== p.shape.kind) {
          shown = { shape: p.shape, at: p.at, phase: 0 }                 // new: shown as it is
        } else {
          const shape = ease(before.shape, p.shape, share)
          const rate = rateOf(rates, shape)
          shown = { shape, at: ease(before.at, p.at, share), phase: wrap(before.phase + rate * elapsed / 1000) }
        }
        next.set(key, shown)
        return { ...p, shape: shown.shape, at: shown.at, phase: shown.phase } as PlacedShape
      })
      memory = next                     // shapes that are gone are forgotten
      return result
    },
  }
}

/** The rate for this shape's kind (the one place where the kind picks the function). */
function rateOf(rates: Rates, shape: Shape): number {
  const rate = rates[shape.kind] as Rate<Shape> | undefined
  return rate ? rate(shape) : 0
}

/** 0 to 1: a phase is in turns, and only the part of a turn matters (keeps numbers small for the GPU). */
function wrap(phase: number): number {
  return phase - Math.floor(phase)
}

/**
 * Part of the way from `from` to `to`: numbers by `share` (0: stay, 1: arrive), arrays and plain
 * objects field by field, anything else (strings, a changed structure) is `to` at once. Very small
 * gaps are closed, so a shape at rest is exactly what the model says.
 */
export function ease<T>(from: T, to: T, share: number): T {
  if (typeof to === 'number' && typeof from === 'number') {
    const gap = to - from
    return (Math.abs(gap) < 1e-4 ? to : from + gap * share) as T
  }
  if (Array.isArray(to) && Array.isArray(from) && from.length === to.length) {
    return to.map((value, i) => ease(from[i], value, share)) as T
  }
  if (isPlainObject(to) && isPlainObject(from)) {
    const result: Record<string, unknown> = {}
    for (const key of Object.keys(to)) result[key] = ease(from[key], to[key], share)
    return result as T
  }
  return to
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
