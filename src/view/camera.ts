// Cameras: how the scene's coordinates are projected onto the screen. Every drawer gets the
// current camera's matrices with each batch (drawer.ts, Frame) and uses them in its vertex shader
// (gl_Position = viewProjection * position), instead of computing screen positions itself.
//
// For now there is one camera, the screen: scene units are CSS pixels, (0, 0) is the top left, y
// grows downwards. Other cameras (zoomed, moved, perspective for 3D) only need other matrices, so
// the drawers won't have to change when they come.
//
// Matrices are 4×4, stored column by column (16 numbers), as WebGL expects them.

/** A 4×4 matrix, column-major: [column 0 (4 numbers), column 1, column 2, column 3]. */
export type Mat4 = readonly number[] & { readonly length: 16 }

export interface CameraMatrices {
  /** From the scene into the camera's space (where the camera is and where it looks). */
  readonly view: Mat4
  /** From the camera's space onto the screen (WebGL's clip space: -1..1 in x and y). */
  readonly projection: Mat4
  /** Both together: projection × view. What a vertex shader usually needs. */
  readonly viewProjection: Mat4
}

export const IDENTITY = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1,
] as unknown as Mat4

/**
 * A parallel projection of the box left..right, top..bottom, near..far onto clip space. "top" can
 * be smaller than "bottom": then y grows downwards, as on the screen.
 */
export function orthographic(left: number, right: number, top: number, bottom: number, near = -1, far = 1): Mat4 {
  const sx = 2 / (right - left)
  const sy = 2 / (top - bottom)
  const sz = -2 / (far - near)
  return [
    sx, 0, 0, 0,
    0, sy, 0, 0,
    0, 0, sz, 0,
    -(right + left) / (right - left), -(top + bottom) / (top - bottom), -(far + near) / (far - near), 1,
  ] as unknown as Mat4
}

/** The screen camera: CSS pixels of a canvas this size, (0, 0) top left, y downwards. */
export function screenCamera(width: number, height: number): CameraMatrices {
  const projection = orthographic(0, width, 0, height)
  return { view: IDENTITY, projection, viewProjection: projection }   // view is the identity: projection × I = projection
}

/** Where a point lands in clip space (for tests, and for checking a camera by hand). */
export function project(matrix: Mat4, x: number, y: number, z = 0): [number, number, number] {
  const w = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15]
  return [
    (matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]) / w,
    (matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]) / w,
    (matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14]) / w,
  ]
}
