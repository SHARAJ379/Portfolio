// Raw WebGL2. The physics runs on the graphics card: each frame a vertex shader reads
// every flake's position and speed, moves it, and writes the result to a second buffer
// (transform feedback). The buffers then swap, and one instanced call draws the flakes.
import { STEP_VERTEX, STEP_FRAGMENT, DRAW_VERTEX, DRAW_FRAGMENT } from "./shaders.js";

const FLOAT = 4; // bytes
const STATE = 8; // floats per flake: position + spin angle, velocity + spin speed

function link(gl, vertex, fragment, varyings) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  if (varyings) gl.transformFeedbackVaryings(program, varyings, gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  return program;
}

function uniformsOf(gl, program) {
  const found = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(program, i);
    found[name.replace("[0]", "")] = gl.getUniformLocation(program, name);
  }
  return found;
}

// Asks again and again without holding up the page. A browser that never says yes is not
// waited for: after the deadline the start simply goes on.
async function until(gl, ready) {
  const deadline = performance.now() + 2000;
  while (!gl.isContextLost() && !ready() && performance.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 16));
  }
}

// Resolves once the graphics card has worked through everything asked of it so far. Most
// questions to WebGL make the page wait for that; a fence is the one that does not.
async function caughtUp(gl) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  await until(gl, () => gl.clientWaitSync(fence, gl.SYNC_FLUSH_COMMANDS_BIT, 0) !== gl.TIMEOUT_EXPIRED);
  gl.deleteSync(fence);
}

// Resolves to null when the browser has no WebGL2, or only a slow software version of it.
export async function createEngine(canvas) {
  const gl = canvas.getContext("webgl2", {
    antialias: devicePixelRatio < 2, depth: false, failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;

  const programs = [
    link(gl, STEP_VERTEX, STEP_FRAGMENT, ["vPosition", "vVelocity"]),
    link(gl, DRAW_VERTEX, DRAW_FRAGMENT),
  ];
  // The driver compiles in the background while the page carries on. The empty frame gives
  // the fence something to wait for: WebKit may never answer one that follows no drawing.
  gl.clear(gl.COLOR_BUFFER_BIT);
  await caughtUp(gl);
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  if (parallel) await until(gl, () => programs.every((p) => gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR)));
  if (!programs.every((p) => gl.getProgramParameter(p, gl.LINK_STATUS))) {
    if (!gl.isContextLost()) console.warn("Particles are off:", programs.map((p) => gl.getProgramInfoLog(p)).join(" "));
    return null;
  }

  const [step, draw] = programs.map((program) => ({ program, uniforms: uniformsOf(gl, program) }));
  const feedback = [gl.createTransformFeedback(), gl.createTransformFeedback()];
  const arrays = { step: [gl.createVertexArray(), gl.createVertexArray()], draw: [gl.createVertexArray(), gl.createVertexArray()] };
  let states = [];
  let forms = [];
  let pair = "";
  let count = 0;
  let current = 0; // which of the two state buffers holds the latest frame

  const attribute = (index, buffer, stride, offset, perFlake) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, 4, gl.FLOAT, false, stride, offset);
    gl.vertexAttribDivisor(index, perFlake);
  };

  const connect = (from, to) => {
    if (pair === `${from},${to}`) return;
    pair = `${from},${to}`;
    for (const [kind, perFlake] of [["step", 0], ["draw", 1]]) {
      arrays[kind].forEach((array, i) => {
        gl.bindVertexArray(array);
        attribute(0, states[i], STATE * FLOAT, 0, perFlake);
        attribute(1, states[i], STATE * FLOAT, 4 * FLOAT, perFlake);
        attribute(2, forms[from], 0, 0, perFlake);
        attribute(3, forms[to], 0, 0, perFlake);
      });
    }
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  };

  const buffer = (data, usage) => {
    const made = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, made);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    return made;
  };

  const assign = ({ program, uniforms }, values) => {
    gl.useProgram(program);
    for (const [name, value] of Object.entries(values)) {
      const at = uniforms[name];
      if (!at) continue;
      if (typeof value === "number") gl.uniform1f(at, value);
      else gl[`uniform${value.length > 4 ? 4 : value.length}fv`](at, value);
    }
  };

  const engine = {
    resize(width, height, ratio) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },

    // Each form is one Float32Array of [x, y, width, height] per flake, all the same length.
    load(shapes) {
      [...forms, ...states].forEach((old) => gl.deleteBuffer(old));
      count = shapes[0].length / 4;
      forms = shapes.map((shape) => buffer(shape, gl.STATIC_DRAW));
      states = feedback.map(() => buffer(count * STATE * FLOAT, gl.DYNAMIC_COPY));
      states.forEach((state, i) => {
        gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback[i]);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, state);
      });
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null);
      pair = "";
    },

    // Puts every flake at rest in one form, whose corner is at (x, y) on screen.
    settle(shape, [x, y]) {
      const state = new Float32Array(count * STATE);
      for (let i = 0; i < count; i++) {
        state[i * STATE] = x + shape[i * 4];
        state[i * STATE + 1] = y + shape[i * 4 + 1];
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, states[current]);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, state);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
    },

    step(from, to, values) {
      connect(from, to);
      assign(step, { uCount: count, ...values });
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.bindVertexArray(arrays.step[current]);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback[1 - current]);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS, 0, count);
      gl.endTransformFeedback();
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.disable(gl.RASTERIZER_DISCARD);
      current = 1 - current;
    },

    draw(from, to, values) {
      connect(from, to);
      assign(draw, { uCount: count, ...values });
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindVertexArray(arrays.draw[current]);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.bindVertexArray(null);
    },

    // One frame nobody sees. Drivers put off some work until a shader is first used, and an
    // error is better found now than on stage. Resolves to whether all went well.
    async rehearse() {
      engine.step(0, 1, {});
      engine.draw(0, 1, {});
      await caughtUp(gl);
      return !gl.isContextLost() && gl.getError() === gl.NO_ERROR;
    },
  };
  return engine;
}
