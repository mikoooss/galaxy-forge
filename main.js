import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import GUI from 'lil-gui';

/* ------------------------------------------------------------------ */
/*  Parameters, presets and shareable links                            */
/* ------------------------------------------------------------------ */

const DEFAULTS = {
  count: 150000,
  radius: 7,
  branches: 3,
  spin: 1.1,
  randomness: 0.32,
  randomnessPower: 3,
  thickness: 0.35,
  insideColor: '#ff9a4d',
  outsideColor: '#4a5dff',
  size: 1.0,
  speed: 0.22,
  mouseForce: 1.0,
  bloom: 1.05,
  autoRotate: true,
};

const PRESETS = {
  'Classic Spiral': {},
  'Barred Ember': { branches: 2, spin: 0.7, insideColor: '#ffd27a', outsideColor: '#ff3d6e', randomness: 0.25, thickness: 0.2 },
  'Frozen Halo': { branches: 6, spin: 2.2, insideColor: '#e8fbff', outsideColor: '#1fb5ff', randomness: 0.45, size: 0.8 },
  'Toxic Bloom': { branches: 3, spin: -1.6, insideColor: '#f6ff7a', outsideColor: '#18d18a', randomnessPower: 2.2, bloom: 1.4 },
  'Violet Storm': { branches: 5, spin: 3.4, insideColor: '#ffb3f5', outsideColor: '#6a1bff', randomness: 0.6, randomnessPower: 2 },
  'Quiet Ghost': { branches: 8, spin: 0.4, insideColor: '#ffffff', outsideColor: '#30304a', randomness: 0.2, bloom: 0.6 },
};

const SHARE_KEYS = Object.keys(DEFAULTS);
const params = { ...DEFAULTS, ...readHash() };

function readHash() {
  try {
    if (!location.hash.startsWith('#g=')) return {};
    const data = JSON.parse(atob(decodeURIComponent(location.hash.slice(3))));
    const clean = {};
    for (const k of SHARE_KEYS) {
      if (!(k in data) || typeof data[k] !== typeof DEFAULTS[k]) continue;
      if (typeof data[k] === 'string' && !/^#[0-9a-f]{6}$/i.test(data[k])) continue;
      clean[k] = data[k];
    }
    if (clean.count) clean.count = Math.min(Math.max(clean.count, 5000), 400000);
    return clean;
  } catch {
    return {};
  }
}

function shareUrl() {
  const data = {};
  for (const k of SHARE_KEYS) data[k] = params[k];
  return `${location.origin}${location.pathname}#g=${encodeURIComponent(btoa(JSON.stringify(data)))}`;
}

/* ------------------------------------------------------------------ */
/*  Renderer, camera, post-processing                                  */
/* ------------------------------------------------------------------ */

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const pixelRatio = Math.min(window.devicePixelRatio, 2);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x05040a, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 7.5, 11);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.minDistance = 2.5;
controls.maxDistance = 40;
controls.autoRotate = params.autoRotate;
controls.autoRotateSpeed = 0.35;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), params.bloom, 0.5, 0.2);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

/* ------------------------------------------------------------------ */
/*  Galaxy shader                                                      */
/* ------------------------------------------------------------------ */

const uniforms = {
  uTime: { value: 0 },
  uSize: { value: params.size * 22 * pixelRatio },
  uSpeed: { value: params.speed },
  uMouse: { value: new THREE.Vector3(999, 0, 999) },
  uForce: { value: params.mouseForce },
  uWaveOrigin: { value: new THREE.Vector3() },
  uWaveStart: { value: -100 },
};

