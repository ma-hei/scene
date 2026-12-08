// The runtime: it holds the model, feeds it events one at a time through update(), and carries
// out the effects update() asks for. It knows nothing about scenes or objects: the model, the
// events and the effects are whatever types it's given.
//
//   const runtime = createRuntime({ model, update, perform })
//   runtime.dispatch(event)                  // something happened
//   runtime.model()                          // the model now
//   const stop = runtime.subscribe((model, event) => ...)   // after every event
//
// update() is pure: it gets the model and one event and returns the next model plus a list of
// effects. It never changes the model in place and never touches the outside world. perform()
// is the only place that does (timers, devices, servers); what comes back is dispatched as new
// events.
//
// Events are handled one at a time, in the order they were dispatched. An event dispatched while
// another is being handled (by a listener, or by perform() right away) waits in a queue until the
// current one is finished, so update() never runs inside itself and every listener sees the
// models in order.

/** What update() returns: the next model, and what to do outside. */
export interface Step<Model, Effect> {
  model: Model
  effects: readonly Effect[]
}

export type Update<Model, Event, Effect> = (model: Model, event: Event) => Step<Model, Effect>

/** Carries out one effect; results come back through dispatch, now or later. */
export type Perform<Event, Effect> = (effect: Effect, dispatch: (event: Event) => void) => void

export type Listener<Model, Event> = (model: Model, event: Event) => void

export interface Runtime<Model, Event> {
  dispatch(event: Event): void
  model(): Model
  /** Called after each event, with the new model; returns a function that stops it. */
  subscribe(listener: Listener<Model, Event>): () => void
}

export function createRuntime<Model, Event, Effect>(options: {
  model: Model
  update: Update<Model, Event, Effect>
  perform: Perform<Event, Effect>
}): Runtime<Model, Event> {
  const { update, perform } = options
  let model = options.model
  const listeners = new Set<Listener<Model, Event>>()
  const queue: Event[] = []
  let handling = false

  function dispatch(event: Event): void {
    queue.push(event)
    if (handling) return                 // the loop below gets to it
    handling = true
    try {
      // queue.length is read on every round: events dispatched in between are added at the end.
      for (let i = 0; i < queue.length; i++) {
        const next = queue[i]
        const step = update(model, next)
        model = step.model
        for (const listener of [...listeners]) listener(model, next)   // a copy: who hears this event is fixed when it starts
        for (const effect of step.effects) perform(effect, dispatch)
      }
    } finally {
      handling = false
      queue.length = 0                    // all handled (or, after an error, dropped: not left for the next event)
    }
  }

  return {
    dispatch,
    model: () => model,
    subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}
