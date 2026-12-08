// A walk through the runtime, the scene's update and behaviours, printed step by step.
//
//   cd scene && npm run example
//
// The scene: a button and a lamp.
//   - The button has "relay": every tick it gets, it passes on to the lamp (an event, handled in
//     the same update).
//   - The lamp has "counter": it counts ticks; at 2 it asks for an effect, "ring".
//   - perform() rings (here: prints) and, a little later, sends "reset" back to the lamp: the
//     outside world answering with a new event, through the runtime's queue.
//
// Everything under "the example" is what you'd write in an app; the helpers under "printing" only
// show what happens.

import { createRuntime } from '../src/core/runtime.ts'
import type { Perform } from '../src/core/runtime.ts'
import { defineBehaviour } from '../src/scene/behaviour.ts'
import type { Rule } from '../src/scene/behaviour.ts'
import { addObject, createObject, emptyScene } from '../src/scene/scene.ts'
import type { Scene } from '../src/scene/scene.ts'
import { createSceneUpdate } from '../src/scene/update.ts'
import type { CoreEvent } from '../src/scene/update.ts'

// ---------------- printing (not part of the architecture) ----------------

const show = (event: { type: string; target?: string }) => `${event.type}${event.target ? ` → ${event.target}` : ''}`

/** The same rule, printing each reaction: which behaviour, on which object, what it returned. */
function traced<Effect>(rule: Rule<Effect>): Rule<Effect> {
  return {
    ...rule,
    react(object, event, scene) {
      const reaction = rule.react(object, event, scene)
      const data = reaction.object.behaviours[rule.name]
      console.log(`      ${rule.name} on ${object.id} reacts to ${show(event)}:` +
        ` data ${JSON.stringify(data)}` +
        (reaction.events.length ? `, sends ${reaction.events.map(show).join(', ')}` : '') +
        (reaction.effects.length ? `, asks for ${reaction.effects.map((e) => JSON.stringify(e)).join(', ')}` : ''))
      return reaction
    },
  }
}

/** One line per object: its behaviours' data. */
function describe(scene: Scene): string {
  return scene.objects.map((o) => `${o.id} ${JSON.stringify(o.behaviours)}`).join('   ')
}

// ---------------- the example ----------------

type Tick = { type: 'tick'; target?: string }
type Reset = { type: 'reset'; target?: string }
type Ring = { type: 'ring'; id: string }

const counter = defineBehaviour<{ count: number; limit: number }, Tick | Reset, never, Ring>({
  name: 'counter',
  handles: ['tick', 'reset'],
  react: ({ object, data, event }) => {
    if (event.type === 'reset') return { data: { ...data, count: 0 } }
    const count = data.count + 1
    return { data: { ...data, count }, effects: count === data.limit ? [{ type: 'ring', id: object.id }] : [] }
  },
})

const relay = defineBehaviour<{ to: string }, Tick, Tick>({
  name: 'relay',
  handles: ['tick'],
  react: ({ data }) => ({ events: [{ type: 'tick', target: data.to }] }),
})

let scene = emptyScene()
scene = addObject(scene, relay.attach(createObject('button'), { to: 'lamp' }))
scene = addObject(scene, counter.attach(createObject('lamp'), { count: 0, limit: 2 }))

const update = createSceneUpdate<Tick | Reset, Ring>([traced(counter.rule), traced(relay.rule)])

const perform: Perform<CoreEvent | Tick | Reset, Ring> = (effect, dispatch) => {
  console.log(`  perform: ${JSON.stringify(effect)}  → 🔔 ${effect.id} rings; a reset follows in 300 ms`)
  setTimeout(() => {
    console.log(`\n(300 ms later, the outside world answers)`)
    console.log(`dispatch: reset → ${effect.id}`)
    console.log('  update:')
    dispatch({ type: 'reset', target: effect.id })
  }, 300)
}

const runtime = createRuntime({ model: scene, update, perform })

runtime.subscribe((model, event) => {
  console.log(`  listener: after ${show(event)}:   ${describe(model)}`)
})

console.log(`start:   ${describe(runtime.model())}\n`)

console.log('dispatch: tick → button   (the button relays it to the lamp: count 1)')
console.log('  update:')
runtime.dispatch({ type: 'tick', target: 'button' })

console.log('\ndispatch: tick → button   (count 2: the lamp asks for "ring")')
console.log('  update:')
runtime.dispatch({ type: 'tick', target: 'button' })

console.log('\ndispatch: tick   (no target: every object that handles "tick" gets it, in drawing order)')
console.log('  update:')
runtime.dispatch({ type: 'tick' })
