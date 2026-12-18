// HAMMER DOWN — SCP-096 recovery. UH-60M flight, blindfolded MTF team, never see its face.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Score, moodFor } from './music.js';   // "Eyes Down", the mission score
import { createBreach } from './breach.js';     // the other four: 173, 939, 106, 682

const V3 = THREE.Vector3;
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const G = 9.81, FT = 3.28084, KT = 1.94384;
const QS = new URLSearchParams(location.search);
let BR = null;                 // the breach (173, 939, 106, 682), created once the world exists
// shared by the procedural posing (operators, the transport survivor)
const _dq = new THREE.Quaternion(), _dq2 = new THREE.Quaternion(), _pq = new THREE.Quaternion();
const AX = new V3(1, 0, 0), AY = new V3(0, 1, 0), AZ = new V3(0, 0, 1);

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
// the rest of the Site-64 breach: where each loose entity is (north is −z)
const S173 = new V3(roadX(-2450) - 170, 0, -2450);       // Site-64 itself, the yard
const S939 = new V3(roadX(2700) + 430, 0, 2700);         // pump station in the forest, east
const S106 = new V3(roadX(8800) - 140, 0, 8800);         // Annex C, south of the base
const S682 = new V3(valleyX(4300) - 1500, 0, 4300);      // 682's lair, up in the western hills
const BASIN = new V3(roadX(3000) - 650, 0, 3000);        // the acid tank, west of the road
const S2006 = new V3(roadX(7400) - 250, 0, 7400);        // the old Kettle drive-in, a kilometre south of the base
const HT = rawH(TGT.x, TGT.z), HF = rawH(FOB.x, FOB.z);
// flattened pads: [centre, height, full-flat radius, blend-out radius]
const FLATS = [[S173, 140, 330], [S939, 55, 140], [S106, 90, 230], [BASIN, 70, 200], [S2006, 95, 210]].map(([c, r0, r1]) => ({ c, h: rawH(c.x, c.z), r0, r1 }));
function H(x, z) {
  let h = rawH(x, z);
  const dt = Math.hypot(x - TGT.x, z - TGT.z); h = HT + (h - HT) * smooth(150, 480, dt);
  const df = Math.hypot(x - FOB.x, z - FOB.z); h = HF + (h - HF) * smooth(110, 320, df);
  for (const f of FLATS) { const d = Math.hypot(x - f.c.x, z - f.c.z); if (d < f.r1) h = f.h + (h - f.h) * smooth(f.r0, f.r1, d); }
  return h;
}
TGT.y = H(TGT.x, TGT.z); FOB.y = H(FOB.x, FOB.z);
for (const c of [S173, S939, S106, S682, BASIN, S2006]) c.y = H(c.x, c.z);
// open ground around each site: [centre, clear radius]
const CLEARINGS = [[S173, 270], [S939, 62], [S106, 170], [BASIN, 150], [S2006, 150]];
const clearOf = (x, z) => { let k = 1; for (const [c, r] of CLEARINGS) k *= smooth(r, r + 45, Math.hypot(x - c.x, z - c.z)); return k; };
const inClearing = (x, z) => CLEARINGS.some(([c, r]) => Math.hypot(x - c.x, z - c.z) < r);
function slopeAt(x, z) { const e = 3; const dx = H(x + e, z) - H(x - e, z), dz = H(x, z + e) - H(x, z - e); return Math.hypot(dx, dz) / (2 * e); }
const bearingOf = (dx, dz) => (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
const compass = (b) => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(b / 45) % 8];
const pad3 = (n) => String(Math.round(n) % 360).padStart(3, '0');

// ───────────────────────────── graphics quality ─────────────────────────────
const GFX = (() => { let q = QS.get('q'); try { q = q || localStorage.getItem('hd-gfx'); } catch (e) { /* private mode */ } return ['low', 'medium', 'high'].includes(q) ? q : 'high'; })();
const HI = GFX === 'high', LOW = GFX === 'low';
const POST = !LOW;

// ───────────────────────────── renderer / scene ─────────────────────────────
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !POST, powerPreference: 'high-performance' });
const MAX_PR = Math.min(devicePixelRatio, HI ? 1.6 : LOW ? 1 : 1.3);
let pr = MAX_PR;
renderer.setPixelRatio(pr);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.82;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;   // once per frame, not per camera
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.5, 60000);
const sun = new THREE.DirectionalLight(0xfff1df, 2.4);
sun.castShadow = true; sun.shadow.mapSize.set(HI ? 4096 : 2048, HI ? 4096 : 2048);
Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 10, far: 1200 });
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.5; sun.shadow.radius = 2;
scene.add(sun, sun.target);
const SUN_DIR = new V3(-0.45, 0.62, 0.35).normalize();      // replaced by the sun found in the sky photo

// ───────────────────────────── loading ─────────────────────────────
const loadEl = $('#load'); let loaded = 0; const TOTAL = 19;
const tick = (what) => { loaded++; loadEl.textContent = `loading ${what} … ${loaded}/${TOTAL}`; };
const gltfL = new GLTFLoader(), texL = new THREE.TextureLoader();
const glb = (n) => gltfL.loadAsync(`./assets/models/${n}.glb`).then((g) => { tick(n); return g; });
const tex = (p, srgb = true) => texL.loadAsync(p).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; tick(p.split('/').pop()); return t; });
const hdr = new RGBELoader().setDataType(THREE.FloatType).loadAsync('./assets/hdri/kloofendal_28d_misty_puresky_2k.hdr').then((t) => { tick('sky'); return t; });
const TX = './assets/textures/';

const [gHeli, g096, gGuard, gHaz, g173, g106, g939, g682, tFloor, tRock, tDirt, tFloorN, tSky, tMeadow, tMeadowN, tCliff, tCliffN, tSnow] = await Promise.all([
  glb('uh60'), glb('scp-096'), glb('guard'), glb('hazmat'), glb('scp-173'), glb('scp-106'), glb('scp-939'), glb('scp-682'),
  tex(TX + 'forest_floor/forest_floor_diff_2k.jpg'), tex(TX + 'rock_face_03/rock_face_03_diff_2k.jpg'),
  tex(TX + 'burned_ground_01/burned_ground_01_diff_2k.jpg'), tex(TX + 'forest_floor/forest_floor_nor_gl_2k.jpg', false), hdr,
  tex(TX + 'aerial_grass_rock/aerial_grass_rock_diff_2k.jpg'), tex(TX + 'aerial_grass_rock/aerial_grass_rock_nor_gl_2k.jpg', false),
  tex(TX + 'aerial_rocks_02/aerial_rocks_02_diff_2k.jpg'), tex(TX + 'aerial_rocks_02/aerial_rocks_02_nor_gl_2k.jpg', false),
  tex(TX + 'snow_field_aerial/snow_field_aerial_col_2k.jpg'),
]).catch((e) => { loadEl.textContent = 'Could not load: ' + e.message; throw e; });
// real models: the photoscanned fir baked to an impostor atlas, the military base pack, Poly Haven props
const PROP_NAMES = ['rock_moss_set_01', 'rock_moss_set_02', 'fern_02', 'dead_tree_trunk', 'tree_stump_01', 'dry_branches_medium_01', 'old_tyre', 'rusted_wheel_rim_01', 'metal_jerrycan_green',
  'old_military_crate', 'wooden_military_crate', 'ammo_box', 'portable_generator', 'flood_lights', 'concrete_road_barrier_02', 'medical_box', 'Barrel_01'];
loadEl.textContent = 'loading terrain props …';
const [tFirCol, tFirNor, firMeta, gMil, ...propScenes] = await Promise.all([
  texL.loadAsync('./assets/textures/trees/fir_col.png'), texL.loadAsync('./assets/textures/trees/fir_nor.jpg'), fetch('./assets/textures/trees/fir.json').then((r) => r.json()),
  gltfL.loadAsync('./assets/models/milbase.glb'),
  ...PROP_NAMES.map((n) => gltfL.loadAsync(`./assets/models/props/${n}.glb`).then((g) => g.scene)),
]).catch((e) => { loadEl.textContent = 'Could not load: ' + e.message; throw e; });
const PROPS = Object.fromEntries(PROP_NAMES.map((n, i) => [n, propScenes[i]]));
tFirCol.colorSpace = THREE.SRGBColorSpace; tFirCol.anisotropy = 8; tFirNor.anisotropy = 8;
tSky.mapping = THREE.EquirectangularReflectionMapping;
const heliDiffuse = await gHeli.parser.getDependency('texture', 0); heliDiffuse.colorSpace = THREE.SRGBColorSpace; heliDiffuse.anisotropy = 8;
scene.background = tSky; scene.environment = tSky;
scene.backgroundIntensity = 1.0; scene.environmentIntensity = 0.75;

// ───────────────────────────── sky: find the sun in the photo, match light + haze to it ─────────────────────────────
const SKY = (function analyzeSky(t) {
  const { data, width: w, height: h } = t.image;
  const lum = (i) => data[i * 4] * 0.2126 + data[i * 4 + 1] * 0.7152 + data[i * 4 + 2] * 0.0722;
  let best = -1, bi = 0;
  for (let i = 0; i < w * h; i++) { const l = lum(i); if (l > best) { best = l; bi = i; } }
  const dirOf = (px, py) => { const u = (px + 0.5) / w, v = 1 - (py + 0.5) / h; const el = (v - 0.5) * Math.PI, az = (u - 0.5) * Math.PI * 2; return new V3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)); };
  const sunTex = dirOf(bi % w, Math.floor(bi / w));
  // horizon band colour, overall and toward the sun
  const all = new V3(), toward = new V3(); let na = 0, nt = 0;
  const azSun = Math.atan2(sunTex.z, sunTex.x);
  for (let py = 0; py < h; py++) {
    const el = (1 - (py + 0.5) / h - 0.5) * 180; if (el < 0.5 || el > 5) continue;
    for (let px = 0; px < w; px++) {
      const i = (py * w + px) * 4; const c = new V3(data[i], data[i + 1], data[i + 2]);
      all.add(c); na++;
      const az = ((px + 0.5) / w - 0.5) * Math.PI * 2; let dA = Math.abs(az - azSun); dA = Math.min(dA, Math.PI * 2 - dA);
      if (dA < 0.3) { toward.add(c); nt++; }
    }
  }
  all.divideScalar(na); toward.divideScalar(Math.max(1, nt));
  // turn the sky so the sun sits behind the pilot's left shoulder on the way out (south-west), low and raking
  const want = Math.atan2(0.55, -0.62);                       // azimuth (atan2(z, x)) of the sun direction we want
  const rot = want - azSun;
  const sunW = sunTex.clone().applyAxisAngle(new V3(0, 1, 0), -rot);
  let sunCol = new V3(); { const px = bi % w, py = Math.floor(bi / w); let n = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = (px + dx + w) % w, y = clamp(py + dy, 0, h - 1); const i = (y * w + x) * 4; sunCol.add(new V3(data[i], data[i + 1], data[i + 2])); n++; } sunCol.divideScalar(n); }
  sunCol.divideScalar(Math.max(sunCol.x, sunCol.y, sunCol.z));
  return { sunW, elev: Math.asin(sunTex.y) * 180 / Math.PI, rot, horizon: all, towardSun: toward, sunCol, peak: best };
})(tSky);
scene.backgroundRotation.y = scene.environmentRotation.y = -SKY.rot;   // three samples the sky with the inverse rotation
SUN_DIR.copy(SKY.sunW).normalize();
if (SUN_DIR.y < 0.3) { SUN_DIR.y = 0.3; SUN_DIR.normalize(); }    // keep the valley floor out of permanent shade
sun.color.setRGB(SKY.sunCol.x, lerp(SKY.sunCol.y, 0.9, 0.3), lerp(SKY.sunCol.z, 0.78, 0.4));
const FOG_COL = new THREE.Color(SKY.horizon.x, SKY.horizon.y, SKY.horizon.z);
const FOG_SUN = new THREE.Color(SKY.towardSun.x, SKY.towardSun.y, SKY.towardSun.z);
// height fog: density at the valley floor, thinning with altitude, glowing toward the sun
const FOG_BASE = 780, FOG_DENS = 1 / 30000, FOG_FALL = 1 / 650;
scene.fog = new THREE.Fog(FOG_COL, FOG_DENS, FOG_FALL);
{
  const v = (c) => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
  const sd = `vec3(${SUN_DIR.x.toFixed(4)}, ${SUN_DIR.y.toFixed(4)}, ${SUN_DIR.z.toFixed(4)})`;
  THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif';
  THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogW = transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz);\n#endif';
  THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying vec3 vFogW;\n#endif';
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  { vec3 fd = vFogW - cameraPosition; float fl = length(fd); vec3 rd = fd / max(fl, 1e-3);
    float b = fogFar; float ry = abs(rd.y) < 1e-4 ? 1e-4 : rd.y;
    float od = fogNear * exp(-(cameraPosition.y - ${FOG_BASE.toFixed(1)}) * b) * (1.0 - exp(-fl * ry * b)) / (ry * b);
    od += fl * 0.0000055;
    float fa = 1.0 - exp(-od);
    float sa = pow(max(dot(rd, ${sd}), 0.0), 4.0);
    vec3 fc = mix(fogColor, ${v(FOG_SUN)} * 1.05, sa * 0.85);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, fa); }
#endif`;
}

// ───────────────────────────── where the forest is ─────────────────────────────
const TREE_LINE = 1700;
const CLEAR_R = 425;          // open meadow around the wreck: room to land 100–400 m out
function forestAt(x, z, y, slope) {
  let f = vnoise(x / 340 + 11.3, z / 340 - 4.1) * 0.72 + vnoise(x / 75, z / 75) * 0.28;
  f -= smooth(TREE_LINE - 250, TREE_LINE + 150, y) * 0.5;
  let d = smooth(0.4, 0.5, f) * (1 - smooth(0.5, 0.68, slope));
  d *= smooth(CLEAR_R, CLEAR_R + 90, Math.hypot(x - TGT.x, z - TGT.z)) * smooth(140, 200, Math.hypot(x - FOB.x, z - FOB.z)) * smooth(9, 18, Math.abs(x - roadX(z))) * clearOf(x, z);
  d = Math.min(1, d * (1 + 0.8 * (1 - smooth(120, 420, Math.hypot(x - S939.x, z - S939.z)))));   // the pump station sits in deep forest
  return d;
}

// ───────────────────────────── baked terrain light: sun shadow from the mountains, sky occlusion, forest cover ─────────────────────────────
const TER = { cx: (TGT.x + FOB.x) / 2, cz: 3000, S: 17000 };
const BK = (function bake() {
  const n = HI ? 768 : 512, size = TER.S * 2, x0 = TER.cx - TER.S, z0 = TER.cz - TER.S, cell = size / n;
  const hgt = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) hgt[j * n + i] = H(x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell);
  const hAt = (x, z) => {
    const fx = clamp((x - x0) / cell - 0.5, 0, n - 1.001), fz = clamp((z - z0) / cell - 0.5, 0, n - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * n + i;
    return (hgt[k] * (1 - u) + hgt[k + 1] * u) * (1 - v) + (hgt[k + n] * (1 - u) + hgt[k + n + 1] * u) * v;
  };
  const sh = Math.hypot(SUN_DIR.x, SUN_DIR.z), sx = SUN_DIR.x / sh, sz = SUN_DIR.z / sh, tanE = SUN_DIR.y / sh;
  // summed-area table for local averages
  const sat = new Float64Array((n + 1) * (n + 1));
  for (let j = 0; j < n; j++) { let row = 0; for (let i = 0; i < n; i++) { row += hgt[j * n + i]; sat[(j + 1) * (n + 1) + i + 1] = sat[j * (n + 1) + i + 1] + row; } }
  const avg = (i, j, r) => { const a = Math.max(0, i - r), b = Math.min(n, i + r + 1), c = Math.max(0, j - r), d = Math.min(n, j + r + 1); return (sat[d * (n + 1) + b] - sat[c * (n + 1) + b] - sat[d * (n + 1) + a] + sat[c * (n + 1) + a]) / ((b - a) * (d - c)); };
  const out = new Uint8Array(n * n * 4), forest = new Float32Array(n * n);
  const radii = [2, 6, 18].map((r) => Math.max(1, Math.round(r * 768 / n)));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, x = x0 + (i + 0.5) * cell, z = z0 + (j + 0.5) * cell, h0 = hgt[k];
    let res = 1, t = cell * 0.7;
    for (let s = 0; s < 34 && t < 7000; s++) { const hs = hAt(x + sx * t, z + sz * t); res = Math.min(res, 7 * (h0 + 2 + t * tanE - hs) / t); if (res < -0.2) break; t *= 1.17; }
    const vis = smooth(-0.1, 1, res);
    let occ = 0; const w = [0.4, 0.35, 0.25];
    radii.forEach((r, q) => { occ += w[q] * clamp((avg(i, j, r) - h0) / (r * cell * 0.3), 0, 1); });
    const ao = 1 - occ * 0.8;
    const gx = (hgt[j * n + Math.min(n - 1, i + 1)] - hgt[j * n + Math.max(0, i - 1)]) / (2 * cell), gz = (hgt[Math.min(n - 1, j + 1) * n + i] - hgt[Math.max(0, j - 1) * n + i]) / (2 * cell);
    const f = forestAt(x, z, h0, Math.hypot(gx, gz)); forest[k] = f;
    out[k * 4] = vis * 255; out[k * 4 + 1] = ao * 255; out[k * 4 + 2] = f * 255; out[k * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(out, n, n, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const sample = (x, z, c) => { const fx = clamp((x - x0) / cell - 0.5, 0, n - 1.001), fz = clamp((z - z0) / cell - 0.5, 0, n - 1.001); const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = (j * n + i) * 4; const o = out; return ((o[k + c] * (1 - u) + o[k + 4 + c] * u) * (1 - v) + (o[k + n * 4 + c] * (1 - u) + o[k + n * 4 + 4 + c] * u) * v) / 255; };
  return { tex: t, x0, z0, size, sample };
})();

// ───────────────────────────── terrain mesh ─────────────────────────────
const uTime = { value: 0 };
function buildTerrain() {
  const N = HI ? 520 : 420, S = TER.S, A = 0.11, cx = TER.cx, cz = TER.cz;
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
  const mat = new THREE.MeshStandardMaterial({ map: tFloor, roughness: 0.96, metalness: 0, envMapIntensity: 0.7 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      meadowMap: { value: tMeadow }, meadowN: { value: tMeadowN }, cliffMap: { value: tCliff }, cliffN: { value: tCliffN }, rockMap: { value: tRock },
      snowMap: { value: tSnow }, dirtMap: { value: tDirt }, floorN: { value: tFloorN }, bakeMap: { value: BK.tex },
      bakeO: { value: new THREE.Vector2(BK.x0, BK.z0) }, bakeS: { value: BK.size },
      uTGT: { value: new THREE.Vector2(TGT.x, TGT.z) }, uFOB: { value: new THREE.Vector2(FOB.x, FOB.z) },
    });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying vec3 vWN;
      uniform sampler2D meadowMap, meadowN, cliffMap, cliffN, rockMap, snowMap, dirtMap, floorN, bakeMap; uniform vec2 bakeO, uTGT, uFOB; uniform float bakeS;
      float valleyX(float z){ return 650.0*sin(z/3700.0) + 300.0*sin(z/1300.0+1.3); }
      vec4 tBake; float tRockK, tRoad, tSnowK, tCanopy, tNear, tFC; vec3 tW3;
      vec3 tri(sampler2D t, vec3 p, float s){ return texture2D(t, p.zy/s).rgb*tW3.x + texture2D(t, p.xz/s).rgb*tW3.y + texture2D(t, p.xy/s).rgb*tW3.z; }`)
      .replace('#include <map_fragment>', `
      float camD = length(vWP - cameraPosition);
      tBake = texture2D(bakeMap, (vWP.xz - bakeO) / bakeS);
      tW3 = pow(abs(vWN), vec3(4.0)); tW3 /= (tW3.x + tW3.y + tW3.z);
      float slope = 1.0 - clamp(vWN.y, 0.0, 1.0);
      float m1 = texture2D(meadowMap, vWP.xz/2300.0 + 0.37).g, m2 = texture2D(cliffMap, vWP.xz/810.0).r, m3 = texture2D(meadowMap, vWP.xz/420.0).r;
      // open ground: aerial grass/moss, with forest litter close up
      vec3 meadow = mix(texture2D(meadowMap, vWP.xz/34.0).rgb, texture2D(meadowMap, vWP.xz/139.0 + 0.5).rgb, 0.5);
      meadow = mix(meadow, meadow * vec3(0.74, 0.97, 0.66), 0.55 + 0.45*m3) * (0.8 + 0.4*m1);
      tNear = 1.0 - smoothstep(30.0, 110.0, camD);
      vec3 litter = texture2D(map, vWP.xz/4.0).rgb;
      meadow = mix(meadow, mix(meadow, litter * vec3(0.95, 1.0, 0.8), 0.45), tNear);
      // forest: from the air a dark, lumpy spruce canopy; close up, needle litter in shade
      float edgeN = texture2D(meadowMap, vWP.xz/180.0).g * 0.6 + texture2D(cliffMap, vWP.xz/47.0).r * 0.4;
      float fc = smoothstep(0.25, 0.65, tBake.b + (edgeN - 0.5) * 0.55); tFC = fc;
      // individual crowns: bright sunlit tops, dark gaps between them
      float crowns = texture2D(meadowMap, vWP.xz/8.5).g * 0.55 + texture2D(cliffMap, vWP.xz/19.0).g * 0.45;
      crowns = smoothstep(0.15, 0.75, crowns);
      vec3 canopy = mix(vec3(0.018, 0.026, 0.016), vec3(0.075, 0.105, 0.055), crowns) * (0.85 + 0.3 * m1);
      // how dense the real (instanced) trees are here: same falloff the tree placement uses
      float rdx = abs(vWP.x - (valleyX(vWP.z) + 120.0));
      float imp = max(max(1.0 - smoothstep(450.0, 1100.0, distance(vWP.xz, uTGT)), 1.0 - smoothstep(300.0, 800.0, distance(vWP.xz, uFOB))),
                      (1.0 - smoothstep(140.0, 480.0, rdx)) * 0.5 * smoothstep(-2500.0, -1200.0, vWP.z) * (1.0 - smoothstep(7400.0, 8400.0, vWP.z)));
      imp = clamp(imp * ${(Math.min(1, (QS.has('lowtrees') ? 3000 : HI ? 50000 : LOW ? 10000 : 26000) / 50000) * 1.6).toFixed(2)}, 0.0, 1.0);
      tCanopy = fc * mix(0.85, smoothstep(380.0, 1400.0, camD) * 0.85, smoothstep(0.25, 0.8, imp));
      vec3 floorCol = mix(mix(litter * vec3(0.42, 0.4, 0.33), meadow * 0.4, 0.3), canopy * 1.15, 0.55);   // mossy understory between trunks
      vec3 col = mix(meadow, floorCol, fc * (1.0 - tCanopy));
      col = mix(col, canopy, tCanopy);
      // rock on the steep ground (triplanar so cliffs don't smear)
      tRockK = smoothstep(0.2, 0.46, slope + (m2 - 0.5) * 0.16);
      vec3 rock = mix(tri(cliffMap, vWP, 47.0), tri(rockMap, vWP, 9.0) * vec3(0.95, 0.93, 0.9), tNear * 0.6);
      rock *= 0.8 + 0.35 * m2;
      col = mix(col, rock, tRockK);
      // snow above ~1950 m, not on the steepest faces
      tSnowK = smoothstep(1900.0, 2120.0, vWP.y + (m1 - 0.5) * 260.0) * (1.0 - smoothstep(0.42, 0.66, slope));
      col = mix(col, texture2D(snowMap, vWP.xz/61.0).rgb * 1.05, tSnowK);
      // the road and its verges
      float rd = abs(vWP.x - (valleyX(vWP.z) + 120.0));
      tRoad = 1.0 - smoothstep(2.6, 4.4, rd);
      vec3 dirt = texture2D(dirtMap, vWP.xz/6.0).rgb * vec3(1.2, 1.1, 1.0);
      col = mix(col, dirt, tRoad);
      col = mix(col, col*0.8 + vec3(0.04,0.035,0.025), (1.0 - smoothstep(4.4, 9.0, rd)) * (1.0 - tRoad));
      diffuseColor.rgb *= col;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 nM = texture2D(meadowN, vWP.xz/34.0).xyz*2.0-1.0; vec3 nF = texture2D(floorN, vWP.xz/4.0).xyz*2.0-1.0;
        vec3 nC = texture2D(cliffN, vWP.xz/47.0).xyz*2.0-1.0;
        vec3 nn = mix(mix(nM, nF, tNear*0.6), nC, tRockK);
        float k = (0.55 + tCanopy*0.6) * (1.0 - tRoad) * (1.0 - tSnowK*0.6);
        vec3 nW = normalize(vWN + vec3(nn.x, 0.0, nn.y) * k);
        normal = normalize(mat3(viewMatrix) * nW); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directDiffuse *= mix(0.1, 1.0, tBake.r) * (1.0 - tCanopy * 0.25) * (1.0 - tFC * (1.0 - tCanopy) * 0.5);
      reflectedLight.indirectDiffuse *= tBake.g * (1.0 - tCanopy * 0.35);
      reflectedLight.indirectSpecular *= tBake.g;`);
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
// the Foundation emblem: heavy outer ring, small inner ring, three arrows pointing in at it
function drawLogo(g, cx, cy, r, col = '#111') {
  g.save(); g.strokeStyle = col; g.fillStyle = col;
  g.lineWidth = r * 0.16; g.beginPath(); g.arc(cx, cy, r * 0.86, 0, Math.PI * 2); g.stroke();
  g.lineWidth = r * 0.1; g.beginPath(); g.arc(cx, cy, r * 0.3, 0, Math.PI * 2); g.stroke();
  for (let k = 0; k < 3; k++) {
    const a = -Math.PI / 2 + k * Math.PI * 2 / 3, ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux;
    g.lineWidth = r * 0.13; g.beginPath(); g.moveTo(cx + ux * r * 1.0, cy + uy * r * 1.0); g.lineTo(cx + ux * r * 0.6, cy + uy * r * 0.6); g.stroke();
    const tip = r * 0.4, base = r * 0.64, hw = r * 0.17;
    g.beginPath(); g.moveTo(cx + ux * tip, cy + uy * tip); g.lineTo(cx + ux * base + px * hw, cy + uy * base + py * hw); g.lineTo(cx + ux * base - px * hw, cy + uy * base - py * hw); g.closePath(); g.fill();
  }
  g.restore();
}
function decal(tex, w, h, rough = 0.6) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.35, depthWrite: false, roughness: rough, polygonOffset: true, polygonOffsetFactor: -2 }));
}
// a Foundation notice board: black header with the emblem, then lines of text (a leading '!' makes a line red)
function noticeTex(lines, w = 512, h = 320) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = '#eceae3'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#141414'; g.fillRect(0, 0, w, h * 0.27);
    drawLogo(g, h * 0.135, h * 0.135, h * 0.1, '#eceae3');
    g.fillStyle = '#eceae3'; g.font = `bold ${h * 0.085}px Helvetica, Arial`; g.fillText('SCP FOUNDATION', h * 0.29, h * 0.12);
    g.font = `${h * 0.05}px Helvetica, Arial`; g.fillText('SECURE · CONTAIN · PROTECT', h * 0.29, h * 0.2);
    let y = h * 0.4;
    for (const L of lines) { const red = L.startsWith('!'); g.fillStyle = red ? '#a01a12' : '#161616'; g.font = `bold ${h * (red ? 0.075 : 0.065)}px Helvetica, Arial`; g.fillText(red ? L.slice(1) : L, h * 0.06, y); y += h * 0.12; }
    g.strokeStyle = '#141414'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  });
}
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// ───────────────────────────── trees ─────────────────────────────
const trees = []; const treeGrid = new Map(); const treeChunksHi = [];
const gridKey = (x, z) => `${Math.floor(x / 40)},${Math.floor(z / 40)}`;
(function buildTrees() {
  // the real fir (Poly Haven fir_tree_01, 7M triangles) baked into an atlas: 3 variants × front | side | top.
  // Each tree is two crossed panels plus a top panel; per-instance variant picks the atlas row.
  const NV = firMeta.variants.length, HW = firMeta.cw / firMeta.ch / 2;                       // panel half-width per unit height
  const crownR = firMeta.variants.reduce((q, v) => q + v.crownRadius / v.height, 0) / NV;
  const quad = (pts, uvs) => ({ pts, uvs });
  const panels = [
    quad([[-HW, 0, 0], [HW, 0, 0], [HW, 1, 0], [-HW, 1, 0]], [[0, 0], [1 / 3, 0], [1 / 3, 1], [0, 1]]),                    // front: faces +Z, u along +X
    quad([[0, 0, HW], [0, 0, -HW], [0, 1, -HW], [0, 1, HW]], [[1 / 3, 0], [2 / 3, 0], [2 / 3, 1], [1 / 3, 1]]),            // side: faces +X, u along −Z
    quad([[-crownR, 0.6, crownR], [crownR, 0.6, crownR], [crownR, 0.6, -crownR], [-crownR, 0.6, -crownR]], [[2 / 3, 0.5], [1, 0.5], [1, 1], [2 / 3, 1]]),   // top: faces +Y
  ];
  const pos = [], uv = [], nor = [], idx = [];
  panels.forEach((pn, k) => {
    const base = pos.length / 3, n = k === 0 ? [0, 0, 1] : k === 1 ? [1, 0, 0] : [0, 1, 0];
    pn.pts.forEach((p, i) => { pos.push(...p); uv.push(...pn.uvs[i]); nor.push(...n); });
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  const geoTree = new THREE.BufferGeometry();
  geoTree.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geoTree.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geoTree.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geoTree.setIndex(idx);
  const treePatch = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute float aVar; varying float vTH; uniform float uTime;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        { float row = (${(NV - 1).toFixed(1)} - aVar); vec2 cu = uv; cu.y = (cu.y + row) / ${NV.toFixed(1)};
          #ifdef USE_MAP
          vMapUv = cu;
          #endif
          #ifdef USE_NORMALMAP
          vNormalMapUv = cu;
          #endif
          #ifdef USE_ALPHAMAP
          vAlphaMapUv = cu;
          #endif
        }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vTH = position.y;
        vec3 ip = vec3(instanceMatrix[3]);
        float sw = sin(uTime * 1.1 + ip.x * 0.05 + ip.z * 0.07) * 0.012 + sin(uTime * 2.7 + ip.z * 0.3) * 0.004;
        transformed.x += sw * position.y * position.y; transformed.z += sw * 0.6 * position.y * position.y;`);
    if (sh.fragmentShader.includes('#include <map_fragment>')) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTH;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n      diffuseColor.rgb *= 0.78 * (0.55 + 0.45 * smoothstep(0.12, 0.85, vTH));\n      diffuseColor.a = clamp(diffuseColor.a * (1.0 + 2.2 * clamp(length(fwidth(vMapUv)) * 700.0 - 0.3, 0.0, 1.0)), 0.0, 1.0);   // far away, keep the crown solid instead of eroding to specks');
  };
  const matTree = new THREE.MeshLambertMaterial({ map: tFirCol, normalMap: tFirNor, normalScale: new THREE.Vector2(0.8, 0.8), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide });   // Lambert: foliage doesn't need PBR, and it's drawn many layers deep
  matTree.onBeforeCompile = treePatch; matTree.customProgramCacheKey = () => 'fir-impostor';
  const depthTree = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tFirCol, alphaTest: 0.4, side: THREE.DoubleSide });
  depthTree.onBeforeCompile = treePatch; depthTree.customProgramCacheKey = () => 'fir-impostor-depth';
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const want = QS.has('lowtrees') ? 3000 : HI ? 50000 : LOW ? 10000 : 26000;
  const importance = (x, z) => Math.max(1 - smooth(450, 1100, Math.hypot(x - TGT.x, z - TGT.z)), 1 - smooth(300, 800, Math.hypot(x - FOB.x, z - FOB.z)),
    ...[S173, S939, S106, BASIN, S2006].map((c) => (1 - smooth(250, 800, Math.hypot(x - c.x, z - c.z))) * 0.9),
    (1 - smooth(140, 480, Math.abs(x - roadX(z)))) * 0.5 * smooth(-2500, -1200, z) * (1 - smooth(7400, 8400, z)), 0.075);
  let tries = 0;
  while (trees.length < want && tries++ < want * 70) {
    const z = -4300 + rnd() * 14000, x = valleyX(z) + (rnd() * 2 - 1) * 2900;
    const f = BK.sample(x, z, 2); if (f < 0.05 || rnd() > f * importance(x, z)) continue;
    if (Math.abs(x - roadX(z)) < 12 || Math.hypot(x - TGT.x, z - TGT.z) < CLEAR_R || Math.hypot(x - FOB.x, z - FOB.z) < 150 || inClearing(x, z)) continue;
    const y = H(x, z); if (y > TREE_LINE + 120) continue;
    const s = (9 + Math.pow(rnd(), 0.7) * 17) * (1 - smooth(TREE_LINE - 300, TREE_LINE + 120, y) * 0.45), yaw = rnd() * 6.283;
    const t = { x, y, z, s, yaw, top: y + s, crown: 0.2 * s, v: Math.floor(rnd() * 3) };
    trees.push(t);
    const key = gridKey(x, z); if (!treeGrid.has(key)) treeGrid.set(key, []); treeGrid.get(key).push(t);
  }
  // instanced in chunks so the camera and the shadow pass can skip whole patches
  const chunk = (cs) => { const m = new Map(); trees.forEach((t, i) => { const k = `${Math.floor(t.x / cs)},${Math.floor(t.z / cs)}`; if (!m.has(k)) m.set(k, []); m.get(k).push(i); }); return m; };
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), up = new V3(0, 1, 0);
  const cols = trees.map((t) => {
    const dead = rnd() < 0.03;
    c.setRGB(dead ? 0.75 : 0.86 + rnd() * 0.16, dead ? 0.62 : 0.88 + rnd() * 0.14, dead ? 0.5 : 0.82 + rnd() * 0.14);
    const shade = lerp(0.55, 1, BK.sample(t.x, t.z, 0)) * lerp(0.6, 1, BK.sample(t.x, t.z, 1));
    return c.clone().multiplyScalar(shade);
  });
  const lean = trees.map(() => 0.93 + rnd() * 0.14);
  const CS = 420;
  for (const [, idxs] of chunk(CS)) {
    const im = new THREE.InstancedMesh(geoTree, matTree, idxs.length); im.customDepthMaterial = depthTree;
    const vars = new Float32Array(idxs.length);
    idxs.forEach((ti, n) => { const t = trees[ti]; q.setFromAxisAngle(up, t.yaw); M.compose(new V3(t.x, t.y - 0.3, t.z), q, new V3(t.s * lean[ti], t.s, t.s * lean[ti])); im.setMatrixAt(n, M); im.setColorAt(n, cols[ti]); vars[n] = t.v; });
    im.geometry = geoTree.clone(); im.geometry.setAttribute('aVar', new THREE.InstancedBufferAttribute(vars, 1));
    im.computeBoundingSphere(); im.castShadow = true; im.receiveShadow = true; scene.add(im);
  }
})();
function updateTreeLod() { /* single LOD: impostors everywhere */ }
// a fir is a trunk with a crown that is widest low down and tapers to the tip (matches the real tree the impostor was baked from)
function crownRadiusAt(t, y) {
  const u = (y - t.y) / t.s;                         // 0 at the base, 1 at the tip
  if (u <= 0 || u >= 1) return 0;
  if (u < 0.22) return 0.35;                         // bare trunk under the crown
  return t.s * 0.19 * Math.pow((1 - u) / 0.78, 0.85);
}
// walking: anything that blocks a person (trunk + low branches)
function treeHit(x, z, yLow, yHigh, radius) {
  const gx = Math.floor(x / 40), gz = Math.floor(z / 40);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const list = treeGrid.get(`${gx + i},${gz + j}`); if (!list) continue;
    for (const t of list) if (Math.hypot(t.x - x, t.z - z) < radius + 0.35 && yLow < t.top && yHigh > t.y) return t;
  }
  return null;
}
// the rotor: a disc (radius 8.18 m, UH-60) at blade height against each crown's radius at that same height;
// the fuselage against the crown at belly height. Returns the tightest clearance in metres (negative = contact) and the tree.
const ROTOR_R = 8.18;
function rotorClearance(px, py, pz, top) {
  const gx = Math.floor(px / 40), gz = Math.floor(pz / 40), bladeY = py + top - 0.6;
  let best = Infinity, who = null;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const list = treeGrid.get(`${gx + i},${gz + j}`); if (!list) continue;
    for (const t of list) {
      if (py > t.top + 1) continue;
      const d = Math.hypot(t.x - px, t.z - pz);
      // each part only meets the tree where the tree reaches that height; above the tip there is nothing to hit
      const rb = crownRadiusAt(t, bladeY), rf = Math.max(crownRadiusAt(t, py + 0.5), crownRadiusAt(t, py + 2.5));
      const cr = rb > 0 ? d - ROTOR_R * 0.96 - rb : Math.max(bladeY - t.top, 0) + 50;          // blade tips against branches
      const cf = rf > 0 ? d - 2.2 - rf : (py + 0.5 - t.top) + (d > 2.2 ? 50 : 0);               // fuselage against the crown (or sitting on the tip)
      const c = Math.min(cr, cf); if (c < best) { best = c; who = t; }
    }
  }
  return { clearance: best, tree: who };
}

