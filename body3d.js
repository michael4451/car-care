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
const BULGE_F = 0.05, BULGE_R = 0.04;   // how much the nose / tail faces bow outwards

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
  [-L, 0.60], [-2.24, 0.75], [-2.225, 0.90], [-2.19, 1.00], [-2.12, 1.08], [-2.02, 1.16], [-1.8, 1.33],
  [-1.6, 1.44], [-1.4, 1.468], [-0.9, 1.51], [-0.15, 1.545], [0.08, 1.50], [0.38, 1.36], [0.75, 1.15],
  [1.05, 0.98], [1.6, 0.875], [1.95, 0.80], [2.12, 0.745], [2.22, 0.665], [L, 0.60]
]);
function bottomY(x) {
  if (x > 1.85) return 0.17 + (x - 1.85) / (L - 1.85) * 0.08;
  if (x < -1.8) return 0.17 + (-1.8 - x) / (L - 1.8) * 0.13;
  return 0.17;
}
// window line rises towards the rear ("floating roof")
const beltY = x => x > 1.05 ? Infinity : 0.98 + (1.05 - x) * 0.034;

/* ---------- plan view & cross-section ---------- */
function planW(x) {
  if (x > 1.7) { const t = (x - 1.7) / 0.62; return W * Math.sqrt(Math.max(0, 1 - t * t)); }
  if (x < -1.85) { const t = (-1.85 - x) / 0.5; return W * Math.sqrt(Math.max(0, 1 - t * t)); }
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
    const tuck = x < -1.7 ? 0.24 + 0.1 * Math.min(1, (-1.7 - x) / 0.4) : 0.24;
    w = P * (1 - tuck * Math.pow(u, 1.15));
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
  under: new THREE.Color(0x111316),
  well: new THREE.Color(0x0a0b0d)
};
function paintAt(x, y, z, part, inWell) {
  if (inWell) return C.well;
  if (part === 'bottom') return C.under;
  const t = topY(x), belt = beltY(x);
  if (part === 'top') {
    if (x > 0.06 && x < 1.0) return C.glass;                    // windscreen
    if (x >= 1.0 && x < 1.075) return C.trim;                    // cowl panel under the wipers
    if (x < -1.62 && x > -2.1) return C.glass;                   // hatch glass
    return C.paint;
  }
  if (part === 'side') {
    const aboveBelt = y > belt + 0.012 && x < 1.08 && x > -2.1;
    if (aboveBelt && (y < t - CROWN - 0.035 || x > 0.02 || x < -1.6)) return C.glass; // windows, black A- and D-pillars
    if (y < bottomY(x) + 0.05 && x < 1.75 && x > -1.95) return C.trim;           // sill
  }
  if (part === 'cap' && x < 0 && y < 0.43) return C.trim;                       // rear bumper lower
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
    for (let k = 1; k < NS; k++) { const s = k / NS; const y = b + (tS - b) * (0.85 * s + 0.15 * (1 - (1 - s) * (1 - s))); half.push({ y, z: halfW(x, y), part: 'side' }); }
    const wT = halfW(x, tS);
    for (let j = 0; j <= NT; j++) { const z = wT * (1 - j / NT); half.push({ y: tS + CROWN * (1 - (z / Math.max(0.05, wT)) ** 2), z, part: 'top' }); }
    const ring = half.map(p => ({ x, ...p }));
    for (let j = half.length - 2; j >= 1; j--) ring.push({ x, y: half[j].y, z: -half[j].z, part: half[j].part });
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
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const side = (x, y, sd, off = 0.004) => V3(x, y, sd * (halfW(x, y) + off));
const tube = (pts, r, mat, seg = 8) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(24, pts.length * 6), r, seg), mat);
function xAtTopFront(y) { // nose: topY falls as x grows
  let lo = 1.6, hi = L;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (topY(m) > y) lo = m; else hi = m; }
  return (lo + hi) / 2;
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
  const glassMat = reg(new THREE.MeshPhysicalMaterial({ color: 0x05070a, metalness: 0.0, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 0.28, side: THREE.DoubleSide }), 0.28);

  /* ---- glass: windscreen, side windows, hatch ---- */
  const topPanel = (x0, x1, inset) => patch(36, 18, (u, v) => {
    const x = x0 + (x1 - x0) * u;
    const wT = halfW(x, topY(x) - CROWN) - inset;
    const z = (v * 2 - 1) * wT;
    return V3(x, topSurfaceY(x, z) + 0.006, z);
  }, glassMat);
  group.add(topPanel(0.1, 0.99, 0.035));       // windscreen
  group.add(topPanel(-2.095, -1.64, 0.02));    // hatch glass
  for (const sd of [1, -1]) {
    group.add(patch(80, 10, (u, v) => {
      const x = -1.86 + u * (1.0 + 1.86);
      const y0 = beltY(x) + 0.02, y1 = Math.max(y0, topY(x) - CROWN - 0.05);
      return side(x, y0 + (y1 - y0) * v, sd, 0.006);
    }, glassMat));
    group.add(patch(2, 8, (u, v) => {           // black B-pillar
      const x = -0.18 + u * 0.1;
      const y0 = beltY(x) + 0.02, y1 = topY(x) - CROWN - 0.04;
      return side(x, y0 + (y1 - y0) * v, sd, 0.01);
    }, blackTrim));
    // chrome-free black window surround along the belt
    const belt = []; for (let i = 0; i <= 40; i++) { const x = -1.86 + i / 40 * 2.86; belt.push(side(x, beltY(x) + 0.012, sd, 0.008)); }
    group.add(tube(belt, 0.008, blackTrim, 6));
  }

  /* ---- V-motion grille / charge-port lid ---- */
  const gy0 = 0.612, gH = 0.155;
  const grilleHW = v => 0.09 + v * 0.27;
  group.add(patch(24, 12, (u, v) => {
    const y = gy0 + v * gH, z = (u * 2 - 1) * grilleHW(v), x = xAtTopFront(y);
    const yy = y - CROWN * Math.min(1, (z / Math.max(0.05, halfW(x, topY(x) - CROWN))) ** 2);
    return V3(x + 0.006, yy + 0.008, z);
  }, gloss));
  // chrome "V" that runs from the grille's point out towards each headlight
  const vPts = [];
  for (const [zz, yy] of [[-0.62, 0.70], [-0.45, 0.665], [-0.2, 0.625], [0, 0.598], [0.2, 0.625], [0.45, 0.665], [0.62, 0.70]]) {
    const x = Math.abs(zz) > 0.4 ? 2.12 - (Math.abs(zz) - 0.4) * 0.5 : xAtTopFront(Math.max(0.602, yy));
    const p = V3(x + 0.014, yy + 0.004, zz);
    if (Math.abs(zz) > 0.4) { const sdp = side(x, yy, Math.sign(zz), 0.012); p.z = sdp.z; }
    vPts.push(p);
  }
  group.add(tube(vPts, 0.009, chrome));

  /* ---- headlights: large swept-back units with LED boomerang ---- */
  for (const sd of [1, -1]) {
    const X0 = 1.76, X1 = 2.215;
    const yu = x => topY(x) - CROWN - 0.022;
    const h = x => 0.05 + 0.075 * (x - X0) / (X1 - X0);
    group.add(patch(40, 8, (u, v) => { const x = X0 + u * (X1 - X0); return side(x, yu(x) - h(x) * v, sd, 0.007); }, lamp));
    group.add(patch(40, 4, (u, v) => { const x = X0 + 0.06 + u * (X1 - X0 - 0.09); return side(x, yu(x) - h(x) * (0.25 + 0.4 * v), sd, 0.011); }, lampInner));
    // outline
    const top = [], bot = [];
    for (let i = 0; i <= 40; i++) { const x = X0 + i / 40 * (X1 - X0); top.push(side(x, yu(x), sd, 0.009)); bot.push(side(x, yu(x) - h(x), sd, 0.009)); }
    group.add(tube([...top, ...bot.reverse(), top[0]], 0.0045, blackTrim, 5));
    // LED boomerang under the lamp
    const d = [];
    for (let i = 0; i <= 30; i++) { const x = X0 + 0.05 + i / 30 * (X1 - X0 - 0.06); d.push(side(x, yu(x) - h(x) - 0.02 - 0.03 * Math.max(0, (x - 2.08) / 0.13), sd, 0.012)); }
    group.add(tube(d, 0.0075, drl, 6));
    for (const [lx, r] of [[2.12, 0.03], [2.03, 0.026]]) {
      const lens = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), chrome);
      lens.position.copy(side(lx, yu(lx) - h(lx) * 0.48, sd, 0.0)); group.add(lens);
    }
  }

  /* ---- front bumper: intake, fog-light surrounds, plate ---- */
  const intake = roundedBox(0.78, 0.085, 0.04, 0.02, gloss);
  intake.rotation.y = Math.PI / 2; intake.position.set(L + 0.012, 0.31, 0); group.add(intake);
  const mesh = new THREE.Group();
  for (let i = -8; i <= 8; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.07, 0.006), chrome); bar.position.set(L + 0.034, 0.31, i * 0.042); mesh.add(bar); }
  group.add(mesh);
  for (const sd of [1, -1]) {
    const fog = roundedBox(0.16, 0.06, 0.03, 0.02, blackTrim);
    fog.position.copy(side(2.16, 0.33, sd, 0.0)); fog.lookAt(fog.position.clone().add(V3(0.8, 0, sd * 0.6))); group.add(fog);
  }
  const fp = roundedBox(0.52, 0.11, 0.012, 0.01, plateMat); fp.rotation.y = Math.PI / 2; fp.position.set(L + BULGE_F + 0.006, 0.43, 0); group.add(fp);

  /* ---- tail lights: boomerangs wrapping from the side onto the hatch ---- */
  for (const sd of [1, -1]) {
    const yu = x => Math.min(beltY(x) - 0.015, topY(x) - CROWN - 0.028);
    const h = x => 0.04 + 0.11 * Math.max(0, (-1.9 - x)) / 0.33;
    group.add(patch(30, 6, (u, v) => { const x = -1.9 - u * 0.335; return side(x, yu(x) - h(x) * v, sd, 0.006); }, tail));
    const g = [];
    for (let i = 0; i <= 24; i++) { const x = -1.93 - i / 24 * 0.3; g.push(side(x, yu(x) - h(x) * (0.25 + 0.35 * i / 24), sd, 0.011)); }
    group.add(tube(g, 0.0065, tailGlow, 6));
  }

  /* ---- rear: plate recess, shut lines, diffuser with reflectors ---- */
  const rp = roundedBox(0.52, 0.11, 0.012, 0.01, plateMat); rp.rotation.y = Math.PI / 2; rp.position.set(-2.252, 0.73, 0); group.add(rp);
  const diffuser = roundedBox(0.98, 0.1, 0.04, 0.02, blackTrim); diffuser.rotation.y = Math.PI / 2; diffuser.position.set(-L - 0.012, 0.37, 0); group.add(diffuser);
  for (const sd of [1, -1]) {
    const refl = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.025, 0.12), tail);
    refl.position.set(-L - 0.034, 0.385, sd * 0.4); group.add(refl);
  }

  /* ---- roof spoiler following the roof, with third brake light ---- */
  const spTop = x => topY(-1.58) + 0.012 - (-1.58 - x) * 0.12;
  const spW = 0.98 * halfW(-1.58, topY(-1.58) - CROWN);
  group.add(patch(8, 24, (u, v) => { const x = -1.56 - u * 0.2; const z = (v * 2 - 1) * spW; return V3(x, spTop(x) - CROWN * 0.6 * (z / spW) ** 2, z); }, bodyPaint));
  group.add(patch(8, 24, (u, v) => { const x = -1.56 - u * 0.2; const z = (v * 2 - 1) * spW; return V3(x, spTop(x) - 0.035 - CROWN * 0.6 * (z / spW) ** 2, z); }, blackTrim));
  group.add(patch(1, 24, (u, v) => { const x = -1.76; const z = (v * 2 - 1) * spW; return V3(x, spTop(x) - 0.035 * u - CROWN * 0.6 * (z / spW) ** 2, z); }, blackTrim));
  const stop = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.012, 0.34), tailGlow);
  stop.position.set(-1.765, spTop(-1.76) - 0.018, 0); group.add(stop);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.065, 12), blackTrim);
  fin.scale.set(2.4, 1, 0.55); fin.position.set(-1.28, topY(-1.28) + 0.025, 0); group.add(fin);

  /* ---- door mirrors (mounted on the doors, outside the body) ---- */
  for (const sd of [1, -1]) {
    const m = new THREE.Group();
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2), bodyPaint);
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
    const hl = []; for (let i = 0; i <= 20; i++) { const x = 1.08 + i / 20 * 0.68; hl.push(side(x, topY(x) - CROWN - 0.022, sd, 0.003)); }
    seamLine(hl);
    for (const hx of [0.6, -0.52]) {
      const handle = roundedBox(0.16, 0.026, 0.02, 0.008, chrome);
      handle.position.copy(side(hx, 0.925, sd, 0.006)); handle.rotation.y = 0; group.add(handle);
    }
  }
  // hatch & rear bumper shut lines across the back
  const across = (y) => { const p = []; const x = -2.236; for (let i = 0; i <= 24; i++) { const z = (i / 24 * 2 - 1) * 0.62; p.push(V3(x - 0.012, y, z)); } return p; };
  seamLine(across(0.62));
  for (const z0 of [-0.6, 0.02]) {
    group.add(tube([V3(1.05, 0.99, z0), V3(0.95, 1.04, z0 + 0.28), V3(0.84, 1.1, z0 + 0.52)], 0.006, blackTrim, 5));
  }

  group.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return { group, mats, shell };
}
