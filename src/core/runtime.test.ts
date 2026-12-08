import { describe, expect, it } from 'vitest'
import { createRuntime } from './runtime.ts'
import type { Perform, Update } from './runtime.ts'

// A tiny model for the tests: a counter and a log of what happened.
interface Model { count: number; log: string[] }
type Event = { type: 'add'; n: number } | { type: 'ask' } | { type: 'answered'; n: number }
type Effect = { type: 'request' }

const update: Update<Model, Event, Effect> = (model, event) => {
  switch (event.type) {
    case 'add':
      return { model: { count: model.count + event.n, log: [...model.log, `add ${event.n}`] }, effects: [] }
    case 'ask':
      return { model: { ...model, log: [...model.log, 'ask'] }, effects: [{ type: 'request' }] }
    case 'answered':
      return { model: { count: event.n, log: [...model.log, `answered ${event.n}`] }, effects: [] }
  }
}

const start = (): Model => ({ count: 0, log: [] })

describe('createRuntime', () => {
  it('runs each event through update and keeps the new model', () => {
    const runtime = createRuntime({ model: start(), update, perform: () => {} })
    runtime.dispatch({ type: 'add', n: 2 })
    runtime.dispatch({ type: 'add', n: 3 })
    expect(runtime.model()).toEqual({ count: 5, log: ['add 2', 'add 3'] })
  })

  it('leaves earlier models as they were', () => {
    const first = start()
    const runtime = createRuntime({ model: first, update, perform: () => {} })
    runtime.dispatch({ type: 'add', n: 1 })
    expect(first).toEqual({ count: 0, log: [] })
  })

  it('performs the effects, and their results come back as events', () => {
    const perform: Perform<Event, Effect> = (_effect, dispatch) => dispatch({ type: 'answered', n: 42 })
    const runtime = createRuntime({ model: start(), update, perform })
    runtime.dispatch({ type: 'ask' })
    expect(runtime.model().log).toEqual(['ask', 'answered 42'])
  })

  it('handles results that come later (asynchronously)', async () => {
    const perform: Perform<Event, Effect> = (_effect, dispatch) => {
      setTimeout(() => dispatch({ type: 'answered', n: 7 }), 0)
    }
    const runtime = createRuntime({ model: start(), update, perform })
    runtime.dispatch({ type: 'ask' })
    expect(runtime.model().count).toBe(0)
    await new Promise((resolve) => setTimeout(resolve, 5))
    expect(runtime.model().count).toBe(7)
  })

  it('tells listeners about every event, in order, with the model after it', () => {
    const runtime = createRuntime({ model: start(), update, perform: () => {} })
    const seen: string[] = []
    runtime.subscribe((model, event) => seen.push(`${event.type} -> ${model.count}`))
    runtime.dispatch({ type: 'add', n: 1 })
    runtime.dispatch({ type: 'add', n: 2 })
    expect(seen).toEqual(['add -> 1', 'add -> 3'])
  })

  it('stops telling a listener after it unsubscribes', () => {
    const runtime = createRuntime({ model: start(), update, perform: () => {} })
    let calls = 0
    const stop = runtime.subscribe(() => calls++)
    runtime.dispatch({ type: 'add', n: 1 })
    stop()
    runtime.dispatch({ type: 'add', n: 1 })
    expect(calls).toBe(1)
  })

  it('queues events dispatched while one is handled, instead of running update inside itself', () => {
    const runtime = createRuntime({ model: start(), update, perform: () => {} })
    const seen: string[] = []
    runtime.subscribe((model, event) => {
      seen.push(`${event.type} ${model.count}`)
      if (event.type === 'add' && event.n === 1) runtime.dispatch({ type: 'add', n: 10 })
    })
    runtime.dispatch({ type: 'add', n: 1 })
    runtime.dispatch({ type: 'add', n: 100 })
    // The second event (10) is handled only after every listener has seen the first one.
    expect(seen).toEqual(['add 1', 'add 11', 'add 111'])
  })

  it('keeps working after update throws: the event is dropped, the model stays', () => {
    const failing: Update<Model, Event, Effect> = (model, event) => {
      if (event.type === 'add' && event.n < 0) throw new Error('no negative numbers')
      return update(model, event)
    }
    const runtime = createRuntime({ model: start(), update: failing, perform: () => {} })
    runtime.dispatch({ type: 'add', n: 1 })
    expect(() => runtime.dispatch({ type: 'add', n: -1 })).toThrow('no negative numbers')
    runtime.dispatch({ type: 'add', n: 2 })
    expect(runtime.model().count).toBe(3)
  })
})
