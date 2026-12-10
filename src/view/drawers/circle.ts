// The drawer for circles (appearance.ts: Circle): filled, with an edge smoothed over one pixel.
//
// How: one small square (two triangles) is put on the GPU once. For each batch, every circle's
// centre, radius and colour go into one buffer, and the square is drawn once per circle in a
// single call ("instancing"): the vertex shader moves and scales it over the circle, the fragment
// shader keeps the pixels inside the circle and fades its edge over one device pixel. Positions go
// through the camera (frame.camera.viewProjection); the smoothed edge assumes one scene unit is
// one CSS pixel, as with the screen camera; a zooming camera would have to scale it.

import type { Circle } from '../../scene/appearance.ts'
import type { DrawerFactory } from '../drawer.ts'
import { attribute, linkProgram } from '../webgl.ts'

const VERTEX_SHADER = `#version 300 es
in vec2 corner;            // the square: (-1, -1) to (1, 1)
in vec2 center;            // per circle, in CSS pixels
in float radius;           // per circle, in CSS pixels
in vec4 color;             // per circle

uniform mat4 viewProjection;  // the camera: scene position -> screen (camera.ts)
uniform float pixelRatio;     // device pixels per CSS pixel

out vec2 local;            // this point relative to the centre, in device pixels
out float radiusPx;        // the radius in device pixels
out vec4 fillColor;

void main() {
  float margin = 1.0 / pixelRatio;                     // one device pixel, for the smoothed edge
  vec2 point = center + corner * (radius + margin);
  gl_Position = viewProjection * vec4(point, 0.0, 1.0);
  local = corner * (radius + margin) * pixelRatio;
  radiusPx = radius * pixelRatio;
  fillColor = color;
}`

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 local;
in float radiusPx;
in vec4 fillColor;
out vec4 outColor;

void main() {
  float distance = length(local) - radiusPx;           // < 0 inside the circle
  float coverage = clamp(0.5 - distance, 0.0, 1.0);    // the edge fades over one device pixel
  float alpha = fillColor.a * coverage;
  outColor = vec4(fillColor.rgb * alpha, alpha);       // premultiplied, for the blending below
}`

const FLOATS_PER_CIRCLE = 7     // center (2), radius (1), color (4)

export const circleDrawer: DrawerFactory<Circle> = (gl) => {
  const program = linkProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER)
  const viewProjection = gl.getUniformLocation(program, 'viewProjection')
  const pixelRatio = gl.getUniformLocation(program, 'pixelRatio')

  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)

  // The square, once: two triangles as a strip.
  const corners = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, corners)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const corner = attribute(gl, program, 'corner')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)

  // The circles, per batch: FLOATS_PER_CIRCLE per circle (divisor 1: one entry per instance).
  const instances = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, instances)
  const stride = FLOATS_PER_CIRCLE * 4
  const perCircle = (name: string, size: number, offset: number) => {
    const location = attribute(gl, program, name)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset * 4)
    gl.vertexAttribDivisor(location, 1)
  }
  perCircle('center', 2, 0)
  perCircle('radius', 1, 2)
  perCircle('color', 4, 3)
  gl.bindVertexArray(null)

  let data = new Float32Array(0)

  return {
    kind: 'circle',

    draw(shapes, frame) {
      const length = shapes.length * FLOATS_PER_CIRCLE
      if (data.length < length) data = new Float32Array(length * 2)   // room to grow, not every frame
      shapes.forEach(({ shape, at }, i) => {
        data.set([at.x, at.y, shape.radius, ...shape.color], i * FLOATS_PER_CIRCLE)
      })

      gl.useProgram(program)
      gl.uniformMatrix4fv(viewProjection, false, frame.camera.viewProjection)
      gl.uniform1f(pixelRatio, frame.pixelRatio)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)      // premultiplied: later circles over earlier ones
      gl.bindVertexArray(vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, instances)
      gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, length), gl.DYNAMIC_DRAW)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, shapes.length)
      gl.bindVertexArray(null)
    },

    dispose() {
      gl.deleteBuffer(corners)
      gl.deleteBuffer(instances)
      gl.deleteVertexArray(vao)
      gl.deleteProgram(program)
    },
  }
}
