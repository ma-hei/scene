# Scene: objects, events, update, view

A small foundation for interactive scenes: objects on the screen that the user, other objects and
the outside world act on, and whose appearance follows their state. Built from scratch in one
architecture:

- the **model** is one value that describes the whole scene: its objects and their state;
- everything that happens arrives as an **event**;
- one pure function, **update**, turns the model and an event into the next model, plus the
  **effects** to carry out outside (anything that isn't drawing);
- the **view** draws the model every frame.

```
  user input ──┐
  timers      ─┼─> events ─> update(model, event) ─> model ─> view ─> screen
  the outside ─┘                    │
     ▲                              └─> effects
     └──────────── results come back as events ──┘
```

It began inside the RedDot project (https://github.com/ma-hei/RedDot) and is independent of it.

## Objects and behaviours

An object is plain data: an id, where it is, how it looks, and which **behaviours** it has. A
behaviour is one piece of functionality that can be given to any object. For example, being
pressable, being draggable, or following another object. Each behaviour brings:

- its own data on the object (its part of the object's state);
- how it reacts to events (its part of `update`), and which effects it asks for;
- optionally, what it changes in the object's appearance;
- optionally, a **source**: something outside (a timer, a device, a server) that it starts and
  stops through effects, and whose results come back as events.

So new functionality is added as a new behaviour, without changing the core or the other
behaviours, and any object can take it.

## Running it

```bash
npm install && npm run dev
```

Open **http://localhost:5174**. `npm test` runs the tests,
`npm run build` type-checks and builds.

## The steps

Each step is small enough to review on its own, and the page works after every step with what's
there so far.

| Step | What | Status |
|---|---|---|
| 1 | The project: Vite + TypeScript, an empty canvas, this plan | done |
| 2 | The core: the model, events, effects, `update()`, and the runtime that runs them (tested without a browser) | done |
| 3 | Behaviours: how functionality attaches to objects: their data, their event handling, their effects (tested) | done |
| 4 | The view: a generic WebGL2 renderer with one drawer per kind of shape (circles, and a turning sphere grid), cameras (the screen), and the frame loop | done |
| 5 | Animation: the model says what an object should look like; the view eases towards it over time, and adds up phases for what turns by itself | done |
| 6 | Input: pointer and keys become events; hit testing finds the object; first behaviours: pressable, draggable | |
| 7 | Sources: the outside world as a behaviour (started and stopped by effects, results as events, cancellable); a timer as the first one (tested) | |
| 8 | Relations between objects: an object that follows, points at or belongs to another | |
| 9 | An HTML layer: objects drawn as HTML (text) over the canvas | |
| 10 | The camera: moving the view over a scene larger than the screen (scrolling) | |

After these, concrete functionality is added as behaviours, each in its own steps.

## Decisions

- **No framework for the page.** The architecture *is* the framework: `update()` decides, the view
  draws. React would add a second place where state lives; the few HTML elements are drawn by a
  small view function instead.
- **The model is plain data and is never changed in place.** `update()` returns a new one, so
  every step can be logged, compared and tested.
- **Effects run outside `update()`.** Anything that touches the outside world happens in the
  runtime; what comes back arrives as new events.
- **Animation belongs to the view.** The model only says where an object should be and how it
  should look; the view computes the movement in between from the model and the time.
