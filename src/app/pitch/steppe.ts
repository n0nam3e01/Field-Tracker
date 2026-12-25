import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, DataTexture, DataUtils, HalfFloatType, InstancedBufferAttribute, InstancedMesh, LinearFilter,
  LinearSRGBColorSpace, Matrix4, Mesh, NoToneMapping, OctahedronGeometry, PerspectiveCamera, PlaneGeometry, Quaternion, RedFormat, RepeatWrapping,
  Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderer, DoubleSide, Euler,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * The landscape behind the pitch, drawn live: one steppe, one camera, moved only by the reader's own scrolling.
 * It starts in the wheat at dawn, flies along a row of columns (rain per season, real values, true to scale from zero),
 * and climbs over the fields into the day. Nothing loops: when the page rests, nothing is drawn.
 */

export type Stop = "start" | "rain" | "problem" | "people" | "answers" | "trust" | "plans" | "open";

export interface SteppeInput {
  canvas: HTMLCanvasElement;
  /** Slides in page order. */
  stops: { id: Stop; el: HTMLElement }[];
  /** Rain in mm, one value per season, oldest first. */
  rain: number[];
  /** Two seasons to point at, with the page elements that carry their labels. */
  marks: { index: number; label: HTMLElement; color: string }[];
  /** Free height on the row slide, in pixels: from under the captions to above the source. On a phone the columns stay inside it. */
  free: () => [number, number];
  /** 0 to 1 along the row of columns, for the captions. */
  onRain: (progress: number) => void;
  /** The browser took the drawing context away, or it is too slow here: show the still pictures again. */
  onFail: () => void;
}

/** The light over one slide. Colours are what the screen shows (no tone mapping), so text contrast can be planned. */
interface Light {
  sun: [number, number, number];
  zenith: string; horizon: string; glow: string; cloud: string; cloudShade: string;
  /** Lower = more clouds. */
  cover: number;
  /** Field colours are day colours times this. */
  field: string;
  haze: number;
  /** Extra shade under light text: how much, and how much of it only on the left. */
  shade: [number, number];
}

const NIGHT: Light = {
  sun: [-0.5, 0.1, -1], zenith: "#0b1626", horizon: "#2a4059", glow: "#3d5168", cloud: "#3a4f6a", cloudShade: "#152335",
  cover: 0.42, field: "#4a5a66", haze: 0.1, shade: [0.12, 0],
};
const LIGHT: Record<Stop, Light> = {
  start: {
    sun: [0.26, 0.04, -1], zenith: "#10223f", horizon: "#5a7797", glow: "#ffb478", cloud: "#7d9cba", cloudShade: "#1f3350",
    cover: 0.42, field: "#56646b", haze: 0.1, shade: [0.5, 1],
  },
  rain: { ...NIGHT, horizon: "#324b68" },
  problem: NIGHT,
  people: {
    sun: [-0.42, 0.16, -1], zenith: "#5482b0", horizon: "#dbe3ea", glow: "#ffdbb8", cloud: "#f7f7fa", cloudShade: "#8ca8c7",
    cover: 0.46, field: "#dfe6e4", haze: 0.075, shade: [0, 0],
  },
  answers: {
    sun: [0.3, 0.4, -1], zenith: "#a9c3da", horizon: "#e6edf3", glow: "#524a40", cloud: "#fafcfd", cloudShade: "#c3d2e0",
    cover: 0.4, field: "#e8eeec", haze: 0.12, shade: [0, 0],
  },
  trust: {
    sun: [0.2, 0.5, -1], zenith: "#7f97ae", horizon: "#ccdbe6", glow: "#404040", cloud: "#e6edf2", cloudShade: "#8199b2",
    cover: 0.36, field: "#d8dedd", haze: 0.06, shade: [0, 0],
  },
  plans: {
    sun: [-0.7, 0.5, -1], zenith: "#122f54", horizon: "#7796b0", glow: "#4d4a46", cloud: "#6583a3", cloudShade: "#2c4a6d",
    cover: 0.5, field: "#a9bab4", haze: 0.04, shade: [0.2, 0],
  },
  open: {
    sun: [0.55, 0.2, -1], zenith: "#365c87", horizon: "#c2d4e0", glow: "#ffdbad", cloud: "#f7f7f7", cloudShade: "#8099b5",
    cover: 0.45, field: "#f2f6ee", haze: 0.03, shade: [0, 0],
  },
};

