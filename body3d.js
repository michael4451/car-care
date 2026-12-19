/* Sculpted body shell modelled on the 2nd-gen (ZE1) Leaf hatchback.
   Lofted from cross-sections along the car and painted per vertex (paint, glass, trim),
   then dressed with surface-following details: V-motion grille, boomerang lamps,
   door mirrors, roof spoiler, seams. Axes: +x front, +y up, +z right. Units: metres. */
import * as THREE from 'three';

const L = 2.245;                 // half length (4.49 m)
const W = 0.895;                 // half width (1.79 m)
// wheel centres in body coordinates: 2.70 m wheelbase, longer front overhang (0.99 m) than rear (0.80 m)
export const AXLE_SHIFT = 0.095;   // the body sits this far forward of the axle midpoint
const ARCHES = [1.35 - AXLE_SHIFT, -1.35 - AXLE_SHIFT];
const WHEEL_Y = 0.323, ARCH_R = 0.39;
const CROWN = 0.025;
const BULGE_F = 0.025, BULGE_R = 0.015;   // how much the nose / tail faces bow outwards

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------- side profile ---------- */
function lookup(points) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  const s = curve.getSpacedPoints(800).sort((a, b) => a.x - b.x);
  return x => {
    if (x <= s[0].x) return s[0].y;
    if (x >= s[s.length - 1].x) return s[s.length - 1].y;
    let lo = 0, hi = s.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m].x <= x) lo = m; else hi = m; }
    const a = s[lo], b = s[hi], t = (x - a.x) / ((b.x - a.x) || 1);
    return a.y + (b.y - a.y) * t;
  };
}
// roof / bonnet / nose / hatch line, rear to front
// (measured against a reference model of the ZE1; x is in body coordinates)
const topY = lookup([
  [-L, 0.55], [-2.232, 0.64], [-2.21, 0.73], [-2.185, 0.8], [-2.165, 0.93], [-2.157, 1.0], [-2.15, 1.09], [-2.13, 1.13], [-2.1, 1.155], [-2.06, 1.175], [-1.995, 1.215],
  [-1.895, 1.27], [-1.795, 1.335], [-1.74, 1.41], [-1.695, 1.45], [-1.595, 1.482], [-1.395, 1.505], [-1.095, 1.527],
  [-0.6, 1.552], [-0.1, 1.55], [0.105, 1.538], [0.205, 1.518], [0.305, 1.496], [0.405, 1.466], [0.605, 1.388],
  [0.805, 1.289], [1.005, 1.18], [1.105, 1.12], [1.2, 1.075], [1.405, 1.03], [1.605, 0.978], [1.805, 0.919],
  [1.905, 0.871], [2.005, 0.82], [2.105, 0.75], [2.16, 0.66], [2.205, 0.55], [2.235, 0.45], [L, 0.40]
]);
function bottomY(x) {   // bumpers sit higher than the sills
  return 0.17 + 0.1 * smooth(1.76, 1.95, x) + 0.13 * smooth(-1.84, -1.95, x) + 0.18 * smooth(-2.05, -L, x) + 0.02 * smooth(2.1, L, x);
}
// white body / black glasshouse boundary: climbs along the doors, rises into the rear pillar
// ("floating roof"), then drops to the tail-light shoulder
const beltCurve = lookup([
  [-L, 1.1], [-2.095, 1.1], [-1.995, 1.1], [-1.895, 1.108], [-1.795, 1.135], [-1.695, 1.19], [-1.595, 1.225],
  [-1.495, 1.258], [-1.395, 1.27], [-1.295, 1.262], [-1.195, 1.215], [-1.095, 1.168], [-0.895, 1.13],
  [-0.595, 1.092], [-0.295, 1.062], [0.105, 1.032], [0.505, 1.008], [0.905, 0.982], [1.1, 0.975]
]);
const beltY = x => x > 1.1 ? Infinity : beltCurve(x);
const winY = x => beltY(x) + 0.02;
const WIN_X0 = -1.14, WIN_X1 = 1.0;          // side glass: from the rear door's back edge to the A-pillar
// lower door crease: from behind the front wheel, rising to the top of the rear arch
const creaseY = x => 0.5 + Math.min(1, Math.max(0, (0.86 - x) / 1.91)) * 0.21;

/* ---------- plan view & cross-section ---------- */
// plan-view taper of the nose and tail (fraction of full width), measured from above
const planTaper = lookup([
  [-1.795, 1], [-1.695, 1], [1.6, 1], [1.705, 0.985], [1.805, 0.958], [1.905, 0.928], [1.955, 0.895],
  [2.005, 0.81], [2.055, 0.7], [2.105, 0.595], [2.155, 0.49], [2.205, 0.34], [L, 0.12]
]);
// tail half-widths (m) measured from behind: at bumper height and at tail-light height
const tailLow = lookup([[-L, 0.12], [-2.225, 0.3], [-2.21, 0.38], [-2.19, 0.45], [-2.17, 0.53], [-2.14, 0.62], [-2.12, 0.665],
  [-2.09, 0.715], [-2.07, 0.75], [-2.04, 0.8], [-2.01, 0.85], [-1.95, 0.875], [-1.86, 0.882], [-1.75, 0.885]]);
