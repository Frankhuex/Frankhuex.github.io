import { createYiluo } from "./yiluo.js";
import { LIMIT } from "./racing.js";
import { DEFAULT_SPEED, DEFAULT_GAIN, curvature } from "./steering.js";
import { pickups } from "./pickups.js";
import { cosmos } from "./cosmos.js";
import { levels } from "./spectrum.js";
import * as T from "./three.module.min.js";
import { OrbitControls } from "./OrbitControls.js";
import { sky } from "./sky.js";
const renderer = new T.WebGLRenderer({
  canvas: document.querySelector("#space"),
  antialias: true,
});
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(55, 1, 0.1, 30000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enabled = false;
const skyTexture = new T.CanvasTexture(sky());
skyTexture.colorSpace = T.SRGBColorSpace;
const renderSpace = cosmos(renderer, skyTexture);
scene.fog = new T.FogExp2(0x343a83, 0.0028);
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  const bg = skyTexture;
  bg.repeat.set(
    Math.min(1, camera.aspect / 1.6),
    Math.min(1, 1.6 / camera.aspect),
  );
  bg.offset.set(0.81 * (1 - bg.repeat.x), 0.72 * (1 - bg.repeat.y));
  camera.updateProjectionMatrix();
}
resize();
addEventListener("resize", resize);
const ship = new T.Group();
scene.add(ship, new T.HemisphereLight(0xe3faff, 0x764dde, 2));
let sun = new T.DirectionalLight(0xffffff, 3);
sun.position.set(-5, 8, 3);
scene.add(sun);
function part(geo, color, x, y, z, glow = false) {
  const mesh = new T.Mesh(
    geo,
    glow
      ? new T.MeshBasicMaterial({ color })
      : new T.MeshStandardMaterial({
          color,
          metalness: 0.35,
          roughness: 0.32,
          flatShading: true,
          side: T.DoubleSide,
        }),
  );
  ship.add(mesh);
  mesh.position.set(x, y, z);
  return mesh;
}
const cyan = 0x77ffff,
  white = 0xeafaff,
  navy = 0x17204a;
function hull(x, y, z, w, h, l, color) {
  let m = part(new T.OctahedronGeometry(1), color, x, y, z);
  m.scale.set(w, h, l);
}
hull(0, 0, 0, 0.74, 0.45, 2.15, white);
hull(0, 0.31, -0.18, 0.41, 0.35, 1.14, navy);
hull(0, 0.41, -0.23, 0.33, 0.27, 0.92, 0x189fb9);
const canopy = ship.children.slice(1);
let pilot;
export function setSkin(name) {
  const active = name === "yiluo";
  if (active && !pilot) {
    pilot = createYiluo();
    ship.add(pilot.pod);
  }
  if (pilot) pilot.pod.visible = active;
  for (const part of canopy) part.visible = !active;
}
const engines = [];
for (let s of [-1, 1]) {
  function fin(points, color) {
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        points.map(([x, y, z]) => [s * x, y, z]).flat(),
        3,
      ),
    );
    geo.computeVertexNormals();
    part(geo, color, 0, 0, 0);
  }
  fin(
    [
      [0.2, 0, -1.55],
      [2.25, 0.24, 1.45],
      [0.25, 0.14, 0.94],
    ],
    white,
  );
  fin(
    [
      [0.3, 0.15, -0.86],
      [1.92, 0.26, 1.37],
      [0.42, 0.2, 1],
    ],
    navy,
  );
  fin(
    [
      [1, 0.21, 0.29],
      [2.25, 0.26, 1.45],
      [1.93, 0.26, 1.38],
    ],
    0x17dcff,
  );
  fin(
    [
      [0.69, 0.1, -0.12],
      [0.96, 0.93, 1.26],
      [0.81, 0.13, 1.06],
    ],
    white,
  );
  hull(0.72 * s, 0, 0.23, 0.35, 0.3, 1.49, navy);
  hull(0.72 * s, 0.16, 0.06, 0.32, 0.22, 1.26, white);
  for (let [z, r, c] of [
    [1.21, 0.31, navy],
    [1.35, 0.23, cyan],
    [1.37, 0.14, 0xffffff],
  ])
    part(
      new T.CylinderGeometry(r, r, 0.15, 8),
      c,
      0.72 * s,
      0,
      z,
      c !== navy,
    ).rotation.x = Math.PI / 2;
  let jet = part(
    new T.ConeGeometry(0.19, 2.9, 12),
    cyan,
    0.72 * s,
    0,
    2.9,
    true,
  );
  jet.rotation.x = Math.PI / 2;
  jet.material.transparent = true;
  jet.material.depthWrite = false;
  jet.material.blending = T.AdditiveBlending;
  const plume = new T.DataTexture(
    new Uint8Array([
      255, 255, 255, 255, 200, 254, 255, 240, 132, 202, 255, 148, 149, 108, 255,
      55, 111, 75, 255, 0,
    ]),
    1,
    5,
  );
  plume.magFilter = plume.minFilter = T.LinearFilter;
  plume.needsUpdate = true;
  jet.material.map = plume;
  let sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: glowTexture(),
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sprite.position.set(s * 0.72, 0, 1.65);
  sprite.scale.setScalar(1.75);
  ship.add(sprite);
  engines.push({ jet, sprite });
}
function glowTexture() {
  let c = document.createElement("canvas");
  c.width = c.height = 64;
  let ctx = c.getContext("2d"),
    g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "white");
  g.addColorStop(0.35, "#00cdff");
  g.addColorStop(1, "transparent");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