/* ---------- The row of columns ---------- */
/** Left of the camera, so that time runs from left to right on the screen. */
const ROW_X = -10;
const ROW_Z = -40;
const STEP = 3.2;
/** World units per mm, the same for every column. */
const PER_MM = 8.4 / 320;
const columnZ = (i: number) => ROW_Z - i * STEP;

/* ---------- Camera: position and the point it looks at ---------- */
type Pose = [px: number, py: number, pz: number, tx: number, ty: number, tz: number];
const mixPose = (a: Pose, b: Pose, t: number) => a.map((v, i) => v + (b[i]! - v) * t) as Pose;
const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

const VERTEX = /* glsl */ `
varying vec2 vNdc;
void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }`;

/** The light at one pixel: the slide above the edge keeps its own light, the next one brings its light up with it. */
const STATE = /* glsl */ `
uniform vec3 uSun[2], uZen[2], uHor[2], uGlow[2], uCloud[2], uCloudShade[2], uField[2];
uniform vec4 uMore[2]; // cover, haze, shade, shade on the left only
uniform vec3 uEdge; // where the next slide begins, softness above and below, in pixels from the bottom
uniform vec2 uSize;
float lightAt() { return 1.0 - smoothstep(uEdge.x - uEdge.z, uEdge.x + uEdge.y, gl_FragCoord.y); }
`;