const tailHigh = lookup([[-L, 0.02], [-2.16, 0.05], [-2.13, 0.25], [-2.09, 0.42], [-2.06, 0.5], [-2.02, 0.6], [-1.99, 0.65],
  [-1.95, 0.7], [-1.92, 0.76], [-1.88, 0.8], [-1.8, 0.85], [-1.7, 0.875], [-1.6, 0.885]]);
function planW(x, y = 0.6) {
  // fenders over the wheels are the widest; doors are slightly pulled in
  const haunch = Math.max(smooth(0.66, 0.96, x), smooth(-0.85, -1.15, x));
  const Wx = W * (1 - 0.014 * (1 - haunch));
  let w = Wx * planTaper(x);
  if (x < -1.6) { const f = smooth(0.74, 0.97, y); w = Math.min(w, tailLow(x) * (1 - f) + tailHigh(x) * f); }
  return w;
}
function halfW(x, y) {
  const b = bottomY(x), t = topY(x) - CROWN;
  const yb = Math.min(beltY(x), t);
  const P = planW(x, y);
  let w;
  if (y <= yb) {
    const s = (y - b) / Math.max(0.01, yb - b);
    w = P * (0.93 + 0.07 * Math.sin(Math.min(1, s * 1.6) * Math.PI / 2));
    // shoulder rolls in towards the window line
    const sh = Math.max(0, (y - (yb - 0.07)) / 0.07);
    w -= 0.012 * sh * sh;
    // concave lower door panel below the crease
    const fx = smooth(1.0, 0.75, x) * smooth(-1.2, -0.95, x);
    if (fx > 0) { const cy = creaseY(x); if (y < cy) w -= 0.02 * fx * Math.min(1, (cy - y) / 0.05) * (1 - 0.6 * smooth(cy - 0.12, b, y)); }
  } else {
    const u = (y - yb) / Math.max(0.01, t - yb);
    // tumblehome fades out where the glasshouse gets shallow (rear corners): no folds
    const tuck = (x < -1.7 ? 0.24 + 0.1 * Math.min(1, (-1.7 - x) / 0.4) : 0.24) * Math.min(1, (t - yb) / 0.12);
    w = (P - 0.012) * (1 - tuck * Math.pow(u, 1.15));   // continues from the rolled-in shoulder
  }
  const r = Math.min(0.1, (t - b) * 0.3);
  if (y > t - r) w = w - r + Math.sqrt(Math.max(0, r * r - (y - t + r) ** 2));
  return Math.max(0, w);
}
const topSurfaceY = (x, z) => { const t = topY(x), wT = Math.max(0.05, halfW(x, t - CROWN)); return t - CROWN * Math.min(1, (z / wT) ** 2); };

/* ---------- colours ---------- */
const C = {
  paint: new THREE.Color(0xf3f4f6),
  glass: new THREE.Color(0x07090d),
  trim: new THREE.Color(0x15181c),
  roof: new THREE.Color(0x0c0d10),
  under: new THREE.Color(0x111316),
  well: new THREE.Color(0x0a0b0d)
};
function paintAt(x, y, z, part, inWell) {
  if (inWell) return C.well;
  if (part === 'bottom') return C.under;
  const t = topY(x), belt = beltY(x);
  // two-tone: black roof, pillars and hatch glass; white body below the window line
  if (part === 'top') {
    if (x >= 1.16 && x < 1.23) return C.trim;                    // cowl panel under the wipers
    if (x < 1.16 && (x > -1.9 || (y > 0.99 && Math.abs(z) < 0.7))) return C.roof;   // windscreen, roof, hatch glass, black band
    return C.paint;
  }
  if (part === 'side') {
    if (x < -1.88 && y > 0.99 && z < 0.7) return C.roof;                          // black band across the tail (a patch draws its edge)
    if (y > belt && x < 1.08 && x > -2.1) return C.roof;
    if (y < bottomY(x) + 0.025 && x < 1.75 && x > -1.8) return C.trim;          // sill
  }
  if (part === 'cap' && x < 0 && y < 0.47) return C.trim;                        // rear diffuser (rest is a patch)
  if (part === 'cap' && x > 0) return C.trim;                                   // front lower intake
  return C.paint;
}

