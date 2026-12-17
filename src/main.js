// HAMMER DOWN — SCP-096 recovery. UH-60M flight, blindfolded MTF team, never see its face.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V3 = THREE.Vector3;
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const G = 9.81, FT = 3.28084, KT = 1.94384;
const QS = new URLSearchParams(location.search);

// ───────────────────────────── terrain ─────────────────────────────
function hash2(i, j) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const valleyX = (z) => 650 * Math.sin(z / 3700) + 300 * Math.sin(z / 1300 + 1.3);
const roadX = (z) => valleyX(z) + 120;
function rawH(x, z) {
  let n = 0, amp = 1, f = 1 / 5200, sum = 0;
  for (let o = 0; o < 5; o++) { const r = 1 - Math.abs(vnoise(x * f + o * 17.13, z * f - o * 9.71) * 2 - 1); n += r * r * amp; sum += amp; amp *= 0.5; f *= 2.07; }
  n /= sum;
  const valley = smooth(180, 2800, Math.abs(x - valleyX(z)));
  const hills = (vnoise(x / 900 + 3.1, z / 900 - 7.2) - 0.5) * 90 + (vnoise(x / 260, z / 260) - 0.5) * 22 + (vnoise(x / 60, z / 60) - 0.5) * 3;
  // keep the road bed smooth
  const rd = Math.abs(x - roadX(z));
  return 760 + valley * (200 + n * 1900) + n * 150 + hills * (0.4 + 0.6 * smooth(6, 40, rd));
}
const TGT = new V3(roadX(0) - 42, 0, 0);                 // SCP-096
const FOB = new V3(roadX(6400) + 95, 0, 6400);           // forward base pad
const HT = rawH(TGT.x, TGT.z), HF = rawH(FOB.x, FOB.z);
function H(x, z) {
  let h = rawH(x, z);
  const dt = Math.hypot(x - TGT.x, z - TGT.z); h = HT + (h - HT) * smooth(150, 480, dt);
  const df = Math.hypot(x - FOB.x, z - FOB.z); h = HF + (h - HF) * smooth(110, 320, df);
  return h;
}
TGT.y = H(TGT.x, TGT.z); FOB.y = H(FOB.x, FOB.z);
function slopeAt(x, z) { const e = 3; const dx = H(x + e, z) - H(x - e, z), dz = H(x, z + e) - H(x, z - e); return Math.hypot(dx, dz) / (2 * e); }
const bearingOf = (dx, dz) => (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
const compass = (b) => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(b / 45) % 8];
const pad3 = (n) => String(Math.round(n) % 360).padStart(3, '0');

// ───────────────────────────── renderer / scene ─────────────────────────────
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const FOG = new THREE.Color(0xa9b1b7);
scene.fog = new THREE.Fog(FOG, 1200, 23000);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.5, 60000);
const hemi = new THREE.HemisphereLight(0xc9d2da, 0x3b3a30, 0.55); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1df, 1.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 900 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);
const SUN_DIR = new V3(-0.45, 0.62, 0.35).normalize();

// ───────────────────────────── loading ─────────────────────────────
const loadEl = $('#load'); let loaded = 0; const TOTAL = 11;
const tick = (what) => { loaded++; loadEl.textContent = `loading ${what} … ${loaded}/${TOTAL}`; };
const gltfL = new GLTFLoader(), texL = new THREE.TextureLoader();
const glb = (n) => gltfL.loadAsync(`./assets/models/${n}.glb`).then((g) => { tick(n); return g; });
const tex = (p, srgb = true) => texL.loadAsync(p).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; tick(p.split('/').pop()); return t; });
const hdr = new RGBELoader().loadAsync('./assets/hdri/kloofendal_overcast_puresky_2k.hdr').then((t) => { tick('sky'); return t; });

const [gHeli, g096, gGuard, gHaz, tGrass, tRock, tDirt, tRockN, tGrassN, tSky] = await Promise.all([
  glb('uh60'), glb('scp-096'), glb('guard'), glb('hazmat'),
  tex('./assets/textures/forest_floor/forest_floor_diff_2k.jpg'), tex('./assets/textures/rock_face_03/rock_face_03_diff_2k.jpg'),
  tex('./assets/textures/burned_ground_01/burned_ground_01_diff_2k.jpg'),
  tex('./assets/textures/rock_face_03/rock_face_03_nor_gl_2k.jpg', false), tex('./assets/textures/forest_floor/forest_floor_nor_gl_2k.jpg', false), hdr,
]).catch((e) => { loadEl.textContent = 'Could not load: ' + e.message; throw e; });
tSky.mapping = THREE.EquirectangularReflectionMapping;
const heliDiffuse = await gHeli.parser.getDependency('texture', 0); heliDiffuse.colorSpace = THREE.SRGBColorSpace; heliDiffuse.anisotropy = 8;
scene.background = tSky; scene.environment = tSky;
scene.backgroundIntensity = 0.9; scene.environmentIntensity = 0.85;