// ───────────────────────────── grass in the clearings (flattens under the rotor wash) ─────────────────────────────
const uWash = { value: new THREE.Vector4(0, -9999, 0, 0) };    // xyz rotor hub, w strength
const grassFields = [];
function buildGrass(C, R, count, keep) {
  if (!count) return;
  let ss = 3; const r1 = () => (ss = (ss * 16807) % 2147483647) / 2147483647;
  const pos = [], gh = [];
  for (let b = 0; b < 6; b++) {
    const a = r1() * Math.PI * 2, rr = 0.05 + r1() * 0.16, ox = Math.cos(a) * rr, oz = Math.sin(a) * rr;
    const h = 0.32 + r1() * 0.5, w = 0.028 + r1() * 0.02, fa = r1() * Math.PI, px = Math.cos(fa) * w, pz = Math.sin(fa) * w;
    const lx = Math.cos(a) * h * (0.15 + r1() * 0.25), lz = Math.sin(a) * h * (0.15 + r1() * 0.25);
    const bL = [ox - px, 0, oz - pz], bR = [ox + px, 0, oz + pz];
    const mL = [ox - px * 0.7 + lx * 0.35, h * 0.55, oz - pz * 0.7 + lz * 0.35], mR = [ox + px * 0.7 + lx * 0.35, h * 0.55, oz + pz * 0.7 + lz * 0.35];
    const tp = [ox + lx, h, oz + lz];
    for (const tri of [[bL, bR, mR], [bL, mR, mL], [mL, mR, tp]]) for (const v of tri) { pos.push(...v); gh.push(v[1] / 0.82); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('gh', new THREE.Float32BufferAttribute(gh, 1));
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.88, side: THREE.DoubleSide, envMapIntensity: 0.6 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime, uWash, meadowMap: { value: tMeadow } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float gh; varying float vGH; varying vec3 vGC; uniform float uTime; uniform vec4 uWash; uniform sampler2D meadowMap;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip = vec3(instanceMatrix[3]); vGH = gh;
      vGC = mix(textureLod(meadowMap, ip.xz/34.0, 2.0).rgb, textureLod(meadowMap, ip.xz/139.0 + 0.5, 2.0).rgb, 0.5) * vec3(0.8, 1.02, 0.66);
      float cd = distance(ip, cameraPosition);
      transformed *= 1.0 - smoothstep(70.0, 135.0, cd);
      float hh = position.y * position.y * 3.0;
      transformed.x += (sin(uTime * 1.6 + ip.x * 0.35 + ip.z * 0.2) * 0.5 + sin(uTime * 3.7 + ip.z * 1.3) * 0.2) * 0.05 * hh;
      vec2 tw = ip.xz - uWash.xz; float dw = length(tw);
      float push = uWash.w * (1.0 - smoothstep(3.0, 30.0, dw));
      float flut = 0.65 + 0.35 * sin(uTime * 23.0 + ip.x * 3.1 + ip.z * 2.3);
      transformed.xz += (tw / max(dw, 0.5)) * push * hh * 0.9 * flut;
      transformed.y -= push * hh * 0.25;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGH; varying vec3 vGC;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = vGC * mix(0.5, 1.12, vGH);')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n      normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
  };
  // scatter, then bucket into 60 m cells so only the cells around the camera are drawn
  const CELL = 60, cells = new Map(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0);
  let n = 0, tries = 0;
  while (n < count && tries++ < count * 6) {
    const a = r1() * Math.PI * 2, r = Math.sqrt(r1()) * R, x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r;
    if (r1() < smooth(R * 0.8, R, r) || BK.sample(x, z, 2) > 0.55 || !keep(x, z)) continue;
    const s = 0.7 + r1() * 0.75;
    q.setFromAxisAngle(up, r1() * 6.283); M.compose(new V3(x, H(x, z) - 0.03, z), q, new V3(s, s * (0.8 + r1() * 0.5), s));
    const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(M.clone()); n++;
  }
  for (const [k, mats] of cells) {
    const im = new THREE.InstancedMesh(geo, mat, mats.length); mats.forEach((m, i) => im.setMatrixAt(i, m));
    const [cx, cz] = k.split(',').map(Number);
    im.computeBoundingSphere(); im.receiveShadow = true; im.userData.c = new V3((cx + 0.5) * CELL, 0, (cz + 0.5) * CELL);
    scene.add(im); grassFields.push(im);
  }
}
const GRASS_D = HI ? 0.55 : LOW ? 0 : 0.26;                       // tufts per m²
buildGrass(TGT, CLEAR_R + 40, Math.round(GRASS_D * Math.PI * (CLEAR_R + 40) ** 2), (x, z) => Math.abs(x - roadX(z)) > 4.6);
buildGrass(FOB, 200, Math.round(GRASS_D * Math.PI * 200 ** 2), (x, z) => Math.abs(x - roadX(z)) > 4.6 && Math.hypot(x - FOB.x, z - FOB.z) > 16);
buildGrass(S173, 300, Math.round(GRASS_D * 0.5 * Math.PI * 300 ** 2), (x, z) => Math.abs(x - roadX(z)) > 4.6 && !(Math.abs(x - S173.x) < 70 && z > S173.z - 75 && z < S173.z + 30));
buildGrass(S939, 70, Math.round(GRASS_D * Math.PI * 70 ** 2), () => true);
buildGrass(S106, 190, Math.round(GRASS_D * 0.7 * Math.PI * 190 ** 2), (x, z) => Math.hypot(x - S106.x, z - (S106.z - 18)) > 4);
buildGrass(S2006, 165, Math.round(GRASS_D * 0.6 * Math.PI * 165 ** 2), (x, z) => { const lx = x - S2006.x, lz = z - S2006.z; return !(Math.abs(lx) < 32 && lz > -64 && lz < 2) && !(Math.abs(lx + 38) < 7 && Math.abs(lz + 46) < 2.5); });
buildGrass(BASIN, 170, Math.round(GRASS_D * 0.6 * Math.PI * 170 ** 2), (x, z) => Math.hypot(x - BASIN.x, z - BASIN.z) > 23);
function updateGrass(cam) {
  const p = cam.position;
  for (const g of grassFields) { const c = g.userData.c, dx = c.x - p.x, dz = c.z - p.z; g.visible = dx * dx + dz * dz < 185 * 185 && p.y - H(p.x, p.z) < 150; }
}

// ───────────────────────────── boulders ─────────────────────────────
// ───────────────────────────── real props: helpers ─────────────────────────────
// one geometry + material out of a prop scene (node transforms baked in), sitting on y = 0
function meshOf(root) {
  root.updateMatrixWorld(true);
  const geos = [], mats = [];
  root.traverse((o) => { if (o.isMesh) { const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'tangent'].includes(k)) g.deleteAttribute(k); geos.push(g); mats.push(o.material); } });
  const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, true);
  geo.computeBoundingBox(); const b = geo.boundingBox; geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geo.computeBoundingBox();
  return { geo, mat: geos.length === 1 ? mats[0] : mats };
}
// instanced scatter in spatial chunks (so the camera and shadow pass skip whole patches); baked terrain light tints each instance
function scatter(name, list, { cs = 700, cast = true, maxDist = 0 } = {}) {
  if (!list.length) return [];
  const { geo, mat } = meshOf(PROPS[name]);
  (Array.isArray(mat) ? mat : [mat]).forEach((m) => { m.envMapIntensity = 0.6; });
  const cells = new Map(); list.forEach((r) => { const k = `${Math.floor(r.x / cs)},${Math.floor(r.z / cs)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(r); });
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color(), out = [];
  for (const [k, rs] of cells) {
    const im = new THREE.InstancedMesh(geo, mat, rs.length);
    rs.forEach((r, i) => {
      q.setFromEuler(e.set(r.tilt || 0, r.yaw || 0, (r.tilt || 0) * 0.6)); M.compose(new V3(r.x, r.y, r.z), q, new V3(r.s * (r.sx || 1), r.s * (r.sy || 1), r.s * (r.sz || 1))); im.setMatrixAt(i, M);
      const sh = lerp(0.6, 1, BK.sample(r.x, r.z, 0)) * lerp(0.65, 1, BK.sample(r.x, r.z, 1)) * (r.tint || 1); im.setColorAt(i, c.setRGB(sh, sh, sh));
    });
    im.computeBoundingSphere(); im.castShadow = cast; im.receiveShadow = true;
    const [cx, cz] = k.split(',').map(Number); im.userData.c = new V3((cx + 0.5) * cs, 0, (cz + 0.5) * cs); im.userData.maxDist = maxDist;
    scene.add(im); out.push(im); if (maxDist) nearOnly.push(im);
  }
  return out;
}
const nearOnly = [];
function updateNearOnly(cam) { for (const im of nearOnly) { const dx = im.userData.c.x - cam.position.x, dz = im.userData.c.z - cam.position.z, r = im.userData.maxDist + 500; im.visible = dx * dx + dz * dz < r * r; } }
// one placed copy of a prop
function place(name, x, z, yaw = 0, s = 1, parent = scene, yOff = 0) {
  const g = PROPS[name].clone(true); g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new V3());
  const holder = new THREE.Group(); g.position.set(-c.x, -b.min.y, -c.z); holder.add(g);
  holder.position.set(x, H(x, z) + yOff, z); holder.rotation.y = yaw; holder.scale.setScalar(s);
  holder.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material) o.material.envMapIntensity = 0.7; } });
  parent.add(holder); return holder;
}
// a named object out of the military base pack, centred, base on y = 0, in its real scale
function milPart(name) {
  gMil.scene.updateMatrixWorld(true); let n = null; gMil.scene.traverse((o) => { if (!n && o.name === name) n = o; }); if (!n) return null;
  const p = new V3(), qq = new THREE.Quaternion(), sc = new V3(); n.matrixWorld.decompose(p, qq, sc);
  const c = n.clone(true); c.position.set(0, 0, 0); c.quaternion.copy(qq); c.scale.copy(sc);
  const g = new THREE.Group(); g.add(c); g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(g), ctr = b.getCenter(new V3()); c.position.set(-ctr.x, -b.min.y, -ctr.z);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material) o.material.envMapIntensity = 0.7; } });
  return g;
}

// ───────────────────────────── boulders: photoscanned mossy rock clusters ─────────────────────────────
(function buildRocks() {
  let seed = 19; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const want = HI ? 900 : LOW ? 220 : 480, lists = [[], []];
  let tries = 0, n = 0;
  while (n < want && tries++ < want * 40) {
    const z = -3500 + rnd() * 12000, x = valleyX(z) + (rnd() * 2 - 1) * 2400;
    const dT = Math.hypot(x - TGT.x, z - TGT.z), dF = Math.hypot(x - FOB.x, z - FOB.z);
    if (Math.abs(x - roadX(z)) < 9 || dF < 215 || inClearing(x, z)) continue;
    const near = Math.max(1 - smooth(300, 1400, dT), 1 - smooth(250, 900, dF), 0.25);
    if (rnd() > near) continue;
    const sl = slopeAt(x, z); if (sl < 0.12 && rnd() < 0.7) continue;
    let s = 0.1 + Math.pow(rnd(), 2.6) * 0.55; if (dT < CLEAR_R + 20) { if (rnd() < 0.8) continue; s = Math.min(s, 0.12); }
    lists[n % 2].push({ x, z, y: H(x, z) - s * 0.35, s, yaw: rnd() * 6.28, tilt: (rnd() - 0.5) * 0.3, tint: 0.8 + rnd() * 0.3 }); n++;
  }
  scatter('rock_moss_set_01', lists[0], { cs: 900 }); scatter('rock_moss_set_02', lists[1], { cs: 900 });
})();

// ───────────────────────────── forest edge: ferns, deadfall, stumps around the clearings ─────────────────────────────
(function buildUnderstory() {
  let seed = 31; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ring = (C, r0, r1, count, fn) => { const out = []; let t = 0; while (out.length < count && t++ < count * 20) { const a = rnd() * 6.283, r = r0 + rnd() * (r1 - r0), x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r; if (Math.abs(x - roadX(z)) < 7 || slopeAt(x, z) > 0.45) continue; const o = fn(x, z); if (o) out.push(o); } return out; };
  const k = HI ? 1 : LOW ? 0.3 : 0.6;
  const fern = (x, z) => ({ x, z, y: H(x, z) - 0.05, s: 0.7 + rnd() * 0.8, yaw: rnd() * 6.28, tint: 0.7 + rnd() * 0.3 });
  scatter('fern_02', [...ring(TGT, CLEAR_R - 30, CLEAR_R + 160, Math.round(520 * k), fern), ...ring(FOB, 130, 260, Math.round(220 * k), fern),
    ...ring(S939, 45, 200, Math.round(420 * k), fern), ...ring(S106, 150, 260, Math.round(160 * k), fern), ...ring(S173, 250, 340, Math.round(160 * k), fern)], { cs: 150, cast: false, maxDist: 260 });
  scatter('dead_tree_trunk', [...ring(S939, 50, 220, Math.round(40 * k), (x, z) => ({ x, z, y: H(x, z) - 0.06, s: 1.6 + rnd() * 2.2, sy: 1 + rnd() * 0.6, sz: 1 + rnd() * 0.6, yaw: rnd() * 6.28 })),
    ...ring(S106, 140, 240, Math.round(20 * k), (x, z) => ({ x, z, y: H(x, z) - 0.06, s: 1.6 + rnd() * 2, yaw: rnd() * 6.28 }))], { cs: 300, maxDist: 600 });
  const log = (x, z) => ({ x, z, y: H(x, z) - 0.06, s: 1.6 + rnd() * 2.2, sy: 1 + rnd() * 0.6, sz: 1 + rnd() * 0.6, yaw: rnd() * 6.28, tilt: (rnd() - 0.5) * 0.1 });
  scatter('dead_tree_trunk', [...ring(TGT, CLEAR_R - 10, CLEAR_R + 220, Math.round(46 * k), log), ...ring(FOB, 150, 300, Math.round(16 * k), log)], { cs: 300, maxDist: 600 });
  const stump = (x, z) => ({ x, z, y: H(x, z) - 0.08, s: 0.6 + rnd() * 0.8, yaw: rnd() * 6.28 });
  scatter('tree_stump_01', [...ring(TGT, CLEAR_R - 60, CLEAR_R + 200, Math.round(60 * k), stump), ...ring(FOB, 120, 280, Math.round(26 * k), stump)], { cs: 300, maxDist: 500 });
  const br = (x, z) => ({ x, z, y: H(x, z) - 0.04, s: 0.9 + rnd() * 1.2, yaw: rnd() * 6.28 });
  scatter('dry_branches_medium_01', [...ring(TGT, CLEAR_R - 80, CLEAR_R + 120, Math.round(90 * k), br), ...ring(FOB, 120, 220, Math.round(30 * k), br)], { cs: 200, cast: false, maxDist: 300 });
})();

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
  // road grime: streaks from the roof, mud thrown up from the wheels, scrapes from the roll
  const grimeDraw = (g, w, h) => {
    for (let i = 0; i < 900; i++) { const x = Math.random() * w, l = Math.random() * h * 0.6; g.fillStyle = `rgba(70,62,50,${Math.random() * 0.05})`; g.fillRect(x, 0, 1 + Math.random() * 3, l); }
    for (let i = 0; i < 3500; i++) { const y = h - Math.pow(Math.random(), 2.2) * h * 0.55; g.fillStyle = `rgba(${74 + Math.random() * 20},${60 + Math.random() * 14},${42},${Math.random() * 0.35})`; g.beginPath(); g.arc(Math.random() * w, y, 0.5 + Math.random() * 3.5, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(40,38,36,${0.2 + Math.random() * 0.4})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); g.lineTo(x + 40 + Math.random() * 160, y + (Math.random() - 0.5) * 30); g.stroke(); }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${110 + Math.random() * 40},${55 + Math.random() * 20},25,${Math.random() * 0.25})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 9, 0, 7); g.fill(); }
  };
  const grime = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#cfcdc6'; g.fillRect(0, 0, w, h); grimeDraw(g, w, h); });
  { const c = side.image.getContext('2d'); grimeDraw(c, c.canvas.width, c.canvas.height); side.needsUpdate = true; }
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, map: side, roughness: 0.6, metalness: 0.2 });
  const plain = new THREE.MeshStandardMaterial({ color: 0xffffff, map: grime, roughness: 0.62, metalness: 0.3 });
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
  // scorched, churned ground where it rolled, and debris thrown clear
  const scorchA = canvasTex(512, 512, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, '#fff'); gr.addColorStop(0.55, '#bbb'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, w, w); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.5})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * w, 4 + Math.random() * 26, 0, 7); g.fill(); } });
  scorchA.colorSpace = THREE.NoColorSpace;
  const scorch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: tDirt, alphaMap: scorchA, transparent: true, depthWrite: false, roughness: 1, color: 0x8a7f72, polygonOffset: true, polygonOffsetFactor: -4 }));
  scorch.material.map = tDirt.clone(); scorch.material.map.repeat.set(4, 4); scorch.material.map.needsUpdate = true;
  scorch.rotation.x = -Math.PI / 2; scorch.scale.set(34, 22, 1); scorch.rotation.z = 0.5; scorch.position.set(TGT.x + 28, TGT.y + 0.07, TGT.z + 18); scorch.receiveShadow = true; crash.add(scorch);
  // what the transport was carrying, thrown clear as it rolled: real props
  let sd = 5; const rr = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const spill = [['old_tyre', 3], ['rusted_wheel_rim_01', 2], ['metal_jerrycan_green', 4], ['ammo_box', 4], ['medical_box', 2], ['old_military_crate', 2], ['wooden_military_crate', 3], ['Barrel_01', 3]];
  for (const [name, count] of spill) for (let i = 0; i < count; i++) {
    const a = rr() * 6.28, r = 5 + rr() * 20, x = TGT.x + 24 + Math.cos(a) * r, z = TGT.z + 14 + Math.sin(a) * r;
    const h = place(name, x, z, rr() * 6.28, 1, crash);
    if (name === 'old_tyre' || name === 'rusted_wheel_rim_01' || (name === 'Barrel_01' && rr() < 0.6)) { h.rotation.x = Math.PI / 2 * (0.85 + rr() * 0.3); h.position.y += name === 'Barrel_01' ? 0.28 : 0.08; }
    else h.rotation.z = (rr() - 0.5) * 0.25;
  }
  // tyre ruts from the road
  const rut = new THREE.MeshStandardMaterial({ color: 0x2b241c, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 });
  for (let i = 0; i < 2; i++) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 34), rut); r.rotation.x = -Math.PI / 2; r.rotation.z = 0.62;
    r.position.set(TGT.x + 40 + i * 1.9, TGT.y + 0.06, TGT.z + 30); crash.add(r);
  }
})();

// ───────────────────────────── forward base ─────────────────────────────
const fob = new THREE.Group(); scene.add(fob);
let hazmats = [], fobDoor = null; const FOB_CELL = new V3();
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
  const tentLogo = canvasTex(256, 256, (g) => drawLogo(g, 128, 128, 104, '#1a1a17'));
  const tent = (x, z, ry) => {
    const t = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(6, 2.2, 10), olive); base.position.y = 1.1; t.add(base);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 10, 3, 1, false), olive); roof.rotation.z = Math.PI / 2; roof.rotation.x = Math.PI / 2; roof.rotation.y = Math.PI / 2; roof.position.y = 2.6; roof.scale.set(1, 1, 0.55); t.add(roof);
    for (const sd of [1, -1]) { const lg = decal(tentLogo, 1.5, 1.5, 0.9); lg.position.set(sd * 3.02, 1.25, 0); lg.rotation.y = sd * Math.PI / 2; t.add(lg); }
    t.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    t.position.set(FOB.x + x, H(FOB.x + x, FOB.z + z), FOB.z + z); t.rotation.y = ry; fob.add(t);
  };
  tent(34, -8, 0.2); tent(38, 10, 0.25); tent(-30, 24, -0.4);
  // ── Foundation dressing ──
  const steel = new THREE.MeshStandardMaterial({ color: 0x5d6064, roughness: 0.5, metalness: 0.8 });
  const at = (x, z) => new V3(FOB.x + x, H(FOB.x + x, FOB.z + z), FOB.z + z);
  const putBoard = (tex, w, h, x, z, ry, hgt = 1.2) => {
    const grp = new THREE.Group(), p = at(x, z); grp.position.copy(p); grp.rotation.y = ry;
    for (const sx of [-w * 0.42, w * 0.42]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, hgt + h, 0.08), steel); post.position.set(sx, (hgt + h) / 2, -0.03); post.castShadow = true; grp.add(post); }
    const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), [steel, steel, steel, steel, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), steel]);
    board.position.y = hgt + h / 2; board.castShadow = true; grp.add(board); fob.add(grp);
  };
  // the cell waiting for 096: steel box, door swung open, hazard band, the emblem
  const cell = new THREE.Group(); const cs = 3.4;
  const hazard = canvasTex(512, 64, (g) => { g.fillStyle = '#d9b21a'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#111'; for (let x = -64; x < 512; x += 48) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 24, 64); g.lineTo(x + 88, 0); g.lineTo(x + 64, 0); g.fill(); } });
  hazard.wrapS = THREE.RepeatWrapping; hazard.repeat.set(3, 1);
  const cbox = (w, h, d, x, y, z) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), steel); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; cell.add(me); return me; };
  cbox(cs, 0.15, cs, 0, 0.075, 0); cbox(cs, 0.15, cs, 0, cs, 0); cbox(0.15, cs, cs, -cs / 2, cs / 2, 0); cbox(0.15, cs, cs, cs / 2, cs / 2, 0); cbox(cs, cs, 0.15, 0, cs / 2, -cs / 2);
  const door = cbox(cs * 0.9, cs * 0.95, 0.12, 0, cs * 0.5, 0); door.position.set(cs / 2 + cs * 0.45 * Math.cos(1.2) - 0.05, cs * 0.5, cs / 2 + cs * 0.45 * Math.sin(1.2)); door.rotation.y = -1.2;
  for (const sd of [1, -1]) { const band = new THREE.Mesh(new THREE.PlaneGeometry(cs, 0.32), new THREE.MeshStandardMaterial({ map: hazard, roughness: 0.6 })); band.position.set(sd * (cs / 2 + 0.08), 0.5, 0); band.rotation.y = sd * Math.PI / 2; cell.add(band); }
  const clabel = noticeTex(['SCP-096   ·   EUCLID', '!TEMPORARY CONTAINMENT', 'DO NOT REMOVE THE HOOD', 'DO NOT LOOK INSIDE'], 512, 320);
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.12), new THREE.MeshStandardMaterial({ map: clabel, roughness: 0.7 })); lab.position.set(-cs / 2 - 0.085, 1.9, 0); lab.rotation.y = -Math.PI / 2; cell.add(lab);
  const big = decal(canvasTex(256, 256, (g) => drawLogo(g, 128, 128, 110, '#e6e3da')), 1.6, 1.6); big.position.set(0, 1.9, -cs / 2 - 0.085); big.rotation.y = Math.PI; cell.add(big);
  cell.position.copy(at(-34, -4)); cell.rotation.y = 0.35; fob.add(cell);
  FOB_CELL.copy(cell.position); fobDoor = { m: door, open: { p: door.position.clone(), r: door.rotation.y }, shut: { p: new V3(0, cs * 0.5, cs / 2 + 0.06), r: 0 }, k: 0, closing: false };
  // notices at the road and around the pad
  putBoard(noticeTex(['FORWARD OPERATING BASE  ΔS-2', '!AUTHORISED PERSONNEL ONLY', 'MTF NU-7 "HAMMER DOWN"', 'ALL TRAFFIC STOP AND IDENTIFY']), 2.4, 1.5, -78, -14, -Math.PI / 2 + 0.2);
  putBoard(noticeTex(['!SCP-096 RECEIVING AREA', 'EYES DOWN WHEN THE SUBJECT', 'IS UNLOADED. NO CAMERAS.', 'NO PHOTOGRAPHY OF ANY KIND']), 1.8, 1.12, -20, -10, 1.9);
  putBoard(noticeTex(['!HELICOPTER LANDING ZONE', 'KEEP CLEAR OF ROTOR WASH', 'HEARING PROTECTION REQUIRED']), 1.6, 1.0, 17, 14, -0.6);
  // Foundation flags
  const flagT = canvasTex(512, 320, (g, w, h) => { g.fillStyle = '#131313'; g.fillRect(0, 0, w, h); drawLogo(g, w / 2, h * 0.43, h * 0.3, '#e9e6dd'); g.fillStyle = '#e9e6dd'; g.font = `bold ${h * 0.1}px Helvetica, Arial`; g.textAlign = 'center'; g.fillText('SCP FOUNDATION', w / 2, h * 0.9); });
  const flagGeo = new THREE.PlaneGeometry(2.4, 1.5, 16, 4); flagGeo.translate(1.2, 0, 0);
  const flagMat = new THREE.MeshStandardMaterial({ map: flagT, side: THREE.DoubleSide, roughness: 0.9 });
  flagMat.onBeforeCompile = (sh) => { sh.uniforms.uTime = uTime; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fx = position.x / 2.4; transformed.z += sin(position.x * 2.6 - uTime * 5.0) * 0.16 * fx; transformed.y -= fx * fx * 0.12;').replace('#include <map_fragment>', 'vec4 sampledDiffuseColor = texture2D(map, gl_FrontFacing ? vMapUv : vec2(1.0 - vMapUv.x, vMapUv.y)); diffuseColor *= sampledDiffuseColor;'); };   // readable from both sides
  for (const [x, z] of [[-10, -22], [-4, -22]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 8, 8), steel); const p = at(x, z); pole.position.set(p.x, p.y + 4, p.z); pole.castShadow = true; fob.add(pole);
    const fl = new THREE.Mesh(flagGeo, flagMat); fl.position.set(p.x + 0.05, p.y + 7.1, p.z); fl.rotation.y = Math.PI * 0.78; fl.castShadow = true; fob.add(fl);
  }
  // perimeter fence: chain link on steel posts with a strand of razor wire, open toward the road
  const link = canvasTex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(190,195,198,1)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 32); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.closePath(); g.stroke(); });
  link.colorSpace = THREE.SRGBColorSpace; link.wrapS = link.wrapT = THREE.RepeatWrapping;
  const R = 62, segs = 40, gapA = Math.atan2(0, -1);
  for (let i = 0; i < segs; i++) {
    const a0 = i / segs * Math.PI * 2, a1 = (i + 1) / segs * Math.PI * 2, am = (a0 + a1) / 2;
    let dA = Math.abs(((am - gapA + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (dA < 0.28) continue;      // gate toward the road
    const p0 = at(Math.cos(a0) * R, Math.sin(a0) * R), p1 = at(Math.cos(a1) * R, Math.sin(a1) * R), len = p0.distanceTo(p1);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), steel); post.position.set(p0.x, p0.y + 1.3, p0.z); fob.add(post);
    const tex = link.clone(); tex.repeat.set(len / 0.12, 2.3 / 0.12); tex.needsUpdate = true;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.3), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.5 })   /* no alpha test: at range the mesh should read as a faint haze, not vanish */);
    panel.position.set((p0.x + p1.x) / 2, (p0.y + p1.y) / 2 + 1.15, (p0.z + p1.z) / 2); panel.lookAt(panel.position.x + (p1.z - p0.z), panel.position.y, panel.position.z - (p1.x - p0.x)); fob.add(panel);
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, len, 10, 1, true), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, metalness: 0.7, roughness: 0.4 }));
    coil.position.set(panel.position.x, panel.position.y + 1.35, panel.position.z); coil.lookAt(p1.x, coil.position.y, p1.z); coil.rotateX(Math.PI / 2); fob.add(coil);
  }
  // windsock (wind from the north-west)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 6, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.6, roughness: 0.4 }));
  pole.position.set(FOB.x - 24, FOB.y + 3, FOB.z - 18); fob.add(pole);
  const sock = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xff6a1a, side: THREE.DoubleSide, roughness: 0.8 }));
  sock.rotation.set(0, 0, 0); sock.position.set(FOB.x - 24, FOB.y + 5.8, FOB.z - 18);
  sock.lookAt(sock.position.clone().add(new V3(0.7, -0.15, 0.7))); sock.rotateX(-Math.PI / 2); fob.add(sock);
  // light mast + generator
  // the base proper, from the military base pack and Poly Haven props (each normalised to a real height)
  const putMil = (name, x, z, yaw, hgt) => { const g = milPart(name); if (!g) return null; const b = new THREE.Box3().setFromObject(g), k = hgt / Math.max(0.01, b.max.y - b.min.y); g.scale.multiplyScalar(k); g.position.set(FOB.x + x, H(FOB.x + x, FOB.z + z), FOB.z + z); g.rotation.y = yaw; fob.add(g); return g; };
  putMil('Watchtower_1', 46, -40, -0.8, 8.5); putMil('Watchtower_2', -44, 44, 2.3, 8.5);
  putMil('Military_Outpost_1', 48, 28, -1.2, 3.4); putMil('Military_Outpost_2', 8, 48, Math.PI, 3.4);
  for (const [x, z] of [[-20, -20], [20, -20], [-20, 20], [20, 20]]) putMil('Roadway_Light_1', x, z, Math.atan2(-x, -z), 7);
  putMil('Gate_1', -62, 0, Math.PI / 2, 2.6);
  putMil('Transformer', 27, 30, 0.3, 2.2);
  [[-22, 30, 0], [-23.2, 30.4, 1], [-22.4, 31.3, 2], [-21.3, 31.1, 0.5]].forEach(([x, z, r], i) => putMil(`Metal_Barrel_${(i % 4) + 1}`, x, z, r, 0.92));
  putMil('Toolbox_1', 30, 24, 0.4, 0.45); putMil('Toolbox_2', 31, 23, 1.1, 0.45);
  const at2 = (x, z) => [FOB.x + x, FOB.z + z];
  place('portable_generator', ...at2(23, 25), 0.6, 2.2, fob);
  place('flood_lights', ...at2(-17, 17), Math.atan2(17, -17), 1, fob); place('flood_lights', ...at2(18, -18), Math.atan2(-18, 18), 1, fob);
  for (const dz of [-9, -4, 4, 9]) place('concrete_road_barrier_02', ...at2(-71, dz), Math.PI / 2 + (Math.random() - 0.5) * 0.1, 1.5, fob);
  [[40, -23, 0], [41.3, -23.1, 0.1], [40.6, -22.9, 0.05, 1.05]].forEach(([x, z, r, y]) => place('wooden_military_crate', ...at2(x, z), r, 1.4, fob, y || 0));
  place('old_military_crate', ...at2(36, -26), 0.4, 1, fob);
  [[24, -30], [24.8, -30.6], [25.2, -29.7]].forEach(([x, z]) => place('Barrel_01', ...at2(x, z), Math.random() * 6, 1.05, fob));
  place('medical_box', ...at2(19, -14.5), 0.5, 1.2, fob); place('metal_jerrycan_green', ...at2(25.5, 26.5), 1.2, 1, fob);
  // hazmat staff waiting for the subject
  const hz = fitModel(gHaz.scene, 1.8);
  [[18, -16, 2.6], [20, -13, 2.2], [-18, 14, -0.9]].forEach(([x, z, r]) => { const c = hz.clone(); c.position.set(FOB.x + x, H(FOB.x + x, FOB.z + z), FOB.z + z); c.rotation.y = r; fob.add(c); hazmats.push(c); });
})();

// ───────────────────────────── strobe ─────────────────────────────
const glowTex = canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
const strobe = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xeaf4ff, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
const STROBE = new V3(TGT.x + 9, TGT.y + 0.6, TGT.z - 6);
strobe.position.copy(STROBE); strobe.scale.set(5, 5, 5); scene.add(strobe);
// red road flares the transport crew lit around the wreck before they fell back
const flares = [];
for (const [dx, dz] of [[18, -3], [33, 5], [21, 28], [44, 22]]) {
  const x = TGT.x + dx, z = TGT.z + dz, y = H(x, z);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(1, 0.16, 0.06).multiplyScalar(5), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
  sp.position.set(x, y + 0.22, z); sp.scale.setScalar(2); scene.add(sp);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6), new THREE.MeshStandardMaterial({ color: 0xb0281c, roughness: 0.7 })); stick.position.set(x, y + 0.04, z); stick.rotation.z = Math.PI / 2 - 0.1; stick.rotation.y = dx; scene.add(stick);
  flares.push(sp);
}

// ───────────────────────────── the helicopter ─────────────────────────────
const heliRoot = new THREE.Group(); scene.add(heliRoot);
let rotorPivot, tailPivot, HELI_TOP = 5; const navLights = {}; const livery = [];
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
  // Foundation livery, stuck onto the real fuselage surface by raycasting
  heliRoot.updateMatrixWorld(true);
  const hitMeshes = []; heliRoot.traverse((o) => { if (o.isMesh && o.parent !== rotorPivot && o.parent !== tailPivot) hitMeshes.push(o); });
  const ray = new THREE.Raycaster();
  const stick = (tex, w, h, side, z, ys) => {
    for (const y of ys) {
      const from = new V3(side * 6, y, z), dir = new V3(-side, 0, 0); ray.set(from, dir);
      const hit = ray.intersectObjects(hitMeshes, false)[0]; if (!hit) continue;
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld); if (n.dot(dir) > 0) n.negate();
      const m = decal(tex, w, h, 0.5); m.position.copy(hit.point).addScaledVector(n, 0.02); m.lookAt(hit.point.clone().add(n)); heliRoot.add(m); return m;
    }
    return null;
  };
  const LW = '#e9e6dd';
  const logoT = canvasTex(256, 256, (g) => drawLogo(g, 128, 128, 108, LW));
  const nameT = canvasTex(1024, 160, (g) => { g.fillStyle = LW; g.font = 'bold 104px Helvetica, Arial'; g.textAlign = 'center'; g.fillText('SCP FOUNDATION', 512, 112); });
  const unitT = canvasTex(1024, 128, (g) => { g.fillStyle = LW; g.font = 'bold 70px Helvetica, Arial'; g.textAlign = 'center'; g.fillText('MTF NU-7 · HAMMER 2', 512, 90); });
  const warnT = canvasTex(512, 96, (g) => { g.fillStyle = '#d9b21a'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#111'; for (let x = -96; x < 512; x += 64) { g.beginPath(); g.moveTo(x, 96); g.lineTo(x + 32, 96); g.lineTo(x + 96 + 32, 0); g.lineTo(x + 96, 0); g.fill(); } g.fillStyle = '#d9b21a'; g.fillRect(60, 20, 392, 56); g.fillStyle = '#111'; g.font = 'bold 40px Helvetica, Arial'; g.textAlign = 'center'; g.fillText('SCP TRANSPORT', 256, 62); });
  livery.length = 0;
  for (const side of [1, -1]) {
    livery.push(stick(logoT, 1.05, 1.05, side, -1.4, [1.7, 1.5, 1.9, 1.3]));
    livery.push(stick(nameT, 2.9, 0.45, side, 4.6, [2.2, 2.0, 2.4, 1.8, 2.6]));
    livery.push(stick(unitT, 1.6, 0.2, side, -4.6, [1.4, 1.6, 1.2, 1.8]));
    livery.push(stick(warnT, 1.1, 0.2, side, 0.6, [0.95, 1.1, 0.8]));
  }
  const hb = new THREE.Box3().setFromObject(heliRoot); HELI_TOP = hb.max.y;
  // motion-blur discs
  const blur = canvasTex(256, 256, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, w * 0.05, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(30,30,30,.0)'); gr.addColorStop(0.2, 'rgba(30,30,30,.35)'); gr.addColorStop(0.93, 'rgba(30,30,30,.28)'); gr.addColorStop(1, 'rgba(30,30,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  if (rotorPivot) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(8.18, 48), new THREE.MeshBasicMaterial({ map: blur, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    disc.rotation.x = -Math.PI / 2; disc.position.copy(rotorPivot.position); disc.position.y += 0.05; heliRoot.add(disc); rotorPivot.userData.disc = disc;
  }
  // navigation lights: red port, green starboard, white tail, red anti-collision beacons top and belly
  const light = (col, k, x, y, z, sz) => { const m = new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(col).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); const sp = new THREE.Sprite(m); sp.position.set(x, y, z); sp.scale.setScalar(sz); heliRoot.add(sp); return sp; };
  const L = hb.min.z, T = hb.max.z, W = Math.max(Math.abs(hb.min.x), hb.max.x);
  navLights.port = light(0xff2a1a, 3, -Math.min(W, 2.3), 1.55, T - 2.2, 0.32);
  navLights.stbd = light(0x2aff5a, 2.5, Math.min(W, 2.3), 1.55, T - 2.2, 0.32);
  navLights.tail = light(0xffffff, 3, 0, 2.2, T - 0.3, 0.35);
  navLights.top = light(0xff1a10, 8, 0, HELI_TOP - 1.25, 1.6, 0.7);
  navLights.belly = light(0xff1a10, 8, 0, hb.min.y + 0.85, -1.0, 0.7);
})();
const heli = {
  pos: new V3(FOB.x, FOB.y + 0.35, FOB.z), vel: new V3(), yaw: Math.PI * 0.08, pitch: 0, roll: 0,
  col: 0, landed: true, crashed: false, fuel: 1200, hover: false, altHold: null, rotorRPM: 1, landedTime: 0, maxExpo: 0,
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
  m.traverse((o) => { if (o.isMesh) o.material = /EYES/i.test(o.material.name) ? eyeMaterial(o.material) : skinMaterial(o.material); });
  s096.bag = buildHood(); s096.bag.visible = false; scene.add(s096.bag);
})();

// The model ships a washed-out game texture with lighting painted in and no metalness value (glTF reads that as fully metallic).
// Rebuild it as skin: toned albedo, a normal map lifted from the painted wrinkles, wet roughness where there's blood,
// then in the shader: veins and mottling anchored to the body, forest dirt on the feet and hands, red light bleeding through thin skin.
function skinMaterial(old) {
  const img = old.map.image, W = img.width, Hh = img.height;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
  const src = g.getImageData(0, 0, W, Hh), d = src.data;
  const alb = g.createImageData(W, Hh), rgh = g.createImageData(W, Hh), nrm = g.createImageData(W, Hh);
  const hgt = new Float32Array(W * Hh);
  let ss = 9; const r1 = () => (ss = (ss * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < W * Hh; i++) {
    const r = d[i * 4] / 255, gg = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255;
    const l = 0.299 * r + 0.587 * gg + 0.114 * b, blood = clamp((r - (gg + b) / 2) * 2.2, 0, 1);
    // pull the blown-out white down to a sickly, slightly grey-green pallor; keep painted shading and blood
    const k = Math.pow(l, 1.45) / Math.max(l, 1e-3);
    let R = r * k * 0.8, G = gg * k * 0.76, B = b * k * 0.73;
    R = lerp(R, R * 0.62, blood * 0.4); G = lerp(G, G * 0.5, blood * 0.4); B = lerp(B, B * 0.5, blood * 0.4);
    alb.data[i * 4] = R * 255; alb.data[i * 4 + 1] = G * 255; alb.data[i * 4 + 2] = B * 255; alb.data[i * 4 + 3] = 255;
    const rough = clamp(0.58 - blood * 0.32 + (r1() - 0.5) * 0.08, 0.18, 0.8) * 255;
    rgh.data[i * 4] = rgh.data[i * 4 + 1] = rgh.data[i * 4 + 2] = rough; rgh.data[i * 4 + 3] = 255;
    hgt[i] = l + (r1() - 0.5) * 0.035;
  }
  // blur the height a touch, then Sobel it into a tangent-space normal map
  const hb = new Float32Array(W * Hh);
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { let a = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) a += hgt[((y + dy + Hh) % Hh) * W + ((x + dx + W) % W)]; hb[y * W + x] = a / 9; }
  const at = (x, y) => hb[((y + Hh) % Hh) * W + ((x + W) % W)];
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const sx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
    const sy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
    const n = new V3(-sx * 3.6, sy * 3.6, 1).normalize(), i = (y * W + x) * 4;
    nrm.data[i] = (n.x * 0.5 + 0.5) * 255; nrm.data[i + 1] = (n.y * 0.5 + 0.5) * 255; nrm.data[i + 2] = (n.z * 0.5 + 0.5) * 255; nrm.data[i + 3] = 255;
  }
  const toTex = (data, srgb) => { const c = document.createElement('canvas'); c.width = W; c.height = Hh; c.getContext('2d').putImageData(data, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const mat = new THREE.MeshPhysicalMaterial({
    map: toTex(alb, true), normalMap: toTex(nrm, false), normalScale: new THREE.Vector2(1.25, 1.25), roughnessMap: toTex(rgh, false),
    roughness: 1, metalness: 0, sheen: 0.35, sheenRoughness: 0.45, sheenColor: new THREE.Color(0.9, 0.62, 0.58),
    clearcoat: 0.12, clearcoatRoughness: 0.42, envMapIntensity: 0.85, side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vBP;
      float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      float sDirt;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 p = vBP;
        float blot = n3(p * 2.6), fine = n3(p * 13.0) * 0.6 + n3(p * 31.0) * 0.4;
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.83, 0.82, 0.9), smoothstep(0.5, 0.85, blot) * 0.8);     // bruise-grey blotches
        diffuseColor.rgb *= 0.9 + 0.2 * fine;
        float vn = n3(p * 4.2 + 3.1) * 0.65 + n3(p * 9.0) * 0.35;                                          // vein network under the skin
        float vein = (1.0 - smoothstep(0.0, 0.035, abs(vn - 0.5))) * smoothstep(0.35, 0.65, n3(p * 1.7));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.5, 0.56, 0.82), vein * 0.75);
        float smear = smoothstep(0.55, 0.85, n3(p * 3.3 + 7.0)) * (0.6 + 0.4 * fine);                    // dried mud and soot smears
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.5, 0.44), smear * 0.55);
        // it has been sitting in a forest after a crash: earth on the feet and shins, the hands and knuckles
        sDirt = smoothstep(-2.7, -3.9, p.y) + smoothstep(2.3, 3.4, abs(p.x)) * 0.9;
        sDirt = clamp(sDirt * (0.45 + 0.75 * n3(p * 7.0)), 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.105, 0.08), sDirt * 0.8); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n      roughnessFactor = mix(roughnessFactor, 0.92, sDirt);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      // subsurface: shadows pick up a red bounce, thin edges glow when the sun is behind them
      reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse * vec3(0.22, 0.03, 0.02);
      #if NUM_DIR_LIGHTS > 0
      { float edge = 1.0 - abs(dot(normal, geometryViewDir));
        float back = pow(clamp(dot(geometryViewDir, -directionalLights[0].direction), 0.0, 1.0), 3.0);
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.28, 0.18) * directionalLights[0].color * back * (0.25 + edge * 0.9) * 0.35 * (1.0 - sDirt); }
      #endif`);
  };
  return mat;
}
function eyeMaterial(old) {
  const t = old.map; t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshPhysicalMaterial({ name: 'eyes', map: t, color: 0xd8d2cc, roughness: 0.25, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1, side: THREE.DoubleSide });
}
function buildCrewman(src) {
  const g = fitModel(src, 1.8); g.updateMatrixWorld(true);
  src.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; if (!o.isBone) return; const k = o.name.replace(/^mixamorig:?/, '').replace(/_\d+$/, ''); o.userData.rest = o.quaternion.clone(); o.userData.P = o.parent.getWorldQuaternion(new THREE.Quaternion()); crew.bones[k] = o; });
  // crouched against the cab, knees up, forearms over his eyes, head down
  const m = crew;
  poseBone(m, 'LeftUpLeg', AX, -1.45, AZ, -0.15); poseBone(m, 'RightUpLeg', AX, -1.45, AZ, 0.15);
  poseBone(m, 'LeftLeg', AX, 2.1); poseBone(m, 'RightLeg', AX, 2.1);
  poseBone(m, 'Spine', AX, 0.35); poseBone(m, 'Spine1', AX, 0.25); poseBone(m, 'Neck', AX, 0.45);
  // (this copy is still in T-pose: drop the arms to the sides first, then bring them up over the face)
  poseBone(m, 'LeftArm', AX, -2.15, AZ, -1.3); poseBone(m, 'RightArm', AX, -2.15, AZ, 1.3);
  poseBone(m, 'LeftForeArm', AX, -2.1); poseBone(m, 'RightForeArm', AX, -2.1);
  const x = TGT.x + 19.5, z = TGT.z + 26.5; crew.pos.set(x, H(x, z), z);
  g.position.set(x, crew.pos.y - 0.62, z); g.rotation.y = Math.atan2(x - TGT.x, z - TGT.z);   // back to it
  crew.g = g; scene.add(g);
}
function stepCrewman(dt) {
  const g = crew.g; if (!g) return;
  if (!crew.alive) { crew.fall = Math.min(1, crew.fall + dt * 2.2); g.rotation.z = Math.PI / 2 * 0.9 * crew.fall; return; }
  g.rotation.z = (Math.random() - 0.5) * 0.02; g.rotation.x = (Math.random() - 0.5) * 0.015;      // shaking
  const near = Math.min(camera.position.distanceTo(crew.pos), heli.pos.distanceTo(crew.pos));
  if (!crew.warned && near < 140 && running) { crew.warned = true; radio('There\'s a survivor behind the cab! One of the transport crew, hands over his eyes. Leave him, he\'s not looking.', 'HAMMER ACTUAL'); }
}
// world-space placement (model at the origin, facing +Z, rest pose) → a child of the bone, so it rides the skeleton
function attachToBone(bone, obj, pos, eul) {
  bone.updateMatrixWorld(true);
  const want = new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(eul), new V3(1, 1, 1));
  const local = bone.matrixWorld.clone().invert().multiply(want);
  local.decompose(obj.position, obj.quaternion, obj.scale); bone.add(obj);
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}
// woodland camo printed over the guard uniform's white cloth (keeping its folds and shading), vest and gloves left black
function camoMaterial(old) {
  const img = old.map.image, W = img.width, Hh = img.height;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const g = cv.getContext('2d'); g.drawImage(img, 0, 0);
  const id = g.getImageData(0, 0, W, Hh), d = id.data;
  const pal = [[0.29, 0.32, 0.2], [0.42, 0.39, 0.27], [0.2, 0.22, 0.15], [0.12, 0.12, 0.1]];
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255;
    const l = 0.299 * r + 0.587 * gg + 0.114 * b, sat = Math.max(r, gg, b) - Math.min(r, gg, b);
    const cloth = smooth(0.45, 0.62, l) * (1 - smooth(0.08, 0.16, sat));
    if (cloth <= 0) { d[i] *= 0.92; d[i + 1] *= 0.95; d[i + 2] *= 0.88; continue; }   // black kit, nudged toward olive-black
    const u = x / W * 9, v = y / Hh * 9;
    const n1 = vnoise(u, v) * 0.65 + vnoise(u * 2.3 + 7, v * 2.3) * 0.35, n2 = vnoise(u * 1.6 + 31, v * 1.6 - 5);
    const c = n1 < 0.36 ? pal[3] : n1 < 0.5 ? pal[2] : n2 > 0.55 ? pal[1] : pal[0];
    const sh = Math.pow(l / 0.86, 1.1);
    d[i] = lerp(r, c[0] * sh, cloth) * 255; d[i + 1] = lerp(gg, c[1] * sh, cloth) * 255; d[i + 2] = lerp(b, c[2] * sh, cloth) * 255;
  }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = old.clone(); m.map = t; m.roughnessMap = null; m.metalnessMap = null; m.roughness = 0.88; m.metalness = 0; m.envMapIntensity = 0.55;   // the source map made the kit look wet
  return m;
}
// procedural kit: an M4-pattern carbine (props only — nobody fires), a radio pack, the Nu-7 chest patch
function mtfKit() {
  const blk = new THREE.MeshStandardMaterial({ color: 0x1b1c1d, roughness: 0.55, metalness: 0.55 });
  const poly = new THREE.MeshStandardMaterial({ color: 0x232421, roughness: 0.8, metalness: 0.05 });
  const tan = new THREE.MeshStandardMaterial({ color: 0x6b6148, roughness: 0.85 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0a1a22, roughness: 0.05, metalness: 0.9 });
  const B = (w, h, d, m, x, y, z) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); return me; };
  const C = (r1, r2, l, m, x, y, z, seg = 10) => { const me = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, l, seg), m); me.rotation.z = Math.PI / 2; me.position.set(x, y, z); return me; };
  const rifle = new THREE.Group();                                        // long axis = +X (muzzle), 0.84 m overall
  rifle.add(B(0.2, 0.055, 0.03, blk, 0.0, 0, 0));                         // upper receiver
  rifle.add(B(0.16, 0.05, 0.028, blk, -0.01, -0.045, 0));                 // lower receiver
  rifle.add(B(0.2, 0.05, 0.045, tan, 0.2, 0.002, 0));                     // handguard (FDE)
  rifle.add(C(0.009, 0.009, 0.2, blk, 0.39, 0.005, 0));                   // barrel
  rifle.add(C(0.014, 0.012, 0.05, blk, 0.5, 0.005, 0));                   // muzzle device
  rifle.add(B(0.03, 0.05, 0.004, blk, 0.27, 0.04, 0));                    // front sight post
  rifle.add(B(0.06, 0.03, 0.03, blk, -0.13, -0.005, 0));                  // buffer tube
  rifle.add(B(0.14, 0.06, 0.035, poly, -0.22, -0.02, 0));                 // stock
  const mag = B(0.03, 0.13, 0.022, poly, 0.03, -0.11, 0); mag.rotation.z = 0.18; rifle.add(mag);
  const grip = B(0.025, 0.08, 0.025, poly, -0.07, -0.085, 0); grip.rotation.z = -0.35; rifle.add(grip);
  rifle.add(C(0.017, 0.017, 0.11, blk, 0.0, 0.06, 0, 12));                // optic tube
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.015, 12), glass); lens.position.set(0.056, 0.06, 0); lens.rotation.y = Math.PI / 2; rifle.add(lens);
  rifle.add(B(0.68, 0.012, 0.006, tan, 0.02, 0.0, -0.035));               // sling run
  const pack = new THREE.Group();
  pack.add(B(0.28, 0.36, 0.12, poly, 0, 0, 0));
  pack.add(B(0.2, 0.12, 0.06, tan, 0, -0.08, -0.08));
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.005, 0.7, 5), blk); ant.position.set(-0.11, 0.5, 0); ant.rotation.z = 0.12; pack.add(ant);
  const patchTex = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#3d4129'; g.fillRect(0, 0, w, h); g.strokeStyle = '#151612'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4); g.fillStyle = '#d9d3bd'; g.font = 'bold 22px Helvetica, Arial'; g.textAlign = 'center'; g.fillText('MTF Nu-7', w / 2, 28); g.font = '13px Helvetica, Arial'; g.fillText('HAMMER DOWN', w / 2, 50); });
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.055), new THREE.MeshStandardMaterial({ map: patchTex, roughness: 0.9 }));
  return { rifle, pack, patch };
}
// put the hood over the whole head: centre it between the head bone and the eyes, size it to the skull, ride on the bone
function fitHood() {
  const bag = s096.bag, head = s096.head; if (!head) return;
  s096.root.updateMatrixWorld(true);
  let eyes = null; s096.root.traverse((o) => { if (o.isSkinnedMesh && o.material.name === 'eyes') eyes = o; });
  const hp = head.getWorldPosition(new V3());
  const ec = eyes ? new THREE.Box3().setFromObject(eyes, true).getCenter(new V3()) : hp.clone().add(new V3(0, 0.15, 0));
  const centre = hp.clone().lerp(ec, 0.55), rad = Math.max(0.16, hp.distanceTo(ec) * 1.25);
  const ws = head.getWorldScale(new V3()), wq = head.getWorldQuaternion(new THREE.Quaternion());
  head.add(bag); bag.position.copy(head.worldToLocal(centre));
  bag.quaternion.copy(wq.invert()).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), s096.root.rotation.y));
  const k = rad * 0.9 / 0.2; bag.scale.set(k * 1.05 / ws.x, k * 1.2 / ws.y, k * 1.12 / ws.z);
  bag.userData.fitted = true;
}
// the containment hood: heavy black canvas, lumpy where it's cinched, with a drawstring
function buildHood() {
  const cloth = canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#26221d'; g.fillRect(0, 0, w, w);
    for (let y = 0; y < w; y += 2) { g.fillStyle = `rgba(0,0,0,${0.15 + Math.random() * 0.15})`; g.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(80,70,58,${0.05 + Math.random() * 0.08})`; g.fillRect(x, 0, 1, w); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(90,70,50,${Math.random() * 0.12})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * w, 4 + Math.random() * 18, 0, 7); g.fill(); }
  });
  cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping; cloth.repeat.set(3, 2);
  const geo = new THREE.SphereGeometry(0.2, 28, 20), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new V3().fromBufferAttribute(p, i), d = v.clone().normalize();
    let k = 1 + (vnoise(d.x * 4 + 3, d.y * 4 + d.z * 3) - 0.5) * 0.16;
    if (d.y < -0.55) k *= lerp(1, 0.78, smooth(-0.55, -0.85, d.y)) * (1 + Math.sin(Math.atan2(d.z, d.x) * 9) * 0.04);   // gathered at the neck
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  geo.computeVertexNormals();
  const g = new THREE.Group();
  const bag = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.97, envMapIntensity: 0.5 })); bag.castShadow = true; g.add(bag);
  const cord = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.008, 6, 28), new THREE.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 0.9 }));
  cord.rotation.x = Math.PI / 2; cord.position.y = -0.16; g.add(cord);
  return g;
}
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
let secTpl = null, personN = 0;
// a Site-64 security officer with the same procedural skeleton as the team (for the 173 crate crew)
function makePerson(name) {
  const c = SkeletonUtils.clone(secTpl); const g = fitModel(c, 1.8); g.updateMatrixWorld(true);
  const bones = {};
  c.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; if (!o.isBone) return; const k = o.name.replace(/^mixamorig:?/, '').replace(/_\d+$/, ''); if (!/^(Hips|Spine|Spine1|Spine2|Neck|LeftArm|LeftForeArm|RightArm|RightForeArm|LeftUpLeg|LeftLeg|LeftFoot|RightUpLeg|RightLeg|RightFoot)$/.test(k)) return;
    o.userData.rest = o.quaternion.clone(); o.userData.P = o.parent.getWorldQuaternion(new THREE.Quaternion()); bones[k] = o; });
  scene.add(g);
  return { g, bones, pos: new V3(), phase: Math.random() * 6, moving: 0, slot: 20 + personN++, alive: true, state: 'op', name, fall: 0, look: 0, carry: 0 };
}
const crew = { alive: true, state: 'hiding', pos: new V3(), g: null, bones: {}, fall: 0, slot: -1, warned: false };
(function buildTeam() {
  const crewSrc = SkeletonUtils.clone(gGuard.scene);              // before the team's camo and kit: the transport crew wear Foundation security whites
  secTpl = SkeletonUtils.clone(gGuard.scene); secTpl.updateMatrixWorld(true);       // Site-64 security for the other containments: whites, arms down
  secTpl.traverse((o) => {
    if (o.isBone && /LeftArm(_|$)/.test(o.name.replace('mixamorig', ''))) rotateBoneWorld(o, new V3(0, 0, 1), -1.25);
    if (o.isBone && /RightArm(_|$)/.test(o.name.replace('mixamorig', ''))) rotateBoneWorld(o, new V3(0, 0, 1), 1.25);
  });
  const tpl = gGuard.scene; tpl.updateMatrixWorld(true);
  tpl.traverse((o) => {
    if (o.isBone && /LeftArm(_|$)/.test(o.name.replace('mixamorig', ''))) rotateBoneWorld(o, new V3(0, 0, 1), -1.25);
    if (o.isBone && /RightArm(_|$)/.test(o.name.replace('mixamorig', ''))) rotateBoneWorld(o, new V3(0, 0, 1), 1.25);
  });
  // from site-security whites to a combat MTF: woodland camo uniform, olive helmet, smoked visor
  tpl.traverse((o) => {
    if (!o.isMesh) return;
    const n = o.material.name;
    if (n === 'guard') o.material = camoMaterial(o.material);
    else if (n === 'helmet') { o.material = o.material.clone(); o.material.color.setRGB(0.36, 0.4, 0.27); o.material.roughnessMap = null; o.material.roughness = 0.82; o.material.envMapIntensity = 0.5; }
    else if (n === 'visor') { o.material = o.material.clone(); o.material.map = null; o.material.color.setRGB(0.035, 0.035, 0.035); o.material.roughness = 0.62; o.material.metalness = 0; }   // visor taped over: they go in blind
  });
  const blindTpl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.075, 0.3), new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 1 }));
  const kit = mtfKit();
  buildCrewman(crewSrc);
  for (let i = 0; i < 6; i++) {
    const c = SkeletonUtils.clone(tpl);
    const g = fitModel(c, 1.82);
    let head = null, chest = null; c.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; if (o.isBone && /Head(_|$)/.test(o.name.replace('mixamorig', ''))) head = o; if (o.isBone && /Spine2(_|$)/.test(o.name.replace(/^mixamorig:?/, ''))) chest = o; });
    if (chest) {
      g.updateMatrixWorld(true);
      // slung carbine across the chest, muzzle down to the left; radio pack + antenna on the back; unit patch on the chest
      const rifle = kit.rifle.clone(); attachToBone(chest, rifle, new V3(0.08, 1.1, 0.34), new THREE.Euler(0, -Math.PI / 2, -0.55));   // low ready: muzzle forward and down
      const low = { p: rifle.position.clone(), q: rifle.quaternion.clone() };
      const tmp = new THREE.Object3D(); attachToBone(chest, tmp, new V3(0.14, 1.45, 0.42), new THREE.Euler(0, -Math.PI / 2, 0.02));                 // shouldered: level, aimed ahead
      const aim = { p: tmp.position.clone(), q: tmp.quaternion.clone() }; chest.remove(tmp);
      const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(1, 0.75, 0.35).multiplyScalar(7), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      flash.position.set(0.56, 0.005, 0); flash.scale.setScalar(0.45); flash.visible = false; rifle.add(flash);
      c.userData.gun = { rifle, low, aim, flash, k: 0 };
      attachToBone(chest, kit.pack.clone(), new V3(0, 1.3, -0.2), new THREE.Euler(0, 0, 0));
      attachToBone(chest, kit.patch.clone(), new V3(0.11, 1.42, 0.165), new THREE.Euler(-0.1, 0, 0));
    }
    const blind = blindTpl.clone(); scene.add(blind);
    // skeleton for the procedural walk: rest pose + each bone's parent orientation in the character's own space
    g.updateMatrixWorld(true);
    const bones = {};
    c.traverse((o) => { if (!o.isBone) return; const k = o.name.replace(/^mixamorig:?/, '').replace(/_\d+$/, ''); if (!/^(Hips|Spine|Spine1|Spine2|Neck|LeftArm|LeftForeArm|RightArm|RightForeArm|LeftUpLeg|LeftLeg|LeftFoot|RightUpLeg|RightLeg|RightFoot)$/.test(k)) return;
      o.userData.rest = o.quaternion.clone(); o.userData.P = o.parent.getWorldQuaternion(new THREE.Quaternion()); bones[k] = o; });
    g.visible = false; scene.add(g);
    team.push({ g, head, blind, bones, pos: new V3(), state: 'aboard', phase: Math.random() * 6, slot: i, moving: 0, gun: c.userData.gun, look: 0, fireT: Math.random(), fall: 0, alive: true });
  }
})();
// on foot: after you set down, you're Hammer-1 on point with SCRAMBLE goggles, an M4 and the hood
const foot = { op: null, crouch: false, hold: 0, active: false, used: false, done: false, pos: new V3(), yaw: 0, pitch: 0, slot: 2, goggles: true, gog: 'ok', gogT: 0, nextFault: 22, faultLen: 3, bagT: 0, bob: 0, moving: 0,
  ammo: 30, mags: 3, reloadT: 0, recoil: 0, flashT: 0, facePx: 0, faceSeen: false, masked: false, swap: 0 };
const mission = { stage: 'preflight', t: 0, bag: 0, board: 0, deployedAt: null, inWedge: false, objIdx: 0, enragedAt: null, ended: false, flags: {} };

// ───────────────────────────── nose camera (TV) ─────────────────────────────
const camRT = new THREE.WebGLRenderTarget(800, 600, { samples: 0 });   // a grainy TV feed doesn't need anti-aliasing
let eoFrame = 0;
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
// terrain between two points: a sample every ~12 m, so a ridge kilometres away can't slip between samples
function occluded(a, b) {
  const n = clamp(Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 12), 24, 420);
  for (let i = 1; i < n; i++) { const t = i / n; const x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t), z = lerp(a.z, b.z, t); if (H(x, z) > y + 0.2) return true; }
  return false;
}
// anything that hides SCP-096's face from a viewer: the hillside, a tree crown, or somebody standing in the way
function faceHidden(eye, face) {
  if (occluded(eye, face)) return 'terrain';
  // people: anyone whose head or body sits on the line (teammates, the driver)
  const dir = face.clone().sub(eye), L = dir.length(); dir.divideScalar(L);
  const blockers = team.filter((m) => m.alive && m.g && m.g.visible && m.state !== 'aboard' && m.state !== 'player').map((m) => m.pos);
  if (crew.alive && crew.g && crew.g.visible) blockers.push(crew.pos);
  for (const p of blockers) for (const [h, r] of [[1.62, 0.2], [1.25, 0.3], [0.8, 0.3]]) {
    const cx = p.x - eye.x, cy = p.y + h - eye.y, cz = p.z - eye.z, along = cx * dir.x + cy * dir.y + cz * dir.z;
    if (along < 0.3 || along > L - 0.5) continue;
    const px = cx - dir.x * along, py = cy - dir.y * along, pz = cz - dir.z * along;
    if (px * px + py * py + pz * pz < r * r) return 'person';
  }
  // forest: where the sight line runs low through the trees, the dense middle of a crown hides it
  let thick = 0; const step = 2.5, n = Math.floor(L / step);
  for (let i = 1; i < n; i++) {
    const t = i / n, x = lerp(eye.x, face.x, t), y = lerp(eye.y, face.y, t), z = lerp(eye.z, face.z, t);
    if (y - H(x, z) > 45) continue;
    const gx = Math.floor(x / 40), gz = Math.floor(z / 40);
    hit: for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const list = treeGrid.get(`${gx + a},${gz + b}`); if (!list) continue;
      for (const tr of list) { if (y > tr.top || y < tr.y) continue; const r = crownRadiusAt(tr, y); if (r > 0 && Math.hypot(tr.x - x, tr.z - z) < r * 0.7) { thick += L / n; break hit; } }
    }
    if (thick >= 2.4) return 'trees';   // the dense middle of one crown is enough
  }
  return null;
}
const _p = new V3();
function exposureFrom(cam, viewH) {
  if (!['sit'].includes(s096.state)) return { e: 0, px: 0 };
  const hp = updHeadPos();
  const to = cam.position.clone().sub(hp); const d = to.length(); to.divideScalar(d);
  const cosA = to.dot(faceVec());
  if (cosA < 0.26) return { e: 0, px: 0 };   // more than ~75° off its face: you see the side or back of its head, not the face
  _p.copy(hp).project(cam);
  if (_p.z > 1 || Math.abs(_p.x) > 1.02 || Math.abs(_p.y) > 1.02) return { e: 0, px: 0 };
  const hid = faceHidden(cam.position, hp); exposureFrom.hidden = hid;
  if (hid) return { e: 0, px: 0, hid };
  const px = FACE_M / d * viewH / (2 * Math.tan(cam.fov * Math.PI / 360));
  const k = smooth(0.26, 0.77, cosA);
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
  if (foot.active) { footKey(e.code); return; }
  if (e.code === 'KeyC') {   // cue the camera: the 096 strobe if that's the nearest job, otherwise whatever you're after
    const d96 = s096.state === 'sit' || s096.state === 'bagged' ? Math.hypot(heli.pos.x - STROBE.x, heli.pos.z - STROBE.z) : Infinity, other = BR.cueTarget(heli.pos);
    const tgt = other && (d96 === Infinity || Math.hypot(heli.pos.x - other.x, heli.pos.z - other.z) < d96) ? other : STROBE;
    flir.spi.copy(tgt); flir.fov = Math.min(flir.fov, 12); sfx('switch'); audio.cueUntil = performance.now() + 650;
  }
  if (e.code === 'KeyT') { flir.full = !flir.full; sfx('switch'); }
  if (e.code === 'KeyH') { heli.hover = !heli.hover; sfx('switch'); radio(heli.hover ? 'Hover hold on.' : 'Hover hold off.', 'CREW CHIEF', 'crew'); }
  if (e.code === 'KeyV') {
    sfx('switch');
    if (heli.altHold !== null) { heli.altHold = null; radio('Height hold off. Your collective.', 'CREW CHIEF', 'crew'); }
    else if (heli.landed || heli.crashed) radio('Lift off first, then hold height.', 'CREW CHIEF', 'crew');
    else { heli.altHold = Math.max(3, heli.pos.y - H(heli.pos.x, heli.pos.z)); radio(`Height hold on, ${Math.round(heli.altHold * FT)} feet. Shift and Ctrl move it.`, 'CREW CHIEF', 'crew'); }
  }
  if (e.code === 'Digit1') camMode = 'chase';
  if (e.code === 'Digit2') camMode = 'nose';
  if (e.code === 'Tab') mapBig = !mapBig;
});
addEventListener('keyup', (e) => { key[e.code] = false; });
addEventListener('blur', () => { for (const k in key) key[k] = false; });
canvas.addEventListener('mousedown', (e) => {
  if (foot.active) { if (document.pointerLockElement !== canvas) { canvas.requestPointerLock?.(); } else if (e.button === 0) fireM4(); return; }
  dragging = true;
});
addEventListener('mouseup', () => { dragging = false; });
addEventListener('mousemove', (e) => {
  if (foot.active) { if (document.pointerLockElement === canvas || dragging) { foot.yaw -= e.movementX * 0.0022; foot.pitch = clamp(foot.pitch - e.movementY * 0.0022, -1.3, 1.3); } return; }
  if (!dragging) return; camYaw -= e.movementX * 0.005; camPitch = clamp(camPitch + e.movementY * 0.004, -0.5, 1.2);
});
addEventListener('wheel', (e) => { if (!running) return; audio.wheelT = performance.now(); audio.wheelDir = Math.sign(e.deltaY); flir.fov = clamp(flir.fov * (e.deltaY > 0 ? 1.15 : 0.87), 1.2, 40); }, { passive: true });
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); if (post) post.resize(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); sizeHud(); });

// ───────────────────────────── audio ─────────────────────────────
const audio = { ctx: null, buf: {}, nodes: {}, muted: false };
// start pulling the score down while the player reads the briefing (it's big; it never blocks BEGIN)
const musicFetch = QS.has('mute') ? {} : Object.fromEntries(['hammer-down.flac', 'on-point.flac', 'chase.flac'].map((f) => [f, fetch('./assets/music/' + f).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })]));
Object.values(musicFetch).forEach((p) => p.catch(() => {}));
async function startAudio(muted) {
  audio.muted = muted; if (muted) return;
  const ctx = audio.ctx = QS.has('silentaudio') ? new OfflineAudioContext(2, 44100 * 120, 44100) : new AudioContext();   // silentaudio: test the graph without any output
  const files = { rotor: 'rotor.m4a', cabin: 'cabin.m4a', wind: 'wind.mp3', switch: 'switch-1.m4a', lever: 'lever.m4a', thunder: 'thunder-far.m4a', gear: 'gear-motor.m4a',
    // SCP-096's own sounds and music from SCP – Containment Breach (CC BY-SA 3.0)
    s96trig: 'scpcb/Triggered.m4a', s96scream: 'scpcb/Scream.m4a', s96sob: 'scpcb/096.m4a', s96angered: 'scpcb/096Angered.m4a', s96chase: 'scpcb/096Chase.m4a',
    // the rest of the breach, same source
    s173snap: 'scpcb/173_NeckSnap1.m4a', s173rattle1: 'scpcb/173_Rattle1.m4a', s173rattle2: 'scpcb/173_Rattle2.m4a', s173rattle3: 'scpcb/173_Rattle3.m4a', s173drag: 'scpcb/173_StoneDrag.m4a',
    s106breath: 'scpcb/106_Breathing.m4a', s106corr1: 'scpcb/106_Corrosion1.m4a', s106corr2: 'scpcb/106_Corrosion2.m4a', s106decay: 'scpcb/106_Decay0.m4a', s106decay1: 'scpcb/106_Decay1.m4a', s106laugh: 'scpcb/106_Laugh.m4a',
    s939alert1: 'scpcb/939_0Alert1.m4a', s939alert2: 'scpcb/939_0Alert2.m4a', s939attack: 'scpcb/939_0Attack1.m4a',
    s939lure1: 'scpcb/939_0Lure1.m4a', s939lure2: 'scpcb/939_0Lure2.m4a', s939lure3: 'scpcb/939_0Lure3.m4a', s939lure4: 'scpcb/939_0Lure4.m4a', s939lure5: 'scpcb/939_0Lure5.m4a',
    s939lureb1: 'scpcb/939_1Lure1.m4a', s939lureb2: 'scpcb/939_1Lure2.m4a', s939lureb3: 'scpcb/939_1Lure3.m4a', s939lurec1: 'scpcb/939_2Lure1.m4a', s939lurec2: 'scpcb/939_2Lure2.m4a',
    s682roar: 'scpcb/682_Roar.m4a' };
  await Promise.all(Object.entries(files).map(async ([k, f]) => { try { audio.buf[k] = await ctx.decodeAudioData(await (await fetch('./assets/sounds/' + f)).arrayBuffer()); } catch (e) { console.warn('sound', f, e); } }));
  // master → brick-wall limiter, so the scream can be very loud without clipping
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12;
  const out = audio.nodes.out = ctx.createGain(); lim.connect(out).connect(ctx.destination);           // MASTER volume (settings)
  const master = audio.nodes.master = ctx.createGain(); master.gain.value = 0.8; master.connect(lim);  // every sound effect goes through here (EFFECTS volume)
  // the scream gets its own loud bus straight into the limiter
  const sbus = audio.nodes.scream = ctx.createGain(); sbus.gain.value = 2.2; sbus.connect(lim);
  audio.spatial = new Set();
  audio.screamBufs = Promise.all([renderScream('panic', 13.5, 11), renderScream('run', 6, 23)]);     // fallback if the real files fail
  const mus = audio.nodes.music = ctx.createGain(); mus.gain.value = 0.6; mus.connect(lim);
  // nose turret: a geared servo whine when it slews, a higher motor note when it zooms
  {
    const sf = ctx.createBiquadFilter(); sf.type = 'bandpass'; sf.frequency.value = 1500; sf.Q.value = 2.2;
    const so = ctx.createOscillator(); so.type = 'sawtooth'; so.frequency.value = 96;
    const so2 = ctx.createOscillator(); so2.type = 'square'; so2.frequency.value = 193;
    const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true; const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 2800; nf.Q.value = 1.2; const ng = ctx.createGain(); ng.gain.value = 0.35;
    const sg = ctx.createGain(); sg.gain.value = 0;
    so.connect(sf); so2.connect(sf); ns.connect(nf).connect(ng).connect(sf); sf.connect(sg).connect(master);
    const zo = ctx.createOscillator(); zo.type = 'triangle'; zo.frequency.value = 700; const zf = ctx.createBiquadFilter(); zf.type = 'bandpass'; zf.frequency.value = 2100; zf.Q.value = 3;
    const zo2 = ctx.createOscillator(); zo2.type = 'sawtooth'; zo2.frequency.value = 1404; const zg = ctx.createGain(); zg.gain.value = 0;
    zo.connect(zf); zo2.connect(zf); zf.connect(zg).connect(master);
    so.start(); so2.start(); ns.start(); zo.start(); zo2.start();
    audio.nodes.servo = { so, so2, sf, sg, zo, zo2, zg };
  }
  // the score: two original themes rendered once, looping silently until their moment
  const bgm = audio.nodes.bgm = ctx.createGain(); bgm.gain.value = 0.62; bgm.connect(lim);
  // the two cues ship pre-rendered as lossless FLAC (sample-exact, so the loops are seamless); prefetched from the title screen
  const cue = (file, kind) => (musicFetch[file] || fetch('./assets/music/' + file).then((r) => r.arrayBuffer()))
    .then((ab) => ctx.decodeAudioData(ab)).catch((e) => { console.warn('music file', file, e); return renderMusic(kind); });
  Promise.all([cue('hammer-down.flac', 'flight'), cue('on-point.flac', 'mtf'), cue('chase.flac', 'chase')]).then(([fb, mb, cb]) => {
    const mk = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const g = ctx.createGain(); g.gain.value = 0; s.connect(g).connect(bgm); s.start(); return { s, g }; };
    audio.tracks = { flight: mk(fb), mtf: mk(mb), chase: mk(cb) };
  }).catch((e) => console.warn('music', e));
  audio.score = new Score(ctx, mus);   // follows the mission stage; steps aside for 096's own score when it screams
  // its quiet sobbing, heard when you're near it (muffled from inside the cabin)
  if (audio.buf.s96sob) { const s = ctx.createBufferSource(); s.buffer = audio.buf.s96sob; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 8000; const g = ctx.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(master); s.start(); audio.nodes.sob = { s, f, g }; }
  const loop = (k, gain) => { if (!audio.buf[k]) return null; const s = ctx.createBufferSource(); s.buffer = audio.buf[k]; s.loop = true; const g = ctx.createGain(); g.gain.value = gain; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 9000; s.connect(f).connect(g).connect(master); s.start(); return { s, g, f }; };
  audio.nodes.rotor = loop('rotor', 0.0); audio.nodes.cabin = loop('cabin', 0.0); audio.nodes.wind = loop('wind', 0.0);
  // low dread drone used when 096 is distressed
  applySound();
  // Site-64's breach siren: a two-tone wail from the yard, heard across the valley until 173 is boxed
  {
    const so = ctx.createOscillator(); so.type = 'sawtooth'; so.frequency.value = 560;
    const lfo = ctx.createOscillator(); lfo.type = 'triangle'; lfo.frequency.value = 0.42; const lg = ctx.createGain(); lg.gain.value = 170; lfo.connect(lg).connect(so.frequency);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.9;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000;
    const g = ctx.createGain(); g.gain.value = 0; const pn = ctx.createStereoPanner();
    so.connect(bp).connect(lp).connect(g).connect(pn).connect(master); so.start(); lfo.start();
    audio.nodes.siren = { g, lp, pn };
  }
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 41; const of = ctx.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 160; const og = ctx.createGain(); og.gain.value = 0; o.connect(of).connect(og).connect(master); o.start(); audio.nodes.drone = { o, g: og };
}
// ── difficulty (title screen + pause menu) ──
const DIFFS = {
  easy:   { expo: 0.6, gogFault: 1.5, blink: 13, crate: 2.4, hear: 0.7, hunt: 7.2, oldman: 1.3, tp: 40, reach: 20, fobWalk: 2.2, wake: 1200, crewWait: 14, spook: 6, spookFails: 4 },
  normal: { expo: 1,   gogFault: 1,   blink: 10, crate: 2.1, hear: 1,   hunt: 8.5, oldman: 1.65, tp: 30, reach: 28, fobWalk: 3, wake: 900, crewWait: 10, spook: 4.5, spookFails: 3 },
  hard:   { expo: 1.4, gogFault: 0.7, blink: 8,  crate: 1.8, hear: 1.3, hunt: 9.5, oldman: 2.0, tp: 22, reach: 34, fobWalk: 3.8, wake: 600, crewWait: 7, spook: 3.5, spookFails: 2 },
};
const diff = () => DIFFS[SND.diff] || DIFFS.normal;
// ── sound settings (title screen + pause menu): master, music, effects, which score ──
const SND = (() => { const d = { master: 0.9, music: 0.7, fx: 0.9, score: 'auto', diff: 'normal' }; try { return Object.assign(d, JSON.parse(localStorage.getItem('scpg-sound') || '{}')); } catch (e) { return d; } })();
function applySound() {
  try { localStorage.setItem('scpg-sound', JSON.stringify(SND)); } catch (e) { /* storage blocked */ }
  if (typeof mission !== 'undefined' && mission.t > 0 && SND.diff !== mission.diffUsed) mission.diffMixed = true;
  const n = audio.nodes; if (!audio.ctx || !n.out) return; const t = audio.ctx.currentTime;
  n.out.gain.setTargetAtTime(SND.master, t, 0.05);
  n.master.gain.setTargetAtTime(0.8 * SND.fx, t, 0.05); n.scream.gain.setTargetAtTime(2.2 * SND.fx, t, 0.05);
  if (n.music) n.music.gain.setTargetAtTime(0.6 * SND.music, t, 0.05); if (n.bgm) n.bgm.gain.setTargetAtTime(0.62 * SND.music, t, 0.05);
}
function bindSoundUI(root) {
  root.querySelectorAll('[data-snd]').forEach((el) => {
    const k = el.dataset.snd; el.value = el.type === 'range' ? Math.round(SND[k] * 100) : SND[k];
    const out = root.querySelector(`[data-sndv="${k}"]`); const show = () => { if (out) out.textContent = el.type === 'range' ? el.value + '%' : ''; };
    show(); el.oninput = () => { SND[k] = el.type === 'range' ? el.value / 100 : el.value; show(); applySound(); syncSoundUI(); };
  });
}
function syncSoundUI() { document.querySelectorAll('[data-snd]').forEach((el) => { const k = el.dataset.snd, v = el.type === 'range' ? Math.round(SND[k] * 100) : SND[k]; if (String(el.value) !== String(v)) el.value = v; const o = el.closest('.snd')?.querySelector(`[data-sndv="${k}"]`); if (o && el.type === 'range') o.textContent = el.value + '%'; }); }
document.querySelectorAll('.snd').forEach(bindSoundUI);
// positional one-shots: distance falloff + stereo pan from where the camera is facing
function play3d(k, pos, vol = 1, rate = 1, loop = false) {
  if (!audio.ctx || !audio.buf[k]) return null;
  const ctx = audio.ctx, s = ctx.createBufferSource(); s.buffer = audio.buf[k]; s.loop = loop; s.playbackRate.value = rate;
  const g = ctx.createGain(), p = ctx.createStereoPanner(); s.connect(g).connect(p).connect(audio.nodes.master);
  const h = { s, g, p, pos, vol }; place3d(h, true); s.start(); audio.spatial.add(h); s.onended = () => audio.spatial.delete(h); return h;
}
// the drive-in film: a wobbly theremin score for the whole reel, and a brass stab when the monster jumps. All synthesised, all positional.
function filmAudio(kind, pos, dur = 30) {
  if (!audio.ctx) return null;
  const ctx = audio.ctx, now = ctx.currentTime;
  if (kind === 'stop') { const h = pos; if (h && h.env) { h.env.gain.setTargetAtTime(0, now, 0.15); try { h.s.stop(now + 1); } catch (e) { /* already stopped */ } } return null; }
  const g = ctx.createGain(), p = ctx.createStereoPanner(), env = ctx.createGain(); env.connect(g).connect(p).connect(audio.nodes.master);
  let s;
  if (kind === 'theremin') {
    s = ctx.createOscillator(); s.type = 'sine';
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.6; lg.gain.value = 14; lfo.connect(lg).connect(s.frequency); lfo.start(now); lfo.stop(now + dur + 1);
    const notes = [440, 523, 466, 392, 440, 587, 523, 349, 392, 466, 440, 330];   // a slow, swooping spooky tune
    s.frequency.setValueAtTime(330, now);
    for (let i = 0, t = now + 0.5; t < now + dur; i++, t += 2.4) s.frequency.setTargetAtTime(notes[i % notes.length], t, 0.35);
    env.gain.setValueAtTime(0, now); env.gain.linearRampToValueAtTime(0.22, now + 2); env.gain.setValueAtTime(0.22, now + dur - 1.5); env.gain.linearRampToValueAtTime(0, now + dur);
    s.connect(env); s.start(now); s.stop(now + dur + 0.5);
  } else {   // sting: a detuned brass chord through a closing filter
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(3200, now); f.frequency.exponentialRampToValueAtTime(400, now + 1.3); f.connect(env);
    for (const hz of [146.8, 174.6, 207.7, 293.7]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz * (1 + (Math.random() - 0.5) * 0.008); o.connect(f); o.start(now); o.stop(now + 1.6); s = o; }
    env.gain.setValueAtTime(0, now); env.gain.linearRampToValueAtTime(0.32, now + 0.03); env.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
  }
  const h = { s, g, p, env, pos, vol: 1.4 }; place3d(h, true); audio.spatial.add(h); s.onended = () => audio.spatial.delete(h); return h;
}
const _r3 = new V3(), _d3 = new V3();
function place3d(h, now) {
  const d = Math.max(1, camera.position.distanceTo(h.pos)), k = h.vol * Math.min(1, 14 / d) * (1 - smooth(250, 900, d));
  _r3.set(1, 0, 0).applyQuaternion(camera.quaternion); _d3.copy(h.pos).sub(camera.position).normalize();
  const pan = clamp(_d3.dot(_r3), -1, 1) * 0.85, t = audio.ctx.currentTime;
  if (now) { h.g.gain.value = k; h.p.pan.value = pan; } else { h.g.gain.setTargetAtTime(k, t, 0.05); h.p.pan.setTargetAtTime(pan, t, 0.05); }
}
const isOffline = () => typeof OfflineAudioContext !== 'undefined' && audio.ctx instanceof OfflineAudioContext;
function ctxSuspend() { if (audio.ctx && !isOffline()) audio.ctx.suspend(); }
function ctxResume() { if (audio.ctx && !isOffline()) audio.ctx.resume(); }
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
function breachMood() {
  const st = mission.stage;
  if (['locate', 'insert', 'team', 'pickup', 'rtb'].includes(st) || s096.state === 'panic' || s096.state === 'run') return moodFor(st, s096.state, mission.ended);
  if (mission.ended) return 'off';
  if (st === 'preflight' && heli.landed) return 'calm';
  const n = BR.nearestFor(heli.pos); return n && n.d < 1500 ? 'hunt' : 'travel';
}
function updateAudio(dt, airspeed) {
  if (!audio.ctx) return;
  const n = audio.nodes, inside = camMode === 'nose' || flir.full, t = audio.ctx.currentTime;
  const hunt = BR.hunting(), sc = SND.score;
  if (audio.score) { audio.score.setMood(sc === 'off' || sc === 'classic' || hunt ? 'off' : foot.active ? (sc === 'eyesdown' ? 'hush' : 'off') : breachMood(), t); audio.score.update(t, dt); }   // on foot, "On Point" has it
  if (audio.spatial) for (const h of audio.spatial) place3d(h, false);
  if (n.siren) {
    const sp = new V3(S173.x, S173.y + 12, S173.z - 50), dd = Math.max(20, camera.position.distanceTo(sp));
    const on = BR.byId['173'].state !== 'contained' && running && !mission.ended && scare.t < 0;
    n.siren.g.gain.setTargetAtTime(on ? 0.16 * Math.min(1, 80 / dd) * (1 - smooth(600, 2600, dd)) : 0, t, 0.3);
    n.siren.lp.frequency.setTargetAtTime(inside ? 1200 : 1800 + 4200 * (1 - smooth(100, 1500, dd)), t, 0.3);
    _r3.set(1, 0, 0).applyQuaternion(camera.quaternion); _d3.copy(sp).sub(camera.position).normalize(); n.siren.pn.pan.setTargetAtTime(clamp(_d3.dot(_r3), -1, 1) * 0.7, t, 0.1);
  }
  const far = foot.active ? clamp(22 / Math.max(22, camera.position.distanceTo(heli.pos)), 0.02, 1) : 1;
  if (n.rotor) { n.rotor.s.playbackRate.setTargetAtTime(0.86 + heli.col * 0.28, t, 0.3); n.rotor.g.gain.setTargetAtTime(heli.crashed ? 0 : (inside ? 0.45 : 0.85) * (0.55 + heli.col * 0.6) * far, t, 0.2); n.rotor.f.frequency.setTargetAtTime(inside ? 1400 : 9000, t, 0.2); }
  if (n.cabin) n.cabin.g.gain.setTargetAtTime(heli.crashed ? 0 : inside ? 0.35 : 0.05, t, 0.3);
  if (n.wind) n.wind.g.gain.setTargetAtTime(smooth(8, 75, airspeed) * 0.35, t, 0.4);
  if (n.drone) n.drone.g.gain.setTargetAtTime(s096.state === 'panic' || s096.state === 'run' ? 0.22 : exposure > 5 ? 0.06 : 0, t, 0.5);
  // while it screams, the rotor and cabin noise duck so the scream cuts through
  const duck = s096.state === 'panic' || s096.state === 'run' ? 0.4 : 1;
  if (n.rotor && duck < 1) n.rotor.g.gain.setTargetAtTime((inside ? 0.45 : 0.85) * (0.55 + heli.col * 0.6) * duck * far, t, 0.15);
  if (n.cabin && duck < 1) n.cabin.g.gain.setTargetAtTime((inside ? 0.35 : 0.05) * duck * far, t, 0.15);
  const dist096 = s096.root.position.distanceTo(heli.pos);
  if (n.servo) {
    const now = performance.now(), cam = running && !foot.active && flir.on && !avert;
    const slew = cam && (key.ArrowLeft || key.ArrowRight || key.ArrowUp || key.ArrowDown || now < (audio.cueUntil || 0));
    const zoomIn = cam && (key.KeyZ || (now - (audio.wheelT || 0) < 180 && audio.wheelDir < 0)), zoomOut = cam && (key.KeyX || (now - (audio.wheelT || 0) < 180 && audio.wheelDir > 0));
    const lvl = inside ? 0.26 : 0.14;
    n.servo.sg.gain.setTargetAtTime(slew ? lvl : 0, t, slew ? 0.025 : 0.06);
    n.servo.so.frequency.setTargetAtTime(slew ? 104 + Math.sin(now / 90) * 4 : 70, t, 0.06); n.servo.so2.frequency.setTargetAtTime(slew ? 211 : 140, t, 0.06);
    n.servo.zg.gain.setTargetAtTime(zoomIn || zoomOut ? lvl * 0.75 : 0, t, 0.035);
    n.servo.zo.frequency.setTargetAtTime(zoomIn ? 880 : 620, t, 0.25); n.servo.zo2.frequency.setTargetAtTime(zoomIn ? 1766 : 1244, t, 0.25);
  }
  if (audio.tracks) {
    const calm = !mission.ended && s096.state !== 'panic' && s096.state !== 'run' && !hunt, themes = sc === 'auto' || sc === 'classic';
    const wF = calm && !foot.active && (sc === 'classic' || (!audio.score && sc === 'auto')) ? (mission.stage === 'preflight' ? 0.4 : 0.9) : 0, wM = calm && foot.active && themes ? 0.62 : 0;   // "Eyes Down" is the flight score; "Hammer Down" if you pick it
    audio.tracks.flight.g.gain.setTargetAtTime(wF, t, wF > audio.tracks.flight.g.gain.value ? 2.2 : 0.6);
    audio.tracks.mtf.g.gain.setTargetAtTime(wM, t, wM > audio.tracks.mtf.g.gain.value ? 1.6 : 0.6);
    // the chase cue slams in the moment it starts running, and stays until it's over
    const wC = !mission.ended && (s096.state === 'run' || hunt) && scare.t < 0 && sc !== 'off' ? 1.0 : 0;
    if (audio.tracks.chase) audio.tracks.chase.g.gain.setTargetAtTime(wC, t, wC ? 0.05 : 0.8);
  }
  // the scream: louder and a little higher as it closes in
  if (audio.shriek) {
    const k = 1 - smooth(40, 1400, dist096);
    audio.shriek.g.gain.setTargetAtTime(mission.flags.caught || s096.state === 'contained' ? 0 : 0.6 + 0.8 * k, t, 0.1);
    audio.shriek.s.playbackRate.setTargetAtTime(audio.shriek.real ? 0.97 + 0.1 * k : 0.92 + 0.22 * k, t, 0.2);
  }
  if (n.sob) {
    const near = 1 - smooth(15, 320, dist096);
    const v = s096.state === 'sit' || s096.state === 'bagged' ? near * (inside ? 0.55 : 0.9) : s096.state === 'loaded' ? 0.3 : 0;
    n.sob.g.gain.setTargetAtTime(v, t, 0.4); n.sob.f.frequency.setTargetAtTime(inside || s096.state === 'loaded' ? 1800 : 8000, t, 0.3);
  }
}

// ───────────────────────────── SCP-096's scream (synthesised, rendered once offline) ─────────────────────────────
// A cracked, sobbing wail: three detuned voices pushed through a distortion stage and a vocal formant bank, raw breath noise on top,
// pitch that rises and breaks in waves and jitters like a throat tearing, with slap-back echoes off the valley walls.
// 'panic' = 13.5 s of escalating wails with gasps between (its distress phase); 'run' = a continuous loopable shriek.
async function renderScream(mode, dur, seed) {
  const sr = 44100, oc = new OfflineAudioContext(1, Math.ceil(dur * sr), sr);
  let ss = seed; const rnd = () => (ss = (ss * 16807) % 2147483647) / 2147483647;
  const STEP = 0.01, N = Math.ceil(dur / STEP);
  const f0 = new Float32Array(N), amp = new Float32Array(N), gasp = new Float32Array(N), vow = new Float32Array(N);
  // phrase plan
  const segs = [];
  if (mode === 'panic') {
    let t = 0.05;
    while (t < dur - 2.6) { const L = lerp(0.9, 2.4, t / dur) * (0.8 + rnd() * 0.4); segs.push([t, Math.min(t + L, dur - 2.6)]); t += L + 0.16 + rnd() * 0.3; }
    segs.push([dur - 2.5, dur - 0.05]);                       // the final, unbroken shriek before it runs
  } else segs.push([0, dur]);
  for (let i = 0; i < N; i++) {
    const t = i * STEP, inten = mode === 'run' ? 1 : 0.55 + 0.45 * smooth(0, dur, t);
    const sg = segs.find((q) => t >= q[0] && t < q[1]);
    if (sg) {
      const u = (t - sg[0]) / (sg[1] - sg[0]), env = mode === 'run' ? 1 : smooth(0, 0.06, u) * (1 - smooth(0.85, 1, u));
      const base = mode === 'run' ? 760 : lerp(430, 680, inten);
      f0[i] = base * (1 + 0.28 * Math.sin(Math.PI * u) + 0.06 * Math.sin(t * 2.3)) * (u > 0.82 && mode !== 'run' ? lerp(1, 0.78, (u - 0.82) / 0.18) : 1);
      amp[i] = env * inten; vow[i] = Math.sin(Math.PI * u) * 0.7 + 0.3 * Math.sin(t * 1.7);
    } else { f0[i] = i ? f0[i - 1] : 500; amp[i] = 0; gasp[i] = 0.5; vow[i] = 0; }   // ragged inhale between wails
  }
  const curve = (arr) => arr.length > 1 ? arr : new Float32Array([arr[0], arr[0]]);
  const voice = oc.createGain(); voice.gain.value = 0; voice.gain.setValueCurveAtTime(curve(amp), 0, dur);
  // throat jitter: very low-passed noise on the pitch
  const nb = oc.createBuffer(1, Math.ceil(dur * sr), sr), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = rnd() * 2 - 1;
  const jit = oc.createBufferSource(); jit.buffer = nb; const jl = oc.createBiquadFilter(); jl.type = 'lowpass'; jl.frequency.value = 22; const jg = oc.createGain(); jg.gain.value = mode === 'run' ? 260 : 190; jit.connect(jl).connect(jg);
  const vib = oc.createOscillator(); vib.frequency.value = 7.3; const vg = oc.createGain(); vg.gain.value = 26; vib.connect(vg);
  const mix = oc.createGain(); mix.gain.value = 0.33;
  for (const [type, mul, gain] of [['sawtooth', 1, 1], ['square', 1.008, 0.55], ['sawtooth', 2.01, 0.35]]) {
    const o = oc.createOscillator(); o.type = type; o.frequency.setValueCurveAtTime(curve(f0.map((f) => f * mul)), 0, dur);
    jg.connect(o.frequency); vg.connect(o.frequency);
    const g = oc.createGain(); g.gain.value = gain; o.connect(g).connect(mix); o.start();
  }
  // hoarse distortion
  const ws = oc.createWaveShaper(), wc = new Float32Array(2048); for (let i = 0; i < 2048; i++) { const x = i / 1023.5 - 1; wc[i] = Math.tanh(x * 3.2); } ws.curve = wc; ws.oversample = '4x';
  // breath/rasp noise riding the voice
  const ns = oc.createBufferSource(); ns.buffer = nb; ns.playbackRate.value = 0.97;
  const nbp = oc.createBiquadFilter(); nbp.type = 'bandpass'; nbp.frequency.value = 2600; nbp.Q.value = 0.6;
  const ng = oc.createGain(); ng.gain.value = 0; ng.gain.setValueCurveAtTime(curve(amp.map((a, i) => a * 0.55 + gasp[i] * 0.22)), 0, dur);
  ns.connect(nbp).connect(ng);
  mix.connect(ws); ng.connect(ws);
  // formant bank: an open 'aah' that pinches toward 'eee' as it peaks
  const out = oc.createGain(); out.gain.value = 1;
  for (const [fa, fb, q, g] of [[820, 700, 7, 1.0], [1250, 2300, 9, 0.8], [2900, 3300, 11, 0.55], [4200, 4400, 6, 0.25]]) {
    const bp = oc.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q; bp.frequency.setValueCurveAtTime(curve(vow.map((v) => lerp(fa, fb, clamp(v, 0, 1)))), 0, dur);
    const gg = oc.createGain(); gg.gain.value = g * 2.2; ws.connect(bp).connect(gg).connect(out);
  }
  const dry = oc.createGain(); dry.gain.value = 0.18; ws.connect(dry).connect(out);   // a little unfiltered grit
  out.connect(voice);
  // valley echoes
  const sum = oc.createGain(); voice.connect(sum);
  for (const [dt, fb, wet] of [[0.29, 0.28, 0.22], [0.83, 0.22, 0.16]]) {
    const dl = oc.createDelay(2); dl.delayTime.value = dt; const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; const f = oc.createGain(); f.gain.value = fb; const w = oc.createGain(); w.gain.value = wet;
    voice.connect(dl); dl.connect(lp).connect(f).connect(dl); lp.connect(w).connect(sum);
  }
  sum.connect(oc.destination);
  jit.start(); vib.start(); ns.start();
  const buf = await oc.startRendering();
  // normalise to a hot, unclipped peak
  const d = buf.getChannelData(0); let pk = 0; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
  const k = 0.95 / (pk || 1); for (let i = 0; i < d.length; i++) d[i] *= k;
  if (mode === 'run') { const fade = Math.floor(0.05 * sr); for (let i = 0; i < fade; i++) { d[i] *= i / fade; d[d.length - 1 - i] *= i / fade; } }
  return buf;
}
const musicLoop = (buf, loop, vol = 1, when = 0) => { const ctx = audio.ctx, s = ctx.createBufferSource(); s.buffer = buf; s.loop = loop; const g = ctx.createGain(); g.gain.value = vol; s.connect(g).connect(audio.nodes.music); s.start(when); return { s, g }; };
// ───────────────────────────── the score (original, composed here, rendered offline once) ─────────────────────────────
// Two cues written as music, not loops: sections with an arc, voiced chords, a theme and a counter-line,
// orchestral-ish instruments built from oscillators, and every note nudged off the grid in time and weight like a player would.
//   'flight' "Hammer Down"  D minor, 100 bpm, 48 bars: intro → build → theme → breakdown → climax
//   'mtf'    "On Point"     E phrygian, 76 bpm, 24 bars: heartbeat, drone, tritone piano figure, clock, string clusters, brass falls
// Rendered with a tail folded back onto the start so the loop point is seamless.
async function renderMusic(kind) {
  const CFG = { flight: [100, 48, 9], mtf: [76, 24, 17], chase: [152, 16, 6] }[kind];
  const sr = 44100, flight = kind === 'flight', chase = kind === 'chase', bpm = CFG[0], beat = 60 / bpm, bar = beat * 4, bars = CFG[1], L = bars * bar;
  // Chrome's offline renderer walks every scheduled node on every block, started or not, so the score is rendered in 4-bar windows
  // (each with only its own notes plus a tail long enough for its longest note and the reverb) and summed. Reverb is linear: same result.
  const WIN = bar * 4, TAILW = CFG[2], nWin = Math.ceil(bars / 4), LONG_TAIL = 5;
  const mixL = new Float32Array(Math.ceil((L + Math.max(TAILW, LONG_TAIL) + 1) * sr)), mixR = new Float32Array(mixL.length);
  let si = flight ? 77 : chase ? 55 : 99; const rndi = () => (si = (si * 16807) % 2147483647) / 2147483647;          // per-note grain (detune, noise offsets)
  const irN = Math.floor(sr * 3.6), ir = [new Float32Array(irN), new Float32Array(irN)];
  for (let c = 0; c < 2; c++) for (let i = 0; i < irN; i++) ir[c][i] = (rndi() * 2 - 1) * Math.pow(1 - i / irN, 2.2) * (i < sr * 0.012 ? i / (sr * 0.012) : 1);
  const noiseData = new Float32Array(sr * 2); for (let i = 0; i < noiseData.length; i++) noiseData[i] = rndi() * 2 - 1;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  for (let pass = -1; pass < nWin; pass++) {
    const ws = pass < 0 ? 0 : pass * WIN, len = pass < 0 ? L + LONG_TAIL : WIN + TAILW;
    const oc = new OfflineAudioContext(2, Math.ceil(len * sr), sr);
    let ss = flight ? 1907 : chase ? 6007 : 4421; const rnd = () => (ss = (ss * 16807) % 2147483647) / 2147483647;   // the composition's choices: identical every pass
    const W = (t) => (pass >= 0 && t >= ws && t < ws + WIN ? t - ws : null);
    const hum = (t) => Math.max(0, t + (rnd() - 0.5) * 0.014);
    const vel = (v) => v * (0.84 + rnd() * 0.3);
    const bus = oc.createGain(); bus.connect(oc.destination);
    const rev = oc.createConvolver(); { const b = oc.createBuffer(2, irN, sr); b.copyToChannel(ir[0], 0); b.copyToChannel(ir[1], 1); rev.buffer = b; }
    const revLP = oc.createBiquadFilter(); revLP.type = 'lowpass'; revLP.frequency.value = 5200; const revG = oc.createGain(); revG.gain.value = 0.38; rev.connect(revLP).connect(revG).connect(oc.destination);
    const nb = oc.createBuffer(1, noiseData.length, sr); nb.copyToChannel(noiseData, 0);
    const out = (node, wet = 0.3, pan = 0) => { const p = oc.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); node.connect(p); p.connect(bus); const w = oc.createGain(); w.gain.value = wet; p.connect(w).connect(rev); };
    const env = (g, t, peak, a, dur, r) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + Math.max(a, dur - r)); g.gain.linearRampToValueAtTime(0, t + dur); };
    const lfo = (T, dur, rate, depth, delay) => { const l = oc.createOscillator(); l.frequency.value = rate * (0.94 + rndi() * 0.12); const lg = oc.createGain(); lg.gain.setValueAtTime(0, T); lg.gain.linearRampToValueAtTime(depth, T + delay); l.connect(lg); l.start(T); l.stop(T + dur + 0.1); return lg; };
    // ── instruments (absolute times in, windowed inside)
    const noise = (t, dur, o = {}) => {
      const T = W(t); if (T === null) return;
      const { type = 'bandpass', freq = 2000, q = 1, vol = 0.2, a = 0.002, pan = 0, wet = 0.2, sweepTo = 0, swell = false } = o;
      const s = oc.createBufferSource(); s.buffer = nb; s.loop = true; const f = oc.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, T); if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, T + dur);
      const g = oc.createGain(); g.gain.setValueAtTime(0, T);
      if (swell) { g.gain.linearRampToValueAtTime(vol, T + dur * 0.93); g.gain.linearRampToValueAtTime(0, T + dur); } else { g.gain.linearRampToValueAtTime(vol, T + a); g.gain.exponentialRampToValueAtTime(0.0006, T + dur); }
      s.connect(f).connect(g); out(g, wet, pan); s.start(T, rndi() * 1.5); s.stop(T + dur + 0.05);
    };
    const strings = (t, m, dur, v, pan = 0, bright = 2200, a = 0.7, fast = false) => {            // ensemble: detuned bows, shared delayed vibrato
      const T = W(t); if (T === null) return;
      const g = oc.createGain(); env(g, T, v, a, dur, Math.min(1.2, dur * 0.4));
      const f = oc.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(bright * 0.55, T); f.frequency.linearRampToValueAtTime(bright, T + a); f.Q.value = 0.5; f.connect(g);
      const vb = fast ? null : lfo(T, dur, 5.4, 7, 0.75);
      for (const dc of (fast ? [-6, 6] : [-13, -4, 5, 12])) { const o = oc.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = dc + (rndi() - 0.5) * 4; if (vb) vb.connect(o.detune); o.connect(f); o.start(T); o.stop(T + dur + 0.1); }
      out(g, 0.55, pan);
    };
    const spicc = (t, m, v, pan = -0.2, len = 0.13) => {                                         // short bowed low strings with a rosin bite
      const T = W(t); if (T === null) return;
      const o = oc.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m);
      const f = oc.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(1800, T); f.frequency.exponentialRampToValueAtTime(420, T + len); f.Q.value = 1.4;
      const g = oc.createGain(); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v, T + 0.006); g.gain.exponentialRampToValueAtTime(0.001, T + len + 0.08);
      o.connect(f).connect(g); out(g, 0.18, pan); o.start(T); o.stop(T + len + 0.12);
      noise(t, 0.03, { freq: 2400, q: 1.5, vol: v * 0.25, wet: 0.05, pan });
    };
    const horn = (t, m, dur, v, pan = 0) => {                                                     // blooms brighter as it swells
      const T = W(t); if (T === null) return;
      const g = oc.createGain(); env(g, T, v, 0.11, dur, 0.22);
      const f = oc.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(380, T); f.frequency.linearRampToValueAtTime(1700, T + 0.16); f.frequency.linearRampToValueAtTime(1150, T + Math.max(0.2, dur)); f.Q.value = 1.1; f.connect(g);
      const vb = lfo(T, dur, 5.1, 9, 0.7);
      for (const [dc, type, k] of [[-5, 'sawtooth', 1], [6, 'sawtooth', 1], [0, 'square', 0.35]]) { const o = oc.createOscillator(); o.type = type; o.frequency.value = mtof(type === 'square' ? m - 12 : m); o.detune.value = dc; vb.connect(o.detune); const og = oc.createGain(); og.gain.value = k; o.connect(og).connect(f); o.start(T); o.stop(T + dur + 0.1); }
      out(g, 0.45, pan);
    };
    const choir = (t, m, dur, v, pan = 0) => {
      const T = W(t); if (T === null) return;
      const g = oc.createGain(); env(g, T, v, 1.2, dur, 1.2); const src = oc.createGain(); const vb = lfo(T, dur, 5.0, 12, 1.0);
      for (const dc of [-9, 0, 10]) { const o = oc.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = dc; vb.connect(o.detune); o.connect(src); o.start(T); o.stop(T + dur + 0.1); }
      for (const [fq, q, k] of [[720, 6, 1], [1150, 8, 0.6], [2600, 10, 0.25]]) { const bp = oc.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = q; const bg = oc.createGain(); bg.gain.value = k * 3; src.connect(bp); bp.connect(bg).connect(g); }
      out(g, 0.75, pan);
    };
    const thump = (t, f0, f1, dur, v, wet = 0.35) => { const T = W(t); if (T === null) return; const o = oc.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f0, T); o.frequency.exponentialRampToValueAtTime(f1, T + dur * 0.45); const g = oc.createGain(); g.gain.setValueAtTime(v, T); g.gain.exponentialRampToValueAtTime(0.0008, T + dur); o.connect(g); out(g, wet); o.start(T); o.stop(T + dur + 0.05); };
    const taiko = (t, v, pitch = 1) => { thump(t, 92 * pitch, 42 * pitch, 1.1, v); noise(t, 0.12, { type: 'lowpass', freq: 700, vol: v * 0.45, wet: 0.35 }); noise(t, 0.04, { freq: 3200, q: 0.8, vol: v * 0.12, wet: 0.2 }); };
    const snare = (t, v, pan = 0.15) => { noise(t, 0.16, { freq: 1900, q: 0.7, vol: v, wet: 0.25, pan }); const T = W(t); if (T === null) return; const o = oc.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(205, T); o.frequency.exponentialRampToValueAtTime(150, T + 0.05); const g = oc.createGain(); g.gain.setValueAtTime(v * 0.6, T); g.gain.exponentialRampToValueAtTime(0.001, T + 0.09); o.connect(g); out(g, 0.15, pan); o.start(T); o.stop(T + 0.12); };
    const timp = (t, m, v) => { const T = W(t); if (T === null) return; for (const [k, gm] of [[1, 1], [1.5, 0.35], [2, 0.2]]) { const o = oc.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(mtof(m) * k * 1.02, T); o.frequency.exponentialRampToValueAtTime(mtof(m) * k, T + 0.08); const g = oc.createGain(); g.gain.setValueAtTime(v * gm, T); g.gain.exponentialRampToValueAtTime(0.0008, T + 1.8); o.connect(g); out(g, 0.4); o.start(T); o.stop(T + 1.9); } noise(t, 0.05, { type: 'lowpass', freq: 500, vol: v * 0.3, wet: 0.3 }); };
    const piano = (t, m, v, pan = 0) => { const T = W(t); if (T === null) return; for (const [k, gm, dec] of [[1, 1, 3.2], [2, 0.32, 1.6], [3, 0.12, 0.9], [4.02, 0.05, 0.5]]) { const o = oc.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(m) * k; const g = oc.createGain(); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(v * gm, T + 0.003); g.gain.exponentialRampToValueAtTime(0.0006, T + dec); o.connect(g); out(g, 0.7, pan); o.start(T); o.stop(T + dec + 0.05); } noise(t, 0.025, { freq: 3500, q: 0.9, vol: v * 0.08, wet: 0.4, pan }); };
    const cluster = (t, m, dur, v, pan) => { const T = W(t); if (T === null) return; const g = oc.createGain(); env(g, T, v, 3, dur, 3); const tr = oc.createOscillator(); tr.frequency.value = 7.5 + rndi() * 0.8; const tg = oc.createGain(); tg.gain.value = v * 0.5; tr.connect(tg).connect(g.gain); tr.start(T); tr.stop(T + dur); for (const dc of [-8, 7]) { const o = oc.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = dc; const f = oc.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3200; o.connect(f).connect(g); o.start(T); o.stop(T + dur + 0.1); } out(g, 0.85, pan); };
    const fall = (t, m) => { const T = W(t); if (T === null) return; const o = oc.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(mtof(m), T); o.frequency.exponentialRampToValueAtTime(mtof(m - 5), T + 2.6); const f = oc.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, T); f.frequency.exponentialRampToValueAtTime(240, T + 2.6); const g = oc.createGain(); env(g, T, 0.07, 0.05, 2.8, 1.5); o.connect(f).connect(g); out(g, 0.5); o.start(T); o.stop(T + 2.9); };
    const drone = (m, v, cutoff, type = 'sine') => { if (pass !== -1) return; const o = oc.createOscillator(); o.type = type; o.frequency.value = mtof(m); const f = oc.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; const g = oc.createGain(); env(g, 0, v, LONG_TAIL, L + LONG_TAIL - 0.1, LONG_TAIL); o.connect(f).connect(g); out(g, 0.2); o.start(0); o.stop(L + LONG_TAIL); const l = oc.createOscillator(); l.frequency.value = 0.07; const lg = oc.createGain(); lg.gain.value = cutoff * 0.35; l.connect(lg).connect(f.frequency); l.start(0); l.stop(L + LONG_TAIL); };
    const at = (b, bt = 0) => b * bar + bt * beat;

    if (chase) {
      // E phrygian at 152: the half step E–F grinding under everything
      for (let b = 0; b < bars; b++) {
        const half = b >= 8, t0 = at(b);
        const ost = [0, 0, 1, 0, 0, 1, 0, 6, 0, 0, 1, 0, 3, 1, 0, -1];
        for (let i = 0; i < 16; i++) spicc(hum(at(b, i / 4)), 40 + ost[i], vel(0.1 * (i % 4 === 0 ? 1.3 : 1)), -0.2, 0.11);
        for (let i = 0; i < 16; i++) spicc(hum(at(b, i / 4)), 28 + ost[i], vel(0.06), 0.2, 0.1);
        // drums: 8ths on the low drum, accents, a tom fill every fourth bar
        for (let i = 0; i < 8; i++) taiko(hum(at(b, i / 2)), vel(i % 2 ? 0.28 : 0.5), i % 4 === 3 ? 1.2 : 1);
        if (b % 4 === 3) for (let i = 0; i < 8; i++) taiko(at(b, 2 + i / 4), 0.25 + i * 0.04, 1.35 + i * 0.06);
        snare(hum(at(b, 1)), vel(0.12)); snare(hum(at(b, 3)), vel(0.13)); if (half) { snare(hum(at(b, 2.5)), vel(0.06)); snare(hum(at(b, 3.75)), vel(0.07)); }
        for (let i = 0; i < 16; i++) noise(hum(at(b, i / 4)), 0.035, { type: 'highpass', freq: 8200, vol: i % 4 === 0 ? 0.04 : 0.02, wet: 0.04, pan: i % 2 ? 0.4 : -0.4 });
        // brass stabs: E, F and B♭ stacked
        for (const bt of [0, 1.5, 2.5]) for (const m of [52, 53, 58]) horn(hum(at(b, bt)), m, beat * 0.45, vel(half ? 0.05 : 0.04), (m - 54) * 0.1);
        // shrieking strings: a glissando swell every two bars, higher in the second half
        if (b % 2 === 0) { const T = W(t0); if (T !== null) for (const [m, pan] of [[88, -0.4], [89, 0.4], [94, 0]]) { const g = oc.createGain(); env(g, T, half ? 0.022 : 0.016, bar * 1.6, bar * 2, 0.3); const f = oc.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 6000; f.connect(g);
          for (const dc of [-10, 10]) { const o = oc.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(mtof(m - 12), T); o.frequency.exponentialRampToValueAtTime(mtof(m + (half ? 5 : 2)), T + bar * 2); o.detune.value = dc; o.connect(f); o.start(T); o.stop(T + bar * 2 + 0.1); }
          out(g, 0.7, pan); } }
        // sub drop on every bar
        thump(at(b), 62, 26, 1.2, half ? 0.5 : 0.4, 0.1);
        if (b === 7 || b === 15) noise(t0, bar, { type: 'highpass', freq: 400, sweepTo: 9000, vol: 0.09, swell: true, wet: 0.4 });
        if (b === 0 || b === 8) { noise(t0, 2.4, { type: 'highpass', freq: 4000, vol: 0.1, wet: 0.5 }); timp(t0, 40, 0.5); }
      }
    } else if (flight) {
      const H = [
        [38, [57, 62, 65]], [38, [57, 62, 65]], [36, [55, 60, 64]], [36, [55, 60, 64]], [34, [53, 58, 62]], [34, [53, 58, 62]], [33, [52, 57, 62]], [33, [52, 57, 61]],   // Dm Dm/C Bbmaj Asus→A
        [38, [57, 62, 65]], [41, [57, 60, 65]], [39, [55, 58, 63]], [33, [52, 55, 61]],                                                                                 // Dm F Eb(♭II) A7
      ];
      const chordAt = (b) => b < 8 ? H[b] : H[[0, 0, 4, 4, 6, 6, 7, 7, 8, 9, 10, 11][(b - 8) % 12]];
      const theme = [[0, 74, 1.5], [1.5, 77, 0.5], [2, 76, 1], [3, 74, 1], [4, 69, 3], [7, 70, 0.5], [7.5, 72, 0.5], [8, 74, 1.5], [9.5, 72, 0.5], [10, 70, 1], [11, 69, 1], [12, 70, 2], [14, 69, 2],
        [16, 67, 1.5], [17.5, 69, 0.5], [18, 70, 1], [19, 74, 1], [20, 73, 2], [22, 69, 2], [24, 74, 1.5], [25.5, 77, 0.5], [26, 81, 2], [28, 79, 1], [29, 77, 0.5], [29.5, 76, 0.5], [30, 75, 1], [31, 73, 1],
        [32, 74, 3], [35, 72, 1], [36, 70, 2], [38, 69, 2], [40, 74, 1], [41, 77, 1], [42, 75, 2], [44, 73, 4]];
      const counter = [[0, 81, 4], [4, 79, 4], [8, 77, 4], [12, 76, 4], [16, 74, 4], [20, 76, 4], [24, 77, 4], [28, 76, 2], [30, 75, 2]];
      const ost = [0, 0, 12, 0, 7, 0, 12, 7, 0, 0, 12, 0, 10, 0, 7, 3];
      for (let b = 0; b < bars; b++) {
        const [root, voicing] = chordAt(b), sec = b < 8 ? 'intro' : b < 16 ? 'build' : b < 32 ? 'theme' : b < 40 ? 'break' : 'climax';
        const dyn = sec === 'intro' ? 0.45 + 0.4 * (b / 8) : sec === 'break' ? 0.6 + 0.4 * ((b - 32) / 8) : 1;
        for (let i = 0; i < 16; i++) { if ((sec === 'intro' || sec === 'break') && i % 2) continue; const accent = i % 4 === 0 ? 1.25 : 1; spicc(hum(at(b, i / 4)), root + ost[i], vel(0.085 * dyn * accent), -0.25); }
        if (sec !== 'intro' || b >= 4) voicing.forEach((m, k) => strings(hum(at(b)), m + (sec === 'climax' ? 12 : 0), bar + 0.25, vel(0.028 * dyn), (k - 1) * 0.6, sec === 'break' ? 1500 : 2400));
        if (sec === 'break') for (let i = 0; i < 16; i++) strings(at(b, i / 4), voicing[2] + 24, beat / 4 + 0.02, 0.006 + 0.004 * ((b - 32) / 8), 0.3, 3600, 0.01, true);
        if (sec === 'build' || sec === 'break') horn(hum(at(b)), root + 12, bar * 0.98, vel(0.035 * dyn), -0.1);
        if (sec === 'intro') { if (b % 2 === 0) taiko(hum(at(b)), 0.4 * dyn); }
        else if (sec !== 'break') {
          taiko(hum(at(b)), vel(0.55)); taiko(hum(at(b, 1.5)), vel(0.22), 1.25); taiko(hum(at(b, 2.5)), vel(0.36)); if (b % 2) taiko(hum(at(b, 3.5)), vel(0.25), 1.15);
          if (sec === 'theme' || sec === 'climax') {
            snare(hum(at(b, 1)), vel(0.09)); snare(hum(at(b, 3)), vel(0.1)); snare(hum(at(b, 3.75)), vel(0.04));
            for (let i = 0; i < 8; i++) noise(hum(at(b, i / 2)), 0.05, { type: 'highpass', freq: 7800, vol: i % 2 ? 0.012 : 0.022, wet: 0.05, pan: 0.4 });
            if (b % 4 === 0) timp(hum(at(b)), root + 12, vel(0.4));
          }
        }
        if ([7, 15, 31, 39, 47].includes(b)) { for (let i = 0; i < 16; i++) snare(at(b, 2 + i / 8), 0.015 + 0.06 * (i / 16), 0.1); noise(at(b), bar, { type: 'highpass', freq: 500, sweepTo: 7500, vol: 0.06, swell: true, wet: 0.45 }); }
        if ([0, 8, 16, 40].includes(b)) noise(at(b), 3, { type: 'highpass', freq: 4200, vol: 0.08, wet: 0.55 });
      }
      const playTheme = (startBar, oct, v) => { for (const [bt, m, len] of theme) horn(hum(at(startBar, bt)), m - 12 + oct, len * beat * 0.98, vel(v), -0.12); };
      playTheme(16, 0, 0.055); playTheme(40, 12, 0.05);
      for (const [bt, m, len] of counter) strings(hum(at(16, bt)), m, len * beat, vel(0.02), 0.45, 3000, 0.25);
      for (let i = 0; i < 4; i++) { const [, v] = chordAt(40 + i * 2); choir(at(40 + i * 2), v[1] + 12, bar * 2, 0.022, (i % 2 ? 0.3 : -0.3)); }
    } else {
      drone(28, 0.26, 260); drone(40, 0.05, 170, 'sawtooth'); drone(47, 0.018, 300, 'sawtooth');
      const fig = [[0, 64], [1, 65], [2.5, 70], [3, 64]];                                         // E F B♭ E: the tritone figure
      for (let b = 0; b < bars; b++) {
        const sec = b < 8 ? 0 : b < 16 ? 1 : 2, t0 = at(b);
        for (let i = 0; i < 4; i++) { const t = hum(at(b, i)), v = [0.3, 0.36, 0.44][sec]; thump(t, 70, 35, 0.32, v, 0.06); thump(t + 0.2, 60, 30, 0.3, v * 0.62, 0.06); }
        if (b % 2 === 0) for (const [bt, m] of fig) piano(hum(at(b, bt * (sec === 2 ? 1.5 : 1))), m + (sec === 2 ? -12 : 0) + (b % 8 === 6 ? 1 : 0), vel(0.06), (rnd() - 0.5) * 0.5);
        if (b % 4 === 3) piano(hum(at(b, 2)), [76, 77, 82, 83][Math.floor(rnd() * 4)], vel(0.035), 0.4);
        if (sec === 1) for (let i = 0; i < 8; i++) noise(hum(at(b, i / 2)), 0.03, { type: 'highpass', freq: 6400, vol: i % 2 ? 0.02 : 0.034, wet: 0.08, pan: i % 2 ? 0.5 : -0.5 });
        if (sec === 2) for (let i = 0; i < 16; i += (rnd() < 0.3 ? 2 : 1)) noise(hum(at(b, i / 4)), 0.025, { freq: 2600, q: 4, vol: 0.03, wet: 0.15, pan: (rnd() - 0.5) * 0.8 });
        if (b >= 4 && b % 4 === 0) [76, 77, 83, 84].forEach((m, k) => cluster(t0, m, bar * 4, [0, 0.012, 0.018][sec] + 0.006, (k - 1.5) * 0.5));
        if (b === 8 || b === 16 || b === 20) { for (const m of [40, 41, 46]) fall(t0, m); taiko(t0, 0.55, 0.8); }
        if (b % 4 === 2) noise(t0, beat * 3, { freq: 800, q: 0.7, vol: 0.04, swell: true, wet: 0.6, pan: (rnd() - 0.5) * 0.8 });
        if (b === 11 || b === 19) noise(t0, bar, { freq: 1200, q: 9, sweepTo: 5200, vol: 0.03, wet: 0.5, swell: true });
      }
    }
    if (pass >= 0 || kind === 'mtf') {
      const r = await oc.startRendering(), off = Math.round(ws * sr), A = r.getChannelData(0), B = r.getChannelData(1);
      for (let i = 0; i < A.length && off + i < mixL.length; i++) { mixL[off + i] += A[i]; mixR[off + i] += B[i]; }
    }
  }
  // fold everything past the loop point back onto the start, normalise, done
  const n = Math.floor(L * sr), loop = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: sr });
  const dl = loop.getChannelData(0), dr = loop.getChannelData(1); let pk = 0;
  for (let i = 0; i < mixL.length; i++) { const j = i % n; dl[j] += mixL[i]; dr[j] += mixR[i]; }
  for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(dl[i]), Math.abs(dr[i]));
  const k = 0.9 / (pk || 1); for (let i = 0; i < n; i++) { dl[i] *= k; dr[i] *= k; }
  return loop;
}
async function playScream() {
  if (!audio.ctx) return; const ctx = audio.ctx;
  if (audio.buf.s96trig) {
    // the real thing: its triggered wail, the "angered" score underneath, and the sustained scream taking over as the wail fades
    const s = ctx.createBufferSource(); s.buffer = audio.buf.s96trig; s.connect(audio.nodes.scream); s.start(); audio.screamSrc = s;
    if (audio.buf.s96angered) audio.angered = musicLoop(audio.buf.s96angered, false, 1);
    startShriek(ctx.currentTime + 8.6);
    return;
  }
  if (!audio.screamBufs) return;
  const [panic] = await audio.screamBufs;
  const s = ctx.createBufferSource(); s.buffer = panic; s.connect(audio.nodes.scream); s.start(); audio.screamSrc = s;
}
async function startShriek(when = 0) {
  if (!audio.ctx || audio.shriek) return;
  const ctx = audio.ctx; let buf = audio.buf.s96scream, real = !!buf;
  if (!buf) { if (!audio.screamBufs) return; buf = (await audio.screamBufs)[1]; }
  const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const g = ctx.createGain(); g.gain.value = 0.7;
  s.connect(g).connect(audio.nodes.scream); s.start(when); audio.shriek = { s, g, real };
}
function startChase() {
  startShriek();
  if (!audio.ctx || audio.chase || !audio.buf.s96chase) return;
  if (audio.angered) { audio.angered.g.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.6); }
  audio.chase = musicLoop(audio.buf.s96chase, true, 0.35);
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
    while (radioEl.children.length > 4) radioEl.firstChild.remove();
  }
}
const OBJ = [
  'Lift off from the forward base',
  'Fly north up the valley to the crash site',
  'Put the camera on SCP-096 (zoom ≤ 8°, C cues the strobe). Never on its face',
  'Land behind it, outside the red wedge, 100–400 m away',
  'Get out and hood it yourself: SCRAMBLE on (1), hood in hand (3), hold F',
  'Land within 70 m of the subject to load it',
  'Fly back and land on the forward base pad',
];
// the panel: the breach board (all six), then the procedure for whatever you're doing right now
let objHtml = '';
function renderObj(force) {
  const el = $('#objl'); if (!el || !BR) return;
  const d2 = (p) => Math.hypot(p.x - heli.pos.x, p.z - heli.pos.z);
  const rows = [...[{ id: '096', name: 'SCP-096', cls: 'Euclid', st: s096.state === 'contained' ? 'contained' : ['panic', 'run'].includes(s096.state) ? 'enraged' : mission.stage === 'team' || mission.stage === 'pickup' || mission.stage === 'rtb' ? 'active' : 'loose', p: s096.root.position },
    ...BR.ops.map((o) => ({ id: o.id, name: o.name, cls: o.cls, st: o.state === 'contained' ? 'contained' : o.id === '682' && BR.t682.st !== 'dormant' ? (BR.t682.st === 'chase' ? 'following' : 'moving') : o.state, p: o.target().pos }))]].filter((r) => activeIds().includes(r.id));
  const lab = { contained: 'CONTAINED', active: 'IN PROGRESS', loose: '', enraged: 'ENRAGED', following: 'FOLLOWING YOU', moving: 'ON THE MOVE' };
  let html = `<div class="bbh"><span>${mission.solo ? 'SOLO MISSION' : 'SITE-64 BREACH'}</span><b>${containedCount()}/${tot()}</b></div>`;
  html += `<div class="chips">${rows.map((r) => `<div class="chip ${r.st}" title="${r.name}"><b>${r.id}</b><em>${r.st === 'contained' ? '✓' : r.st === 'loose' ? (d2(r.p) / 1000).toFixed(1) + 'k' : ({ active: 'NOW', enraged: '!!', following: 'LURE', moving: 'MOVE' })[r.st] || ''}</em></div>`).join('')}</div>`;
  // what to do now
  let title = '', steps = [], idx = 0, warn = false;
  if (['panic', 'run'].includes(s096.state) && !mission.ended) {
    warn = true;
    if (foot.active && !foot.op) { title = 'SCP-096 SAW YOU · RUN'; steps = ['Run back to the helicopter. Now.', heli.ai ? 'It lifted without you. Hide behind the trees and pray.' : 'The crew lifts in seconds, with or without you', 'Once aboard: climb above 150 ft']; idx = heli.ai ? 1 : 0; }
    else { title = 'SCP-096 SAW YOU · SURVIVE'; steps = ['Climb above 150 ft. It can\'t reach you up there', 'Don\'t land, and don\'t go low near it', 'Lead it away from the team on the ground', 'Bait it home: hover over the open SCP-096 cell at the base. It runs in, the door slams'];
      const agl = heli.pos.y - H(heli.pos.x, heli.pos.z); idx = agl < 46 ? 0 : Math.hypot(heli.pos.x - FOB_CELL.x, heli.pos.z - FOB_CELL.z) < 600 ? 3 : 2; }
  } else if (foot.active && foot.op) { const o = foot.op; title = `${o.name} · ${o.nick.toUpperCase()}`; steps = o.steps; idx = o.state === 'contained' ? o.steps.length - 1 : o.step; }
  else if (foot.active || ['locate', 'insert', 'team', 'pickup', 'rtb'].includes(mission.stage)) { title = 'SCP-096 · THE SHY GUY'; steps = OBJ; idx = mission.objIdx; }
  else {
    const n = BR.nearestFor(heli.pos), d96 = s096.state !== 'contained' ? d2(s096.root.position) : Infinity;
    if (BR.t682.st !== 'dormant' && BR.byId['682'].state !== 'contained' && (BR.t682.st === 'chase' || d2(BR.entities.lizard.position) < 2500)) { const o = BR.byId['682']; title = 'SCP-682 · LURE IT'; steps = o.steps; idx = Math.max(1, o.step); warn = BR.t682.st !== 'chase'; }
    else if (heli.fuel < 300) { title = 'LOW FUEL'; steps = ['Land on the forward base pad to refuel']; }
    else if (n && n.d < d96 && n.d < 2600) { const o = n.op; title = `${o.name} · ${o.nick.toUpperCase()}`; steps = o.steps; idx = o.step; }
    else if (d96 < 2600) { title = 'SCP-096 · THE SHY GUY'; steps = OBJ; idx = mission.objIdx; }
    else { title = 'PICK A TARGET'; steps = ['Fly to any red marker on the map (Tab: big map)', 'Land at the site to get out on foot (682 is caught from the air)', 'Land on the base pad any time to refuel and replace losses']; idx = mission.stage === 'preflight' ? -1 : 0; }
  }
  // compact: the last step you finished, the one you're on, and what comes next
  const lo = Math.max(0, idx - 1), hi = Math.min(steps.length, Math.max(idx, 0) + 3);
  const shown = steps.map((o, i) => [o, i]).slice(lo, hi);
  html += `<div class="proc${warn ? ' warn' : ''}"><h5>${title}</h5><ul>${lo > 0 ? `<li class="done more">${lo} step${lo > 1 ? 's' : ''} done</li>` : ''}${shown.map(([o, i]) => `<li class="${i < idx ? 'done' : i === idx ? 'now' : ''}">${o}</li>`).join('')}${hi < steps.length ? `<li class="more">+${steps.length - hi} more</li>` : ''}</ul></div>`;
  if (html !== objHtml || force) { objHtml = html; el.innerHTML = html; }
}
function advance(to) { if (to <= mission.objIdx) return; mission.objIdx = to; renderObj(); sfx('switch', 0.35); }

// ───────────────────────────── HUD ─────────────────────────────
const hud = $('#hud'), hx = hud.getContext('2d');
let HDPR = 1;
function sizeHud() { HDPR = Math.min(devicePixelRatio, 2); hud.width = innerWidth * HDPR; hud.height = innerHeight * HDPR; hud.style.width = innerWidth + 'px'; hud.style.height = innerHeight + 'px'; }   // a canvas ignores inset:0, so pin its CSS size or it shows at 2x on Retina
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
  if (!activeIds().includes('096')) { /* not in this mission */ }
  else if (s096.state === 'contained') mark(FOB_CELL.x - 120, FOB_CELL.z, '#8dffa0', '096 ✓', 3.5);
  else if (s096.state !== 'loaded') { const p = s096.root.position; mark(p.x, p.z, '#ff4a3d', s096.state === 'bagged' ? '096 (bagged)' : '096', 4); }
  BR.mapMarks(mark);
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
  if (scare.t >= 0) {
    g.clearRect(0, 0, W, Hh);
    const fl = Math.random() < 0.5 ? 0.35 : 0.08, rot = scare.who && scare.who.rot; g.fillStyle = rot ? `rgba(20,30,0,${0.3 + fl})` : `rgba(160,0,0,${fl * (1 - smooth(1.2, 1.7, scare.t))})`; g.fillRect(0, 0, W, Hh);
    if (scare.who && scare.who.still && scare.t > 0.35) { g.fillStyle = '#000'; g.fillRect(0, 0, W, Hh); return; }
    for (let i = 0; i < 60; i++) { const y = Math.random() * Hh, h = (2 + Math.random() * 16) * d, v = Math.floor(Math.random() * 255); g.fillStyle = `rgba(${v},${v},${v},${0.08 + Math.random() * 0.25})`; g.fillRect(0, y, W, h); }
    if (scare.t > 1.3) { g.fillStyle = `rgba(0,0,0,${smooth(1.3, 1.85, scare.t)})`; g.fillRect(0, 0, W, Hh); }
    return;
  }
  g.clearRect(0, 0, W, Hh);
  if (!running) return;
  if (avert) { g.fillStyle = 'rgba(4,5,5,.94)'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#8dffa0'; g.font = `600 ${16 * d}px ${MONO}`; g.textAlign = 'center'; g.fillText(foot.active ? 'EYES DOWN' : 'EYES DOWN, INSTRUMENTS ONLY', W / 2, Hh / 2 - 60 * d); g.textAlign = 'left'; }
  if (foot.active) { drawFootHud(g, W, Hh, d); const ms = 190 * d; g.shadowBlur = 0; drawMap(W - ms - 16 * d, 16 * d, ms); return; }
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
  g.fillText([heli.hover ? 'HOVER HOLD' : '', heli.altHold !== null ? (heli.altHold < 1.5 ? 'HGT HOLD · LANDING' : `HGT HOLD ${Math.round(heli.altHold * FT)} ft`) : ''].filter(Boolean).join(' · '), bx + 24 * d, by + 52 * d);
  if (heli.altHold !== null) { g.save(); g.fillStyle = '#9fd4ff'; g.font = `600 ${11 * d}px ${MONO}`; g.fillText(heli.altHold < 1.5 ? 'HOLD ▼ LAND' : `HOLD ${Math.round(heli.altHold * FT)}`, cx + 222 * d, cy - 26 * d); g.restore(); }
  g.fillText(heli.landed ? 'WOW · ON GROUND' : '', bx + 24 * d, by + 72 * d);
  const aboard = team.filter((m) => m.state === 'aboard').length;
  g.fillText(`CABIN ${aboard} OPS${s096.state === 'loaded' ? ' + SCP-096' : ''} · ${containedCount()}/${tot()} CONTAINED`, bx + 24 * d, by + 92 * d);
  // distance to the current point of interest
  const nav = navGoal(), goal = nav.pos;
  const gd = Math.hypot(goal.x - heli.pos.x, goal.z - heli.pos.z), gb = bearingOf(goal.x - heli.pos.x, goal.z - heli.pos.z);
  g.fillText(`${nav.label} ${pad3(gb)}° ${(gd / 1852).toFixed(1)} nm`, bx + 24 * d, by + 112 * d);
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
    // Foundation feed furniture: header, recording light, mission clock
    g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.75)'; if (p.w > 330) g.fillText(p.w > 420 ? 'SCP FOUNDATION · ISR FEED' : 'SCP FOUNDATION', X + Wp / 2, Y + 16 * d);
    const mm = Math.floor(mission.t / 60), ssec = String(Math.floor(mission.t % 60)).padStart(2, '0');
    g.textAlign = 'right'; g.fillStyle = '#fff'; g.fillText(`T+${String(mm).padStart(2, '0')}:${ssec}`, X + Wp - 8 * d, Y + Hp - 10 * d);
    if (Math.floor(performance.now() / 650) % 2) { g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(X + Wp - 74 * d, Y + Hp - 14 * d, 4 * d, 0, 7); g.fill(); g.fillText('REC', X + Wp - 50 * d, Y + Hp - 10 * d); }
    g.textAlign = 'left'; g.fillStyle = '#fff';
    // exposure meter
    const ew = Wp - 16 * d;
    g.strokeStyle = exposure > 0 ? '#ff6b5e' : 'rgba(255,255,255,.5)'; g.strokeRect(X + 8 * d, Y + Hp - 34 * d, ew, 8 * d);
    g.fillStyle = '#ff4a3d'; g.fillRect(X + 8 * d, Y + Hp - 34 * d, ew * clamp(exposure / 100, 0, 1), 8 * d);
    g.fillStyle = '#fff'; g.fillText('FACE EXPOSURE', X + 8 * d, Y + Hp - 40 * d);
    { const hid = expoCam.hid || expoMain.hid; if (hid && s096.state === 'sit') { g.fillStyle = '#8dffa0'; g.fillText(`· FACE HIDDEN BY ${({ terrain: 'THE RIDGE', trees: 'TREES', person: 'A TEAMMATE' })[hid]}`, X + 8 * d + g.measureText('FACE EXPOSURE ').width, Y + Hp - 40 * d); } }
    // track box on the subject + what the camera can actually see of it
    if (s096.root.visible && (s096.state === 'sit' || s096.state === 'bagged')) {
      const c = s096.root.position.clone().add(new V3(0, 1.2, 0));
      const q = c.clone().project(flir.cam);
      if (q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && !occluded(flir.cam.position, c)) {
        const dist = flir.cam.position.distanceTo(c);
        const bodyPx = 2.4 / dist * p.h / (2 * Math.tan(flir.cam.fov * Math.PI / 360));
        const sx = X + (q.x * 0.5 + 0.5) * Wp, sy = Y + (0.5 - q.y * 0.5) * Hp, bs = clamp(bodyPx * 0.7, 8, 60) * d;
        let msg, col;
        if (s096.state === 'bagged') { msg = 'HOODED'; col = '#8dffa0'; }
        else if (expoCam.e > 0) { msg = 'FACE VISIBLE · LOOK AWAY (G)'; col = '#ff4a3d'; }
        else if (expoCam.px > 0) { msg = 'FACE TOWARD CAMERA · TOO SMALL'; col = '#ffb347'; }
        else if (bodyPx < 2) { msg = 'TOO FAR TO RESOLVE'; col = 'rgba(255,255,255,.8)'; }
        else { msg = 'IN FRAME · FACING AWAY'; col = '#8dffa0'; }
        g.strokeStyle = col; g.lineWidth = 1.5 * d;
        const k = bs * 0.4;
        for (const [ax, ay] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(sx + ax * bs, sy + ay * bs - ay * k); g.lineTo(sx + ax * bs, sy + ay * bs); g.lineTo(sx + ax * bs - ax * k, sy + ay * bs); g.stroke(); }
        g.fillStyle = col; g.font = `600 ${11 * d}px ${MONO}`; g.textAlign = 'center';
        g.fillText(msg, X + Wp / 2, Y + 52 * d); g.textAlign = 'left';
      }
    }
  }
  // waypoint: a diamond on whatever you're flying to (or an arrow at the screen edge)
  if (!flir.full && !avert) {
    const wp = nav.pos.clone(); wp.y = Math.max(wp.y, H(wp.x, wp.z)) + 4;
    const q = wp.clone().project(camera), behind = q.z > 1, dist = Math.hypot(wp.x - heli.pos.x, wp.z - heli.pos.z);
    let sx = (q.x * 0.5 + 0.5) * W, sy = (0.5 - q.y * 0.5) * Hh;
    if (behind) { sx = W - sx; sy = Hh - sy; }
    const m = 40 * d, on = !behind && sx > m && sx < W - m && sy > m && sy < Hh - m;
    g.save(); g.strokeStyle = '#9fd4ff'; g.fillStyle = '#9fd4ff'; g.lineWidth = 2 * d; g.font = `600 ${11 * d}px ${MONO}`; g.textAlign = 'center';
    if (on) {
      const r = 8 * d; g.beginPath(); g.moveTo(sx, sy - r); g.lineTo(sx + r, sy); g.lineTo(sx, sy + r); g.lineTo(sx - r, sy); g.closePath(); g.stroke();
      g.fillText(`${nav.label} · ${dist < 1000 ? Math.round(dist) + ' m' : (dist / 1000).toFixed(1) + ' km'}`, sx, sy - 14 * d);
    } else {
      const cx2 = W / 2, cy2 = Hh / 2, a = Math.atan2(sy - cy2, sx - cx2), ex = cx2 + Math.cos(a) * (W / 2 - m), ey = cy2 + Math.sin(a) * (Hh / 2 - m);
      g.translate(ex, ey); g.rotate(a); g.beginPath(); g.moveTo(12 * d, 0); g.lineTo(-6 * d, -8 * d); g.lineTo(-6 * d, 8 * d); g.closePath(); g.fill(); g.rotate(-a);
      g.fillText(nav.label, 0, -14 * d);
    }
    g.restore();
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
  if (heli.treeClear !== undefined && heli.treeClear < 3 && !heli.landed) warn.push([`TREES · CLEARANCE ${Math.max(0, heli.treeClear).toFixed(1)} m`, heli.treeClear < 1.2 ? '#ff4a3d' : '#ffb347']);
  if (s096.state === 'sit' && !avert && expoMain.px > 0.6) warn.push([expoMain.e > 0 ? 'ITS FACE IS IN YOUR VIEW · EYES DOWN (G)' : 'ITS FACE IS TURNED TOWARD YOU', expoMain.e > 0 ? '#ff4a3d' : '#ffb347']);
  if (s096.state === 'run' || s096.state === 'panic') {
    if (agl < 60) warn.push(['CLIMB ABOVE 150 FT · IT CAN\'T REACH YOU UP THERE', '#ff4a3d']);
    warn.push([s096.state === 'run' ? `SCP-096 INBOUND ${Math.round(s096.root.position.distanceTo(heli.pos))} m · BAIT IT INTO THE BASE CELL` : 'SCP-096 IS SCREAMING · CLIMB NOW', '#ff4a3d']);
  }
  BR.heliWarn(warn);
  if (heli.landed && Math.hypot(heli.pos.x - FOB.x, heli.pos.z - FOB.z) < 20 && heli.fuel < 1199) warn.push([`REFUELLING ${Math.floor(heli.fuel / 60)}:${String(Math.floor(heli.fuel % 60)).padStart(2, '0')}`, '#9fd4ff']);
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
  if (heli.ai) return aiFly(dt);
  if (heli.crashed) { heli.vel.y -= G * dt; heli.pos.addScaledVector(heli.vel, dt); const gh = H(heli.pos.x, heli.pos.z); if (heli.pos.y < gh) { heli.pos.y = gh; heli.vel.set(0, 0, 0); } heli.roll = lerp(heli.roll, 1.4, dt); heli.rotorRPM = Math.max(0, heli.rotorRPM - dt * 0.4); return; }
  const q = heliQuat(); _fw.set(0, 0, -1).applyQuaternion(q); _up.set(0, 1, 0).applyQuaternion(q); _rt.set(1, 0, 0).applyQuaternion(q);
  const hfw = new V3(-Math.sin(heli.yaw), 0, -Math.cos(heli.yaw)), hrt = new V3(Math.cos(heli.yaw), 0, -Math.sin(heli.yaw));
  const air = heli.vel.clone().sub(WIND).sub(gust);
  const fwdSpd = air.dot(hfw), sideSpd = air.dot(hrt), hs = Math.hypot(air.x, air.z);
  const hands = !foot.active;
  let cp = hands ? (key.KeyW ? 1 : 0) - (key.KeyS ? 1 : 0) : 0, cr = hands ? (key.KeyD ? 1 : 0) - (key.KeyA ? 1 : 0) : 0;
  const yawIn = hands ? (key.KeyE ? 1 : 0) - (key.KeyQ ? 1 : 0) : 0;
  if (heli.hover && !cp && !cr) { const gv = heli.vel; cp = clamp(-gv.dot(hfw) * 0.09, -0.7, 0.7); cr = clamp(-gv.dot(hrt) * 0.09, -0.7, 0.7); }
  const colUp = hands && (key.ShiftLeft || key.ShiftRight || key.KeyR), colDn = hands && (key.ControlLeft || key.ControlRight || key.KeyF);
  if (heli.altHold !== null) {
    // HEIGHT HOLD: collective flies itself to a radar altitude; Shift/Ctrl move the held height instead
    const rate = 4 + heli.altHold * 0.06;
    if (colUp) heli.altHold = Math.min(900, heli.altHold + rate * dt);
    if (colDn) heli.altHold = Math.max(0, heli.altHold - rate * dt);
    // terrain under us and along the flight path (1.5 s and 3 s ahead), so it climbs before a ridge, not into it
    const vx = heli.vel.x, vz = heli.vel.z, px = heli.pos.x, pz = heli.pos.z;
    const ground = Math.max(H(px, pz), H(px + vx * 1.5, pz + vz * 1.5), H(px + vx * 3, pz + vz * 3));
    const aglNow = heli.pos.y - H(px, pz);
    let vsCmd;
    if (heli.altHold < 1.5) vsCmd = aglNow > 6 ? -2.5 : -0.7;                     // let down gently and land
    else vsCmd = clamp((ground + heli.altHold - heli.pos.y) * 0.55, -6, 9);
    const geH = 1 + 0.14 * (1 - smooth(0, 15, aglNow)), etlH = 1 + 0.12 * smooth(8, 22, hs), densH = 1 - heli.pos.y / 32000;
    const colHover = 1 / (1.78 * geH * etlH * densH * Math.max(0.2, heli.rotorRPM) * Math.max(0.5, _up.y));
    const want = clamp(colHover + (vsCmd - heli.vel.y) * 0.075, 0, 1);
    heli.col += (want - heli.col) * Math.min(1, dt * 3.5);
  } else {
    if (colUp) heli.col = Math.min(1, heli.col + 0.42 * dt);
    if (colDn) heli.col = Math.max(0, heli.col - 0.42 * dt);
  }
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
    if (heli.altHold !== null && heli.altHold < 1.5) { heli.altHold = null; heli.col = Math.min(heli.col, 0.35); radio('Touchdown. Height hold off.', 'CREW CHIEF', 'crew'); }
  } else if (heli.pos.y > gh2 + 0.15) heli.landed = false;
  heli.landedTime = heli.landed ? heli.landedTime + dt : 0;
  // rotor strikes
  if (!heli.landed || heli.col > 0.2) {
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const x = heli.pos.x + Math.cos(a) * 8.6, z = heli.pos.z + Math.sin(a) * 8.6; if (H(x, z) > heli.pos.y + HELI_TOP - 0.8) return crashOut('Rotor strike on the hillside!'); }
    const rc = rotorClearance(heli.pos.x, heli.pos.y, heli.pos.z, HELI_TOP); heli.treeClear = rc.clearance;
    if (rc.clearance < -0.4) return crashOut('Rotor strike, we hit the trees!');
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
    if (s096.panicT > (s096.rampage ? 3.5 : 13)) { s096.state = 'run'; s096.runT = 0; play096('Run', 0.4); startChase(); radio(s096.rampage ? 'It\'s going for the team. It\'s going for ALL of us!' : 'It\'s moving. It\'s coming for the aircraft!', 'HAMMER ACTUAL', 'red'); }
  } else if (s096.state === 'run') {
    // whoever it is after; on a rampage, the nearest living person on the ground, then you
    const living = victims();
    let prey = foot.active ? foot.pos : heli.pos, preyV = null;
    if (s096.rampage && living.length) { let bd = Infinity; for (const v of living) { const dd = v.pos.distanceTo(r.position); if (dd < bd) { bd = dd; preyV = v; } } prey = preyV.pos; }
    // anyone in its way dies
    for (const v of living) if (Math.hypot(v.pos.x - r.position.x, v.pos.z - r.position.z) < 2.4) killVictim(v);
    // bait: hover over the open cell at the base and it runs straight in under you
    let bait = false;
    if (!preyV && !foot.active && Math.hypot(heli.pos.x - FOB_CELL.x, heli.pos.z - FOB_CELL.z) < 14) { prey = FOB_CELL; bait = true; }
    if (bait && Math.hypot(r.position.x - FOB_CELL.x, r.position.z - FOB_CELL.z) < 1.2) { contain096(true); return; }
    const to = new V3(prey.x - r.position.x, 0, prey.z - r.position.z); const d = to.length();
    s096.runT = (s096.runT || 0) + dt;
    const v = lerp(45, 95, smooth(0, 3.5, s096.runT));          // bolts off at ~160 km/h and tops out around 340 km/h
    const stopAt = bait ? 0 : preyV || foot.active ? 0.8 : 5;
    if (d > stopAt + 1) { to.divideScalar(d); r.position.addScaledVector(to, Math.min(d - stopAt, v * dt)); r.rotation.y = Math.atan2(to.x, to.z); }
    r.position.y = H(r.position.x, r.position.z);
    const agl = heli.pos.y - H(heli.pos.x, heli.pos.z);
    if (!preyV && foot.active && d < 3.2 && !mission.ended && scare.t < 0) startJumpscare(heli.ai ? 'Left behind. SCP-096 reached Hammer-1' : 'SCP-096 reached Hammer-1');
    if (!preyV && !bait && !foot.active && d < 14 && agl < 45 && !mission.ended && scare.t < 0) { heli.crashed = true; heli.col = 0; startJumpscare('SCP-096 reached the aircraft'); }
    if (d < 30 && !bait) play096('Attack', 0.3); else play096('Run', 0.3);
  }
  // hood follows the head
  if (s096.bag.visible && !s096.bag.userData.fitted) fitHood();
}
// if it snaps while you're out, the crew holds as long as they dare, then lifts without you
function crewDecision(dt) {
  if (!foot.active || heli.ai || !(s096.state === 'panic' || s096.state === 'run')) return;
  if (mission.leaveAt == null) {
    mission.leaveAt = mission.t + diff().crewWait - 2 + Math.random() * 4;
    radio('HAMMER-1, IT\'S COMING! Get back to the bird NOW!', 'CREW CHIEF', 'red', 0.8);
    radio('We can\'t hold long, Hammer-1. Move!', 'HAMMER 2', 'red', 5);
  }
  const charging = s096.state === 'run' && s096.root.position.distanceTo(heli.pos) < 260;
  if (mission.t > mission.leaveAt || charging) {
    heli.ai = true; heli.aiT = 0; heli.hover = false; heli.altHold = null;
    const away = new V3(heli.pos.x - s096.root.position.x, 0, heli.pos.z - s096.root.position.z); if (away.lengthSq() < 1) away.set(0, 0, 1);
    heli.aiDir = away.normalize();
    team.forEach((m) => { if (m.slot !== 0 && m.alive && m.state !== 'aboard' && m.state !== 'dead' && m.pos.distanceTo(heli.pos) < 8) m.state = 'aboard'; });   // only those who made it to the door
    radio('We\'re lifting! I\'m sorry, Hammer-1. I\'m sorry.', 'HAMMER 2', 'red');
  }
}
// the aircraft flying itself out: straight up, then away from it
function aiFly(dt) {
  heli.landed = false; heli.aiT += dt; heli.rotorRPM = 1; heli.col = 0.75;
  const agl = heli.pos.y - H(heli.pos.x, heli.pos.z), vh = smooth(2.5, 8, heli.aiT) * 42;
  heli.vel.set(heli.aiDir.x * vh, agl < 70 ? 7.5 : 0.8, heli.aiDir.z * vh); heli.pos.addScaledVector(heli.vel, dt);
  heli.yaw += (Math.atan2(-heli.aiDir.x, -heli.aiDir.z) - heli.yaw) * Math.min(1, dt * 1.5);
  heli.pitch += (-0.14 * smooth(2.5, 6, heli.aiT) - heli.pitch) * Math.min(1, dt * 2); heli.roll *= 1 - Math.min(1, dt * 2);
  return { fwdSpd: vh, agl };
}
// ── death: it is in your face
const scare = { t: -1, reason: '' };
function startJumpscare(reason, who = null) {
  if (scare.t >= 0) return;
  scare.t = 0; scare.reason = reason; scare.who = who; mission.flags.caught = true; scare.yaw = null; scare.pitch = 0;
  $('#radio').style.visibility = 'hidden'; $('#obj').classList.add('hidden');
  if (!foot.active) { camMode = 'nose'; camYaw = 0; camPitch = 0.1; }
  if (document.pointerLockElement) document.exitPointerLock?.();
  if (!who) play096('Run', 0.05); else if (who.mixer && who.anim) who.mixer.play(who.anim, 0.05);
  if (audio.ctx) {
    const ctx = audio.ctx, now = ctx.currentTime;
    if (audio.shriek) audio.shriek.g.gain.setTargetAtTime(0, now, 0.02);
    if (audio.tracks) for (const tr of Object.values(audio.tracks)) tr.g.gain.setTargetAtTime(0, now, 0.02);
    if (audio.chase) audio.chase.g.gain.setTargetAtTime(0, now, 0.05);
    const buf = who ? audio.buf[who.sound] : audio.buf.s96scream || audio.buf.s96trig;
    if (buf && who) { const s = ctx.createBufferSource(); s.buffer = buf; const g = ctx.createGain(); g.gain.value = 2.6; s.connect(g).connect(audio.nodes.scream); s.start(now); }
    else if (buf) { const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = 1.08; const g = ctx.createGain(); g.gain.value = 3.2; s.connect(g).connect(audio.nodes.scream); s.start(now, Math.min(2.8, buf.duration - 2)); s.stop(now + 2.2); }
    // the sting: a slam of noise and a sub drop
    const n = Math.floor(ctx.sampleRate * 1.4), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 6) * 0.9 + Math.sin(2 * Math.PI * (90 - 55 * Math.min(1, t * 2)) * t) * Math.exp(-t * 2.5); }
    const st = ctx.createBufferSource(); st.buffer = b; const sg = ctx.createGain(); sg.gain.value = 2.4; st.connect(sg).connect(audio.nodes.scream); st.start(now);
  }
}
function stepJumpscare(dt) {
  if (!scare.hold) scare.t += dt;                                  // scare.hold: test hook to freeze a frame
  if (scare.who) return stepScareWho(dt);
  if (s096.mixer) s096.mixer.update(dt);
  // put its head right in front of the eyes, lunging from 2.4 m to almost nothing
  const f = new V3(0, 0, -1).applyQuaternion(camera.quaternion); f.y *= 0.3; f.normalize();
  const dist = lerp(3.4, 0.85, smooth(0, 0.45, scare.t)) + Math.sin(scare.t * 31) * 0.03;
  const want = camera.position.clone().addScaledVector(f, dist); want.y -= 0.22;
  s096.root.visible = true;
  if (scare.yaw == null) scare.yaw = Math.atan2(-f.x, -f.z);
  s096.root.rotation.y = scare.yaw; s096.root.position.set(want.x, want.y - 2.4, want.z); s096.root.updateMatrixWorld(true);
  // measure where its face really points (head bone → eyes) and turn it until that points at the camera
  const hp = new V3();
  if (s096.head) {
    s096.head.getWorldPosition(hp);
    if (!scare.eyes) s096.root.traverse((o) => { if (o.isSkinnedMesh && o.material.name === 'eyes') scare.eyes = o; });
    if (scare.eyes) {
      const ec = new THREE.Box3().setFromObject(scare.eyes, true).getCenter(new V3());
      const fd = new V3(ec.x - hp.x, 0, ec.z - hp.z), to = new V3(-f.x, 0, -f.z);
      if (fd.lengthSq() > 1e-6) { fd.normalize(); to.normalize(); const ang = Math.atan2(fd.x * to.z - fd.z * to.x, fd.dot(to)); scare.yaw -= ang; s096.root.rotation.y = scare.yaw; s096.root.updateMatrixWorld(true); }
      // and tip it back until the face comes up to the eyes (it runs head-down)
      s096.head.getWorldPosition(hp); const ec2 = new THREE.Box3().setFromObject(scare.eyes, true).getCenter(new V3());
      const f3 = ec2.clone().sub(hp).normalize(), t3 = camera.position.clone().sub(hp).normalize();
      const err = Math.asin(clamp(t3.y, -1, 1)) - Math.asin(clamp(f3.y, -1, 1));
      scare.pitch = clamp((scare.pitch || 0) - err * 0.6, -1.0, 0.6);
      s096.root.rotation.order = 'YXZ'; s096.root.rotation.x = scare.pitch; s096.root.updateMatrixWorld(true);
      s096.head.getWorldPosition(hp);
    }
    s096.root.position.add(want.clone().sub(hp)); s096.root.updateMatrixWorld(true);
  }
  if (s096.bag) s096.bag.visible = false;
  // violent shake
  const k = 1 - smooth(0.9, 1.7, scare.t);
  camera.rotateZ((Math.random() - 0.5) * 0.09 * k); camera.rotateX((Math.random() - 0.5) * 0.06 * k);
  if (scare.t > 1.9 && !mission.ended) endMission(false, scare.reason);
}
// the others: whatever caught you, right in your face, facing you
function stepScareWho(dt) {
  const w = scare.who; if (w.mixer && !w.still) w.mixer.mx.update(dt);
  const f = new V3(0, 0, -1).applyQuaternion(camera.quaternion); f.y = 0; f.normalize();
  const dist = w.still ? (scare.t < 0.12 ? 1.4 : 0.75) : lerp(2.8, 0.8, smooth(0, 0.4, scare.t)) + Math.sin(scare.t * 31) * 0.03;
  w.root.visible = true;
  const p = camera.position.clone().addScaledVector(f, dist + (w.fwd || 0)); p.y = camera.position.y - w.headH + (w.rot ? -0.05 : 0.05);
  w.root.position.copy(p); w.root.rotation.set(0, Math.atan2(-f.x, -f.z) + (w.yawOff || 0), 0);
  const k = 1 - smooth(0.9, 1.7, scare.t);
  camera.rotateZ((Math.random() - 0.5) * 0.09 * k); camera.rotateX((Math.random() - 0.5) * 0.06 * k);
  if (scare.t > 1.9 && !mission.ended) endMission(false, scare.reason);
}
// everyone on the ground who can die: the team (not aboard) and the transport survivor
function victims() {
  const v = team.filter((m) => m.alive && m.state !== 'aboard' && m.state !== 'player' && m.state !== 'dead');
  if (crew.alive) v.push(crew);
  return v;
}
function killVictim(v) {
  if (!v.alive) return;
  v.alive = false; v.state = 'dead'; v.fall = 0; mission.deaths = (mission.deaths || 0) + 1;
  if (v.gun) v.gun.flash.visible = false;
  const who = v.name || (v === crew ? 'The driver' : `Hammer-${v.slot + 1}`);
  radio(`${who} is down! ${who} is DOWN!`, v === crew ? 'HAMMER-1' : 'HAMMER ACTUAL', 'red');
  if (audio.ctx) { const n = Math.floor(audio.ctx.sampleRate * 0.5), b = audio.ctx.createBuffer(1, n, audio.ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) { const t = i / audio.ctx.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 14) + Math.sin(2 * Math.PI * 70 * t) * Math.exp(-t * 9) * 0.7; } const s = audio.ctx.createBufferSource(); s.buffer = b; const g = audio.ctx.createGain(); g.gain.value = clamp(40 / Math.max(40, camera.position.distanceTo(v.pos)), 0.05, 1) * 1.4; s.connect(g).connect(audio.nodes.master); s.start(); }
}
function trigger096(src) {
  if (s096.state !== 'sit') return;
  s096.state = 'panic'; s096.panicT = 0; mission.enragedAt = mission.t; play096('Panik', 0.3); playScream();
  radio(`Contact. It saw us. The face is on the ${src}!`, 'HAMMER 2', 'red');
  radio('It\'s screaming. Hands over its face. HAMMER, pull back, pull back!', 'HAMMER ACTUAL', 'red', 2.5);
  radio('All units: SCP-096 is in its distress phase. HAMMER 2 is the target. Stay airborne.', 'OVERWATCH', 'red', 6);
  for (const m of team) if (m.state === 'walk' || m.state === 'hood') m.state = 'retreat';
}

// ───────────────────────────── on foot: Hammer-1 ─────────────────────────────
const viewmodel = new THREE.Group(); camera.add(viewmodel); scene.add(camera);
const vmRifle = new THREE.Group(), vmHood = new THREE.Group(), vmGadget = new THREE.Group();
function buildViewmodel() {
  const k = mtfKit(); const r = k.rifle.clone(); r.rotation.y = Math.PI / 2; r.scale.setScalar(0.85); vmRifle.add(r);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(1, 0.7, 0.3).multiplyScalar(6), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  flash.position.set(0, 0.01, -0.5); flash.scale.setScalar(0.25); flash.visible = false; vmRifle.add(flash); vmRifle.userData.flash = flash;
  const glove = new THREE.MeshStandardMaterial({ color: 0x1d1e1b, roughness: 0.9 });
  const hand = (x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.1), glove); m.position.set(x, y, z); return m; };
  vmRifle.add(hand(0, -0.06, 0.08), hand(-0.01, -0.03, -0.25));
  vmRifle.position.set(0.17, -0.16, -0.32);
  const hood = buildHood(); hood.scale.setScalar(0.9); hood.rotation.set(0.3, 0.4, 0.2); vmHood.add(hood, hand(0.03, -0.1, 0.05), hand(-0.07, -0.08, 0.03));
  vmHood.position.set(0.16, -0.2, -0.38);
  // a handheld unit (the 939 lure, the cage remote): rugged box, stubby antenna, a status LED
  { const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.15, 0.05), new THREE.MeshStandardMaterial({ color: 0x3a3d33, roughness: 0.7 })); vmGadget.add(body);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 6), glove); ant.position.set(0.03, 0.11, 0); vmGadget.add(ant);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3020 })); led.position.set(-0.02, 0.05, 0.026); vmGadget.add(led); vmGadget.userData.led = led;
    vmGadget.add(hand(0, -0.06, 0.02)); vmGadget.position.set(0.16, -0.2, -0.34); vmGadget.rotation.set(0.3, -0.3, 0); }
  viewmodel.add(vmRifle, vmHood, vmGadget); viewmodel.visible = false;
  viewmodel.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 10; } });
}
function updateViewmodel(dt) {
  foot.recoil = Math.max(0, foot.recoil - dt * 9); foot.flashT = Math.max(0, foot.flashT - dt); foot.swap = Math.max(0, foot.swap - dt);
  const bobX = Math.cos(foot.bob * 0.5) * 0.012 * foot.moving, bobY = Math.abs(Math.sin(foot.bob)) * 0.012 * foot.moving;
  const down = foot.swap > 0 ? Math.sin(foot.swap / 0.45 * Math.PI) * 0.25 : 0;
  vmRifle.visible = foot.slot === 2; vmHood.visible = foot.slot === 3 && !foot.op;
  vmGadget.visible = !!foot.op && foot.op.id === '939' && foot.slot !== 2; vmGadget.position.set(0.16 + bobX, -0.2 - bobY - down, -0.34);
  if (vmGadget.visible) vmGadget.userData.led.material.color.setHex(foot.slot === 3 ? 0xff3020 : 0x30ff60);
  const reloadDip = foot.reloadT > 0 ? Math.sin(Math.min(1, foot.reloadT / 2.2) * Math.PI) * 0.18 : 0;
  vmRifle.position.set(0.19 + bobX, -0.19 - bobY - down - reloadDip, -0.36 + foot.recoil * 0.05); vmRifle.rotation.set(foot.recoil * 0.08 + reloadDip, 0, reloadDip * 0.8);
  vmHood.position.set(0.16 + bobX, -0.2 - bobY - down, -0.38);
  vmRifle.userData.flash.visible = foot.flashT > 0; vmRifle.userData.flash.material.rotation = Math.random() * 6;
}
buildViewmodel();
function startFoot(op = null) {
  foot.op = op; foot.hold = 0; foot.crouch = false;
  foot.active = true; foot.slot = 2;
  const side = new V3(Math.cos(heli.yaw), 0, -Math.sin(heli.yaw));
  foot.pos.copy(heli.pos).addScaledVector(side, 3.4); foot.pos.y = H(foot.pos.x, foot.pos.z);
  const tgt = op ? op.target().pos : s096.root.position;
  const to = tgt.clone().sub(foot.pos); foot.yaw = Math.atan2(-to.x, -to.z); foot.pitch = -0.05;
  sfx('lever', 0.6); heli.liftedSinceFoot = false;
  if (op) { op.state = op.state === 'contained' ? 'contained' : 'active'; op.footStart(); renderObj(true); showBrief(op.name, op.cls, op.nick, op.brief); return; }
  if (!mission.flags.brief096) { mission.flags.brief096 = true; showBrief('SCP-096', 'Euclid', 'The Shy Guy', { rule: 'Never see its face. Not with your eyes, not through any camera.', keys: ['1: SCRAMBLE goggles mask its face, but they fault. When they do, hold G', 'Walk up behind it. 3: take the hood, then hold F at its head', 'Walk back to the helicopter. Shooting it is the worst idea you\'ll ever have'] }); }
  foot.used = true; foot.done = false; foot.bagT = 0; foot.goggles = true; foot.gog = 'ok'; foot.nextFault = mission.t + (16 + Math.random() * 10) * diff().gogFault;
  team[0].state = 'player';
  radio('Doors open. You\'re on point, Hammer-1. The others go in blind behind you.', 'HAMMER ACTUAL');
  radio('Your SCRAMBLE goggles mask its face, but they\'re a beta unit and they drop out. When they fault, eyes down (G) until they reboot.', 'HAMMER ACTUAL', '', 4);
  radio('Click to look. WASD to walk, Shift to run. Get behind it, take the hood (3), hold F.', 'CREW CHIEF', 'crew', 9);
}
function exitFoot() {
  const op = foot.op;
  foot.active = false; foot.crouch = false; camMode = 'chase'; camYaw = 0; if (document.pointerLockElement) document.exitPointerLock?.();
  heli.liftedSinceFoot = false;
  if (op) {
    op.footEnd(); if (op.state !== 'contained') op.state = 'loose';
    radio(op.state === 'contained' ? `Hammer-1 aboard. ${op.name} is done. Your controls.` : `Hammer-1 aboard. We'll come back for ${op.name}. Your controls.`, 'CREW CHIEF', 'crew');
    foot.op = null; sfx('lever', 0.6); renderObj(true); return;
  }
  radio(foot.done ? 'Hammer-1 aboard. Your controls. Bring us in close to it, inside seventy metres.' : 'Hammer-1 aboard. Your controls. GO!', 'CREW CHIEF', 'crew');
  sfx('lever', 0.6);
}
function footKey(code) {
  if (foot.op) {
    if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') { const n = +code.slice(5); if (foot.slot !== n) { foot.slot = n; foot.swap = 0.45; sfx('switch', 0.4); } }
    if (code === 'KeyR' && foot.slot === 2 && foot.ammo < 30 && foot.mags > 0 && foot.reloadT <= 0) { foot.reloadT = 2.2; sfx('lever', 0.35, 1.6); }
    if (code === 'Tab') mapBig = !mapBig;
    foot.op.footKey?.(code); return;
  }
  if (code === 'Digit1') { foot.goggles = !foot.goggles; foot.swap = 0.45; sfx('switch', 0.5); radio(foot.goggles ? 'SCRAMBLE on.' : 'SCRAMBLE off. You have no face masking.', 'HAMMER-1', foot.goggles ? 'crew' : 'red'); }
  if (code === 'Digit2' && foot.slot !== 2) { foot.slot = 2; foot.swap = 0.45; sfx('switch', 0.4); }
  if (code === 'Digit3' && foot.slot !== 3) { foot.slot = 3; foot.swap = 0.45; sfx('switch', 0.4); }
  if (code === 'KeyR' && foot.slot === 2 && foot.ammo < 30 && foot.mags > 0 && foot.reloadT <= 0) { foot.reloadT = 2.2; sfx('lever', 0.35, 1.6); }
  if (code === 'Tab') mapBig = !mapBig;
}
function fireM4() {
  if (foot.op && foot.slot !== 2) { if (foot.swap <= 0) foot.op.use?.(); return; }
  if (foot.slot !== 2 || foot.reloadT > 0 || foot.swap > 0) return;
  if (foot.ammo <= 0) { sfx('switch', 0.5, 0.6); return; }
  foot.ammo--; foot.recoil = 1; foot.flashT = 0.05; foot.pitch = Math.min(1.3, foot.pitch + 0.012); gunshot();
  if (foot.op) { foot.op.onShot?.(new V3(0, 0, -1).applyQuaternion(camera.quaternion)); return; }
  // rounds do nothing to it. They do make it look up.
  const dir = new V3(0, 0, -1).applyQuaternion(camera.quaternion), hp = updHeadPos().clone().add(new V3(0, -0.6, 0));
  const rel = hp.clone().sub(camera.position), along = rel.dot(dir), miss = rel.clone().addScaledVector(dir, -along).length();
  if (along > 0 && along < 500 && miss < 1.4 && s096.state === 'bagged') {
    radio('CEASE FIRE! It\'s tearing at the hood... IT TORE THE HOOD OFF!', 'HAMMER ACTUAL', 'red');
    s096.bag.visible = false; s096.state = 'sit'; s096.rampage = true; mission.stage = 'team'; trigger096('point man, after the shots');
  } else if (along > 0 && along < 500 && miss < 1.4 && s096.state === 'sit') { radio('Rounds on target. No effect. It\'s screaming!', 'HAMMER ACTUAL', 'red'); trigger096('point man, after the shots'); }
  else if (s096.state === 'sit' && Math.hypot(rel.x, rel.z) < 60 && Math.random() < 0.35) radio('Cease fire! Bullets don\'t touch it. You\'ll only make it turn.', 'HAMMER ACTUAL', 'red');
}
function gunshot(vol = 1) {
  if (!audio.ctx) return; const ctx = audio.ctx, n = Math.floor(ctx.sampleRate * 0.35);
  const b = ctx.createBuffer(1, n, ctx.sampleRate), dd = b.getChannelData(0);
  for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; dd[i] = (Math.random() * 2 - 1) * Math.exp(-t * 22) + Math.sin(t * 2 * Math.PI * 70) * Math.exp(-t * 14) * 0.6; }
  const s = ctx.createBufferSource(); s.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1200 + 2600 * vol; const g = ctx.createGain(); g.gain.value = 1.2 * vol;
  s.connect(f).connect(g).connect(audio.nodes.master); s.start();
}
function stepFoot(dt) {
  foot.crouch = !!key.KeyC;
  // the beta goggles: a warning flicker, then a few seconds of reboot with no masking
  if (foot.goggles && !foot.op) {
    if (foot.gog === 'ok' && mission.t > foot.nextFault) { foot.gog = 'warn'; foot.gogT = 1.3; beep(1200, 0.12, 0.06); radio('SCRAMBLE fault warning!', 'HAMMER-1', 'red'); }
    else if (foot.gog === 'warn') { foot.gogT -= dt; if (foot.gogT <= 0) { foot.gog = 'fault'; foot.gogT = 2.5 + Math.random() * 2.5; } }
    else if (foot.gog === 'fault') { foot.gogT -= dt; if (foot.gogT <= 0) { foot.gog = 'ok'; foot.nextFault = mission.t + (18 + Math.random() * 22) * diff().gogFault; beep(700, 0.08, 0.04); } }
  }
  if (foot.reloadT > 0) { foot.reloadT -= dt; if (foot.reloadT <= 0) { foot.ammo = 30; foot.mags--; } }
  const look = 1.6 * dt; if (key.ArrowLeft) foot.yaw += look; if (key.ArrowRight) foot.yaw -= look; if (key.ArrowUp) foot.pitch = Math.min(1.3, foot.pitch + look); if (key.ArrowDown) foot.pitch = Math.max(-1.3, foot.pitch - look);
  const f = (key.KeyW ? 1 : 0) - (key.KeyS ? 1 : 0), sd = (key.KeyD ? 1 : 0) - (key.KeyA ? 1 : 0);
  const run = (key.ShiftLeft || key.ShiftRight) && !foot.crouch, spd = foot.crouch ? 1.3 : run && f > 0 ? 5.4 : 2.4;
  const fw = new V3(-Math.sin(foot.yaw), 0, -Math.cos(foot.yaw)), rt = new V3(Math.cos(foot.yaw), 0, -Math.sin(foot.yaw));
  const mv = fw.multiplyScalar(f).add(rt.multiplyScalar(sd));
  if (mv.lengthSq() > 0) {
    mv.normalize().multiplyScalar(spd * dt); const nx = foot.pos.x + mv.x, nz = foot.pos.z + mv.z;
    const blocked = treeHit(nx, nz, H(nx, nz), H(nx, nz) + 2, 0.4) || Math.hypot(nx - heli.pos.x, nz - heli.pos.z) < 2.6 || slopeAt(nx, nz) > 0.9
      || (s096.root.visible && Math.hypot(nx - s096.root.position.x, nz - s096.root.position.z) < 1.0)   // it's solid
      || (foot.op && foot.op.blocks?.(nx, nz));
    if (!blocked) { foot.pos.x = nx; foot.pos.z = nz; }
    foot.moving = Math.min(1, foot.moving + dt * 5); foot.bob += dt * spd * 2.6;
  } else foot.moving = Math.max(0, foot.moving - dt * 5);
  foot.pos.y = H(foot.pos.x, foot.pos.z);
  if (foot.op) {
    foot.op.footStep(dt);
    { const op = foot.op; op._hint = op._hint || {}; if (op.step !== op._hs) { op._hs = op.step; op._ht = mission.t; } else if (op.state !== 'contained' && mission.t - op._ht > 70 && op.hints && op.hints[op.step] && !op._hint[op.step]) { op._hint[op.step] = true; radio(op.hints[op.step], 'HAMMER ACTUAL', 'crew'); } }
    const dh = Math.hypot(heli.pos.x - foot.pos.x, heli.pos.z - foot.pos.z);
    if (dh < 4.6 && heli.landed && foot.op && foot.op.canExit() && (key.KeyE || foot.op.state === 'contained')) exitFoot();
    return;
  }
  // the hood: within arm's reach of its head, hood in hand, hold F
  const hp = updHeadPos(), near = Math.hypot(hp.x - foot.pos.x, hp.z - foot.pos.z);
  if (!foot.done && s096.state === 'sit') {
    if (foot.slot === 3 && near < 2.4 && key.KeyF) {
      if (foot.bagT === 0) radio('Going for the head. Hood coming up.', 'HAMMER-1', 'crew');
      foot.bagT = Math.min(1, foot.bagT + dt / 3.5); mission.bag = foot.bagT;
      if (foot.bagT >= 1) {
        foot.done = true; s096.state = 'bagged'; s096.bag.visible = true; mission.stage = 'pickup'; advance(5); play096('Sit', 0.6);
        team.forEach((m) => { if (m.slot !== 0) m.state = 'hood'; });
        radio('Hood on. Hood is ON. Subject is covered and quiet.', 'HAMMER-1', 'crew');
        radio('Good work. Get back to the bird, Hammer-1. The team will hold it.', 'HAMMER ACTUAL', '', 2.5);
        foot.slot = 2; foot.swap = 0.45;
      }
    } else if (near > 3.2) foot.bagT = Math.max(0, foot.bagT - dt * 0.5);
  }
  // back aboard: done, or running for your life
  const dh = Math.hypot(heli.pos.x - foot.pos.x, heli.pos.z - foot.pos.z);
  if (dh < 4.6 && !heli.ai && heli.pos.y - H(heli.pos.x, heli.pos.z) < 2 && (foot.done || s096.state === 'panic' || s096.state === 'run')) exitFoot();
}
function drawOpFootHud(g, W, Hh, d) {
  const op = foot.op;
  const vg = g.createRadialGradient(W / 2, Hh / 2, Math.min(W, Hh) * 0.38, W / 2, Hh / 2, Math.max(W, Hh) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = vg; g.fillRect(0, 0, W, Hh);
  g.textAlign = 'center'; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 3 * d;
  const r = op.hud(g, W, Hh, d) || {};
  if (r.header) { g.font = `600 ${13 * d}px ${MONO}`; g.fillStyle = r.header[1]; g.fillText(r.header[0], W / 2, 30 * d); }
  const t = op.target(), dist = Math.hypot(t.pos.x - foot.pos.x, t.pos.z - foot.pos.z);
  const brg = bearingOf(t.pos.x - foot.pos.x, t.pos.z - foot.pos.z), hdg = bearingOf(-Math.sin(foot.yaw), -Math.cos(foot.yaw)), rel = ((brg - hdg + 540) % 360) - 180;
  g.font = `${12 * d}px ${MONO}`; g.fillStyle = '#cfe0d3';
  const dh = Math.round(Math.hypot(heli.pos.x - foot.pos.x, heli.pos.z - foot.pos.z));
  g.fillText(`${t.label} ${Math.round(dist)} m ${rel > 8 ? '→' : rel < -8 ? '←' : '↑'}  ·  HELO ${dh} m`, W / 2, 50 * d);
  // marker on the objective
  { const q = t.pos.clone().add(new V3(0, 1.2, 0)).project(camera); if (q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && dist > 2.5) { const sx = (q.x * 0.5 + 0.5) * W, sy = (0.5 - q.y * 0.5) * Hh; g.strokeStyle = 'rgba(159,212,255,.9)'; g.lineWidth = 1.5 * d; g.beginPath(); g.moveTo(sx, sy - 7 * d); g.lineTo(sx + 7 * d, sy); g.lineTo(sx, sy + 7 * d); g.lineTo(sx - 7 * d, sy); g.closePath(); g.stroke(); g.fillStyle = '#9fd4ff'; g.font = `600 ${10 * d}px ${MONO}`; g.fillText(t.label, sx, sy - 12 * d); } }
  if (foot.slot === 2 && !avert) { g.strokeStyle = 'rgba(220,255,225,.85)'; g.lineWidth = 1.5 * d; const c = 6 * d, o = 4 * d + foot.recoil * 6 * d; g.beginPath(); g.moveTo(W / 2 - o - c, Hh / 2); g.lineTo(W / 2 - o, Hh / 2); g.moveTo(W / 2 + o, Hh / 2); g.lineTo(W / 2 + o + c, Hh / 2); g.moveTo(W / 2, Hh / 2 - o - c); g.lineTo(W / 2, Hh / 2 - o); g.moveTo(W / 2, Hh / 2 + o); g.lineTo(W / 2, Hh / 2 + o + c); g.stroke(); }
  let prompt = r.prompt || '';
  if (!prompt && document.pointerLockElement !== canvas) prompt = 'CLICK TO LOOK AROUND';
  if (prompt) { g.font = `600 ${15 * d}px ${MONO}`; g.fillStyle = r.promptCol || '#fff'; g.fillText(prompt, W / 2, Hh * 0.68); }
  if (dh < 4.6 && heli.landed && op.state !== 'contained') { g.font = `${11 * d}px ${MONO}`; g.fillStyle = 'rgba(207,224,211,.8)'; g.fillText('E · GET BACK IN (ABORT FOR NOW)', W / 2, Hh * 0.68 + 20 * d); }
  if (r.bar > 0) { const bw = 260 * d; g.strokeStyle = '#fff'; g.lineWidth = d; g.strokeRect(W / 2 - bw / 2, Hh * 0.7, bw, 10 * d); g.fillStyle = '#8dffa0'; g.fillRect(W / 2 - bw / 2, Hh * 0.7, bw * r.bar, 10 * d); }
  hotbar(g, W, Hh, d, op.kit().map(([k, name, sub, bad], i) => ({ k, name, sub, sel: foot.slot === i + 1, bad })));
  g.textAlign = 'left'; g.shadowBlur = 0;
}
function hotbar(g, W, Hh, d, slots) {
  const sw = 128 * d, sh = 46 * d, x0 = W / 2 - (sw * slots.length + 8 * d * (slots.length - 1)) / 2, y0 = Hh - 64 * d;
  slots.forEach(({ k, name, sub, sel, on, bad }, i) => {
    const x = x0 + i * (sw + 8 * d);
    g.fillStyle = sel ? 'rgba(141,255,160,.22)' : 'rgba(10,14,12,.6)'; g.fillRect(x, y0, sw, sh);
    g.strokeStyle = sel ? '#8dffa0' : on ? 'rgba(141,255,160,.6)' : 'rgba(255,255,255,.25)'; g.lineWidth = (sel ? 2 : 1) * d; g.strokeRect(x, y0, sw, sh);
    g.textAlign = 'left'; g.fillStyle = '#8dffa0'; g.font = `600 ${10 * d}px ${MONO}`; g.fillText(k, x + 6 * d, y0 + 14 * d);
    g.fillStyle = '#fff'; g.font = `600 ${12 * d}px ${MONO}`; g.fillText(name, x + (k.length > 1 ? 46 : 20) * d, y0 + 20 * d);
    g.fillStyle = bad || sub === 'FAULT' || sub === 'OFF' ? '#ff6b5e' : '#cfe0d3'; g.font = `${11 * d}px ${MONO}`; g.fillText(sub, x + (k.length > 1 ? 46 : 20) * d, y0 + 36 * d);
  });
}
function drawFootHud(g, W, Hh, d) {
  if (foot.op) return drawOpFootHud(g, W, Hh, d);
  const now = performance.now() / 1000, flick = foot.gog === 'warn' && Math.sin(now * 40) > 0;
  // goggle housing: dark vignette, faint scanlines, green-grey tint when the unit is up
  const vg = g.createRadialGradient(W / 2, Hh / 2, Math.min(W, Hh) * 0.35, W / 2, Hh / 2, Math.max(W, Hh) * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.85)'); g.fillStyle = vg; g.fillRect(0, 0, W, Hh);
  if (foot.goggles) {
    g.fillStyle = foot.gog === 'fault' ? 'rgba(80,0,0,.10)' : 'rgba(40,70,50,.08)'; g.fillRect(0, 0, W, Hh);
    g.fillStyle = 'rgba(0,0,0,.05)'; for (let y = 0; y < Hh; y += 3 * d) g.fillRect(0, y, W, d);
  }
  // face masking
  if (foot.goggles && foot.faceSeen && foot.gog !== 'fault' && !flick && foot.swap <= 0 && !avert) {
    const hp = updHeadPos().clone(); const q = hp.project(camera);
    if (q.z < 1 && Math.abs(q.x) < 1.2 && Math.abs(q.y) < 1.2) {
      const sx = (q.x * 0.5 + 0.5) * W, sy = (0.5 - q.y * 0.5) * Hh, sz = clamp(foot.facePx * 4.2, 22, 700) * d;
      g.fillStyle = '#000'; g.fillRect(sx - sz / 2, sy - sz / 2, sz, sz);
      const cells = 7, cs = sz / cells;
      for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) { const v = Math.floor(Math.random() * 70); g.fillStyle = `rgb(${v},${v},${v})`; if (Math.random() < 0.55) g.fillRect(sx - sz / 2 + i * cs, sy - sz / 2 + j * cs, cs, cs); }
      g.strokeStyle = '#ff3b30'; g.lineWidth = 2 * d; g.strokeRect(sx - sz / 2, sy - sz / 2, sz, sz);
      g.fillStyle = '#ff3b30'; g.font = `600 ${Math.max(10, Math.min(16, sz / d / 7)) * d}px ${MONO}`; g.textAlign = 'center'; g.fillText('FACE MASKED', sx, sy - sz / 2 - 6 * d);
    }
  }
  g.textAlign = 'center'; g.font = `600 ${13 * d}px ${MONO}`; g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 3 * d;
  const head = !foot.goggles ? ['SCRAMBLE OFF · NO FACE MASKING', '#ff6b5e'] : foot.gog === 'fault' ? [`■ SCRAMBLE FAULT · REBOOTING ${foot.gogT.toFixed(1)}s · EYES DOWN (G) ■`, '#ff3b30'] : foot.gog === 'warn' ? ['▲ SCRAMBLE FAULT IMMINENT ▲', '#ffb347'] : ['SCRAMBLE β0.9 · FACE MASKING ONLINE', '#8dffa0'];
  g.fillStyle = head[1]; g.fillText(head[0], W / 2, 30 * d);
  // subject bearing + range
  const tp = s096.root.position, dist = Math.hypot(tp.x - foot.pos.x, tp.z - foot.pos.z);
  const brg = bearingOf(tp.x - foot.pos.x, tp.z - foot.pos.z), hdg = bearingOf(-Math.sin(foot.yaw), -Math.cos(foot.yaw));
  const rel = ((brg - hdg + 540) % 360) - 180;
  g.font = `${12 * d}px ${MONO}`; g.fillStyle = '#cfe0d3';
  g.fillText(`HDG ${pad3(hdg)}   ·   SCP-096 ${Math.round(dist)} m ${rel > 8 ? '→' : rel < -8 ? '←' : '↑'}`, W / 2, 50 * d);
  // crosshair with the rifle up
  if (foot.slot === 2 && !avert) { g.strokeStyle = 'rgba(220,255,225,.85)'; g.lineWidth = 1.5 * d; const c = 6 * d, o = 4 * d + foot.recoil * 6 * d; g.beginPath(); g.moveTo(W / 2 - o - c, Hh / 2); g.lineTo(W / 2 - o, Hh / 2); g.moveTo(W / 2 + o, Hh / 2); g.lineTo(W / 2 + o + c, Hh / 2); g.moveTo(W / 2, Hh / 2 - o - c); g.lineTo(W / 2, Hh / 2 - o); g.moveTo(W / 2, Hh / 2 + o); g.lineTo(W / 2, Hh / 2 + o + c); g.stroke(); }
  // prompt
  let prompt = '';
  if (s096.state === 'run' || s096.state === 'panic') prompt = 'RUN FOR THE HELICOPTER';
  else if (foot.done) prompt = `HOOD ON · WALK BACK TO THE HELICOPTER (${Math.round(Math.hypot(heli.pos.x - foot.pos.x, heli.pos.z - foot.pos.z))} m)`;
  else if (dist < 2.6) prompt = foot.slot === 3 ? 'HOLD F · PULL THE HOOD OVER ITS HEAD' : 'PRESS 3 · TAKE THE HOOD';
  else if (document.pointerLockElement !== canvas) prompt = 'CLICK TO LOOK AROUND';
  if (prompt) { g.font = `600 ${15 * d}px ${MONO}`; g.fillStyle = '#fff'; g.fillText(prompt, W / 2, Hh * 0.68); }
  if (foot.bagT > 0 && !foot.done) { const bw = 260 * d; g.strokeStyle = '#fff'; g.strokeRect(W / 2 - bw / 2, Hh * 0.7, bw, 10 * d); g.fillStyle = '#8dffa0'; g.fillRect(W / 2 - bw / 2, Hh * 0.7, bw * foot.bagT, 10 * d); }
  // exposure
  if (exposure > 0.5) { const bw = 300 * d; g.fillStyle = '#fff'; g.font = `600 ${11 * d}px ${MONO}`; g.fillText('FACE EXPOSURE', W / 2, Hh - 92 * d); g.strokeStyle = '#ff6b5e'; g.strokeRect(W / 2 - bw / 2, Hh - 86 * d, bw, 8 * d); g.fillStyle = '#ff4a3d'; g.fillRect(W / 2 - bw / 2, Hh - 86 * d, bw * exposure / 100, 8 * d); }
  // hotbar: 1 goggles · 2 M4 · 3 hood
  const slots = [['1', 'SCRAMBLE', foot.goggles ? (foot.gog === 'ok' ? 'ON' : 'FAULT') : 'OFF'], ['2', 'M4A1', foot.reloadT > 0 ? 'RELOAD' : `${foot.ammo}/${foot.mags * 30}`], ['3', 'HOOD', foot.done ? 'USED' : '']];
  const sw = 118 * d, sh = 46 * d, x0 = W / 2 - sw * 1.5 - 8 * d, y0 = Hh - 64 * d;
  slots.forEach(([k, name, sub], i) => {
    const x = x0 + i * (sw + 8 * d), sel = (i === 1 && foot.slot === 2) || (i === 2 && foot.slot === 3), on = i === 0 && foot.goggles;
    g.fillStyle = sel ? 'rgba(141,255,160,.22)' : 'rgba(10,14,12,.6)'; g.fillRect(x, y0, sw, sh);
    g.strokeStyle = sel ? '#8dffa0' : on ? 'rgba(141,255,160,.6)' : 'rgba(255,255,255,.25)'; g.lineWidth = (sel ? 2 : 1) * d; g.strokeRect(x, y0, sw, sh);
    g.textAlign = 'left'; g.fillStyle = '#8dffa0'; g.font = `600 ${11 * d}px ${MONO}`; g.fillText(k, x + 6 * d, y0 + 14 * d);
    g.fillStyle = '#fff'; g.font = `600 ${12 * d}px ${MONO}`; g.fillText(name, x + 20 * d, y0 + 20 * d);
    g.fillStyle = sub === 'FAULT' || sub === 'OFF' ? '#ff6b5e' : '#cfe0d3'; g.font = `${11 * d}px ${MONO}`; g.fillText(sub, x + 20 * d, y0 + 36 * d);
  });
  g.textAlign = 'left'; g.shadowBlur = 0;
}

