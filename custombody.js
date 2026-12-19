/* Load a detailed 3D car model (.glb/.gltf/.fbx/.obj) chosen by the user, keep it
   only on this device (IndexedDB), and fit it onto the mechanical model:
   length 4.49 m along +x, centred, wheels on the ground. */
import * as THREE from 'three';

const LENGTH = 4.49;
const DB = 'carcare-files', STORE = 'files', KEY = 'bodyModel', ORIENT_KEY = 'carcare.modelOrient';

/* ---------- on-device storage ---------- */
function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => { res(req && req.result); d.close(); };
    t.onerror = () => { rej(t.error); d.close(); };
  });
}
export const saveModel = rec => tx('readwrite', s => s.put(rec, KEY));
export const getModel = () => tx('readonly', s => s.get(KEY)).catch(() => null);
export const deleteModel = () => tx('readwrite', s => s.delete(KEY));
export function getOrient() { try { return JSON.parse(localStorage.getItem(ORIENT_KEY)) || null; } catch { return null; } }
export function setOrient(o) { localStorage.setItem(ORIENT_KEY, JSON.stringify(o)); }
export function clearOrient() { localStorage.removeItem(ORIENT_KEY); }

/* ---------- parsing ---------- */
export async function parseModel(name, buffer) {
  const ext = name.split('.').pop().toLowerCase();
  let root;
  if (ext === 'glb' || ext === 'gltf') {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const { DRACOLoader } = await import('three/addons/loaders/DRACOLoader.js');
    const { MeshoptDecoder } = await import('three/addons/libs/meshopt_decoder.module.js');
    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
    loader.setDRACOLoader(draco);
    loader.setMeshoptDecoder(MeshoptDecoder);
    const data = ext === 'gltf' ? new TextDecoder().decode(buffer) : buffer;
    const gltf = await new Promise((res, rej) => loader.parse(data, '', res, rej));
    draco.dispose();
    root = gltf.scene;
  } else if (ext === 'fbx') {
    const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
    root = new FBXLoader().parse(buffer, '');
  } else if (ext === 'obj') {
    const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js');
    root = new OBJLoader().parse(new TextDecoder().decode(buffer));
    root.userData.noMaterials = true;
  } else {
    throw new Error('Unsupported file type .' + ext + ' (use .glb, .gltf, .fbx or .obj)');
  }
  // drop lights/cameras that some exports include
  const junk = [];
  root.traverse(o => { if (o.isLight || o.isCamera) junk.push(o); });
  junk.forEach(o => o.parent && o.parent.remove(o));
  prepareMaterials(root);
  return root;
}

/* Old-style (Phong/Lambert) materials ignore reflections; convert them so the model looks right. */
function upgrade(m, noMaterials) {
  if (noMaterials) {
    return new THREE.MeshPhysicalMaterial({ color: 0xf3f4f6, metalness: 0.12, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide });
  }
  if (m.isMeshPhongMaterial || m.isMeshLambertMaterial || m.isMeshBasicMaterial) {
    const n = new THREE.MeshStandardMaterial({
      name: m.name, color: m.color, map: m.map || null, normalMap: m.normalMap || null, alphaMap: m.alphaMap || null,
      emissive: m.emissive || new THREE.Color(0), emissiveMap: m.emissiveMap || null,
      transparent: m.transparent, opacity: m.opacity, side: m.side, vertexColors: m.vertexColors,
      roughness: m.shininess != null ? Math.max(0.08, 1 - Math.min(m.shininess, 100) / 100) : 0.6,
      metalness: 0.15
    });
    return n;
  }
  return m.clone();
}
function prepareMaterials(root) {
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = false;
    const conv = m => {
      const n = upgrade(m, root.userData.noMaterials);
      const glassy = (n.transparent && n.opacity < 0.9) || (n.transmission > 0) || /glass|window|windshield|lens/i.test(n.name || '');
      n.userData.solid = n.transparent ? n.opacity : 1;
      n.userData.xray = glassy ? 0.18 : 0.12;
      n.side = THREE.DoubleSide;
      return n;
    };
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  });
}

/* ---------- fitting ---------- */
// orient: { yaw: quarter turns around the vertical axis, tilt: quarter turns around the length axis }
export function guessOrient(root) {
  const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  let tilt = 0, yaw = 0;
  // a car is longest along its length and lowest in height; if Y isn't the smallest-ish axis it is probably Z-up
  if (size.y > Math.min(size.x, size.z) * 1.15 && size.y >= Math.max(size.x, size.z) * 0.6) tilt = 3;
  const s2 = tilt ? new THREE.Vector3(size.x, size.z, size.y) : size;
  if (s2.z > s2.x) yaw = 1;
  return { yaw, tilt };
}

export function fitModel(root, orient) {
  const tiltG = new THREE.Group(); tiltG.add(root);
  tiltG.rotation.x = (orient.tilt || 0) * Math.PI / 2;
  const yawG = new THREE.Group(); yawG.add(tiltG);
  yawG.rotation.y = (orient.yaw || 0) * Math.PI / 2;
  const outer = new THREE.Group(); outer.add(yawG);
  refit(outer);
  return outer;
}
export function reorient(outer, orient) {
  const yawG = outer.children[0], tiltG = yawG.children[0];
  yawG.rotation.y = (orient.yaw || 0) * Math.PI / 2;
  tiltG.rotation.x = (orient.tilt || 0) * Math.PI / 2;
  refit(outer);
}
function refit(outer) {
  outer.position.set(0, 0, 0); outer.scale.setScalar(1); outer.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(outer);
  const size = box.getSize(new THREE.Vector3());
  const s = LENGTH / Math.max(1e-6, size.x);
  outer.scale.setScalar(s); outer.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(outer);
  const c = box.getCenter(new THREE.Vector3());
  outer.position.set(-c.x, -box.min.y, -c.z);
  outer.updateMatrixWorld(true);
}
