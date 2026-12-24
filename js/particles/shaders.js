// The physics (STEP) and the look (DRAW). Units are CSS pixels and seconds; y points down.
// uScale is 1 for the desktop name and about a half on phones, so the feel stays the same.

const SHARED = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aPosition; // x, y, z, angle
layout(location = 1) in vec4 aVelocity; // the same, per second
layout(location = 2) in vec4 aFrom;     // place in the old form: x, y, width, height
layout(location = 3) in vec4 aTo;       // place in the new form
uniform float uCount, uFlip, uLeave, uJoin, uTime, uScale;
uniform vec2 uView, uFromAt, uToAt;

const int HELD = 0, FALLING = 1, JOINED = 2;
const float DEEP = 170.0; // how far behind the page flakes fall

vec4 random(int n) {
  uvec4 v = (uvec4(n) + uvec4(1u, 7u, 13u, 29u)) * uvec4(1597334677u, 3812015801u, 2798796415u, 1979697957u);
  v ^= v >> 15; v *= 2246822519u; v ^= v >> 13;
  return vec4(v >> 8) / 16777216.0;
}

// Scrolling drives two dials from 0 to 1: uLeave empties the old form, uJoin fills the new
// one. The lower edge lets go first, in drips; the upper edge of the next form fills first.
int stageOf(int n, vec4 r) {
  float rank = (float(n) + 0.5) / uCount;
  rank = mix(1.0 - rank, rank, uFlip);
  vec2 p = aFrom.xy * 0.011 / uScale;
  float drip = 0.5 + 0.3 * sin(p.x * 2.1 + 1.7 * sin(p.x * 0.9 + p.y * 0.6)) + 0.2 * sin(p.x * 5.3 + p.y * 1.1);
  if (uLeave < 0.02 + 0.95 * mix(rank, drip, 0.28)) return HELD;
  return uJoin < 0.02 + 0.9 * mix(rank, r.y, 0.15) ? FALLING : JOINED;
}
`;

export const STEP_VERTEX = `${SHARED}
uniform float uDt, uScroll;
uniform vec4 uBrush;     // the cursor now (x, y) and one frame ago (x, y)
uniform vec4 uStroke;    // its velocity (x, y), radius, and presence from 0 to 1
uniform vec4 uEddies[8]; // whirls behind it: x, y, speed, radius
uniform vec4 uWaves[4];  // ripples: x, y, age, strength (negative: a roll, up and down like a flag)
out vec4 vPosition;
out vec4 vVelocity;

vec2 wind(vec2 p) {
  p *= 0.0045;
  float t = uTime * 0.9;
  return vec2(cos(p.y * 1.7 + t) + 0.6 * cos(p.y * 3.9 - t * 1.7 + p.x),
             -cos(p.x * 1.3 - t * 0.8) - 0.6 * cos(p.x * 4.3 + t * 1.3 + p.y));
}

// The cursor moves through the flakes like an oar through water: it pushes what is in front,
// lets it close again behind, and sheds whirls that turn left and right in turn.
vec2 current(vec2 p) {
  vec2 path = uBrush.xy - uBrush.zw;
  float along = clamp(dot(p - uBrush.zw, path) / max(dot(path, path), 0.001), 0.0, 1.0);
  vec2 away = p - (uBrush.zw + path * along);
  float d = length(away), radius = uStroke.z;
  vec2 n = away / max(d, 0.001), u = uStroke.xy;
  vec2 flow = d < radius ? u : (1.6 * dot(u, n) * n - 0.6 * u) * radius * radius / (d * d);
  flow *= uStroke.w * (1.0 - smoothstep(radius, radius * 2.6, d));
  for (int i = 0; i < 8; i++) {
    vec4 eddy = uEddies[i];
    if (eddy.z == 0.0) continue;
    vec2 q = p - eddy.xy;
    float core = eddy.w * 0.75;
    flow += eddy.z * 1.1 * vec2(-q.y, q.x) * core / (dot(q, q) + core * core) * exp(-dot(q, q) / (eddy.w * eddy.w * 5.0));
  }
  return flow;
}

