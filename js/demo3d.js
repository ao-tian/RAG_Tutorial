import * as THREE from "three";
import { OrbitControls } from "https://cdn.jsdelivr.net/npm/three@0.162.0/examples/jsm/controls/OrbitControls.js";

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function init() {
  const mount = document.getElementById("viz3dMount");
  if (!mount) return;

  const H = 240;
  const W = Math.max(280, mount.clientWidth || 400);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);

  const camera = new THREE.PerspectiveCamera(48, W / H, 0.08, 50);
  camera.position.set(2.35, 1.55, 2.35);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
  } catch {
    mount.textContent = "WebGL unavailable in this browser.";
    return;
  }
  renderer.setSize(W, H);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  mount.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 1.2;
  controls.maxDistance = 6;

  const rand = mulberry32(316);
  const n = 140;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const t = i % 3;
    const u = rand() * Math.PI * 2;
    const v = rand();
    const r = 0.35 + v * 1.15;
    pos[i * 3] = r * Math.cos(u) * (0.7 + rand() * 0.5);
    pos[i * 3 + 1] = (rand() - 0.5) * 1.35;
    pos[i * 3 + 2] = r * Math.sin(u) * (0.7 + rand() * 0.5);
    if (t === 0) {
      col[i * 3] = 0.35;
      col[i * 3 + 1] = 0.78;
      col[i * 3 + 2] = 0.98;
    } else if (t === 1) {
      col[i * 3] = 0.72;
      col[i * 3 + 1] = 0.55;
      col[i * 3 + 2] = 0.98;
    } else {
      col[i * 3] = 0.28;
      col[i * 3 + 1] = 0.9;
      col[i * 3 + 2] = 0.62;
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geom.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.07,
    vertexColors: true,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.92,
  });
  const points = new THREE.Points(geom, mat);
  scene.add(points);

  const grid = new THREE.GridHelper(3.2, 10, 0x475569, 0x1e293b);
  grid.position.y = -0.95;
  scene.add(grid);

  scene.add(new THREE.AmbientLight(0x64748b, 0.85));
  const sun = new THREE.DirectionalLight(0xffffff, 0.35);
  sun.position.set(2, 4, 1);
  scene.add(sun);

  function tick() {
    requestAnimationFrame(tick);
    points.rotation.y += 0.0018;
    controls.update();
    renderer.render(scene, camera);
  }
  tick();

  const ro = new ResizeObserver(() => {
    const w = Math.max(280, mount.clientWidth);
    camera.aspect = w / H;
    camera.updateProjectionMatrix();
    renderer.setSize(w, H);
  });
  ro.observe(mount);
}

init();
