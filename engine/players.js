// Athletic faceless player figures with a real joint rig (no likeness, no face, no logos).
// Units: feet. Figure faces +z. Joints are Groups so poses are just angles.
import * as THREE from 'three';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const SKIN = ['#3b2418', '#4a2c1d', '#5c3a26', '#6e4630', '#86573a', '#a06b48', '#b98560', '#d2a07a', '#e2b994'];
// skin tone per player: spec gives "light" | "medium" | "tan" | "dark" | "deep" (or a hex). Not a likeness, just the right tone.
const TONES = { light: ['#e8c4a6', '#e2b994', '#dcb08c'], medium: ['#c99a72', '#b98560', '#c08e68'], tan: ['#a06b48', '#9a6644', '#a87350'], dark: ['#6e4630', '#7a4e34', '#5c3a26'], deep: ['#3b2418', '#4a2c1d', '#45291b'] };
export function skinColor(tone, h) { if (!tone) return null; if (String(tone).startsWith('#')) return tone; const l = TONES[String(tone).toLowerCase()]; return l ? l[h % l.length] : null; }
const HAIR = ['#0d0b0a', '#16110e', '#1d1712', '#2a1f17'];
const hash = s => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 100003; return h; };

// lathe helper: profile [[r, y], ...] bottom -> top
const lathe = (pts, seg = 22) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, -Math.PI / 2);

const G = {
  // body under the jersey (only shows at neck/armholes)
  torso: (() => { const g = lathe([[0.5, -0.3], [0.53, 0.35], [0.6, 0.9], [0.7, 1.45], [0.74, 1.85], [0.6, 2.12], [0.27, 2.22]]); g.scale(1, 1, 0.62); return g; })(),
  // loose tank jersey: straight-cut, hangs off the chest, hem flares and covers the shorts' waistband
  jersey: (() => { const g = lathe([[0.86, -0.52], [0.84, -0.3], [0.8, -0.1], [0.76, 0.45], [0.8, 1.0], [0.84, 1.5], [0.8, 1.86], [0.56, 2.08], [0.36, 2.16]], 28); g.scale(1, 1, 0.74); return g; })(),
  // waist part of the shorts (attached to the pelvis)
  shorts: (() => { const g = lathe([[0.72, -0.62], [0.74, -0.4], [0.66, -0.05], [0.56, 0.15], [0.52, 0.22]], 24); g.scale(1, 1, 0.66); return g; })(),
  // baggy leg of the shorts (attached to each hip joint, follows the thigh, ends just above the knee)
  shortLeg: (() => { const g = new THREE.CylinderGeometry(0.46, 0.5, 1.42, 18, 2, true); g.translate(0, -0.62, 0); return g; })(),
  shortHem: (() => { const g = new THREE.TorusGeometry(0.5, 0.035, 6, 24); g.rotateX(Math.PI / 2); g.translate(0, -1.33, 0); return g; })(),
  neck: new THREE.CylinderGeometry(0.2, 0.24, 0.45, 12),
  head: (() => { const g = new THREE.SphereGeometry(0.4, 24, 18); g.scale(0.88, 1.08, 0.98); return g; })(),
  hair: (() => { const g = new THREE.SphereGeometry(0.415, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42); g.scale(0.9, 1.1, 1.0); return g; })(),
  band: new THREE.TorusGeometry(0.37, 0.05, 6, 24),
  delt: new THREE.SphereGeometry(0.3, 14, 12),
  upper: (() => { const g = new THREE.CapsuleGeometry(0.215, 1.0, 4, 12); g.translate(0, -0.6, 0); return g; })(),
  fore: (() => { const g = new THREE.CapsuleGeometry(0.175, 0.95, 4, 12); g.translate(0, -0.55, 0); return g; })(),
  hand: (() => { const g = new THREE.SphereGeometry(0.15, 12, 10); g.scale(0.75, 1.25, 0.55); g.translate(0, -0.14, 0); return g; })(),
  thigh: (() => { const g = new THREE.CapsuleGeometry(0.31, 1.25, 4, 12); g.translate(0, -0.78, 0); return g; })(),
  shin: (() => { const g = new THREE.CapsuleGeometry(0.215, 1.25, 4, 12); g.translate(0, -0.78, 0); return g; })(),
  sock: (() => { const g = new THREE.CylinderGeometry(0.2, 0.18, 0.55, 12); g.translate(0, -1.3, 0); return g; })(),
  shoe: (() => { const g = new THREE.BoxGeometry(0.42, 0.34, 1.0, 2, 1, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), y = p.getY(i); if (z > 0.3 && y > 0) p.setY(i, y - 0.1); } g.computeVertexNormals(); g.translate(0, -1.68, 0.2); return g; })(),
  sole: (() => { const g = new THREE.BoxGeometry(0.46, 0.1, 1.04); g.translate(0, -1.86, 0.2); return g; })(),
};

