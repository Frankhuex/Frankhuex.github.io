import * as T from "./three.module.min.js";

const pose = new T.Object3D();
const capacity = 160;
function instances(geometry, material) {
  const mesh = new T.InstancedMesh(geometry, material, capacity);
  mesh.frustumCulled = false;
  return mesh;
}

// Two swept arcs around a faceted star, with warm edges and a bright center.
const arc = new T.TorusGeometry(0.81, 0.14, 6, 24, Math.PI - 0.32);
arc.rotateZ(0.16);
const positions = arc.attributes.position;
const colors = [];
for (let i = 0; i < positions.count; i++) {
  const t = (positions.getX(i) + 1) / 2;
  const c = new T.Color().setHSL((0.88 + 0.22 * t) % 1, 1, 0.53);
  colors.push(c.r, c.g, c.b);
}
arc.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
const ring = new T.BufferGeometry();
const half = arc.toNonIndexed();
for (const name of ["position", "color"]) {
  const data = half.attributes[name].array;
  const both = new Float32Array(data.length * 2);
  both.set(data);
  both.set(data, data.length);
  if (name === "position")
    for (let i = data.length; i < both.length; i += 3) {
      both[i + 1] *= -1;
      both[i + 2] *= -1;
    }
  ring.setAttribute(name, new T.BufferAttribute(both, 3));
}
const rim = instances(ring, new T.MeshBasicMaterial({ vertexColors: true }));
const core = instances(
  new T.OctahedronGeometry(1).scale(1.24, 0.39, 0.42),
  new T.MeshBasicMaterial({ color: 0xfff5e6 }),
);
const glow = instances(
  new T.TorusGeometry(0.73, 0.42, 8, 32),
  new T.MeshBasicMaterial({
    color: 0xff1848,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    blending: T.AdditiveBlending,
  }),
);
const parts = [rim, core, glow];
export function pickups(scene, run, path, time, ahead, speed) {
  if (!rim.parent) scene.add(...parts);
  for (const mesh of parts) mesh.visible = !!run;
  if (!run) return;
  let count = 0;
  // Keep missed gems behind the ship in view without reducing lookahead.
  const first = run.auto ? run.at : Math.max(0, run.at - 32);
  for (let i = first; i < run.gems.length && count < capacity; i++) {
    const gem = run.gems[i];
    if (gem.collected) continue;
    let n = gem.time * 60;
    let points = path;
    if (n > path.length - 1 && ahead) {
      points = ahead;
      n = (n - path.length + 1) * speed / 30;
    }
    const a = points[Math.floor(n)], b = points[Math.ceil(n)];
    if (!a || !b) break;
    pose.position.lerpVectors(a, b, n % 1);
    pose.position.y += 0.88;
    pose.rotation.set(-0.18, -T.MathUtils.lerp(a.a, b.a, n % 1), 0, "YXZ");
    const r = gem.strong ? 0.56 : 0.39;
    pose.scale.setScalar(r);
    pose.updateMatrix();
    rim.setMatrixAt(count, pose.matrix);
    core.setMatrixAt(count, pose.matrix);
    pose.scale.multiplyScalar(1 + 0.08 * Math.sin(time * 6 + i));
    pose.updateMatrix();
    glow.setMatrixAt(count++, pose.matrix);
  }
  for (const mesh of parts) {
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
  }
}
