// The scene: the model of everything on the screen. Plain data, never changed in place: the
// functions below return a new scene (and new objects where something changed) and leave the old
// one as it was, so earlier models stay valid for logging, comparing and tests.
//
//   let scene = emptyScene()
//   scene = addObject(scene, createObject('a'))
//   scene = changeObject(scene, 'a', (object) => ({ ...object }))
//   getObject(scene, 'a')
//   scene = removeObject(scene, 'a')
//
// An object is its id, where it is, how it looks (appearance.ts: shapes around its position;
// none: it isn't drawn) and the data of its behaviours (behaviour.ts), keyed by the behaviour's
// name.

import { ORIGIN } from './appearance.ts'
import type { Shape, Vec2 } from './appearance.ts'

export type ObjectId = string

export interface SceneObject {
  readonly id: ObjectId
  readonly position: Vec2
  /** Drawn in this order, all at the object's place in the drawing order. */
  readonly appearance: readonly Shape[]
  /** Each behaviour's data, under the behaviour's name; read and written through behaviour.ts. */
  readonly behaviours: Readonly<Record<string, unknown>>
}

/** An object without behaviours yet; at (0, 0) and invisible unless given a position and shapes. */
export function createObject(
  id: ObjectId,
  { position = ORIGIN, appearance = [] }: { position?: Vec2; appearance?: readonly Shape[] } = {},
): SceneObject {
  return { id, position, appearance, behaviours: {} }
}

export interface Scene {
  /** In drawing order: later ones lie on top of earlier ones. */
  readonly objects: readonly SceneObject[]
}

export function emptyScene(): Scene {
  return { objects: [] }
}

export function getObject(scene: Scene, id: ObjectId): SceneObject | undefined {
  return scene.objects.find((object) => object.id === id)
}

/** Adds the object on top. An id that is already there is a mistake in the caller: it throws. */
export function addObject(scene: Scene, object: SceneObject): Scene {
  if (getObject(scene, object.id)) throw new Error(`the scene already has an object "${object.id}"`)
  return { ...scene, objects: [...scene.objects, object] }
}

/** Without that object; the same scene if there is none (removing twice is harmless). */
export function removeObject(scene: Scene, id: ObjectId): Scene {
  if (!getObject(scene, id)) return scene
  return { ...scene, objects: scene.objects.filter((object) => object.id !== id) }
}

/** The object replaced by change(object); the same scene if there is no such object, or nothing changed. */
export function changeObject(scene: Scene, id: ObjectId, change: (object: SceneObject) => SceneObject): Scene {
  const index = scene.objects.findIndex((object) => object.id === id)
  if (index < 0) return scene
  const changed = change(scene.objects[index])
  if (changed === scene.objects[index]) return scene
  if (changed.id !== id) throw new Error(`an object's id can't change ("${id}" became "${changed.id}")`)
  return { ...scene, objects: scene.objects.with(index, changed) }
}