const texCache = {};
function jerseyTex(T, num, name) {
  const key = T.c + T.c2 + '|' + num + '|' + name; if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = T.c; g.fillRect(0, 0, 1024, 512);
  // side panels + trim at neck/armholes (top) and hem (bottom)
  const trim = T.c2; g.fillStyle = trim; g.fillRect(0, 488, 1024, 24); g.fillRect(0, 0, 1024, 26);
  g.globalAlpha = 0.35; g.fillRect(0, 0, 70, 512); g.fillRect(442, 0, 140, 512); g.fillRect(954, 0, 70, 512); g.globalAlpha = 1;
  // fabric shading
  const sh = g.createLinearGradient(0, 0, 0, 512); sh.addColorStop(0, 'rgba(255,255,255,0.10)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.25)'); g.fillStyle = sh; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; g.fillRect(Math.random() * 1024, Math.random() * 512, 2, 2); }
  g.textAlign = 'center'; g.lineJoin = 'round';
  // u=0.25 front, u=0.75 back (lathe phiStart = -PI/2)
  if (num !== undefined && num !== null && num !== '') {
    g.font = 'italic 900 230px "Barlow Condensed"'; g.lineWidth = 16; g.strokeStyle = trim; g.fillStyle = '#ffffff';
    for (const cx of [256, 768]) { g.strokeText(String(num), cx, 400); g.fillText(String(num), cx, 400); }
  }
  if (name) { g.font = 'italic 900 64px "Barlow Condensed"'; g.fillStyle = '#ffffff'; g.lineWidth = 8; g.strokeStyle = trim; g.strokeText(name, 768, 150); g.fillText(name, 768, 150); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache[key] = t; return t;
}

function shortsTex(T) {
  const key = 'shorts|' + T.c + T.c2; if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = T.c; g.fillRect(0, 0, 512, 256);
  g.fillStyle = T.c2; for (const x of [0, 248, 504]) g.fillRect(x - 10, 0, 20, 256); // side stripes
  const sh = g.createLinearGradient(0, 0, 0, 256); sh.addColorStop(0, 'rgba(255,255,255,0.08)'); sh.addColorStop(1, 'rgba(0,0,0,0.28)'); g.fillStyle = sh; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(Math.random() * 512, Math.random() * 256, 1, 8 + Math.random() * 20); } // fabric folds
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texCache[key] = t; return t;
}

