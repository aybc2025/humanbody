// The baby before birth: from one cell to week 38. Weeks 0 to 3 are drawn here with simple shapes;
// from week 3 the model in models/baby.bin takes over. It holds the same surface at thirteen ages,
// and the picture is always a blend of the two nearest ones, so growth is smooth.
import * as THREE from 'three';
import { MeshoptDecoder } from './lib/libs/meshopt_decoder.module.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, ss = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
export const along = (table, w) => { let i = 0; while (i < table.length - 2 && w > table[i + 1][0]) i++; const [a, b] = [table[i], table[i + 1]], k = clamp((w - a[0]) / (b[0] - a[0]), 0, 1); return a[1] + (b[1] - a[1]) * k; };
// How large it is drawn. The real change is far bigger, from 0.1 mm to 36 cm, so the first weeks are enlarged.
const DRAWN = [[0, .62], [1, .66], [2, .72], [3, .78], [5, .86], [8, 1], [13, 1.2], [22, 1.42], [38, 1.62]];
const SAC = [[1.6, .1], [2, .3], [3, .56], [4, .7], [8, .74], [13, .7], [22, .65], [38, .62]], SAC_Z = [[2, -.24], [3, -.2], [4.5, .02], [38, .06]];
const YOLK = [[1.5, .08], [2, .3], [3, .33], [4, .24], [6, .15], [8, .08], [9.5, .001]], YOLK_Z = [[2, .3], [3, .36], [5, .5], [9.5, .56]], YOLK_Y = [[2, 0], [3, -.05], [5, -.3], [9.5, -.34]];
const CORD = [[3.4, .012], [5, .04], [8, .04], [13, .03], [38, .026]], PLAC = [[3.4, .1], [6, .24], [13, .36], [38, .36]];

const HEAD = `attribute vec4 pA, pB; uniform float uMix, uGrow; uniform vec3 uCen;
vec3 oct(float w){ float r = floor(w * 32767. + .5); if (r < 0.) r += 65536.; vec2 e = vec2(mod(r, 256.), floor(r / 256.)); e = (e - step(127.5, e) * 256.) / 127.; vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }\n`;
function morphing(m, u) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); Object.assign(s.uniforms, u); s.vertexShader = HEAD + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(oct(pA.w), oct(pB.w), uMix) + 1e-5);').replace('#include <begin_vertex>', 'vec3 transformed = uCen + (mix(pA.xyz, pB.xyz, uMix) - uCen) * uGrow;'); };
  m.customProgramCacheKey = () => key + '-grow'; return m;
}
// Skin you can see through: clear in the middle, denser at the edge
function veil(color, thin, thick, rough = .5) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, transparent: true, depthWrite: false }), u = m.userData.u = { uSolid: { value: 0 }, uFade: { value: 1 }, uThin: { value: thin }, uThick: { value: thick } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSolid, uFade, uThin, uThick;').replace('#include <opaque_fragment>', 'float fr = pow(1. - abs(dot(normalize(vViewPosition), normal)), 1.8); outgoingLight += diffuseColor.rgb * vec3(.6, .2, .14) * fr; diffuseColor.a = mix(mix(uThin, uThick, fr), 1., uSolid) * uFade;\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'veil'; return m;
}

// Where the cells sit after each division
const SETS = (() => {
  const t = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]].map(p => V(...p).normalize());
  const cube = []; for (const y of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + (y > 0 ? .6 : 0); cube.push(V(Math.cos(a), y * .62, Math.sin(a)).normalize()); }
  const ball = (n, tw = 0) => Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996 + tw; return V(r * Math.cos(a), y, r * Math.sin(a)); });
  return { 1: [V()], 2: [V(-.5, .1, 0), V(.5, -.1, 0)], 4: t.map(p => p.multiplyScalar(.62)), 8: cube.map(p => p.multiplyScalar(.66)), 16: ball(16).map((p, i) => p.multiplyScalar(i % 5 === 2 ? .3 : .72)), 90: ball(90), };
})();
const STEPS = [[0, 1], [.18, 2], [.3, 4], [.43, 8], [.57, 16]], SIZE = { 1: 1, 2: .56, 4: .5, 8: .43, 16: .35 };

