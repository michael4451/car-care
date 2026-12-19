/* Sculpted body shell modelled on the 2nd-gen (ZE1) Leaf hatchback.
   Lofted from cross-sections along the car, painted per vertex (paint, glass, trim),
   plus surface-following details: V-motion grille, boomerang lamps, mirrors, seams.
   Axes: +x front, +y up, +z right. Units: metres. */
import * as THREE from 'three';

const L = 2.245;                 // half length (4.49 m)
const W = 0.895;                 // half width (1.79 m)
const ARCHES = [1.35, -1.35];    // wheel centres (2.70 m wheelbase)
const WHEEL_Y = 0.323, ARCH_R = 0.39;
const CROWN = 0.025;

/* ---------- side profile ---------- */
function lookup(points) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  const s = curve.getSpacedPoints(600).sort((a, b) => a.x - b.x);
  return x => {
    if (x <= s[0].x) return s[0].y;
    if (x >= s[s.length - 1].x) return s[s.length - 1].y;
    let lo = 0, hi = s.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m].x <= x) lo = m; else hi = m; }
    const a = s[lo], b = s[hi], t = (x - a.x) / ((b.x - a.x) || 1);
    return a.y + (b.y - a.y) * t;
  };
}
// roof / hood / nose / hatch line, rear to front
const topY = lookup([
  [-L, 0.60], [-2.24, 0.75], [-2.225, 0.92], [-2.19, 1.03], [-2.13, 1.09], [-2.02, 1.17], [-1.8, 1.35],
  [-1.62, 1.44], [-1.4, 1.475], [-0.9, 1.52], [-0.4, 1.545], [0.05, 1.50], [0.35, 1.38], [0.75, 1.15],
  [1.05, 0.98], [1.6, 0.87], [1.95, 0.80], [2.12, 0.745], [2.22, 0.665], [L, 0.60]
]);
function bottomY(x) {
  if (x > 1.85) return 0.17 + (x - 1.85) / (L - 1.85) * 0.08;
  if (x < -1.8) return 0.17 + (-1.8 - x) / (L - 1.8) * 0.13;
  return 0.17;
}
// window line: rises gently towards the rear (Leaf's "floating roof" look)
const beltY = x => x > 1.05 ? Infinity : 0.98 + (1.05 - x) * 0.034;

/* ---------- plan view & cross-section ---------- */
function planW(x) {
  if (x > 1.7) { const t = (x - 1.7) / 0.62; return W * Math.sqrt(Math.max(0.0, 1 - t * t)); }
  if (x < -1.85) { const t = (-1.85 - x) / 0.5; return W * Math.sqrt(Math.max(0.0, 1 - t * t)); }
  return W;
}
function halfW(x, y) {
  const b = bottomY(x), t = topY(x) - CROWN;
  const yb = Math.min(beltY(x), t);
  const P = planW(x);
  let w;
  if (y <= yb) {
    const s = (y - b) / Math.max(0.01, yb - b);
    w = P * (0.93 + 0.07 * Math.sin(Math.min(1, s * 1.6) * Math.PI / 2));
  } else {
    const u = (y - yb) / Math.max(0.01, t - yb);
    w = P * (1 - 0.24 * Math.pow(u, 1.3));
  }
  const r = Math.min(0.1, (t - b) * 0.3);
  if (y > t - r) w = w - r + Math.sqrt(Math.max(0, r * r - (y - t + r) ** 2));
  return Math.max(0, w);
}
const topSurfaceY = (x, z) => { const t = topY(x), wT = Math.max(0.05, halfW(x, t - CROWN)); return t - CROWN * Math.min(1, (z / wT) ** 2); };

/* ---------- colours ---------- */
const C = {
  paint: new THREE.Color(0xf3f4f6),
  glass: new THREE.Color(0x0b0f16),
  trim: new THREE.Color(0x1f2329),
  under: new THREE.Color(0x15181c),
  well: new THREE.Color(0x0c0e11)
};
function paintAt(x, y, z, part, inWell) {
  if (inWell) return C.well;
  if (part === 'bottom') return C.under;
  const t = topY(x), belt = beltY(x);
  if (part === 'top') {
    if (x > 0.06 && x < 1.06) return C.glass;          // windscreen
    if (x < -1.64 && x > -2.14 && y > 1.06) return C.glass; // hatch glass
    return C.paint;
  }
  if (part === 'side') {
    if (y > belt + 0.012 && y < t - CROWN - 0.035 && x < 1.08 && x > -2.16) return C.glass;
    if (y < bottomY(x) + 0.055) return C.trim;                  // sill
    if (x < -2.0 && y < 0.44) return C.trim;                    // rear diffuser
  }
  if (part === 'cap') {
    if (x < 0 && y < 0.44) return C.trim;
  }
  return C.paint;
}