// ───────────────────────────── terrain mesh ─────────────────────────────
function buildTerrain() {
  const N = 420, S = 17000, A = 0.11, cx = (TGT.x + FOB.x) / 2, cz = 3000;
  const warp = (u) => S * (A * u + (1 - A) * u * u * u);
  const pos = new Float32Array((N + 1) * (N + 1) * 3);
  let k = 0;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = cx + warp(i / N * 2 - 1), z = cz + warp(j / N * 2 - 1);
    pos[k++] = x; pos[k++] = H(x, z); pos[k++] = z;
  }
  const idx = new Uint32Array(N * N * 6); k = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ map: tGrass, roughness: 0.95, metalness: 0, envMapIntensity: 0.6 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.rockMap = { value: tRock }; sh.uniforms.dirtMap = { value: tDirt }; sh.uniforms.rockN = { value: tRockN }; sh.uniforms.grassN = { value: tGrassN };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying vec3 vWN; uniform sampler2D rockMap; uniform sampler2D dirtMap; uniform sampler2D rockN; uniform sampler2D grassN;
      float valleyX(float z){ return 650.0*sin(z/3700.0) + 300.0*sin(z/1300.0+1.3); }
      float tSlope; float tRockK; float tRoad;`)
      .replace('#include <map_fragment>', `
      vec3 gA = texture2D(map, vWP.xz/13.0).rgb, gB = texture2D(map, vWP.xz/91.0).rgb;
      vec3 grass = mix(gA, gB, 0.42);
      vec3 rA = texture2D(rockMap, vWP.xz/24.0).rgb, rB = texture2D(rockMap, vec2(vWP.x + vWP.z, vWP.y)/36.0).rgb;
      vec3 rock = mix(rA, rB, 0.5);
      tSlope = 1.0 - clamp(vWN.y, 0.0, 1.0);
      float mott = texture2D(map, vWP.xz/1700.0).g;
      float mott2 = texture2D(rockMap, vWP.xz/420.0).r;
      vec3 forest = grass * vec3(0.5, 0.62, 0.44) * (0.7 + 0.6*mott) * (0.85 + 0.3*mott2);
      tRockK = smoothstep(0.17, 0.4, tSlope + (mott2-0.5)*0.12);
      vec3 col = mix(forest, rock*vec3(0.92,0.9,0.88), tRockK);
      float snow = smoothstep(1880.0, 2080.0, vWP.y + mott*160.0) * (1.0 - smoothstep(0.38, 0.62, tSlope));
      col = mix(col, vec3(0.84, 0.86, 0.88), snow);
      float rd = abs(vWP.x - (valleyX(vWP.z) + 120.0));
      tRoad = 1.0 - smoothstep(2.6, 4.6, rd);
      vec3 dirt = texture2D(dirtMap, vWP.xz/7.0).rgb * vec3(1.15,1.08,1.0);
      col = mix(col, dirt, tRoad);
      col = mix(col, col*0.82 + vec3(0.05,0.04,0.03), (1.0 - smoothstep(4.6, 9.0, rd)) * (1.0-tRoad));
      diffuseColor.rgb *= col;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 nR = texture2D(rockN, vWP.xz/24.0).xyz*2.0-1.0; vec3 nG = texture2D(grassN, vWP.xz/13.0).xyz*2.0-1.0;
        vec3 nn = mix(nG, nR, tRockK); normal = normalize(normal + (nn.x * vec3(1.0,0.0,0.0) + nn.y * vec3(0.0,0.0,-1.0)) * 0.35 * (1.0 - tRoad)); }`);
  };
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.frustumCulled = false;
  scene.add(m);
  // far skirt so the edge never shows
  const skirt = new THREE.Mesh(new THREE.RingGeometry(16000, 70000, 64, 1), new THREE.MeshStandardMaterial({ color: 0x4a5244, roughness: 1 }));
  skirt.rotation.x = -Math.PI / 2; skirt.position.set(cx, 900, cz); scene.add(skirt);
}
buildTerrain();

// ───────────────────────────── helpers ─────────────────────────────
function fitModel(gltfScene, size, axis = 'y') {
  const holder = new THREE.Group(); holder.add(gltfScene);
  gltfScene.updateMatrixWorld(true);
  let b = new THREE.Box3().setFromObject(gltfScene); const s = b.getSize(new V3());
  gltfScene.scale.multiplyScalar(size / s[axis]); gltfScene.updateMatrixWorld(true);
  b = new THREE.Box3().setFromObject(gltfScene); const c = b.getCenter(new V3());
  gltfScene.position.x -= c.x; gltfScene.position.z -= c.z; gltfScene.position.y -= b.min.y;
  holder.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) o.material.envMapIntensity = 0.9; } });
  return holder;
}
function rotateBoneWorld(bone, axis, ang) {
  const pq = new THREE.Quaternion(); bone.parent.getWorldQuaternion(pq);
  const dq = new THREE.Quaternion().setFromAxisAngle(axis, ang);
  bone.quaternion.premultiply(pq.clone().invert().multiply(dq).multiply(pq));
  bone.updateMatrixWorld(true);
}
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// ───────────────────────────── trees ─────────────────────────────
const trees = []; const treeGrid = new Map();
const gridKey = (x, z) => `${Math.floor(x / 40)},${Math.floor(z / 40)}`;
(function buildTrees() {
  // procedural spruce: stacked, jagged needle cones (unit height = 1)
  const needle = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#2c3a25'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const v = Math.random(); g.strokeStyle = `rgba(${18 + v * 40},${32 + v * 46},${16 + v * 26},.85)`; g.lineWidth = 1 + Math.random(); const x = Math.random() * w, y = Math.random() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 10, y + 4 + Math.random() * 10); g.stroke(); }
  });
  needle.wrapS = needle.wrapT = THREE.RepeatWrapping;
  const geos = []; let ss = 11; const r1 = () => (ss = (ss * 16807) % 2147483647) / 2147483647;
  const tiers = 6;
  for (let k = 0; k < tiers; k++) {
    const t = k / tiers, y0 = 0.12 + t * 0.78, hgt = 0.34 - t * 0.12, rad = 0.26 * (1 - t * 0.82);
    const c = new THREE.ConeGeometry(rad, hgt, 9, 2, true);
    const pos = c.attributes.position, col = [];
    for (let i = 0; i < pos.count; i++) {
      const yy = pos.getY(i); const ring = yy < -hgt * 0.4;
      if (ring) { const j = 0.75 + r1() * 0.5; pos.setX(i, pos.getX(i) * j); pos.setZ(i, pos.getZ(i) * j); pos.setY(i, yy - r1() * 0.03); }
      const shade = 0.55 + 0.45 * t + (ring ? -0.18 : 0.08); col.push(shade, shade, shade);
    }
    c.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    c.translate(0, y0 + hgt / 2, 0); geos.push(c);
  }
  const trunk = new THREE.CylinderGeometry(0.012, 0.022, 0.3, 5, 1, true); trunk.translate(0, 0.15, 0);
  trunk.setAttribute('color', new THREE.Float32BufferAttribute(new Array(trunk.attributes.position.count * 3).fill(0.32), 3));
  const all = geos.concat([trunk]).map((g) => { g.deleteAttribute('uv'); return g.toNonIndexed(); });
  const crownGeo = mergeGeometries(all); crownGeo.computeVertexNormals();
  // world-space needle UVs in the shader keep it cheap
  const mat = new THREE.MeshStandardMaterial({ map: needle, vertexColors: true, roughness: 0.92, envMapIntensity: 0.45 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vNUv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvNUv = vec2(atan(position.x, position.z) * 1.6, position.y * 9.0);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vNUv;').replace('#include <map_fragment>', 'diffuseColor.rgb *= texture2D(map, vNUv).rgb * 1.9;');
  };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const want = QS.has('lowtrees') ? 900 : 4200;
  let tries = 0;
  while (trees.length < want && tries++ < 160000) {
    const nearT = rnd() < 0.72; const R = nearT ? 3200 : 1400; const C = nearT ? TGT : FOB;
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * R;
    const x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r;
    if (Math.hypot(x - TGT.x, z - TGT.z) < 175 || Math.hypot(x - FOB.x, z - FOB.z) < 150) continue;
    if (Math.abs(x - roadX(z)) < 15) continue;
    const y = H(x, z); if (y > 1800 || slopeAt(x, z) > 0.55) continue;
    if (vnoise(x / 320, z / 320) < 0.36 + smooth(1500, 1800, y) * 0.4) continue;   // meadows and a thinning treeline
    const s = 14 + rnd() * 14, yaw = rnd() * 6.283;
    const t = { x, y, z, s, yaw, top: y + s, crown: 0.26 * s };
    trees.push(t);
    const key = gridKey(x, z); if (!treeGrid.has(key)) treeGrid.set(key, []); treeGrid.get(key).push(t);
  }
  const im = new THREE.InstancedMesh(crownGeo, mat, trees.length);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  trees.forEach((t, i) => {
    q.setFromAxisAngle(new V3(0, 1, 0), t.yaw); const lean = 0.94 + rnd() * 0.12;
    M.compose(new V3(t.x, t.y - 0.5, t.z), q, new V3(t.s * lean, t.s, t.s * (2 - lean))); im.setMatrixAt(i, M);
    im.setColorAt(i, c.setHSL(0.26 + rnd() * 0.06, 0.25 + rnd() * 0.15, 0.32 + rnd() * 0.16));
  });
  im.receiveShadow = true; im.castShadow = true; scene.add(im);
})();
function treeHit(x, z, yLow, yHigh, radius) {
  const gx = Math.floor(x / 40), gz = Math.floor(z / 40);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const list = treeGrid.get(`${gx + i},${gz + j}`); if (!list) continue;
    for (const t of list) if (Math.hypot(t.x - x, t.z - z) < radius + t.crown * 0.6 && yLow < t.top && yHigh > t.y + 2) return t;
  }
  return null;
}

// ───────────────────────────── the crash site ─────────────────────────────
const crash = new THREE.Group(); scene.add(crash);
(function buildCrash() {
  const side = canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#d9d7d0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(60,50,40,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 20, 1 + Math.random() * 3); }
    g.fillStyle = '#1c1c1c'; g.font = 'bold 54px Helvetica, Arial'; g.fillText('SCP FOUNDATION', 70, 120);
    g.font = '28px Helvetica, Arial'; g.fillText('SECURE · CONTAIN · PROTECT', 72, 165);
    g.fillStyle = '#b8261b'; g.fillRect(0, 214, w, 18);
    g.strokeStyle = '#1c1c1c'; g.lineWidth = 10; g.beginPath(); g.arc(860, 118, 62, 0, 7); g.stroke(); g.beginPath(); g.arc(860, 118, 22, 0, 7); g.stroke();
  });
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, map: side, roughness: 0.6, metalness: 0.2 });
  const plain = new THREE.MeshStandardMaterial({ color: 0xc9c7c0, roughness: 0.65, metalness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x222426, roughness: 0.8, metalness: 0.3 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x6d7175, roughness: 0.45, metalness: 0.85 });
  const box = (w, h, d, m) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.castShadow = me.receiveShadow = true; return me; };
  // trailer on its side
  const trailer = new THREE.Group();
  const body = box(2.6, 2.9, 12.5, [plain, plain, plain, plain, plain, plain]);
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(12.3, 2.6), white); decal.position.set(1.31, 0, 0); decal.rotation.y = Math.PI / 2; body.add(decal);
  trailer.add(body);
  for (const z of [-4.6, -3.2, 3.6]) for (const x of [-1.05, 1.05]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.35, 18), dark); wh.rotation.z = Math.PI / 2; wh.position.set(x, -1.75, z); wh.castShadow = true; trailer.add(wh); }
  trailer.rotation.z = Math.PI / 2 * 0.97; trailer.rotation.y = 0.5;
  trailer.position.set(TGT.x + 26, TGT.y + 1.35, TGT.z + 14);
  crash.add(trailer);
  const cab = box(2.5, 2.8, 2.6, plain); cab.position.set(TGT.x + 23, TGT.y + 1.2, TGT.z + 22); cab.rotation.set(0.1, 0.9, 1.35); crash.add(cab);
  // breached containment cell, door torn off
  const cell = new THREE.Group();
  const cw = 2.2, ch = 2.4;
  const walls = [box(cw, 0.12, cw, steel), box(cw, 0.12, cw, steel), box(0.12, ch, cw, steel), box(0.12, ch, cw, steel), box(cw, ch, 0.12, steel)];
  walls[0].position.y = 0; walls[1].position.y = ch; walls[2].position.set(-cw / 2, ch / 2, 0); walls[3].position.set(cw / 2, ch / 2, 0); walls[4].position.set(0, ch / 2, -cw / 2);
  walls.forEach((w) => cell.add(w));
  cell.position.set(TGT.x + 14, TGT.y + 0.05, TGT.z + 7); cell.rotation.set(0.05, -0.6, 0.18); crash.add(cell);
  const door = box(cw, ch, 0.1, steel); door.position.set(TGT.x + 9, TGT.y + 0.08, TGT.z + 4); door.rotation.set(-Math.PI / 2 + 0.04, 0.3, 0); crash.add(door);
  // tyre ruts from the road
  const rut = new THREE.MeshStandardMaterial({ color: 0x2b241c, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 });
  for (let i = 0; i < 2; i++) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 34), rut); r.rotation.x = -Math.PI / 2; r.rotation.z = 0.62;
    r.position.set(TGT.x + 40 + i * 1.9, TGT.y + 0.06, TGT.z + 30); crash.add(r);
  }
})();

// ───────────────────────────── forward base ─────────────────────────────
const fob = new THREE.Group(); scene.add(fob);
let hazmats = [];
(function buildFob() {
  const padTex = canvasTex(512, 512, (g, w) => {
    g.fillStyle = '#8f8d88'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 5000; i++) { const c = 110 + Math.random() * 60; g.fillStyle = `rgba(${c},${c},${c - 4},.18)`; g.fillRect(Math.random() * w, Math.random() * w, 2, 2); }
    g.strokeStyle = '#f3f1ea'; g.lineWidth = 16; g.beginPath(); g.arc(w / 2, w / 2, w * 0.4, 0, 7); g.stroke();
    g.fillStyle = '#f3f1ea'; g.fillRect(w * 0.34, w * 0.3, 36, w * 0.4); g.fillRect(w * 0.66 - 36, w * 0.3, 36, w * 0.4); g.fillRect(w * 0.34, w * 0.47, w * 0.32, 32);
  });
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(14, 14.5, 0.5, 48), [new THREE.MeshStandardMaterial({ color: 0x77756f, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.85 }), new THREE.MeshStandardMaterial({ color: 0x77756f })]);
  pad.position.set(FOB.x, FOB.y - 0.15, FOB.z); pad.receiveShadow = true; fob.add(pad);
  const olive = new THREE.MeshStandardMaterial({ color: 0x4d5238, roughness: 0.95 });
  const tent = (x, z, ry) => {
    const t = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(6, 2.2, 10), olive); base.position.y = 1.1; t.add(base);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 10, 3, 1, false), olive); roof.rotation.z = Math.PI / 2; roof.rotation.x = Math.PI / 2; roof.rotation.y = Math.PI / 2; roof.position.y = 2.6; roof.scale.set(1, 1, 0.55); t.add(roof);
    t.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    t.position.set(FOB.x + x, H(FOB.x + x, FOB.z + z), FOB.z + z); t.rotation.y = ry; fob.add(t);
  };
  tent(34, -8, 0.2); tent(38, 10, 0.25); tent(-30, 24, -0.4);
  // windsock (wind from the north-west)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 6, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.6, roughness: 0.4 }));
  pole.position.set(FOB.x - 24, FOB.y + 3, FOB.z - 18); fob.add(pole);
  const sock = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xff6a1a, side: THREE.DoubleSide, roughness: 0.8 }));
  sock.rotation.set(0, 0, 0); sock.position.set(FOB.x - 24, FOB.y + 5.8, FOB.z - 18);
  sock.lookAt(sock.position.clone().add(new V3(0.7, -0.15, 0.7))); sock.rotateX(-Math.PI / 2); fob.add(sock);
  // light mast + generator
  const gen = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 1.4), olive); gen.position.set(FOB.x + 22, FOB.y + 0.8, FOB.z + 24); gen.castShadow = true; fob.add(gen);
  // hazmat staff waiting for the subject
  const hz = fitModel(gHaz.scene, 1.8);
  [[18, -16, 2.6], [20, -13, 2.2], [-18, 14, -0.9]].forEach(([x, z, r]) => { const c = hz.clone(); c.position.set(FOB.x + x, H(FOB.x + x, FOB.z + z), FOB.z + z); c.rotation.y = r; fob.add(c); hazmats.push(c); });
})();

// ───────────────────────────── strobe ─────────────────────────────
const glowTex = canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
const strobe = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xeaf4ff, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
const STROBE = new V3(TGT.x + 9, TGT.y + 0.6, TGT.z - 6);
strobe.position.copy(STROBE); strobe.scale.set(5, 5, 5); scene.add(strobe);

// ───────────────────────────── the helicopter ─────────────────────────────
const heliRoot = new THREE.Group(); scene.add(heliRoot);
let rotorPivot, tailPivot, HELI_TOP = 5;
(function buildHeli() {
  const s = gHeli.scene; s.updateMatrixWorld(true);
  // the model ships spec-gloss (dropped by three.js): rebuild it as metal-rough from its diffuse texture
  const paint = new THREE.MeshStandardMaterial({ map: heliDiffuse, roughness: 0.58, metalness: 0.25, side: THREE.DoubleSide, envMapIntensity: 0.9 });
  s.traverse((o) => { if (o.isMesh) { const old = o.material; if (old.normalMap) { paint.normalMap = old.normalMap; } o.material = paint; } });
  // pull the main rotor and tail rotor onto their own pivots so they can spin
  let mainR = null, tailR = null;
  s.traverse((o) => { if (o.isMesh) { const b = new THREE.Box3().setFromObject(o); const sz = b.getSize(new V3()); if (sz.x > 10 && sz.y < 1.5) mainR = o; else if (sz.x < 0.4 && sz.y > 1.5 && b.max.z < -6) tailR = o; } });
  const holder = fitModel(s, 19.76 * (17.01 / 17.01), 'z');       // real length 19.76 m (rotors turning)
  holder.rotation.y = Math.PI;                                    // nose to -Z
  heliRoot.add(holder);
  heliRoot.updateMatrixWorld(true);
  const pivotFor = (mesh, axis) => {
    if (!mesh) return null;
    const b = new THREE.Box3().setFromObject(mesh); const c = b.getCenter(new V3());
    const pivot = new THREE.Group(); heliRoot.add(pivot);
    pivot.position.copy(heliRoot.worldToLocal(c.clone()));
    pivot.updateMatrixWorld(true);
    pivot.attach(mesh);
    pivot.userData.axis = axis;
    return pivot;
  };
  rotorPivot = pivotFor(mainR, 'y'); tailPivot = pivotFor(tailR, 'x');
  const hb = new THREE.Box3().setFromObject(heliRoot); HELI_TOP = hb.max.y;
  // motion-blur discs
  const blur = canvasTex(256, 256, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, w * 0.05, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(30,30,30,.0)'); gr.addColorStop(0.2, 'rgba(30,30,30,.35)'); gr.addColorStop(0.93, 'rgba(30,30,30,.28)'); gr.addColorStop(1, 'rgba(30,30,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  if (rotorPivot) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(8.18, 48), new THREE.MeshBasicMaterial({ map: blur, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    disc.rotation.x = -Math.PI / 2; disc.position.copy(rotorPivot.position); disc.position.y += 0.05; heliRoot.add(disc); rotorPivot.userData.disc = disc;
  }
})();
const heli = {
  pos: new V3(FOB.x, FOB.y + 0.35, FOB.z), vel: new V3(), yaw: Math.PI * 0.08, pitch: 0, roll: 0,
  col: 0, landed: true, crashed: false, fuel: 1200, hover: false, rotorRPM: 1, landedTime: 0, maxExpo: 0,
};
const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(0, 0, 0, 'YXZ');
function heliQuat() { tmpE.set(heli.pitch, heli.yaw, heli.roll, 'YXZ'); return tmpQ.setFromEuler(tmpE); }

// ───────────────────────────── SCP-096 ─────────────────────────────
const s096 = { root: new THREE.Group(), state: 'sit', yaw: 0, yawFrom: 0, yawTo: 0, turnT: 1, nextTurn: 55, warned: false, panicT: 0, head: null, mixer: null, acts: {}, cur: null, bag: null, pos: new V3().copy(TGT) };
(function build096() {
  const m = fitModel(g096.scene, 2.9 * 1.12);
  m.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; if (o.isBone && /^head/i.test(o.name)) s096.head = o; });
  s096.root.add(m); scene.add(s096.root);
  s096.mixer = new THREE.AnimationMixer(m);
  for (const c of g096.animations) s096.acts[c.name] = s096.mixer.clipAction(c);
  // the hood the team carries
  s096.bag = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshStandardMaterial({ color: 0x14110d, roughness: 1 }));
  s096.bag.scale.set(1, 1.35, 1.1); s096.bag.visible = false; s096.bag.castShadow = true; scene.add(s096.bag);
})();
function play096(name, fade = 0.5) {
  const a = s096.acts[name]; if (!a || s096.cur === a) return;
  a.reset().setEffectiveWeight(1).fadeIn(fade).play(); if (s096.cur) s096.cur.fadeOut(fade); s096.cur = a;
}
const yawForBearing = (b) => Math.PI - b * Math.PI / 180;      // model faces +Z
const faceVec = () => new V3(Math.sin(s096.yaw), 0, Math.cos(s096.yaw));
const faceBearing = () => { const f = faceVec(); return bearingOf(f.x, f.z); };
s096.yaw = s096.yawTo = yawForBearing(165);                     // facing down the valley, toward the base
s096.root.position.copy(TGT); s096.root.rotation.y = s096.yaw;
play096('Sit', 0);
const headPos = new V3();
function updHeadPos() { if (s096.head) s096.head.getWorldPosition(headPos); else headPos.copy(s096.root.position).add(new V3(0, 1.3, 0)); return headPos; }

// ───────────────────────────── MTF Nu-7 team ─────────────────────────────
const team = [];
(function buildTeam() {
  const tpl = gGuard.scene; tpl.updateMatrixWorld(true);
  tpl.traverse((o) => {
    if (o.isBone && /LeftArm(_|$)/.test(o.name.replace('mixamorig', ''))) rotateBoneWorld(o, new V3(0, 0, 1), -1.25);
    if (o.isBone && /RightArm(_|$)/.test(o.name.replace('mixamorig', ''))) rotateBoneWorld(o, new V3(0, 0, 1), 1.25);
  });
  const blindTpl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.075, 0.3), new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 1 }));
  for (let i = 0; i < 6; i++) {
    const c = SkeletonUtils.clone(tpl);
    const g = fitModel(c, 1.82);
    let head = null; c.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; if (o.isBone && /Head(_|$)/.test(o.name.replace('mixamorig', ''))) head = o; });
    const blind = blindTpl.clone(); scene.add(blind);
    g.visible = false; scene.add(g);
    team.push({ g, head, blind, pos: new V3(), state: 'aboard', phase: Math.random() * 6, slot: i });
  }
})();
const mission = { stage: 'preflight', t: 0, bag: 0, board: 0, deployedAt: null, inWedge: false, objIdx: 0, enragedAt: null, ended: false, flags: {} };

// ───────────────────────────── nose camera (TV) ─────────────────────────────
const camRT = new THREE.WebGLRenderTarget(800, 600, { samples: 2 });
const flir = { cam: new THREE.PerspectiveCamera(30, 4 / 3, 2, 30000), spi: new V3(), fov: 30, full: false, on: true };
flir.spi.set(FOB.x, FOB.y, FOB.z - 600);
const eoMat = new THREE.ShaderMaterial({
  uniforms: { tDiff: { value: camRT.texture }, uTime: { value: 0 }, uGain: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D tDiff; uniform float uTime; uniform float uGain; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime*61.0) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiff, vUv).rgb;
      c = c / (1.0 + c);                                  // tonemap the linear target
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      l = pow(clamp(l*1.55*uGain, 0.0, 1.0), 0.55);
      l = (l - 0.5) * 1.45 + 0.5;
      l += (h(vUv*vec2(800.0,600.0)) - 0.5) * 0.09;
      l *= 0.94 + 0.06 * sin(vUv.y * 600.0 * 3.14159);
      vec2 d = vUv - 0.5; l *= 1.0 - dot(d, d) * 0.9;
      gl_FragColor = vec4(vec3(clamp(l, 0.0, 1.0)) * vec3(0.96, 1.0, 0.97), 1.0);
    }`,
  depthTest: false, depthWrite: false,
});
const eoScene = new THREE.Scene(); eoScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), eoMat));
const eoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const podLocal = new V3(0, 0.55, -8.9);
function camPanel() {
  if (flir.full) { const w = innerWidth, h = innerHeight; return { x: 0, y: 0, w, h }; }
  const w = Math.round(Math.min(460, innerWidth * 0.3)), h = Math.round(w * 0.75);
  return { x: innerWidth - w - 16, y: innerHeight - h - 16, w, h };
}

