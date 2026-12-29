import * as T from "./three.module.min.js";

// Paint the expression in face coordinates, projected onto the curved cheeks.
function expression(blink) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d");
  c.fillStyle = "#ffebdb";
  c.fillRect(0, 0, 512, 512);
  function oval(x, y, w, h, color) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    c.fill();
  }
  function stroke(path, width, color) {
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(new Path2D(path));
  }
  const ink = "#24243d";
  for (const side of [-1, 1]) {
    c.save();
    c.translate(256, 0);
    c.scale(side, 1);
    const blush = c.createRadialGradient(149, 339, 5, 149, 339, 53);
    blush.addColorStop(0, "#ff8696af");
    blush.addColorStop(1, "#ff9f9f00");
    oval(149, 339, 54, 40, blush);
    for (let i = 0; i < 3; i++)
      stroke("M" + (132 + i * 12) + " 346 l5 -10", 3, "#ed8c94");
    stroke("M55 192 Q105 173 148 193", 7, "#79738a");
    if (blink) stroke("M53 289 Q109 258 159 283", 12, ink);
    else {
      oval(103, 266, 62, 55, "white");
      oval(99, 267, 47, 55, ink);
      const blue = c.createLinearGradient(0, 217, 0, 316);
      blue.addColorStop(0, "#212148");
      blue.addColorStop(0.5, "#2664ad");
      blue.addColorStop(1, "#6afaff");
      oval(99, 267, 42, 51, blue);
      oval(99, 256, 23, 35, "#162952");
      stroke("M76 300 Q97 313 119 297", 6, "#a2ffff");
      oval(78, 240, 14, 15, "white");
      oval(122, 282, 7, 7, "white");
      stroke("M45 249 Q75 190 154 226 L177 216 L160 244", 13, ink);
      stroke("M149 227 L161 212", 6, ink);
    }
    c.restore();
  }
  const smile = new Path2D(
    "M224 353 Q256 363 288 353 Q284 397 256 397 Q228 395 224 353",
  );
  c.fillStyle = "#a74c60";
  c.fill(smile);
  c.save();
  c.clip(smile);
  oval(256, 397, 32, 23, "#ff9496");
  c.restore();
  c.strokeStyle = "#693946";
  c.lineWidth = 5;
  c.stroke(smile);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function createYiluo() {
  const pod = new T.Group(),
    head = new T.Group();
  pod.add(head);
  // The sculpt faces local +Z; the ship flies toward -Z.
  pod.rotation.y = Math.PI;
  head.position.set(0, 1.19, 0.06);
  head.scale.setScalar(0.79);
  const sphere = new T.SphereGeometry(1, 32, 22);
  const materials = new Map();
  function add(parent, geo, color) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({
          color,
          roughness: 0.68,
          side: T.DoubleSide,
          emissive: color,
          emissiveIntensity: 0.22,
        }),
      );
    const mesh = new T.Mesh(geo, materials.get(color));
    parent.add(mesh);
    return mesh;
  }
  function ell(color, x, y, z, w, h, d, parent = head) {
    const mesh = add(parent, sphere, color);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    return mesh;
  }
  // Sweep elliptical sections along a spline for tapered locks and sewn ears.
  function tuft(color, rows) {
    const curve = new T.CatmullRomCurve3(
      rows.map(([x, y, z]) => new T.Vector3(x, y, z)),
    );
    const sizes = new T.CatmullRomCurve3(
      rows.map(([, , , w, d]) => new T.Vector3(w, d, 0)),
    );
    const vertices = [],
      indices = [];
    const n = 16,
      m = 12;
    for (let j = 0; j <= m; j++) {
      const p = curve.getPoint(j / m),
        r = sizes.getPoint(j / m);
      for (let i = 0; i < n; i++) {
        const t = (i * 2 * Math.PI) / n;
        vertices.push(
          p.x + Math.cos(t) * Math.max(0, r.x),
          p.y,
          p.z + Math.sin(t) * Math.max(0, r.y),
        );
        const a = j * n + i,
          b = j * n + ((i + 1) % n);
        if (j < m) indices.push(a, b, a + n, b, b + n, a + n);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    add(head, geo, color);
  }
  const ice = 0xe4edff,
    silver = 0xb8c8e9,
    shade = 0x8999c6,
    cap = 0x434968,
    trim = 0x242944,
    gold = 0xffb236;
  ell(trim, 0, 0.47, 0, 0.72, 0.28, 0.79, pod);
  ell(0x52ebff, 0, 0.56, 0, 0.69, 0.22, 0.76, pod);
  ell(ice, 0, 0.61, 0, 0.61, 0.21, 0.68, pod);
  ell(shade, 0, -0.02, -0.25, 1.06, 1.04, 0.86);
  const faceGeo = new T.SphereGeometry(1, 64, 40);
  const { position, uv } = faceGeo.attributes;
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, 0.5 + position.getX(i) * 0.5, 0.5 + position.getY(i) * 0.5);
  const eyes = [expression(false), expression(true)];
  const face = new T.Mesh(faceGeo, new T.MeshBasicMaterial({ map: eyes[0] }));
  face.scale.set(0.94, 0.89, 0.81);
  face.position.set(0, -0.09, 0.11);
  head.add(face);
  for (const s of [-1, 1]) {
    ell(silver, s * 0.96, -0.13, -0.13, 0.32, 0.79, 0.43);
    tuft(silver, [
      [s * 0.78, 0.41, 0.04, 0.2, 0.3],
      [s * 1.02, -0.2, 0.01, 0.3, 0.42],
      [s * 1.06, -0.83, 0.04, 0.19, 0.24],
      [s * 1.31, -1.08, 0.16, 0, 0],
    ]);
    tuft(ice, [
      [s * 0.63, 0.63, 0.45, 0.16, 0.1],
      [s * 0.86, 0.02, 0.52, 0.18, 0.26],
      [s * 0.87, -0.59, 0.5, 0.14, 0.2],
      [s * 0.74, -0.97, 0.63, 0, 0],
    ]);
    tuft(ice, [
      [s * 0.97, 0.07, 0.01, 0.12, 0.18],
      [s * 1.2, -0.18, 0.07, 0.16, 0.22],
      [s * 1.46, -0.29, 0.12, 0, 0],
    ]);
  }
  // Asymmetric fringe with cool shadow between the strands.
  ell(silver, 0, 0.42, 0.24, 0.98, 0.64, 0.71);
  for (const [x, w, end, tip, z] of [
    [-0.68, 0.24, -0.22, -0.81, 0.73],
    [0.68, 0.24, -0.16, 0.78, 0.73],
    [-0.36, 0.24, 0.13, -0.52, 0.89],
    [0.37, 0.23, 0.07, 0.51, 0.89],
    [-0.04, 0.31, 0.12, 0.12, 0.98],
  ])
    tuft(ice, [
      [x * 0.68, 0.93, 0.38, 0.08, 0.08],
      [x * 0.91, 0.59, z * 0.86, w, 0.17],
      [x, 0.32, z, w * 0.92, 0.11],
      [tip, end, z - 0.015, 0, 0],
    ]);
  // Layer the bob around the nape, under the back edge of the cap.
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.32;
    const x = Math.sin(a), z = -Math.cos(a);
    tuft(i % 2 ? silver : ice, [
      [x * 0.73, 0.87, z * 0.65 - 0.2, 0.16, 0.12],
      [x, 0.28, z * 0.86 - 0.22, 0.24, 0.18],
      [x * 1.04, -0.39, z * 0.87 - 0.21, 0.22, 0.16],
      [x * 0.97, -0.77, z * 0.68 - 0.24, 0.15, 0.13],
      [x * 1.04 + 0.05, -1.03 + 0.08 * Math.cos(i * 3), z * 0.64 - 0.21, 0, 0],
    ]);
  }
  const hat = new T.Group();
  head.add(hat);
  hat.rotation.z = 0.095;
  ell(trim, 0, 0.68, -0.12, 1.21, 0.46, 1.02, hat);
  ell(cap, 0, 0.79, -0.15, 1.24, 0.56, 1.04, hat);
  ell(0x626a8d, 0, 0.85, -0.17, 1.22, 0.52, 1.02, hat);
  for (const s of [-1, 1]) {
    tuft(cap, [
      [s * 1.06, 1.59 + s * 0.09, -0.14, 0, 0],
      [s * 0.92, 1.28 + s * 0.09, -0.11, 0.23, 0.2],
      [s * 0.76, 0.89 + s * 0.09, -0.1, 0.39, 0.39],
    ]);
    tuft(0x9792b8, [
      [s * 1.035, 1.48 + s * 0.09, -0.045, 0, 0],
      [s * 0.93, 1.25 + s * 0.09, 0.082, 0.12, 0.04],
      [s * 0.84, 1.07 + s * 0.09, 0.18, 0.19, 0.04],
    ]);
  }
  for (const [x, y, z, c] of [
    [-0.91, 0.86, 0.57, 0xff5257],
    [-0.68, 1.02, 0.62, gold],
  ]) {
    ell(trim, x, y, z, 0.111, 0.111, 0.064, hat);
    ell(c, x, y, z + 0.037, 0.085, 0.085, 0.055, hat);
    ell(0xfff7d8, x - 0.021, y + 0.03, z + 0.088, 0.025, 0.025, 0.012, hat);
  }
  pod.visible = false;
  return {
    pod,
    animate(t, steer) {
      head.rotation.set(
        -0.04,
        -0.1 * steer,
        0.035 * Math.sin(t * 2.3) + 0.12 * steer,
        "YXZ",
      );
      head.position.y = 1.19 + 0.022 * Math.sin(t * 3.2);
      face.material.map = eyes[t % 4.3 > 4.15 ? 1 : 0];
    },
  };
}