// A strip per 1/60 second. Keep only the active block writable.
const material = new T.ShaderMaterial({
  uniforms: {
    waveStrength: { value: 0 },
    wall: { value: 0 },
    skyMap: { value: skyTexture },
    skyScale: { value: skyTexture.repeat },
    skyOffset: { value: skyTexture.offset },
    resolution: { value: new T.Vector2() },
  },
  transparent: true,
  side: T.DoubleSide,
  vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 v;
uniform sampler2D skyMap;
uniform float waveStrength,wall;
uniform vec2 skyScale,skyOffset,resolution;
void main(){
float x=abs(v.x),z=v.y;
float grain=fract(sin(dot(gl_FragCoord.xy,vec2(3.81,54.1)))*32761.);
vec3 edge=vec3(.36,.72,1.);
vec3 col=mix(vec3(.27,.39,.68),edge,.24+pow(x,4.)*.65)+grain*.085;
vec2 uvSky=skyOffset+skyScale*(gl_FragCoord.xy/resolution+(grain-.5)*.012);
vec3 frost=sqrt(texture2D(skyMap,uvSky,3.).rgb);
col=mix(col,frost+.13,.33);
float a=.69+.16*x;
float line=1.-smoothstep(.008,.014,abs(x-.94));
float grid=1.-smoothstep(.01,.04,abs(mod(z,4.)-2.));
float dash=step(x,.013)*step(mod(z,5.),2.5);
float mark=step(.69,x)*step(x,.84)*step(mod(z-x*2.,8.),.52);
col+=edge*(grid*.24+mark*.66)+vec3(dash*.7);
float hue=.51+.46*waveStrength;
vec3 rail=.55+.45*cos(6.2831853*(hue+vec3(0.,.667,.333)));
col+=rail*.32*exp(-abs(x-.94)*45.);
col=mix(col,rail*1.28,line);
if(x>.984)col=rail;
if(v.x*wall>0.)col=mix(col,vec3(1.,.13,.04),smoothstep(.71,.97,x)*smoothstep(.75,1.,abs(wall)));
gl_FragColor=vec4(col,min(1.,a+line+dash+mark+step(.984,x)));
}`,
});
const blocks = [],
  bounds = new T.Box3(),
  N = 512;
export const path = [];
export function resetPath() {
  for (const b of blocks) {
    scene.remove(b);
    b.geometry.dispose();
  }
  blocks.length = path.length = 0;
  bounds.makeEmpty();
}
function addVertex(p, i) {
  let block = blocks.at(-1),
    k = i % N;
  if (k === 0) {
    const geo = new T.BufferGeometry(),
      idx = [];
    for (let j = 0; j < N * 2; j += 2)
      idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
    geo.setIndex(idx);
    for (const [name, n] of [
      ["position", 3],
      ["uv", 2],
    ])
      geo.setAttribute(
        name,
        new T.BufferAttribute(new Float32Array((N + 1) * 2 * n), n).setUsage(
          T.DynamicDrawUsage,
        ),
      );
    block = new T.Mesh(geo, material);
    block.frustumCulled = false;
    scene.add(block);
    blocks.push(block);
  }
  function write(b, j) {
    const { position, uv } = b.geometry.attributes;
    for (let s of [-1, 1]) {
      let m = j * 2 + (s + 1) / 2;
      position.setXYZ(
        m,
        p.x + s * 4 * Math.cos(p.a),
        p.y,
        p.z + s * 4 * Math.sin(p.a),
      );
      uv.setXY(m, s, ((i - 1) * speed) / 60);
    }
    position.needsUpdate = uv.needsUpdate = true;
    b.geometry.setDrawRange(0, j * 6);
  }
  if (!k && i) write(blocks.at(-2), N);
  write(block, k);
}
export let speed = DEFAULT_SPEED;
export function setSpeed(value) {
  speed = value;
  if (path.length) rebuild();
}
export let gain = DEFAULT_GAIN;
export function setGain(value) {
  gain = value;
  rebuild();
}
function rebuild() {
  const angles = path.map((p) => p.angle);
  resetPath();
  angles.forEach(append);
}
export function radius(angle) {
  return 1 / Math.abs(curvature(angle, gain));
}
export function append(angle) {
  let i = path.length,
    last = path.at(-1),
    distance = speed / 60,
    da = curvature(angle, gain) * distance;
  const p = new T.Vector3();
  p.a = 0;
  p.angle = angle;
  if (last) {
    p.a = last.a + da;
    p.set(
      last.x + distance * Math.sin(last.a + da / 2),
      i * distance * 0.06,
      last.z - distance * Math.cos(last.a + da / 2),
    );
  }
  addPoint(p);
}
export function restore(points) {
  resetPath();
  for (const [x, y, z, a, angle] of points) {
    const p = new T.Vector3(x, y, z);
    p.a = a;
    p.angle = angle;
    addPoint(p);
  }
}
function addPoint(p) {
  const i = path.length;
  path.push(p);
  bounds.expandByPoint(p);
  if (!i) addVertex({ x: 0, y: -0.9, z: 15, a: 0 }, 0);
  addVertex(p, i + 1);
}
// Project the current curvature ahead without inserting predicted samples into the recording.
const lead = new T.PlaneGeometry(8, 30, 1, 60);
const guide = new T.Mesh(lead, material);
guide.frustumCulled = false;
scene.add(guide);
const ahead = Array.from({ length: 61 }, () => new T.Vector3());
function predict() {
  const end = path.at(-1),
    { position, uv } = lead.attributes;
  let { x, y, z, a } = end;
  const step = curvature(end.angle, gain) / 2;
  for (let i = 0; i <= 60; i++) {
    ahead[i].set(x, y, z);
    ahead[i].a = a;
    for (let s of [-1, 1]) {
      let j = i * 2 + (s + 1) / 2;
      position.setXYZ(j, x + s * 4 * Math.cos(a), y, z + s * 4 * Math.sin(a));
      uv.setXY(j, s, ((path.length - 1) * speed) / 60 + i * 0.5);
    }
    x += 0.5 * Math.sin(a + step / 2);
    z -= 0.5 * Math.cos(a + step / 2);
    y += 0.03;
    a += step;
  }
  position.needsUpdate = uv.needsUpdate = true;
}
// Local -Z points along the nose. Integrate a constant turn from the ship
// center, leaving the first few meters clear of the hull.
const arcSteps = 64;
const arcGeometry = new T.PlaneGeometry(1, 1, 1, arcSteps);
const arcPositions = arcGeometry.attributes.position;
arcPositions.setUsage(T.DynamicDrawUsage);
const arcColors = [];
for (let i = 0; i <= arcSteps; i++) {
  const alpha = 1 - Math.pow(i / arcSteps, 4);
  for (let j = 0; j < 2; j++) arcColors.push(1, 1, 1, alpha);
}
arcGeometry.setAttribute("color", new T.Float32BufferAttribute(arcColors, 4));
const turnArc = new T.Mesh(arcGeometry, new T.MeshBasicMaterial({
  vertexColors: true, transparent: true, depthWrite: false,
  side: T.DoubleSide, fog: false,
}));
turnArc.frustumCulled = false;
turnArc.renderOrder = 2;
scene.add(turnArc);
function traceTurn(heading, k) {
  turnArc.position.copy(ship.position);
  turnArc.rotation.y = -heading;
  const length = Math.min(32, 1.95 / Math.abs(k));
  for (let i = 0; i <= arcSteps; i++) {
    const t = i / arcSteps;
    const d = 2.25 + (length - 2.25) * t;
    const angle = d * k;
    const half = angle / 2;
    const chord = half === 0 ? d : d * Math.sin(half) / half;
    const x = chord * Math.sin(half), z = -chord * Math.cos(half);
    const width = 0.09 + 0.045 * t;
    const dx = width * Math.cos(angle), dz = width * Math.sin(angle);
    arcPositions.setXYZ(2 * i, x - dx, d * 0.06, z - dz);
    arcPositions.setXYZ(2 * i + 1, x + dx, d * 0.06, z + dz);
  }
  arcPositions.needsUpdate = true;
}
let prev = -1;
let followedRun = null, cameraHeading = 0, cameraTime = 0;
export function draw(time, mode, growing, showShip, race, preview) {
  material.uniforms.wall.value = (race?.x || 0) / LIMIT;
  const lobby = document.body.classList.contains("home");
  if (lobby) {
    const wide = innerWidth > 680 || innerWidth > innerHeight;
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      wide ? -innerWidth * (innerHeight < 580 ? 0.135 : 0.195) : 0,
      wide ? -innerHeight * 0.035 : innerHeight * 0.1,
      innerWidth,
      innerHeight,
    );
  } else if (camera.view?.enabled) camera.clearViewOffset();
  guide.visible = !!(growing && path.length && mode === 0);
  if (guide.visible) predict();
  pickups(scene, race || preview, path, time, guide.visible ? ahead : null, speed);
  material.uniforms.waveStrength.value = levels.wave;
  for (const { jet, sprite } of engines) {
    const power = levels.bass;
    const length = 1.8 + 3.8 * power;
    jet.scale.set(1 + power, length / 2.9, 1 + power);
    jet.position.z = 1.45 + length / 2;
    jet.material.opacity = 0.56 + 0.42 * power;
    jet.material.color.setHSL(0.51 + 0.065 * power, 0.96, 0.68);
    sprite.scale.setScalar(1.55 + 1.75 * power);
  }
  renderer.getDrawingBufferSize(material.uniforms.resolution.value);
  ship.visible = showShip && !!path.length;
  turnArc.visible = ship.visible && !lobby && mode === 0;
  if (!path.length) {
    renderSpace(scene, camera, time);
    return;
  }
  const i = Math.min(time * 60, path.length - 1),
    p = path[Math.floor(i)],
    q = path[Math.ceil(i)],
    u = i % 1;
  ship.position.lerpVectors(p, q, u);
  ship.position.y += 0.66;
  let a = p.a + (q.a - p.a) * u;
  if (pilot?.pod.visible && ship.visible)
    pilot.animate(performance.now() / 1000, race?.steer ?? p.angle / 180);
  const focus = ship.position;
  if (race) {
    ship.position.x += race.x * Math.cos(a);
    ship.position.z += race.x * Math.sin(a);
    ship.rotation.set(0, -race.heading, -race.steer * 0.32, "YXZ");
    // Use race time so the view freezes on pause and resets on restart.
    if (followedRun !== race) cameraHeading = race.heading;
    else {
      const dt = Math.max(0, race.elapsed - cameraTime);
      const lag = (cameraHeading - race.heading) * Math.exp(-dt / 0.08);
      const limit = Math.PI / 15;
      cameraHeading = race.heading + T.MathUtils.clamp(lag, -limit, limit);
    }
    cameraTime = race.elapsed;
    a = cameraHeading;
  } else ship.rotation.set(0, -a, -p.angle * 0.002, "YXZ");
  if (turnArc.visible)
    traceTurn(race?.heading ?? a, race?.curvature ?? curvature(p.angle, gain));
  followedRun = race;
  if (mode === 0 || prev < 0) {
    const back = new T.Vector3(-Math.sin(a), 0, Math.cos(a));
    camera.position
      .copy(focus)
      .addScaledVector(
        back,
        lobby
          ? Math.max(8.4, 5.1 / camera.aspect)
          : Math.max(12, 8 / camera.aspect),
      );
    camera.position.y += !lobby && pilot?.pod.visible && ship.visible ? 7.2 : 4.8;
    controls.target.copy(focus).addScaledVector(back, -8);
    controls.target.y -= 1.65;
  } else if (mode === 1) {
    bounds.getCenter(controls.target);
    const dist =
      ((bounds.getSize(new T.Vector3()).length() + 14) * 1.14) /
      Math.min(1, camera.aspect);
    camera.position
      .copy(controls.target)
      .addScaledVector(new T.Vector3(0.32, 0.87, 0.39), dist);
  }
  controls.enabled = mode === 2;
  if (mode !== 2 || prev !== mode) controls.update();
  prev = mode;
  renderSpace(scene, camera, time);
}