// ───────────────────────────── exposure (the rule) ─────────────────────────────
const FACE_M = 0.3, PX_SAFE = 1.25;
function occluded(a, b) {
  for (let i = 1; i < 24; i++) { const t = i / 24; const x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t), z = lerp(a.z, b.z, t); if (H(x, z) > y + 0.5) return true; }
  return false;
}
const _p = new V3();
function exposureFrom(cam, viewH) {
  if (!['sit'].includes(s096.state)) return { e: 0, px: 0 };
  const hp = updHeadPos();
  const to = cam.position.clone().sub(hp); const d = to.length(); to.divideScalar(d);
  const cosA = to.dot(faceVec());
  if (cosA < 0.17) return { e: 0, px: 0 };
  _p.copy(hp).project(cam);
  if (_p.z > 1 || Math.abs(_p.x) > 1.02 || Math.abs(_p.y) > 1.02) return { e: 0, px: 0 };
  if (occluded(cam.position, hp)) return { e: 0, px: 0 };
  const px = FACE_M / d * viewH / (2 * Math.tan(cam.fov * Math.PI / 360));
  const k = smooth(0.17, 0.77, cosA);
  return { e: Math.max(0, px - PX_SAFE) * k, px: px * k };
}
let exposure = 0, expoMain = { e: 0, px: 0 }, expoCam = { e: 0, px: 0 };