export function makeRig(scene, T, num, name, seedKey, opts = {}) {
  const h = hash(seedKey ?? (name || '') + num + T.c);
  const skin = new THREE.MeshPhysicalMaterial({ color: skinColor(opts.skin, h) || SKIN[h % SKIN.length], roughness: 0.48, sheen: 0.4, sheenRoughness: 0.6, clearcoat: 0.15, clearcoatRoughness: 0.6 });
  const jersey = new THREE.MeshPhysicalMaterial({ map: jerseyTex(T, num, name), roughness: 0.62, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide });
  const shortsM = new THREE.MeshPhysicalMaterial({ map: shortsTex(T), roughness: 0.66, sheen: 0.25, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide });
  const sockM = new THREE.MeshStandardMaterial({ color: h % 3 === 0 ? 0x111111 : 0xf2f2f2, roughness: 0.8 });
  const shoeM = new THREE.MeshPhysicalMaterial({ color: [0x111111, 0xf5f5f5, new THREE.Color(T.c), 0x222222][h % 4], roughness: 0.4, clearcoat: 0.6 });
  const trimM = new THREE.MeshStandardMaterial({ color: new THREE.Color(T.c2), roughness: 0.6 });
  const soleM = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.6 });
  const hairM = new THREE.MeshStandardMaterial({ color: HAIR[h % HAIR.length], roughness: 0.95 });
  const M = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const J = (parent, x = 0, y = 0, z = 0) => { const j = new THREE.Group(); j.position.set(x, y, z); j.rotation.order = 'ZXY'; parent.add(j); return j; };

  const root = new THREE.Group(); scene.add(root);
  const pelvis = J(root, 0, 3.45, 0);
  M(G.shorts, shortsM, pelvis, 0, 0, 0);
  const spine = J(pelvis, 0, 0.1, 0);
  M(G.torso, skin, spine, 0, 0, 0);
  M(G.jersey, jersey, spine, 0, 0, 0);
  const neck = J(spine, 0, 2.15, 0); M(G.neck, skin, neck, 0, 0.18, 0);
  const head = J(neck, 0, 0.42, 0); M(G.head, skin, head, 0, 0.3, 0.02);
  if (h % 5 !== 0) M(G.hair, hairM, head, 0, 0.33, -0.01);
  if (h % 4 === 1) { const b = M(G.band, new THREE.MeshStandardMaterial({ color: h % 2 ? 0xffffff : new THREE.Color(T.c2), roughness: 0.7 }), head, 0, 0.46, 0.01); b.rotation.x = Math.PI / 2 + 0.12; }
  const arms = [-1, 1].map(s => {
    const sh = J(spine, s * 0.86, 1.86, 0); M(G.delt, skin, sh, 0, -0.05, 0);
    M(G.upper, skin, sh); const el = J(sh, 0, -1.2, 0); M(G.fore, skin, el); const wr = J(el, 0, -1.12, 0); M(G.hand, skin, wr);
    return { sh, el, wr, s };
  });
  const legs = [-1, 1].map(s => {
    const hip = J(pelvis, s * 0.34, -0.12, 0); M(G.thigh, skin, hip); M(G.shortLeg, shortsM, hip); M(G.shortHem, trimM, hip);
    const kn = J(hip, 0, -1.56, 0); M(G.shin, skin, kn); M(G.sock, sockM, kn); M(G.shoe, shoeM, kn); M(G.sole, soleM, kn);
    return { hip, kn, s };
  });
  return { g: root, root, pelvis, spine, neck, head, arms, legs };
}

