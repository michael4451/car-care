/* Interactive 3D mechanical model of the car (schematic, roughly to scale).
   Axes: +x = front, +y = up, +z = right side of the car. Units: metres. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PARTS, CATEGORIES, FLOWS } from './parts-info.js?v=9';
import { buildLeafBody } from './body3d.js?v=9';
import * as Custom from './custombody.js?v=9';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TIRE_PROFILE = [[0.214, -0.098], [0.25, -0.104], [0.29, -0.106], [0.31, -0.1], [0.321, -0.085], [0.324, -0.05], [0.324, 0.05], [0.321, 0.085], [0.31, 0.1], [0.29, 0.106], [0.25, 0.104], [0.214, 0.098]].map(([r, y]) => new THREE.Vector2(r, y));
const WHEEL_R = 0.323, FRONT_X = 1.35, REAR_X = -1.35, TRACK = 0.765;
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function mount(host, opts = {}) {
  host.innerHTML = `
    <div class="m3d-toolbar">
      <div class="seg" data-g="body" title="Body shell">
        <button data-body="real" class="on" title="Detailed 3D model of the real car (Sketchfab)">Real car</button><button data-body="solid">Outside</button><button data-body="xray">X-ray</button><button data-body="hidden">No body</button>
      </div>
      <label class="m3d-explode">Explode <input type="range" min="0" max="1" step="0.01" value="0" id="m3dExplode"></label>
      <button class="btn small active" data-m3d="spin">⟳ Auto-rotate</button>
      <button class="btn small" data-m3d="reset">⌖ Reset view</button>
      <div class="seg" title="Camera">
        <button data-cam="front">Front</button><button data-cam="side">Side</button><button data-cam="rear">Rear</button><button data-cam="top">Top</button>
      </div>
    </div>
    <div class="m3d-toolbar m3d-flows">
      <span class="muted small">See it work:</span>
      ${Object.entries(FLOWS).map(([k, f]) => `<button class="chip" data-flow="${k}">${esc(f.name)}</button>`).join('')}
    </div>
    <div class="m3d-toolbar m3d-modelbar" id="m3dModelBar"></div>
    <input type="file" id="m3dFile" accept=".glb,.gltf,.fbx,.obj" hidden>
    <div class="m3d-wrap">
      <div class="m3d-left">
        <div class="m3d-stage" id="m3dStage">
          <div class="m3d-real" id="m3dReal" hidden></div>
          <div class="m3d-tip" id="m3dTip" hidden></div>
          <div class="m3d-xhint" id="m3dXhint">Tap <b>X-ray</b> or any part to look inside</div>
          <div class="m3d-hint">Drag to rotate · scroll/pinch to zoom · right-drag to pan · tap a part</div>
        </div>
        <div class="m3d-flowbox" id="m3dFlowBox" hidden></div>
        <p class="muted small m3d-credit" id="m3dCredit" hidden>Real car view: <a href="https://sketchfab.com/3d-models/nissan-leaf-2018-f9287c6211b34fbaae1fa5ccf787e845" target="_blank" rel="noopener">“Nissan Leaf 2018”</a> by Gov3dstudio, shown with Sketchfab’s viewer. Use <b>X-ray</b>, the parts list or <b>See it work</b> for the mechanical model.</p>
      </div>
      <aside class="m3d-panel" id="m3dPanel"></aside>
    </div>`;

  const stage = host.querySelector('#m3dStage');
  const panel = host.querySelector('#m3dPanel');
  const tip = host.querySelector('#m3dTip');
  const flowBox = host.querySelector('#m3dFlowBox');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) {
    stage.innerHTML = '<div class="empty">Your browser could not start 3D graphics (WebGL).</div>';
    return { dispose() {}, refresh() {} };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 100);
  const HOME_CAM = V(4.3, 2.5, 4.6), HOME_TARGET = V(0.15, 0.55, 0);
  camera.position.copy(HOME_CAM);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(HOME_TARGET);
  controls.enableDamping = true;
  controls.minDistance = 1.2;
  controls.maxDistance = 12;
  controls.maxPolarAngle = Math.PI * 0.62;
  controls.autoRotateSpeed = 0.8;
  if (/[?&]m3ddebug\b/.test(location.search)) window.__m3d = { THREE, scene, camera, controls, renderer };
  let targetGoal = null, camGoal = null, framed = false;
  // step the camera back on narrow (portrait) screens so the whole car fits
  const homeCam = () => HOME_TARGET.clone().add(HOME_CAM.clone().sub(HOME_TARGET).multiplyScalar(Math.max(1, Math.min(1.9, 1.35 / camera.aspect))));

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(3, 9, 4); scene.add(sun);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: 1, far: 20 });
  sun.shadow.bias = -0.0004; sun.shadow.radius = 4;
  const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.32 }));
  shadowCatcher.rotation.x = -Math.PI / 2; shadowCatcher.position.y = 0.003; shadowCatcher.receiveShadow = true; scene.add(shadowCatcher);
  const fill = new THREE.DirectionalLight(0xbfdbfe, 0.5); fill.position.set(-6, 3, -5); scene.add(fill);

  // ground
  const ground = new THREE.Mesh(new THREE.CircleGeometry(4.2, 64), new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.12, depthWrite: false }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.001; scene.add(ground);
  const grid = new THREE.PolarGridHelper(4.2, 8, 6, 64, 0x64748b, 0x64748b);
  const shCanvas = document.createElement('canvas'); shCanvas.width = shCanvas.height = 128;
  const shCtx = shCanvas.getContext('2d');
  const grd = shCtx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.75)'); grd.addColorStop(0.55, 'rgba(0,0,0,0.35)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = grd; shCtx.fillRect(0, 0, 128, 128);
  const shadowTex = new THREE.CanvasTexture(shCanvas);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.4), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.004; scene.add(shadow);
  grid.material.transparent = true; grid.material.opacity = 0.18; grid.position.y = 0.002; scene.add(grid);

  /* ---------- part registry ---------- */
  const parts = {};      // id -> { pieces: [{obj, base, ex}], mats: [] }
  const pickables = [];
  const spinners = [];   // wheel groups
  const disposables = [];

  function std(color, o = {}) {
    return new THREE.MeshStandardMaterial({ color, metalness: o.metal ?? 0.3, roughness: o.rough ?? 0.55, transparent: o.opacity != null, opacity: o.opacity ?? 1, side: o.side ?? THREE.FrontSide, depthWrite: o.opacity == null });
  }
  function mesh(geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) {
    const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); return m;
  }
  const box = (w, h, d, color, pos, o) => mesh(new THREE.BoxGeometry(w, h, d), std(color, o), pos);
  const cylZ = (r, len, color, pos, o, seg = 32) => mesh(new THREE.CylinderGeometry(r, r, len, seg), std(color, o), pos, [Math.PI / 2, 0, 0]);
  const cylX = (r, len, color, pos, o, seg = 32) => mesh(new THREE.CylinderGeometry(r, r, len, seg), std(color, o), pos, [0, 0, Math.PI / 2]);
  const tube = (pts, r, color, o, closed = false) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), closed), Math.max(24, pts.length * 16), r, 10, closed), std(color, o));
  function helix(cx, y0, y1, cz, r, turns, color) {
    const pts = [];
    for (let i = 0; i <= turns * 24; i++) { const a = i / 24 * Math.PI * 2; pts.push([cx + Math.cos(a) * r, y0 + (y1 - y0) * i / (turns * 24), cz + Math.sin(a) * r]); }
    return tube(pts, 0.011, color, { metal: 0.6, rough: 0.35 });
  }

  function add(id, obj, ex = [0, 0, 0]) {
    if (!parts[id]) parts[id] = { pieces: [], mats: [] };
    scene.add(obj);
    obj.traverse(m => {
      if (!m.isMesh) return;
      m.userData.partId = id;
      for (const mt of (Array.isArray(m.material) ? m.material : [m.material])) {
        mt.userData.baseOpacity = mt.opacity;
        if (mt.emissive && !mt.userData.em0) { mt.userData.em0 = mt.emissive.clone(); mt.userData.ei0 = mt.emissiveIntensity; }
        parts[id].mats.push(mt);
        disposables.push(mt);
      }
      pickables.push(m);
      disposables.push(m.geometry);
    });
    parts[id].pieces.push({ obj, base: obj.position.clone(), ex: V(...ex) });
    return obj;
  }
  const group = (...children) => { const g = new THREE.Group(); children.forEach(c => g.add(c)); return g; };

  /* ---------- body ---------- */
  const leaf = buildLeafBody();
  add('body', leaf.group, [0, 1.25, 0]);
  let bodyGroup = leaf.group, custom = null;   // custom = { outer, orient, name }
  const setBodyShadow = on => bodyGroup.traverse(o => { if (o.isMesh) o.castShadow = on; });
  function replaceBody(g) {
    const old = parts.body;
    old.pieces.forEach(pc => scene.remove(pc.obj));
    for (let i = pickables.length - 1; i >= 0; i--) if (pickables[i].userData.partId === 'body') pickables.splice(i, 1);
    parts.body = { pieces: [], mats: [] };
    add('body', g, [0, 1.25, 0]);
    bodyGroup = g;
    if (st.explodeCur > 0) g.position.copy(parts.body.pieces[0].base).addScaledVector(parts.body.pieces[0].ex, st.explodeCur);
    applyVisibility();
  }

  /* ---------- wheels, brakes, shafts ---------- */
  const corners = [[FRONT_X, 1], [FRONT_X, -1], [REAR_X, 1], [REAR_X, -1]];
  for (const [x, sd] of corners) {
    const z = sd * TRACK;
    const tire = mesh(new THREE.LatheGeometry(TIRE_PROFILE, 56), std(0x1b1d21, { metal: 0, rough: 0.92, side: THREE.DoubleSide }), [0, 0, 0], [Math.PI / 2, 0, 0]);
    const barrel = cylZ(0.214, 0.19, 0x2b3038, [0, 0, 0], { metal: 0.7, rough: 0.35 }, 40);
    const face = cylZ(0.205, 0.012, 0x3a3f47, [0, 0, 0.085 * sd], { metal: 0.3, rough: 0.45 }, 40);
    const lip = mesh(new THREE.TorusGeometry(0.21, 0.008, 8, 48), std(0xd9dde3, { metal: 1, rough: 0.15 }), [0, 0, 0.094 * sd]);
    const cap = cylZ(0.05, 0.02, 0x15181c, [0, 0, 0.096 * sd], { metal: 0.6 });
    const g = group(tire, barrel, face, lip, cap);
    for (let i = 0; i < 5; i++) for (const off of [-0.15, 0.15]) {
      const sp = box(0.024, 0.155, 0.016, 0xd4d8de, [0, 0, 0.095 * sd], { metal: 0.55, rough: 0.28 });
      sp.geometry.translate(0, 0.125, 0); sp.rotation.z = i * Math.PI * 2 / 5 + off; g.add(sp);
    }
    g.position.set(x, WHEEL_R, z);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    spinners.push(g);
    add('wheels', g, [0, 0, sd * 0.6]);

    const front = x > 0;
    const disc = cylZ(front ? 0.141 : 0.146, front ? 0.028 : 0.016, 0xa1a1aa, [x, WHEEL_R, z - sd * 0.075], { metal: 0.9, rough: 0.35 }, 40);
    const caliper = box(0.07, 0.13, front ? 0.075 : 0.06, 0xdc2626, [x - 0.12, WHEEL_R + 0.05, z - sd * 0.075], { metal: 0.4 });
    caliper.rotation.z = 0.6;
    add('brakes', group(disc, caliper), [0, 0, sd * 0.35]);

    if (front) {
      const shaft = tube([[FRONT_X, 0.40, sd * 0.1], [FRONT_X, 0.37, sd * 0.4], [FRONT_X, 0.33, sd * 0.64]], 0.022, 0x94a3b8, { metal: 0.8 });
      const bootIn = mesh(new THREE.ConeGeometry(0.05, 0.1, 20), std(0x111827, { rough: 0.9 }), [FRONT_X, 0.39, sd * 0.2], [sd * Math.PI / 2, 0, 0]);
      const bootOut = mesh(new THREE.ConeGeometry(0.05, 0.1, 20), std(0x111827, { rough: 0.9 }), [FRONT_X, 0.335, sd * 0.58], [-sd * Math.PI / 2, 0, 0]);
      add('driveshafts', group(shaft, bootIn, bootOut), [0, 0, sd * 0.28]);
    }
  }

  /* ---------- EV powertrain ---------- */
  const caseMesh = box(1.75, 0.24, 1.25, 0x1e293b, [-0.12, 0.33, 0], { opacity: 0.38, metal: 0.5 });
  const caseEdges = new THREE.LineSegments(new THREE.EdgesGeometry(caseMesh.geometry), new THREE.LineBasicMaterial({ color: 0xf97316 }));
  caseEdges.position.copy(caseMesh.position);
  disposables.push(caseEdges.geometry, caseEdges.material);
  const servicePlug = box(0.08, 0.06, 0.08, 0xf97316, [-0.7, 0.48, 0.2]);
  add('battery', group(caseMesh, caseEdges, servicePlug), [0, -0.6, 0]);

  const mods = new THREE.Group();
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    const m = box(0.255, 0.15, 0.27, 0x0ea5e9, [-0.95 + i * 0.278, 0.33, -0.44 + j * 0.293], { metal: 0.4, rough: 0.4 });
    const tab = box(0.2, 0.012, 0.04, 0xfbbf24, [-0.95 + i * 0.278, 0.41, -0.44 + j * 0.293 + 0.1], { metal: 0.8 });
    mods.add(m, tab);
  }
  add('modules', mods, [0, -0.15, 0]);

  const motorBody = cylZ(0.15, 0.32, 0x64748b, [0, 0, 0], { metal: 0.7, rough: 0.35 });
  const copper = mesh(new THREE.TorusGeometry(0.12, 0.018, 12, 40), std(0xb45309, { metal: 0.9, rough: 0.3 }), [0, 0, 0.165]);
  const fins = new THREE.Group();
  for (let i = 0; i < 6; i++) fins.add(mesh(new THREE.TorusGeometry(0.152, 0.006, 6, 40), std(0x475569, { metal: 0.7 }), [0, 0, -0.13 + i * 0.05]));
  const motor = group(motorBody, copper, fins); motor.position.set(FRONT_X, 0.42, 0.14);
  add('motor', motor, [0.5, 0, 0.25]);

  const gear = group(
    box(0.36, 0.32, 0.16, 0x94a3b8, [0, 0, 0], { metal: 0.6, rough: 0.4 }),
    cylZ(0.11, 0.2, 0x9ca3af, [0, -0.02, 0], { metal: 0.7 })
  );
  gear.position.set(FRONT_X, 0.42, -0.1);
  add('gearbox', gear, [0.5, 0, -0.35]);

  const inv = group(
    box(0.42, 0.11, 0.36, 0x475569, [0, 0, 0], { metal: 0.6 }),
    ...[0, 1, 2, 3, 4].map(i => box(0.4, 0.012, 0.01, 0x94a3b8, [0, 0.06, -0.14 + i * 0.07]))
  );
  inv.position.set(1.33, 0.62, 0.05);
  add('inverter', inv, [0.5, 0.5, 0]);

  const pdm = group(
    box(0.44, 0.16, 0.38, 0x334155, [0, 0, 0], { metal: 0.5 }),
    box(0.2, 0.005, 0.12, 0xf97316, [0.05, 0.083, 0.06]),
    box(0.06, 0.05, 0.06, 0x1e293b, [-0.18, 0.1, -0.12])
  );
  pdm.position.set(1.33, 0.765, 0.05);
  add('pdm', pdm, [0.5, 1.0, 0]);

  const port = group(
    box(0.14, 0.03, 0.34, 0x0f172a, [0, -0.02, 0]),
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 28), std(0x111827), [0, 0.02, -0.09]),
    mesh(new THREE.TorusGeometry(0.06, 0.008, 8, 28), std(0xf97316, { metal: 0.6 }), [0, 0.05, -0.09], [Math.PI / 2, 0, 0]),
    mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 28), std(0x111827), [0, 0.02, 0.09]),
    mesh(new THREE.TorusGeometry(0.045, 0.008, 8, 28), std(0x38bdf8, { metal: 0.6 }), [0, 0.05, 0.09], [Math.PI / 2, 0, 0])
  );
  port.position.set(2.04, 0.68, 0); port.rotation.z = -0.35;
  add('chargeport', port, [0.6, 0.4, 0]);

  const hv = group(
    tube([[0.72, 0.38, 0.15], [1.0, 0.46, 0.2], [1.16, 0.64, 0.22], [1.2, 0.76, 0.18]], 0.022, 0xf97316),
    tube([[0.72, 0.38, -0.15], [1.0, 0.46, -0.18], [1.16, 0.64, -0.12], [1.2, 0.76, -0.08]], 0.022, 0xf97316),
    tube([[2.0, 0.74, 0.0], [1.82, 0.8, 0.02], [1.6, 0.79, 0.05], [1.56, 0.77, 0.05]], 0.02, 0xf97316),
    tube([[1.5, 0.62, 0.2], [1.5, 0.52, 0.26], [1.45, 0.45, 0.28]], 0.018, 0xf97316),
    tube([[1.55, 0.72, -0.12], [1.62, 0.55, -0.3], [1.62, 0.42, -0.38]], 0.014, 0xf97316)
  );
  add('hvcables', hv, [0, 0, 0]);

  /* ---------- systems ---------- */
  const b12 = group(
    box(0.24, 0.19, 0.17, 0x111827, [0, 0, 0], { metal: 0.1, rough: 0.8 }),
    cylZ(0.015, 0.03, 0xdc2626, [0.08, 0.11, 0], {}, 12).rotateX(Math.PI / 2),
    cylZ(0.015, 0.03, 0x0f172a, [-0.08, 0.11, 0], {}, 12).rotateX(Math.PI / 2),
    box(0.25, 0.005, 0.1, 0xe2e8f0, [0, 0.096, 0])
  );
  b12.position.set(1.74, 0.62, -0.5);
  add('battery12v', b12, [0.35, 0.5, -0.4]);

  const radiator = group(box(0.05, 0.36, 1.0, 0x475569, [0, 0, 0], { metal: 0.6 }));
  for (let i = 0; i < 12; i++) radiator.add(box(0.055, 0.005, 0.98, 0x94a3b8, [0, -0.16 + i * 0.029, 0]));
  radiator.position.set(2.06, 0.48, 0);
  const fan = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 24), std(0x1f2937), [1.98, 0.48, -0.2], [0, 0, Math.PI / 2]);
  const reservoir = box(0.1, 0.12, 0.1, 0xf9a8d4, [1.75, 0.74, 0.45], { opacity: 0.75 });
  const pump = cylX(0.04, 0.1, 0x0e7490, [1.88, 0.36, -0.3]);
  const hoses = group(
    tube([[2.03, 0.33, -0.3], [1.93, 0.36, -0.3]], 0.018, 0x38bdf8),
    tube([[1.83, 0.37, -0.3], [1.65, 0.55, -0.2], [1.55, 0.76, -0.1]], 0.018, 0x38bdf8),
    tube([[1.2, 0.42, 0.25], [1.6, 0.3, 0.32], [2.03, 0.45, 0.3]], 0.018, 0x38bdf8),
    tube([[1.75, 0.72, 0.45], [1.9, 0.6, 0.4], [2.03, 0.6, 0.35]], 0.01, 0x38bdf8)
  );
  add('cooling', group(radiator, fan, reservoir, pump, hoses), [0.8, 0, 0]);

  const climate = group(
    cylX(0.07, 0.22, 0x0891b2, [1.62, 0.38, -0.42], { metal: 0.6 }),
    box(0.02, 0.34, 0.95, 0x64748b, [2.12, 0.48, 0], { metal: 0.6 }),
    box(0.3, 0.25, 0.6, 0x155e75, [0.78, 0.7, 0.05], { metal: 0.3 }),
    tube([[1.62, 0.45, -0.42], [1.4, 0.8, -0.3], [0.93, 0.72, -0.1]], 0.012, 0x67e8f9),
    tube([[1.73, 0.38, -0.42], [2.0, 0.4, -0.42], [2.11, 0.45, -0.38]], 0.012, 0x67e8f9)
  );
  add('climate', climate, [0.3, 0.25, -0.7]);

  const filter = group(box(0.22, 0.035, 0.24, 0xfde68a, [0, 0, 0], { rough: 0.9 }));
  for (let i = 0; i < 7; i++) filter.add(box(0.21, 0.04, 0.008, 0xeab308, [0, 0, -0.1 + i * 0.033]));
  filter.position.set(0.72, 0.88, 0.38);
  add('cabinfilter', filter, [0, 0.5, 0.45]);

  /* ---------- chassis ---------- */
  const brakeUnit = group(
    box(0.16, 0.15, 0.16, 0x374151, [0, 0, 0], { metal: 0.5 }),
    cylX(0.045, 0.2, 0x9ca3af, [0.15, 0, 0], { metal: 0.8 }),
    box(0.1, 0.08, 0.08, 0xfcd34d, [0.12, 0.1, 0], { opacity: 0.75 }),
    tube([[0.22, 0.0, 0.0], [0.6, -0.15, -0.15], [0.35, -0.45, -0.3]], 0.007, 0x9ca3af)
  );
  brakeUnit.position.set(0.98, 0.82, -0.42);
  add('brakeunit', brakeUnit, [0.2, 0.55, -0.3]);

  for (const sd of [1, -1]) {
    const z = sd * 0.6;
    const strut = group(
      tube([[FRONT_X, 0.4, z], [FRONT_X - 0.02, 0.87, z - sd * 0.04]], 0.026, 0x9ca3af, { metal: 0.8 }),
      helix(FRONT_X - 0.015, 0.6, 0.83, z - sd * 0.03, 0.075, 6, 0xeab308),
      cylZ(0.09, 0.03, 0x334155, [FRONT_X - 0.02, 0.87, z - sd * 0.04]).rotateX(Math.PI / 2),
      tube([[FRONT_X, 0.24, z], [FRONT_X - 0.2, 0.25, sd * 0.25]], 0.018, 0x6b7280, { metal: 0.6 }),
      tube([[FRONT_X, 0.24, z], [FRONT_X + 0.18, 0.25, sd * 0.28]], 0.018, 0x6b7280, { metal: 0.6 }),
      mesh(new THREE.SphereGeometry(0.03, 12, 12), std(0x4b5563), [FRONT_X, 0.24, z])
    );
    add('frontsusp', strut, [0, 0.15, sd * 0.4]);
  }
  add('frontsusp', tube([[1.6, 0.32, -0.55], [1.62, 0.3, -0.3], [1.62, 0.3, 0.3], [1.6, 0.32, 0.55], [1.42, 0.38, 0.6]], 0.014, 0x16a34a, { metal: 0.6 }), [0.35, -0.1, 0]);

  const rear = group(
    tube([[-1.15, 0.27, -0.6], [-1.15, 0.27, 0.6]], 0.04, 0x6b7280, { metal: 0.6 })
  );
  for (const sd of [1, -1]) {
    const z = sd * 0.6;
    rear.add(
      tube([[-0.75, 0.3, z], [-1.15, 0.27, z], [REAR_X, WHEEL_R, z]], 0.032, 0x6b7280, { metal: 0.6 }),
      cylZ(0.04, 0.07, 0x111827, [-0.75, 0.3, z]),
      helix(-1.22, 0.3, 0.55, sd * 0.48, 0.07, 5, 0xeab308),
      tube([[-1.45, 0.3, sd * 0.56], [-1.52, 0.72, sd * 0.54]], 0.022, 0x9ca3af, { metal: 0.8 })
    );
  }
  add('rearsusp', rear, [-0.4, -0.25, 0]);

  const wheelRing = mesh(new THREE.TorusGeometry(0.18, 0.02, 12, 40), std(0x111827, { rough: 0.6 }));
  wheelRing.rotation.set(0, Math.PI / 2, 0);
  const wheelHolder = group(wheelRing, box(0.02, 0.04, 0.3, 0x111827), box(0.02, 0.18, 0.03, 0x111827, [0, -0.09, 0]));
  wheelHolder.position.set(0.5, 1.0, -0.37); wheelHolder.rotation.z = -0.45;
  const steer = group(
    tube([[1.12, 0.38, -0.55], [1.12, 0.38, 0.55]], 0.026, 0x9ca3af, { metal: 0.8 }),
    tube([[1.12, 0.38, -0.55], [1.25, 0.36, -0.66]], 0.012, 0x6b7280),
    tube([[1.12, 0.38, 0.55], [1.25, 0.36, 0.66]], 0.012, 0x6b7280),
    tube([[1.12, 0.4, -0.37], [0.95, 0.65, -0.37], [0.55, 0.96, -0.37]], 0.018, 0x6b7280, { metal: 0.7 }),
    cylX(0.05, 0.1, 0x334155, [0.78, 0.82, -0.37]),
    wheelHolder
  );
  add('steering', steer, [0, 0.4, 0]);

  /* ---------- power-flow particles ---------- */
  const P = {
    batToPdm: [[-0.1, 0.34, 0.15], [0.72, 0.38, 0.15], [1.0, 0.46, 0.2], [1.16, 0.64, 0.22], [1.3, 0.78, 0.15]],
    pdmToInv: [[1.3, 0.78, 0.15], [1.45, 0.7, 0.15], [1.33, 0.62, 0.08]],
    invToMotor: [[1.33, 0.62, 0.08], [1.48, 0.55, 0.24], [1.35, 0.42, 0.2]],
    motorToGear: [[1.35, 0.42, 0.2], [1.35, 0.42, -0.1]],
    gearToL: [[1.35, 0.4, -0.1], [1.35, 0.37, -0.4], [1.35, 0.33, -0.76]],
    gearToR: [[1.35, 0.4, -0.1], [1.35, 0.4, 0.15], [1.35, 0.37, 0.4], [1.35, 0.33, 0.76]],
    type2ToPdm: [[2.08, 0.74, 0.09], [1.85, 0.78, 0.06], [1.56, 0.8, 0.05], [1.35, 0.79, 0.05]],
    chademoToJb: [[2.08, 0.74, -0.09], [1.85, 0.78, -0.06], [1.5, 0.8, 0.0], [1.3, 0.78, 0.15]],
    pdmTo12v: [[1.33, 0.77, 0.05], [1.55, 0.75, -0.3], [1.72, 0.7, -0.5]],
    coolant: [[2.03, 0.33, -0.3], [1.88, 0.36, -0.3], [1.65, 0.55, -0.2], [1.5, 0.78, -0.08], [1.25, 0.64, 0.0], [1.22, 0.45, 0.2], [1.6, 0.3, 0.32], [2.03, 0.45, 0.3], [2.06, 0.4, 0]]
  };
  const ELEC = 0xfbbf24, MECH = 0x22c55e, AC = 0x60a5fa, REGEN = 0x34d399, LV = 0xa3e635, COOL = 0x38bdf8;
  const FLOW_DEF = {
    drive: { segs: [['batToPdm', ELEC], ['pdmToInv', ELEC], ['invToMotor', ELEC], ['motorToGear', MECH], ['gearToL', MECH], ['gearToR', MECH]], spin: 1, parts: ['battery', 'modules', 'hvcables', 'pdm', 'inverter', 'motor', 'gearbox', 'driveshafts', 'wheels'] },
    regen: { segs: [['batToPdm', REGEN], ['pdmToInv', REGEN], ['invToMotor', REGEN], ['motorToGear', MECH], ['gearToL', MECH], ['gearToR', MECH]], reverse: true, spin: 0.6, parts: ['battery', 'modules', 'hvcables', 'pdm', 'inverter', 'motor', 'gearbox', 'driveshafts', 'wheels', 'brakeunit'] },
    ac: { segs: [['type2ToPdm', AC], ['batToPdm', ELEC, true]], parts: ['chargeport', 'pdm', 'hvcables', 'battery', 'modules'] },
    dc: { segs: [['chademoToJb', ELEC], ['batToPdm', ELEC, true]], speed: 1.8, parts: ['chargeport', 'pdm', 'hvcables', 'battery', 'modules'] },
    twelve: { segs: [['batToPdm', ELEC], ['pdmTo12v', LV]], parts: ['battery', 'modules', 'hvcables', 'pdm', 'battery12v'] },
    coolant: { segs: [['coolant', COOL, false, true]], speed: 0.5, parts: ['cooling', 'pdm', 'inverter', 'motor'] }
  };
  const flowGroup = new THREE.Group(); scene.add(flowGroup);
  let flowParticles = [];
  const sphereGeo = new THREE.SphereGeometry(0.024, 12, 12); disposables.push(sphereGeo);

  function buildFlow(key) {
    flowGroup.clear();
    flowParticles.forEach(p => p.mesh.material.dispose());
    flowParticles = [];
    if (!key) return;
    const def = FLOW_DEF[key];
    for (const [name, color, rev, closed] of def.segs) {
      const curve = new THREE.CatmullRomCurve3(P[name].map(p => V(...p)), !!closed);
      const len = curve.getLength();
      const n = Math.max(4, Math.round(len / 0.07));
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthTest: false }));
        m.renderOrder = 10;
        flowGroup.add(m);
        flowParticles.push({ mesh: m, curve, u: i / n, speed: (def.speed || 1) * 0.35 / len, rev: !!(def.reverse ^ !!rev) });
      }
    }
  }

  /* ---------- state & visibility ---------- */
  const st = { body: 'real', explode: 0, explodeCur: 0, flow: null, cat: null, selected: null, spin: true };
  controls.autoRotate = true;
  const xhint = host.querySelector('#m3dXhint');

  function applyVisibility() {
    for (const [id, p] of Object.entries(parts)) {
      const info = PARTS[id] || {};
      let f = 1;
      if (st.cat && info.cat !== st.cat) f = 0.06;
      if (st.flow && !FLOW_DEF[st.flow].parts.includes(id)) f = Math.min(f, 0.15);
      if (st.selected && id !== st.selected) f = Math.min(f, 0.18);
      if (id === 'hvcables' && st.explodeCur > 0.04) f = 0;
      if (id === 'wheels' && custom && st.body === 'solid') f = 0;
      if (id === 'body') f = st.body === 'hidden' ? 0 : 1;
      for (const m of p.mats) {
        let o;
        if (id === 'body') {
          o = st.body === 'hidden' ? 0 : st.body === 'solid'
            ? (st.selected && st.selected !== 'body' ? 0.25 : m.userData.solid ?? 1)
            : (m.userData.xray ?? 0.15) * (st.cat && st.cat !== 'body' ? 0.5 : 1);
        } else o = Math.min(1, (m.userData.baseOpacity ?? 1) * f);
        m.opacity = o;
        m.transparent = o < 1;
        m.depthWrite = o >= 1;
        const sel = id === st.selected;
        if (m.emissive) {
          if (sel && id !== 'body') { m.emissive.set(CATEGORIES[info.cat]?.color || '#ffffff'); m.emissiveIntensity = 0.45; }
          else { m.emissive.copy(m.userData.em0 || new THREE.Color(0)); m.emissiveIntensity = m.userData.ei0 ?? 1; }
        }
      }
      p.pieces.forEach(pc => pc.obj.visible = f > 0.001);
    }
    if (xhint) xhint.hidden = st.body !== 'solid';
    setBodyShadow(st.body === 'solid' && st.explodeCur < 0.04);
  }

  /* ---------- picking & tooltip ---------- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pickables, false);
    for (const h of hits) {
      const id = h.object.userData.partId;
      const hm = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
      if (!h.object.visible || hm.opacity < 0.1) continue;
      if (id === 'body' && st.body !== 'solid') continue;
      let o = h.object, vis = true;
      while (o) { if (!o.visible) { vis = false; break; } o = o.parent; }
      if (vis) return id;
    }
    return null;
  }
  let down = null, hoverQueued = false, lastMove = null;
  const onDown = e => { down = { x: e.clientX, y: e.clientY }; };
  const onUp = e => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved < 6) select(pick(e), true);
  };
  const onMove = e => {
    lastMove = e;
    if (hoverQueued || e.pointerType === 'touch') return;
    hoverQueued = true;
    requestAnimationFrame(() => {
      hoverQueued = false;
      const id = pick(lastMove);
      if (id && PARTS[id]) {
        const r = stage.getBoundingClientRect();
        tip.textContent = PARTS[id].name;
        tip.style.left = (lastMove.clientX - r.left + 14) + 'px';
        tip.style.top = (lastMove.clientY - r.top + 10) + 'px';
        tip.hidden = false;
        renderer.domElement.style.cursor = 'pointer';
      } else { tip.hidden = true; renderer.domElement.style.cursor = ''; }
    });
  };
  const onLeave = () => { tip.hidden = true; };
  renderer.domElement.addEventListener('pointerdown', onDown);
  renderer.domElement.addEventListener('pointerup', onUp);
  renderer.domElement.addEventListener('pointermove', onMove);
  renderer.domElement.addEventListener('pointerleave', onLeave);

  function partCenter(id) {
    const b = new THREE.Box3();
    parts[id].pieces.forEach(pc => b.expandByObject(pc.obj));
    return b.getCenter(V(0, 0, 0));
  }

  /* ---------- panel ---------- */
  function renderPanel() {
    const id = st.selected;
    if (!id) {
      const byCat = {};
      Object.entries(PARTS).forEach(([k, p]) => (byCat[p.cat] ||= []).push([k, p]));
      panel.innerHTML = `
        <h3>How your Leaf works</h3>
        <p class="small muted">A schematic, roughly to-scale model of the main mechanical and electrical parts. Tap a part (on the model or below) to learn what it does, how it works, what wears out, and what to service.</p>
        <div class="filters" style="margin-top:.5rem">
          <button data-cat="" class="${!st.cat ? 'active' : ''}">All</button>
          ${Object.entries(CATEGORIES).map(([k, c]) => `<button data-cat="${k}" class="${st.cat === k ? 'active' : ''}"><span class="dot" style="background:${c.color}"></span>${esc(c.name)}</button>`).join('')}
        </div>
        ${Object.entries(CATEGORIES).filter(([k]) => !st.cat || st.cat === k).map(([k, c]) => `
          <h4 style="margin:.8rem 0 .3rem"><span class="dot" style="background:${c.color}"></span>${esc(c.name)}</h4>
          <div class="m3d-partlist">${(byCat[k] || []).map(([pid, p]) => `<button data-part="${pid}">${esc(p.name)}</button>`).join('')}</div>`).join('')}`;
      return;
    }
    const p = PARTS[id];
    const cat = CATEGORIES[p.cat];
    const tasks = (p.tasks || []).map(t => opts.taskInfo && opts.taskInfo(t)).filter(Boolean);
    panel.innerHTML = `
      <button class="btn small ghost" data-part="">← All parts</button>
      <h3 style="margin-top:.6rem">${esc(p.name)}</h3>
      <span class="pill" style="background:${cat.color}33;color:${cat.color}">${esc(cat.name)}</span>
      <h4>What it does</h4><p>${esc(p.what)}</p>
      <h4>How it works</h4><p>${esc(p.how)}</p>
      <h4>On your car</h4><p>${esc(p.yours)}</p>
      <h4>⚠️ Signs of trouble</h4><p>${esc(p.wear)}</p>
      <h4>🔧 Care</h4><p>${esc(p.care)}</p>
      ${tasks.length ? `<h4>Your service items</h4><div class="list">${tasks.map(t => `
        <div class="item ${t.status}"><div class="main"><div class="title">${esc(t.name)}</div><div class="meta"><span class="pill ${t.status}">${t.status === 'unknown' ? 'no history' : t.status}</span> ${esc(t.label || '')}</div></div>
        <div class="actions"><button class="btn small" data-taskdone="${t.id}">Done</button></div></div>`).join('')}</div>` : ''}
      <div class="btn-row" style="margin-top:.8rem">
        <button class="btn small" data-m3d="focus">⌖ Zoom to part</button>
        <button class="btn small" data-m3d="track">🩹 Report a problem here</button>
      </div>`;
  }

  function select(id, fromModel) {
    st.selected = id && PARTS[id] ? id : null;
    if (st.selected && st.selected !== 'body' && (st.body === 'solid' || st.body === 'real')) setBody('xray');
    if (st.selected && fromModel !== 'list-nozoom') { /* keep camera, just highlight */ }
    applyVisibility(); renderPanel();
    if (st.selected && window.matchMedia('(max-width: 899px)').matches && !fromModel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function focusPart(id) {
    const c = partCenter(id);
    targetGoal = c;
    const dir = camera.position.clone().sub(controls.target).normalize();
    camGoal = c.clone().add(dir.multiplyScalar(id === 'body' ? 5.5 : 3.0));
  }

  const CAMS = { front: [1, 0.25, 0.32], side: [0.02, 0.18, 1], rear: [-1, 0.3, -0.35], top: [0.001, 1, 0.001] };
  function setCam(name) {
    const v = CAMS[name]; if (!v) return;
    const dist = (name === 'side' || name === 'top' ? 6.4 : 5.4) * Math.max(1, Math.min(1.9, 1.35 / camera.aspect));
    targetGoal = V(0, 0.6, 0);
    camGoal = V(...v).normalize().multiplyScalar(dist).add(V(0, 0.6, 0));
    if (st.spin) host.querySelector('[data-m3d="spin"]').click();
  }

  function setFlow(key) {
    st.flow = st.flow === key ? null : key;
    if (st.flow) { st.explode = 0; host.querySelector('#m3dExplode').value = 0; if ((st.body === 'solid' || st.body === 'real')) setBody('xray'); }
    buildFlow(st.flow);
    host.querySelectorAll('[data-flow]').forEach(b => b.classList.toggle('active', b.dataset.flow === st.flow));
    if (st.flow) {
      const f = FLOWS[st.flow];
      flowBox.innerHTML = `<b>${esc(f.name)}</b><ol>${f.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol><button class="btn small" data-flow="${st.flow}">Stop</button>`;
      flowBox.hidden = false;
    } else flowBox.hidden = true;
    applyVisibility();
  }
  const realBox = host.querySelector('#m3dReal'), credit = host.querySelector('#m3dCredit');
  function setBody(mode) {
    st.body = mode;
    const real = mode === 'real';
    if (real && !realBox.firstChild) {
      const f = document.createElement('iframe');
      f.title = 'Nissan Leaf 2018 3D model';
      f.allow = 'autoplay; fullscreen; xr-spatial-tracking';
      f.setAttribute('allowfullscreen', '');
      f.src = 'https://sketchfab.com/models/f9287c6211b34fbaae1fa5ccf787e845/embed?autostart=1&preload=1&ui_theme=dark&dnt=1&ui_hint=2';
      realBox.appendChild(f);
    }
    realBox.hidden = !real; credit.hidden = !real;
    host.querySelectorAll('[data-body]').forEach(b => b.classList.toggle('on', b.dataset.body === mode));
    applyVisibility();
  }

  /* ---------- detailed model (user's own file, kept on this device) ---------- */
  const modelBar = host.querySelector('#m3dModelBar');
  const fileInput = host.querySelector('#m3dFile');
  let modelMsg = '';
  function renderModelBar() {
    if (custom) {
      modelBar.innerHTML = `<span class="small">🚗 Detailed model: <b>${esc(custom.name)}</b> <span class="muted">(only on this device)</span></span>
        <button class="btn small" data-mdl="yaw">↻ Rotate 90°</button>
        <button class="btn small" data-mdl="turn">⇄ Turn around</button>
        <button class="btn small" data-mdl="tilt">⤾ Tip 90°</button>
        <button class="btn small danger" data-mdl="remove">✕ Remove</button>`;
    } else {
      modelBar.innerHTML = `<button class="btn small" data-mdl="pick">🚗 Load a detailed model file…</button>
        <span class="muted small">${modelMsg ? esc(modelMsg) : '.glb, .gltf, .fbx or .obj. It stays on this device and is never uploaded.'}</span>`;
    }
  }
  async function useModel(name, buffer, orient, save) {
    modelMsg = 'Loading ' + name + '…'; custom = null; renderModelBar();
    modelBar.querySelector('[data-mdl="pick"]').disabled = true;
    try {
      const root = await Custom.parseModel(name, buffer);
      if (!alive) return;
      const o = orient || Custom.guessOrient(root);
      const outer = Custom.fitModel(root, o);
      custom = { outer, orient: o, name };
      replaceBody(outer);
      Custom.setOrient(o);
      if (save) await Custom.saveModel({ name, buffer, added: Date.now() });
      modelMsg = '';
      if (st.body !== 'solid') setBody('solid');
    } catch (err) {
      console.error(err);
      custom = null;
      modelMsg = 'Could not load that file: ' + (err && err.message || err) + '. Tip: .glb files work best.';
    }
    renderModelBar();
  }
  function reorient(change) {
    if (!custom) return;
    const o = custom.orient;
    if (change === 'yaw') o.yaw = ((o.yaw || 0) + 1) % 4;
    if (change === 'turn') o.yaw = ((o.yaw || 0) + 2) % 4;
    if (change === 'tilt') o.tilt = ((o.tilt || 0) + 1) % 4;
    Custom.reorient(custom.outer, o);
    const pc = parts.body.pieces[0];
    pc.base.copy(custom.outer.position);
    custom.outer.position.copy(pc.base).addScaledVector(pc.ex, st.explodeCur);
    Custom.setOrient(o);
  }
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files[0]; fileInput.value = '';
    if (!f) return;
    if (f.size > 150 * 1024 * 1024) { modelMsg = 'That file is over 150 MB: too big for a phone or browser.'; renderModelBar(); return; }
    Custom.clearOrient();
    await useModel(f.name, await f.arrayBuffer(), null, true);
  });
  modelBar.addEventListener('click', async e => {
    const b = e.target.closest('[data-mdl]'); if (!b) return;
    const a = b.dataset.mdl;
    if (a === 'pick') fileInput.click();
    else if (a === 'remove') {
      if (!confirm('Remove the detailed model from this device and go back to the built-in one?')) return;
      await Custom.deleteModel(); Custom.clearOrient(); custom = null; replaceBody(leaf.group); renderModelBar();
    } else reorient(a);
  });
  renderModelBar();
  Custom.getModel().then(rec => { if (rec && alive) useModel(rec.name, rec.buffer, Custom.getOrient(), false); });

  const onClick = e => {
    const b = e.target.closest('button'); if (!b || !host.contains(b)) return;
    const d = b.dataset;
    if (d.body) setBody(d.body);
    else if (d.flow) setFlow(d.flow);
    else if (d.cat !== undefined) { st.cat = d.cat || null; if (st.cat && st.cat !== 'body' && (st.body === 'solid' || st.body === 'real')) setBody('xray'); applyVisibility(); renderPanel(); }
    else if (d.part !== undefined) { select(d.part || null); if (d.part) focusPart(d.part); else { targetGoal = HOME_TARGET.clone(); camGoal = homeCam(); } }
    else if (d.taskdone) opts.onTaskDone && opts.onTaskDone(d.taskdone);
    else if (d.cam) { if (st.body === 'real') setBody('solid'); setCam(d.cam); }
    else if (d.m3d === 'reset') { targetGoal = HOME_TARGET.clone(); camGoal = homeCam(); }
    else if (d.m3d === 'spin') { st.spin = !st.spin; controls.autoRotate = st.spin; b.classList.toggle('active', st.spin); }
    else if (d.m3d === 'focus' && st.selected) focusPart(st.selected);
    else if (d.m3d === 'track' && st.selected) opts.onReport && opts.onReport(PARTS[st.selected].name);
  };
  host.addEventListener('click', onClick);
  const explodeInput = host.querySelector('#m3dExplode');
  const onExplode = () => { st.explode = +explodeInput.value; if (st.explode > 0 && (st.body === 'solid' || st.body === 'real')) setBody('xray'); if (st.explode > 0 && st.flow) setFlow(st.flow); };
  explodeInput.addEventListener('input', onExplode);
  controls.addEventListener('start', () => {
    targetGoal = camGoal = null;
    if (st.spin) { st.spin = false; controls.autoRotate = false; host.querySelector('[data-m3d="spin"]').classList.remove('active'); }
  });

  /* ---------- loop ---------- */
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (!framed) { camera.position.copy(homeCam()); framed = true; }
  }
  const ro = new ResizeObserver(resize); ro.observe(stage); resize();

  const clock = new THREE.Clock();
  let raf = 0, alive = true;
  function frame() {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    // explode easing
    const prev = st.explodeCur;
    st.explodeCur += (st.explode - st.explodeCur) * Math.min(1, dt * 8);
    if (Math.abs(st.explodeCur - prev) > 1e-4 || (prev > 0.04) !== (st.explodeCur > 0.04)) {
      for (const p of Object.values(parts)) for (const pc of p.pieces) pc.obj.position.copy(pc.base).addScaledVector(pc.ex, st.explodeCur);
      applyVisibility();
    }
    if (targetGoal) { controls.target.lerp(targetGoal, Math.min(1, dt * 5)); if (controls.target.distanceTo(targetGoal) < 0.005) targetGoal = null; }
    if (camGoal) { camera.position.lerp(camGoal, Math.min(1, dt * 5)); if (camera.position.distanceTo(camGoal) < 0.01) camGoal = null; }
    // particles
    for (const p of flowParticles) {
      p.u = (p.u + p.speed * dt) % 1;
      p.mesh.position.copy(p.curve.getPointAt(p.rev ? 1 - p.u : p.u));
    }
    const spin = st.flow && FLOW_DEF[st.flow].spin;
    if (spin) for (const w of spinners) w.rotation.z -= spin * dt * 6;
    controls.update();
    if (st.body !== 'real') renderer.render(scene, camera);
  }
  setBody(st.body); renderPanel(); frame();

  return {
    setCam,
    loadModelBuffer: (name, buffer) => useModel(name, buffer, null, false),
    refresh() { renderPanel(); },
    dispose() {
      alive = false; cancelAnimationFrame(raf); ro.disconnect();
      host.removeEventListener('click', onClick);
      controls.dispose();
      flowParticles.forEach(p => p.mesh.material.dispose());
      disposables.forEach(d => d.dispose && d.dispose());
      grid.geometry.dispose(); grid.material.dispose(); ground.geometry.dispose(); ground.material.dispose();
      envTex.dispose(); pmrem.dispose(); shadowCatcher.geometry.dispose(); shadowCatcher.material.dispose(); shadowTex.dispose(); shadow.geometry.dispose(); shadow.material.dispose();
      renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss();
    }
  };
}
