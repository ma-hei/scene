// Behaviours: pieces of functionality that any object can have. A behaviour has a name, its own
// data on each object that has it, the events it reacts to, and how it reacts: new data for the
// object, a new position or appearance for it, effects for the outside world, and events for other
// objects (or other behaviours). It changes only its own object; others it reaches by events.
//
//   const counter = defineBehaviour<{ count: number }, Tick>({
//     name: 'counter',
//     handles: ['tick'],
//     react: ({ data }) => ({ data: { count: data.count + 1 } }),
//   })
//   let object = counter.attach(createObject('a'), { count: 0 })   // the object has it now
//   counter.get(object)                                             // { count: 0 }
//   createSceneUpdate([counter.rule])                               // update.ts: the scene runs it
//
// Behaviours don't know each other. They work together through events: one reacts by sending an
// event, another one (on the same object or another one) reacts to it. So a new behaviour never
// needs a change in the existing ones.
//
// Events for behaviours may name a target: then only that object gets them. Without a target,
// every object with a behaviour that handles the event's type gets it.

import type { Shape, Vec2 } from './appearance.ts'
import type { ObjectId, Scene, SceneObject } from './scene.ts'

/** What every event for behaviours has. */
export interface BehaviourEvent {
  readonly type: string
  /** Only this object gets the event; without it, every object that handles the type. */
  readonly target?: ObjectId
}

/** What a behaviour's react() may return; whatever it leaves out stays as it was (or is none). */
export interface Reaction<Data, Out extends BehaviourEvent, Effect> {
  data?: Data
  /** Where the object should be now. */
  position?: Vec2
  /** How the object should look now (all its shapes). */
  appearance?: readonly Shape[]
  effects?: readonly Effect[]
  events?: readonly Out[]
}

/** What a behaviour's react() is given. */
export interface Situation<Data, In extends BehaviourEvent> {
  object: SceneObject
  data: Data
  event: In
  scene: Scene
}

/**
 * A behaviour as the scene's update() runs it, the same shape for all behaviours whatever their
 * data and events (which is why its react() takes any BehaviourEvent: it checks the type itself).
 */
export interface Rule<Effect> {
  readonly name: string
  readonly handles: readonly string[]
  /** The object afterwards (the same one if nothing changed), effects and events. */
  react(object: SceneObject, event: BehaviourEvent, scene: Scene): {
    object: SceneObject
    effects: readonly Effect[]
    events: readonly BehaviourEvent[]
  }
}

export interface Behaviour<Data, Effect> {
  readonly name: string
  /** For the scene's update() (update.ts). */
  readonly rule: Rule<Effect>
  /** This behaviour's data on the object, or undefined if it doesn't have the behaviour. */
  get(object: SceneObject): Data | undefined
  /** The object with this behaviour (and this data); replaces the data if it had it already. */
  attach(object: SceneObject, data: Data): SceneObject
  /** The object without this behaviour; the same object if it didn't have it. */
  detach(object: SceneObject): SceneObject
}

/**
 * Data:   what the behaviour keeps on each object.
 * In:     the events it reacts to (handles lists their types).
 * Out:    the events it may send.
 * Effect: the effects it may ask for.
 */
export function defineBehaviour<
  Data,
  In extends BehaviourEvent,
  Out extends BehaviourEvent = never,
  Effect = never,
>(spec: {
  name: string
  handles: readonly In['type'][]
  react: (situation: Situation<Data, In>) => Reaction<Data, Out, Effect>
}): Behaviour<Data, Effect> {
  const { name, handles, react } = spec

  // The one place where the untyped data on the object is read as this behaviour's Data: only
  // attach() writes under this name, and always a Data.
  const get = (object: SceneObject): Data | undefined =>
    name in object.behaviours ? object.behaviours[name] as Data : undefined

  const attach = (object: SceneObject, data: Data): SceneObject =>
    ({ ...object, behaviours: { ...object.behaviours, [name]: data } })

  const detach = (object: SceneObject): SceneObject => {
    if (!(name in object.behaviours)) return object
    const { [name]: _gone, ...rest } = object.behaviours
    return { ...object, behaviours: rest }
  }

  const rule: Rule<Effect> = {
    name,
    handles,
    react(object, event, scene) {
      const data = get(object)
      // update.ts only calls this for objects that have the behaviour and events it handles;
      // anything else is left alone.
      if (data === undefined || !handles.includes(event.type)) return { object, effects: [], events: [] }
      const reaction = react({ object, data, event: event as In, scene })
      let changed = reaction.data === undefined ? object : attach(object, reaction.data)
      if (reaction.position) changed = { ...changed, position: reaction.position }
      if (reaction.appearance) changed = { ...changed, appearance: reaction.appearance }
      return { object: changed, effects: reaction.effects ?? [], events: reaction.events ?? [] }
    },
  }

  return { name, rule, get, attach, detach }
}
