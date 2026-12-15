// A demo until there's input (step 6): something that changes the model now and then, so the
// animation (view/animation.ts) can be seen. Not part of the architecture; it goes when real
// behaviours arrive.
//
// "alternating": an object with two looks (position and shapes) switches between them on every
// "toggle" event. main.ts sends one every 2 seconds, from a timer. (A timer driving events
// properly, as a source, comes in step 7.)

import type { Shape, Vec2 } from './scene/appearance.ts'
import { defineBehaviour } from './scene/behaviour.ts'

export interface Look {
  readonly position: Vec2
  readonly appearance: readonly Shape[]
}

export type Toggle = { type: 'toggle'; target?: string }

export const alternating = defineBehaviour<{ looks: readonly [Look, Look]; showing: 0 | 1 }, Toggle>({
  name: 'alternating',
  handles: ['toggle'],
  react: ({ data }) => {
    const showing = data.showing === 0 ? 1 : 0
    const look = data.looks[showing]
    return { data: { ...data, showing }, position: look.position, appearance: look.appearance }
  },
})