// ───────────────────────────── input ─────────────────────────────
const key = {};
let camMode = 'chase', dragging = false, camYaw = 0, camPitch = 0.12, mapBig = false, paused = false, avert = false;
addEventListener('keydown', (e) => {
  if (e.code === 'Tab') e.preventDefault();
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (key[e.code]) return; key[e.code] = true;
  if (!running) return;
  if (e.code === 'Escape') setPause(!paused);
  if (paused) return;
  if (e.code === 'KeyC') { flir.spi.copy(STROBE); flir.fov = Math.min(flir.fov, 12); sfx('switch'); }
  if (e.code === 'KeyT') { flir.full = !flir.full; sfx('switch'); }
  if (e.code === 'KeyH') { heli.hover = !heli.hover; sfx('switch'); radio(heli.hover ? 'Hover hold on.' : 'Hover hold off.', 'CREW CHIEF', 'crew'); }
  if (e.code === 'Digit1') camMode = 'chase';
  if (e.code === 'Digit2') camMode = 'nose';
  if (e.code === 'Tab') mapBig = !mapBig;
});
addEventListener('keyup', (e) => { key[e.code] = false; });
addEventListener('blur', () => { for (const k in key) key[k] = false; });
canvas.addEventListener('mousedown', () => { dragging = true; });
addEventListener('mouseup', () => { dragging = false; });
addEventListener('mousemove', (e) => { if (!dragging) return; camYaw -= e.movementX * 0.005; camPitch = clamp(camPitch + e.movementY * 0.004, -0.5, 1.2); });
addEventListener('wheel', (e) => { if (!running) return; flir.fov = clamp(flir.fov * (e.deltaY > 0 ? 1.15 : 0.87), 1.2, 40); }, { passive: true });
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); sizeHud(); });

// ───────────────────────────── audio ─────────────────────────────
const audio = { ctx: null, buf: {}, nodes: {}, muted: false };
async function startAudio(muted) {
  audio.muted = muted; if (muted) return;
  const ctx = audio.ctx = new AudioContext();
  const files = { rotor: 'rotor.m4a', cabin: 'cabin.m4a', wind: 'wind.mp3', switch: 'switch-1.m4a', lever: 'lever.m4a', thunder: 'thunder-far.m4a', gear: 'gear-motor.m4a' };
  await Promise.all(Object.entries(files).map(async ([k, f]) => { try { audio.buf[k] = await ctx.decodeAudioData(await (await fetch('./assets/sounds/' + f)).arrayBuffer()); } catch (e) { console.warn('sound', f, e); } }));
  const master = audio.nodes.master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
  const loop = (k, gain) => { if (!audio.buf[k]) return null; const s = ctx.createBufferSource(); s.buffer = audio.buf[k]; s.loop = true; const g = ctx.createGain(); g.gain.value = gain; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 9000; s.connect(f).connect(g).connect(master); s.start(); return { s, g, f }; };
  audio.nodes.rotor = loop('rotor', 0.0); audio.nodes.cabin = loop('cabin', 0.0); audio.nodes.wind = loop('wind', 0.0);
  // low dread drone used when 096 is distressed
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 41; const of = ctx.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 160; const og = ctx.createGain(); og.gain.value = 0; o.connect(of).connect(og).connect(master); o.start(); audio.nodes.drone = { o, g: og };
}
function sfx(k, vol = 0.6, rate = 1) {
  if (!audio.ctx || !audio.buf[k]) return;
  const s = audio.ctx.createBufferSource(); s.buffer = audio.buf[k]; s.playbackRate.value = rate; const g = audio.ctx.createGain(); g.gain.value = vol; s.connect(g).connect(audio.nodes.master); s.start();
}
function squelch() {
  if (!audio.ctx) return; const ctx = audio.ctx, n = ctx.sampleRate * 0.14;
  const b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ctx.createBufferSource(); s.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 1.4; const g = ctx.createGain(); g.gain.value = 0.09;
  s.connect(f).connect(g).connect(audio.nodes.master); s.start();
}
function beep(freq = 880, dur = 0.08, vol = 0.05) {
  if (!audio.ctx) return; const ctx = audio.ctx; const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = freq;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(g).connect(audio.nodes.master); o.start(); o.stop(ctx.currentTime + dur + 0.02);
}
function updateAudio(dt, airspeed) {
  if (!audio.ctx) return;
  const n = audio.nodes, inside = camMode === 'nose' || flir.full, t = audio.ctx.currentTime;
  if (n.rotor) { n.rotor.s.playbackRate.setTargetAtTime(0.86 + heli.col * 0.28, t, 0.3); n.rotor.g.gain.setTargetAtTime(heli.crashed ? 0 : (inside ? 0.45 : 0.85) * (0.55 + heli.col * 0.6), t, 0.2); n.rotor.f.frequency.setTargetAtTime(inside ? 1400 : 9000, t, 0.2); }
  if (n.cabin) n.cabin.g.gain.setTargetAtTime(heli.crashed ? 0 : inside ? 0.35 : 0.05, t, 0.3);
  if (n.wind) n.wind.g.gain.setTargetAtTime(smooth(8, 75, airspeed) * 0.35, t, 0.4);
  if (n.drone) n.drone.g.gain.setTargetAtTime(s096.state === 'panic' || s096.state === 'run' ? 0.22 : exposure > 5 ? 0.06 : 0, t, 0.5);
}

// ───────────────────────────── radio + objectives ─────────────────────────────
const radioEl = $('#radio');
const radioQ = [];
function radio(text, who = 'OVERWATCH', cls = '', delay = 0) { radioQ.push({ text, who, cls, at: mission.t + delay }); }
function pumpRadio() {
  for (let i = radioQ.length - 1; i >= 0; i--) {
    const m = radioQ[i]; if (m.at > mission.t) continue;
    radioQ.splice(i, 1);
    const d = document.createElement('div'); d.className = 'm ' + m.cls; d.innerHTML = `<b>${m.who}</b>${m.text}`;
    radioEl.appendChild(d); if (m.who !== 'CREW CHIEF') squelch();
    setTimeout(() => { d.style.opacity = '0'; setTimeout(() => d.remove(), 1300); }, 9000 + m.text.length * 40);
    while (radioEl.children.length > 6) radioEl.firstChild.remove();
  }
}
const OBJ = [
  'Lift off from the forward base',
  'Fly north up the valley to the crash site',
  'Put the camera on SCP-096 (zoom ≤ 8°, C cues the strobe). Never on its face',
  'Land behind it, outside the red wedge, 100–400 m away',
  'Watch over the team while they bag it. Hold G to look away',
  'Land within 70 m of the subject to load it',
  'Fly back and land on the forward base pad',
];
function renderObj() { $('#objl').innerHTML = OBJ.map((o, i) => `<li class="${i < mission.objIdx ? 'done' : i === mission.objIdx ? 'now' : ''}">${o}</li>`).join(''); }
function advance(to) { if (to <= mission.objIdx) return; mission.objIdx = to; renderObj(); sfx('switch', 0.35); }

