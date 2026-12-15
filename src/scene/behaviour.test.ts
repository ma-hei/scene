import { describe, expect, it } from 'vitest'
import { circle } from './appearance.ts'
import { defineBehaviour } from './behaviour.ts'
import { addObject, createObject, emptyScene, getObject } from './scene.ts'
import type { Scene } from './scene.ts'
import { createSceneUpdate } from './update.ts'

// Three small behaviours for the tests, made up (the real ones come with the next steps):
//   counter: counts "tick" events; at its limit it asks for an effect ("ring").
//   relay:   on "tick", sends a "tick" to another object (behaviours working together by events).
//   echo:    on "ping", sends "ping" to itself again: a loop, to see that update() stops it.
type Tick = { type: 'tick'; target?: string }
type Ping = { type: 'ping'; target?: string }
type Ring = { type: 'ring'; id: string }

const counter = defineBehaviour<{ count: number; limit: number }, Tick, never, Ring>({
  name: 'counter',
  handles: ['tick'],
  react: ({ object, data }) => {
    const count = data.count + 1
    return { data: { ...data, count }, effects: count === data.limit ? [{ type: 'ring', id: object.id }] : [] }
  },
})

const relay = defineBehaviour<{ to: string }, Tick, Tick>({
  name: 'relay',
  handles: ['tick'],
  react: ({ data }) => ({ events: [{ type: 'tick', target: data.to }] }),
})

const echo = defineBehaviour<Record<string, never>, Ping, Ping>({
  name: 'echo',
  handles: ['ping'],
  react: ({ object }) => ({ events: [{ type: 'ping', target: object.id }] }),
})

const update = createSceneUpdate<Tick | Ping, Ring>([counter.rule, relay.rule, echo.rule])

/** A scene with these objects, in this order. */
function sceneWith(...objects: ReturnType<typeof createObject>[]): Scene {
  return objects.reduce(addObject, emptyScene())
}

const countOf = (scene: Scene, id: string) => {
  const object = getObject(scene, id)
  return object ? counter.get(object)?.count : undefined
}

describe('a behaviour on an object', () => {
  it('is attached with its data, read back, and detached', () => {
    const plain = createObject('a')
    const withCounter = counter.attach(plain, { count: 0, limit: 3 })
    expect(counter.get(withCounter)).toEqual({ count: 0, limit: 3 })
    expect(counter.get(plain)).toBeUndefined()                 // the original is unchanged
    expect(relay.get(withCounter)).toBeUndefined()             // other behaviours: not there
    expect(counter.detach(withCounter)).toEqual(plain)
    expect(counter.detach(plain)).toBe(plain)                  // nothing to detach: the same object
  })

  it('keeps the data of other behaviours on the same object', () => {
    const both = relay.attach(counter.attach(createObject('a'), { count: 0, limit: 3 }), { to: 'b' })
    expect(counter.get(both)).toEqual({ count: 0, limit: 3 })
    expect(relay.get(both)).toEqual({ to: 'b' })
    expect(counter.get(relay.detach(both))).toEqual({ count: 0, limit: 3 })
  })
})

describe("the scene's update with behaviours", () => {
  const a = counter.attach(createObject('a'), { count: 0, limit: 2 })
  const b = counter.attach(createObject('b'), { count: 5, limit: 99 })
  const plain = createObject('plain')

  it('gives an event without a target to every object that handles it', () => {
    const { model } = update(sceneWith(a, plain, b), { type: 'tick' })
    expect(countOf(model, 'a')).toBe(1)
    expect(countOf(model, 'b')).toBe(6)
    expect(getObject(model, 'plain')).toBe(plain)            // no counter: untouched
  })

  it('gives an event with a target only to that object', () => {
    const { model } = update(sceneWith(a, b), { type: 'tick', target: 'b' })
    expect(countOf(model, 'a')).toBe(0)
    expect(countOf(model, 'b')).toBe(6)
  })

  it('ignores events for objects that are not there, and events no behaviour handles', () => {
    const scene = sceneWith(a, b)
    expect(update(scene, { type: 'tick', target: 'nobody' }).model).toBe(scene)
    expect(update(scene, { type: 'ping' }).model).toBe(scene)
  })

  it('returns the effects behaviours ask for', () => {
    let step = update(sceneWith(a), { type: 'tick' })
    expect(step.effects).toEqual([])
    step = update(step.model, { type: 'tick' })
    expect(step.effects).toEqual([{ type: 'ring', id: 'a' }])
  })

  it('lets behaviours work together through events, within the same update', () => {
    // r relays its ticks to a; r counts its own ticks too (two behaviours on one object).
    const r = relay.attach(counter.attach(createObject('r'), { count: 0, limit: 99 }), { to: 'a' })
    const { model, effects } = update(sceneWith(a, r), { type: 'tick', target: 'r' })
    expect(countOf(model, 'r')).toBe(1)
    expect(countOf(model, 'a')).toBe(1)
    expect(effects).toEqual([])
  })

  it('handles the events caused by an event after it, in order, and collects all effects', () => {
    // A chain: x -> y -> a. a is at 1 and reaches its limit (2) with the tick relayed to it.
    const x = relay.attach(createObject('x'), { to: 'y' })
    const y = relay.attach(createObject('y'), { to: 'a' })
    const almost = counter.attach(createObject('a'), { count: 1, limit: 2 })
    const { model, effects } = update(sceneWith(x, y, almost), { type: 'tick', target: 'x' })
    expect(countOf(model, 'a')).toBe(2)
    expect(effects).toEqual([{ type: 'ring', id: 'a' }])
  })

  it("lets a behaviour move its object and change how it looks", () => {
    type Grow = { type: 'grow'; target?: string }
    const growing = defineBehaviour<{ size: number }, Grow>({
      name: 'growing',
      handles: ['grow'],
      react: ({ object, data }) => ({
        data: { size: data.size * 2 },
        position: { x: object.position.x + 10, y: object.position.y },
        appearance: [circle(data.size * 2, [1, 0, 0, 1])],
      }),
    })
    const object = growing.attach(createObject('g', { appearance: [circle(5, [1, 0, 0, 1])] }), { size: 5 })
    const { model } = createSceneUpdate<Grow>([growing.rule])(sceneWith(object), { type: 'grow' })
    const grown = getObject(model, 'g')
    expect(grown?.position).toEqual({ x: 10, y: 0 })
    expect(grown?.appearance).toEqual([circle(10, [1, 0, 0, 1])])
    expect(grown && growing.get(grown)).toEqual({ size: 10 })
  })

  it('stops a loop of events with an error', () => {
    const loop = echo.attach(createObject('e'), {})
    expect(() => update(sceneWith(loop), { type: 'ping', target: 'e' })).toThrow('keeps causing events')
  })

  it('never changes the scene it was given', () => {
    const scene = sceneWith(a, b)
    const before = structuredClone(scene)
    update(scene, { type: 'tick' })
    expect(scene).toEqual(before)
  })
})