// ---- poses: plain objects of joint angles; blend + apply ----
// keys: crouch (ft pelvis drops), lean (spine fwd), neck, twist, L/R arms: [shX, shZ, el], legs: [hipX, kn]
export const POSE = {
  stand:   { crouch: 0.05, lean: 0.05, neck: 0, la: [0.05, -0.12, -0.15], ra: [0.05, 0.12, -0.15], ll: [-0.05, 0.1], rl: [-0.05, 0.1] },
  ready:   { crouch: 0.45, lean: 0.3, neck: -0.15, la: [-0.35, -0.55, -0.6], ra: [-0.35, 0.55, -0.6], ll: [-0.55, 0.95], rl: [-0.55, 0.95] },
  gather:  { crouch: 0.75, lean: 0.25, neck: -0.2, la: [-1.0, -0.15, -1.7], ra: [-1.0, 0.15, -1.7], ll: [-0.8, 1.4], rl: [-0.8, 1.4] },
  rise:    { crouch: 0.0, lean: -0.02, neck: -0.25, la: [-2.55, -0.1, -1.6], ra: [-2.6, 0.12, -1.5], ll: [-0.05, 0.12], rl: [-0.05, 0.12] },
  release: { crouch: -0.05, lean: -0.05, neck: -0.25, la: [-2.4, -0.25, -0.9], ra: [-2.75, 0.05, -0.12], ll: [0.05, 0.25], rl: [-0.1, 0.35] },
  land:    { crouch: 0.4, lean: 0.12, neck: -0.1, la: [-0.6, -0.3, -0.5], ra: [-1.6, 0.1, -0.2], ll: [-0.45, 0.8], rl: [-0.45, 0.8] },
  layup:   { crouch: -0.1, lean: 0.0, neck: -0.3, la: [-0.9, -0.3, -1.2], ra: [-3.0, 0.08, -0.15], ll: [-1.5, 1.9], rl: [0.15, 0.2] },
  dunk:    { crouch: -0.1, lean: 0.15, neck: -0.35, la: [-2.7, -0.25, -0.3], ra: [-2.9, 0.15, -0.35], ll: [-0.9, 1.7], rl: [-0.3, 1.2] },
  block:   { crouch: -0.1, lean: 0.05, neck: -0.45, la: [-0.8, -0.6, -0.5], ra: [-3.05, 0.1, -0.05], ll: [-0.3, 0.6], rl: [-0.15, 0.35] },
  swat:    { crouch: -0.1, lean: 0.2, neck: -0.2, la: [-0.8, -0.7, -0.5], ra: [-2.1, 0.5, -0.05], ll: [-0.3, 0.6], rl: [-0.15, 0.35] },
  celebrate:{ crouch: 0.05, lean: -0.1, neck: -0.35, la: [-2.7, -0.55, -0.25], ra: [-2.7, 0.55, -0.25], ll: [-0.05, 0.1], rl: [-0.05, 0.1] },
  flex:    { crouch: 0.25, lean: 0.25, neck: 0.1, la: [-0.4, -1.4, -2.0], ra: [-0.4, 1.4, -2.0], ll: [-0.4, 0.6], rl: [-0.4, 0.6] },
  scream:  { crouch: 0.35, lean: 0.35, neck: -0.3, la: [-0.2, -0.9, -1.7], ra: [-0.2, 0.9, -1.7], ll: [-0.5, 0.8], rl: [-0.5, 0.8] },
  dejected:{ crouch: 0.1, lean: 0.25, neck: 0.55, la: [0.15, -0.55, -1.9], ra: [0.15, 0.55, -1.9], ll: [-0.1, 0.15], rl: [-0.1, 0.15] },
  hunch:   { crouch: 0.4, lean: 0.75, neck: 0.4, la: [-0.55, -0.1, -0.2], ra: [-0.55, 0.1, -0.2], ll: [-0.6, 0.6], rl: [-0.6, 0.6] },
  dribble: { crouch: 0.35, lean: 0.3, neck: -0.2, la: [-0.5, -0.3, -1.0], ra: [-0.55, 0.15, -0.55], ll: [-0.5, 0.8], rl: [-0.5, 0.8] },
};
const ARR = ['la', 'ra', 'll', 'rl'];
export function mix(a, b, k) {
  k = clamp(k); k = k * k * k * (k * (k * 6 - 15) + 10); /* smootherstep: no sudden starts/stops */ const o = {};
  for (const key of ['crouch', 'lean', 'neck', 'twist', 'bob', 'hipYaw']) o[key] = lerp(a[key] || 0, b[key] || 0, k);
  for (const key of ARR) o[key] = a[key].map((v, i) => lerp(v, b[key][i], k));
  return o;
}
// run cycle on top of a base pose: ph = phase (rad), amt 0..1
export function running(base, ph, amt) {
  const o = mix(base, base, 0); const s = Math.sin(ph), c2 = Math.max(0, Math.sin(ph + Math.PI / 2)), c3 = Math.max(0, Math.sin(ph - Math.PI / 2));
  o.ll = [o.ll[0] - s * 0.75 * amt, o.ll[1] + (0.25 + c3 * 1.3) * amt];
  o.rl = [o.rl[0] + s * 0.75 * amt, o.rl[1] + (0.25 + c2 * 1.3) * amt];
  o.la = [o.la[0] + s * 0.7 * amt, o.la[1], o.la[2] - 1.1 * amt];
  o.ra = [o.ra[0] - s * 0.7 * amt, o.ra[1], o.ra[2] - 1.1 * amt];
  o.lean += 0.22 * amt; o.crouch += 0.12 * amt - Math.abs(Math.cos(ph)) * 0.18 * amt;
  o.twist = (o.twist || 0) + Math.sin(ph) * 0.22 * amt;          // shoulders counter-rotate against the hips
  o.neck = (o.neck || 0) - 0.05 * amt;                          // eyes up, head steady
  o.bob = Math.abs(Math.sin(ph)) * 0.18 * amt;                   // body rises on each stride
  o.hipYaw = -Math.sin(ph) * 0.12 * amt;
  return o;
}
// subtle life on top of any pose: breathing, weight shift, head turns (t = seconds, seed = per player)
export function alive(o, t, seed = 0, amt = 1) {
  const r = mix(o, o, 0); const b = Math.sin(t * 1.9 + seed) * amt, w = Math.sin(t * 0.7 + seed * 2.1) * amt;
  r.lean = (r.lean || 0) + 0.025 * b; r.neck = (r.neck || 0) + 0.04 * Math.sin(t * 0.9 + seed * 3);
  r.twist = (r.twist || 0) + 0.06 * w; r.hipYaw = (r.hipYaw || 0) + 0.04 * w;
  r.la = [r.la[0] + 0.04 * b, r.la[1] - 0.03 * b, r.la[2] - 0.05 * b]; r.ra = [r.ra[0] + 0.04 * b, r.ra[1] + 0.03 * b, r.ra[2] - 0.05 * b];
  r.ll = [r.ll[0] - 0.05 * w, r.ll[1] + 0.06 * Math.max(0, w)]; r.rl = [r.rl[0] + 0.05 * w, r.rl[1] + 0.06 * Math.max(0, -w)];
  return r;
}
export function apply(p, o) {
  const ext = v => 0.12 + 1.56 * Math.cos(v[0]) + 1.91 * Math.cos(v[0] + v[1]);
  p.pelvis.position.y = Math.max(ext(o.ll), ext(o.rl)) - 0.02 + (o.bob || 0) * 0.5; p.pelvis.rotation.y = o.hipYaw || 0;
  p.spine.rotation.x = o.lean || 0; p.spine.rotation.y = o.twist || 0; p.neck.rotation.x = o.neck || 0;
  const A = [o.la, o.ra];
  p.arms.forEach((a, i) => { const v = A[i]; a.sh.rotation.x = v[0]; a.sh.rotation.z = v[1]; a.el.rotation.x = v[2]; a.wr.rotation.x = Math.min(0, v[2]) * 0.25; });
  const L = [o.ll, o.rl];
  p.legs.forEach((l, i) => { const v = L[i]; l.hip.rotation.x = v[0]; l.kn.rotation.x = v[1]; });
  // keep feet on the floor when crouching: approximate by sinking is handled by crouch + knee bend
}
// world position of a hand (for placing the ball)
const _v = new THREE.Vector3();
export function handPos(p, right = true) { p.g.updateMatrixWorld(true); const w = p.arms[right ? 1 : 0].wr; _v.set(0, -0.3, 0.12); return w.localToWorld(_v.clone()); }