// ───────────────────────────── HUD ─────────────────────────────
const hud = $('#hud'), hx = hud.getContext('2d');
let HDPR = 1;
function sizeHud() { HDPR = Math.min(devicePixelRatio, 2); hud.width = innerWidth * HDPR; hud.height = innerHeight * HDPR; }
sizeHud();
// baked hillshade for the map
const MAP = { cx: (TGT.x + FOB.x) / 2, cz: 3000, half: 7600, px: 360 };
const mapImg = document.createElement('canvas'); mapImg.width = mapImg.height = MAP.px;
(function bakeMap() {
  const g = mapImg.getContext('2d'), img = g.createImageData(MAP.px, MAP.px);
  for (let j = 0; j < MAP.px; j++) for (let i = 0; i < MAP.px; i++) {
    const x = MAP.cx + (i / MAP.px * 2 - 1) * MAP.half, z = MAP.cz + (j / MAP.px * 2 - 1) * MAP.half;
    const h = H(x, z), e = 30; const dx = H(x + e, z) - H(x - e, z), dz = H(x, z + e) - H(x, z - e);
    const shade = clamp(0.62 + (-dx * 0.6 - dz * 0.5) / (2 * e) * 1.4, 0, 1);
    const hk = clamp((h - 700) / 1600, 0, 1);
    let r = lerp(52, 150, hk), gg = lerp(66, 145, hk), b = lerp(48, 138, hk);
    if (Math.abs(x - roadX(z)) < 12) { r = 150; gg = 128; b = 96; }
    const o = (j * MAP.px + i) * 4; img.data[o] = r * shade; img.data[o + 1] = gg * shade; img.data[o + 2] = b * shade; img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
})();
function drawMap(x0, y0, size) {
  const g = hx, k = size / (MAP.half * 2);
  const P = (x, z) => [x0 + (x - MAP.cx + MAP.half) * k, y0 + (z - MAP.cz + MAP.half) * k];
  g.save(); g.beginPath(); g.rect(x0, y0, size, size); g.clip();
  g.globalAlpha = 0.92; g.drawImage(mapImg, x0, y0, size, size); g.globalAlpha = 1;
  // face wedge (only while its face is uncovered)
  if (['sit', 'panic'].includes(s096.state)) {
    const [tx, ty] = P(TGT.x, TGT.z); const b = faceBearing() * Math.PI / 180, half = 55 * Math.PI / 180, R = 1500 * k;
    g.fillStyle = 'rgba(255,60,50,.28)'; g.strokeStyle = 'rgba(255,80,70,.9)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(tx, ty); g.arc(tx, ty, R, b - half - Math.PI / 2, b + half - Math.PI / 2); g.closePath(); g.fill(); g.stroke();
  }
  const mark = (x, z, col, label, r = 4) => { const [a, b] = P(x, z); g.fillStyle = col; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); if (label) { g.fillStyle = '#fff'; g.font = `${10 * HDPR}px ${MONO}`; g.fillText(label, a + 6, b + 3); } };
  mark(FOB.x, FOB.z, '#9fd4ff', 'BASE', 4);
  if (s096.state !== 'loaded') { const p = s096.root.position; mark(p.x, p.z, '#ff4a3d', s096.state === 'bagged' ? '096 (bagged)' : 'SCP-096', 4); }
  for (const m of team) if (m.state !== 'aboard') mark(m.pos.x, m.pos.z, '#8dffa0', null, 2.2);
  // camera footprint
  { const [a, b] = P(flir.spi.x, flir.spi.z); g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(a - 3, b - 3, 6, 6); }
  // helicopter
  { const [a, b] = P(heli.pos.x, heli.pos.z); g.save(); g.translate(a, b); g.rotate(-heli.yaw); g.fillStyle = '#ffe14d'; g.beginPath(); g.moveTo(0, -8); g.lineTo(5, 6); g.lineTo(0, 3); g.lineTo(-5, 6); g.closePath(); g.fill(); g.restore(); }
  g.restore();
  g.strokeStyle = 'rgba(141,255,160,.4)'; g.strokeRect(x0, y0, size, size);
  g.fillStyle = '#8dffa0'; g.font = `${10 * HDPR}px ${MONO}`; g.fillText('N ▲', x0 + 6, y0 + 14 * HDPR); g.fillText(`${(MAP.half * 2 / 1000).toFixed(0)} km`, x0 + size - 40 * HDPR, y0 + size - 6);
}
const MONO = '"SF Mono", Menlo, monospace';
function drawHud(fwdSpeed, vs, agl) {
  const g = hx, W = hud.width, Hh = hud.height, d = HDPR;
  g.clearRect(0, 0, W, Hh);
  if (!running) return;
  if (avert) { g.fillStyle = 'rgba(4,5,5,.94)'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#8dffa0'; g.font = `600 ${16 * d}px ${MONO}`; g.textAlign = 'center'; g.fillText('EYES DOWN, INSTRUMENTS ONLY', W / 2, Hh / 2 - 60 * d); g.textAlign = 'left'; }
  const C = '#8dffa0';
  g.fillStyle = C; g.strokeStyle = C; g.lineWidth = 1.5 * d; g.font = `${13 * d}px ${MONO}`;
  g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 3 * d;
  const cx = W / 2, cy = Hh / 2;
  if (!flir.full) {
    // attitude: horizon bar + waterline
    g.save(); g.translate(cx, cy); g.rotate(-heli.roll);
    const py = heli.pitch * 380 * d;
    g.beginPath(); g.moveTo(-180 * d, py); g.lineTo(-40 * d, py); g.moveTo(40 * d, py); g.lineTo(180 * d, py); g.stroke();
    for (const deg of [-10, 10, 20]) { const y = py - deg * Math.PI / 180 * 380 * d; g.beginPath(); g.moveTo(-60 * d, y); g.lineTo(-25 * d, y); g.moveTo(25 * d, y); g.lineTo(60 * d, y); g.stroke(); g.fillText(String(deg), 66 * d, y + 4 * d); }
    g.restore();
    g.beginPath(); g.moveTo(cx - 28 * d, cy); g.lineTo(cx - 10 * d, cy); g.lineTo(cx - 5 * d, cy + 6 * d); g.lineTo(cx, cy); g.lineTo(cx + 5 * d, cy + 6 * d); g.lineTo(cx + 10 * d, cy); g.lineTo(cx + 28 * d, cy); g.stroke();
  }
  // heading tape
  const hdg = (bearingOf(-Math.sin(heli.yaw), -Math.cos(heli.yaw)));
  g.save(); g.beginPath(); g.rect(cx - 160 * d, 14 * d, 320 * d, 34 * d); g.clip();
  for (let a = -40; a <= 40; a += 5) {
    const v = Math.round(hdg / 5) * 5 + a; const x = cx + (v - hdg) * 4 * d; const vv = (v + 360) % 360;
    g.beginPath(); g.moveTo(x, 40 * d); g.lineTo(x, vv % 10 === 0 ? 30 * d : 35 * d); g.stroke();
    if (vv % 30 === 0) { g.textAlign = 'center'; g.fillText(({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' })[vv] || String(vv / 10), x, 26 * d); }
  }
  g.restore(); g.textAlign = 'center'; g.fillText(pad3(hdg), cx, 62 * d); g.beginPath(); g.moveTo(cx, 42 * d); g.lineTo(cx - 5 * d, 48 * d); g.lineTo(cx + 5 * d, 48 * d); g.fill(); g.textAlign = 'left';
  // speed / alt boxes
  const box = (x, y, label, val) => { g.strokeRect(x, y, 108 * d, 40 * d); g.font = `${10 * d}px ${MONO}`; g.fillText(label, x + 6 * d, y + 13 * d); g.font = `600 ${17 * d}px ${MONO}`; g.fillText(val, x + 6 * d, y + 33 * d); g.font = `${13 * d}px ${MONO}`; };
  box(cx - 330 * d, cy - 20 * d, 'KIAS', String(Math.max(0, Math.round(fwdSpeed * KT))));
  box(cx + 222 * d, cy - 20 * d, 'RAD ALT FT', String(Math.round(agl * FT)));
  g.fillText(`VS ${vs >= 0 ? '+' : ''}${Math.round(vs * FT * 60)} fpm`, cx + 222 * d, cy + 38 * d);
  g.fillText(`MSL ${Math.round(heli.pos.y * FT)} ft`, cx + 222 * d, cy + 56 * d);
  g.fillText(`GS ${Math.round(Math.hypot(heli.vel.x, heli.vel.z) * KT)} kt`, cx - 330 * d, cy + 38 * d);
  // collective / torque
  const bx = 24 * d, by = Hh - 200 * d;
  g.strokeRect(bx, by, 16 * d, 150 * d); g.fillRect(bx, by + 150 * d * (1 - heli.col), 16 * d, 150 * d * heli.col);
  g.fillText(`TRQ ${Math.round(heli.col * 112)}%`, bx + 24 * d, by + 12 * d);
  g.fillText(`FUEL ${Math.floor(heli.fuel / 60)}:${String(Math.floor(heli.fuel % 60)).padStart(2, '0')}`, bx + 24 * d, by + 32 * d);
  g.fillText(heli.hover ? 'HOVER HOLD' : '', bx + 24 * d, by + 52 * d);
  g.fillText(heli.landed ? 'WOW · ON GROUND' : '', bx + 24 * d, by + 72 * d);
  const aboard = team.filter((m) => m.state === 'aboard').length;
  g.fillText(`CABIN ${aboard} OPS${s096.state === 'loaded' ? ' + SCP-096' : ''}`, bx + 24 * d, by + 92 * d);
  // distance to the current point of interest
  const goal = mission.stage === 'rtb' || mission.stage === 'preflight' ? FOB : s096.root.position;
  const gd = Math.hypot(goal.x - heli.pos.x, goal.z - heli.pos.z), gb = bearingOf(goal.x - heli.pos.x, goal.z - heli.pos.z);
  g.fillText(`${goal === FOB ? 'BASE' : 'SITE'} ${pad3(gb)}° ${(gd / 1852).toFixed(1)} nm`, bx + 24 * d, by + 112 * d);
  { const rel = ((gb - hdg + 540) % 360 - 180) * 4 * d; if (Math.abs(rel) < 160 * d) { g.beginPath(); g.moveTo(cx + rel, 52 * d); g.lineTo(cx + rel - 4 * d, 58 * d); g.lineTo(cx + rel + 4 * d, 58 * d); g.closePath(); g.fillStyle = '#9fd4ff'; g.fill(); g.fillStyle = C; } }
  // camera panel symbology
  if (flir.on && !avert) {
    const p = camPanel(); const X = p.x * d, Y = p.y * d, Wp = p.w * d, Hp = p.h * d;
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.fillStyle = '#fff'; g.lineWidth = 1 * d;
    if (!flir.full) g.strokeRect(X, Y, Wp, Hp);
    const mx = X + Wp / 2, my = Y + Hp / 2, s = 18 * d;
    g.beginPath(); g.moveTo(mx - s * 2, my); g.lineTo(mx - s / 2, my); g.moveTo(mx + s / 2, my); g.lineTo(mx + s * 2, my); g.moveTo(mx, my - s * 2); g.lineTo(mx, my - s / 2); g.moveTo(mx, my + s / 2); g.lineTo(mx, my + s * 2); g.stroke();
    g.font = `${11 * d}px ${MONO}`;
    const sr = flir.cam.position.distanceTo(flir.spi);
    g.fillText('TV  WHT', X + 8 * d, Y + 16 * d);
    g.fillText(`FOV ${flir.fov.toFixed(1)}°`, X + 8 * d, Y + 30 * d);
    g.fillText(`SR ${(sr / 1852).toFixed(2)} nm`, X + Wp - 96 * d, Y + 16 * d);
    g.fillText(`ELEV ${Math.round(flir.spi.y * FT)}`, X + Wp - 96 * d, Y + 30 * d);
    g.fillText(flir.full ? 'T: SMALL' : 'T: FULL', X + 8 * d, Y + Hp - 10 * d);
    // exposure meter
    const ew = Wp - 16 * d;
    g.strokeStyle = exposure > 0 ? '#ff6b5e' : 'rgba(255,255,255,.5)'; g.strokeRect(X + 8 * d, Y + Hp - 34 * d, ew, 8 * d);
    g.fillStyle = '#ff4a3d'; g.fillRect(X + 8 * d, Y + Hp - 34 * d, ew * clamp(exposure / 100, 0, 1), 8 * d);
    g.fillStyle = '#fff'; g.fillText('FACE EXPOSURE', X + 8 * d, Y + Hp - 40 * d);
  }
  // map
  const ms = (mapBig ? Math.min(innerWidth, innerHeight) * 0.7 : 210) * d;
  const mx0 = mapBig ? (W - ms) / 2 : W - ms - 16 * d, my0 = mapBig ? (Hh - ms) / 2 : 16 * d;
  g.shadowBlur = 0; drawMap(mx0, my0, ms); g.shadowBlur = 3 * d;
  // warnings
  const warn = [];
  if (exposure > 1 && Math.floor(mission.t * 4) % 2 === 0) warn.push(['VISUAL HAZARD: LOOK AWAY (G) / ZOOM OUT', '#ff4a3d']);
  if (!heli.landed && agl < 30 && vs < -5) warn.push(['SINK RATE', '#ffcf4a']);
  if (heli.fuel < 180) warn.push([`LOW FUEL ${Math.ceil(heli.fuel / 60)} MIN`, '#ffcf4a']);
  const dist = Math.hypot(heli.pos.x - TGT.x, heli.pos.z - TGT.z);
  if (dist > 11500) warn.push(['LEAVING THE AREA, TURN BACK', '#ffcf4a']);
  if (s096.state === 'run') warn.push([`SCP-096 INBOUND ${Math.round(s096.root.position.distanceTo(heli.pos))} m`, '#ff4a3d']);
  if (mission.stage === 'team' && mission.bag > 0 && s096.state === 'sit') warn.push([`HOOD ${Math.round(mission.bag * 100)}%`, C]);
  if (mission.stage === 'pickup' && mission.board > 0) warn.push([`LOADING ${Math.round(mission.board * 100)}%`, C]);
  g.textAlign = 'center'; g.font = `700 ${17 * d}px ${MONO}`;
  warn.forEach(([t, c], i) => { g.fillStyle = c; g.fillText(t, cx, cy + (120 + i * 26) * d); });
  g.textAlign = 'left';
}

// ───────────────────────────── simulation ─────────────────────────────
let running = false;
const WIND = new V3(2.6, 0, 3.4);           // from the north-west
let gust = new V3();
function crashOut(why) {
  if (heli.crashed) return; heli.crashed = true; heli.col = 0; sfx('lever', 1, 0.35); sfx('thunder', 0.8, 1.6);
  radio(why, 'HAMMER 2', 'red');
  setTimeout(() => endMission(false, why), 2600);
}
const _fw = new V3(), _up = new V3(), _rt = new V3();
function stepHeli(dt) {
  if (heli.crashed) { heli.vel.y -= G * dt; heli.pos.addScaledVector(heli.vel, dt); const gh = H(heli.pos.x, heli.pos.z); if (heli.pos.y < gh) { heli.pos.y = gh; heli.vel.set(0, 0, 0); } heli.roll = lerp(heli.roll, 1.4, dt); heli.rotorRPM = Math.max(0, heli.rotorRPM - dt * 0.4); return; }
  const q = heliQuat(); _fw.set(0, 0, -1).applyQuaternion(q); _up.set(0, 1, 0).applyQuaternion(q); _rt.set(1, 0, 0).applyQuaternion(q);
  const hfw = new V3(-Math.sin(heli.yaw), 0, -Math.cos(heli.yaw)), hrt = new V3(Math.cos(heli.yaw), 0, -Math.sin(heli.yaw));
  const air = heli.vel.clone().sub(WIND).sub(gust);
  const fwdSpd = air.dot(hfw), sideSpd = air.dot(hrt), hs = Math.hypot(air.x, air.z);
  let cp = (key.KeyW ? 1 : 0) - (key.KeyS ? 1 : 0), cr = (key.KeyD ? 1 : 0) - (key.KeyA ? 1 : 0);
  const yawIn = (key.KeyE ? 1 : 0) - (key.KeyQ ? 1 : 0);
  if (heli.hover && !cp && !cr) { const gv = heli.vel; cp = clamp(-gv.dot(hfw) * 0.09, -0.7, 0.7); cr = clamp(-gv.dot(hrt) * 0.09, -0.7, 0.7); }
  if (key.ShiftLeft || key.ShiftRight || key.KeyR) heli.col = Math.min(1, heli.col + 0.42 * dt);
  if (key.ControlLeft || key.ControlRight || key.KeyF) heli.col = Math.max(0, heli.col - 0.42 * dt);
  if (avert) { cp *= 0.6; cr *= 0.6; }
  // attitude (SAS attitude-command)
  const tP = heli.landed ? 0 : -cp * 0.34 + clamp(fwdSpd * 0.0012, -0.03, 0.03);
  const tR = heli.landed ? 0 : -cr * 0.52;
  heli.pitch += (tP - heli.pitch) * Math.min(1, dt * 2.0);
  heli.roll += (tR - heli.roll) * Math.min(1, dt * 2.4);
  let yr = -yawIn * 0.85;
  if (!heli.landed) yr += Math.tan(heli.roll) * G / Math.max(hs, 12) * smooth(12, 30, hs) * 0.9 - sideSpd * 0.004;
  if (!heli.landed || heli.col > 0.3) heli.yaw += yr * dt;
  // forces
  const gh = H(heli.pos.x, heli.pos.z), agl = heli.pos.y - gh;
  const ge = 1 + 0.14 * (1 - smooth(0, 15, agl));
  const etl = 1 + 0.12 * smooth(8, 22, hs);
  const dens = 1 - heli.pos.y / 32000;
  const T = heli.col * G * 1.78 * ge * etl * dens * heli.rotorRPM;
  const acc = _up.clone().multiplyScalar(T); acc.y -= G;
  acc.x -= (0.00055 * hs + 0.012) * air.x; acc.z -= (0.00055 * hs + 0.012) * air.z;
  acc.y -= 0.42 * air.y;
  heli.vel.addScaledVector(acc, dt);
  heli.pos.addScaledVector(heli.vel, dt);
  heli.fuel = Math.max(0, heli.fuel - dt * (0.75 + heli.col * 0.45));
  // ground
  const gh2 = H(heli.pos.x, heli.pos.z);
  if (heli.pos.y <= gh2) {
    const impact = -heli.vel.y, tilt = Math.max(Math.abs(heli.pitch), Math.abs(heli.roll)), sl = slopeAt(heli.pos.x, heli.pos.z), ghs = Math.hypot(heli.vel.x, heli.vel.z);
    if (!heli.landed) {
      if (impact > 4.2 || ghs > 10 || tilt > 0.32) return crashOut(impact > 4.2 ? 'Hard landing. We\'re down hard!' : 'Rolled over on touchdown!');
      if (sl > 0.32) return crashOut('Slope too steep. She\'s tipping!');
      sfx('lever', 0.9, 0.5);
    }
    heli.pos.y = gh2; heli.vel.y = Math.max(0, heli.vel.y);
    heli.vel.x *= Math.max(0, 1 - dt * 5); heli.vel.z *= Math.max(0, 1 - dt * 5);
    heli.landed = true;
  } else if (heli.pos.y > gh2 + 0.15) heli.landed = false;
  heli.landedTime = heli.landed ? heli.landedTime + dt : 0;
  // rotor strikes
  if (!heli.landed || heli.col > 0.2) {
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const x = heli.pos.x + Math.cos(a) * 8.6, z = heli.pos.z + Math.sin(a) * 8.6; if (H(x, z) > heli.pos.y + HELI_TOP - 0.8) return crashOut('Rotor strike on the hillside!'); }
    if (treeHit(heli.pos.x, heli.pos.z, heli.pos.y + 1, heli.pos.y + HELI_TOP, 7.8)) return crashOut('Rotor strike, we hit the trees!');
  }
  if (heli.fuel <= 0) { heli.rotorRPM = Math.max(0, heli.rotorRPM - dt * 0.1); if (!mission.flags.flameout) { mission.flags.flameout = true; radio('Both engines flamed out. Fuel exhausted.', 'HAMMER 2', 'red'); } }
  if (Math.hypot(heli.pos.x - TGT.x, heli.pos.z - TGT.z) > 15000 && !mission.ended) endMission(false, 'Left the operations area');
  return { fwdSpd, agl: heli.pos.y - H(heli.pos.x, heli.pos.z) };
}

function step096(dt) {
  s096.mixer.update(dt);
  const r = s096.root;
  if (s096.state === 'sit') {
    s096.nextTurn -= dt;
    if (s096.nextTurn < 7 && !s096.warned) { s096.warned = true; radio(mission.stage === 'team' ? 'Hold. It\'s moving. It\'s turning around.' : 'Acoustic array: the subject is shifting position.', mission.stage === 'team' ? 'HAMMER ACTUAL' : 'OVERWATCH', ''); }
    if (s096.nextTurn <= 0) {
      const cur = faceBearing(), sign = Math.random() < 0.5 ? -1 : 1;
      // half the time it turns toward the helicopter. It can hear the rotor
      let nb = cur + sign * (60 + Math.random() * 100);
      if (Math.random() < 0.45) nb = bearingOf(heli.pos.x - r.position.x, heli.pos.z - r.position.z) + (Math.random() - 0.5) * 40;
      s096.yawFrom = s096.yaw; s096.yawTo = yawForBearing((nb + 360) % 360);
      let dy = ((s096.yawTo - s096.yawFrom + Math.PI * 3) % (Math.PI * 2)) - Math.PI; s096.yawTo = s096.yawFrom + dy;
      s096.turnT = 0; s096.nextTurn = 48 + Math.random() * 30; s096.warned = false;
      play096('Sit 2', 0.6);
      radio(`It's settled. Now facing ${compass((nb + 360) % 360)} (${pad3((nb + 360) % 360)}).`, mission.stage === 'team' ? 'HAMMER ACTUAL' : 'OVERWATCH', '', 4.2);
    }
    if (s096.turnT < 1) { s096.turnT = Math.min(1, s096.turnT + dt / 3.6); s096.yaw = lerp(s096.yawFrom, s096.yawTo, smooth(0, 1, s096.turnT)); if (s096.turnT >= 1) play096('Sit', 0.8); }
    r.rotation.y = s096.yaw;
  } else if (s096.state === 'panic') {
    s096.panicT += dt;
    if (s096.panicT > 13) { s096.state = 'run'; play096('Run', 0.4); radio('It\'s moving. It\'s coming for the aircraft!', 'HAMMER ACTUAL', 'red'); }
  } else if (s096.state === 'run') {
    const to = new V3(heli.pos.x - r.position.x, 0, heli.pos.z - r.position.z); const d = to.length();
    if (d > 6) { to.divideScalar(d); r.position.addScaledVector(to, Math.min(d - 5, 36 * dt)); r.rotation.y = Math.atan2(to.x, to.z); }
    r.position.y = H(r.position.x, r.position.z);
    const agl = heli.pos.y - H(heli.pos.x, heli.pos.z);
    if (d < 14 && agl < 45 && !mission.ended) { mission.flags.caught = true; radio('It\'s on the airframe. It\'s inside the cabin!', 'HAMMER 2', 'red'); heli.crashed = true; heli.col = 0; setTimeout(() => endMission(false, 'SCP-096 reached the aircraft'), 2200); }
    if (d < 30) play096('Attack', 0.3); else play096('Run', 0.3);
  }
  // hood follows the head
  if (s096.bag.visible) { updHeadPos(); s096.bag.position.copy(headPos).add(new V3(0, 0.04, 0)); s096.bag.rotation.y = r.rotation.y; }
}
function trigger096(src) {
  if (s096.state !== 'sit') return;
  s096.state = 'panic'; s096.panicT = 0; mission.enragedAt = mission.t; play096('Panik', 0.3);
  radio(`Contact. It saw us. The face is on the ${src}!`, 'HAMMER 2', 'red');
  radio('It\'s screaming. Hands over its face. HAMMER, pull back, pull back!', 'HAMMER ACTUAL', 'red', 2.5);
  radio('All units: SCP-096 is in its distress phase. HAMMER 2 is the target. Stay airborne.', 'OVERWATCH', 'red', 6);
  for (const m of team) if (m.state === 'walk' || m.state === 'hood') m.state = 'retreat';
}

function stepTeam(dt) {
  const tp = s096.root.position;
  for (const m of team) {
    if (m.state === 'aboard') { m.g.visible = false; m.blind.visible = false; continue; }
    m.g.visible = true; m.blind.visible = true; m.phase += dt * 6;
    let goal = null, speed = 2.0;
    if (m.state === 'walk' || m.state === 'hood') {
      const a = Math.atan2(m.home.x - tp.x, m.home.z - tp.z) + (m.slot - 2.5) * 0.32;
      goal = new V3(tp.x + Math.sin(a) * (m.slot === 0 ? 1.2 : 2.6), 0, tp.z + Math.cos(a) * (m.slot === 0 ? 1.2 : 2.6));
    } else if (m.state === 'board' || m.state === 'retreat') { goal = heli.pos.clone(); speed = m.state === 'retreat' ? 2.6 : 1.6; }
    if (goal) {
      const to = new V3(goal.x - m.pos.x, 0, goal.z - m.pos.z); const d = to.length();
      if (d > 0.4) { to.divideScalar(d); m.pos.addScaledVector(to, Math.min(d, speed * dt)); m.g.rotation.y = Math.atan2(to.x, to.z); }
      else if (m.state === 'walk') m.state = 'hood';
      if ((m.state === 'board' || m.state === 'retreat') && d < 4.5 && heli.landed) m.state = 'aboard';
    }
    m.pos.y = H(m.pos.x, m.pos.z);
    m.g.position.set(m.pos.x, m.pos.y + (goal ? Math.abs(Math.sin(m.phase)) * 0.04 : 0), m.pos.z);
    if (m.head) { const hp = new V3(); m.head.getWorldPosition(hp); m.blind.position.copy(hp).add(new V3(0, 0.07, 0)); m.blind.rotation.y = m.g.rotation.y; }
  }
}

function stepMission(dt, info) {
  mission.t += dt;
  const st = mission.stage, d096 = Math.hypot(heli.pos.x - s096.root.position.x, heli.pos.z - s096.root.position.z);
  if (st === 'preflight' && !heli.landed && info && info.agl > 12) { mission.stage = 'transit'; advance(1); radio('HAMMER 2, Overwatch. Cleared up the valley. Follow the road north, about 3.5 nautical miles.', 'OVERWATCH'); }
  if (mission.stage === 'transit' && d096 < 1900) { mission.stage = 'locate'; advance(2); radio('Site in sight. Wreck on the left of the road. Get the camera on it, but keep it wide until you know which way it\'s facing.', 'HAMMER ACTUAL'); radio(`Last reported facing: ${compass(faceBearing())} (${pad3(faceBearing())}).`, 'OVERWATCH', '', 5); }
  if (mission.stage === 'locate' || mission.stage === 'transit') {
    if (flir.spi.distanceTo(s096.root.position) < 25 && flir.fov <= 8 && !avert) { mission.stage = 'insert'; advance(3); radio('Subject acquired on the camera. It\'s sitting by the breached cell.', 'HAMMER 2', 'crew'); radio('Copy. Put us down behind it. I want it facing away when my people get out.', 'HAMMER ACTUAL', '', 3); }
  }
  // landing to insert (allowed from 'locate' as well, players skip the camera)
  if ((mission.stage === 'insert' || mission.stage === 'locate') && heli.landed && heli.landedTime > 1.5 && d096 < 450 && s096.state === 'sit') {
    if (d096 < 90) { if (!mission.flags.tooClose) { mission.flags.tooClose = true; radio('Too close. They\'ll trip over it. Back off to at least a hundred metres.', 'HAMMER ACTUAL'); } }
    else {
      const to = new V3(heli.pos.x - s096.root.position.x, 0, heli.pos.z - s096.root.position.z).normalize();
      mission.inWedge = to.dot(faceVec()) > Math.cos(55 * Math.PI / 180);
      mission.stage = 'team'; advance(4); mission.deployedAt = heli.pos.clone();
      team.forEach((m, i) => { m.state = 'walk'; m.home = heli.pos.clone(); m.pos.set(heli.pos.x + Math.cos(heli.yaw) * 2.2 + (i - 2.5) * 0.9, 0, heli.pos.z - Math.sin(heli.yaw) * 2.2 + (i % 2) * 0.8); });
      sfx('lever', 0.6);
      radio('Doors open. Blindfolds on, hands on shoulders. Moving.', 'HAMMER ACTUAL');
      if (mission.inWedge) radio('HAMMER 2, you set down in its sightline. If it so much as lifts its head, eyes down!', 'HAMMER ACTUAL', 'red', 4);
    }
  }
  if (mission.stage === 'team') {
    const lead = team[0];
    if (lead.state === 'hood' && s096.state === 'sit') {
      if (mission.bag === 0) radio('On it. I can hear it breathing. Hood coming up.', 'HAMMER ACTUAL');
      mission.bag = Math.min(1, mission.bag + dt / 10);
      if (mission.bag >= 1) {
        s096.state = 'bagged'; s096.bag.visible = true; mission.stage = 'pickup'; advance(5); play096('Sit', 0.6);
        radio('Hood on. Hood is ON. Subject is covered and quiet.', 'HAMMER ACTUAL');
        radio('Good work, HAMMER. Bring it home.', 'OVERWATCH', '', 3.5);
        radio('HAMMER 2, set down close. Within seventy metres, we\'ll walk it in.', 'HAMMER ACTUAL', '', 6);
        team.forEach((m) => { m.state = 'hood'; });
      }
    }
  }
  if (mission.stage === 'pickup') {
    if (heli.landed && d096 < 70) {
      if (mission.board === 0) { radio('Walking it to you. Keep the rotor turning.', 'HAMMER ACTUAL'); team.forEach((m) => { m.state = 'board'; }); }
      mission.board = Math.min(1, mission.board + dt / 9);
      const r = s096.root.position; const to = new V3(heli.pos.x - r.x, 0, heli.pos.z - r.z); const dd = to.length();
      if (dd > 4) { to.divideScalar(dd); r.addScaledVector(to, Math.min(dd, 1.2 * dt)); r.y = H(r.x, r.z); s096.root.rotation.y = Math.atan2(to.x, to.z); play096('Walk', 0.5); }
      if (mission.board >= 1) {
        s096.state = 'loaded'; s096.root.visible = false; s096.bag.visible = false; team.forEach((m) => { m.state = 'aboard'; });
        mission.stage = 'rtb'; advance(6); sfx('lever', 0.6);
        radio('Subject aboard and strapped down. Everyone\'s in. Go, go.', 'HAMMER ACTUAL');
        radio('Copy, HAMMER 2. Base pad is clear. Containment team standing by.', 'OVERWATCH', '', 4);
      }
    } else if (mission.board > 0 && !heli.landed) { mission.board = Math.max(0, mission.board - dt / 4); }
  }
  if (mission.stage === 'rtb' && heli.landed && heli.landedTime > 2 && Math.hypot(heli.pos.x - FOB.x, heli.pos.z - FOB.z) < 18) endMission(true, 'SCP-096 recontained');
  // enraged with nowhere to go: fuel
  if (heli.fuel <= 0 && heli.landed && !mission.ended && s096.state !== 'run') endMission(false, 'Out of fuel');
}

// ───────────────────────────── cameras ─────────────────────────────
const camPos = new V3(heli.pos.x, heli.pos.y + 8, heli.pos.z + 30);
function updateCamera(dt) {
  heliRoot.position.copy(heli.pos); heliRoot.quaternion.copy(heliQuat());
  heliRoot.updateMatrixWorld(true);
  if (camMode === 'chase') {
    if (!dragging) { camYaw *= Math.pow(0.6, dt); }
    const yaw = heli.yaw + camYaw, dist = 24;
    const want = new V3(heli.pos.x + Math.sin(yaw) * dist * Math.cos(camPitch), heli.pos.y + 4 + Math.sin(camPitch) * dist, heli.pos.z + Math.cos(yaw) * dist * Math.cos(camPitch));
    const gmin = H(want.x, want.z) + 2; if (want.y < gmin) want.y = gmin;
    camPos.lerp(want, 1 - Math.pow(0.002, dt));
    camera.position.copy(camPos); camera.lookAt(heli.pos.x, heli.pos.y + 3, heli.pos.z); camera.fov = 60;
  } else {
    const p = new V3(0, 1.9, -9.6).applyMatrix4(heliRoot.matrixWorld);
    camera.position.copy(p);
    const q = heliQuat().clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-camPitch * 0.6 + 0.07, camYaw, 0, 'YXZ')));
    camera.quaternion.copy(q); camera.fov = 70;
  }
  camera.updateProjectionMatrix();
  // nose camera
  const pod = podLocal.clone().applyMatrix4(heliRoot.matrixWorld);
  flir.cam.position.copy(pod);
  const sx = (key.ArrowRight ? 1 : 0) - (key.ArrowLeft ? 1 : 0), sz = (key.ArrowUp ? 1 : 0) - (key.ArrowDown ? 1 : 0);
  if (key.KeyZ) flir.fov = Math.max(1.2, flir.fov * Math.pow(0.45, dt));
  if (key.KeyX) flir.fov = Math.min(40, flir.fov * Math.pow(2.2, dt));
  if (sx || sz) {
    const look = flir.spi.clone().sub(pod); const dist = look.length();
    const fwdH = new V3(look.x, 0, look.z).normalize(), rgt = new V3(-fwdH.z, 0, fwdH.x);
    const rate = dist * Math.tan(flir.fov * Math.PI / 360) * 1.1;
    flir.spi.addScaledVector(rgt, sx * rate * dt).addScaledVector(fwdH, sz * rate * dt);
  }
  flir.spi.y = H(flir.spi.x, flir.spi.z) + 0.8;
  flir.cam.fov = flir.fov; flir.cam.aspect = 4 / 3; flir.cam.updateProjectionMatrix();
  flir.cam.lookAt(flir.spi);
  // shadows follow the action
  const focus = camera.position.distanceTo(heli.pos) < 400 ? heli.pos : flir.spi;
  sun.position.copy(focus).addScaledVector(SUN_DIR, 400); sun.target.position.copy(focus); sun.target.updateMatrixWorld();
}

// ───────────────────────────── frame ─────────────────────────────
let last = performance.now(), fps = 60, info = { fwdSpd: 0, agl: 0 }, prevY = heli.pos.y;
function simulate(dt) {
  if (!running || paused || mission.ended) return;
  avert = !!key.KeyG;
  gust.lerp(new V3((vnoise(mission.t * 0.3, 1) - 0.5) * 4, 0, (vnoise(2, mission.t * 0.3) - 0.5) * 4), dt);
  const r = stepHeli(dt); if (r) info = r;
  step096(dt); stepTeam(dt); stepMission(dt, info);
  // the rule
  const p = camPanel();
  expoMain = avert ? { e: 0, px: 0 } : exposureFrom(camera, innerHeight);
  expoCam = avert || !flir.on ? { e: 0, px: 0 } : exposureFrom(flir.cam, p.h);
  const e = expoMain.e + expoCam.e;
  if (e > 0) exposure = Math.min(100, exposure + Math.min(70, e * 45) * dt); else exposure = Math.max(0, exposure - 16 * dt);
  heli.maxExpo = Math.max(heli.maxExpo, exposure);
  if (exposure > 1 && Math.floor(mission.t * 5) !== Math.floor((mission.t - dt) * 5)) beep(600 + exposure * 8, 0.05, 0.04);
  if (exposure >= 100) trigger096(expoCam.e > expoMain.e ? 'camera feed' : 'canopy');
  // strobe blink
  strobe.visible = s096.state !== 'loaded' && (mission.t % 1.1) < 0.09;
  // dust under the rotor
  dust(dt, info.agl);
  pumpRadio();
}
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now; fps = lerp(fps, 1 / Math.max(dt, 1e-3), 0.05);
  simulate(dt); render(dt);
  requestAnimationFrame(frame);
}
function render(dt) {
  updateCamera(dt);
  if (rotorPivot) { rotorPivot.rotation.y -= heli.rotorRPM * 27 * dt; rotorPivot.userData.disc.material.opacity = 0.25 + heli.rotorRPM * 0.6; }
  if (tailPivot) tailPivot.rotation.x += heli.rotorRPM * 120 * dt;
  renderer.setRenderTarget(null); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  if (flir.full && running && !avert) {
    renderer.setRenderTarget(camRT); renderer.render(scene, flir.cam); renderer.setRenderTarget(null);
    eoMat.uniforms.uTime.value = performance.now() / 1000; renderer.render(eoScene, eoCam);
  } else {
    renderer.render(scene, camera);
    if (running && flir.on && !avert) {
      renderer.setRenderTarget(camRT); renderer.render(scene, flir.cam); renderer.setRenderTarget(null);
      const p = camPanel(); renderer.setScissorTest(true); renderer.setScissor(p.x, innerHeight - p.y - p.h, p.w, p.h); renderer.setViewport(p.x, innerHeight - p.y - p.h, p.w, p.h);
      eoMat.uniforms.uTime.value = performance.now() / 1000; renderer.render(eoScene, eoCam);
      renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
    }
  }
  const vs = (heli.pos.y - prevY) / Math.max(dt, 1e-3); prevY = heli.pos.y;
  drawHud(info.fwdSpd, vs, heli.pos.y - H(heli.pos.x, heli.pos.z));
  updateAudio(dt, Math.abs(info.fwdSpd));
}