void main() {
  vec4 r = random(gl_VertexID);
  int stage = stageOf(gl_VertexID, r);
  vec3 p = aPosition.xyz, v = aVelocity.xyz;
  float angle = aPosition.w, spin = aVelocity.w;

  vec4 place = stage == HELD ? aFrom : aTo;
  vec3 home = vec3(place.xy + (stage == HELD ? uFromAt : uToAt), 0.0);
  float loose = step(place.w, 0.0); // the few that fly like sparks

  // Flakes that belong to a form move with the page, a little late, so it sways like cloth.
  // Falling ones are on their own.
  if (stage != FALLING) {
    float late = 0.10 + 0.08 * sin(home.x * 0.021 / uScale + 1.5 * sin(home.x * 0.007 / uScale + uTime));
    float near = 1.0 - smoothstep(30.0 * uScale, 150.0 * uScale, distance(p, home + vec3(0.0, uScroll, 0.0)));
    p.y -= uScroll * (1.0 - late * near);
  }
  // After a jump across the page, come in from just off screen, not from the last form.
  p.y = stage == FALLING ? max(p.y, -uView.y * 0.3) : clamp(p.y, home.y - uView.y * 1.2, home.y + uView.y * 1.2);

  vec3 gap = home - p;
  float far = length(gap);
  vec3 a;
  if (stage == FALLING) {
    // A form lets go like dry sand: every flake gets its own small push and its own weight.
    // They drop behind the page, a little smaller and dimmer, so text in front stays readable.
    vec2 gravity = vec2(gap.x * 2.0, uView.y * (4.7 + 1.8 * r.w));
    vec2 crumble = (r.xy - 0.5) * vec2(3200.0, 1600.0) * uScale * exp(-abs(v.y) / (400.0 * uScale));
    float depth = mix(-DEEP, DEEP, loose) * uScale;
    a = vec3(gravity + crumble + wind(p.xy) * 700.0 * uScale, (depth - p.z) * 40.0 - v.z * 9.0) - v * 0.5;
  } else {
    // Close to home, a spring that overshoots and settles. Further out, steer for home and
    // brake in time to land.
    vec3 spring = gap * mix(84.0, 60.0, loose) - v * (mix(6.4, 5.5, loose) + 0.007 / uScale * length(v));
    float speed = min(uView.y * 3.0, sqrt(16000.0 * uScale * far)) * (0.94 + 0.12 * r.w);
    vec3 steer = (gap / max(far, 1.0) * speed - v) * 13.0;
    float flying = smoothstep(50.0 * uScale, 220.0 * uScale, far);
    a = mix(spring, steer, flying);
    a.xy += wind(p.xy) * 1500.0 * uScale * flying;
    a.z += (loose * 2200.0 - v.z * 2.0) * flying;
  }

  vec2 flow = current(p.xy);
  float push = length(flow);
  float grip = smoothstep(15.0, 260.0, push);
  a.xy += (flow * 0.85 - v.xy) * 15.0 * grip;
  a.z += loose * push * grip * 14.0 * r.y;

  for (int i = 0; i < 4; i++) {
    vec4 wave = uWaves[i];
    vec2 q = p.xy - wave.xy;
    float d = length(q);
    float x = (d - wave.z * 1300.0 * uScale) / (90.0 * uScale);
    float ripple = exp(-x * x) * cos(x * 2.6) * abs(wave.w);
    a.xy += (wave.w < 0.0 ? vec2(0.0, 1.0) : q / max(d, 1.0)) * ripple * 5200.0 * uScale;
    a.z += loose * max(ripple, 0.0) * 9000.0 * uScale;
  }

  v += a * uDt;
  p += v * uDt;

  // Below the fold, fallen flakes wait under the place where the next form will appear.
  float fold = uView.y + 24.0 + 120.0 * r.x;
  if (stage == FALLING && p.y > fold) {
    p = vec3(p.x, fold, 0.0);
    v = vec3(gap.x * 5.0, 0.0, 0.0);
  }

  // Falling flakes tumble. Motion is heat: one that flies home at speed keeps its back to us,
  // and turns face up as it lands.
  if (stage == FALLING) {
    spin += ((r.z - 0.5) * 44.0 - spin) * 9.0 * uDt;
  } else {
    bool hot = far > 60.0 * uScale && length(v.xy) > (650.0 + 700.0 * r.x) * uScale;
    float turns = angle / 6.28319;
    float goal = 6.28319 * (hot ? floor(turns) + 0.5 : floor(turns + 0.5));
    spin += ((goal - angle) * 110.0 - spin * 13.0) * uDt;
  }
  angle += spin * uDt;

  vPosition = vec4(p, angle);
  vVelocity = vec4(v, spin);
}`;

export const STEP_FRAGMENT = `#version 300 es
precision mediump float;
void main() {}`;

export const WORDS = 16; // how many pieces of text the flakes can make room for at once

export const DRAW_VERTEX = `${SHARED}
uniform vec3 uInk, uAccent, uFast, uGround;
uniform float uCalm; // fades the resting shimmer out before the loop sleeps
uniform vec4 uWords[${WORDS}]; // text on open ground, on screen: left, top, right, bottom
flat out vec3 vColor;

