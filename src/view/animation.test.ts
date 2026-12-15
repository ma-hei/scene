import { describe, expect, it } from 'vitest'
import { circle, sphereGrid } from '../scene/appearance.ts'
import type { Circle, Shape, SphereGrid } from '../scene/appearance.ts'
import { createAnimator, ease } from './animation.ts'
import type { PlacedShape } from './shapes.ts'

const RED = [1, 0, 0, 1] as const
const BLUE = [0, 0, 1, 1] as const

const placed = (shape: Shape, x = 0, object = 'a', index = 0): PlacedShape =>
  ({ shape, at: { x, y: 0 }, object, index, phase: 0 })

const radiusOf = (shown: PlacedShape[]) => (shown[0].shape as Circle).radius

describe('ease', () => {
  it('moves numbers part of the way', () => {
    expect(ease(0, 10, 0.5)).toBe(5)
    expect(ease(0, 10, 0)).toBe(0)
    expect(ease(0, 10, 1)).toBe(10)
  })

  it('goes into arrays and objects, field by field', () => {
    expect(ease({ x: 0, y: 10 }, { x: 10, y: 10 }, 0.5)).toEqual({ x: 5, y: 10 })
    expect(ease([0, 0, 0, 1], [1, 0, 0, 1], 0.25)).toEqual([0.25, 0, 0, 1])
  })

  it('takes what is not a number as it is', () => {
    expect(ease({ kind: 'a', r: 0 }, { kind: 'b', r: 10 }, 0.5)).toEqual({ kind: 'b', r: 5 })
  })

  it('closes tiny gaps, so a shape at rest is exactly what the model says', () => {
    expect(ease(9.99999, 10, 0.5)).toBe(10)
  })
})

describe('the animator', () => {
  it('shows a new shape as it is', () => {
    const animator = createAnimator()
    expect(radiusOf(animator.step([placed(circle(80, RED))], 0))).toBe(80)
  })

  it('eases a change: part of the way soon, about all of it after settleMs', () => {
    const animator = createAnimator({ settleMs: 300 })
    animator.step([placed(circle(80, RED))], 0)
    const soon = radiusOf(animator.step([placed(circle(100, RED))], 16))
    expect(soon).toBeGreaterThan(80)
    expect(soon).toBeLessThan(90)
    const later = radiusOf(animator.step([placed(circle(100, RED))], 300))
    expect(later).toBeGreaterThan(98)
  })

  it('looks the same at any frame rate', () => {
    const fast = createAnimator({ settleMs: 300 })
    const slow = createAnimator({ settleMs: 300 })
    fast.step([placed(circle(0, RED))], 0)
    slow.step([placed(circle(0, RED))], 0)
    let fastRadius = 0
    for (let t = 10; t <= 100; t += 10) fastRadius = radiusOf(fast.step([placed(circle(100, RED))], t))
    const slowRadius = radiusOf(slow.step([placed(circle(100, RED))], 100))
    expect(fastRadius).toBeCloseTo(slowRadius, 6)
  })

  it('eases positions and colours too', () => {
    const animator = createAnimator({ settleMs: 300 })
    animator.step([placed(circle(10, RED), 0)], 0)
    const [shown] = animator.step([placed(circle(10, BLUE), 100)], 50)
    expect(shown.at.x).toBeGreaterThan(0)
    expect(shown.at.x).toBeLessThan(100)
    const color = (shown.shape as Circle).color
    expect(color[0]).toBeLessThan(1)                 // less red
    expect(color[2]).toBeGreaterThan(0)              // more blue
  })

  it('starts over when a shape changes its kind', () => {
    const animator = createAnimator()
    animator.step([placed(circle(10, RED))], 0)
    const [shown] = animator.step([placed(sphereGrid(50, BLUE))], 16)
    expect(shown.shape).toEqual(sphereGrid(50, BLUE))
  })

  it('forgets shapes that are gone: one that comes back is shown as it is', () => {
    const animator = createAnimator()
    animator.step([placed(circle(10, RED))], 0)
    animator.step([], 16)
    expect(radiusOf(animator.step([placed(circle(50, RED))], 32))).toBe(50)
  })

  it('keeps shapes of different objects apart', () => {
    const animator = createAnimator({ settleMs: 300 })
    animator.step([placed(circle(10, RED), 0, 'a'), placed(circle(20, RED), 0, 'b')], 0)
    const shown = animator.step([placed(circle(10, RED), 0, 'a'), placed(circle(20, RED), 0, 'b')], 16)
    expect(shown.map((s) => (s.shape as Circle).radius)).toEqual([10, 20])
  })

  describe('phases', () => {
    const rates = { sphereGrid: (s: SphereGrid) => s.spin }
    const globe = (spin: number) => placed(sphereGrid(50, BLUE, { spin }))

    it('advance at the rate the shape asks for, in turns per second', () => {
      const animator = createAnimator({ rates })
      animator.step([globe(0.5)], 0)
      expect(animator.step([globe(0.5)], 500)[0].phase).toBeCloseTo(0.25)
      expect(animator.step([globe(0.5)], 1000)[0].phase).toBeCloseTo(0.5)
    })

    it('stay between 0 and 1', () => {
      const animator = createAnimator({ rates })
      animator.step([globe(1)], 0)
      expect(animator.step([globe(1)], 1250)[0].phase).toBeCloseTo(0.25)
    })

    it("go on from where they are when the speed changes: the turn doesn't jump", () => {
      const animator = createAnimator({ rates, settleMs: 300 })
      animator.step([globe(0.1)], 0)
      const before = animator.step([globe(0.1)], 1000)[0].phase          // 0.1 turns
      const after = animator.step([globe(1)], 1016)[0].phase              // 16 ms later, faster
      expect(after - before).toBeGreaterThan(0)
      expect(after - before).toBeLessThan(0.02)                           // a small step, not a jump
    })

    it('stay at 0 for kinds without a rate', () => {
      const animator = createAnimator({ rates })
      animator.step([placed(circle(10, RED))], 0)
      expect(animator.step([placed(circle(10, RED))], 1000)[0].phase).toBe(0)
    })
  })
})
