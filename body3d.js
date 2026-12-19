/* Sculpted body shell modelled on the 2nd-gen (ZE1) Leaf hatchback.
   Lofted from cross-sections along the car and painted per vertex (paint, glass, trim),
   then dressed with surface-following details: V-motion grille, boomerang lamps,
   door mirrors, roof spoiler, seams. Axes: +x front, +y up, +z right. Units: metres. */
import * as THREE from 'three';

const L = 2.245;                 // half length (4.49 m)
const W = 0.895;                 // half width (1.79 m)
const ARCHES = [1.35, -1.35];    // wheel centres (2.70 m wheelbase)
const WHEEL_Y = 0.323, ARCH_R = 0.39;
const CROWN = 0.025;
const BULGE_F = 0.025, BULGE_R = 0.04;   // how much the nose / tail faces bow outwards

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
const topY = lookup([
  [-L, 0.56], [-2.238, 0.70], [-2.215, 0.85], [-2.185, 0.98], [-2.15, 1.06], [-2.06, 1.18], [-1.95, 1.32],
  [-1.86, 1.40], [-1.72, 1.445], [-1.4, 1.49], [-0.9, 1.522], [-0.15, 1.545], [0.08, 1.50], [0.38, 1.36], [0.75, 1.15],
  [1.05, 0.985], [1.6, 0.89], [1.9, 0.835], [2.05, 0.795], [2.15, 0.745], [2.205, 0.68], [2.232, 0.58], [2.243, 0.47], [L, 0.40]
]);
function bottomY(x) {   // bumpers sit higher than the sills
  return 0.17 + 0.1 * smooth(1.76, 1.95, x) + 0.13 * smooth(-1.74, -1.86, x) + 0.02 * smooth(2.1, L, x);
}
// window line rises towards the rear ("floating roof")
// window line rises gently, then kicks up behind the rear doors
const beltY = x => x > 1.05 ? Infinity : 0.985 + (1.05 - x) * 0.03 + 0.055 * smooth(-1.3, -1.85, x);
const winY = x => beltY(x) + 0.13 * smooth(-1.2, -1.78, x);   // rear side window kicks up further
// lower door crease: from behind the front wheel, rising to the top of the rear arch
const creaseY = x => 0.5 + Math.min(1, Math.max(0, (0.95 - x) / 1.9)) * 0.21;