const LAND = /* glsl */ `
precision highp float;
varying vec2 vNdc;
uniform sampler2D uNoise;
uniform vec3 uEye;
uniform mat4 uRay;
${STATE}
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { return texture2D(uNoise, p / 16.0).r; }
float cloudy(vec2 p) { return n(p) + (n(p * 5.3 + 4.0) - 0.5) * 0.2; }
void main() {
  float w = lightAt();
  vec3 sun = normalize(mix(uSun[0], uSun[1], w)), zen = mix(uZen[0], uZen[1], w), hor = mix(uHor[0], uHor[1], w);
  vec3 glow = mix(uGlow[0], uGlow[1], w), cl = mix(uCloud[0], uCloud[1], w), cs = mix(uCloudShade[0], uCloudShade[1], w), field = mix(uField[0], uField[1], w);
  vec4 more = mix(uMore[0], uMore[1], w);
  vec4 r = uRay * vec4(vNdc, 1.0, 1.0);
  vec3 d = normalize(r.xyz / r.w - uEye);
  float s = max(dot(d, sun), 0.0);
  float up = max(d.y, 0.0);
  vec3 col = mix(hor, zen, pow(smoothstep(0.0, 0.62, up), 0.62)) + glow * (pow(s, 7.0) * 0.16 + pow(s, 70.0) * 0.2 + pow(s, 1400.0) * 0.4);
  // Two layers of cloud on flat ceilings; they pass overhead as the camera moves.
  for (int k = 0; k < 2; k++) {
    float H = k == 0 ? 3.4 : 1.35;
    vec2 p = d.xz / (up + 0.055) * H * 0.42 * vec2(0.62, 1.0) + uEye.xz * (k == 0 ? 0.004 : 0.008) + float(k) * 7.3 + 5.7;
    vec2 q = p + (vec2(n(p * 0.8 + 2.0), n(p * 0.8 + 9.0)) - 0.5) * 1.6;
    float a = cloudy(q), b = cloudy(q + normalize(sun.xz - d.xz * 0.6) * 0.14);
    float den = smoothstep(more.x, more.x + 0.3, a) * smoothstep(0.0, 0.05, d.y);
    vec3 c = mix(cs, cl, clamp(0.55 + (a - b) * 3.4, 0.0, 1.0)) + glow * pow(s, 10.0) * 0.4 * (1.0 - den * 0.6);
    c = mix(hor, c, smoothstep(0.0, 0.13, d.y) * 0.85 + 0.1);
    col = mix(col, c, den * (k == 0 ? 0.55 : 0.88));
  }
  // The ground: strips of fields with crop rows, tree belts and roads.
  float t = uEye.y / max(-d.y, 0.0004);
  vec2 g = (uEye.xz + d.xz * t) / 14.0;
  vec2 rp = mat2(0.936, -0.352, 0.352, 0.936) * g;
  float px = length(fwidth(rp));
  if (d.y < 0.0) {
    vec2 cell = vec2(5.2, 2.6);
    float row = floor(rp.y / cell.y);
    rp.x += h(vec2(row, 3.0)) * 7.0;
    vec2 id = vec2(floor(rp.x / cell.x), row), f = vec2(fract(rp.x / cell.x), fract(rp.y / cell.y));
    float k = h(id + 2.0);
    vec3 c = k < 0.3 ? vec3(0.55, 0.60, 0.50) : k < 0.55 ? vec3(0.36, 0.47, 0.41) : k < 0.82 ? vec3(0.66, 0.66, 0.54) : vec3(0.43, 0.51, 0.49);
    float rows = sin((h(id + 7.0) < 0.7 ? rp.x : rp.y) * 82.0) * 0.5 + 0.5;
    c *= 1.0 - 0.16 * rows * smoothstep(0.03, 0.006, px);
    c *= 0.86 + 0.3 * n(g * 2.2) + 0.12 * (n(g * 23.0) - 0.5) * smoothstep(0.05, 0.01, px);
    c *= mix(0.72, 1.12, smoothstep(0.36, 0.6, n(g * 0.16 + 4.0)));
    float edge = min(f.y, 1.0 - f.y) * cell.y, side = min(f.x, 1.0 - f.x) * cell.x;
    c = mix(c, c * 1.18 + 0.03, smoothstep(0.05 + px, 0.03, side) * 0.6);
    c = mix(c, vec3(0.13, 0.22, 0.19), smoothstep(0.09 + 0.05 * n(rp * 9.0) + px, 0.05, edge) * step(0.3, h(vec2(row + step(0.5, f.y), 11.0))) * 0.9);
    c *= field;
    float shine = pow(max(dot(normalize(vec3(d.x, -d.y, d.z)), sun), 0.0), 16.0);
    c += glow * shine * 0.16;
    float far = 1.0 - exp(-pow(t / 95.0 * more.y * 10.0, 1.25) * 0.55);
    col = mix(c, hor + glow * 0.22 * shine, clamp(far, 0.0, 1.0));
  }
  float shade = more.z * mix(1.0, smoothstep(0.42, -0.1, vNdc.x), more.w * smoothstep(1.0, 1.4, uSize.x / uSize.y));
  col = mix(col, vec3(0.045, 0.1, 0.17), shade);
  col += (h(gl_FragCoord.xy * 0.71) - 0.5) * 0.014;
  // Bright parts ease toward white instead of clipping.
  col = mix(col, 0.82 + 0.18 * (1.0 - exp(-(col - 0.82) / 0.18)), step(0.82, col));
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

/** Glass columns: see-through faces, brighter toward the top, a thin lit edge. */
const COLUMN_VERTEX = /* glsl */ `
attribute vec4 aData; // season number, height, x, z
attribute vec3 aTint;
uniform float uGrown, uStand;
varying vec3 vTint, vN, vP; varying vec2 vUv; varying float vH;
void main() {
  float k = smoothstep(aData.x, aData.x + 5.0, uGrown) * uStand;
  vec3 p = position * vec3(1.7, aData.y * k, 1.7) + vec3(aData.z, 0.0, aData.w);
  vTint = aTint; vUv = uv; vN = normal; vP = p; vH = position.y;
  gl_Position = k < 0.002 ? vec4(2.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const COLUMN = /* glsl */ `
precision highp float;
varying vec3 vTint, vN, vP; varying vec2 vUv; varying float vH;
${STATE}
void main() {
  float w = lightAt();
  vec3 hor = mix(uHor[0], uHor[1], w);
  vec2 e = min(vUv, 1.0 - vUv), f = fwidth(vUv) * 1.4 + 0.0001;
  float rim = 1.0 - min(smoothstep(0.0, f.x + 0.02, e.x), smoothstep(0.0, f.y + 0.004, e.y));
  vec3 v = normalize(cameraPosition - vP);
  float side = abs(vN.x) > 0.5 ? 0.86 : abs(vN.y) > 0.5 ? 1.25 : 0.68;
  vec3 c = vTint * side * mix(0.55, 1.05, vH) + rim * 0.3;
  c += pow(1.0 - abs(dot(v, vN)), 3.0) * 0.16;
  float far = 1.0 - exp(-pow(distance(cameraPosition, vP) / 120.0, 2.0));
  gl_FragColor = vec4(mix(c, hor, far * 0.85), mix(0.62, 0.95, max(vH, rim)));
}`;

/** Wheat against the light: dark straw, bright along the edges that face the sun. */
const WHEAT_VERTEX = /* glsl */ `
attribute float aPart;
uniform float uWind;
varying float vPart, vY, vFar; varying vec3 vN, vP;
void main() {
  vec4 p = instanceMatrix * vec4(position, 1.0);
  float bend = position.y * position.y;
  p.x += bend * (0.05 * sin(uWind + p.z * 0.9 + p.x * 0.6) + 0.02 * sin(uWind * 2.3 + p.x * 3.0));
  vPart = aPart; vY = position.y; vN = mat3(instanceMatrix) * normal; vP = p.xyz;
  vec4 m = viewMatrix * p; vFar = -m.z;
  gl_Position = projectionMatrix * m;
}`;
const WHEAT = /* glsl */ `
precision highp float;
varying float vPart, vY, vFar; varying vec3 vN, vP;
${STATE}
void main() {
  float w = lightAt();
  vec3 sun = normalize(mix(uSun[0], uSun[1], w)), hor = mix(uHor[0], uHor[1], w), glow = mix(uGlow[0], uGlow[1], w), field = mix(uField[0], uField[1], w);
  vec3 d = normalize(vP - cameraPosition);
  float through = pow(max(dot(d, sun), 0.0), 9.0);
  vec3 nn = normalize(vN);
  float rim = pow(1.0 - abs(dot(nn, d)), 2.0), top = nn.y * 0.5 + 0.5, lit = pow(max(dot(nn, sun), 0.0), 1.5);
  vec3 c = (vPart > 0.5 ? vec3(0.62, 0.54, 0.38) : vec3(0.3, 0.34, 0.27)) * field * mix(0.12, 0.8, vY * vY) * mix(0.35, 1.15, top);
  c += glow * (through * (vPart > 0.5 ? 0.5 : 0.16) * (0.35 + lit) + lit * rim * 0.22 * vY) + hor * rim * top * 0.16;
  gl_FragColor = vec4(mix(c, hor * 0.6, smoothstep(9.0, 26.0, vFar) * 0.7), 1.0);
}`;

/** Repeating noise, five octaves in one picture, so the sky needs one look-up instead of forty sums. */
function noiseTexture(): DataTexture {
  const N = 512;
  let seed = 20261225;
  const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const sum = new Float32Array(N * N);
  let gain = 0.5;
  for (let cells = 16; cells <= 256; cells *= 2, gain *= 0.5) {
    const grid = Float32Array.from({ length: cells * cells }, random);
    const size = N / cells;
    for (let y = 0; y < N; y++) {
      const gy = Math.floor(y / size), fy = smooth(y / size - gy), y0 = gy * cells, y1 = ((gy + 1) % cells) * cells;
      for (let x = 0; x < N; x++) {
        const gx = Math.floor(x / size), fx = smooth(x / size - gx), x1 = (gx + 1) % cells;
        const top = grid[y0 + gx]! * (1 - fx) + grid[y0 + x1]! * fx, low = grid[y1 + gx]! * (1 - fx) + grid[y1 + x1]! * fx;
        sum[y * N + x]! += gain * (top * (1 - fy) + low * fy);
      }
    }
  }
  const t = new DataTexture(Uint16Array.from(sum, (v) => DataUtils.toHalfFloat(v)), N, N, RedFormat, HalfFloatType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** One ear of wheat on a bent stem, one unit tall. */
function wheatGeometry(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const add = (g: BufferGeometry, part: number) => {
    const flat = g.index ? g.toNonIndexed() : g;
    flat.deleteAttribute("uv");
    flat.setAttribute("aPart", new BufferAttribute(new Float32Array(flat.getAttribute("position").count).fill(part), 1));
    parts.push(flat);
  };
  const lean = (y: number) => 0.16 * y * y;
  const blade = (width: number, from: number, length: number, out: number, turn: number, part: number) => {
    const g = new PlaneGeometry(width, 1, 1, 5).translate(0, 0.5, 0);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const k = p.getY(i);
      p.setXYZ(i, p.getX(i) * (1 - k * 0.8), from + k * length - out * k * k * 0.5, out * k * k);
    }
    g.rotateY(turn);
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + lean(p.getY(i)));
    g.computeVertexNormals();
    add(g, part);
  };
  for (const turn of [0, Math.PI / 2]) blade(0.016, 0, 0.84, 0, turn, 0);
  blade(0.03, 0.22, 0.4, 0.26, 0.7, 0);
  blade(0.026, 0.42, 0.32, 0.2, 3.6, 0);
  for (let i = 0; i < 16; i++) {
    const y = 0.76 + (i >> 1) * 0.03, a = (i % 2) * Math.PI + (i >> 1) * 0.35, r = 0.02 * (1 - (i >> 1) * 0.07);
    add(new OctahedronGeometry(1).scale(0.014, 0.032, 0.014).rotateZ(-Math.cos(a) * 0.35).translate(Math.cos(a) * r + lean(y), y, Math.sin(a) * r), 1);
    const awn = new PlaneGeometry(0.0035, 0.16).translate(0, 0.09, 0).rotateZ(-Math.cos(a) * 0.32).rotateX(Math.sin(a) * 0.32);
    add(awn.translate(lean(y), y, 0), 1);
  }
  return mergeGeometries(parts);
}

export function mountSteppe({ canvas, stops, rain, marks, free, onRain, onFail }: SteppeInput): () => void {
  const renderer = new WebGLRenderer({ canvas, antialias: true, failIfMajorPerformanceCaveat: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.toneMapping = NoToneMapping;
  const small = window.innerWidth < 1024;
  const camera = new PerspectiveCamera(45, 1, 0.05, 900);

  /* Colours are used as written, so they go in without a conversion. */
  const rgb = (hex: string) => { const c = new Color().setStyle(hex, LinearSRGBColorSpace); return new Vector3(c.r, c.g, c.b); };
  const pair = () => [new Vector3(), new Vector3()];
  const shared = {
    uSun: { value: pair() }, uZen: { value: pair() }, uHor: { value: pair() }, uGlow: { value: pair() }, uCloud: { value: pair() },
    uCloudShade: { value: pair() }, uField: { value: pair() }, uMore: { value: [new Vector4(), new Vector4()] },
    uEdge: { value: new Vector3(-1e4, 1, 1) }, uSize: { value: new Vector2(1, 1) },
  };
  const lights = Object.fromEntries(Object.entries(LIGHT).map(([id, l]) => [id, {
    uSun: new Vector3(...l.sun).normalize(), uZen: rgb(l.zenith), uHor: rgb(l.horizon), uGlow: rgb(l.glow), uCloud: rgb(l.cloud), uCloudShade: rgb(l.cloudShade),
    uField: rgb(l.field), uMore: new Vector4(l.cover, l.haze, ...l.shade),
  }]));
  const setLight = (slot: 0 | 1, id: Stop) => {
    const l = lights[id]!;
    for (const key of ["uSun", "uZen", "uHor", "uGlow", "uCloud", "uCloudShade", "uField"] as const) shared[key].value[slot]!.copy(l[key]);
    shared.uMore.value[slot]!.copy(l.uMore);
  };

  const scene = new Scene();
  const noise = noiseTexture();
  const land = { ...shared, uNoise: { value: noise }, uEye: { value: camera.position }, uRay: { value: new Matrix4() } };
  const backdrop = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: LAND, uniforms: land, depthTest: false, depthWrite: false }));
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -1;
  scene.add(backdrop);

  const grown = { value: 0 }, stand = { value: 1 };
  // The farthest column is drawn first, so the nearer glass is laid over it.
  const order = rain.map((_, i) => rain.length - 1 - i);
  const columns = new InstancedMesh(
    new BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    new ShaderMaterial({ vertexShader: COLUMN_VERTEX, fragmentShader: COLUMN, uniforms: { ...shared, uGrown: grown, uStand: stand }, transparent: true }),
    rain.length,
  );
  columns.geometry.setAttribute("aData", new InstancedBufferAttribute(Float32Array.from(order.flatMap((i) => [i, rain[i]! * PER_MM, ROW_X, columnZ(i)])), 4));
  columns.geometry.setAttribute("aTint", new InstancedBufferAttribute(Float32Array.from(order.flatMap((i) => rgb(marks.find((m) => m.index === i)?.color ?? "#8fa9c4").toArray())), 3));
  columns.frustumCulled = false;
  scene.add(columns);

  const wind = { value: 0 };
  const count = small ? 420 : 1100;
  const wheat = new InstancedMesh(wheatGeometry(), new ShaderMaterial({ vertexShader: WHEAT_VERTEX, fragmentShader: WHEAT, uniforms: { ...shared, uWind: wind }, side: DoubleSide }), count);
  {
    let seed = 7;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const m = new Matrix4(), q = new Quaternion(), e = new Euler();
    for (let i = 0; i < count; i++) {
      const depth = 1.5 + 15 * Math.pow(random(), 1.5);
      const height = 0.66 + 0.34 * random();
      q.setFromEuler(e.set((random() - 0.5) * 0.24, random() * Math.PI * 2, (random() - 0.5) * 0.24));
      wheat.setMatrixAt(i, m.compose(new Vector3((random() - 0.5) * (2 + depth * 1.9), 0, -depth), q, new Vector3(height, height, height)));
    }
  }
  wheat.frustumCulled = false;
  scene.add(wheat);

  /* ---------- Where the camera is ---------- */
  const middle = marks.reduce((n, m) => n + columnZ(m.index), 0) / marks.length;
  let tall = false;
  const pose = (id: Stop, q: number): Pose => {
    switch (id) {
      case "start": return [0, 1.3, 0.4, 0.4, 1.3 + (tall ? 13 : 15), -100];
      case "rain": {
        const from: Pose = [4, 9, -14, -9, 4.5, -60];
        const along: Pose = tall ? [3, 8, middle + 60, -9, 5, middle + 10] : [5, 6.5, middle + 58, -6, 5.6, middle + 8];
        const near: Pose = tall ? [13, 6.5, middle + 20, ROW_X + 0.5, 7.6, middle] : [10, 4.4, middle + 15, ROW_X + 5, 6, middle - 1.5];
        // Slow at both ends; the last fifth of the way the camera rests on the two seasons.
        const k = Math.min(1, q / 0.8);
        return k < 0.6 ? mixPose(from, along, smooth(k / 0.6) * 0.75 + (k / 0.6) * 0.25) : mixPose(along, near, smooth((k - 0.6) / 0.4));
      }
      case "problem": return [-34, 15 + 2 * q, -170 - 8 * q, -40, 34 + 2 * q, -290];
      case "people": return [-42, 13 + 2 * q, -235 - 12 * q, -30, 39 + 2 * q, -350];
      case "answers": return [-30, 20 + 3 * q, -290 - 14 * q, -30, 48 + 3 * q, -410];
      case "trust": return [-10, 26 + 3 * q, -345 - 14 * q, 0, 60 + 3 * q, -470];
      case "plans": return [14, 34 + 3 * q, -410 - 14 * q, 10, 66 + 3 * q, -535];
      case "open": return [20, 62, -470, 20, 56, -590];
    }
  };

  const eye = new Vector3(), aim = new Vector3(), goalEye = new Vector3(), goalAim = new Vector3(), point = new Vector3();
  let first = true, down = 0, zoom = 1, frame = 0, last = 0, slow = 0, ratio = Math.min(window.devicePixelRatio, small ? 1.5 : 1.75), width = 0, height = 0, dead = false;

  const resize = () => {
    width = canvas.clientWidth; height = canvas.clientHeight;
    tall = width < height;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(shared.uSize.value);
    camera.aspect = width / height;
    camera.fov = tall ? 58 : 45;
    camera.updateProjectionMatrix();
    wake();
  };

  /** Reads the page: which slides are on screen, where their edge is, and where the camera should be. */
  const read = (): number => {
    const vh = window.innerHeight;
    const boxes = stops.map((s) => { const r = s.el.getBoundingClientRect(); return { id: s.id, top: r.top, rest: Math.max(0, r.height - vh), bottom: r.bottom }; });
    const under = boxes.reduce((n, b, i) => (b.top <= 0 ? i : n), 0);
    const here = boxes[under]!, next = boxes[under + 1];
    const q = here.rest > 8 ? Math.min(1, Math.max(0, -here.top / here.rest)) : 0;
    let target = pose(here.id, q);
    setLight(0, here.id);
    if (next && next.top < vh) {
      target = mixPose(target, pose(next.id, 0), smooth(1 - next.top / vh));
      setLight(1, next.id);
      shared.uEdge.value.set((height - next.top) * ratio, Math.max(26, vh * 0.05) * ratio, Math.max(84, vh * 0.13) * ratio);
    } else {
      setLight(1, here.id);
      shared.uEdge.value.set(-1e4, 1, 1);
    }
    goalEye.set(target[0], target[1], target[2]);
    goalAim.set(target[3], target[4], target[5]);
    const row = boxes.findIndex((b) => b.id === "rain");
    const near = row < 0 ? 0 : here.id === "rain" ? (next && next.top < vh ? next.top / vh : 1) : next?.id === "rain" ? 1 - Math.min(1, next.top / vh) : 0;
    down = 0;
    zoom = 1;
    if (tall && near > 0) {
      // At rest the two marked columns and their labels take the band from 34.5 % to 74.5 % of the height.
      const [from, to] = free(), part = smooth(near), fit = Math.min(1, Math.max(0.5, (to - from) / (height * 0.43)));
      zoom = 1 + (fit - 1) * part;
      down = Math.max(0, from / fit - height * 0.345) * part;
    }
    // The columns go down into the field before the text of the next slide reaches them.
    stand.value = row < 0 || under > row ? 0 : here.id === "rain" && next ? Math.min(1, Math.max(0, 1 - 4 * (1 - next.top / vh))) : 1;
    if (row < 0 || under > row) return 1;
    // The first columns stand up while the slide is still coming in.
    return under < row ? -Math.min(1, boxes[row]!.top / vh) : q;
  };

  const draw = (now: number) => {
    frame = 0;
    if (dead) return;
    const step = last ? Math.min(100, Math.max(0, now - last)) : 16;
    // Eight slow frames in a row: draw fewer pixels; still slow at the lowest setting: give the still pictures back.
    slow = last && step > 34 ? slow + 1 : 0;
    last = now;
    if (slow > 8) {
      slow = 0;
      if (ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.72); resize(); } else { onFail(); return; }
    }
    const q = read();
    const k = first ? 1 : 1 - Math.exp(-step / 110);
    eye.lerp(goalEye, k); aim.lerp(goalAim, k);
    const goal = Math.max(0, q < 0 ? (1 + q) * 14 : 14 + Math.min(1, q / 0.55) * (rain.length - 9));
    grown.value += (goal - grown.value) * k;
    first = false;
    camera.position.copy(eye);
    // Moves the picture down and, on a short phone, makes it smaller; sky and fields fill the rest.
    camera.setViewOffset(width, height, (width - width / zoom) / 2, -down, width / zoom, height / zoom);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    land.uRay.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    wind.value = eye.z * 0.35 + eye.y * 0.5;
    wheat.visible = eye.z > -20;
    columns.visible = grown.value > 0.01 && stand.value > 0;
    renderer.render(scene, camera);
    onRain(q);
    for (const m of marks) {
      point.set(ROW_X, rain[m.index]! * PER_MM, columnZ(m.index)).project(camera);
      m.label.toggleAttribute("data-gone", stand.value < 0.98);
      m.label.style.transform = `translate(${((point.x + 1) / 2) * width}px, ${((1 - point.y) / 2) * height}px)`;
    }
    if (eye.distanceToSquared(goalEye) + aim.distanceToSquared(goalAim) > 1e-4 || Math.abs(goal - grown.value) > 0.01) wake();
    else last = 0;
  };
  const wake = () => { if (!frame && !dead) frame = requestAnimationFrame(draw); };
  const lost = (e: Event) => { e.preventDefault(); onFail(); };

  // A new size clears the canvas, so it is drawn again at once. A new page height (another language) moves the slides.
  const watch = new ResizeObserver(() => {
    if (canvas.clientWidth === width && canvas.clientHeight === height) { wake(); return; }
    resize();
    cancelAnimationFrame(frame);
    draw(performance.now());
  });
  watch.observe(canvas);
  watch.observe(document.body);
  window.addEventListener("scroll", wake, { passive: true });
  canvas.addEventListener("webglcontextlost", lost);
  resize();
  draw(performance.now());

  return () => {
    dead = true;
    cancelAnimationFrame(frame);
    watch.disconnect();
    window.removeEventListener("scroll", wake);
    canvas.removeEventListener("webglcontextlost", lost);
    for (const m of [backdrop, columns, wheat]) { m.geometry.dispose(); m.material.dispose(); }
    columns.dispose(); wheat.dispose(); noise.dispose(); renderer.dispose();
  };
}