// dust kicked up by the rotor wash
const dustMat = new THREE.SpriteMaterial({ map: glowTex, color: 0x9c8f78, transparent: true, depthWrite: false, opacity: 0.35 });
const dusts = [];
for (let i = 0; i < 70; i++) { const s = new THREE.Sprite(dustMat.clone()); s.visible = false; scene.add(s); dusts.push({ s, life: 0, v: new V3() }); }
let dustAcc = 0;
function dust(dt, agl) {
  const k = (1 - smooth(4, 26, agl)) * heli.col * heli.rotorRPM;
  dustAcc += k * dt * 40;
  while (dustAcc > 1) {
    dustAcc--; const p = dusts.find((d) => d.life <= 0); if (!p) break;
    const a = Math.random() * Math.PI * 2; const r = 4 + Math.random() * 6;
    p.s.position.set(heli.pos.x + Math.cos(a) * r, H(heli.pos.x, heli.pos.z) + 0.8, heli.pos.z + Math.sin(a) * r);
    p.v.set(Math.cos(a) * (8 + Math.random() * 8), 1 + Math.random() * 2, Math.sin(a) * (8 + Math.random() * 8)); p.life = 1; p.s.visible = true;
  }
  for (const p of dusts) {
    if (p.life <= 0) continue; p.life -= dt / 2.4; p.s.position.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - dt * 0.8);
    const sc = 3 + (1 - p.life) * 9; p.s.scale.set(sc, sc, sc); p.s.material.opacity = Math.max(0, p.life) * 0.3; if (p.life <= 0) p.s.visible = false;
  }
}

