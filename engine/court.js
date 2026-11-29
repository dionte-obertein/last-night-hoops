// 3D arena for Last Night Hoops: wood court, hoop, crowd, lights, faceless players.
// Units are feet. Hoop at (0, 10, 5.25); half court runs z = 0 (baseline) to z = 47 (midcourt), x = -25..25.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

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
  function ribbonColor(ab) { if (typeof ribbonMat !== 'undefined') ribbonMat.emissive.set((TEAMS[ab] || {}).c || '#ffffff'); }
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

  // ---- stands + crowd (instanced fans) ----
  const standMat = new THREE.MeshStandardMaterial({ color: 0x15161c, roughness: 0.9 });
  const fans = []; const fanGeo = new THREE.CapsuleGeometry(0.45, 1.0, 3, 6);
  function tier(x0, z0, w, d, rot, rows) {
    const grp = new THREE.Group(); grp.position.set(x0, 0, z0); grp.rotation.y = rot; scene.add(grp);
    for (let r = 0; r < rows; r++) { const st = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, 3), standMat); st.position.set(0, 1.1 + r * 2.2, -r * 3); grp.add(st);
      for (let x = -w / 2 + 1; x < w / 2 - 1; x += 1.7) if (rnd() < 0.88) fans.push({ grp, x: x + (rnd() - 0.5) * 0.5, y: 2.2 + r * 2.2 + 0.9, z: -r * 3 + 0.4, ph: rnd() * 6 }); }
  }
  tier(0, -24, 130, 3, 0, 16); tier(-42, 47, 140, 3, Math.PI / 2, 16); tier(42, 47, 140, 3, -Math.PI / 2, 16);
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x050505, emissive: 0xffffff, emissiveIntensity: 1.4 }); const ribbons = [];
  for (const [x, z, ry, w] of [[0, -22.4, 0, 130], [-40.4, 47, Math.PI / 2, 140], [40.4, 47, -Math.PI / 2, 140]]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.6), ribbonMat); r.position.set(x, 2.6, z); r.rotation.y = ry; scene.add(r); ribbons.push(r); }
  const fanColors = ['#23263a', '#3a1c1c', '#1c2a20', '#3c3c42', '#141418', '#4a4030', '#1d3048', '#5a2020', '#7a7670'];
  const fanMesh = new THREE.InstancedMesh(fanGeo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), fans.length); fanMesh.receiveShadow = false; scene.add(fanMesh);
  const dm = new THREE.Object3D(); const col = new THREE.Color();
  fans.forEach((f, i) => { col.set(fanColors[(rnd() * fanColors.length) | 0]); fanMesh.setColorAt(i, col); });
  function updateFans(t, hype) { const v = new THREE.Vector3(); fans.forEach((f, i) => { v.set(f.x, f.y + (hype > 0 ? Math.abs(Math.sin(t * 7 + f.ph)) * 0.6 * hype : 0), f.z); f.grp.localToWorld(v); dm.position.copy(v); dm.rotation.set(0, f.grp.rotation.y, 0); dm.updateMatrix(); fanMesh.setMatrixAt(i, dm.matrix); }); fanMesh.instanceMatrix.needsUpdate = true; }
  updateFans(0, 0);
  // ceiling light panels (glow)
  const lightPanelMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xfff4e0, emissiveIntensity: 7 });
  for (const [x, z] of [[-26, -4], [26, -4], [-26, 30], [26, 30], [-26, 62], [26, 62], [0, -10]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(8, 0.5, 3), lightPanelMat); p.position.set(x, 75, z); scene.add(p); }
  // camera flashes in the crowd
  const flashMat = new THREE.SpriteMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending });
  const flashes = Array.from({ length: 24 }, () => { const s = new THREE.Sprite(flashMat.clone()); s.scale.set(1.6, 1.6, 1); scene.add(s); const f = fans[(rnd() * fans.length) | 0]; const v = new THREE.Vector3(f.x, f.y + 1.2, f.z + 0.7); f.grp.localToWorld(v); s.position.copy(v); return { s, ph: rnd() * 10 }; });

  // ---- players: faceless figures in team colors with numbers ----
  const clay = new THREE.MeshStandardMaterial({ color: 0xa8957e, roughness: 0.8 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.6 });
  const jerseyCache = {};
  function jerseyTex(ab, num, name) {
    const key = ab + '|' + num + '|' + name; if (jerseyCache[key]) return jerseyCache[key];
    const T = TEAMS[ab] || { c: '#444', c2: '#ddd' }; const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = T.c; g.fillRect(0, 0, 512, 256); g.fillStyle = T.c2; g.fillRect(0, 0, 512, 14); g.fillRect(0, 242, 512, 14);
    g.textAlign = 'center'; g.font = 'italic 900 120px "Barlow Condensed"'; g.lineWidth = 8; g.strokeStyle = T.c2; g.fillStyle = '#fff';
    if (num !== undefined && num !== null && num !== '') { for (const cx of [128, 384]) { g.strokeText(String(num), cx, 200); g.fillText(String(num), cx, 200); } }
    if (name) { g.font = 'italic 900 34px "Barlow Condensed"'; g.fillStyle = '#fff'; g.fillText(name, 384, 70); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; jerseyCache[key] = t; return t;
  }
  const gTorso = new THREE.CylinderGeometry(0.62, 0.52, 2.3, 16, 1, false); gTorso.rotateY(-Math.PI / 2);
  const gHead = new THREE.SphereGeometry(0.42, 16, 14), gLimb = new THREE.CapsuleGeometry(0.2, 2.1, 4, 8); gLimb.translate(0, -1.25, 0);
  const gArm = new THREE.CapsuleGeometry(0.15, 1.9, 4, 8); gArm.translate(0, -1.05, 0); const gShorts = new THREE.CylinderGeometry(0.62, 0.7, 1.1, 14);
  const gShoe = new THREE.BoxGeometry(0.42, 0.3, 0.9);
  function makePlayer(ab, num, name) {
    const T = TEAMS[ab] || { c: '#444' }; const g = new THREE.Group(); const hip = new THREE.Group(); hip.position.y = 3.3; g.add(hip);
    const jm = new THREE.MeshStandardMaterial({ map: jerseyTex(ab, num, name), roughness: 0.75 });
    const torso = new THREE.Mesh(gTorso, jm); torso.position.y = 1.3; hip.add(torso);
    const shorts = new THREE.Mesh(gShorts, new THREE.MeshStandardMaterial({ color: new THREE.Color(T.c), roughness: 0.75 })); shorts.position.y = 0; hip.add(shorts);
    const head = new THREE.Mesh(gHead, clay); head.position.y = 2.95; hip.add(head);
    const legs = [-1, 1].map(s => { const l = new THREE.Mesh(gLimb, clay); l.position.set(s * 0.32, -0.2, 0); hip.add(l); const sh = new THREE.Mesh(gShoe, shoeMat); sh.position.set(0, -2.55, 0.15); l.add(sh); return l; });
    const arms = [-1, 1].map(s => { const a = new THREE.Mesh(gArm, clay); a.position.set(s * 0.78, 2.3, 0); hip.add(a); return a; });
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(g); return { g, hip, legs, arms, torso };
  }
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.39, 24, 18), new THREE.MeshStandardMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#d4651e'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#1a0d05'; g.lineWidth = 5; for (const x of [64, 128, 192]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); } g.beginPath(); g.moveTo(0, 64); g.lineTo(256, 64); g.stroke(); for (let i = 0; i < 4000; i++) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(Math.random() * 256, Math.random() * 128, 1, 1); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(), roughness: 0.7 }));
  ball.castShadow = true; scene.add(ball);
  const trailMat = new THREE.SpriteMaterial({ color: 0xffa040, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending });
  const trail = Array.from({ length: 8 }, () => { const s = new THREE.Sprite(trailMat.clone()); s.scale.set(0.8, 0.8, 1); scene.add(s); return s; });
  const castCache = {};
  function setCast(key, list) { // list: [{ab, num, name}]
    if (castCache.key === key) return castCache.players;
    (castCache.players || []).forEach(p => scene.remove(p.g)); castCache.key = key; castCache.players = list.map(p => makePlayer(p.ab, p.num, p.name)); return castCache.players;
  }
  function pose(p, o) { // o: run phase, k amplitude, jump, armsUp (0..1), lean
    const sw = Math.sin(o.run || 0) * (o.k || 0);
    p.legs[0].rotation.x = sw * 0.8 - (o.jump ? 0.2 : 0); p.legs[1].rotation.x = -sw * 0.8 + (o.jump ? 0.35 : 0);
    const up = o.armsUp || 0;
    p.arms[0].rotation.set(lerp(-sw * 0.8, -2.9, up), 0, lerp(-0.12, -0.15, up)); p.arms[1].rotation.set(lerp(sw * 0.8, -2.9, up), 0, lerp(0.12, 0.15, up));
    if (o.celebrate) { p.arms[0].rotation.set(-2.7, 0, -0.5); p.arms[1].rotation.set(-2.7, 0, 0.5); }
    p.hip.rotation.x = o.lean || 0; p.hip.position.y = 3.3 + Math.abs(Math.sin(o.run || 0)) * 0.15 * (o.k || 0);
  }
  function place(p, x, z, y, face) { p.g.position.set(x, y || 0, z); p.g.rotation.y = face; }
  const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  const camSide0 = sx => (sx >= 0 ? -1 : 1);

  // ---- the play: setup -> shot -> result. Returns nothing; renders into canvas. ----
  function renderPlay(c, P, t, fno) {
    setHome(c.home || c.team); spot.intensity = 0; key.intensity = 2600; ribbonColor(c.home || c.team);
    const shooter = { ab: c.team, num: c.number ?? '', name: (c.player || '').split(' ').slice(-1)[0] };
    const cast = setCast('play|' + JSON.stringify([c.team, c.opp, c.number, c.player]), [shooter, { ab: c.opp, num: c.defender_number ?? '' },
      { ab: c.team, num: '' }, { ab: c.team, num: '' }, { ab: c.opp, num: '' }, { ab: c.opp, num: '' }, { ab: c.team, num: '' }, { ab: c.opp, num: '' }]);
    const sp = Array.isArray(c.spot) ? c.spot : (SPOTS[c.spot] || SPOTS.top); const dist = Math.hypot(sp[0], sp[1]);
    const type = c.shot || (dist < 7 ? 'layup' : dist > 22 ? 'three' : 'jumper');
    const drive = type === 'layup' || type === 'dunk' || type === 'floater';
    const start = drive ? [sp[0] * 0.3 + (sp[0] >= 0 ? 6 : -6), 18] : sp; // drives start out at the elbow
    const hx = 0, hz = 5.25;
    const st = t - P.shot, rs = t - P.result; const slow = 0.55; // slow motion during the shot
    const u = st > 0 ? st * slow : st; // play-time
    // shooter path
    let sx = start[0], sz = hz + start[1], jump = 0, armsUp = 0, run = 0, k = 0, release = drive ? 0.85 : 0.32;
    if (drive && u > 0) { const d = clamp(u / 0.85); const ex = sp[0] * 0.25, ez = hz + Math.max(2.2, sp[1] * 0.4); sx = lerp(start[0], ex, d); sz = lerp(hz + start[1], ez, d); run = u * 14; k = 1 - smooth(0.7, 0.85, u); }
    if (u > release - 0.25) { const j = u - (release - 0.25); jump = Math.max(0, 3.2 * j - 4.5 * j * j) * (type === 'dunk' ? 1.5 : 1); armsUp = smooth(0, 0.18, j); }
    if (u < 0) { run = (t + fno * 0) * 1.2; k = 0.05; }
    const sh = cast[0]; place(sh, sx, sz, jump, faceTo(sx, sz, hx, hz)); pose(sh, { run, k, jump: jump > 0, armsUp, lean: drive ? 0.15 * k : 0 });
    // defender contests
    const df = cast[1]; const dk = smooth(-0.3, 0.3, u); const dxp = lerp(sx * 0.82, sx * 0.9 + (hx - sx) * 0.12, dk), dzp = lerp(sz - 3.2, sz - 2.2, dk) + (drive ? 0.8 : 0);
    const dj = u > release - 0.15 ? Math.max(0, 3 * (u - release + 0.15) - 4.5 * (u - release + 0.15) ** 2) : 0;
    place(df, dxp + (drive ? -1.2 : 0) - camSide0(sx) * 1.6, dzp, dj * 0.8, faceTo(dxp, dzp, sx, sz)); pose(df, { run: u * 10, k: drive && u > 0 && u < 0.85 ? 0.8 : 0.1, armsUp: smooth(release - 0.4, release - 0.1, u) * 0.9, jump: dj > 0 });
    // others spread out
    const others = [[-14, 20], [12, 9], [-4, 26], [16, 22], [-9, 6], [6, 30]];
    const camSide = sx >= 0 ? -1 : 1;
    for (let i = 2; i < cast.length; i++) { let [ox, oz] = others[i - 2]; ox = -camSide * (Math.abs(ox) + 3); if (Math.hypot(ox - sx, oz + hz - sz) < 5) ox += -camSide * 6; const p = cast[i]; const sway = Math.sin(t * 1.3 + i) * 0.8;
      place(p, ox + sway, hz + oz, 0, faceTo(ox, hz + oz, hx, hz)); pose(p, { run: t * 3 + i, k: 0.15, celebrate: rs > 0.1 && (i === 2 || i === 3 || i === 6) }); }
    // ball
    let bx, by, bz; const relT = release, flight = drive ? (type === 'dunk' ? 0.18 : 0.4) : 0.95;
    if (u < relT) { // dribble or hold
      if (drive && u > 0) { const ph = (u * 2.4) % 1; bx = sx + 0.9; bz = sz + 0.4; by = 0.4 + Math.abs(Math.cos(ph * Math.PI)) * 2.6; }
      else if (u > relT - 0.25) { bx = sx; bz = sz - 0.5; by = 3.3 + 3.3 + jump; }
      else { const ph = ((t * 1.8) % 1); bx = sx + 0.9; bz = sz + 0.3; by = drive || u < -0.6 ? 0.4 + Math.abs(Math.cos(ph * Math.PI)) * 2.6 : 4.2; }
    } else { const f = clamp((u - relT) / flight); const x0 = sx, y0 = 3.3 + 3.6 + jump, z0 = sz - 0.6; const apex = drive ? 1.5 : 4 + dist * 0.22;
      bx = lerp(x0, hx, f); bz = lerp(z0, hz, f); by = lerp(y0, 10.4, f) + Math.sin(Math.PI * f) * apex; if (f >= 1) { const g2 = (u - relT - flight); by = 10.4 - g2 * 9 - 4 * g2 * g2; bx = hx; bz = hz + 0.1; if (by < 0.4) by = 0.4 + Math.abs(Math.sin(g2 * 5)) * 1.5 * Math.exp(-g2); } }
    ball.position.set(bx, by, bz); ball.rotation.x = -t * 6;
    const inAir = u > relT && u < relT + flight; trail.forEach((s, i) => { s.visible = inAir; if (!inAir) return; const f = clamp((u - relT) / flight - (i + 1) * 0.03); const x0 = sx, y0 = 3.3 + 3.6 + jump, z0 = sz - 0.6, apex = drive ? 1.5 : 4 + dist * 0.22; s.position.set(lerp(x0, hx, f), lerp(y0, 10.4, f) + Math.sin(Math.PI * f) * apex, lerp(z0, hz, f)); s.material.opacity = 0.22 * (1 - i / 8); });
    netSnap(Math.max(0, u - relT - flight + 0.05) / slow);
    // crowd reacts
    updateFans(t, rs > 0 ? 1 : 0.1); flashes.forEach((f, i) => { f.s.material.opacity = rs > 0 ? (HR(fno + i * 3, 4) < 0.06 ? 1 : 0) : (HR(fno + i * 3, 4) < 0.005 ? 0.8 : 0); });
    // camera: wide broadcast -> follow shooter -> push in on the rim
    let cp, ct; const side = sx >= 0 ? -1 : 1; const midz = (sz + hz) / 2, midx = (sx + hx) / 2;
    if (st < 0) { const k2 = clamp(t / Math.max(0.5, P.shot)); cp = [side * lerp(44, 38, k2), lerp(22, 18, k2), midz + 6]; ct = [midx, 5, midz]; }
    else if (rs < 0) { const k2 = smooth(0, 1.8, st); cp = [side * lerp(38, 24, k2), lerp(18, 11, k2), midz + lerp(6, 3, k2)]; ct = [midx, lerp(5, 8, k2), midz]; }
    else { const k2 = smooth(0, 1.4, rs); cp = [side * lerp(24, 12, k2), lerp(11, 10.5, k2), lerp(midz + 3, 12, k2)]; ct = [lerp(midx, 0, k2), lerp(8, 9.6, k2), lerp(midz, 5.25, k2)]; }
    const shake = rs > 0 ? Math.exp(-rs * 5) * 0.25 : 0;
    camera.fov = 42; camera.updateProjectionMatrix(); camera.position.set(cp[0] + Math.sin(fno * 1.7) * shake, cp[1] + Math.cos(fno * 2.3) * shake, cp[2]); camera.lookAt(...ct);
    composer.render(); return canvas;
  }

  // ---- player spotlight: figure at center court, turns to show name + number ----
  function renderSpotlight(c, P, t) {
    setHome(c.team); key.intensity = 500; spot.intensity = 1800; ribbonColor(c.team);
    const cast = setCast('spot|' + c.team + c.number + c.last, [{ ab: c.team, num: c.number ?? '', name: c.last }]);
    trail.forEach(s => s.visible = false); netSnap(0);
    const p = cast[0]; const j = t - P.jersey; const turn = lerp(Math.PI, 0.45, smooth(0.4, 2.2, j)) + Math.sin(t * 0.6) * 0.05; // starts showing the back
    place(p, 0, 47, 0, turn); pose(p, { run: 0, k: 0, armsUp: 0 }); p.arms[0].rotation.z = -0.25; p.arms[1].rotation.z = 0.25;
    ball.position.set(1.3, 0.39, 46.4); updateFans(t, 0.15);
    flashes.forEach((f, i) => { f.s.material.opacity = HR(Math.floor(t * 30) + i * 7, 9) < 0.03 ? 1 : 0; });
    const k = smooth(-0.2, 2.5, j); camera.fov = 30; camera.updateProjectionMatrix();
    camera.position.set(lerp(5, 2.5, k), lerp(4, 5.4, k), lerp(47 + 22, 47 + 15, k)); camera.lookAt(0, 4.6, 47);
    composer.render(); return canvas;
  }

  // ---- static arena backdrop for 2D cards (blurred later) ----
  function renderBackdrop(home) {
    setHome(home); key.intensity = 2600; spot.intensity = 0; (castCache.players || []).forEach(p => p.g.visible = false); trail.forEach(s => s.visible = false);
    ball.position.set(0, -5, 0); updateFans(0, 0); flashes.forEach(f => f.s.material.opacity = 0);
    camera.fov = 50; camera.updateProjectionMatrix(); camera.position.set(14, 26, 62); camera.lookAt(0, 4, 20); composer.render();
    (castCache.players || []).forEach(p => p.g.visible = true);
    const out = document.createElement('canvas'); out.width = W; out.height = H; out.getContext('2d').drawImage(canvas, 0, 0); return out;
  }
  return { renderPlay, renderSpotlight, renderBackdrop };
}
