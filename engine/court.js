// 3D arena for Last Night Hoops: wood court, hoop, crowd, lights, faceless players.
// Units are feet. Hoop at (0, 10, 5.25); half court runs z = 0 (baseline) to z = 47 (midcourt), x = -25..25.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { makeRig, POSE, mix, running, apply, handPos, alive } from './players.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const HR = (i, k = 0) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
let seed = 12345; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export const SPOTS = { // feet from the hoop: [x, distance toward midcourt]
  'left-corner': [-22, 3], 'right-corner': [22, 3], 'left-wing': [-17, 18], 'right-wing': [17, 18], 'top': [0, 25.5], 'deep': [0, 32], 'halfcourt': [0, 41],
  'paint': [0, 4], 'left-block': [-6, 2], 'right-block': [6, 2], 'left-elbow': [-8, 14], 'right-elbow': [8, 14], 'ft-line': [0, 14],
  'left-baseline': [-13, 3], 'right-baseline': [13, 3], 'left-midrange': [-13, 11], 'right-midrange': [13, 11] };

export function makeArena(W, H, TEAMS, badgeCanvas) {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07070a); scene.fog = new THREE.Fog(0x07070a, 45, 120);
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
  const camera = new THREE.PerspectiveCamera(42, W / H, 0.5, 600);
  const composer = new EffectComposer(renderer); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.35, 0.45, 1.05)); composer.addPass(new OutputPass());

  // lights: overhead rig + key spot
  scene.add(new THREE.HemisphereLight(0x9aa4c0, 0x2a1d12, 0.55));
  const key = new THREE.SpotLight(0xfff2e0, 2600, 220, 0.62, 0.55, 1.6); key.position.set(0, 90, 30); key.target.position.set(0, 0, 18); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; scene.add(key, key.target);
  for (const [x, z] of [[-30, 5], [30, 5], [-30, 40], [30, 40]]) { const l = new THREE.SpotLight(0xffeedd, 900, 200, 0.5, 0.7, 1.6); l.position.set(x, 80, z); l.target.position.set(x * 0.2, 0, z * 0.6 + 6); scene.add(l, l.target); }
  const spot = new THREE.SpotLight(0xffffff, 0, 120, 0.16, 0.45, 1.2); spot.position.set(0, 70, 47); spot.target.position.set(0, 0, 47); spot.castShadow = true; scene.add(spot, spot.target);

  // ---- court floor texture: maple planks + paint + lines ----
  let floorFor = null; const floorCache = {};
  function floorTexture(home) {
    if (floorCache[home]) return floorCache[home];
    const T = TEAMS[home] || { c: '#444', c2: '#999' }; const PX = 24, FW = 50 + 12, FL = 94 + 12; // feet incl. apron
    const c = document.createElement('canvas'); c.width = FW * PX; c.height = FL * PX; const g = c.getContext('2d');
    // wood
    for (let x = 0; x < c.width; x += 12) { const k = 0.85 + rnd() * 0.25; g.fillStyle = `rgb(${200 * k | 0},${148 * k | 0},${92 * k | 0})`; g.fillRect(x, 0, 12, c.height);
      for (let y = 0; y < c.height; y += 60 + rnd() * 200) { g.fillStyle = 'rgba(60,30,10,0.25)'; g.fillRect(x, y, 12, 1.5); } }
    for (let i = 0; i < 30000; i++) { g.fillStyle = `rgba(90,50,20,${rnd() * 0.06})`; g.fillRect(rnd() * c.width, rnd() * c.height, 1, 6 + rnd() * 30); }
    const fx = f => (f + FW / 2) * PX, fz = f => (f + 6) * PX; // court x in -25..25, z 0..94
    // apron stain
    g.fillStyle = T.c + '66'; g.fillRect(0, 0, c.width, fz(0)); g.fillRect(0, fz(94), c.width, c.height); g.fillRect(0, 0, fx(-25), c.height); g.fillRect(fx(25), 0, c.width, c.height);
    // keys
    for (const end of [0, 94]) { const z0 = end === 0 ? fz(0) : fz(94 - 19); g.fillStyle = T.c + 'D8'; g.fillRect(fx(-8), z0, 16 * PX, 19 * PX); }
    g.strokeStyle = '#f4f1ea'; g.lineWidth = PX * 0.17;
    g.strokeRect(fx(-25), fz(0), 50 * PX, 94 * PX); g.beginPath(); g.moveTo(fx(-25), fz(47)); g.lineTo(fx(25), fz(47)); g.stroke();
    g.beginPath(); g.arc(fx(0), fz(47), 6 * PX, 0, 7); g.stroke(); g.beginPath(); g.arc(fx(0), fz(47), 2 * PX, 0, 7); g.stroke();
    for (const end of [0, 94]) {
      const s = end === 0 ? 1 : -1, hz = end + s * 5.25, z0 = end;
      g.strokeRect(fx(-8), s > 0 ? fz(0) : fz(94 - 19), 16 * PX, 19 * PX);
      g.beginPath(); g.arc(fx(0), fz(end + s * 19), 6 * PX, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : 2 * Math.PI); g.stroke();
      const a = Math.acos(22 / 23.75); g.beginPath(); g.moveTo(fx(-22), fz(z0)); g.lineTo(fx(-22), fz(z0 + s * 14));
      if (s > 0) g.arc(fx(0), fz(hz), 23.75 * PX, Math.PI - a, a, true); else g.arc(fx(0), fz(hz), 23.75 * PX, Math.PI + a, -a, false);
      g.lineTo(fx(22), fz(z0)); g.stroke();
      g.beginPath(); g.arc(fx(0), fz(hz), 4 * PX, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : 2 * Math.PI); g.stroke();
    }
    // center badge (original team badge, never a real logo)
    if (badgeCanvas) { const b = badgeCanvas(home, 512); g.save(); g.globalAlpha = 0.9; g.drawImage(b, fx(0) - 5.5 * PX, fz(47) - 5.5 * PX, 11 * PX, 11 * PX); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    floorCache[home] = { t, FW, FL }; return floorCache[home];
  }
  const floorMat = new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.18 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(62, 106), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 47); floor.receiveShadow = true; scene.add(floor);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.9 })); outer.rotation.x = -Math.PI / 2; outer.position.y = -0.05; scene.add(outer);
  function setHome(home) { const f = floorTexture(home); floorMat.map = f.t; floorMat.needsUpdate = true; }

  // ---- hoop ----
  const steel = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.4, metalness: 0.7 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(5, 7, 4), new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.7 })); pad.position.set(0, 3.5, -7); pad.castShadow = true; scene.add(pad);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 8), steel); arm.position.set(0, 12.5, -3); arm.rotation.x = -0.25; scene.add(arm);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(6, 3.5, 0.12), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transmission: 0.9, roughness: 0.05, transparent: true, opacity: 0.35, thickness: 0.1 }));
  glass.position.set(0, 11.75, 4); scene.add(glass);
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(6, 3.5, 0.12)), new THREE.LineBasicMaterial({ color: 0xffffff })); frame.position.copy(glass.position); scene.add(frame);
  const sq = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(2, 1.5)), new THREE.LineBasicMaterial({ color: 0xffffff })); sq.position.set(0, 10.85, 4.07); scene.add(sq);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.05, 10, 32), new THREE.MeshStandardMaterial({ color: 0xff5a14, roughness: 0.4, metalness: 0.5, emissive: 0x401000 })); rim.rotation.x = Math.PI / 2; rim.position.set(0, 10, 5.25); scene.add(rim);
  const netGeo = new THREE.BufferGeometry(); const NETN = 12, netPts = [];
  for (let i = 0; i < NETN; i++) for (let k = 0; k < 4; k++) { const a1 = i / NETN * Math.PI * 2, a2 = (i + 1) / NETN * Math.PI * 2; const r1 = 0.75 - k * 0.09, r2 = 0.75 - (k + 1) * 0.09;
    netPts.push(Math.cos(a1) * r1, -k * 0.38, Math.sin(a1) * r1, Math.cos(a2) * r2, -(k + 1) * 0.38, Math.sin(a2) * r2, Math.cos(a2) * r1, -k * 0.38, Math.sin(a2) * r1, Math.cos(a1) * r2, -(k + 1) * 0.38, Math.sin(a1) * r2); }
  netGeo.setAttribute('position', new THREE.Float32BufferAttribute(netPts, 3)); const netBase = Float32Array.from(netPts);
  const net = new THREE.LineSegments(netGeo, new THREE.LineBasicMaterial({ color: 0xf2f2f2 })); net.position.set(0, 10, 5.25); scene.add(net);
  function netSnap(k) { const a = netGeo.attributes.position.array; for (let i = 0; i < a.length; i += 3) { const d = -netBase[i + 1]; const sway = Math.sin(k * 18) * Math.exp(-k * 3) * 0.25 * d; a[i] = netBase[i] * (1 - 0.25 * Math.exp(-k * 4) * (k > 0 ? 1 : 0)); a[i + 1] = netBase[i + 1] * (1 + 0.35 * Math.exp(-k * 3) * (k > 0 ? 1 : 0)); a[i + 2] = netBase[i + 2] + sway; } netGeo.attributes.position.needsUpdate = true; }


  // ---- arena bowl: lower + upper stands, instanced fans (body + head) in the home team's colors ----
  const standMat = new THREE.MeshStandardMaterial({ color: 0x111217, roughness: 0.9 });
  const fans = [];
  function tier(x0, z0, w, rot, rows, y0 = 0, back = 0, step = 3) {
    const grp = new THREE.Group(); grp.position.set(x0, y0, z0); grp.rotation.y = rot; scene.add(grp);
    for (let r = 0; r < rows; r++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(w, 2.0, step), standMat); st.position.set(0, 1.0 + r * 2.0, -back - r * step); grp.add(st);
      for (let x = -w / 2 + 1; x < w / 2 - 1; x += 1.65) if (rnd() < 0.9) fans.push({ grp, x: x + (rnd() - 0.5) * 0.4, y: 2.0 + r * 2.0, z: -back - r * step + 0.4, ph: rnd() * 6, s: 0.88 + rnd() * 0.24, k: rnd() });
    }
  }
  tier(0, -24, 120, 0, 13); tier(-42, 47, 150, Math.PI / 2, 13); tier(42, 47, 150, -Math.PI / 2, 13); tier(0, 118, 120, Math.PI, 13);
  tier(0, -24, 150, 0, 9, 34, 45); tier(-42, 47, 180, Math.PI / 2, 9, 34, 45); tier(42, 47, 180, -Math.PI / 2, 9, 34, 45);
  const fanBody = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.5, 0.9, 3, 8), new THREE.MeshStandardMaterial({ roughness: 0.85 }), fans.length);
  const fanHead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 10, 8), new THREE.MeshStandardMaterial({ roughness: 0.7 }), fans.length);
  scene.add(fanBody, fanHead);
  const SKINF = ['#3b2418', '#5c3a26', '#86573a', '#b98560', '#e2b994', '#d2a07a', '#6e4630'];
  const NEUTRAL = ['#1b1c22', '#2a2a30', '#3a3a40', '#d8d8d8', '#14161c', '#262833'];
  let crowdFor = null;
  function crowdColors(home) {
    if (crowdFor === home) return; crowdFor = home; const T = TEAMS[home] || { c: '#444', c2: '#999' }; const col = new THREE.Color();
    fans.forEach((f, i) => { const r = f.k; col.set(r < 0.5 ? T.c : r < 0.66 ? T.c2 : NEUTRAL[(r * 997 | 0) % NEUTRAL.length]); col.multiplyScalar(0.55 + 0.3 * HR(i, 3)); fanBody.setColorAt(i, col); col.set(SKINF[(HR(i, 5) * SKINF.length) | 0]); fanHead.setColorAt(i, col); });
    fanBody.instanceColor.needsUpdate = true; fanHead.instanceColor.needsUpdate = true;
  }
  const dm = new THREE.Object3D(), _v = new THREE.Vector3();
  function updateFans(t, hype) {
    fans.forEach((f, i) => {
      const up = hype > 0 ? (0.75 + Math.abs(Math.sin(t * 6.5 + f.ph)) * 0.55) * hype : 0;
      _v.set(f.x, f.y + 0.95 + up, f.z); f.grp.localToWorld(_v); dm.position.copy(_v); dm.rotation.set(0, f.grp.rotation.y, 0); dm.scale.setScalar(f.s); dm.updateMatrix(); fanBody.setMatrixAt(i, dm.matrix);
      _v.set(f.x, f.y + 2.05 * f.s + up, f.z); f.grp.localToWorld(_v); dm.position.copy(_v); dm.updateMatrix(); fanHead.setMatrixAt(i, dm.matrix);
    });
    fanBody.instanceMatrix.needsUpdate = true; fanHead.instanceMatrix.needsUpdate = true;
  }
  // LED ribbon boards (our own brand only, never real sponsors)
  const ribbonCanvas = document.createElement('canvas'); ribbonCanvas.width = 2048; ribbonCanvas.height = 64; const ribbonTex = new THREE.CanvasTexture(ribbonCanvas); ribbonTex.colorSpace = THREE.SRGBColorSpace; ribbonTex.wrapS = THREE.RepeatWrapping; ribbonTex.repeat.set(3, 1);
  const ribbonMat = new THREE.MeshBasicMaterial({ map: ribbonTex });
  let ribbonFor = null;
  function ribbonColor(ab) {
    if (ribbonFor === ab) return; ribbonFor = ab; const T = TEAMS[ab] || { c: '#333', c2: '#fff', name: '' }; const g = ribbonCanvas.getContext('2d');
    g.fillStyle = T.c; g.fillRect(0, 0, 2048, 64); g.font = 'italic 900 48px "Barlow Condensed"'; g.textBaseline = 'middle';
    for (let x = 0; x < 2048; x += 512) { g.fillStyle = '#ffffff'; g.fillText((T.name || '') + '  •', x + 20, 34); g.fillStyle = T.c2; g.fillText('LAST NIGHT HOOPS', x + 230, 34); }
    ribbonTex.needsUpdate = true;
  }
  for (const [x, y, z, ry, w] of [[0, 2.5, -22.6, 0, 120], [-40.6, 2.5, 47, Math.PI / 2, 150], [40.6, 2.5, 47, -Math.PI / 2, 150], [0, 2.5, 116.6, Math.PI, 120], [0, 29, -22.6 - 40, 0, 150], [-40.6 - 40, 29, 47, Math.PI / 2, 180], [40.6 + 40, 29, 47, -Math.PI / 2, 180]]) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.8), ribbonMat); r.position.set(x, y, z); r.rotation.y = ry; scene.add(r);
  }
  // ceiling light panels + soft light shafts (haze)
  const lightPanelMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xfff4e0, emissiveIntensity: 7 });
  const hazeMat = new THREE.MeshBasicMaterial({ color: 0xfff1d8, transparent: true, opacity: 0.009, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const [x, z] of [[-26, -4], [26, -4], [-26, 30], [26, 30], [-26, 64], [26, 64], [0, -10], [0, 98]]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(8, 0.5, 3), lightPanelMat); p.position.set(x, 75, z); scene.add(p);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(3, 16, 74, 20, 1, true), hazeMat); cone.position.set(x * 0.85, 38, z * 0.9 + 4); scene.add(cone);
  }
  // camera flashes
  const flashMat = new THREE.SpriteMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending });
  const flashes = Array.from({ length: 40 }, () => { const s = new THREE.Sprite(flashMat.clone()); s.scale.set(1.5, 1.5, 1); scene.add(s); const f = fans[(rnd() * fans.length) | 0]; const v = new THREE.Vector3(f.x, f.y + 2.4, f.z + 0.6); f.grp.localToWorld(v); s.position.copy(v); return { s }; });
  function setFlashes(fno, rate) { flashes.forEach((f, i) => { f.s.material.opacity = HR(fno * 7 + i * 13, 4) < rate ? 1 : 0; }); }

  // ---- center-hung scoreboard (jumbotron) ----
  const jumbo = new THREE.Group(); jumbo.position.set(0, 44, 47); scene.add(jumbo);
  jumbo.add(new THREE.Mesh(new THREE.BoxGeometry(16, 9, 16), new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.6, metalness: 0.4 })));
  const jCanvas = document.createElement('canvas'); jCanvas.width = 768; jCanvas.height = 432; const jTex = new THREE.CanvasTexture(jCanvas); jTex.colorSpace = THREE.SRGBColorSpace;
  const jMat = new THREE.MeshBasicMaterial({ map: jTex });
  for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(14.6, 8.2), jMat); const a = i * Math.PI / 2; s.position.set(Math.sin(a) * 8.05, 0, Math.cos(a) * 8.05); s.rotation.y = a; jumbo.add(s); }
  const jRing = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 1.2, 4, 1, true), ribbonMat); jRing.rotation.y = Math.PI / 4; jRing.position.y = -5.4; jumbo.add(jRing);
  let jumboKey = null;
  function setJumbo(fin, label) {
    const key = JSON.stringify([fin, label]); if (key === jumboKey) return; jumboKey = key; const g = jCanvas.getContext('2d');
    g.fillStyle = '#050507'; g.fillRect(0, 0, 768, 432);
    const ks = Object.keys(fin || {}); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    ks.slice(0, 2).forEach((ab, i) => { const T = TEAMS[ab] || { c: '#444' }; const x = i ? 576 : 192; g.fillStyle = T.c; g.fillRect(x - 170, 40, 340, 90); g.fillStyle = '#fff'; g.font = 'italic 900 80px "Barlow Condensed"'; g.fillText(ab, x, 115);
      g.fillStyle = '#ffd23a'; g.font = 'italic 900 190px "Barlow Condensed"'; g.fillText(String(fin[ab]), x, 330); });
    g.fillStyle = '#ffffff'; g.font = 'italic 900 56px "Barlow Condensed"'; g.fillText(label || 'FINAL', 384, 400); jTex.needsUpdate = true;
  }
  setJumbo({ HOME: 0, AWAY: 0 }, '');

  // ---- players ----
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.39, 32, 24), new THREE.MeshPhysicalMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#c8581a'; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,190,140'},0.07)`; g.fillRect(Math.random() * 512, Math.random() * 256, 1.5, 1.5); } g.strokeStyle = '#1a0d05'; g.lineWidth = 7; for (const x of [128, 256, 384]) { g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 40, 90, x - 40, 170, x, 256); g.stroke(); } g.beginPath(); g.moveTo(0, 128); g.lineTo(512, 128); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(), roughness: 0.75, sheen: 0.3 }));
  ball.castShadow = true; scene.add(ball);
  // soft round dot texture: without a map, sprites render as flat squares (visible boxes on close jump-shot cameras)
  const trailTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
  const trailMat = new THREE.SpriteMaterial({ map: trailTex, color: 0xffa040, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
  const trail = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(trailMat.clone()); s.scale.set(0.9, 0.9, 1); scene.add(s); return s; });
  const glowRing = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.2, 48), new THREE.MeshBasicMaterial({ color: 0xd8ff2a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  glowRing.rotation.x = -Math.PI / 2; glowRing.position.y = 0.03; scene.add(glowRing);
  const castCache = {};
  function setCast(key, list) {
    if (castCache.key === key) return castCache.players;
    (castCache.players || []).forEach(p => scene.remove(p.g)); castCache.key = key;
    castCache.players = list.map((p, i) => makeRig(scene, TEAMS[p.ab] || { c: '#444', c2: '#ddd' }, p.num ?? '', p.name || '', p.seed ?? (p.ab + i + (p.name || '')), { skin: p.skin }));
    return castCache.players;
  }
  const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  function place(p, x, z, y, face) { p.g.position.set(x, y || 0, z); p.g.rotation.y = face; p.g.visible = true; }
  const HX = 0, HZ = 5.25, RIM = 10.05;
  function cam(pos, tgt, fov = 40) { camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(...pos); camera.lookAt(...tgt); }
  function hideTrail() { trail.forEach(s => s.visible = false); }

  // shooter state for a shot whose ball leaves the hands at relT (seconds into the move)
  // returns {pose, jump}
  function shooterState(type, u, relT) {
    const drive = type === 'layup' || type === 'dunk' || type === 'floater';
    if (!drive) {
      const k0 = u - (relT - 0.45);
      let pose = POSE.ready;
      if (k0 > 0) pose = k0 < 0.2 ? mix(POSE.ready, POSE.gather, k0 / 0.2) : k0 < 0.45 ? mix(POSE.gather, POSE.rise, (k0 - 0.2) / 0.25) : k0 < 0.6 ? mix(POSE.rise, POSE.release, (k0 - 0.45) / 0.15) : k0 < 1.0 ? POSE.release : mix(POSE.release, POSE.land, (k0 - 1.0) / 0.25);
      const jump = k0 > 0.25 && k0 < 0.98 ? Math.sin(Math.PI * (k0 - 0.25) / 0.73) * (type === 'three' ? 1.9 : 2.2) : 0;
      return { pose, jump };
    }
    const j0 = u - (relT - 0.38), peakPose = type === 'dunk' ? POSE.dunk : POSE.layup;
    let pose = running(POSE.dribble, u * 13, 1);
    if (j0 > 0) pose = j0 < 0.2 ? mix(pose, peakPose, j0 / 0.2) : j0 < 0.7 ? peakPose : mix(peakPose, POSE.land, (j0 - 0.7) / 0.25);
    const jump = j0 > 0 && j0 < 0.85 ? Math.sin(Math.PI * j0 / 0.85) * (type === 'dunk' ? 3.6 : 3.0) : 0;
    return { pose, jump };
  }
  function ballInHands(p) { const a = handPos(p, true), b = handPos(p, false); return a.add(b).multiplyScalar(0.5); }
  // ball flight from release point r to the rim; f = 0..1
  function arc(r, f, apex) { return [lerp(r.x, HX, f), lerp(r.y, RIM + 0.35, f) + Math.sin(Math.PI * f) * apex, lerp(r.z, HZ, f)]; }
  function afterMake(g2) { let y = RIM + 0.35 - g2 * 9 - 6 * g2 * g2; if (y < 0.4) { const b = g2 - 0.42; y = 0.4 + Math.abs(Math.sin(b * 7)) * 2.2 * Math.exp(-b * 2.2); } return [HX + g2 * 0.6, y, HZ + 0.4 + g2 * 1.2]; }
  function setTrail(r, f0, apex, on) { trail.forEach((s, i) => { s.visible = on; if (!on) return; const f = clamp(f0 - (i + 1) * 0.028); const p = arc(r, f, apex); s.position.set(...p); s.material.opacity = 0.22 * (1 - i / 10); }); }

  // ---- the play: setup -> shot -> result ----
  function renderPlay(c, P, t, fno) {
    const home = c.home || c.team; setHome(home); crowdColors(home); ribbonColor(home); spot.intensity = 0; key.intensity = 2600; glowRing.material.opacity = 0;
    setJumbo(t < P.result ? c.before : c.after, (c.period || '4TH') + '  ' + (t < P.result ? c.clock : '0.0'));
    const cast = setCast('play|' + JSON.stringify([c.team, c.opp, c.number, c.player, c.skin]), [{ ab: c.team, num: c.number ?? '', name: (c.player || '').split(' ').slice(-1)[0], skin: c.skin }, { ab: c.opp, num: c.defender_number ?? '' },
      { ab: c.team }, { ab: c.team }, { ab: c.opp }, { ab: c.opp }, { ab: c.team }, { ab: c.opp }, { ab: c.opp }, { ab: c.team }]);
    const sp = Array.isArray(c.spot) ? c.spot : (SPOTS[c.spot] || SPOTS.top); const dist = Math.hypot(sp[0], sp[1]);
    const type = c.shot || (dist < 7 ? 'layup' : dist > 22 ? 'three' : 'jumper'); const drive = type === 'layup' || type === 'dunk' || type === 'floater';
    const st = t - P.shot, rs = t - P.result, slow = 0.5; const u = st > 0 ? st * slow + 0.0 : st * 0.6; // play-time (slow motion once the shot starts)
    const relT = drive ? 0.9 : 0.55, flight = drive ? (type === 'dunk' ? 0.12 : 0.38) : 0.85;
    const start = drive ? [sp[0] * 0.3 + (sp[0] >= 0 ? 7 : -7), 19] : sp;
    const end = drive ? [sp[0] * 0.25, Math.max(2.4, sp[1] * 0.4)] : sp;
    const dk = drive ? smooth(-0.6, relT, u) : 0; const sx = lerp(start[0], end[0], dk), sz = HZ + lerp(start[1], end[1], dk);
    const S = shooterState(type, Math.max(u, -0.6), relT); const sh = cast[0];
    place(sh, sx, sz, S.jump, faceTo(sx, sz, HX, HZ)); apply(sh, u < -0.3 && !drive ? running(POSE.dribble, t * 4, 0.15) : S.pose);
    // defender closes out and contests
    const df = cast[1]; const ck = smooth(relT - 0.8, relT - 0.1, u); const ang = Math.atan2(HX - sx, HZ - sz);
    const dd = lerp(5.5, 2.6, ck); const dx = sx + Math.sin(ang) * dd + (drive ? 1.4 : 0), dz = sz + Math.cos(ang) * dd;
    const djk = u - (relT - 0.2); const dj = djk > 0 && djk < 0.8 ? Math.sin(Math.PI * djk / 0.8) * 2.4 : 0;
    place(df, dx, dz, dj, faceTo(dx, dz, sx, sz)); apply(df, dj > 0 ? mix(POSE.ready, POSE.block, smooth(0, 0.2, djk)) : running(POSE.ready, u * 9, drive ? 0.6 : 0.25));
    // everyone else: spacing, then reacting
    const side = sx >= 0 ? -1 : 1; const others = [[14, 20], [-12, 9], [4, 26], [-16, 22], [9, 6], [-6, 30], [18, 4], [-2, 14]];
    for (let i = 2; i < cast.length; i++) { let [ox, oz] = others[i - 2]; ox = ox * side * -1; if (Math.hypot(ox - sx, oz + HZ - sz) < 5) ox += 7 * (ox >= 0 ? 1 : -1); const p = cast[i]; const mine = i === 2 || i === 3 || i === 6 || i === 9;
      const jumpC = rs > 0 && mine ? Math.abs(Math.sin(rs * 7 + i)) * 1.2 : 0;
      place(p, ox + Math.sin(t * 1.1 + i) * 0.6, HZ + oz, jumpC, faceTo(ox, HZ + oz, sx, sz));
      apply(p, alive(rs > 0.05 ? (mine ? (i % 2 ? POSE.celebrate : POSE.scream) : (i % 2 ? POSE.dejected : POSE.hunch)) : POSE.ready, t, i)); }
    // ball
    let bp, onTrail = false; const r = (() => { apply(sh, shooterState(type, relT, relT).pose); const sxr = lerp(start[0], end[0], drive ? smooth(-0.6, relT, relT) : 0), szr = HZ + lerp(start[1], end[1], drive ? smooth(-0.6, relT, relT) : 0); place(sh, sxr, szr, shooterState(type, relT, relT).jump, faceTo(sxr, szr, HX, HZ)); return ballInHands(sh); })();
    place(sh, sx, sz, S.jump, faceTo(sx, sz, HX, HZ)); apply(sh, u < -0.3 && !drive ? running(POSE.dribble, t * 4, 0.15) : S.pose);
    const apex = drive ? 1.2 : 3.5 + dist * 0.2;
    if (u < relT) { if (u > relT - 0.45 || drive && u > relT - 0.38) bp = ballInHands(sh).toArray(); else { const hpos = handPos(sh, true); const ph = (t * 2.2) % 1; bp = [hpos.x, 0.4 + Math.abs(Math.cos(ph * Math.PI)) * Math.max(0.5, hpos.y - 0.4), hpos.z]; } }
    else if (u < relT + flight) { const f = (u - relT) / flight; bp = arc(r, f, apex); onTrail = true; setTrail(r, f, apex, true); }
    else bp = afterMake(u - relT - flight);
    if (!onTrail) hideTrail();
    ball.position.set(...bp); ball.rotation.x = -t * 7;
    netSnap(Math.max(0, u - relT - flight + 0.03) / slow);
    updateFans(t, rs > 0 ? 1 : 0.0); setFlashes(fno, rs > 0 ? 0.07 : 0.004);
    // camera: broadcast wide -> track the shooter -> low push-in on the rim
    const midx = (sx + HX) / 2, midz = (sz + HZ) / 2; const sd = sx >= 0 ? 1 : -1;
    let cp, ct, fov = 38;
    // shot camera end point: for jump shots sit behind the shooter on the shot line so shooter, ball and rim stay in frame
    let se = [sx * 0.4 - sd * 9, 7.5, sz + 13], stg = [midx, 8, midz];
    if (!drive) { let lx = HX - sx, lz = HZ - sz; const ll = Math.hypot(lx, lz) || 1; lx /= ll; lz /= ll; const back = 14; se = [sx - lx * back - lz * 2.5 * sd, 10.5, sz - lz * back + lx * 2.5 * sd]; stg = [lerp(sx, HX, 0.55), 7.5, lerp(sz, HZ, 0.55)]; }
    if (st < 0) { const k2 = clamp(t / Math.max(0.6, P.shot)); cp = [sd * lerp(-34, -28, k2) + midx * 0.3, lerp(19, 15, k2), midz + 26]; ct = [midx * 0.7, 5.5, midz + 2]; }
    else if (rs < 0) { const k2 = smooth(0, drive ? 2.0 : 1.2, st); cp = [lerp(sd * -28 + midx * 0.3, se[0], k2), lerp(15, se[1], k2), lerp(midz + 26, se[2], k2)]; ct = [lerp(midx * 0.7, stg[0], k2), lerp(5.5, stg[1], k2), lerp(midz + 2, stg[2], k2)]; }
    else { const k2 = smooth(0, 1.6, rs); cp = [lerp(se[0], -sd * 7, k2), lerp(se[1], 6.5, k2), lerp(se[2], HZ + 14, k2)]; ct = [lerp(stg[0], 0, k2), lerp(stg[1], 8.5, k2), lerp(stg[2], HZ + 2, k2)]; fov = lerp(38, 46, k2); }
    const shake = rs > 0 ? Math.exp(-rs * 5) * 0.25 : 0;
    cam([cp[0] + Math.sin(fno * 1.7) * shake, cp[1] + Math.cos(fno * 2.3) * shake, cp[2]], ct, fov);
    composer.render(); return canvas;
  }

  // ---- scoring montage: one player hitting shot after shot (mode "score") or swatting shot after shot (mode "blocks") ----
  const REP = 1.6, HIT = 1.2;
  const DEFAULT_SPOTS = ['right-wing', 'paint', 'left-corner', 'top', 'right-elbow', 'left-wing', 'paint', 'right-corner', 'ft-line', 'left-elbow'];
  function renderScoring(c, t, fno, freezeAt) {
    const home = c.home || c.team; setHome(home); crowdColors(home); ribbonColor(home); spot.intensity = 0; key.intensity = 2600;
    if (c.final) setJumbo(c.final, c.jumbo_label || 'FINAL'); else setJumbo({ [c.team]: c.count_to || '', [c.opp]: '' }, '');
    const name = (c.player || c.last || '').split(' ').slice(-1)[0];
    const cast = setCast('scoring|' + JSON.stringify([c.team, c.opp, c.number, name, c.mode, c.skin]), [{ ab: c.team, num: c.number ?? '', name, skin: c.skin }, { ab: c.opp, num: '' }, { ab: c.team }, { ab: c.opp }, { ab: c.opp }, { ab: c.team }]);
    const n = Math.floor(t / REP), u = freezeAt ?? (t - n * REP), rep = freezeAt != null ? (c.freeze_rep ?? 0) : n;
    const spots = c.spots || DEFAULT_SPOTS; const spName = spots[rep % spots.length]; const sp = Array.isArray(spName) ? spName : (SPOTS[spName] || SPOTS.top);
    const dist = Math.hypot(sp[0], sp[1]); const blocks = c.mode === 'blocks';
    let type = (c.shots && c.shots[rep % c.shots.length]) || (dist < 7 ? (rep % 3 === 1 ? 'dunk' : 'layup') : dist > 22 ? 'three' : 'jumper');
    if (blocks) type = 'layup';
    const drive = type === 'layup' || type === 'dunk' || type === 'floater';
    const relT = drive ? 0.95 : 0.7, flight = drive ? (type === 'dunk' ? 0.1 : 0.3) : 0.5;
    const star = cast[0], foe = cast[1];
    const shooter = blocks ? foe : star, guard = blocks ? star : foe;
    const start = drive ? [sp[0] * 0.35 + (sp[0] >= 0 ? 8 : -8), 20] : sp, end = drive ? [sp[0] * 0.2, Math.max(2.6, sp[1] * 0.35)] : sp;
    const dk = drive ? smooth(0, relT, u) : 0; const sx = lerp(start[0], end[0], dk), sz = HZ + lerp(start[1], end[1], dk);
    const S = shooterState(type, u, relT);
    // release point (for the ball arc)
    const relPos = (() => { const k = drive ? smooth(0, relT, relT) : 0; const x = lerp(start[0], end[0], k), z = HZ + lerp(start[1], end[1], k); const s2 = shooterState(type, relT, relT); place(shooter, x, z, s2.jump, faceTo(x, z, HX, HZ)); apply(shooter, s2.pose); return ballInHands(shooter); })();
    place(shooter, sx, sz, S.jump, faceTo(sx, sz, HX, HZ)); apply(shooter, S.pose);
    // guard: closeout (score mode) or rim protector (blocks mode)
    let bp; hideTrail();
    if (!blocks) {
      const ang = Math.atan2(HX - sx, HZ - sz); const ck = smooth(0.1, relT, u); const dd = lerp(7, 3, ck);
      const gx = sx + Math.sin(ang) * dd + 0.8, gz = sz + Math.cos(ang) * dd; const djk = u - (relT - 0.25); const dj = djk > 0 && djk < 0.8 ? Math.sin(Math.PI * djk / 0.8) * 2.2 : 0;
      place(guard, gx, gz, dj, faceTo(gx, gz, sx, sz)); apply(guard, dj > 0 ? POSE.block : running(POSE.ready, u * 10, 0.5));
      const apex = drive ? 1.2 : 3.2 + dist * 0.2;
      if (u < relT) { bp = u > relT - 0.45 || drive ? ballInHands(shooter).toArray() : ballInHands(shooter).toArray(); }
      else if (u < relT + flight) { const f = (u - relT) / flight; bp = arc(relPos, f, apex); }
      else bp = afterMake(u - relT - flight);
      netSnap(Math.max(0, u - relT - flight + 0.03) * 1.2);
    } else {
      // rim protector waits under the rim, rotates over, jumps and swats at contact
      const contact = relT + 0.12; const gk = smooth(relT - 0.6, contact, u);
      const gx = lerp(sp[0] >= 0 ? -3 : 3, sx * 0.55, gk), gz = lerp(HZ + 2.2, sz - 1.6, gk);
      const jk = u - (contact - 0.42); const gj = jk > 0 && jk < 0.95 ? Math.sin(Math.PI * jk / 0.95) * 3.4 : 0;
      place(guard, gx, gz, gj, faceTo(gx, gz, sx, sz));
      apply(guard, jk < 0 ? running(POSE.ready, u * 9, 0.5) : jk < 0.42 ? mix(POSE.ready, POSE.block, jk / 0.42) : mix(POSE.block, POSE.swat, smooth(0.42, 0.55, jk)));
      const up = [lerp(relPos.x, HX, 0.25), relPos.y + 0.9, lerp(relPos.z, HZ, 0.25)];
      if (u < relT) bp = ballInHands(shooter).toArray();
      else if (u < contact) { const f = (u - relT) / (contact - relT); bp = [lerp(relPos.x, up[0], f), lerp(relPos.y, up[1], f), lerp(relPos.z, up[2], f)]; }
      else { const g2 = u - contact; const dir = sx >= 0 ? 1 : -1; let y = up[1] + 9 * g2 - 16 * g2 * g2; if (y < 0.4) y = 0.4 + Math.abs(Math.sin((g2 - 0.75) * 6)) * 1.6 * Math.exp(-(g2 - 0.75) * 2); bp = [up[0] + dir * 26 * g2, y, up[2] + 14 * g2]; }
      netSnap(0);
    }
    ball.position.set(...bp); ball.rotation.x = -t * 7;
    // teammates / opponents in the background
    const bg = [[-15, 24], [16, 18], [-8, 32], [10, 30]];
    for (let i = 2; i < cast.length; i++) { const [ox, oz] = bg[i - 2]; const p = cast[i]; const x = ox * (sx >= 0 ? -1 : 1); const slide = Math.sin(t * 0.8 + i * 1.7); place(p, x + slide * 1.2, HZ + oz, 0, faceTo(x, HZ + oz, sx, sz)); apply(p, alive(running(POSE.ready, t * 6 + i, Math.abs(Math.cos(t * 0.8 + i * 1.7)) * 0.35), t, i)); }
    // make glow on the floor where the shot came from
    const gl = u - HIT; glowRing.position.set(sp[0], 0.03, HZ + sp[1]); glowRing.material.opacity = !blocks && gl > 0 ? 0.9 * Math.exp(-gl * 2.5) : 0; glowRing.scale.setScalar(1 + Math.max(0, gl) * 1.5);
    updateFans(t, u > HIT ? 0.8 * Math.exp(-(u - HIT) * 1.2) + 0.2 : 0.0); setFlashes(fno, u > HIT ? 0.05 : 0.004);
    // camera: a different angle every rep, slow push
    const k = clamp(u / REP), A = freezeAt != null ? (c.freeze_cam ?? 1) : blocks ? [2, 3, 2, 0][rep % 4] : [0, 2, 3, 0, 2][rep % 5], sd = sx >= 0 ? 1 : -1;
    const midx = (sx + HX) / 2, midz = (sz + HZ) / 2;
    if (freezeAt != null) { const d = t * 0.6; cam([sd * -(19 - d) + midx * 0.4, 6.5 + d * 0.3, midz + 11 - d * 0.5], [midx * 0.8, 9.0, midz], 44); composer.render(); return canvas; }
    // cameras follow the shot line (vertical video is narrow, so shooter and rim must line up in depth)
    const ox = drive ? start[0] : sx, oz = drive ? HZ + start[1] : sz; let dx = HX - ox, dz = HZ - oz; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    const rot = (ang, len) => [ox - (dx * Math.cos(ang) - dz * Math.sin(ang)) * len, oz - (dz * Math.cos(ang) + dx * Math.sin(ang)) * len];
    const mx2 = (ox + HX) / 2, mz2 = (oz + HZ) / 2;
    if (A === 0) { const [cx, cz] = rot(0.32 * sd, lerp(19, 17, k)); cam([cx, lerp(7.5, 7, k), cz], [lerp(ox, HX, 0.45), 6.5, lerp(oz, HZ, 0.45)], 42); }       // over the shoulder, a bit to the side
    else if (A === 1) cam([HX - sd * lerp(10, 9, k), lerp(4.6, 5.2, k), HZ + 2.2], [mx2 * 0.8, 7.2, mz2], 58);                                                  // under the rim, looking back up
    else if (A === 2) { const [cx, cz] = rot(0.12 * sd, lerp(13.5, 12, k)); cam([cx, lerp(10, 9.2, k), cz], [HX * 0.6 + ox * 0.4, 6.5, HZ * 0.6 + oz * 0.4], 46); } // straight behind the player
    else { const [cx, cz] = rot(0.25 * sd, 15); cam([cx, lerp(23, 20, k), cz], [mx2, 2, mz2], 46); }                                                         // high, behind the play
    composer.render(); return canvas;
  }
  const scoringCount = (t, total, reps) => clamp(Math.floor((t - HIT) / REP) + 1, 0, reps);

  // ---- live arena moments: winners celebrating / losers walking off, scoreboard showing the final ----
  function renderLive(c, t, fno) {
    const home = c.home || c.team; setHome(home); crowdColors(home); ribbonColor(home); spot.intensity = 0; key.intensity = 2400; glowRing.material.opacity = 0; hideTrail(); netSnap(0);
    if (c.final) setJumbo(c.final, c.jumbo_label || 'FINAL');
    const other = c.opp || Object.keys(c.final || {}).find(k => k !== c.team) || 'LAL';
    const cast = setCast('live|' + c.mode + c.team + other, [0, 1, 2, 3, 4].map(i => ({ ab: c.team, seed: c.team + 'L' + i })).concat([0, 1, 2, 3].map(i => ({ ab: other, seed: other + 'W' + i }))));
    const walk = c.mode === 'walkoff';
    cast.forEach((p, i) => {
      const focus = i < 5;
      if (walk ? focus : !focus) { // walking off, heads down
        const lane = [-6, -2.5, 1, 4.5, 8][i % 5]; const z0 = 22 + (i % 5) * 2.6 - (i >= 5 ? 0 : 0); const z = z0 + t * 2.1; const x = (focus ? lane : lane * 1.4 + 18 * (i % 2 ? 1 : -1));
        place(p, x, focus ? z : 18 + i * 3 + t * 1.2, 0, focus ? 0.05 * Math.sin(i) : 0); apply(p, running(i % 2 ? POSE.dejected : POSE.hunch, t * 5.2 + i * 1.7, 0.35));
      } else { // celebrating
        const bx = focus ? [-4, 0, 4, -2, 2][i % 5] : [-5, -1.5, 2, 5.5][i - 5]; const bz = focus ? 47 + [0, -2, 0, 3, 3][i % 5] : 12 + (i - 5) * 1.5;
        const jmp = Math.max(0, Math.sin(t * 6.5 + i * 1.3)) * 1.4; place(p, bx, bz, jmp, faceTo(bx, bz, 0, focus ? 47 : 12) + Math.PI + Math.sin(t + i) * 0.4);
        apply(p, alive([POSE.celebrate, POSE.scream, POSE.flex, POSE.celebrate, POSE.scream][i % 5], t * 2, i, 1.5));
      }
    });
    ball.position.set(14, 0.4, 8 + (walk ? 0 : 0)); ball.rotation.set(0, 0, 0);
    updateFans(t, walk ? 0.35 : 0.9); setFlashes(fno, walk ? 0.01 : 0.05);
    const k = clamp(t / 6);
    if (walk) cam([lerp(3, 1, k), lerp(5.2, 5.8, k), 52 + t * 2.1 + lerp(6, 4, k)], [0, lerp(4.6, 5.2, k), 26 + t * 2.1], 34);
    else { const a = lerp(-0.6, 0.4, k); cam([Math.sin(a) * 34, lerp(11, 15, k), 47 + Math.cos(a) * 34], [0, lerp(1.5, 3, k), 47], 40); }
    composer.render(); return canvas;
  }

  // ---- player spotlight: figure at center court under a single spotlight ----
  function renderSpotlight(c, P, t) {
    setHome(c.team); crowdColors(c.team); ribbonColor(c.team); key.intensity = 450; spot.intensity = 1900; glowRing.material.opacity = 0;
    const cast = setCast('spot|' + c.team + c.number + c.last + (c.skin || ''), [{ ab: c.team, num: c.number ?? '', name: c.last, skin: c.skin }]);
    hideTrail(); netSnap(0);
    const p = cast[0]; const j = t - P.jersey; const turn = lerp(Math.PI, 0.35, smooth(0.4, 2.2, j)) + Math.sin(t * 0.6) * 0.05;
    place(p, 0, 47, 0, turn); apply(p, mix(POSE.stand, POSE.flex, smooth(P.badge - 0.3, P.badge + 0.2, t) * 0.0 + 0));
    ball.position.set(1.3, 0.39, 46.4); updateFans(t, 0.15); setFlashes(Math.floor(t * 30), 0.03);
    const k = smooth(-0.2, 2.5, j);
    cam([lerp(5, 2.5, k), lerp(4, 5.6, k), lerp(47 + 22, 47 + 15, k)], [0, 4.9, 47], 30);
    composer.render(); return canvas;
  }

  // ---- static arena backdrop for 2D cards (blurred later) ----
  function renderBackdrop(home) {
    setHome(home); crowdColors(home); ribbonColor(home); key.intensity = 2600; spot.intensity = 0; glowRing.material.opacity = 0; (castCache.players || []).forEach(p => p.g.visible = false); hideTrail();
    ball.position.set(0, -5, 0); updateFans(0, 0); setFlashes(0, 0);
    cam([14, 26, 62], [0, 4, 20], 50); composer.render();
    const out = document.createElement('canvas'); out.width = W; out.height = H; out.getContext('2d').drawImage(canvas, 0, 0); return out;
  }
  return { renderPlay, renderSpotlight, renderBackdrop, renderScoring, renderLive, scoringCount, REP, HIT };
}