/* ---------- loft ---------- */
function buildShell() {
  const NB = 6, NS = 64, NT = 14;
  const xs = [];
  const N = 190;
  for (let i = 0; i <= N; i++) { const u = i / N; xs.push(-L + 2 * L * (0.5 - 0.5 * Math.cos(Math.PI * u))); }
  const ringAt = x => {
    const b = bottomY(x), t = topY(x), tS = t - CROWN;
    const half = [];
    const wB = halfW(x, b);
    for (let j = 0; j <= NB; j++) half.push({ y: b, z: wB * j / NB, part: 'bottom' });
    // below the window line, then a duplicated row exactly on it (crisp crease and paint edge), then the glasshouse
    const yb = Math.min(beltY(x), tS);
    const NS1 = 46, NS2 = NS - NS1;
    const crease = beltY(x) < tS;            // a real window line on this ring (not on the tail, where the top is lower)
    const cyOf = (y, c) => crease ? c : y;
    for (let k = 1; k <= NS1; k++) { const s = k / NS1; const y = b + (yb - b) * (0.85 * s + 0.15 * (1 - (1 - s) * (1 - s))); half.push({ y, z: halfW(x, Math.min(y, yb - 1e-4)), part: 'side', cy: cyOf(y, Math.min(y, yb - 0.01)) }); }
    half.push({ y: yb, z: halfW(x, yb + 1e-4), part: 'side', cy: cyOf(yb, yb + 0.01) });
    for (let k = 1; k < NS2; k++) { const y = yb + (tS - yb) * k / NS2; half.push({ y, z: halfW(x, y), part: 'side', cy: cyOf(y, y + 0.01) }); }
    const wT = halfW(x, tS);
    for (let j = 0; j <= NT; j++) { const z = wT * (1 - j / NT); half.push({ y: tS + CROWN * (1 - (z / Math.max(0.05, wT)) ** 2), z, part: 'top' }); }
    const ring = half.map(p => ({ x, ...p }));
    for (let j = half.length - 2; j >= 1; j--) ring.push({ x, y: half[j].y, z: -half[j].z, part: half[j].part, cy: half[j].cy });
    return ring;
  };
  const rings = xs.map(ringAt);
  // close the ends with shrinking rings that bow outwards: a rounded nose and tail
  const capRings = (ring, sign, bulge) => {
    const yc = ring.reduce((a, p) => a + p.y, 0) / ring.length;
    const out = [];
    const n = 14;
    for (let k = 1; k <= n; k++) {
      const s = Math.cos(k / n * Math.PI / 2);
      out.push(ring.map(p => ({ x: p.x + sign * bulge * (1 - s * s), y: yc + (p.y - yc) * s, z: p.z * s, part: 'cap' })));
    }
    return out;
  };
  const all = [...capRings(rings[0], -1, BULGE_R).reverse(), ...rings, ...capRings(rings[rings.length - 1], 1, BULGE_F)];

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
    const c = paintAt(p.x, p.cy ?? p.y, Math.abs(p.z), p.part, well && p.part === 'bottom');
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
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const side = (x, y, sd, off = 0.004) => V3(x, y, sd * (halfW(x, y) + off));
const tube = (pts, r, mat, seg = 8) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(24, pts.length * 6), r, seg), mat);
function xAtTopFront(y) { // nose: topY falls as x grows
  let lo = 1.6, hi = L;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (topY(m) > y) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
function rearX(y, z) { // rear face: topSurfaceY rises as x grows
  let lo = -L, hi = -1.95;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (topSurfaceY(m, z) > y) hi = m; else lo = m; }
  return (lo + hi) / 2;
}
const rearPt = (y, z, off = 0.005) => V3(rearX(y, z) - off, y, z);
// Casts rays at the body shell. Uses a small bounding-volume tree so each ray only tests
// nearby triangles: thousands of rays then take milliseconds instead of seconds.
function makeProjector(geo, keep) {
  const pos = geo.attributes.position, idx = geo.index.array, v = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b2 = idx[i + 1], c = idx[i + 2];
    if (!keep((pos.getX(a) + pos.getX(b2) + pos.getX(c)) / 3, (pos.getY(a) + pos.getY(b2) + pos.getY(c)) / 3)) continue;
    for (const k of [a, b2, c]) v.push(pos.getX(k), pos.getY(k), pos.getZ(k));
  }
  const T = new Float32Array(v), nT = T.length / 9;
  const cen = new Float32Array(nT * 3), order = new Uint32Array(nT);
  for (let t = 0; t < nT; t++) { order[t] = t; for (let k = 0; k < 3; k++) cen[t * 3 + k] = (T[t * 9 + k] + T[t * 9 + 3 + k] + T[t * 9 + 6 + k]) / 3; }
  const nodes = [];   // { lo:[3], hi:[3], s, e, l, r }
  const build = (s, e) => {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let q = s; q < e; q++) { const t = order[q]; for (let p = 0; p < 3; p++) for (let k = 0; k < 3; k++) { const x = T[t * 9 + p * 3 + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; } }
    const node = { lo, hi, s, e, l: -1, r: -1 }; const id = nodes.push(node) - 1;
    if (e - s > 8) {
      const ax = [0, 1, 2].reduce((m, k) => (hi[k] - lo[k] > hi[m] - lo[m] ? k : m), 0);
      const sub = Array.from(order.subarray(s, e)).sort((p, q) => cen[p * 3 + ax] - cen[q * 3 + ax]);
      order.set(sub, s);
      const mid = (s + e) >> 1;
      node.l = build(s, mid); node.r = build(mid, e);
    }
    return id;
  };
  if (nT) build(0, nT);
  const boxHit = (n, o, inv, tMax) => {
    let t0 = 0, t1 = tMax;
    for (let k = 0; k < 3; k++) {
      let a = (n.lo[k] - o[k]) * inv[k], b = (n.hi[k] - o[k]) * inv[k];
      if (a > b) { const s = a; a = b; b = s; }
      if (a > t0) t0 = a; if (b < t1) t1 = b;
      if (t0 > t1) return false;
    }
    return true;
  };
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), pv = new THREE.Vector3(), tv = new THREE.Vector3(), qv = new THREE.Vector3(), A = new THREE.Vector3();
  const triHit = (t, O, D) => {         // Möller–Trumbore, both faces
    A.fromArray(T, t * 9); e1.fromArray(T, t * 9 + 3).sub(A); e2.fromArray(T, t * 9 + 6).sub(A);
    pv.crossVectors(D, e2); const det = e1.dot(pv);
    if (Math.abs(det) < 1e-12) return Infinity;
    const id = 1 / det; tv.subVectors(O, A); const u = tv.dot(pv) * id; if (u < 0 || u > 1) return Infinity;
    qv.crossVectors(tv, e1); const w = D.dot(qv) * id; if (w < 0 || u + w > 1) return Infinity;
    const d = e2.dot(qv) * id; return d > 1e-9 ? d : Infinity;
  };
  let last = null;
  const hit = (origin, dir) => {
    const D = dir.clone().normalize(), o = [origin.x, origin.y, origin.z], inv = [1 / D.x, 1 / D.y, 1 / D.z];
    let best = Infinity, bestT = -1;
    const stack = nT ? [0] : [];
    while (stack.length) {
      const n = nodes[stack.pop()];
      if (!boxHit(n, o, inv, best)) continue;
      if (n.l < 0) { for (let q = n.s; q < n.e; q++) { const d = triHit(order[q], origin, D); if (d < best) { best = d; bestT = order[q]; } } }
      else stack.push(n.l, n.r);
    }
    if (bestT < 0) return last;
    A.fromArray(T, bestT * 9); e1.fromArray(T, bestT * 9 + 3).sub(A); e2.fromArray(T, bestT * 9 + 6).sub(A);
    const nrm = new THREE.Vector3().crossVectors(e1, e2).normalize(); if (nrm.dot(D) > 0) nrm.negate();
    return (last = { p: origin.clone().addScaledVector(D, best), n: nrm });
  };
  hit.dispose = () => {};
  return hit;
}
// a frame looking at the body along -d, centred on C; U points along 'hint'
function viewFrame(C, d, hint) {
  d = d.clone().normalize();
  let U = new THREE.Vector3(0, 1, 0).cross(d).normalize();
  if (U.dot(hint) < 0) U.negate();
  const Vv = d.clone().cross(U).normalize(); if (Vv.y < 0) Vv.negate();
  return (a, b) => ({ o: C.clone().addScaledVector(U, a).addScaledVector(Vv, b).addScaledVector(d, 2), d: d.clone().negate() });
}
function roundedBox(w, h, d, r, mat) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: Math.min(r, d / 3), bevelSize: Math.min(r, d / 3), bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, -d / 2);
  return new THREE.Mesh(g, mat);
}