// Nothing moves behind words. A flake shrinks away as it gets close to them and grows back on the
// other side. Its path stays the same.
float roomAt(vec2 p) {
  float room = 1.0;
  for (int i = 0; i < ${WORDS}; i++) {
    vec2 d = max(uWords[i].xy - p, p - uWords[i].zw);
    room = min(room, smoothstep(2.0, 18.0, max(d.x, d.y)));
  }
  return room;
}

void main() {
  vec4 r = random(gl_InstanceID);
  // A flake keeps its old size and colour until it is about to land in the new form.
  bool landing = stageOf(gl_InstanceID, r) == JOINED && distance(aPosition.xy, uToAt + aTo.xy) < 150.0 * uScale;
  vec4 place = landing ? aTo : aFrom;
  vec2 rest = place.xy + (landing ? uToAt : uFromAt);

  // A square, turned about its own hinge, seen in perspective. One that is not quite home
  // yet grows by as much as it is off, so no hairline gaps open between neighbours.
  float off = distance(aPosition.xy, rest);
  vec2 size = abs(place.zw) + min(off * 2.0, 1.0) * (1.0 - smoothstep(6.0, 40.0, off));
  size *= roomAt(mix(uView * 0.5, aPosition.xy, 900.0 / (900.0 - clamp(aPosition.z, -500.0, 700.0))));
  vec2 corner = (vec2(gl_VertexID & 1, gl_VertexID >> 1) - 0.5) * size;
  float s = sin(aPosition.w), c = cos(aPosition.w), tilt = (r.y - 0.5) * 2.4;
  vec2 hinge = vec2(cos(tilt), sin(tilt));
  vec3 q = vec3(corner * c + hinge * dot(hinge, corner) * (1.0 - c), (hinge.x * corner.y - hinge.y * corner.x) * s);
  vec3 p = aPosition.xyz + q;
  float depth = 900.0 / (900.0 - clamp(p.z, -500.0, 700.0));
  vec2 at = mix(uView * 0.5, p.xy, depth);
  gl_Position = vec4(at / uView * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);

  // Motion is heat. A flake warms up with its speed, through the accent to the colour of the
  // fastest ones, and cools down as it lands. Its back is never cooler than the accent.
  float heat = smoothstep(150.0, 2300.0, length(aVelocity.xy) / uScale * (0.8 + 0.4 * r.x));
  vec3 color = place.z < 0.0 || c < 0.0 ? uAccent : mix(uInk, uAccent, smoothstep(0.0, 0.3, heat));
  color = mix(color, uFast, smoothstep(0.3, 0.9, heat));

  // Pushed flakes lean, so folds catch the light like silk.
  vec2 lean = (aPosition.xy - rest) / (46.0 * uScale);
  float reach = length(lean);
  lean *= (1.0 - smoothstep(1.2, 3.0, reach)) / sqrt(1.0 + reach * reach);
  float light = dot(lean, vec2(-0.55, -0.83));
  color *= (0.55 + 0.45 * abs(c)) * (1.0 + 0.28 * min(light, 0.0));
  color += (1.0 - color) * max(light, 0.0) * 0.18;

  // At rest: a fine grain, and a slow sheen that passes over it.
  float sheen = sin(rest.x * 0.006 / uScale + rest.y * 0.004 / uScale - uTime * 1.1);
  color *= 1.0 - 0.07 * r.w - 0.07 * uCalm * (0.5 - 0.5 * sheen) * (0.4 + 0.6 * r.z);
  vColor = mix(color, uGround, 0.5 * clamp(-aPosition.z / (DEEP * uScale), 0.0, 1.0));
}`;

export const DRAW_FRAGMENT = `#version 300 es
precision mediump float;
flat in vec3 vColor;
out vec4 color;
void main() { color = vec4(vColor, 1.0); }`;