/* ---------- plan view & cross-section ---------- */
function planW(x) {
  // fenders over the wheels are the widest; doors are slightly pulled in
  const haunch = Math.max(smooth(0.75, 1.05, x), smooth(-0.75, -1.05, x));
  const Wx = W * (1 - 0.014 * (1 - haunch));
  if (x > 1.75) { const t = Math.min(1, (x - 1.75) / 0.62); return Wx * Math.pow(Math.max(0, 1 - Math.pow(t, 3)), 1 / 3); }
  if (x < -1.98) { const t = Math.min(1, (-1.98 - x) / 0.36); return Wx * Math.pow(Math.max(0, 1 - Math.pow(t, 3)), 1 / 3); }
  return Wx;
}
function halfW(x, y) {
  const b = bottomY(x), t = topY(x) - CROWN;
  const yb = Math.min(beltY(x), t);
  const P = planW(x);
  let w;
  if (y <= yb) {
    const s = (y - b) / Math.max(0.01, yb - b);
    w = P * (0.93 + 0.07 * Math.sin(Math.min(1, s * 1.6) * Math.PI / 2));
    // shoulder rolls in towards the window line
    const sh = Math.max(0, (y - (yb - 0.07)) / 0.07);
    w -= 0.012 * sh * sh;
    // concave lower door panel below the crease
    const fx = smooth(1.1, 0.85, x) * smooth(-1.1, -0.85, x);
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
    if (x >= 1.0 && x < 1.075) return C.trim;                    // cowl panel under the wipers
    if (x > 2.2 && y < 0.425) return C.trim;                     // front lower intake
    if (x < 1.0 && x > -2.1) return C.roof;                      // windscreen, roof, hatch glass
    return C.paint;
  }
  if (part === 'side') {
    if (y > belt && x < 1.08 && x > -2.1) return C.roof;
    if (y < bottomY(x) + 0.045 && x < 1.75 && x > -1.98) return C.trim;          // sill
    if (x < -1.72 && y < 0.36) return C.trim;                                     // rear bumper corner
  }
  if (part === 'cap' && x < 0 && y < 0.4) return C.trim;                        // rear diffuser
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
    for (let k = 1; k <= NS1; k++) { const s = k / NS1; const y = b + (yb - b) * (0.85 * s + 0.15 * (1 - (1 - s) * (1 - s))); half.push({ y, z: halfW(x, Math.min(y, yb - 1e-4)), part: 'side', cy: Math.min(y, yb - 0.01) }); }
    half.push({ y: yb, z: halfW(x, yb + 1e-4), part: 'side', cy: yb + 0.01 });
    for (let k = 1; k < NS2; k++) { const y = yb + (tS - yb) * k / NS2; half.push({ y, z: halfW(x, y), part: 'side', cy: y + 0.01 }); }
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
function makeProjector(geo, keep) {
  const pos = geo.attributes.position, idx = geo.index.array, out = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b2 = idx[i + 1], c = idx[i + 2];
    if (!keep((pos.getX(a) + pos.getX(b2) + pos.getX(c)) / 3, (pos.getY(a) + pos.getY(b2) + pos.getY(c)) / 3)) continue;
    for (const k of [a, b2, c]) out.push(pos.getX(k), pos.getY(k), pos.getZ(k));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const rc = new THREE.Raycaster();
  let last = null;
  const hit = (origin, dir) => {
    rc.set(origin, dir);
    const h = rc.intersectObject(m, false)[0];
    if (!h) return last;
    const n = h.face.normal.clone(); if (n.dot(dir) > 0) n.negate();
    return (last = { p: h.point.clone(), n });
  };
  hit.dispose = () => g.dispose();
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
    vertexColors: true, metalness: 0.12, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05,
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
  group.add(topPanel(0.1, 0.99, 0.035));       // windscreen
  group.add(topPanel(-2.16, -1.87, 0.03));     // hatch glass
  for (const sd of [1, -1]) {
    group.add(patch(80, 10, (u, v) => {
      const x = -1.8 + u * (1.0 + 1.8);
      const y0 = winY(x) + 0.02, y1 = Math.max(y0, topY(x) - CROWN - 0.05);
      return side(x, y0 + (y1 - y0) * v, sd, 0.006);
    }, glassMat));
    group.add(patch(2, 8, (u, v) => {           // pillar between rear door and quarter glass
      const x = -1.44 + u * 0.035;
      const y0 = winY(x) + 0.02, y1 = topY(x) - CROWN - 0.04;
      return side(x, y0 + (y1 - y0) * v, sd, 0.01);
    }, blackTrim));
    group.add(patch(2, 8, (u, v) => {           // black B-pillar
      const x = -0.18 + u * 0.1;
      const y0 = beltY(x) + 0.02, y1 = topY(x) - CROWN - 0.04;
      return side(x, y0 + (y1 - y0) * v, sd, 0.01);
    }, blackTrim));
    // chrome-free black window surround along the belt
    const belt = []; for (let i = 0; i <= 60; i++) { const x = -2.0 + i / 60 * 3.0; belt.push(side(x, beltY(x) + 0.012, sd, 0.008)); }
    group.add(tube(belt, 0.01, blackTrim, 6));
  }

  const proj = makeProjector(shell.geometry, (x) => x > 1.5 || x < -1.6);
  // patch projected onto the body: fn(u, v) -> { o, d } ray; off = lift along the surface normal
  const projPatch = (nu, nv, fn, off, mat) => patch(nu, nv, (u, v) => { const r = fn(u, v); const h = proj(r.o, r.d); return h.p.clone().addScaledVector(h.n, off); }, mat);
  const projPts = (n, fn, off) => { const out = []; for (let i = 0; i <= n; i++) { const r = fn(i / n); const h = proj(r.o, r.d); out.push(h.p.clone().addScaledVector(h.n, off)); } return out; };
  const fromFront = (y, z) => ({ o: V3(3, y, z), d: V3(-1, 0, 0) });

  const lampSpec = sd => ({
    guide: new THREE.CatmullRomCurve3([V3(2.3, 0.752, sd * 0.47), V3(2.2, 0.76, sd * 0.62), V3(2.02, 0.79, sd * 0.76), V3(1.86, 0.83, sd * 0.84), V3(1.72, 0.865, sd * 0.87)]),
    dirAt: u => V3(1 - 0.8 * u, 0.12, sd * (0.15 + 0.95 * u)).normalize(),
    hAt: u => 0.075 + 0.03 * Math.sin(Math.min(1, u / 0.35) * Math.PI / 2) - 0.09 * smooth(0.3, 1, u)
  });
  /* ---- V-motion grille: wide at the top, narrowing to a V, inside a chrome V ---- */
  const gB = 0.47, gC = 0.665, gT = 0.745, gHW = 0.46;
  const gTop = z => gT - 0.03 * (z / gHW) ** 2;
  const gHalf = y => y >= gC ? gHW : 0.03 + (gHW - 0.03) * Math.pow((y - gB) / (gC - gB), 1.1);
  const grilleMat = reg(new THREE.MeshPhysicalMaterial({ color: 0x141c2a, metalness: 0.6, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.2, envMapIntensity: 0.7, side: THREE.DoubleSide }), 0.3);
  group.add(projPatch(36, 26, (u, v) => { const y = gB + v * (gT - gB); const z = (u * 2 - 1) * gHalf(y); return fromFront(Math.min(y, gTop(z)), z); }, 0.006, grilleMat));
  // subtle 3D pattern: rows of small dark-blue facets
  const facet = reg(new THREE.MeshStandardMaterial({ color: 0x23324a, metalness: 0.7, roughness: 0.25 }), 0.3);
  const facets = [];
  for (let y = gB + 0.03; y < gT - 0.02; y += 0.026) for (let z = -gHalf(y) + 0.03; z < gHalf(y) - 0.02; z += 0.034) {
    if (y > gTop(z) - 0.02) continue;
    const h = proj(V3(3, y, z + ((Math.round(y / 0.026) % 2) ? 0.017 : 0)), V3(-1, 0, 0));
    const f = new THREE.Object3D();
    f.position.copy(h.p).addScaledVector(h.n, 0.009); f.lookAt(f.position.clone().add(h.n)); f.updateMatrix(); facets.push(f.matrix.clone());
  }
  { const im = new THREE.InstancedMesh(new THREE.CircleGeometry(0.009, 6), facet, facets.length); facets.forEach((m, k) => im.setMatrixAt(k, m)); im.computeBoundingSphere(); group.add(im); }
  {                                          // chrome V: one strip under each headlight, down the grille edges to the point
    const arm = sd => { const s = lampSpec(sd), out = []; for (let i = 10; i >= 1; i--) { const u = i / 10 * 0.32; const q = s.guide.getPoint(u); q.y -= 0.012 + s.hAt(u) + 0.016; const d = s.dirAt(u); const h = proj(q.clone().addScaledVector(d, 1.5), d.clone().negate()); out.push(h.p.clone().addScaledVector(h.n, 0.012)); } return out; };
    const edge = sd => { const out = []; for (let i = 0; i <= 18; i++) { const y = gC - 0.004 - i / 18 * (gC - gB + 0.012); const r = fromFront(y, sd * (gHalf(Math.max(gB, y)) + 0.01)); const h = proj(r.o, r.d); out.push(h.p.clone().addScaledVector(h.n, 0.012)); } return out; };
    const pts = [...arm(-1), ...edge(-1), ...edge(1).reverse(), ...arm(1).reverse()];
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 240, 0.012, 8), chrome));
  }
  {
    const h = proj(V3(3, 0.695, 0), V3(-1, 0, 0));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 10, 36), chrome);
    ring.position.copy(h.p).addScaledVector(h.n, 0.014); ring.lookAt(ring.position.clone().add(h.n)); group.add(ring);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.008), chrome);
    bar.position.copy(ring.position); bar.lookAt(bar.position.clone().add(h.n)); group.add(bar);
  }

  /* ---- headlights: from the grille corner, sweeping up and back along the bonnet line ---- */
  const smoked = reg(new THREE.MeshPhysicalMaterial({ color: 0x18202b, metalness: 0.4, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.9, side: THREE.DoubleSide }), 0.4);
  for (const sd of [1, -1]) {
    const { guide, dirAt, hAt } = lampSpec(sd);
    const at = (u, v) => { const q = guide.getPoint(u); q.y -= 0.012 + hAt(u) * v; const d = dirAt(u); return { o: q.clone().addScaledVector(d, 1.5), d: d.negate() }; };
    group.add(projPatch(48, 10, at, 0.006, smoked));
    group.add(projPatch(36, 4, (u, v) => at(0.06 + u * 0.5, 0.25 + 0.3 * v), 0.009, chrome));          // reflector
    const outline = [...projPts(40, t => at(t, 0), 0.008), ...projPts(40, t => at(1 - t, 1), 0.008)];
    outline.push(outline[0].clone());
    group.add(tube(outline, 0.004, blackTrim, 5));
    // LED signature: up the inner end, then along the bottom
    const led = [...projPts(6, t => at(0.025, 0.2 + 0.65 * t), 0.012), ...projPts(30, t => at(0.025 + t * 0.85, 0.85), 0.012)];
    group.add(tube(led, 0.0065, drl, 6));
    for (const [u, r] of [[0.13, 0.026], [0.3, 0.022]]) {
      const h = proj(at(u, 0.42).o, at(u, 0.42).d);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), lampInner);
      lens.position.copy(h.p).addScaledVector(h.n, 0.004); group.add(lens);
    }
  }

  /* ---- fog lights in black housings at the bumper corners ---- */
  for (const sd of [1, -1]) {
    const dir = V3(0.75, 0, sd * 0.66).normalize();
    const ray = (y, z) => ({ o: V3(2.1, y, z).addScaledVector(dir, 1.5), d: dir.clone().negate() });
    group.add(projPatch(14, 4, (u, v) => ray(0.335 + v * 0.075, sd * (0.5 + u * 0.24)), 0.007, blackTrim));
    group.add(projPatch(10, 2, (u, v) => ray(0.36 + v * 0.025, sd * (0.55 + u * 0.15)), 0.011, drl));
  }
  {
    const h = proj(V3(3, 0.385, 0), V3(-1, 0, 0));
    const n = V3(h.n.x, h.n.y, 0).normalize();
    const fp = roundedBox(0.52, 0.11, 0.012, 0.01, plateMat);
    fp.position.copy(h.p).addScaledVector(n, 0.014); fp.lookAt(fp.position.clone().add(n)); group.add(fp);
  }

  const rearYTop = topSurfaceY(-2.1, 0) + 0.004;
  /* ---- tail lights: boomerangs along the shoulder, wrapping onto the hatch ---- */
  for (const sd of [1, -1]) {
    // side limb
    const XS0 = -1.5, XS1 = -2.135;
    const yT = x => Math.min(1.06 - 0.025 * (XS0 - x) / (XS0 - XS1), topY(x) - CROWN - 0.006);
    const hS = x => 0.02 + 0.055 * smooth(XS0, XS1, x);
    group.add(patch(50, 6, (u, v) => { const x = XS0 + u * (XS1 - XS0); return side(x, yT(x) - hS(x) * v, sd, 0.006); }, tail));
    const gs = []; for (let i = 0; i <= 36; i++) { const x = XS0 - 0.03 + i / 36 * (XS1 - XS0 + 0.04); gs.push(side(x, yT(x) - hS(x) * 0.45, sd, 0.011)); }
    group.add(tube(gs, 0.006, tailGlow, 6));
    // rear limb: from the corner inwards and down towards the plate
    const zr = s => sd * (0.745 - 0.33 * s);
    const yr = s => 1.035 - 0.13 * s * s - 0.03 * s;
    const hr = s => 0.075 * (1 - s) + 0.018 * s;
    group.add(patch(30, 6, (s, v) => rearPt(yr(s) - hr(s) * v, zr(s), 0.006), tail));
    const gr = []; for (let i = 0; i <= 24; i++) { const s = i / 24 * 0.92; gr.push(rearPt(yr(s) - hr(s) * 0.4, zr(s), 0.011)); }
    group.add(tube(gr, 0.006, tailGlow, 6));
    // red reflector low on the bumper corner
    group.add(patch(6, 2, (u, v) => side(-2.0 - u * 0.12, 0.46 + v * 0.025, sd, 0.005), tail));
  }

  group.add(patch(40, 6, (u, v) => { const z = (u * 2 - 1) * 0.69; const y = 0.985 + v * (rearYTop - 0.985); return rearPt(y, z, 0.004); }, gloss));

  /* ---- rear: emblem, plate recess, diffuser with blue accent ---- */
  const emb = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.008, 10, 36), chrome);
  emb.position.copy(rearPt(0.915, 0, 0.012)); emb.rotation.y = Math.PI / 2; group.add(emb);
  const embBar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.15), chrome);
  embBar.position.copy(emb.position); group.add(embBar);
  {
    const a = rearX(0.84, 0), c = rearX(0.72, 0);
    const recess = roundedBox(0.58, 0.16, 0.012, 0.02, blackTrim);
    const plate = roundedBox(0.52, 0.11, 0.012, 0.01, plateMat);
    for (const [m, off] of [[recess, 0.004], [plate, 0.014]]) {
      const g = new THREE.Group(); g.add(m); m.rotation.y = Math.PI / 2;
      g.position.copy(rearPt(0.78, 0, off)); g.rotation.z = -Math.atan2(a - c, 0.12); group.add(g);
    }
  }
  const blue = []; for (let i = 0; i <= 30; i++) { const z = (i / 30 * 2 - 1) * 0.62; blue.push(V3(-L - 0.034 + 0.03 * (z / 0.62) ** 4, 0.405, z)); }
  group.add(tube(blue, 0.0055, reg(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x0b2a80, emissiveIntensity: 0.4, metalness: 0.5, roughness: 0.3 }), 0.4), 6));

  /* ---- black roof spoiler with side fins and third brake light ---- */
  const sp0 = -1.7, sp1 = -1.99;
  const spTop = x => topY(sp0) + 0.01 - (sp0 - x) * 0.14;
  const spBot = x => spTop(sp1) - 0.055 + (x - sp1) * 0.75;   // underside slopes down to meet the glass
  const spW = halfW(sp0, topY(sp0) - CROWN) - 0.01;
  const spC = z => CROWN * 0.7 * (z / spW) ** 2;
  group.add(patch(10, 24, (u, v) => { const x = sp0 - u * (sp0 - sp1); const z = (v * 2 - 1) * spW; return V3(x, spTop(x) - spC(z), z); }, gloss));
  group.add(patch(10, 24, (u, v) => { const x = -1.86 - u * (-1.86 - sp1); const z = (v * 2 - 1) * spW; return V3(x, Math.min(spTop(x) - 0.03, spBot(x)) - spC(z), z); }, blackTrim));
  group.add(patch(2, 24, (u, v) => { const z = (v * 2 - 1) * spW; return V3(sp1, spTop(sp1) - (0.055) * u - spC(z), z); }, gloss));
  for (const sd of [1, -1]) group.add(patch(10, 2, (u, v) => { const x = sp0 - u * (sp0 - sp1); const yb = Math.min(spTop(x) - 0.03, spBot(x)); return V3(x, yb + (spTop(x) - yb) * v - spC(spW), sd * spW); }, gloss));
  const stop = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.012, 0.36), tailGlow);
  stop.position.set(sp1 - 0.004, spTop(sp1) - 0.02, 0); group.add(stop);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.3, 8), blackTrim);
  ant.position.set(-1.62, topY(-1.5) + 0.1, 0); ant.rotation.z = 0.95; group.add(ant);

  /* ---- dark wheel wells ---- */
  for (const xc of ARCHES) for (const sd of [1, -1]) {
    const liner = new THREE.Mesh(new THREE.CylinderGeometry(ARCH_R - 0.004, ARCH_R - 0.004, 0.3, 36, 1, true, -Math.PI / 2, Math.PI), blackTrim);
    liner.rotation.x = -Math.PI / 2; liner.position.set(xc, WHEEL_Y, sd * (W - 0.15)); group.add(liner);
    const wall = new THREE.Mesh(new THREE.CircleGeometry(ARCH_R, 36, 0, Math.PI), blackTrim);
    wall.position.set(xc, WHEEL_Y, sd * (W - 0.3)); group.add(wall);
  }

  /* ---- door mirrors (mounted on the doors, outside the body) ---- */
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
    m.position.set(0.86, 1.03, sd * (W + 0.07));
    group.add(m);
  }

  /* ---- seams, shut lines, handles, wipers ---- */
  const seamLine = pts => group.add(tube(pts, 0.003, seam, 5));
  for (const sd of [1, -1]) {
    const v = (x0, x1, y0, y1) => { const p = []; for (let i = 0; i <= 12; i++) { const t = i / 12; p.push(side(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, sd, 0.003)); } return p; };
    seamLine(v(0.99, 1.0, 0.24, beltY(1.0) - 0.004));
    seamLine(v(-0.12, -0.14, 0.24, beltY(-0.13) - 0.004));
    const r = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16; const x = -1.02 - 0.16 * Math.sin(t * Math.PI / 2); const y = beltY(-1.1) - 0.004 - t * (beltY(-1.1) - 0.74); r.push(side(x, y, sd, 0.003)); }
    seamLine(r);
    const hl = []; for (let i = 0; i <= 20; i++) { const x = 1.08 + i / 20 * 0.66; hl.push(side(x, topY(x) - CROWN - 0.022, sd, 0.003)); }
    seamLine(hl);
    for (const hx of [0.6, -0.52]) {
      const handle = roundedBox(0.16, 0.026, 0.02, 0.008, bodyPaint);
      handle.position.copy(side(hx, 0.925, sd, 0.006)); handle.rotation.y = 0; group.add(handle);
    }
  }
  // hatch & rear bumper shut lines across the back
  const across = (y) => { const p = []; const x = -2.236; for (let i = 0; i <= 24; i++) { const z = (i / 24 * 2 - 1) * 0.62; p.push(V3(x - 0.012, y, z)); } return p; };
  seamLine(across(0.6));
  for (const z0 of [-0.6, 0.02]) {
    group.add(tube([V3(1.05, 0.99, z0), V3(0.95, 1.04, z0 + 0.28), V3(0.84, 1.1, z0 + 0.52)], 0.006, blackTrim, 5));
  }

  proj.dispose();
  group.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return { group, mats, shell };
}
