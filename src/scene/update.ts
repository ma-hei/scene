// What can happen to a scene, and what it means: the scene's update() for the runtime
// (core/runtime.ts). For now only objects coming and going; behaviours add their own events (and
// effects) in the next step.

import type { Step } from '../core/runtime.ts'
import { addObject, removeObject } from './scene.ts'
import type { ObjectId, Scene, SceneObject } from './scene.ts'

export type SceneEvent =
  | { type: 'add'; object: SceneObject }
  | { type: 'remove'; id: ObjectId }

/** Nothing yet: no event needs anything done outside. */
export type SceneEffect = never

export function updateScene(scene: Scene, event: SceneEvent): Step<Scene, SceneEffect> {
  switch (event.type) {
    case 'add':
      return { model: addObject(scene, event.object), effects: [] }
    case 'remove':
      return { model: removeObject(scene, event.id), effects: [] }
  }
}
