import { describe, expect, it } from 'vitest'
import { circle } from '../scene/appearance.ts'
import { addObject, createObject, emptyScene } from '../scene/scene.ts'
import { batches, placedShapes } from './shapes.ts'
import type { PlacedShape } from './shapes.ts'

const RED = [1, 0, 0, 1] as const
const BLUE = [0, 0, 1, 1] as const

describe('placedShapes', () => {
  it('places each shape at its object position plus its offset', () => {
    const big = circle(10, RED)
    const small = circle(4, BLUE, { x: -20, y: 5 })
    const scene = addObject(emptyScene(), createObject('a', { position: { x: 100, y: 50 }, appearance: [big, small] }))
    expect(placedShapes(scene)).toEqual([
      { shape: big, at: { x: 100, y: 50 }, object: 'a', index: 0, phase: 0 },
      { shape: small, at: { x: 80, y: 55 }, object: 'a', index: 1, phase: 0 },
    ])
  })

  it("keeps the drawing order: objects in order, and each object's shapes in order", () => {
    let scene = addObject(emptyScene(), createObject('below', { appearance: [circle(1, RED), circle(2, RED)] }))
    scene = addObject(scene, createObject('above', { appearance: [circle(3, BLUE)] }))
    expect(placedShapes(scene).map((p) => p.shape.radius)).toEqual([1, 2, 3])
  })

  it('draws nothing for objects without an appearance', () => {
    const scene = addObject(emptyScene(), createObject('invisible', { position: { x: 5, y: 5 } }))
    expect(placedShapes(scene)).toEqual([])
  })
})

describe('batches', () => {
  // Only circles exist so far; a made-up second kind shows how batches are cut. The cast is only
  // for this test: Shape doesn't have a "square" yet.
  const placed = (kind: string, n: number) =>
    ({ shape: { ...circle(n, RED), kind }, at: { x: 0, y: 0 }, object: String(n), index: 0, phase: 0 }) as unknown as PlacedShape

  it('puts consecutive shapes of the same kind together', () => {
    const result = batches([placed('circle', 1), placed('circle', 2)])
    expect(result.map((b) => [b.kind, b.shapes.length])).toEqual([['circle', 2]])
  })

  it('starts a new batch wherever the kind changes, keeping the drawing order', () => {
    const result = batches([placed('circle', 1), placed('circle', 2), placed('square', 3), placed('circle', 4)])
    expect(result.map((b) => [b.kind, b.shapes.map((s) => s.object)])).toEqual([
      ['circle', ['1', '2']],
      ['square', ['3']],
      ['circle', ['4']],
    ])
  })

  it('has no batches for no shapes', () => {
    expect(batches([])).toEqual([])
  })
})