// procedural gait, all in the character's own frame (+Z forward, +X across): forward swing is a negative turn about X
function poseBone(m, name, ax, ang, ax2, ang2) {
  const b = m.bones[name]; if (!b) return;
  _dq.setFromAxisAngle(ax, ang); if (ax2) _dq.multiply(_dq2.setFromAxisAngle(ax2, ang2));
  _pq.copy(b.userData.P).invert().multiply(_dq).multiply(b.userData.P);
  b.quaternion.copy(_pq).multiply(b.userData.rest);
}
function poseOperator(m, dt) {
  const w = m.moving, f = m.phase, t = mission.t + m.slot * 1.7, sf = Math.sin(f), cf = Math.cos(f);
  const breathe = Math.sin(t * 1.6) * 0.02 * (1 - w);
  // legs: thigh swing, knee folds on the swing-through, foot stays roughly level
  const thL = -0.42 * sf * w, thR = 0.42 * sf * w;
  const knL = (0.06 + 0.78 * Math.max(0, cf)) * w, knR = (0.06 + 0.78 * Math.max(0, -cf)) * w;
  poseBone(m, 'LeftUpLeg', AX, thL); poseBone(m, 'RightUpLeg', AX, thR);
  poseBone(m, 'LeftLeg', AX, knL); poseBone(m, 'RightLeg', AX, knR);
  poseBone(m, 'LeftFoot', AX, -(thL + knL) * 0.55); poseBone(m, 'RightFoot', AX, -(thR + knR) * 0.55);
  // hips sway and turn with the stride, the chest counters it; a slight forward lean when walking blind
  poseBone(m, 'Hips', AY, 0.09 * sf * w, AZ, 0.04 * cf * w);
  poseBone(m, 'Spine', AX, -0.06 * w + breathe, AY, -0.07 * sf * w);
  poseBone(m, 'Spine2', AX, breathe * 0.6);
  // arms
  const hooding = m.slot === 0 && m.state === 'hood' && s096.state === 'sit';
  if (m.carry != null && m.slot >= 20) {          // two-handed carry of the crate; carry > 0 lifts it overhead
    const k = m.carry;
    poseBone(m, 'LeftArm', AX, lerp(-0.55, -2.7, k), AZ, lerp(-0.32, -0.15, k)); poseBone(m, 'RightArm', AX, lerp(-0.55, -2.7, k), AZ, lerp(0.32, 0.15, k));
    poseBone(m, 'LeftForeArm', AX, lerp(-0.6, -0.15, k)); poseBone(m, 'RightForeArm', AX, lerp(-0.6, -0.15, k));
    poseBone(m, 'Neck', AX, 0.25);
  } else if (hooding) {                                   // reaching up over the subject's head, working the hood down
    const k = Math.sin(t * 2.2) * 0.12;
    poseBone(m, 'LeftArm', AX, -1.65 + k, AZ, -0.25); poseBone(m, 'RightArm', AX, -1.65 - k, AZ, 0.25);
    poseBone(m, 'LeftForeArm', AX, -0.5); poseBone(m, 'RightForeArm', AX, -0.5);
  } else if (m.slot === 0) {                       // carrying the folded hood out in front
    poseBone(m, 'LeftArm', AX, -0.75 + 0.05 * sf * w, AZ, -0.12); poseBone(m, 'RightArm', AX, -0.75 - 0.05 * sf * w, AZ, 0.12);
    poseBone(m, 'LeftForeArm', AX, -0.9); poseBone(m, 'RightForeArm', AX, -0.9);
  } else if (m.gun) {                              // jumpy low ready; shoulder it and fire when it snaps
    const k = m.gun.k;
    poseBone(m, 'LeftArm', AX, lerp(-0.85, -1.35, k), AZ, lerp(-0.35, -0.5, k)); poseBone(m, 'LeftForeArm', AX, lerp(-0.55, -0.35, k));
    poseBone(m, 'RightArm', AX, lerp(-0.45, -0.85, k), AZ, lerp(0.35, 0.75, k)); poseBone(m, 'RightForeArm', AX, lerp(-1.1, -1.35, k));
    poseBone(m, 'Neck', AY, m.look, AX, 0.08);      // head snapping toward every sound
  } else {                                         // blind: left hand out feeling the way, right arm swinging
    poseBone(m, 'LeftArm', AX, (-0.95 + 0.06 * sf) * w - 0.05, AZ, -0.1 * w);
    poseBone(m, 'LeftForeArm', AX, -0.35 * w);
    poseBone(m, 'RightArm', AX, 0.32 * sf * w + breathe);
    poseBone(m, 'RightForeArm', AX, (-0.25 - 0.15 * Math.max(0, -sf)) * w);
  }
}
// operators: twitchy heads; when it snaps, everyone on the ground turns, shoulders their rifle and fires in bursts. It doesn't care.
function teamNerves(m, dt) {
  if (!m.gun) return;
  const enraged = s096.state === 'panic' || s096.state === 'run';
  m.gun.k += ((enraged ? 1 : 0) - m.gun.k) * Math.min(1, dt * 6);
  const g = m.gun, rp = g.rifle;
  rp.position.lerpVectors(g.low.p, g.aim.p, g.k); rp.quaternion.slerpQuaternions(g.low.q, g.aim.q, g.k);
  if (!enraged) { m.look += ((Math.sin(mission.t * 0.7 + m.slot * 2.1) > 0.85 ? Math.sin(m.slot * 7.3 + Math.floor(mission.t * 0.7)) * 0.8 : 0) - m.look) * Math.min(1, dt * 8); g.flash.visible = false; return; }
  m.look *= 1 - Math.min(1, dt * 6);
  // face it
  const to = s096.root.position.clone().sub(m.pos); if (m.state !== 'retreat' || m.moving < 0.3) m.g.rotation.y = Math.atan2(to.x, to.z);
  // bursts
  m.fireT -= dt;
  if (m.fireT <= 0 && g.k > 0.8) {
    const burst = (m.fireT < -0.4); m.fireT = burst ? 0.5 + Math.random() * 0.9 : 0.09 + Math.random() * 0.05;
    if (!burst) { g.flash.visible = true; g.flash.material.rotation = Math.random() * 6; m.flashT = 0.045; const d = camera.position.distanceTo(m.pos); if (d < 600) gunshot(clamp(30 / Math.max(30, d), 0.05, 1)); }
  }
  m.flashT = (m.flashT || 0) - dt; if (m.flashT <= 0) g.flash.visible = false;
}
function stepTeam(dt) {
  const tp = s096.root.position;
  for (const m of team) {
    if (m.state === 'aboard' || m.state === 'player') { m.g.visible = false; m.blind.visible = false; continue; }
    if (m.state === 'dead') { m.g.visible = true; m.fall = Math.min(1, m.fall + dt * 2.2); m.g.rotation.x = -Math.PI / 2 * 0.96 * (m.fall * m.fall * (3 - 2 * m.fall)); m.g.position.y = m.pos.y + 0.18 * m.fall; if (m.gun) m.gun.flash.visible = false; continue; }
    m.g.visible = true; m.blind.visible = false;
    let goal = null, speed = 2.0;
    if (m.state === 'walk' || m.state === 'hood') {
      const a = Math.atan2(m.home.x - tp.x, m.home.z - tp.z) + (m.slot - 2.5) * 0.32;
      goal = new V3(tp.x + Math.sin(a) * (m.slot === 0 ? 1.2 : 2.6), 0, tp.z + Math.cos(a) * (m.slot === 0 ? 1.2 : 2.6));
    } else if (m.state === 'board' || m.state === 'retreat') { goal = heli.pos.clone(); speed = m.state === 'retreat' ? 2.6 : 1.6; }
    if (goal) {
      const to = new V3(goal.x - m.pos.x, 0, goal.z - m.pos.z); const d = to.length();
      if (d > 0.4) { to.divideScalar(d); m.pos.addScaledVector(to, Math.min(d, speed * dt)); m.g.rotation.y = Math.atan2(to.x, to.z); m.phase += dt * speed * 2.9; m.moving = Math.min(1, m.moving + dt * 4); }
      else { m.moving = Math.max(0, m.moving - dt * 4); if (m.state === 'walk') m.state = 'hood'; }
      if ((m.state === 'board' || m.state === 'retreat') && d < 4.5 && heli.landed) m.state = 'aboard';
    }
    if (!goal) m.moving = Math.max(0, m.moving - dt * 4);
    teamNerves(m, dt);
    m.pos.y = H(m.pos.x, m.pos.z);
    m.g.position.set(m.pos.x, m.pos.y - 0.035 * m.moving + Math.abs(Math.cos(m.phase)) * 0.045 * m.moving, m.pos.z);
    poseOperator(m, dt);
    if (m.head) { const hp = new V3(); m.head.getWorldPosition(hp); m.blind.position.copy(hp).add(new V3(0, 0.07, 0)); m.blind.rotation.y = m.g.rotation.y; }
  }
}