const galaxyMaterial = new THREE.ShaderMaterial({
  uniforms,
  vertexColors: true,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uSize;
    uniform float uSpeed;
    uniform vec3  uMouse;
    uniform float uForce;
    uniform vec3  uWaveOrigin;
    uniform float uWaveStart;

    attribute float aScale;
    attribute float aRandom;

    varying vec3  vColor;
    varying float vGlow;

    void main() {
      vec3 p = position;

      // Differential rotation: inner stars orbit faster than outer ones.
      float r = length(p.xz);
      float angle = atan(p.z, p.x) + uTime * uSpeed / (r * 0.35 + 0.35);
      p.x = cos(angle) * r;
      p.z = sin(angle) * r;

      // Cursor gravity well: stars are flung away from the pointer.
      vec3 toStar = p - uMouse;
      float dist = length(toStar.xz);
      float push = uForce * smoothstep(1.8, 0.0, dist);
      p.xz += normalize(toStar.xz + 1e-4) * push * 0.9;
      p.y  += push * (aRandom - 0.5) * 1.6;

      // Click shockwave: an expanding ring that lifts and lights stars.
      float t = uTime - uWaveStart;
      float d = length(p.xz - uWaveOrigin.xz);
      float ring = exp(-pow((d - t * 5.0) * 1.6, 2.0)) * exp(-t * 0.7);
      p.y += ring * (0.6 + aRandom * 0.8);

      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = uSize * aScale * (1.0 + ring * 0.7) / -mv.z;

      float twinkle = 0.75 + 0.25 * sin(uTime * (1.5 + aRandom * 3.0) + aRandom * 60.0);
      vColor = color * twinkle + vec3(ring * 0.3) + vec3(push * 0.15);
      vGlow = 1.0 + ring * 0.4;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3  vColor;
    varying float vGlow;

    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = pow(1.0 - smoothstep(0.0, 0.5, d), 2.6);
      if (a < 0.01) discard;
      gl_FragColor = vec4(vColor * vGlow, a * 0.8);
    }
  `,
});

let galaxy = null;

function buildGalaxy() {
  if (galaxy) {
    galaxy.geometry.dispose();
    scene.remove(galaxy);
  }

  const { count, radius, branches, spin, randomness, randomnessPower, thickness } = params;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const randoms = new Float32Array(count);

  const inside = new THREE.Color(params.insideColor);
  const outside = new THREE.Color(params.outsideColor);
  const mixed = new THREE.Color();
  const jitter = () => Math.pow(Math.random(), randomnessPower) * (Math.random() < 0.5 ? 1 : -1);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;

    // ~14% of stars form a round, dense central bulge, like real spirals.
    if (Math.random() < 0.14) {
      const g = Math.abs((Math.random() + Math.random() + Math.random() - 1.5) / 1.5);
      const v = new THREE.Vector3().randomDirection().multiplyScalar(g * radius * 0.16);
      positions[i3] = v.x;
      positions[i3 + 1] = v.y * 0.6;
      positions[i3 + 2] = v.z;
      mixed.copy(inside).lerp(new THREE.Color('#fff4e0'), 0.35);
      colors[i3] = mixed.r;
      colors[i3 + 1] = mixed.g;
      colors[i3 + 2] = mixed.b;
      scales[i] = 0.3 + Math.random() * 0.6;
      randoms[i] = Math.random();
      continue;
    }

    const r = Math.pow(Math.random(), 1.4) * radius;
    const branchAngle = ((i % branches) / branches) * Math.PI * 2;
    const spinAngle = r * spin;
    const spread = randomness * (r * 0.6 + 0.6);

    positions[i3]     = Math.cos(branchAngle + spinAngle) * r + jitter() * spread;
    positions[i3 + 1] = jitter() * spread * thickness * (1.4 - r / radius);
    positions[i3 + 2] = Math.sin(branchAngle + spinAngle) * r + jitter() * spread;

    mixed.copy(inside).lerp(outside, Math.min(r / radius, 1));
    // A few hot blue-white giants scattered through the arms.
    if (Math.random() < 0.015) mixed.lerp(new THREE.Color('#ffffff'), 0.7);
    colors[i3] = mixed.r;
    colors[i3 + 1] = mixed.g;
    colors[i3 + 2] = mixed.b;

    scales[i] = Math.random() < 0.02 ? 2.5 + Math.random() * 2 : 0.4 + Math.random() * 0.8;
    randoms[i] = Math.random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geometry.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 1));

  galaxy = new THREE.Points(geometry, galaxyMaterial);
  galaxy.frustumCulled = false;
  scene.add(galaxy);

  document.getElementById('star-count').textContent = count.toLocaleString('en-US');
}

/* Distant background stars on a big sphere */
function buildSky() {
  const n = 5000;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(60 + Math.random() * 60);
    pos.set([v.x, v.y, v.z], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ size: 0.25, color: 0x9a94c8, transparent: true, opacity: 0.7, depthWrite: false });
  scene.add(new THREE.Points(g, m));
}

buildSky();
buildGalaxy();

/* ------------------------------------------------------------------ */
/*  Interaction                                                        */
/* ------------------------------------------------------------------ */

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const mouseTarget = new THREE.Vector3(999, 0, 999);
const hit = new THREE.Vector3();
let downAt = null;

function pointerToPlane(e) {
  pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  return raycaster.ray.intersectPlane(plane, hit);
}

canvas.addEventListener('pointermove', (e) => {
  if (pointerToPlane(e)) mouseTarget.copy(hit);
  else mouseTarget.set(999, 0, 999);
  hideHint();
});
canvas.addEventListener('pointerleave', () => mouseTarget.set(999, 0, 999));
canvas.addEventListener('pointerdown', (e) => (downAt = { x: e.clientX, y: e.clientY }));
canvas.addEventListener('pointerup', (e) => {
  // Only a click (not an orbit drag) fires a shockwave.
  if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) return;
  if (pointerToPlane(e)) {
    uniforms.uWaveOrigin.value.copy(hit);
    uniforms.uWaveStart.value = uniforms.uTime.value;
  }
});

const hint = document.querySelector('.hint');
let hintTimer = setTimeout(hideHint, 9000);
function hideHint() {
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => hint.classList.add('gone'), 3000);
}

const toastEl = document.getElementById('toast');
let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2000);
}

/* ------------------------------------------------------------------ */
/*  GUI                                                                */
/* ------------------------------------------------------------------ */

const gui = new GUI({ title: 'Forge' });
if (window.innerWidth < 700) gui.close();

const presetState = { preset: 'Classic Spiral' };
gui.add(presetState, 'preset', Object.keys(PRESETS)).name('Preset').onChange((name) => applyPreset(PRESETS[name]));

const shape = gui.addFolder('Shape');
shape.add(params, 'count', 10000, 400000, 1000).name('Stars').onFinishChange(rebuild);
shape.add(params, 'radius', 2, 14, 0.1).name('Radius').onFinishChange(rebuild);
shape.add(params, 'branches', 1, 10, 1).name('Arms').onFinishChange(rebuild);
shape.add(params, 'spin', -5, 5, 0.01).name('Spin').onFinishChange(rebuild);
shape.add(params, 'randomness', 0, 1.5, 0.01).name('Scatter').onFinishChange(rebuild);
shape.add(params, 'randomnessPower', 1, 8, 0.1).name('Scatter falloff').onFinishChange(rebuild);
shape.add(params, 'thickness', 0, 1.5, 0.01).name('Thickness').onFinishChange(rebuild);

const look = gui.addFolder('Look');
look.addColor(params, 'insideColor').name('Core').onFinishChange(rebuild);
look.addColor(params, 'outsideColor').name('Rim').onFinishChange(rebuild);
look.add(params, 'size', 0.2, 3, 0.01).name('Star size').onChange(syncUniforms);
look.add(params, 'bloom', 0, 3, 0.01).name('Glow').onChange(syncUniforms);

const motion = gui.addFolder('Motion');
motion.add(params, 'speed', -1, 1, 0.01).name('Orbit speed').onChange(syncUniforms);
motion.add(params, 'mouseForce', 0, 3, 0.01).name('Cursor force').onChange(syncUniforms);
motion.add(params, 'autoRotate').name('Auto camera').onChange(syncUniforms);

function syncUniforms() {
  uniforms.uSize.value = params.size * 22 * pixelRatio;
  uniforms.uSpeed.value = params.speed;
  uniforms.uForce.value = params.mouseForce;
  bloomPass.strength = params.bloom;
  controls.autoRotate = params.autoRotate;
}

function rebuild() {
  buildGalaxy();
  history.replaceState(null, '', ' ');
}

function applyPreset(preset) {
  Object.assign(params, DEFAULTS, preset);
  gui.controllersRecursive().forEach((c) => c.updateDisplay());
  syncUniforms();
  rebuild();
}

function randomGalaxy() {
  const hsl = (h, s, l) => '#' + new THREE.Color().setHSL(h, s, l).getHexString();
  const h = Math.random();
  Object.assign(params, {
    branches: 2 + Math.floor(Math.random() * 6),
    spin: (Math.random() * 4 + 0.3) * (Math.random() < 0.5 ? -1 : 1),
    randomness: 0.15 + Math.random() * 0.55,
    randomnessPower: 1.8 + Math.random() * 2.5,
    thickness: 0.1 + Math.random() * 0.6,
    insideColor: hsl(h, 0.85, 0.62),
    outsideColor: hsl((h + 0.35 + Math.random() * 0.3) % 1, 0.85, 0.5),
  });
  gui.controllersRecursive().forEach((c) => c.updateDisplay());
  rebuild();
  // Fire a shockwave from the core for a nice "birth" effect.
  uniforms.uWaveOrigin.value.set(0, 0, 0);
  uniforms.uWaveStart.value = uniforms.uTime.value;
}

document.getElementById('btn-random').addEventListener('click', randomGalaxy);

document.getElementById('btn-share').addEventListener('click', async () => {
  const url = shareUrl();
  history.replaceState(null, '', url);
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copied — send your galaxy to a friend');
  } catch {
    toast('Link is in the address bar');
  }
});

let wantShot = false;
document.getElementById('btn-shot').addEventListener('click', () => (wantShot = true));

window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.key === 'r' || e.key === 'R') randomGalaxy();
  if (e.key === 's' || e.key === 'S') wantShot = true;
});

function saveScreenshot() {
  const a = document.createElement('a');
  a.download = `galaxy-forge-${Date.now()}.png`;
  a.href = renderer.domElement.toDataURL('image/png');
  a.click();
  toast('Screenshot saved');
}

/* ------------------------------------------------------------------ */
/*  Loop                                                               */
/* ------------------------------------------------------------------ */

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function tick() {
  uniforms.uTime.value = clock.getElapsedTime();
  uniforms.uMouse.value.lerp(mouseTarget, mouseTarget.x > 500 ? 1 : 0.12);
  controls.update();
  composer.render();
  // Read the canvas right after rendering, in the same frame, so the PNG is not blank.
  if (wantShot) {
    wantShot = false;
    saveScreenshot();
  }
  requestAnimationFrame(tick);
}

tick();
