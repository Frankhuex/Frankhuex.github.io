import * as T from "./three.module.min.js";
const pose = new T.Object3D();
const crystal = new T.InstancedMesh(
  new T.OctahedronGeometry(1),
  new T.MeshPhongMaterial({
    color: 0xff1437,
    emissive: 0x970012,
    flatShading: true,
    shininess: 25,
  }),
  128,
);
crystal.frustumCulled = false;
const shine = new T.InstancedMesh(
  new T.OctahedronGeometry(1),
  new T.MeshBasicMaterial({
    color: 0xff193e,
    transparent: true,
    opacity: 0.23,
    depthWrite: false,
    blending: T.AdditiveBlending,
  }),
  128,
);
shine.frustumCulled = false;
export function pickups(scene, run, path, time) {
  if (!crystal.parent) scene.add(crystal, shine);
  crystal.visible = shine.visible = !!run;
  if (!run) return;
  let count = 0;
  for (let i = run.at; i < run.gems.length && count < 128; i++) {
    const gem = run.gems[i],
      n = gem.time * 60;
    const a = path[Math.floor(n)],
      b = path[Math.ceil(n)];
    if (!a || !b) break;
    pose.position.lerpVectors(a, b, n % 1);
    pose.position.y += 0.88;
    pose.rotation.y = time * 3 + i * 0.5;
    const r = gem.strong ? 0.51 : 0.33;
    pose.scale.set(r, r * 1.48, r);
    pose.updateMatrix();
    crystal.setMatrixAt(count, pose.matrix);
    pose.scale.multiplyScalar(1.46);
    pose.updateMatrix();
    shine.setMatrixAt(count++, pose.matrix);
  }
  crystal.count = shine.count = count;
  crystal.instanceMatrix.needsUpdate = shine.instanceMatrix.needsUpdate = true;
}