function stepMission(dt, info) {
  mission.t += dt;
  const st = mission.stage, d096 = Math.hypot(heli.pos.x - s096.root.position.x, heli.pos.z - s096.root.position.z);
  if (!heli.landed) heli.liftedSinceFoot = true;
  if (st === 'preflight' && !heli.landed && info && info.agl > 12) { mission.stage = 'transit'; advance(1); radio('HAMMER 2, Overwatch. Off the pad. Six targets on your map; pick any. SCP-096 is north up the road, about 3.5 nautical miles.', 'OVERWATCH'); }
  // the base: fuel, and replacements for anyone you lost
  if (heli.landed && heli.landedTime > 1 && Math.hypot(heli.pos.x - FOB.x, heli.pos.z - FOB.z) < 20 && !foot.active) {
    if (heli.fuel < 1190 && !mission.flags.refuel) { mission.flags.refuel = true; radio('Fuel truck\'s on you. Keep her turning.', 'CREW CHIEF', 'crew'); }
    heli.fuel = Math.min(1200, heli.fuel + 45 * dt);
    const lost = team.filter((m) => !m.alive || (m.state !== 'aboard' && m.state !== 'player' && s096.state === 'contained'));
    if (lost.length && !mission.flags.replaced) { mission.flags.replaced = true; radio(`${lost.length} replacement operator${lost.length > 1 ? 's' : ''} aboard from base.`, 'CREW CHIEF', 'crew'); }
    lost.forEach((m) => { m.alive = true; m.state = 'aboard'; m.fall = 0; m.g.rotation.x = 0; });
  } else if (!heli.landed) { mission.flags.refuel = false; mission.flags.replaced = false; }
  // setting down at one of the other sites: out you go
  if (heli.landed && heli.landedTime > 1.5 && !foot.active && heli.liftedSinceFoot !== false && !heli.ai) {
    const r = BR.landedAt(heli.pos);
    if (r && r.msg && !mission.flags['msg' + Math.round(heli.pos.x)]) { mission.flags['msg' + Math.round(heli.pos.x)] = true; radio(r.msg, 'HAMMER ACTUAL'); }
    else if (r && r.op) {
      if (s096.state === 'loaded') { if (!mission.flags.has096) { mission.flags.has096 = true; radio('We\'ve got SCP-096 strapped in the back. Base first, then this.', 'HAMMER ACTUAL'); } }
      else startFoot(r.op);
    }
  }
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
      team.forEach((m, i) => { if (!m.alive) return; m.state = 'walk'; m.home = heli.pos.clone(); m.pos.set(heli.pos.x + Math.cos(heli.yaw) * 2.2 + (i - 2.5) * 0.9, 0, heli.pos.z - Math.sin(heli.yaw) * 2.2 + (i % 2) * 0.8); });
      sfx('lever', 0.6);
      startFoot();
      if (mission.inWedge) radio('HAMMER 2, you set down in its sightline. If it so much as lifts its head, eyes down!', 'HAMMER ACTUAL', 'red', 4);
    }
  }
  if (mission.stage === 'team' && !foot.used) {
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
    if (heli.landed && d096 < 70 && !foot.active) {
      if (mission.board === 0) { radio('Walking it to you. Keep the rotor turning.', 'HAMMER ACTUAL'); team.forEach((m) => { if (!(foot.used && m.slot === 0)) m.state = 'board'; }); }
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
  if (mission.stage === 'rtb' && heli.landed && heli.landedTime > 2 && Math.hypot(heli.pos.x - FOB.x, heli.pos.z - FOB.z) < 18) contain096(false);
  // enraged with nowhere to go: fuel
  if (heli.fuel <= 0 && heli.landed && !mission.ended && s096.state !== 'run') endMission(false, 'Out of fuel');
}

// ───────────────────────────── the breach: progress, checkpoints ─────────────────────────────
const ALL_IDS = ['096', '173', '939', '106', '682', '2006'];
const NTOT = ALL_IDS.length, NWORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'][NTOT];
const activeIds = () => (mission.solo ? [mission.solo] : ALL_IDS), tot = () => activeIds().length;   // solo mission: just the one
const containedIds = () => activeIds().filter((id) => id === '096' ? s096.state === 'contained' : BR.byId[id].state === 'contained');
const containedCount = () => containedIds().length;
function navGoal() {
  if (mission.stage === 'rtb' || heli.fuel < 240) return { pos: FOB, label: 'BASE' };
  if (s096.state === 'run' || s096.state === 'panic') return { pos: FOB_CELL, label: 'BASE CELL' };
  const n = BR.nearestFor(heli.pos), d96 = s096.state !== 'contained' ? Math.hypot(heli.pos.x - s096.root.position.x, heli.pos.z - s096.root.position.z) : Infinity;
  if (!n && d96 === Infinity) return { pos: FOB, label: 'BASE' };
  return !n || d96 < n.d ? { pos: s096.root.position, label: '096' } : { pos: n.op.lz && n.op.state !== 'contained' ? n.op.lz : n.pos, label: n.op.lz ? `${n.op.id} LZ` : n.op.id };
}
function contain096(enraged) {
  if (s096.state === 'contained') return;
  s096.state = 'contained'; s096.bag.visible = false; mission.stage = 'done'; advance(7);
  if (enraged) {
    s096.root.position.copy(FOB_CELL); s096.root.visible = true; play096('Panik', 0.3); fobDoor.closing = true; mission.flags.enragedContain = true;
    if (audio.ctx) { const t = audio.ctx.currentTime; if (audio.chase) audio.chase.g.gain.setTargetAtTime(0, t, 0.5); if (audio.angered) audio.angered.g.gain.setTargetAtTime(0, t, 0.5); }
    sfx('lever', 1, 0.45); sfx('thunder', 0.5, 2.2);
    radio('IT\'S IN THE CELL! DOOR! DOOR! ...Door is shut. It\'s screaming at the walls. It can\'t get out.', 'OVERWATCH', 'red');
    radio('SCP-096 is contained. Still enraged, but contained. Hell of a flight, HAMMER 2.', 'HAMMER ACTUAL', '', 4);
  } else {
    s096.root.visible = false;
    radio('Subject unloaded. It\'s in the cell, hooded and quiet. SCP-096 is contained.', 'OVERWATCH', 'crew');
  }
  team.forEach((m) => { if (m.alive && m.state !== 'aboard' && m.state !== 'player') m.state = 'aboard'; });
  contained({ id: '096', name: 'SCP-096' });
}
function contained(op) {
  const n = containedCount(); REC.contained++; saveRec();
  if (mission.solo) {
    sfx('switch', 0.6); renderObj(true);
    radio(`${op.name || 'It'} is contained. That's the job, HAMMER. Bring everyone home.`, 'OVERWATCH', 'crew', 5);
    setTimeout(() => endMission(true, `${op.name || 'SCP'} contained`), 8000); return;
  }
  try { localStorage.setItem('scpg-breach', JSON.stringify({ ids: containedIds(), t: Math.round(mission.t), deaths: mission.deaths || 0 })); } catch (e) { /* storage blocked */ }
  sfx('switch', 0.6); renderObj(true);
  if (n >= NTOT) { radio(`All ${NWORD} recontained. Site-64 is secure. Bring everyone home, HAMMER.`, 'OVERWATCH', 'crew', 6); setTimeout(() => endMission(true, 'Site-64 breach contained'), 9000); }
  else radio(`${n} of ${NTOT} contained. ${NTOT - n} still loose.`, 'OVERWATCH', '', 7);
}
// service record: best full-breach time per difficulty, lifetime containments
const REC = (() => { try { return Object.assign({ best: {}, contained: 0, runs: 0, wins: 0, deaths: 0 }, JSON.parse(localStorage.getItem('scpg-record') || '{}')); } catch (e) { return { best: {}, contained: 0, runs: 0, wins: 0, deaths: 0 }; } })();
if (REC.v !== 2) { REC.best = {}; REC.v = 2; }
REC.solo = REC.solo || {};   // best solo time per anomaly (any difficulty, the difficulty is kept with it)   // v2 = the six-anomaly breach; five-anomaly times aren't comparable
const saveRec = () => { try { localStorage.setItem('scpg-record', JSON.stringify(REC)); } catch (e) { /* storage blocked */ } };
function renderRecord() {
  const el = $('#record'); if (!el) return;
  const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const row = (k, n) => { const b = REC.best[k]; return `<tr><td>${n}</td><td>${b ? fmt(b.t) : '—'}</td><td>${b ? b.g : ''}</td></tr>`; };
  const solo = ALL_IDS.filter((id) => REC.solo[id]).map((id) => `${id} ${fmt(REC.solo[id].t)}`).join(' · ');
  el.innerHTML = REC.runs ? `<table><tr><th>BEST BREACH</th><th>TIME</th><th>RATING</th></tr>${row('easy', 'Easy')}${row('normal', 'Normal')}${row('hard', 'Hard')}</table>${solo ? `<div class="tot">Solo bests: ${solo}</div>` : ''}
    <div class="tot">${REC.contained} anomal${REC.contained === 1 ? 'y' : 'ies'} contained · ${REC.wins} of ${REC.runs} operation${REC.runs === 1 ? '' : 's'} completed</div>` : '<div class="tot">No operations on record yet.</div>';
}
renderRecord();
function loadCheckpoint() { try { const c = JSON.parse(localStorage.getItem('scpg-breach') || 'null'); return c && Array.isArray(c.ids) && c.ids.length && c.ids.length < NTOT ? c : null; } catch (e) { return null; } }

// ───────────────────────────── cameras ─────────────────────────────
const camPos = new V3(heli.pos.x, heli.pos.y + 8, heli.pos.z + 30);
let debugCam = null;          // test hook: { p, t, fov } overrides the view
// airframe vibration: the 4-per-rev rotor beat, more with speed and in the cockpit
function shake(k) {
  const t = performance.now() / 1000, spd = heli.vel.length();
  const a = heli.rotorRPM * k * ((heli.landed ? 0.0012 : 0.0022) + Math.min(0.004, spd / 18000) + heli.col * 0.0012);
  camera.rotateX(a * (Math.sin(t * 17.3) * 0.6 + Math.sin(t * 29.1 + 1.3) * 0.4));
  camera.rotateZ(a * 0.7 * (Math.sin(t * 15.1 + 0.7) * 0.5 + Math.sin(t * 33.7) * 0.5));
}
let extraShake = 0;
function updateCamera(dt) {
  heliRoot.position.copy(heli.pos); heliRoot.quaternion.copy(heliQuat());
  heliRoot.updateMatrixWorld(true);
  if (foot.active) {
    const bob = Math.sin(foot.bob) * 0.035 * foot.moving, sway = Math.cos(foot.bob * 0.5) * 0.02 * foot.moving;
    foot.eye = lerp(foot.eye || 1.68, foot.crouch ? 1.08 : 1.68, Math.min(1, dt * 8));
    camera.position.set(foot.pos.x + Math.cos(foot.yaw) * sway, foot.pos.y + foot.eye + bob, foot.pos.z - Math.sin(foot.yaw) * sway);
    camera.rotation.set(foot.pitch + foot.recoil * 0.04, foot.yaw, 0, 'YXZ'); camera.fov = 72;
    if (camera.near !== 0.08) { camera.near = 0.08; camera.far = 26000; }
    viewmodel.visible = true; updateViewmodel(dt);
  } else if (camMode === 'chase') {
    if (!dragging) { camYaw *= Math.pow(0.6, dt); }
    const yaw = heli.yaw + camYaw, dist = 24;
    const want = new V3(heli.pos.x + Math.sin(yaw) * dist * Math.cos(camPitch), heli.pos.y + 4 + Math.sin(camPitch) * dist, heli.pos.z + Math.cos(yaw) * dist * Math.cos(camPitch));
    const gmin = H(want.x, want.z) + 2; if (want.y < gmin) want.y = gmin;
    camPos.lerp(want, 1 - Math.pow(0.002, dt));
    camera.position.copy(camPos); camera.lookAt(heli.pos.x, heli.pos.y + 3, heli.pos.z); camera.fov = 60;
    shake(0.25);
  } else {
    const p = new V3(0, 1.9, -9.6).applyMatrix4(heliRoot.matrixWorld);
    camera.position.copy(p);
    const q = heliQuat().clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-camPitch * 0.6 + 0.07, camYaw, 0, 'YXZ')));
    camera.quaternion.copy(q); camera.fov = 70;
    shake(1);
  }
  camera.updateProjectionMatrix();
  if (!foot.active) { viewmodel.visible = false; if (camera.near !== 0.5) { camera.near = 0.5; camera.far = 60000; } camera.rotation.order = 'XYZ'; }
  if (extraShake > 0.001) { camera.rotateX((Math.random() - 0.5) * 0.05 * extraShake); camera.rotateZ((Math.random() - 0.5) * 0.04 * extraShake); extraShake *= Math.pow(0.15, dt); }
  if (debugCam) { camera.position.copy(debugCam.p); camera.lookAt(debugCam.t); camera.fov = debugCam.fov || 35; camera.updateProjectionMatrix(); }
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