// ───────────────────────────── flow ─────────────────────────────
function setPause(v) { paused = v; $('#pause').classList.toggle('hidden', !v); if (audio.ctx) v ? audio.ctx.suspend() : audio.ctx.resume(); }
$('#resume').onclick = () => setPause(false);
$('#restart2').onclick = () => location.reload();
async function start(opts = {}) {
  $('#title').classList.add('hidden'); $('#obj').classList.remove('hidden');
  await startAudio(!!opts.mute);
  running = true; renderObj();
  radio('HAMMER 2, Overwatch. Six Nu-7 operators aboard, hood packed. You are cleared off the pad.', 'OVERWATCH');
  radio('Collective up (Shift) to lift. H gives you hover hold if you need it.', 'CREW CHIEF', 'crew', 4);
  radio('Remember the rule. Nobody looks at its face. Not with your eyes, not on the camera.', 'HAMMER ACTUAL', '', 8);
  if (audio.ctx) setTimeout(() => sfx('thunder', 0.25), 15000);
}
$('#go').onclick = () => start();
$('#go').disabled = false; $('#go').textContent = 'BEGIN MISSION'; loadEl.textContent = 'Ready. Headphones recommended.';

function grade() {
  if (!mission.flags.success) return '—';
  let s = 100 - heli.maxExpo * 0.6 - (mission.inWedge ? 15 : 0) + Math.min(10, heli.fuel / 60);
  return s > 92 ? 'A' : s > 78 ? 'B' : s > 60 ? 'C' : 'D';
}
function endMission(ok, why) {
  if (mission.ended) return; mission.ended = true; mission.flags.success = ok; running = true;
  const mm = Math.floor(mission.t / 60), ss = String(Math.floor(mission.t % 60)).padStart(2, '0');
  const caught = mission.flags.caught || s096.state === 'run' || s096.state === 'panic';
  const lines = ok
    ? 'SCP-096 was hooded by MTF Nu-7 without visual contact and flown to the forward base, where it was transferred to a replacement containment cell. No further casualties.'
    : caught ? `Visual contact was made with the face of SCP-096 at T+${Math.floor(mission.enragedAt / 60)}:${String(Math.floor(mission.enragedAt % 60)).padStart(2, '0')}. The subject entered its distress phase and then travelled to the aircraft. HAMMER 2 is lost. <span class="bar">████████████████ ███ █████</span>. Order 05-ΔS remains open.`
      : `Recovery was not completed: ${why.toLowerCase()}. SCP-096 remains uncontained in the Kettle Range. A second recovery team is being assembled.`;
  $('#endDoc').innerHTML = `
    <div class="hdr"><svg width="40" height="40" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="#16140f" stroke-width="7"/><circle cx="50" cy="50" r="17" fill="none" stroke="#16140f" stroke-width="7"/></svg>
    <div><div class="t">SCP FOUNDATION · INCIDENT REPORT 096-ΔS</div><div class="s">MTF NU-7 “HAMMER DOWN”</div></div></div>
    <div class="res" style="color:${ok ? '#1d5b2a' : '#a32018'}">${ok ? 'SCP-096 RECONTAINED' : 'RECOVERY FAILED'}</div>
    <p>${lines}</p>
    <table>
      <tr><td>Outcome</td><td>${why}</td></tr>
      <tr><td>Mission time</td><td>${mm}:${ss}</td></tr>
      <tr><td>Peak face exposure</td><td>${Math.round(heli.maxExpo)}%</td></tr>
      <tr><td>Insertion</td><td>${mission.deployedAt ? (mission.inWedge ? 'inside the subject\'s sightline' : 'behind the subject') : 'not completed'}</td></tr>
      <tr><td>Fuel remaining</td><td>${Math.floor(heli.fuel / 60)} min</td></tr>
      <tr><td>Crew rating</td><td>${grade()}</td></tr>
    </table>
    <div class="btns"><button class="btn" onclick="location.reload()">FLY AGAIN</button></div>`;
  setTimeout(() => { $('#end').classList.remove('hidden'); if (audio.ctx) audio.ctx.suspend(); }, ok ? 1500 : 400);
}

