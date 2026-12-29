import * as T from "./three.module.min.js";

// Separate depth buffer pass so even a very distant road stays in front.
export function cosmos(renderer, map) {
  const world = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.z = 50;
  const clock = { value: 0 };
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: {
        atlas: { value: map },
        scaleUV: { value: map.repeat },
        offsetUV: { value: map.offset },
        t: clock,
      },
      depthWrite: false,
      vertexShader: `varying vec2 v;
      void main(){v=uv; gl_Position=vec4(position.xy,1.,1.);}`,
      fragmentShader: `varying vec2 v;
    uniform sampler2D atlas;
    uniform vec2 scaleUV,offsetUV;
    uniform float t;
    void main(){
      vec2 p=offsetUV+scaleUV*v;
      vec2 q=p*vec2(1.6,1.);
      float drift=smoothstep(.20,.43,length(q-vec2(1.26,.72)))*
                  smoothstep(.05,.14,length(q-vec2(.411,.683)));
      vec2 flow=vec2(sin(q.y*8.+t*.12),cos(q.x*5.+t*.16));
      vec3 sky=texture2D(atlas,p+.009*flow*drift).rgb;
      sky*=1.+drift*.24*sin(11.*q.x+7.*p.y+t*.61);
      // Folded sheets of light on the distant horizon.
      float x=q.x+.05*sin(t*.21);
      float fold=sin(6.*x+t*.24)+.38*sin(14.*x-t*.34);
      float h=p.y-.17-.11*fold-.13*q.x;
      float rays=.68+.16*sin(175.*x+7.*fold)+.1*sin(480.*x+t);
      float veil=exp(-abs(h)*(h>0.?12.:65.))*rays;
      sky+=mix(vec3(.005,.28,.41),vec3(.23,.016,.46),.5+.5*sin(x*6.))*veil;
      gl_FragColor=vec4(sky,1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  backdrop.renderOrder = -100;
  world.add(backdrop);
  let seed = 701;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pose = new T.Object3D();
  const light = new T.DirectionalLight(0xbfeaff, 3.6);
  light.position.set(-4, 7, 1);
  const rim = new T.DirectionalLight(0x986aff, 2.8);
  rim.position.set(5, -1, -3);
  world.add(light, rim, new T.AmbientLight(0x696dba, 0.38));
  const rock = new T.IcosahedronGeometry(1, 1);
  const pos = rock.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const r = 1 + 0.18 * Math.sin(x * 27 + y * 43 + z * 13);
    pos.setXYZ(i, r * x, r * y, r * z);
  }
  rock.computeVertexNormals();
  const belt = Array.from({ length: 94 }, (_, i) => ({
    u: random(),
    offset: (random() + random() - 1) * 0.29,
    scale: 0.002 + 0.04 * random() ** 6,
    spin: 0.06 + random() * 0.4,
    depth: random(),
    side: i % 2,
  }));
  const rocks = new T.InstancedMesh(
    rock,
    new T.MeshStandardMaterial({ color: 0x706590, flatShading: true }),
    belt.length,
  );
  rocks.frustumCulled = false;
  world.add(rocks);
  const trails = [];
  const streak = new T.PlaneGeometry(1, 1);
  for (let i = 0; i < 6; i++) {
    const m = new T.Mesh(
      streak,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: {
          tint: { value: new T.Color([0x58eaff, 0xe9acff, 0x86aaff][i % 3]) },
          fade: { value: 1 },
        },
        vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 v;uniform vec3 tint;uniform float fade;
      void main(){
        vec2 p=(v-vec2(.1,.5))*vec2(8.,1.);
        float d=length(p);
        float tail=exp(-max(p.x,0.)*.68)*smoothstep(-.04,.03,p.x);
        float y=abs(p.y);
        vec3 c=tint*(tail*(exp(-y*17.)*.45+exp(-y*130.)*2.)+exp(-d*11.));
        gl_FragColor=vec4(c+vec3(3.*exp(-d*32.)),fade);
      }`,
      }),
    );
    trails.push(m);
    world.add(m);
  }
  const satellite = new T.Group();
  world.add(satellite);
  const alloy = new T.MeshStandardMaterial({
    color: 0xbfd3ef,
    metalness: 0.28,
  });
  const foil = new T.MeshStandardMaterial({ color: 0xffac52 });
  const cells = new T.MeshStandardMaterial({
    color: 0x27358d,
    emissive: 0x101752,
  });
  const beacon = new T.MeshBasicMaterial({ color: 0x5fffff });
  const unit = new T.BoxGeometry();
  function moduleBox(x, y, z, w, h, d, mat) {
    const piece = new T.Mesh(unit, mat);
    piece.scale.set(w, h, d);
    piece.position.set(x, y, z);
    satellite.add(piece);
  }
  moduleBox(0, 0, 0, 0.85, 0.85, 0.77, foil);
  moduleBox(0, 0.48, 0, 0.93, 0.23, 0.87, alloy);
  moduleBox(0, 0, 0, 2, 0.1, 0.1, alloy);
  moduleBox(0, -0.53, 0, 0.55, 0.23, 0.51, alloy);
  moduleBox(0, -0.7, 0, 0.23, 0.12, 0.35, beacon);
  for (const sign of [-1, 1]) {
    moduleBox(sign * 1.76, 0, 0, 2.08, 1.16, 0.065, alloy);
    for (let i = 0; i < 4; i++)
      moduleBox(sign * (1 + i * 0.51), 0, 0.05, 0.478, 1.08, 0.055, cells);
  }
  const dish = new T.Mesh(
    new T.SphereGeometry(0.48, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    alloy,
  );
  dish.scale.y = 0.5;
  dish.position.y = 0.78;
  dish.rotation.z = 0.45;
  satellite.add(dish);
  const dust = new T.BufferGeometry();
  dust.setAttribute(
    "position",
    new T.Float32BufferAttribute(Array.from({ length: 2400 }, random), 3),
  );
  const sparks = new T.Points(
    dust,
    new T.ShaderMaterial({
      uniforms: { t: clock },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float t;varying float power;
    void main(){
      vec2 p=fract(position.xy+vec2(-.005,-.002)*t*(1.+3.*position.z));
      power=.45+.44*sin(123.*position.x+t*(1.+2.*position.z));
      gl_Position=vec4(p*2.-1.,.5,1.);
      gl_PointSize=2.+5.*power*position.z;
    }`,
      fragmentShader: `varying float power;void main(){
      float glow=exp(-length(gl_PointCoord-.5)*8.);
      gl_FragColor=vec4(.55,.9,1.,power*glow*1.8);
    }`,
    }),
  );
  sparks.frustumCulled = false;
  world.add(sparks);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  renderer.autoClear = false;
  return (scene, main, time) => {
    const t = (clock.value = reduced.matches ? 0 : time);
    const aspect = main.aspect;
    camera.left = -aspect;
    camera.right = aspect;
    camera.updateProjectionMatrix();
    belt.forEach(({ u, offset, scale, spin, depth, side }, i) => {
      const f = (u + t * (0.003 + 0.012 * depth)) % 1;
      const x = (f * 2 - 1) * 1.15;
      pose.position.set(
        x * aspect,
        (side ? -0.83 + 0.53 * x : 0.87 + 0.55 * x) + offset,
        depth * 6,
      );
      pose.scale.set(scale * 1.5, scale, scale * 0.83);
      pose.rotation.set(
        u * 30 + t * spin,
        t * 0.24 + offset,
        depth * 16 + t * spin,
      );
      pose.updateMatrix();
      rocks.setMatrixAt(i, pose.matrix);
    });
    rocks.instanceMatrix.needsUpdate = true;
    trails.forEach((m, i) => {
      const phase = (t / (5.1 + i * 0.78) + i * 0.367 + 0.31) % 1;
      const f = phase / 0.41;
      m.visible = f < 1;
      if (!m.visible) return;
      const s = 0.61 + 0.16 * (i % 3);
      m.scale.set(s, s / 8, 1);
      m.rotation.z = 0.42 + 0.09 * (i % 4);
      m.position.set(
        aspect * (1.32 - 2.64 * f),
        1.35 - (i % 3) * 0.53 - f * 1.28,
        10,
      );
      m.material.uniforms.fade.value = Math.sqrt(Math.sin(f * Math.PI));
    });
    const orbit = (t / 47 + 0.32) % 1;
    satellite.position.set(
      (orbit * 2 - 1) * aspect * 1.28,
      0.36 + 0.28 * Math.sin(orbit * 4.4),
      12,
    );
    satellite.rotation.set(
      0.3 * Math.sin(t * 0.24),
      0.38 * Math.cos(t * 0.3),
      -0.3 + 0.2 * Math.sin(t * 0.37),
    );
    satellite.scale.setScalar(Math.min(0.043, 0.052 * aspect));
    beacon.color.setScalar(0.55 + 0.45 * Math.cos(t * 5));
    renderer.clear();
    renderer.render(world, camera);
    renderer.clearDepth();
    renderer.render(scene, main);
  };
}
