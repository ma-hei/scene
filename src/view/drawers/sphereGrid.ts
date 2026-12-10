// The drawer for sphere grids (appearance.ts: SphereGrid): a sphere made of lines, turning around
// its vertical axis, with the lines on the far side showing through, fainter.
//
// How: like circles, one square per sphere, all drawn in one call (instancing). The fragment
// shader then works out, for each pixel, which two points of the sphere lie under it (the near
// side and the far side), turns them by the current angle (from the frame's time), and checks
// whether either lies on a grid line. The sphere is never made of triangles: it's computed per
// pixel (a "sphere impostor"), seen straight on, as the flat scene has no perspective.

import type { SphereGrid } from '../../scene/appearance.ts'
import type { DrawerFactory } from '../drawer.ts'
import { attribute, linkProgram } from '../webgl.ts'

const VERTEX_SHADER = `#version 300 es
in vec2 corner;            // the square: (-1, -1) to (1, 1)
in vec2 center;            // per sphere, in CSS pixels
in float radius;           // per sphere, in CSS pixels
in vec4 color;             // per sphere
in vec3 grid;              // per sphere: spin (turns per second), meridians, parallels

uniform mat4 viewProjection;
uniform float pixelRatio;

out vec2 unit;             // this point relative to the centre, in radii: the outline is at 1
out float radiusPx;
out vec4 lineColor;
out vec3 gridLines;

void main() {
  float margin = 2.0 / pixelRatio;                     // room for the smoothed outline
  float size = radius + margin;
  gl_Position = viewProjection * vec4(center + corner * size, 0.0, 1.0);
  unit = corner * size / radius;
  radiusPx = radius * pixelRatio;
  lineColor = color;
  gridLines = grid;
}`

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 unit;
in float radiusPx;
in vec4 lineColor;
in vec3 gridLines;
uniform float seconds;
out vec4 outColor;

const float PI = 3.14159265;
const float LINE_PX = 1.2;                             // line width, in device pixels

// Turns a point on the sphere around the vertical (y) axis.
vec3 turn(vec3 p, float angle) {
  float c = cos(angle), s = sin(angle);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}

// How much of this pixel a line with this coordinate covers: lines lie where value is a whole
// number. width is how much value changes across one pixel, so lines stay LINE_PX wide however
// the sphere curves away.
float line(float value, float width) {
  float distance = abs(fract(value + 0.5) - 0.5);      // to the nearest whole number
  return 1.0 - smoothstep(0.0, width * LINE_PX, distance);
}

// The grid at one point of the turned sphere: 0 (no line) to 1 (on a line).
float gridAt(vec3 p) {
  float longitude = atan(p.x, p.z);                    // -PI..PI around the axis
  float latitude = asin(clamp(p.y, -1.0, 1.0));        // -PI/2..PI/2 from pole to pole
  float meridian = longitude / (2.0 * PI) * gridLines.y;
  float parallel = latitude / PI * (gridLines.z + 1.0);
  // atan jumps from PI to -PI behind the sphere; measured from the other side, it doesn't. The
  // smaller of the two is the true change across the pixel.
  float meridianWidth = min(fwidth(meridian), fwidth(atan(-p.x, -p.z) / (2.0 * PI) * gridLines.y));
  float onParallel = abs(latitude) < PI / 2.0 - 0.01 ? line(parallel, fwidth(parallel)) : 0.0;
  return max(line(meridian, meridianWidth), onParallel);
}

void main() {
  float r = length(unit);
  float distancePx = (r - 1.0) * radiusPx;             // to the outline, in device pixels
  float inside = clamp(0.5 - distancePx, 0.0, 1.0);
  float outline = 1.0 - smoothstep(0.0, LINE_PX, abs(distancePx));

  float z = sqrt(max(1.0 - r * r, 0.0));
  vec3 near = vec3(unit.x, -unit.y, z);                // the point facing us (y up, as in 3D)
  vec3 far = vec3(unit.x, -unit.y, -z);                // the point behind it
  float angle = seconds * gridLines.x * 2.0 * PI;
  float front = gridAt(turn(near, angle));
  float back = gridAt(turn(far, angle));

  float coverage = max(max(front, back * 0.3) * inside, outline);
  float alpha = lineColor.a * coverage;
  outColor = vec4(lineColor.rgb * alpha, alpha);       // premultiplied, as everywhere
}`

const FLOATS_PER_SPHERE = 10    // center (2), radius (1), color (4), spin, meridians, parallels (3)

export const sphereGridDrawer: DrawerFactory<SphereGrid> = (gl) => {
  const program = linkProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER)
  const viewProjection = gl.getUniformLocation(program, 'viewProjection')
  const pixelRatio = gl.getUniformLocation(program, 'pixelRatio')
  const seconds = gl.getUniformLocation(program, 'seconds')

  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)

  const corners = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, corners)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const corner = attribute(gl, program, 'corner')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)

  const instances = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, instances)
  const stride = FLOATS_PER_SPHERE * 4
  const perSphere = (name: string, size: number, offset: number) => {
    const location = attribute(gl, program, name)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset * 4)
    gl.vertexAttribDivisor(location, 1)
  }
  perSphere('center', 2, 0)
  perSphere('radius', 1, 2)
  perSphere('color', 4, 3)
  perSphere('grid', 3, 7)
  gl.bindVertexArray(null)

  let data = new Float32Array(0)

  return {
    kind: 'sphereGrid',

    draw(shapes, frame) {
      const length = shapes.length * FLOATS_PER_SPHERE
      if (data.length < length) data = new Float32Array(length * 2)
      shapes.forEach(({ shape, at }, i) => {
        data.set([at.x, at.y, shape.radius, ...shape.color, shape.spin, shape.meridians, shape.parallels], i * FLOATS_PER_SPHERE)
      })

      gl.useProgram(program)
      gl.uniformMatrix4fv(viewProjection, false, frame.camera.viewProjection)
      gl.uniform1f(pixelRatio, frame.pixelRatio)
      gl.uniform1f(seconds, (frame.time / 1000) % 3600)   // wrapped, so float precision stays fine
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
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