export function createBaby({ scene, solid, ghostMat, ids, U, reduced, lite }) {
  const root = new THREE.Group(), pickScene = new THREE.Scene(); root.position.set(0, .9, 0); root.visible = false; scene.add(root); pickScene.matrixWorldAutoUpdate = false;
  const mix = { value: 0 }, nodes = []; let W = null, head = null, key = -1, solidTo = 0, solidNow = 0, on = 0, onTo = 0;
  const ball = new THREE.SphereGeometry(1, 48, 32), small = new THREE.SphereGeometry(1, 24, 16), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(), S = V();
  const add = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; root.add(m); return m; };

  // --- weeks 0 to 3
  const cellMat = veil('#e2a293', .5, .95), cells = new THREE.InstancedMesh(small, cellMat, 110), nucMat = new THREE.MeshStandardMaterial({ color: '#8c3a4a', roughness: .5 }), nuc = new THREE.InstancedMesh(small, nucMat, 110); cellMat.depthWrite = true;
  for (const m of [cells, nuc]) { m.frustumCulled = false; root.add(m); } cells.renderOrder = 4; nuc.renderOrder = 3; nucMat.transparent = true;
  const shell = add(ball, ghostMat(), 7); shell.material.uniforms.c.value.setRGB(.34, .42, .46); shell.material.uniforms.k.value = 3.5;
  const disc = add(ball, veil('#e0998a', .8, 1), 4);
  // --- what surrounds it
  const sac = add(ball, ghostMat(), 9); sac.material.uniforms.c.value.setRGB(.16, .27, .33); sac.material.uniforms.k.value = 4.2; const yolk = add(ball, veil('#e6b95c', .55, .95), 4);
  const placMat = new THREE.MeshStandardMaterial({ color: '#7d2430', roughness: .55 }); placMat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; float lob = sin(position.x * 9. + sin(position.y * 7.) * 1.6) * sin(position.y * 8. + sin(position.x * 6.) * 1.4); transformed += normal * lob * .07;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat lob = sin(vO.x * 9. + sin(vO.y * 7.) * 1.6) * sin(vO.y * 8. + sin(vO.x * 6.) * 1.4); diffuseColor.rgb *= .8 + .4 * lob * .5;'); };
  const plac = add(ball, placMat, 0), cordMat = new THREE.MeshStandardMaterial({ color: '#c98f8c', roughness: .35 }), cord = add(new THREE.BufferGeometry(), cordMat, 0), vein = add(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: '#8e2436', roughness: .4 }), 0);
  plac.castShadow = cord.castShadow = cord.receiveShadow = plac.receiveShadow = true;

  // --- the model
  let skin = null, skinDepth = null;
  function attach(buf) {
    const d = new DataView(buf), n = d.getUint32(4, true); head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))); const vb = 8 + n, ib = vb + head.vb; W = head.weeks;
    for (const p of head.nodes) {
      const col = new Uint8Array(p.nv * 4); MeshoptDecoder.decodeVertexBuffer(col, p.nv, 4, new Uint8Array(buf, vb + p.v[0][0], p.v[0][1]));
      const at = W.map((_, i) => { const o = new Uint8Array(p.nv * 8), [a, l] = p.v[i + 1]; MeshoptDecoder.decodeVertexBuffer(o, p.nv, 8, new Uint8Array(buf, vb + a, l)); return new THREE.BufferAttribute(new Int16Array(o.buffer), 4, true); });
      const cen = at.map(a => { const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9], q = a.array; for (let i = 0; i < q.length; i += 4) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], q[i + k]); hi[k] = Math.max(hi[k], q[i + k]); } return V(...lo.map((x, k) => (x + hi[k]) / 65534)); });
      const ix = new Uint8Array(p.ni * 2); MeshoptDecoder.decodeIndexBuffer(ix, p.ni, 2, new Uint8Array(buf, ib + p.io, p.il));
      const g = new THREE.BufferGeometry(); g.setAttribute('tint', new THREE.BufferAttribute(col, 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(ix.buffer), 1)); g.boundingSphere = new THREE.Sphere(V(), 1);
      const u = { uMix: mix, uGrow: { value: 1 }, uCen: { value: V() } }, isSkin = p.id === 'skin', mat = morphing(isSkin ? veil('#d58d78', .15, .9) : solid(p.k), u), mesh = new THREE.Mesh(g, mat), node = { id: p.id, g, u, at, cen, mesh, mu: mat.userData.u, c: V(), grow: 0 };
      mesh.frustumCulled = false; mesh.scale.setScalar(head.r); mesh.castShadow = mesh.receiveShadow = !isSkin; mesh.customDepthMaterial = morphing(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), u); root.add(mesh);
      if (isSkin) { skin = node; mesh.renderOrder = 6; skinDepth = new THREE.Mesh(g, morphing(new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }), u)); skinDepth.frustumCulled = false; skinDepth.renderOrder = 5; skinDepth.scale.copy(mesh.scale); root.add(skinDepth); }
      const q = node.pick = new THREE.Mesh(g, morphing(new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB((ids.indexOf(p.id) + 1) / 255, 0, 0, THREE.LinearSRGBColorSpace), side: THREE.DoubleSide, toneMapped: false }), u)); q.frustumCulled = false; q.matrixAutoUpdate = q.matrixWorldAutoUpdate = false; pickScene.add(q); nodes.push(node);
    }
    key = -1;
  }

  const api = { root, pickScene, nodes, get ready() { return !!head; }, attach, born: () => 0, scale: 1, week: 0, show(v) { onTo = v ? 1 : 0; if (reduced) on = onTo; }, get on() { return on; }, solid(v) { solidTo = v ? 1 : 0; if (reduced) solidNow = solidTo; } };
  api.by = id => nodes.find(n => n.id === id); api.centre = (id, out) => out.copy(api.by(id).c).multiplyScalar(head.r * root.scale.x).add(root.position);

  function cellsAt(w) {
    const show = w < 2.05; cells.visible = nuc.visible = show; if (!show) return; let n = 0; const put = (m, i, p, sx, sy = sx, sz = sx, q = Q.identity()) => m.setMatrixAt(i, M.compose(p, q, S.set(sx, sy, sz)));
    const R = .42, hollow = ss(.62, .86, w), end = 1 - ss(1.55, 2, w);
    if (hollow <= 0) {
      let i = 0; while (i < STEPS.length - 1 && w >= STEPS[i + 1][0]) i++; const N = STEPS[i][1], a = SETS[N], b = SETS[N / 2], k = i ? ss(0, .075, w - STEPS[i][0]) : 1, r = lerp(i ? SIZE[N / 2] * .82 : SIZE[1], SIZE[N], k) * R * .92;
      for (; n < N; n++) { P.copy(a[n]); if (i) P.lerpVectors(b[Math.floor(n / 2)], a[n], .25 + .75 * k); P.multiplyScalar(R * (N > 2 ? 1.06 : 1)); put(cells, n, P, r); if (N === 1) continue; put(nuc, n, P, r * .3); }
      if (N === 1) { const d = .3 * (1 - ss(.02, .1, w)); for (let j = 0; j < 2; j++) { P.set((j ? 1 : -1) * d * R, d * .3 * (j ? -1 : 1) * R, 0); put(nuc, j, P, R * .17); } nuc.count = 2; } else nuc.count = N;
    } else {   // a hollow ball: a thin wall outside, and a small group of cells inside that becomes the baby
      const rr = R * lerp(.86, 1.12, ss(.7, 1.3, w)) * lerp(1, 1.3, ss(1.5, 2, w));
      for (; n < 90; n++) { P.copy(SETS[90][n]); Q.setFromUnitVectors(V(0, 0, 1), P); P.lerp(SETS[16][n % 16], 1 - hollow).multiplyScalar(rr); const f = lerp(.3, .14, hollow) * R; put(cells, n, P, lerp(.3, .23, hollow) * rr, lerp(.3, .23, hollow) * rr, f * .75, Q); put(nuc, n, P, .045 * R / .42 * .9 * end, undefined, undefined); }
      for (let j = 0; j < 14; j++, n++) { P.copy(SETS[16][j]).multiplyScalar(.2 * (1 - .3 * ss(1.4, 2, w))); P.z = P.z * lerp(1, .35, ss(1.2, 2, w)); P.z += lerp(0, -rr * .55, hollow) * end; put(cells, n, P, .1 * lerp(.6, 1, hollow)); put(nuc, n, P, .034 * hollow); }
      nuc.count = n;
    }
    cells.count = n; cells.instanceMatrix.needsUpdate = nuc.instanceMatrix.needsUpdate = true; cellMat.userData.u.uThin.value = lerp(.5, .1, hollow); cellMat.userData.u.uThick.value = lerp(.95, .5, hollow); cellMat.depthWrite = hollow <= 0; cellMat.userData.u.uFade.value = end; nucMat.opacity = end * lerp(1, .75, hollow);
  }
  let cordAt = -1;
  function cordFor(w) {
    const r = along(CORD, w) * ss(3.3, 3.9, w), vis = r > .002; cord.visible = vein.visible = plac.visible = vis; if (!vis) return; const rs = along(SAC, w), p = V(-.1, lerp(.05, .16, ss(5, 20, w)), 1).normalize(), pr = along(PLAC, w) * ss(3.3, 4.6, w);
    P.copy(p).multiplyScalar(rs * 1.0); P.z += along(SAC_Z, w); plac.position.copy(P); plac.quaternion.setFromUnitVectors(V(0, 0, 1), p); plac.scale.set(pr, pr, Math.max(.02, pr * .24));
    if (Math.abs(w - cordAt) < .06) return; cordAt = w; const nav = V(...[0, 1, 2].map(k => lerp(head.navel[key][k], head.navel[Math.min(key + 1, W.length - 1)][k], mix.value))), end = P.clone().addScaledVector(p, -pr * .2), bow = ss(6, 16, w), pts = [nav.clone().add(V(0, 0, -.03))];
    for (let i = 1; i < 8; i++) { const t = i / 8, q = nav.clone().lerp(end, t), s = Math.sin(t * Math.PI); q.x += (.26 * s + .06 * Math.sin(t * 9)) * bow + .03 * s; q.y += (-.16 * s + .07 * Math.sin(t * 8)) * bow; pts.push(q); } pts.push(end);
    const c = new THREE.CatmullRomCurve3(pts), twist = new THREE.CatmullRomCurve3(c.getSpacedPoints(70).map((q, i, l) => { const t = l[Math.min(i + 1, 70)].clone().sub(l[Math.max(i - 1, 0)]).normalize(), a = V(0, 1, 0).cross(t).normalize(), b = t.clone().cross(a), f = i / 70 * 26; return q.clone().addScaledVector(a, Math.cos(f) * r * .72).addScaledVector(b, Math.sin(f) * r * .72); }));
    cord.geometry.dispose(); vein.geometry.dispose(); cord.geometry = new THREE.TubeGeometry(c, 70, r, 10); vein.geometry = new THREE.TubeGeometry(twist, 110, r * .4, 7);
  }

  let last = -1;
  api.frame = (dt, week, beat) => {
    if (on !== onTo) on = clamp(on + Math.sign(onTo - on) * dt * 2.2, 0, 1); root.visible = on > .01; if (!root.visible) return false; const k = 1 - Math.exp(-dt * 6); solidNow += (solidTo - solidNow) * k; const w = api.week = week; let moved = Math.abs(w - last) > .002; last = w;
    api.scale = along(DRAWN, w); root.scale.setScalar(api.scale * (.9 + .1 * on)); root.position.y = .9 + (reduced ? 0 : Math.sin(U.t.value * .7) * .008); root.rotation.z = w < 3 && !reduced ? Math.sin(U.t.value * .5) * .05 : 0;
    cellsAt(w); const sh = 1 - ss(.72, .86, w); shell.visible = sh > .01; shell.scale.setScalar(lerp(.52, .6, 1 - sh)); shell.material.uniforms.a.value = sh * on;
    const into = head ? ss(2.75, 3.05, w) : 0, d = ss(1.5, 1.95, w) * (1 - into); disc.visible = d > .01; if (disc.visible) { const e = ss(2, 2.9, w); disc.scale.set(lerp(.2, .11, e), lerp(.22, .47, e), lerp(.05, .06, e)); disc.position.set(0, 0, lerp(.02, -.02, e)); disc.material.userData.u.uFade.value = d; }
    const rs = along(SAC, w), sa = ss(1.6, 2, w); sac.visible = sa > .01; sac.scale.set(rs * .96, rs, rs); sac.position.set(0, 0, along(SAC_Z, w)); sac.material.uniforms.a.value = sa * on * (lite ? .32 : .62);
    const ry = along(YOLK, w), ya = ss(1.5, 1.9, w); yolk.visible = ya > .01 && ry > .004; yolk.scale.setScalar(ry); yolk.position.set(0, along(YOLK_Y, w), along(YOLK_Z, w)); yolk.material.userData.u.uFade.value = ya;
    if (!head) { cord.visible = vein.visible = plac.visible = false; return moved; }
    let i = 0; while (i < W.length - 2 && w >= W[i + 1]) i++; mix.value = clamp((w - W[i]) / (W[i + 1] - W[i]), 0, 1); if (i !== key) { key = i; cordAt = -1; for (const n of nodes) { n.g.setAttribute('position', n.at[i]); n.g.setAttribute('pA', n.at[i]); n.g.setAttribute('pB', n.at[i + 1]); } }
    cordFor(w); for (const n of nodes) {
      n.c.lerpVectors(n.cen[i], n.cen[i + 1], mix.value); n.u.uCen.value.copy(n.c); let g = 1; const isSkin = n === skin;
      if (isSkin) { n.mesh.visible = skinDepth.visible = into > .01; n.mu.uFade.value = into; n.mu.uSolid.value = solidNow; skinDepth.visible = into > .6; const cast = solidNow > .5; if (n.mesh.castShadow !== cast) { n.mesh.castShadow = cast; moved = true; } }
      else { const b = api.born(n.id); g = ss(b - .05, b + .85, w) * into; n.mesh.visible = g > .01 && solidNow < .98; if (n.id === 'heart') { g *= 1 - .09 * beat; moved = true; } n.mu.uHeart.value.copy(root.position); }
      n.grow = g; n.u.uGrow.value = Math.max(g, .001); n.pick.visible = n.mesh.visible && (isSkin ? solidNow > .5 : g > .4);
    }
    return moved;
  };
  api.beforePick = () => { root.updateMatrixWorld(); for (const n of nodes) n.pick.matrixWorld.copy(n.mesh.matrixWorld); };
  return api;
}
