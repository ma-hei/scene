import { describe, expect, it } from 'vitest'
import { addObject, changeObject, emptyScene, getObject, removeObject } from './scene.ts'
import { updateScene } from './update.ts'

describe('the scene', () => {
  it('starts empty', () => {
    expect(emptyScene().objects).toEqual([])
  })

  it('adds objects on top, in order', () => {
    const scene = addObject(addObject(emptyScene(), { id: 'a' }), { id: 'b' })
    expect(scene.objects.map((o) => o.id)).toEqual(['a', 'b'])
    expect(getObject(scene, 'b')).toEqual({ id: 'b' })
    expect(getObject(scene, 'c')).toBeUndefined()
  })

  it("doesn't take two objects with the same id", () => {
    const scene = addObject(emptyScene(), { id: 'a' })
    expect(() => addObject(scene, { id: 'a' })).toThrow('already has an object "a"')
  })

  it('removes an object, and removing it again changes nothing', () => {
    const scene = addObject(addObject(emptyScene(), { id: 'a' }), { id: 'b' })
    const without = removeObject(scene, 'a')
    expect(without.objects.map((o) => o.id)).toEqual(['b'])
    expect(removeObject(without, 'a')).toBe(without)
  })

  it('replaces one object and keeps its place', () => {
    const scene = addObject(addObject(emptyScene(), { id: 'a' }), { id: 'b' })
    const replacement = { id: 'a' }
    const changed = changeObject(scene, 'a', () => replacement)
    expect(changed.objects[0]).toBe(replacement)
    expect(changed.objects[1]).toBe(scene.objects[1])      // the unchanged one is shared, not copied
    expect(changed).not.toBe(scene)
  })

  it('returns the same scene when nothing changes', () => {
    const scene = addObject(emptyScene(), { id: 'a' })
    expect(changeObject(scene, 'a', (o) => o)).toBe(scene)
    expect(changeObject(scene, 'missing', (o) => ({ ...o }))).toBe(scene)
  })

  it("doesn't let an object's id change", () => {
    const scene = addObject(emptyScene(), { id: 'a' })
    expect(() => changeObject(scene, 'a', () => ({ id: 'b' }))).toThrow("can't change")
  })

  it('never changes the scene it was given', () => {
    const scene = addObject(emptyScene(), { id: 'a' })
    const before = structuredClone(scene)
    addObject(scene, { id: 'b' })
    removeObject(scene, 'a')
    changeObject(scene, 'a', (o) => ({ ...o }))
    expect(scene).toEqual(before)
  })
})

describe('updateScene', () => {
  it('adds and removes objects, with no effects', () => {
    let step = updateScene(emptyScene(), { type: 'add', object: { id: 'a' } })
    expect(step.model.objects).toEqual([{ id: 'a' }])
    expect(step.effects).toEqual([])
    step = updateScene(step.model, { type: 'remove', id: 'a' })
    expect(step.model.objects).toEqual([])
  })
})