/* ---------- loft ---------- */
function buildShell() {
  const NB = 6, NS = 60, NT = 12;
  const xs = [];
  const N = 170;
  for (let i = 0; i <= N; i++) { const u = i / N; xs.push(-L + 2 * L * (0.5 - 0.5 * Math.cos(Math.PI * u))); } // denser at the ends
  const rings = [];
  const ringAt = x => {
    const b = bottomY(x), t = topY(x), tS = t - CROWN;
    const half = [];
    const wB = halfW(x, b);
    for (let j = 0; j <= NB; j++) half.push({ y: b, z: wB * j / NB, part: 'bottom' });
    for (let k = 1; k < NS; k++) { const s = k / NS; const y = b + (tS - b) * (1 - (1 - s) * (1 - s) * 0.15 - 0.85 * (1 - s)) ; half.push({ y, z: halfW(x, y), part: 'side' }); }
    const wT = halfW(x, tS);
    for (let j = 0; j <= NT; j++) { const z = wT * (1 - j / NT); half.push({ y: tS + CROWN * (1 - (z / Math.max(0.05, wT)) ** 2), z, part: 'top' }); }
    const ring = half.map(p => ({ x, ...p }));
    for (let j = half.length - 2; j >= 1; j--) ring.push({ x, y: half[j].y, z: -half[j].z, part: half[j].part });
    return ring;
  };
  for (const x of xs) rings.push(ringAt(x));
  // close the ends with shrinking rings (gives a paintable nose and tail face)
  const capRings = (ring, sign) => {
    const yc = ring.reduce((a, p) => a + p.y, 0) / ring.length;
    const out = [];
    for (const s of [0.85, 0.65, 0.45, 0.25, 0.0]) out.push(ring.map(p => ({ x: p.x + sign * 0.004 * (1 - s), y: yc + (p.y - yc) * s, z: p.z * s, part: 'cap' })));
    return out;
  };
  const all = [...capRings(rings[0], -1).reverse(), ...rings, ...capRings(rings[rings.length - 1], 1)];

  const R = all[0].length;
  const pos = new Float32Array(all.length * R * 3), col = new Float32Array(all.length * R * 3);
  let k = 0;
  for (const ring of all) for (const p of ring) {
    let y = p.y; let well = false;
    if (p.part !== 'cap' && Math.abs(p.z) > 0.55) {
      for (const xc of ARCHES) {
        const dx = p.x - xc;
        if (Math.abs(dx) < ARCH_R) {
          const archY = WHEEL_Y + Math.sqrt(ARCH_R * ARCH_R - dx * dx);
          if (y < archY) { y = archY; well = true; }
        }
      }
    }
    pos[k] = p.x; pos[k + 1] = y; pos[k + 2] = p.z;
    const c = paintAt(p.x, p.y, Math.abs(p.z), p.part, well && p.part === 'bottom');
    col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    k += 3;
  }
  const idx = [];
  for (let i = 0; i < all.length - 1; i++) for (let j = 0; j < R; j++) {
    const a = i * R + j, b2 = i * R + (j + 1) % R, c = (i + 1) * R + j, d = (i + 1) * R + (j + 1) % R;
    idx.push(a, c, b2, b2, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* ---------- detail helpers ---------- */
function patch(nu, nv, fn, mat) {
  const pos = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = fn(i / nu, j / nv); pos.push(p.x, p.y, p.z); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
const side = (x, y, sd, off = 0.004) => new THREE.Vector3(x, y, sd * (halfW(x, y) + off));
const tube = (pts, r, mat) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(16, pts.length * 8), r, 6), mat);
function xAtTopFront(y) { // nose: topY falls as x grows
  let lo = 1.6, hi = L;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (topY(m) > y) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

export function buildLeafBody() {
  const group = new THREE.Group();
  const mats = [];
  const reg = (mat, xray, solid = 1) => { mat.userData.xray = xray; mat.userData.solid = solid; mats.push(mat); return mat; };

  const paintMat = reg(new THREE.MeshPhysicalMaterial({
    vertexColors: true, metalness: 0.15, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06,
    side: THREE.DoubleSide, transparent: true, opacity: 0.16, depthWrite: false
  }), 0.16);
  group.add(new THREE.Mesh(buildShell(), paintMat));

  const trimMatEarly = reg(new THREE.MeshStandardMaterial({ color: 0x050608, metalness: 0.0, roughness: 0.7, envMapIntensity: 0.2, side: THREE.DoubleSide }), 0.3);
  const chrome = reg(new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 1, roughness: 0.12 }), 0.35);
  const darkGloss = reg(new THREE.MeshPhysicalMaterial({ color: 0x0d1624, metalness: 0.4, roughness: 0.18, clearcoat: 1, side: THREE.DoubleSide }), 0.3);
  const lampHousing = reg(new THREE.MeshPhysicalMaterial({ color: 0x9aa5b1, metalness: 0.8, roughness: 0.12, clearcoat: 1, side: THREE.DoubleSide }), 0.4);
  const drl = reg(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdbeafe, emissiveIntensity: 1.6 }), 0.6);
  const tail = reg(new THREE.MeshPhysicalMaterial({ color: 0x9b1111, emissive: 0x7f0000, emissiveIntensity: 0.6, metalness: 0.2, roughness: 0.15, clearcoat: 1, side: THREE.DoubleSide }), 0.45);
  const tailGlow = reg(new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xff1a1a, emissiveIntensity: 1.4 }), 0.6);
  const trimMat = reg(new THREE.MeshStandardMaterial({ color: 0x16191d, metalness: 0.2, roughness: 0.6 }), 0.3);
  const plateMat = reg(new THREE.MeshStandardMaterial({ color: 0xf4c20d, roughness: 0.4 }), 0.4);
  const bodyPaint = reg(new THREE.MeshPhysicalMaterial({ color: 0xf3f4f6, metalness: 0.15, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 }), 0.1);
  const seam = reg(new THREE.MeshBasicMaterial({ color: 0x4b5563 }), 0.25);

  // --- glass: windscreen, side windows, hatch ---
  const glassMat = reg(new THREE.MeshPhysicalMaterial({ color: 0x070a0f, metalness: 0.0, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.45, side: THREE.DoubleSide }), 0.28);
  const topPanel = (x0, x1, inset) => patch(30, 16, (u, v) => {
    const x = x0 + (x1 - x0) * u;
    const t = topY(x), wT = halfW(x, t - CROWN) - inset;
    const z = (v * 2 - 1) * wT;
    return new THREE.Vector3(x, topSurfaceY(x, z) + 0.006, z);
  }, glassMat);
  group.add(topPanel(0.1, 1.03, 0.07));       // windscreen
  group.add(topPanel(-2.11, -1.68, 0.09));    // hatch glass
  for (const sd of [1, -1]) {
    group.add(patch(70, 10, (u, v) => {
      const x = -1.86 + u * (1.02 + 1.86);
      const y0 = beltY(x) + 0.02, y1 = Math.max(y0, topY(x) - CROWN - 0.05);
      return side(x, y0 + (y1 - y0) * v, sd, 0.006);
    }, glassMat));
    // black B-pillar trim between the doors
    group.add(patch(2, 8, (u, v) => {
      const x = -0.18 + u * 0.1;
      const y0 = beltY(x) + 0.02, y1 = topY(x) - CROWN - 0.05;
      return side(x, y0 + (y1 - y0) * v, sd, 0.009);
    }, trimMatEarly));
  }

  // --- V-motion grille / charge-port lid on the nose ---
  const grille = patch(20, 10, (u, v) => {
    const y = 0.615 + v * 0.15;
    const hw = 0.1 + v * 0.26;
    const z = (u * 2 - 1) * hw;
    const x = xAtTopFront(y);
    const yy = y - CROWN * Math.min(1, (z / Math.max(0.05, halfW(x, topY(x) - CROWN))) ** 2);
    return new THREE.Vector3(x + 0.006, yy + 0.008, z);
  }, darkGloss);
  group.add(grille);
  const vPts = [];
  for (const [u, v] of [[0, 1], [0, 0.5], [0, 0], [0.5, -0.06], [1, 0], [1, 0.5], [1, 1]]) {
    const y = 0.615 + v * 0.15, hw = 0.1 + Math.max(0, v) * 0.26, z = (u * 2 - 1) * (hw + 0.012);
    const x = xAtTopFront(Math.max(0.606, y));
    vPts.push(new THREE.Vector3(x + 0.012, Math.max(0.6, y) + 0.008, z));
  }
  group.add(tube(vPts, 0.011, chrome));

  // --- boomerang headlights + LED daytime lights ---
  for (const sd of [1, -1]) {
    const yu = x => topY(x) - 0.03, h = x => 0.045 + 0.075 * (x - 1.8) / 0.4;
    group.add(patch(24, 6, (u, v) => { const x = 1.8 + u * 0.42; const y = yu(x) - h(x) * v; return side(x, y, sd, 0.006); }, lampHousing));
    const d = [];
    for (let i = 0; i <= 20; i++) { const x = 1.82 + i / 20 * 0.4; d.push(side(x, yu(x) - h(x) + 0.012, sd, 0.012)); }
    d.push(side(2.215, yu(2.215) - h(2.215) * 0.4, sd, 0.012));
    group.add(tube(d, 0.007, drl));
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), chrome);
    lens.position.copy(side(2.1, yu(2.1) - h(2.1) * 0.5, sd, 0.0)); group.add(lens);
  }

  // --- boomerang tail lights ---
  for (const sd of [1, -1]) {
    const yu = x => Math.min(beltY(x) - 0.012, topY(x) - CROWN - 0.03);
    const h = x => 0.035 + 0.1 * (-1.92 - x) / 0.29;
    group.add(patch(20, 6, (u, v) => { const x = -1.92 - u * 0.31; return side(x, yu(x) - h(x) * v, sd, 0.006); }, tail));
    const g = [];
    for (let i = 0; i <= 16; i++) { const x = -1.94 - i / 16 * 0.28; g.push(side(x, yu(x) - h(x) * 0.45, sd, 0.012)); }
    group.add(tube(g, 0.006, tailGlow));
  }

  // --- roof spoiler with third brake light, shark-fin antenna ---
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 1.18), bodyPaint);
  spoiler.position.set(-1.68, topY(-1.68) + 0.004, 0); spoiler.rotation.z = 0.12; group.add(spoiler);
  const stop = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.012, 0.3), tailGlow);
  stop.position.set(-1.795, topY(-1.68) - 0.012, 0); group.add(stop);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 4), trimMat);
  fin.scale.set(2.2, 1, 0.5); fin.position.set(-1.3, 1.535, 0); group.add(fin);

  // --- mirrors ---
  for (const sd of [1, -1]) {
    const m = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), bodyPaint);
    shell.scale.set(0.9, 0.75, 1.25);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.06, 20), darkGloss);
    glass.rotation.y = -Math.PI / 2; glass.position.x = -0.062; glass.scale.set(1.2, 0.8, 1);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.09), trimMat);
    arm.position.set(0.0, -0.035, -sd * 0.07);
    m.add(shell, glass, arm);
    m.position.set(0.93, 1.06, sd * (halfW(0.93, 1.03) + 0.1));
    group.add(m);
  }

  // --- door seams, hood line, handles ---
  const seamLine = (pts) => group.add(tube(pts, 0.0035, seam));
  for (const sd of [1, -1]) {
    const v = (x0, x1, y0, y1) => { const p = []; for (let i = 0; i <= 10; i++) { const t = i / 10; const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; p.push(side(x, y, sd, 0.003)); } return p; };
    seamLine(v(0.99, 1.0, 0.24, beltY(1.0) - 0.01));             // front door, front edge
    seamLine(v(-0.12, -0.14, 0.24, beltY(-0.13) - 0.01));        // B-pillar
    const r = [];                                                // rear door wraps around the arch
    for (let i = 0; i <= 14; i++) { const t = i / 14; const x = -1.02 - 0.16 * Math.sin(t * Math.PI / 2); const y = beltY(-1.1) - 0.01 - t * (beltY(-1.1) - 0.74); r.push(side(x, y, sd, 0.003)); }
    seamLine(r);
    const h = []; for (let i = 0; i <= 16; i++) { const x = 1.06 + i / 16 * 0.74; h.push(side(x, topY(x) - CROWN - 0.035, sd, 0.003)); }
    seamLine(h);                                                 // bonnet shut line
    for (const hx of [0.62, -0.5]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.025, 0.02), chrome);
      handle.position.copy(side(hx, 0.93, sd, 0.008)); group.add(handle);
    }
  }

  // --- number plates (Israeli yellow), lower intake, wipers ---
  const fp = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.52), plateMat); fp.position.set(L + 0.004, 0.42, 0); group.add(fp);
  const rp = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.11, 0.52), plateMat); rp.position.set(-2.248, 0.72, 0); group.add(rp);
  const intake = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.7), darkGloss); intake.position.set(L - 0.002, 0.3, 0); group.add(intake);
  for (const z0 of [-0.62, 0.0]) {
    group.add(tube([new THREE.Vector3(1.05, 1.0, z0), new THREE.Vector3(0.93, 1.06, z0 + 0.3), new THREE.Vector3(0.82, 1.12, z0 + 0.55)], 0.006, trimMat));
  }

  return { group, mats };
}
