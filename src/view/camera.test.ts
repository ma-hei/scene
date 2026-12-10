import { describe, expect, it } from 'vitest'
import { IDENTITY, orthographic, project, screenCamera } from './camera.ts'
import type { Mat4 } from './camera.ts'

/** Where (x, y) lands on the screen, in clip space (depth left out). */
const onScreen = (m: Mat4, x: number, y: number) => project(m, x, y).slice(0, 2)

describe('the screen camera', () => {
  const { view, projection, viewProjection } = screenCamera(800, 600)

  it('maps the top left corner to the top left of clip space (-1, 1)', () => {
    expect(onScreen(viewProjection, 0, 0)).toEqual([-1, 1])
  })

  it('maps the bottom right corner to (1, -1): y grows downwards on the screen', () => {
    expect(onScreen(viewProjection, 800, 600)).toEqual([1, -1])
  })

  it('maps the middle to the middle', () => {
    const [x, y] = onScreen(viewProjection, 400, 300)
    expect(x).toBeCloseTo(0)
    expect(y).toBeCloseTo(0)
  })

  it('has no view of its own: view is the identity, viewProjection is the projection', () => {
    expect(view).toBe(IDENTITY)
    expect(viewProjection).toBe(projection)
  })
})

describe('orthographic', () => {
  it('with y upwards (top > bottom), maps the top to +1', () => {
    const m = orthographic(-10, 10, 5, -5)
    expect(onScreen(m, -10, 5)).toEqual([-1, 1])
    expect(onScreen(m, 10, -5)).toEqual([1, -1])
  })

  it('maps near to -1 and far to +1 in depth', () => {
    const m = orthographic(0, 1, 0, 1, 0, 10)
    expect(project(m, 0, 0, 0)[2]).toBeCloseTo(-1)
    expect(project(m, 0, 0, -10)[2]).toBeCloseTo(1)
  })
})