export function buildLeafBody() {
  const group = new THREE.Group();
  const mats = [];
  const reg = (mat, xray, solid = 1) => { mat.userData.xray = xray; mat.userData.solid = solid; mats.push(mat); return mat; };

  const paintMat = reg(new THREE.MeshPhysicalMaterial({
    vertexColors: true, metalness: 0.12, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.14,
    side: THREE.DoubleSide, transparent: true, opacity: 0.16, depthWrite: false
  }), 0.16);
  const shell = new THREE.Mesh(buildShell(), paintMat);
  group.add(shell);

  const blackTrim = reg(new THREE.MeshStandardMaterial({ color: 0x050608, metalness: 0.0, roughness: 0.65, envMapIntensity: 0.25, side: THREE.DoubleSide }), 0.3);
  const gloss = reg(new THREE.MeshPhysicalMaterial({ color: 0x0a0d12, metalness: 0.3, roughness: 0.12, clearcoat: 1, envMapIntensity: 0.6, side: THREE.DoubleSide }), 0.3);
  const chrome = reg(new THREE.MeshStandardMaterial({ color: 0xeef1f4, metalness: 1, roughness: 0.1 }), 0.35);
  const lamp = reg(new THREE.MeshPhysicalMaterial({ color: 0xc9d2dc, metalness: 0.75, roughness: 0.12, clearcoat: 1, side: THREE.DoubleSide }), 0.4);
  const lampInner = reg(new THREE.MeshStandardMaterial({ color: 0x1b2430, metalness: 0.6, roughness: 0.3 }), 0.4);
  const drl = reg(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f0ff, emissiveIntensity: 2.2 }), 0.6);
  const tail = reg(new THREE.MeshPhysicalMaterial({ color: 0x8a0c0c, emissive: 0x5a0000, emissiveIntensity: 0.7, metalness: 0.2, roughness: 0.1, clearcoat: 1, side: THREE.DoubleSide }), 0.45);
  const tailGlow = reg(new THREE.MeshStandardMaterial({ color: 0xff4040, emissive: 0xff1a1a, emissiveIntensity: 1.8 }), 0.6);
  const amber = reg(new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xff8c00, emissiveIntensity: 0.8 }), 0.5);
  const plateMat = reg(new THREE.MeshStandardMaterial({ color: 0xf4c20d, roughness: 0.45 }), 0.4);
  const bodyPaint = reg(new THREE.MeshPhysicalMaterial({ color: 0xf3f4f6, metalness: 0.12, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide }), 0.1);
  const seam = reg(new THREE.MeshBasicMaterial({ color: 0x3f4650 }), 0.2);
  const glassMat = reg(new THREE.MeshPhysicalMaterial({ color: 0x1c2531, metalness: 0.1, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.75, side: THREE.DoubleSide }), 0.28);

  /* ---- glass: windscreen, side windows, hatch ---- */
  const topPanel = (x0, x1, inset) => patch(36, 18, (u, v) => {
    const x = x0 + (x1 - x0) * u;
    const wT = halfW(x, topY(x) - CROWN) - inset;
    const z = (v * 2 - 1) * wT;
    return V3(x, topSurfaceY(x, z) + 0.006, z);
  }, glassMat);
  group.add(topPanel(0.37, 1.15, 0.035));      // windscreen
  group.add(topPanel(-2.16, -1.73, 0.03));     // hatch glass (the black band below it is paint)
  for (const sd of [1, -1]) {
    group.add(patch(90, 10, (u, v) => {
      const x = WIN_X0 + u * (WIN_X1 - WIN_X0);
      const y0 = winY(x), y1 = Math.max(y0, topY(x) - CROWN - 0.06);
      return side(x, y0 + (y1 - y0) * v, sd, 0.006);
    }, glassMat));
    group.add(patch(2, 8, (u, v) => {           // black B-pillar
      const x = -0.385 + u * 0.085;
      const y0 = winY(x), y1 = topY(x) - CROWN - 0.04;
      return side(x, y0 + (y1 - y0) * v, sd, 0.01);
    }, blackTrim));
    // black window surround along the bottom of the side glass
    const belt = []; for (let i = 0; i <= 50; i++) { const x = WIN_X0 + i / 50 * (WIN_X1 - WIN_X0); belt.push(side(x, beltY(x) + 0.01, sd, 0.008)); }
    group.add(tube(belt, 0.009, blackTrim, 6));
  }

  const proj = makeProjector(shell.geometry, (x) => x > 1.45 || x < -1.45);
  // patch projected onto the body: fn(u, v) -> { o, d } ray; off = lift along the surface normal
  const projPatch = (nu, nv, fn, off, mat) => patch(nu, nv, (u, v) => { const r = fn(u, v); const h = proj(r.o, r.d); return h.p.clone().addScaledVector(h.n, off); }, mat);
  const projPts = (n, fn, off) => { const out = []; for (let i = 0; i <= n; i++) { const r = fn(i / n); const h = proj(r.o, r.d); out.push(h.p.clone().addScaledVector(h.n, off)); } return out; };
  const fromFront = (y, z) => ({ o: V3(3, y, z), d: V3(-1, 0, 0) });
  const fromRear = (y, z) => ({ o: V3(-3, y, z), d: V3(1, 0, 0) });
  const fromSide = (x, y, sd) => ({ o: V3(x, y, sd * 2), d: V3(0, 0, -sd) });
  const badge = (ray, r, off) => {          // Nissan roundel + bar, facing out of the surface
    const h = proj(ray.o, ray.d);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.15, 10, 36), chrome);
    ring.position.copy(h.p).addScaledVector(h.n, off); ring.lookAt(ring.position.clone().add(h.n)); group.add(ring);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(r * 2.7, r * 0.38, 0.008), chrome);
    bar.position.copy(ring.position); bar.lookAt(bar.position.clone().add(h.n)); group.add(bar);
  };

  /* ---- headlights: rise from the grille corners up to the bonnet line, then run back along the fender ---- */
  const lampSpec = sd => ({
    guide: new THREE.CatmullRomCurve3([V3(2.25, 0.752, sd * 0.455), V3(2.18, 0.79, sd * 0.66), V3(2.08, 0.845, sd * 0.8), V3(1.93, 0.866, sd * 0.87), V3(1.77, 0.873, sd * 0.885), V3(1.6, 0.882, sd * 0.89)]),
    dirAt: u => { const k = smooth(0.15, 0.6, u); return V3(1 - 0.85 * k, 0.1, sd * (0.15 + 0.85 * k)).normalize(); },
    hAt: u => 0.066 + 0.03 * Math.sin(Math.PI * Math.min(1, u / 0.6)) - 0.06 * smooth(0.6, 1, u)
  });
  const smoked = reg(new THREE.MeshPhysicalMaterial({ color: 0x18202b, metalness: 0.4, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.9, side: THREE.DoubleSide }), 0.4);
  for (const sd of [1, -1]) {
    const { guide, dirAt, hAt } = lampSpec(sd);
    const at = (u, v) => { const q = guide.getPoint(u); q.y -= 0.006 + hAt(u) * v; const d = dirAt(u); return { o: q.clone().addScaledVector(d, 1.5), d: d.negate() }; };
    group.add(projPatch(56, 10, at, 0.006, smoked));
    group.add(projPatch(40, 4, (u, v) => at(0.08 + u * 0.5, 0.25 + 0.3 * v), 0.009, chrome));          // reflector
    const outline = [...projPts(44, t => at(t, 0), 0.008), ...projPts(44, t => at(1 - t, 1), 0.008)];
    outline.push(outline[0].clone());
    group.add(tube(outline, 0.004, blackTrim, 5));
    const led = [...projPts(6, t => at(0.02, 0.2 + 0.65 * t), 0.012), ...projPts(34, t => at(0.02 + t * 0.86, 0.85), 0.012)];
    group.add(tube(led, 0.006, drl, 6));     // LED signature: up the inner end, then along the bottom
    for (const [u, r] of [[0.14, 0.022], [0.3, 0.02]]) {
      const h = proj(at(u, 0.45).o, at(u, 0.45).d);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), lampInner);
      lens.position.copy(h.p).addScaledVector(h.n, 0.004); group.add(lens);
    }
  }

  /* ---- V-motion grille: a trapezoid between the headlights inside a chrome V ---- */
  const gB = 0.53, gC = 0.71, gT = 0.728, gHW = 0.44, gBW = 0.24;
  const gTop = z => gT - 0.01 * (z / gHW) ** 2;
  const gHalf = y => y >= gC ? gHW : gBW + (gHW - gBW) * (y - gB) / (gC - gB);
  const grilleMat = reg(new THREE.MeshPhysicalMaterial({ color: 0x141c2a, metalness: 0.6, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.2, envMapIntensity: 0.7, side: THREE.DoubleSide }), 0.3);
  group.add(projPatch(36, 20, (u, v) => { const y = gB + v * (gT - gB); const z = (u * 2 - 1) * gHalf(y); return fromFront(Math.min(y, gTop(z)), z); }, 0.006, grilleMat));
  const facet = reg(new THREE.MeshStandardMaterial({ color: 0x23324a, metalness: 0.7, roughness: 0.25 }), 0.3);
  const facets = [];
  for (let y = gB + 0.02; y < gT - 0.015; y += 0.024) for (let z = -gHalf(y) + 0.03; z < gHalf(y) - 0.02; z += 0.032) {
    const h = proj(V3(3, y, z + ((Math.round(y / 0.024) % 2) ? 0.016 : 0)), V3(-1, 0, 0));
    const f = new THREE.Object3D();
    f.position.copy(h.p).addScaledVector(h.n, 0.009); f.lookAt(f.position.clone().add(h.n)); f.updateMatrix(); facets.push(f.matrix.clone());
  }
  { const im = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0085, 6), facet, facets.length); facets.forEach((m, k) => im.setMatrixAt(k, m)); im.computeBoundingSphere(); group.add(im); }
  {                                          // chrome V: under each headlight, down the grille sides, across the bottom
    const onSurf = r => { const h = proj(r.o, r.d); return h.p.clone().addScaledVector(h.n, 0.012); };
    const arm = sd => { const s = lampSpec(sd), out = []; for (let i = 8; i >= 1; i--) { const u = i / 8 * 0.3; const q = s.guide.getPoint(u); q.y -= 0.006 + s.hAt(u) + 0.016; const d = s.dirAt(u); out.push(onSurf({ o: q.clone().addScaledVector(d, 1.5), d: d.negate() })); } return out; };
    const edge = sd => { const out = []; for (let i = 0; i <= 12; i++) { const y = gC - i / 12 * (gC - gB); out.push(onSurf(fromFront(y, sd * (gHalf(y) + 0.012)))); } return out; };
    const bottom = []; for (let i = 1; i < 12; i++) bottom.push(onSurf(fromFront(gB - 0.012, -gBW + i / 12 * 2 * gBW)));
    const pts = [...arm(-1), ...edge(-1), ...bottom, ...edge(1).reverse(), ...arm(1).reverse()];
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 260, 0.011, 8), chrome));
  }
  badge(fromFront(0.635, 0), 0.05, 0.016);

  /* ---- lower front: black intake, fog lights, plate ---- */
  group.add(projPatch(30, 8, (u, v) => { const y = 0.36 + v * 0.17; const hw = 0.23 + (0.53 - y) * 0.95; return fromFront(y, (u * 2 - 1) * hw); }, 0.004, blackTrim));
  group.add(projPatch(30, 2, (u, v) => fromFront(0.295 + v * 0.035, (u * 2 - 1) * 0.47), 0.004, blackTrim));   // lower lip
  for (const sd of [1, -1]) {
    const dir = V3(0.75, 0, sd * 0.66).normalize();
    const ray = (y, z) => ({ o: V3(2.1, y, z).addScaledVector(dir, 1.5), d: dir.clone().negate() });
    group.add(projPatch(14, 4, (u, v) => ray(0.32 + v * 0.09, sd * (0.6 + u * 0.2)), 0.006, blackTrim));
    group.add(projPatch(10, 2, (u, v) => ray(0.35 + v * 0.03, sd * (0.66 + u * 0.12)), 0.01, drl));
  }
  {
    const h = proj(V3(3, 0.455, 0), V3(-1, 0, 0));
    const n = V3(h.n.x, h.n.y, 0).normalize();
    const fp = roundedBox(0.52, 0.11, 0.012, 0.01, plateMat);
    fp.position.copy(h.p).addScaledVector(n, 0.014); fp.lookAt(fp.position.clone().add(n)); group.add(fp);
  }

  /* ---- tail lights: a boomerang. A red blade along the shoulder, thickening towards the back,
     wraps the corner into a short wedge on the tail; a thin red line climbs beside the hatch glass;
     a clear reversing strip sits underneath. All inside a smoked housing. ---- */
  const redLens = reg(new THREE.MeshPhysicalMaterial({ color: 0xa3121a, emissive: 0x4a0006, emissiveIntensity: 0.6, metalness: 0.1, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide }), 0.45);
  const clearLens = reg(new THREE.MeshPhysicalMaterial({ color: 0xd9dde2, metalness: 0.7, roughness: 0.15, clearcoat: 1, side: THREE.DoubleSide }), 0.4);
  for (const sd of [1, -1]) {
    // s runs along the lamp: 0 = pointed front tip on the side, 1 = inner end on the tail
    const SX0 = -1.53, SX1 = -1.86, RZ1 = 0.8, RZ0 = 0.655, kS = 0.58, kC = 0.7;
    const sideP = proj(V3(SX1, 1.06, sd * 2), V3(0, 0, -sd)).p, rearP = proj(V3(-3, 1.06, sd * RZ1), V3(1, 0, 0)).p;
    const ray = (s, y) => {
      if (s <= kS) { const x = SX0 + (SX1 - SX0) * s / kS; return fromSide(x, y, sd); }
      if (s >= kC) { const z = RZ1 + (RZ0 - RZ1) * (s - kC) / (1 - kC); return fromRear(y, sd * z); }
      const t = (s - kS) / (kC - kS), q = sideP.clone().lerp(rearP, t); q.y = y;
      const d = V3(-1, 0, sd * 1.2).normalize(); return { o: q.clone().addScaledVector(d, 1), d: d.negate() };
    };
    const bot = s => 1.03 + 0.006 * smooth(0, kS, s) + 0.012 * smooth(0.75, 1, s);
    const topS = lookup([[0, 1.034], [0.1, 1.05], [0.28, 1.066], [0.45, 1.084], [kS, 1.1], [kC, 1.1], [0.9, 1.1], [1, 1.064]]);
    const hBot = s => Math.min(bot(s) - 0.014, 0.976 + 0.05 * (1 - smooth(kS - 0.12, kS - 0.02, s)));
    group.add(projPatch(64, 8, (u, v) => ray(u, hBot(u) + (topS(u) + 0.012 - hBot(u)) * v), 0.004, smoked));   // housing
    group.add(projPatch(64, 6, (u, v) => ray(u, bot(u) + (topS(u) - bot(u)) * v), 0.008, redLens));
    // the blade climbing beside the hatch glass: wide where it leaves the wedge, a sliver at the top
    const outer = lookup([[1.09, 0.81], [1.1, 0.8], [1.12, 0.76], [1.14, 0.74], [1.18, 0.725], [1.21, 0.716], [1.245, 0.695]]);
    group.add(projPatch(8, 18, (u, v) => { const y = 1.088 + 0.157 * v; return fromRear(y, sd * (0.684 + (outer(y) - 0.684) * u)); }, 0.004, smoked));
    group.add(projPatch(8, 18, (u, v) => { const y = 1.09 + 0.15 * v; return fromRear(y, sd * (0.689 + (outer(y) - 0.006 - 0.689) * u)); }, 0.008, redLens));
    // clear reversing strip under the back of the lamp, round the corner onto the tail
    group.add(projPatch(30, 3, (u, v) => ray(kS - 0.02 + (0.93 - kS + 0.02) * u, 0.986 + 0.042 * v), 0.006, clearLens));
    // thin chrome strip running inwards from the lamp along the black band
    group.add(projPatch(16, 1, (u, v) => fromRear(1.05 + 0.012 * v, sd * (0.38 + 0.26 * u)), 0.006, chrome));
    // red reflector low on the bumper corner
    group.add(projPatch(8, 2, (u, v) => fromRear(0.64 + v * 0.025, sd * (0.6 + u * 0.2)), 0.005, tail));
  }

  // gloss-black band across the tail between the lamps
  group.add(projPatch(48, 10, (u, v) => fromRear(0.965 + 0.15 * v, (u * 2 - 1) * 0.69), 0.003, gloss));

  /* ---- rear: badge in the black band, plate recess, diffuser ---- */
  badge(fromRear(1.05, 0), 0.045, 0.012);
  {
    const h = proj(V3(-3, 0.845, 0), V3(1, 0, 0));
    const n = V3(h.n.x, h.n.y, 0).normalize();
    for (const [m, off] of [[roundedBox(0.52, 0.11, 0.012, 0.01, plateMat), 0.01]]) {
      m.position.copy(h.p).addScaledVector(n, off); m.lookAt(m.position.clone().add(n)); group.add(m);
    }
  }
  group.add(projPatch(30, 8, (u, v) => { const y = 0.24 + v * 0.235; const hw = 0.55 + (0.475 - y) * 0.75; return fromRear(y, (u * 2 - 1) * hw); }, 0.004, blackTrim));
  group.add(tube(projPts(30, t => fromRear(0.478, (t * 2 - 1) * 0.5), 0.008), 0.005, reg(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x0b2a80, emissiveIntensity: 0.4, metalness: 0.5, roughness: 0.3 }), 0.4), 6));

  /* ---- black roof spoiler with side fins and third brake light ---- */
  const sp0 = -1.55, sp1 = -1.77;
  const spTop = x => topY(sp0) + 0.012 - (sp0 - x) * 0.12;
  const spBot = x => spTop(sp1) - 0.05 + (x - sp1) * 0.6;
  const spW = halfW(sp0, topY(sp0) - CROWN) - 0.01;
  const spC = z => CROWN * 0.7 * (z / spW) ** 2;
  group.add(patch(10, 24, (u, v) => { const x = sp0 - u * (sp0 - sp1); const z = (v * 2 - 1) * spW; return V3(x, spTop(x) - spC(z), z); }, gloss));
  group.add(patch(10, 24, (u, v) => { const x = -1.68 - u * (-1.68 - sp1); const z = (v * 2 - 1) * spW; return V3(x, Math.min(spTop(x) - 0.03, spBot(x)) - spC(z), z); }, blackTrim));
  group.add(patch(2, 24, (u, v) => { const z = (v * 2 - 1) * spW; return V3(sp1, spTop(sp1) - 0.05 * u - spC(z), z); }, gloss));
  for (const sd of [1, -1]) group.add(patch(10, 2, (u, v) => { const x = sp0 - u * (sp0 - sp1); const yb = Math.min(spTop(x) - 0.03, spBot(x)); return V3(x, yb + (spTop(x) - yb) * v - spC(spW), sd * spW); }, gloss));
  const stop = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.012, 0.36), tailGlow);
  stop.position.set(sp1 - 0.004, spTop(sp1) - 0.02, 0); group.add(stop);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.3, 8), blackTrim);
  ant.position.set(-1.42, topY(-1.3) + 0.1, 0); ant.rotation.z = 0.95; group.add(ant);

  /* ---- dark wheel wells ---- */
  for (const xc of ARCHES) for (const sd of [1, -1]) {
    const liner = new THREE.Mesh(new THREE.CylinderGeometry(ARCH_R - 0.004, ARCH_R - 0.004, 0.3, 36, 1, true, -Math.PI / 2, Math.PI), blackTrim);
    liner.rotation.x = -Math.PI / 2; liner.position.set(xc, WHEEL_Y, sd * (W - 0.15)); group.add(liner);
    const wall = new THREE.Mesh(new THREE.CircleGeometry(ARCH_R, 36, 0, Math.PI), blackTrim);
    wall.position.set(xc, WHEEL_Y, sd * (W - 0.3)); group.add(wall);
  }

  /* ---- door mirrors (black, on the front doors) ---- */
  for (const sd of [1, -1]) {
    const m = new THREE.Group();
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2), gloss);
    cap.rotation.z = Math.PI / 2; cap.scale.set(0.62, 0.95, 1.15);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.1, 28), gloss);
    glass.rotation.y = -Math.PI / 2; glass.scale.set(1.15, 0.62, 1); glass.position.x = -0.002;
    const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.012, 0.09), amber);
    blinker.position.set(0.05, -0.045, sd * 0.05);
    const base = roundedBox(0.12, 0.05, 0.1, 0.015, blackTrim);
    base.rotation.y = Math.PI / 2; base.position.set(0.0, -0.045, -sd * 0.1);
    m.add(cap, glass, blinker, base);
    m.scale.setScalar(1.25);
    m.position.set(0.66, 1.08, sd * (W + 0.09));
    group.add(m);
  }

  /* ---- seams, shut lines, handles, wipers ---- */
  const seamLine = pts => group.add(tube(pts, 0.003, seam, 5));
  for (const sd of [1, -1]) {
    const v = (x0, x1, y0, y1) => { const p = []; for (let i = 0; i <= 12; i++) { const t = i / 12; p.push(side(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, sd, 0.003)); } return p; };
    seamLine(v(0.855, 0.865, 0.24, beltY(0.86) - 0.004));       // front door, front edge
    seamLine(v(-0.335, -0.345, 0.24, beltY(-0.34) - 0.004));    // front / rear door
    const r = [];                                                // rear door, curving round the arch
    for (let i = 0; i <= 16; i++) { const t = i / 16; const x = WIN_X0 - 0.1 * Math.sin(t * Math.PI / 2); const y = beltY(WIN_X0) - 0.004 - t * (beltY(WIN_X0) - 0.73); r.push(side(x, y, sd, 0.003)); }
    seamLine(r);
    const hl = []; for (let i = 0; i <= 20; i++) { const x = 1.23 + i / 20 * 0.37; hl.push(side(x, topY(x) - CROWN - 0.022, sd, 0.003)); }
    seamLine(hl);
    for (const hx of [-0.135, -1.03]) {
      const handle = roundedBox(0.16, 0.026, 0.02, 0.008, bodyPaint);
      handle.position.copy(side(hx, 0.92, sd, 0.006)); group.add(handle);
    }
  }
  seamLine(projPts(30, t => fromRear(0.765, (t * 2 - 1) * 0.7), 0.003));   // hatch / bumper shut line
  for (const z0 of [-0.6, 0.02]) {
    const wp = [[1.2, 0], [1.1, 0.28], [0.99, 0.52]].map(([x, dz]) => V3(x, topY(x) - CROWN + 0.02, z0 + dz));
    group.add(tube(wp, 0.006, blackTrim, 5));
  }

  proj.dispose();
  group.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return { group, mats, shell };
}