// ───────────────────────────── post: MSAA HDR target → bloom → lens + grade → AgX ─────────────────────────────
const post = (() => {
  if (!POST) return null;
  const size = new THREE.Vector2();
  const mk = (s) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: s, depthBuffer: s > 0 });
  const main = mk(HI ? 4 : 2), b1 = mk(0), b2 = mk(0), b3 = mk(0), b4 = mk(0);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const sm = (u, fs, tm = false) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: tm });
  const bright = sm({ t: { value: null }, th: { value: 2.2 } }, `uniform sampler2D t; uniform float th; varying vec2 vUv;
    void main(){ vec3 c = texture2D(t, vUv).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor = vec4(min(c * smoothstep(th, th * 3.0, l), vec3(40.0)), 1.0); }`);
  const blur = sm({ t: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
    void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * 0.316;
      c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }`);
  const fin = sm({ t: { value: main.texture }, bA: { value: b1.texture }, bB: { value: b4.texture }, time: { value: 0 }, res: { value: new THREE.Vector2() } }, `
    uniform sampler2D t, bA, bB; uniform float time; uniform vec2 res; varying vec2 vUv;
    float hsh(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5; float r2 = dot(d, d);
      vec2 ca = d * r2 * 0.012;
      vec3 c = vec3(texture2D(t, vUv + ca).r, texture2D(t, vUv).g, texture2D(t, vUv - ca).b);
      c += texture2D(bA, vUv).rgb * 0.10 + texture2D(bB, vUv).rgb * 0.08;
      c *= 1.0 - r2 * 0.5;
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      vec3 g = gl_FragColor.rgb; float l = dot(g, vec3(0.2126, 0.7152, 0.0722));
      g = mix(vec3(l), g, 1.06);
      g = mix(g, g * g * (3.0 - 2.0 * g), 0.22);                                   // gentle S-curve
      g *= mix(vec3(0.96, 1.0, 1.05), vec3(1.04, 1.0, 0.95), smoothstep(0.15, 0.75, l));   // cool shadows, warm highlights
      gl_FragColor.rgb = clamp(g, 0.0, 1.0);
      #include <colorspace_fragment>
      gl_FragColor.rgb += (hsh(vUv * res) - 0.5) * 0.018;
    }`, true);
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(qs, qc); };
  function resize() {
    renderer.getDrawingBufferSize(size); main.setSize(size.x, size.y);
    const qx = Math.max(1, size.x >> 2), qy = Math.max(1, size.y >> 2); b1.setSize(qx, qy); b2.setSize(qx, qy);
    b3.setSize(Math.max(1, qx >> 1), Math.max(1, qy >> 1)); b4.setSize(Math.max(1, qx >> 1), Math.max(1, qy >> 1));
    fin.uniforms.res.value.copy(size);
  }
  resize();
  function draw(sc, cam) {
    renderer.setRenderTarget(main); renderer.render(sc, cam);
    bright.uniforms.t.value = main.texture; pass(bright, b1);
    blur.uniforms.t.value = b1.texture; blur.uniforms.d.value.set(1 / b1.width, 0); pass(blur, b2);
    blur.uniforms.t.value = b2.texture; blur.uniforms.d.value.set(0, 1 / b1.height); pass(blur, b1);
    blur.uniforms.t.value = b1.texture; blur.uniforms.d.value.set(2 / b1.width, 0); pass(blur, b3);
    blur.uniforms.t.value = b3.texture; blur.uniforms.d.value.set(0, 2 / b3.height); pass(blur, b4);
    fin.uniforms.time.value = (performance.now() / 1000) % 100;
    pass(fin, null);
  }
  return { draw, resize, bright };
})();
function setPixelRatio(v) { pr = v; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); if (post) post.resize(); }
const perf = { acc: 0, n: 0, t: 0 };
function adaptResolution(raw) {
  if (raw > 0.25 || document.hidden) return;
  perf.acc += raw; perf.n++; perf.t += raw;
  if (perf.t < 2.5) return;
  const avg = perf.acc / perf.n; perf.acc = perf.n = perf.t = 0;
  if (avg > 1 / 45 && pr > 0.65) setPixelRatio(Math.max(0.65, +(pr - 0.15).toFixed(2)));
  else if (avg < 1 / 58 && pr < MAX_PR) setPixelRatio(Math.min(MAX_PR, +(pr + 0.1).toFixed(2)));
}

// ───────────────────────────── frame ─────────────────────────────
let last = performance.now(), fps = 60, info = { fwdSpd: 0, agl: 0 }, prevY = heli.pos.y;
function simulate(dt) {
  if (!running || paused || mission.ended || scare.t >= 0) return;
  crewDecision(dt);
  avert = !!key.KeyG;
  gust.lerp(new V3((vnoise(mission.t * 0.3, 1) - 0.5) * 4, 0, (vnoise(2, mission.t * 0.3) - 0.5) * 4), dt);
  const r = stepHeli(dt); if (r) info = r;
  step096(dt); stepTeam(dt); stepCrewman(dt); stepMission(dt, info);
  // the rule
  const p = camPanel();
  expoMain = avert ? { e: 0, px: 0 } : exposureFrom(camera, innerHeight);
  expoCam = avert || !flir.on || foot.active ? { e: 0, px: 0 } : exposureFrom(flir.cam, p.h);
  if (foot.active) {
    stepFoot(dt);
    foot.faceSeen = expoMain.px > 0; foot.facePx = expoMain.px;
    foot.masked = foot.goggles && foot.gog !== 'fault' && foot.swap <= 0;
    if (foot.masked) expoMain = { e: 0, px: expoMain.px };
  }
  const e = expoMain.e + expoCam.e;
  if (e > 0) exposure = Math.min(100, exposure + Math.min(70, e * 45) * diff().expo * dt); else exposure = Math.max(0, exposure - 16 * dt);
  heli.maxExpo = Math.max(heli.maxExpo, exposure);
  if (exposure > 1 && Math.floor(mission.t * 5) !== Math.floor((mission.t - dt) * 5)) beep(600 + exposure * 8, 0.05, 0.04);
  if (exposure >= 100) trigger096(foot.active ? 'point man, SCRAMBLE was down' : expoCam.e > expoMain.e ? 'camera feed' : 'canopy');
  // strobe blink
  strobe.visible = s096.state !== 'loaded' && s096.state !== 'contained' && (mission.t % 1.1) < 0.09;
  BR.step(dt);
  if (fobDoor && fobDoor.closing && fobDoor.k < 1) { fobDoor.k = Math.min(1, fobDoor.k + dt * 3); fobDoor.m.position.lerpVectors(fobDoor.open.p, fobDoor.shut.p, fobDoor.k); fobDoor.m.rotation.y = lerp(fobDoor.open.r, fobDoor.shut.r, fobDoor.k); }
  if (Math.floor(mission.t * 2) !== Math.floor((mission.t - dt) * 2)) renderObj();
  // dust under the rotor
  dust(dt, info.agl);
  pumpRadio();
}
function frame(now) {
  const raw = (now - last) / 1000; adaptResolution(raw);
  const dt = clamp(raw, 0, 0.05); last = now; fps = lerp(fps, 1 / Math.max(dt, 1e-3), 0.05);
  simulate(dt); render(dt);
  requestAnimationFrame(frame);
}
function render(dt) {
  updateCamera(dt);
  if (scare.t >= 0 && !mission.ended) { stepJumpscare(dt); viewmodel.visible = false; }
  if (rotorPivot) { rotorPivot.rotation.y -= heli.rotorRPM * 27 * dt; rotorPivot.userData.disc.material.opacity = 0.25 + heli.rotorRPM * 0.6; }
  if (tailPivot) tailPivot.rotation.x += heli.rotorRPM * 120 * dt;
  // world animation: wind, rotor wash, lights, level of detail
  uTime.value = performance.now() / 1000 % 1000;
  { const agl = heli.pos.y - H(heli.pos.x, heli.pos.z); uWash.value.set(heli.pos.x, heli.pos.y, heli.pos.z, heli.rotorRPM * (0.35 + heli.col) * (1 - smooth(6, 34, agl))); }
  if (navLights.top) {
    const bt = uTime.value % 1.0; navLights.top.visible = bt < 0.1; navLights.belly.visible = (bt + 0.5) % 1.0 < 0.1;
    navLights.tail.visible = (uTime.value % 1.3) < 0.07 || heli.landed;
  }
  updateTreeLod(camera); updateGrass(camera); updateNearOnly(camera);
  flares.forEach((f, i) => { const k = 0.7 + 0.3 * Math.sin(uTime.value * 23 + i * 5) * Math.sin(uTime.value * 7.3 + i * 2); f.material.opacity = k; f.scale.setScalar(1.7 + 0.6 * k); });
  renderer.shadowMap.needsUpdate = true;
  { const p = camPanel(), w = Math.round(clamp(p.w * pr, 160, flir.full ? 1600 : 900)), h = Math.round(w * 0.75); if (camRT.width !== w) camRT.setSize(w, h); }
  renderer.setRenderTarget(null); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  if (flir.full && running && !avert && !foot.active) {
    for (const gf of grassFields) gf.visible = false;
    renderer.setRenderTarget(camRT); renderer.render(scene, flir.cam); renderer.setRenderTarget(null); renderer.setViewport(0, 0, innerWidth, innerHeight);
    eoMat.uniforms.uTime.value = performance.now() / 1000; renderer.render(eoScene, eoCam);
  } else {
    if (post) post.draw(scene, camera); else renderer.render(scene, camera);
    renderer.setRenderTarget(null); renderer.setViewport(0, 0, innerWidth, innerHeight);
    if (running && flir.on && !avert && !foot.active) {
      for (const gf of grassFields) gf.visible = false;          // the TV camera can't resolve blades; skip them
      if ((eoFrame++ & 1) === 0) { renderer.setRenderTarget(camRT); renderer.render(scene, flir.cam); renderer.setRenderTarget(null); }   // the turret feed runs at half rate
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

// ───────────────────────────── the breach ─────────────────────────────
const capEl = $('#caption'), briefEl = $('#brief');
function showBrief(name, cls, nick, b) {
  if (!briefEl || !b) return;
  briefEl.innerHTML = `<div class="bh"><b>${name}</b><span class="${cls.toLowerCase()}">${cls.toUpperCase()}</span></div><div class="nk">“${nick}”</div><div class="rule">${b.rule}</div><ol>${b.keys.map((k) => `<li>${k}</li>`).join('')}</ol><div class="ft">The left panel tracks each step · E at the helicopter door to back out</div>`;
  briefEl.classList.add('on'); clearTimeout(showBrief.h); showBrief.h = setTimeout(() => briefEl.classList.remove('on'), 9000);
}
function caption(t) { if (!capEl) return; capEl.textContent = t; capEl.classList.add('on'); clearTimeout(caption.h); caption.h = setTimeout(() => capEl.classList.remove('on'), 4200); }
BR = createBreach({
  THREE, V3, scene, camera, H, clamp, lerp, smooth, foot, heli, key, MONO, uTime, glowTex, diff,
  S: { S173, S939, S106, S682, BASIN, FOB, TGT, S2006 },
  models: { g173, g106, g939, g682, gHaz, g096 }, filmAudio,
  canvasTex, noticeTex, drawLogo, decal, milPart, place, fitModel, occluded, bearingOf, makePerson, poseOperator, killVictim,
  radio, sfx, caption, play3d, startJumpscare, crashOut, endMission, contained,
  t: () => mission.t, now: () => performance.now() / 1000, scareT: () => scare.t, ctxTime: () => (audio.ctx ? audio.ctx.currentTime : 0),
  ammoText: () => (foot.reloadT > 0 ? 'RELOAD' : `${foot.ammo}/${foot.mags * 30}`), addShake: (k) => { extraShake = Math.max(extraShake, k); },
});
renderObj(true);

// ───────────────────────────── flow ─────────────────────────────
function setPause(v) { paused = v; $('#pause').classList.toggle('hidden', !v); if (audio.ctx) v ? ctxSuspend() : ctxResume(); }
$('#resume').onclick = () => setPause(false);
$('#restart2').onclick = () => { const u = new URL(location.href); u.searchParams.delete('autostart'); if (loadCheckpoint()) u.searchParams.set('resume', '1'); location.href = u.toString(); };
async function start(opts = {}) {
  $('#title').classList.add('hidden'); $('#obj').classList.remove('hidden');
  if (opts.resume) { const c = loadCheckpoint(); if (c) { BR.restore(c.ids.filter((i) => i !== '096')); if (c.ids.includes('096')) { s096.state = 'contained'; s096.root.visible = false; mission.stage = 'done'; mission.objIdx = 7; } mission.deaths = c.deaths || 0; mission.resumed = c.ids.length; mission.t = c.t || 0; } }
  else if (opts.solo && ALL_IDS.includes(opts.solo)) setupSolo(opts.solo);
  else { try { localStorage.removeItem('scpg-breach'); } catch (e) { /* storage blocked */ } }
  await startAudio(!!opts.mute);
  running = true; mission.diffUsed = SND.diff; renderObj(true);
  if (mission.solo) soloRadio(mission.solo);
  else if (mission.resumed) radio(`HAMMER 2, Overwatch. Picking up where we left off: ${mission.resumed} of ${NTOT} contained. Cleared off the pad.`, 'OVERWATCH');
  else {
    radio('HAMMER 2, Overwatch. Site-64 has breached. Six anomalies are loose in the Kettle Range. Six Nu-7 aboard. You are cleared off the pad.', 'OVERWATCH');
    radio('Every one of them on your map. Any order you like. Land at the base any time for fuel.', 'OVERWATCH', '', 5);
  }
  if (!mission.solo) radio('Collective up (Shift) to lift. H gives you hover hold, V holds your height.', 'CREW CHIEF', 'crew', 9);
  if (activeIds().includes('096')) radio('And remember the 096 rule. Nobody looks at its face. Not with your eyes, not on the camera.', 'HAMMER ACTUAL', '', 13);
  if (audio.ctx) setTimeout(() => sfx('thunder', 0.25), 15000);
}
$('#go').onclick = () => start();
// ── solo missions: one anomaly, the rest stay in their cells. You start in the air on the way in. ──
function setupSolo(id) {
  mission.solo = id; BR.setSolo(id);
  if (id !== '096') { s096.state = 'contained'; s096.root.visible = false; mission.stage = 'done'; mission.objIdx = 7; }
  const goal = id === '096' ? TGT : id === '682' ? BR.entities.lizard.position : BR.byId[id].lz;
  // come in from the base side, about 1.4 km out, high enough to clear the trees, nose on the target
  const dx = FOB.x - goal.x, dz = FOB.z - goal.z, d = Math.hypot(dx, dz) || 1, r = Math.min(1400, d - 50);
  let x = goal.x + dx / d * r, z = goal.z + dz / d * r; if (id === '096') { x = TGT.x + 30; z = TGT.z + 1500; }
  const agl = 110; heli.pos.set(x, H(x, z) + agl, z); heli.vel.set(0, 0, 0); heli.landed = false; heli.landedTime = 0; heli.liftedSinceFoot = true;
  heli.yaw = Math.atan2(-(goal.x - x), -(goal.z - z)); heli.pitch = 0; heli.roll = 0; heli.col = 0.55; heli.altHold = agl; heli.hover = true; heli.rotorRPM = 1;
  if (id === '096') mission.stage = 'transit';
}
function soloRadio(id) {
  const lines = {
    '096': ['HAMMER 2, Overwatch. Solo tasking: SCP-096, at the wreck dead ahead. Hover and height hold are on. Your controls.', 'Find which way its face points before you get close, then land behind it.'],
    '173': ['HAMMER 2, Overwatch. Solo tasking: SCP-173 in the Site-64 yard ahead. Hold is on. Your controls.', 'Land on the pad with the orange smoke. Then nobody takes their eyes off it.'],
    '939': ['HAMMER 2, Overwatch. Solo tasking: SCP-939 at the pump station ahead. Hold is on. Your controls.', 'The pad by the orange smoke is tight. Once you\'re on foot, keep it quiet.'],
    '106': ['HAMMER 2, Overwatch. Solo tasking: SCP-106 at Annex C ahead. Hold is on. Your controls.', 'Land at the orange smoke. The chamber is set up; you power it and lure it in.'],
    '682': ['HAMMER 2, Overwatch. Solo tasking: SCP-682. Its lair is ahead in the hills. Hold is on. Your controls.', 'Wake it, keep it chasing you between 100 and 450 feet, and lead it to the acid tank. Stay high.'],
    '2006': ['HAMMER 2, Overwatch. Solo tasking: SCP-2006 at the old drive-in ahead. Hold is on. Your controls.', 'Land at the orange smoke. When it shows itself, be scared. Really scared.'],
  }[id];
  radio(lines[0], 'OVERWATCH'); radio(lines[1], 'HAMMER ACTUAL', '', 5);
  radio('Height hold (V) is keeping us up. Shift and Ctrl move it; take it to zero to land.', 'CREW CHIEF', 'crew', 10);
}
// the title-screen dossier: click a card for a solo mission against that one
document.querySelectorAll('.ent[data-solo]').forEach((el) => {
  const id = el.dataset.solo, b = REC.solo[id], fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const go = document.createElement('div'); go.className = 'go'; go.innerHTML = `▶ SOLO MISSION${b ? `<span>BEST ${fmt(b.t)}</span>` : ''}`; el.appendChild(go);
  el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `Solo mission: SCP-${id}`);
  const play = () => { if ($('#go').disabled) { loadEl.textContent = 'Still loading. One moment…'; return; } start({ solo: id }); };
  el.onclick = play; el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play(); } };
});
{ const cp = loadCheckpoint(), b = $('#resume0'); if (b && cp) { b.classList.remove('hidden'); b.querySelector('span').textContent = `${cp.ids.length}/${NTOT} contained`; b.onclick = () => start({ resume: true }); } }
{ const gs = $('#gfx'); if (gs) { gs.value = GFX; gs.onchange = () => { try { localStorage.setItem('hd-gfx', gs.value); } catch (e) { /* storage blocked */ } const u = new URL(location.href); u.searchParams.set('q', gs.value); location.href = u.toString(); }; } }
$('#go').disabled = false; $('#go').textContent = loadCheckpoint() ? 'NEW OPERATION' : 'BEGIN OPERATION'; if (loadCheckpoint()) $('#go').classList.add('ghost'); loadEl.textContent = 'Ready. Headphones recommended.';

function grade() {
  if (!mission.flags.success) return '—';
  let sc = 100 - heli.maxExpo * 0.3 - (mission.deaths || 0) * 6 - (mission.flags.enragedContain ? 15 : 0) - (mission.inWedge ? 8 : 0) - Math.max(0, mission.t - (mission.solo ? 420 : 1500)) / (mission.solo ? 20 : 60);
  return sc > 90 ? 'A' : sc > 76 ? 'B' : sc > 58 ? 'C' : 'D';
}
function endMission(ok, why) {
  if (mission.ended) return; mission.ended = true; mission.flags.success = ok; running = true;
  REC.runs++; if (ok) REC.wins++; else if (mission.flags.caught || heli.crashed) REC.deaths++;
  if (ok && mission.solo && !mission.diffMixed) { const b = REC.solo[mission.solo]; if (!b || mission.t < b.t) { REC.solo[mission.solo] = { t: Math.round(mission.t), g: grade(), d: SND.diff || 'normal' }; mission.flags.record = true; } }
  else if (ok && !mission.diffMixed && !mission.resumed) { const k = SND.diff || 'normal', b = REC.best[k]; if (!b || mission.t < b.t) { REC.best[k] = { t: Math.round(mission.t), g: grade() }; mission.flags.record = true; } }
  saveRec();
  if (ok) { try { localStorage.removeItem('scpg-breach'); } catch (e) { /* storage blocked */ } }
  const mm = Math.floor(mission.t / 60), ss = String(Math.floor(mission.t % 60)).padStart(2, '0');
  const ids = containedIds(), n = ids.length;
  const rows = [...[['096', 'SCP-096', 'Euclid', s096.state === 'contained' ? (mission.flags.enragedContain ? 'Contained (baited into the base cell while enraged)' : 'Contained, hooded') : ['panic', 'run'].includes(s096.state) ? 'Enraged, loose' : 'Loose'],
    ...BR.ops.map((o) => [o.id, o.name, o.cls, o.state === 'contained' ? 'Contained' : 'Loose'])]].filter((r) => activeIds().includes(r[0]));
  const soloName = mission.solo && rows[0] ? rows[0][1] : '';
  const lines = mission.solo ? (ok ? `${soloName} was recontained by MTF Nu-7 “Hammer Down” in ${mm}:${ss}. ${mission.deaths ? `${mission.deaths} personnel were lost.` : 'No personnel were lost.'}` : `The operation ended at T+${mm}:${ss}: ${why}. ${soloName} is still loose.`)
    : ok
    ? `All ${NWORD} anomalies that escaped Site-64 were recontained by MTF Nu-7 “Hammer Down” in ${mm} minute${mm === 1 ? '' : 's'}. ${mission.deaths ? `${mission.deaths} personnel were lost.` : 'No personnel were lost.'} Site-64 is secure.`
    : `The operation ended at T+${mm}:${ss}: ${why}. ${n} of ${tot()} anomalies had been recontained.${n && n < tot() ? ' Their containment holds; you can resume from this checkpoint.' : ''} <span class="bar">████████ ███████</span>.`;
  const cp = !ok && !mission.solo && loadCheckpoint();
  const TIPS = [[/2006/, 'Every time SCP-2006 shows itself, turn to face it and hold F. Never shoot it, and never leave it waiting.'],
    [/173/, 'Blink (Space) while the crate team is far from it. Never let your eyes run out while they are close.'],
    [/939/, 'Crouch (C) anywhere within 80 m of it, and never run or shoot. If it hunts you, get back beside the rotor.'],
    [/106/, 'Keep moving between holds, and put ten rounds into it when it gets close: it goes under for twelve seconds.'],
    [/682.*(tail|reared)/i, 'Stay above about 100 ft while it follows you. It can only reach a low aircraft.'],
    [/overran/, 'Get SCP-682 chasing you early: fly within 500 m of it, below 450 ft, then lead it to the acid tank.'],
    [/Hammer-1/, 'When SCRAMBLE faults, hold G until it reboots. And never shoot it.'],
    [/096.*aircraft/, 'If SCP-096 sees you, climb above 150 ft at once, then hover over the open cell at the base.'],
    [/Rotor strike|trees|hillside/i, 'Height hold (V) keeps you off the ground and the trees. Land on the marked pads.'],
    [/hard|Rolled|Slope/i, 'Come down slowly: under 4 m/s vertical, level, on flat ground.'],
    [/fuel/i, 'Land on the base pad any time to refuel.']];
  const tip = !ok && (TIPS.find(([re]) => re.test(why)) || [])[1];
  $('#endDoc').innerHTML = `
    <div class="hdr"><svg width="40" height="40" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="#16140f" stroke-width="7"/><circle cx="50" cy="50" r="17" fill="none" stroke="#16140f" stroke-width="7"/></svg>
    <div><div class="t">SCP FOUNDATION · INCIDENT REPORT 64-B</div><div class="s">SITE-64 CONTAINMENT BREACH · MTF NU-7 “HAMMER DOWN”</div></div></div>
    <div class="res" style="color:${ok ? '#1d5b2a' : '#a32018'}">${ok ? (mission.solo ? `${soloName} CONTAINED` : 'BREACH CONTAINED') : 'OPERATION FAILED'}${mission.flags.record ? ' <span class="rec">NEW BEST TIME</span>' : ''}</div>
    <p>${lines}</p>
    ${tip ? `<div class="tip"><b>NEXT TIME</b> ${tip}</div>` : ''}
    <table class="ents">${rows.map(([id, nm, cl, st]) => `<tr class="${st.startsWith('Contained') ? 'ok' : 'no'}"><td>${nm}</td><td>${cl}</td><td>${st}</td></tr>`).join('')}</table>
    <table>
      <tr><td>Outcome</td><td>${why}</td></tr>
      <tr><td>Mission time</td><td>${mm}:${ss}</td></tr>
      <tr><td>Mission</td><td>${mission.solo ? `Solo · ${soloName}` : 'Full breach'}</td></tr>
      <tr><td>Contained</td><td>${n} of ${tot()}</td></tr>
      <tr><td>Casualties</td><td>${mission.deaths ? mission.deaths + ' killed' : 'none'}</td></tr>
      <tr><td>Peak face exposure (096)</td><td>${Math.round(heli.maxExpo)}%</td></tr>
      <tr><td>Difficulty</td><td>${({ easy: 'Easy', normal: 'Normal', hard: 'Hard' })[SND.diff] || 'Normal'}${mission.diffMixed ? ' (changed mid-operation)' : ''}</td></tr>
      <tr><td>Crew rating</td><td>${grade()}</td></tr>
    </table>
    <div class="btns">${cp ? `<button class="btn" id="endResume">RESUME · ${cp.ids.length}/${NTOT} KEPT</button>` : ''}${mission.solo ? `<button class="btn" id="endSolo">${ok ? 'FLY IT AGAIN' : 'TRY AGAIN'}</button>` : ''}<button class="btn ghost" id="endNew">${mission.solo ? 'BACK TO TITLE' : ok ? 'FLY AGAIN' : 'NEW OPERATION'}</button></div>`;
  setTimeout(() => {
    $('#end').classList.remove('hidden'); if (audio.ctx) ctxSuspend();
    const r = $('#endResume'); if (r) r.onclick = () => { const u = new URL(location.href); u.searchParams.set('resume', '1'); u.searchParams.delete('autostart'); location.href = u.toString(); };
    const sb = $('#endSolo'); if (sb) sb.onclick = () => { const u = new URL(location.href); u.searchParams.set('solo', mission.solo); u.searchParams.set('autostart', ''); u.searchParams.delete('resume'); location.href = u.toString(); };
    $('#endNew').onclick = () => { if (!mission.solo) { try { localStorage.removeItem('scpg-breach'); } catch (e) { /* storage blocked */ } } const u = new URL(location.href); u.searchParams.delete('resume'); u.searchParams.delete('solo'); u.searchParams.delete('autostart'); location.href = u.toString(); };
  }, ok ? 1500 : 400);
}

// ───────────────────────────── test hooks ─────────────────────────────
window.__game = {
  start, heli, s096, mission, flir, team, key, TGT, FOB, STROBE, H, camera, SKY, SUN_DIR, renderer, scene, trees, GFX, get pr() { return pr; },
  get exposure() { return exposure; }, get expo() { return { main: expoMain, cam: expoCam }; },
  step(sec = 1, dt = 1 / 30) { const n = Math.round(sec / dt); for (let i = 0; i < n; i++) simulate(dt); render(dt); return this.snap(); },
  snap() { return { stage: mission.stage, obj: mission.objIdx, t: +mission.t.toFixed(1), pos: heli.pos.toArray().map((v) => +v.toFixed(1)), agl: +(heli.pos.y - H(heli.pos.x, heli.pos.z)).toFixed(1), col: +heli.col.toFixed(2), landed: heli.landed, crashed: heli.crashed, s096: s096.state, face: Math.round(faceBearing()), exposure: +exposure.toFixed(1), ended: mission.ended, bag: +mission.bag.toFixed(2), board: +mission.board.toFixed(2), fuel: Math.round(heli.fuel) }; },
  BR, startFootOp: (id) => startFoot(BR.byId[id]), exitFoot, contain096, containedIds, renderObj, SND, applySound, loadCheckpoint, FOB_CELL,
  set debugCam(v) { debugCam = v; }, crew, victims, rotorClearance, crownRadiusAt, play096, renderScream, renderMusic, audio, foot, startFoot, fireM4, scare, startJumpscare, holdHeight(on) { heli.altHold = on ? Math.max(3, heli.pos.y - H(heli.pos.x, heli.pos.z)) : null; },
  faceHidden, exposureFrom, updHeadPos, faceVec, occluded,
  trigger: trigger096, setFace(b) { s096.yaw = s096.yawTo = yawForBearing(b); s096.root.rotation.y = s096.yaw; },
};
requestAnimationFrame(frame);
if (QS.has('autostart')) start({ mute: QS.has('mute'), resume: QS.has('resume'), solo: QS.get('solo') });
else if (QS.has('resume') && loadCheckpoint()) { const b = $('#resume0'); if (b) b.classList.add('pulse'); }