// ───────────────────────────── test hooks ─────────────────────────────
window.__game = {
  start, heli, s096, mission, flir, team, key, TGT, FOB, STROBE, H, camera,
  get exposure() { return exposure; }, get expo() { return { main: expoMain, cam: expoCam }; },
  step(sec = 1, dt = 1 / 30) { const n = Math.round(sec / dt); for (let i = 0; i < n; i++) simulate(dt); render(dt); return this.snap(); },
  snap() { return { stage: mission.stage, obj: mission.objIdx, t: +mission.t.toFixed(1), pos: heli.pos.toArray().map((v) => +v.toFixed(1)), agl: +(heli.pos.y - H(heli.pos.x, heli.pos.z)).toFixed(1), col: +heli.col.toFixed(2), landed: heli.landed, crashed: heli.crashed, s096: s096.state, face: Math.round(faceBearing()), exposure: +exposure.toFixed(1), ended: mission.ended, bag: +mission.bag.toFixed(2), board: +mission.board.toFixed(2), fuel: Math.round(heli.fuel) }; },
  trigger: trigger096, setFace(b) { s096.yaw = s096.yawTo = yawForBearing(b); s096.root.rotation.y = s096.yaw; },
};
requestAnimationFrame(frame);
if (QS.has('autostart')) start({ mute: QS.has('mute') });
