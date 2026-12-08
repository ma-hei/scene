// The scene's update() for the runtime (core/runtime.ts), made from the behaviours the scene uses:
//
//   const update = createSceneUpdate<MyEvents, MyEffects>([counter.rule, toggle.rule])
//
// Two kinds of events:
//   - the scene's own: objects coming and going (add, remove);
//   - events for behaviours (BehaviourEvent): each object that has a behaviour handling the
//     event's type gets it (only the target, if the event names one), in drawing order, and its
//     behaviours in the order of the list above. Each sees the scene as the ones before left it.
//
// The events behaviours send in reaction are handled within the same update(), after the event
// that caused them, first come first served; so the runtime still sees one event and one new
// scene, and nothing can come in between. The effects of all of them are returned together.

import type { Step, Update } from '../core/runtime.ts'
import type { BehaviourEvent, Rule } from './behaviour.ts'
import { addObject, changeObject, getObject, removeObject } from './scene.ts'
import type { ObjectId, Scene, SceneObject } from './scene.ts'

/** The scene's own events. Their types, "add" and "remove", are taken: behaviours can't use them. */
export type CoreEvent =
  | { type: 'add'; object: SceneObject }
  | { type: 'remove'; id: ObjectId }

const isCoreEvent = (event: { type: string }): event is CoreEvent => event.type === 'add' || event.type === 'remove'

/** Events caused by one event, at most: more is surely a loop (two behaviours setting each other off). */
const MAX_FOLLOWING_EVENTS = 1000

export function createSceneUpdate<Event extends BehaviourEvent = never, Effect = never>(
  rules: readonly Rule<Effect>[],
): Update<Scene, CoreEvent | Event, Effect> {
  return (scene, event) => {
    if (isCoreEvent(event)) {
      switch (event.type) {
        case 'add': return { model: addObject(scene, event.object), effects: [] }
        case 'remove': return { model: removeObject(scene, event.id), effects: [] }
      }
    }
    return handle(scene, event, rules)
  }
}

function handle<Effect>(scene: Scene, first: BehaviourEvent, rules: readonly Rule<Effect>[]): Step<Scene, Effect> {
  const effects: Effect[] = []
  const pending: BehaviourEvent[] = [first]
  for (let i = 0; i < pending.length; i++) {
    if (i > MAX_FOLLOWING_EVENTS) throw new Error(`"${first.type}" keeps causing events: two behaviours setting each other off?`)
    const event = pending[i]
    // The ids as they were when this event came: objects added meanwhile wait for the next one.
    const ids = event.target === undefined ? scene.objects.map((o) => o.id) : [event.target]
    for (const id of ids) {
      for (const rule of rules) {
        const object = getObject(scene, id)
        if (!object) break                                     // not (or no longer) there
        if (!(rule.name in object.behaviours) || !rule.handles.includes(event.type)) continue
        const reaction = rule.react(object, event, scene)
        scene = changeObject(scene, id, () => reaction.object)
        effects.push(...reaction.effects)
        pending.push(...reaction.events)
      }
    }
  }
  return { model: scene, effects }
}
