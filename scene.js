// The two bodies: loading, look, layers, pulling apart, picking, camera, heartbeat.
import * as THREE from 'three';
import { OrbitControls } from './lib/controls/OrbitControls.js';
import { MeshoptDecoder } from './lib/libs/meshopt_decoder.module.js';
import { EffectComposer } from './lib/postprocessing/EffectComposer.js';
import { RenderPass } from './lib/postprocessing/RenderPass.js';
import { createBaby } from './baby.js';
import { OutputPass } from './lib/postprocessing/OutputPass.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp;
export const LAYERS = ['skin', 'muscle', 'vessel', 'organ', 'bone'];
// What is solid when a layer is on top. Everything above it is gone; the skin stays as an outline.
const SHOW = {
  skin: ['skin'], muscle: ['muscle', 'bone'], vessel: ['vessel', 'nerve', 'node', 'bone', 'organ'],
  organ: ['organ', 'vessel'], bone: ['bone'],
};
const GHOST = { skin: [], muscle: [], vessel: ['skin'], organ: ['skin', 'bone'], bone: ['skin'] };
// In the organ layer the long vessels of the limbs only get in the way
const ORGAN_VESSELS = ['aorta', 'cava', 'pulmonary'];
// Muscles that lie under others: they are shown on the bare skeleton
const DEEP = new Set(['diaphragm', 'mpsoas', 'mpelvic', 'mintercostal', 'mback', 'mrotator', 'mserratus', 'mjaw']);
const VIEW = { mback: [.1, .1, -1], mtrap: [.2, .25, -1], mlat: [.6, .1, -1], mglute: [.45, .1, -1], mham: [.25, .1, -1], mcalf: [.35, .1, -1], mtriceps: [.5, .1, -1], mrotator: [.35, .2, -1], shoulderblade: [.3, .2, -1], spinalcord: [.6, .1, -.9], kidneys: [.35, .1, -1], adrenals: [.35, .2, -1], cerebellum: [.7, .1, -.9], sacrum: [.4, .05, -1], lowback: [.8, .1, -.8], chestbones: [.8, .1, -.8], neckbones: [.9, .1, -.5], discs: [.9, .1, -.6], footbones: [.7, .45, .8], mfoot: [.7, .45, .8], cerebrum: [.7, .35, .8], brainstem: [1, .1, .2], pituitary: [.9, .1, .5], innerear: [.9, .1, .5], palate: [.5, -.25, 1], pelvis: [.3, .3, 1], mpelvic: [.3, .9, .8], tongue: [.8, .1, .8], esophagus: [.8, .1, .7], handbones: [.1, .1, 1], rectum: [.8, .15, .7], prostate: [.8, .2, .8], vesicles: [.6, .2, -1] };
const ROUGH = { bone: .62, tooth: .22, cart: .35, muscle: .46, skin: .55, organ: .38, wet: .26, heart: .3, brain: .4, nerve: .5, artery: .32, vein: .34, lung: .5, fat: .45, breast: .5, node: .4, eye: .12 };

function parse(buf) {
  const d = new DataView(buf), n = d.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n))), vb = 8 + n, ib = vb + head.vb;
  for (const p of head.nodes) {
    const raw = new Uint8Array(p.nv * 16); MeshoptDecoder.decodeVertexBuffer(raw, p.nv, 16, new Uint8Array(buf, vb + p.vo, p.vl));
    const s = new Uint16Array(raw.buffer), pos = new Uint16Array(p.nv * 4), fib = new Uint16Array(p.nv * 2), nor = new Int8Array(p.nv * 4), tint = new Uint8Array(p.nv * 4), b = new Int8Array(raw.buffer);
    for (let i = 0; i < p.nv; i++) { const a = i * 8, c = i * 16, o = i * 4; pos[o] = s[a]; pos[o + 1] = s[a + 1]; pos[o + 2] = s[a + 2]; fib[i * 2] = s[a + 3]; fib[i * 2 + 1] = raw[c + 15] * 257; nor[o] = b[c + 8]; nor[o + 1] = b[c + 9]; nor[o + 2] = b[c + 10]; tint[o] = raw[c + 12]; tint[o + 1] = raw[c + 13]; tint[o + 2] = raw[c + 14]; tint[o + 3] = 255; }
    const wide = p.nv > 65535, ix = new Uint8Array(p.ni * (wide ? 4 : 2)); MeshoptDecoder.decodeIndexBuffer(ix, p.ni, wide ? 4 : 2, new Uint8Array(buf, ib + p.io, p.il));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 4, true)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('tint', new THREE.BufferAttribute(tint, 4, true)); g.setAttribute('fib', new THREE.BufferAttribute(fib, 2, true));
    g.setIndex(new THREE.BufferAttribute(wide ? new Uint32Array(ix.buffer) : new Uint16Array(ix.buffer), 1)); g.boundingSphere = new THREE.Sphere(V().fromArray(p.hi).sub(V().fromArray(p.lo)).multiplyScalar(.5 / p.sz), V().fromArray(p.hi).sub(V().fromArray(p.lo)).length() * .5 / p.sz * 1.05); p.geo = g;
  }
  return head;
}

const NOISE = `float hh(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }`;

export async function createBodies(canvas, opts) {
  const { lite, onProgress, reduced } = opts, base = new URL('.', import.meta.url).href; await MeshoptDecoder.ready;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: lite, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  let pr = Math.min(devicePixelRatio || 1, lite ? 1.5 : 2);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .02, 60), controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: .07, minDistance: .12, maxDistance: 12, rotateSpeed: .7, zoomSpeed: .9, panSpeed: .8, zoomToCursor: true });
  camera.position.set(1, 1, 5); controls.target.set(0, .9, 0);   // a flight needs a real distance to start from

  // --- the room: a lit backdrop, a soft floor, three lamps
  const back = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { asp: { value: 1 }, c: { value: new THREE.Vector2(.5, .56) } }, vertexShader: 'varying vec2 u; void main(){ u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: `varying vec2 u; uniform float asp; uniform vec2 c; ${NOISE} void main(){ vec2 p = (u - c) * vec2(asp, 1.); float r = length(p * vec2(.8, 1.)); vec3 a = vec3(.028, .083, .078), b = vec3(.0035, .0125, .0125); vec3 k = mix(a, b, smoothstep(0., .95, r)); k += (hh(gl_FragCoord.xy) - .5) * .0022; gl_FragColor = vec4(k, 1.); ${lite ? '\n#include <colorspace_fragment>\n' : ''} }` }));
  back.frustumCulled = false; back.renderOrder = -10; scene.add(back);
  { const es = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 p; float bx(vec3 d, vec3 c, float w){ return smoothstep(w, w * .55, distance(d, normalize(c))); } void main(){ vec3 d = normalize(p); vec3 k = mix(vec3(.05, .07, .07), vec3(.34, .38, .38), smoothstep(-.6, .9, d.y)); k += bx(d, vec3(.7, .8, .9), .55) * vec3(3.4, 3.2, 3.) + bx(d, vec3(-1., .35, .5), .5) * vec3(.8, 1., 1.05) + bx(d, vec3(-.3, .5, -1.), .5) * vec3(.9, 1.5, 1.4); gl_FragColor = vec4(k, 1.); }' })); es.add(m); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, .015).texture; pm.dispose(); scene.environmentIntensity = .62; }
  const key = new THREE.DirectionalLight('#fff3e6', 2.5); key.castShadow = true; key.shadow.mapSize.setScalar(lite ? 2048 : 4096); key.shadow.bias = -.0004; key.shadow.normalBias = .0035; key.shadow.radius = 3; scene.add(key, key.target);
  const rimL = new THREE.DirectionalLight('#7fe6d8', 1.5), fill = new THREE.DirectionalLight('#cfe2e4', .35); scene.add(rimL, rimL.target, fill, fill.target);
  const floor = new THREE.Group(); scene.add(floor);
  const discs = {}; const disc = () => { const m = new THREE.Mesh(new THREE.CircleGeometry(.62, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { a: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = position.xz / .62; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 u; uniform float a; void main(){ float r = length(u); vec2 q = u * vec2(1.7, 2.6); float s = exp(-dot(q, q) * 2.2) * .6; float ring = smoothstep(.012, 0., abs(r - .93)) * .30 + smoothstep(.006, 0., abs(r - .985)) * .16; gl_FragColor = vec4(mix(vec3(0.), vec3(.45, .9, .84), ring), max(s * (1. - r), ring) * a); ${lite ? '\n#include <colorspace_fragment>\n' : ''} }` })); floor.add(m); return m; };

  // --- materials
  const U = { t: { value: 0 }, pulse: { value: 0 }, beat: { value: 0 }, flow: { value: 0 }, sel: { value: new THREE.Color('#5ff0dc') } };
  function solid(kind) {
    const m = new THREE.MeshStandardMaterial({ roughness: ROUGH[kind] ?? .45, metalness: 0, side: ['muscle', 'fat', 'cart', 'organ', 'lung', 'heart'].includes(kind) ? THREE.DoubleSide : THREE.FrontSide }); m.shadowSide = THREE.DoubleSide; m.forceSinglePass = true;
    const u = m.userData.u = { uApp: { value: 1 }, uSel: { value: 0 }, uHeart: { value: V() } }; const K = { muscle: 1, artery: 2, vein: 3, nerve: 4, bone: 5, skin: 6, heart: 7 }[kind] || 0;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u, { uT: U.t, uPulse: U.pulse, uFlow: U.flow, uC: U.sel });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tint; attribute vec2 fib; varying vec4 vTint; varying vec2 vFib; varying vec3 vP, vL;').replace('#include <project_vertex>', '#include <project_vertex>\nvTint = tint; vFib = fib; vL = (modelMatrix * vec4(transformed, 1.)).xyz; vP = vL;');
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (!(dot(normal, normal) > .1)) { normal = normalize(vViewPosition); }').replace('#include <common>', `#include <common>\nvarying vec4 vTint; varying vec2 vFib; varying vec3 vP, vL; uniform float uApp, uSel, uT, uPulse, uFlow; uniform vec3 uC, uHeart; ${NOISE} float relief = 0.;`)
        .replace('#include <color_fragment>', `if (uApp < .999 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) >= uApp) discard;
          diffuseColor.rgb = vTint.rgb * vTint.rgb;
          ${K === 1 ? `{ float q = vFib.x * .6 * 900., w = dot(vP, vec3(31., 17., 23.)); float far = clamp(1.6 - fwidth(q) * 1.4, 0., 1.); float s = (vn(vec2(q, w)) * .6 + vn(vec2(q * 2.7, w * 1.7)) * .4) - .5; diffuseColor.rgb *= 1. + s * .55 * far * (.35 + .65 * vFib.y); float big = vn(vec2(vFib.x * .6 * 130., w * .5)) - .5; diffuseColor.rgb *= 1. + big * .3; relief = s * .00028 * far; }` : ''}
          ${K === 5 ? 'diffuseColor.rgb *= .93 + .14 * vn(vP.xy * 260. + vP.z * 190.); relief = vn(vP.xy * 900. + vP.z * 700.) * .00005;' : ''}
          ${K === 6 ? 'diffuseColor.rgb *= .95 + .1 * vn(vP.xy * 40. + vP.z * 33.); relief = vn(vP.xy * 1500. + vP.z * 1300.) * .00006;' : ''}`)
        .replace('#include <normal_fragment_maps>', ![1, 5, 6].includes(K) ? '#include <normal_fragment_maps>' : `#include <normal_fragment_maps>\n { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float de = dot(sx, r1); vec3 gr = sign(de) * (dFdx(relief) * r1 + dFdy(relief) * r2); vec3 nn = abs(de) * normal - gr; if (dot(nn, nn) > 1e-30) normal = normalize(nn); }`)
        .replace('#include <opaque_fragment>', `float fr = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.4);
          ${K === 6 ? 'outgoingLight += diffuseColor.rgb * vec3(.55, .16, .1) * fr;' : ''}
          ${K === 2 ? 'outgoingLight += vec3(1., .16, .1) * uFlow * pow(max(0., 1. - abs(fract(uPulse - distance(vP, uHeart) * .55) - .5) * 5.), 2.) * .9;' : ''}
          ${K === 3 ? 'outgoingLight += vec3(.18, .3, 1.) * uFlow * pow(max(0., 1. - abs(fract(uPulse * .5 + distance(vP, uHeart) * .9) - .5) * 5.), 2.) * .55;' : ''}
          ${K === 4 ? 'outgoingLight += vec3(1., .85, .3) * uFlow * step(.985, fract(uT * .55 - distance(vP, uHeart) * 1.1 + vn(vP.xz * 60.) * .5)) * 1.4;' : ''}
          outgoingLight = mix(outgoingLight, outgoingLight * vec3(.9, 1.04, 1.03) + uC * (.015 + .62 * fr), max(uSel, 0.)); outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(.3, .55, .15))) * vec3(.40, .52, .50), max(-uSel, 0.));
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'b' + K; return m;
  }
  const ghostMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.FrontSide, toneMapped: false, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 }, c: { value: new THREE.Color(.16, .46, .43) }, k: { value: 2.6 } },
    vertexShader: 'varying vec3 n, v; void main(){ vec4 w = modelViewMatrix * vec4(position, 1.); v = -normalize(w.xyz); n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * w; }', fragmentShader: `uniform vec3 c; uniform float a, k; varying vec3 n, v; void main(){ float f = 1. - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(c * (.05 + pow(f, k)) * a, 1.); ${lite ? '\n#include <colorspace_fragment>\n' : ''} }` });

  // --- a body
  const bodies = {}, ids = [], pickScene = new THREE.Scene(); pickScene.matrixWorldAutoUpdate = false;
  const got = {}, sizes = opts.sizes; const file = s => `models/body-${s}-${lite ? 'lite' : 'hd'}.bin`;
  async function download(s, tell) { const r = await fetch(base + file(s)); if (!r.ok) throw new Error(file(s) + ' ' + r.status); const parts = [], rd = r.body.getReader(); got[s] = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got[s] += value.length; tell?.(); } return new Blob(parts).arrayBuffer(); }
  async function load(s, tell) {
    const head = parse(await download(s, tell)), root = new THREE.Group(), b = { sex: s, root, nodes: [], by: {}, x: 0, xTo: 0, on: 1, onTo: 1, layer: 'organ' }; root.name = s; scene.add(root);
    const lo = V(9, 9, 9), hi = V(-9, -9, -9);
    for (const p of head.nodes) {
      const mat = solid(p.k), mesh = new THREE.Mesh(p.geo, mat), a = V().fromArray(p.lo), z = V().fromArray(p.hi), n = { ...p, mesh, u: mat.userData.u, a, c: a.clone().add(z).multiplyScalar(.5), size: z.clone().sub(a), app: 0, want: 0, gh: 0, ghWant: 0, sel: 0, off: V(), body: b };
      mesh.position.copy(a); mesh.scale.setScalar(p.sz); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh); mesh.visible = false; lo.min(a); hi.max(z);
      const g = n.ghost = new THREE.Mesh(p.geo, ghostMat()); g.position.copy(a); g.scale.copy(mesh.scale); g.visible = false; g.renderOrder = p.id === 'skin' ? 6 : 5; if (p.id !== 'skin') { g.material.uniforms.k.value = 1.5; g.material.uniforms.c.value.setRGB(.13, .19, .18); } root.add(g);
      if (!ids.includes(p.id)) ids.push(p.id); const q = n.pick = new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB((ids.indexOf(p.id) + 1) / 255, s === 'm' ? 1 : 0, 0, THREE.LinearSRGBColorSpace), side: THREE.DoubleSide, toneMapped: false })); q.matrixAutoUpdate = q.matrixWorldAutoUpdate = false; pickScene.add(q);
      b.nodes.push(n); (b.by[p.id] ||= []).push(n);
    }
    b.lo = lo; b.hi = hi; b.h = hi.y - lo.y; b.heart = b.by.heart[0].c.clone(); b.spine = b.by.chestbones[0].c.z;
    for (const n of b.nodes) explodeOffset(n, b); root.position.y = -lo.y; const d = discs[s] = disc(); d.position.y = .001; bodies[s] = b; return b;
  }
  // Pulled apart: muscles move away from the bone, organs come forward and spread, the skin steps back
  function explodeOffset(n, b) {
    const c = n.c, dx = c.x, dz = c.z - b.spine - .03, r = Math.hypot(dx, dz) || 1, o = n.off, mid = b.heart.y - .17, L = n.l;
    if (L === 'skin') o.set(0, 0, -.75); else if (L === 'bone') { o.set(dx * .28, (c.y - mid) * .1, 0); if (n.id === 'ribs' || n.id === 'sternum') o.z += n.id === 'ribs' ? .02 : .2; if (n.id === 'jaw') o.set(0, -.05, .1); }
    else if (L === 'muscle') o.set(dx * .55 + dx / r * .1, (c.y - mid) * .12, dz / r * .3 + (c.z > b.spine + .06 ? .18 : -.12)); else if (L === 'nerve') o.set(0, 0, -.42); else if (L === 'vessel') o.set(0, 0, ORGAN_VESSELS.includes(n.id) ? .34 : -.24); else if (L === 'node') o.set(0, 0, -.55);
    else { const up = c.y > b.heart.y + .13; o.set(dx * (up ? 1.1 : 1.6), (c.y - mid) * (up ? .16 : .95), .5 + dz * 1.4); const x = { stomach: [.22, .02], liver: [-.2, .06], pancreas: [.3, -.05], omentum: [0, -.3, .35], colon: [0, -.12, .16], smallint: [0, -.1, .02], heart: [.02, .02, .12], esophagus: [-.02, .1, -.2], spleen: [.12, 0], kidneys: [0, -.02, -.3], bladder: [0, -.12, .15], uterus: [0, -.08, .25], thymus: [0, .12, .2], breasts: [0, 0, .35], trachea: [0, .12, .06], larynx: [0, .1, .12], cerebrum: [0, .16, 0], cerebellum: [0, .02, -.7], brainstem: [0, -.05, -.45], spinalcord: [0, 0, -.95], tongue: [0, -.03, .12], palate: [0, 0, .06], prostate: [0, -.2, .1] }[n.id]; if (x) { o.x += x[0]; o.y += x[1]; o.z += x[2] || 0; } }
  }

  const st = { explode: 0, explodeTo: 0, sel: null, hover: null, group: null, isolate: false, week: 99, bpm: 70, breaths: 14, alive: true, flow: 0 };
  const total = () => ['f', 'm'].reduce((a, s) => a + sizes[file(s)], 0), tell = () => onProgress(Object.values(got).reduce((a, b) => a + b, 0), total());
  await load('f', tell); await load('m', tell);
  const api = { renderer, scene, camera, controls, state: st, bodies, ids, U, lite }; let who = 'both'; api.who = () => who;

  // --- which pieces are solid, outlined or gone
  let dirty = 3;
  const inLayer = (n, L) => SHOW[L].includes(n.l) && !(L === 'organ' && n.l === 'vessel' && !ORGAN_VESSELS.includes(n.id)) && !(L === 'organ' && n.id === 'omentum') && !(n.id === 'breasts' && L !== 'organ' && L !== 'vessel') || (n.l === 'fat' && L === 'vessel') || (['eyes', 'larynx', 'trachea', 'nose', 'salivary', 'tongue'].includes(n.id) && L !== 'bone' && L !== 'skin') || (n.l === 'breast' && L === 'muscle');
  function update() {
    for (const b of Object.values(bodies)) for (const n of b.nodes) {
      let on, gh = false; const L = b.layer;
      if (st.week < 90) on = false;   // before birth: the grown bodies step aside for the baby
      else if (st.group) { on = st.group.includes(n.id); gh = !on && (n.l === 'skin' || (n.l === 'bone' && !st.group.some(i => b.by[i]?.[0].l === 'bone'))); }
      else if (st.sel && b.by[st.sel]) {
        const s = b.by[st.sel][0]; on = n.id === st.sel;
        if (!st.isolate) { if (!on) { if (s.l === 'bone') on = n.l === 'bone'; else if (s.l === 'muscle') on = DEEP.has(s.id) ? n.l === 'bone' : n.l === 'muscle' || n.l === 'bone'; else if (s.l === 'skin') on = false; else if (s.l === 'vessel' && !ORGAN_VESSELS.includes(s.id) || s.l === 'nerve') on = n.id === 'heart' && s.l === 'vessel' || ['cerebrum', 'spinalcord'].includes(n.id) && s.l === 'nerve'; } gh = !on && (n.l === 'skin' || n.l === 'bone' && s.l !== 'skin'); }
      } else { on = inLayer(n, L); gh = !on && GHOST[L].includes(n.l); }
      if (st.hover === n.id && !on && st.group) gh = true;
      n.want = on ? 1 : 0; const front = !!(st.sel || st.group); n.mesh.material.transparent = front; n.mesh.renderOrder = front ? 8 : 0; /* what you chose is drawn over the outlines, not behind them */ n.ghWant = gh ? 1 : 0; n.selWant = n.id === st.sel ? (st.isolate ? 0 : 1) : n.id === st.hover ? .55 : st.sel && on && !st.isolate ? -.75 : 0;
    }
    dirty = 3;
  }
  api.born = () => 0; api.update = update;
  api.setLayer = (L, s) => { for (const b of Object.values(bodies)) if (!s || b.sex === s) b.layer = L; update(); };
  api.layer = () => { const l = shown().map(b => b.layer); return l.every(x => x === l[0]) ? l[0] : null; };
  const shown = () => Object.values(bodies).filter(b => who === 'both' || b.sex === who);
  api.setWho = w => { who = w; const gap = .56 * (1 + .5 * st.explodeTo); for (const b of Object.values(bodies)) { b.onTo = w === 'both' || w === b.sex ? 1 : 0; b.xTo = w === 'both' ? (b.sex === 'f' ? -gap : gap) : 0; if (reduced || !b.placed) { b.x = b.xTo; b.on = b.onTo; b.placed = 1; } } dirty = 3; };
  api.spread = v => { st.explodeTo = v; for (const b of Object.values(bodies)) b.xTo = who === 'both' ? (b.sex === 'f' ? -1 : 1) * .56 * (1 + .5 * v) : 0; }; api.has = (id, s) => !!bodies[s].by[id];
  api.select = (id, iso = false) => { st.sel = id; st.isolate = !!id && iso; update(); }; api.isolate = v => { st.isolate = v && !!st.sel; update(); };
  api.hover = id => { if (id !== st.hover) { st.hover = id; update(); return true; } }; api.group = g => { st.group = g?.length ? g : null; update(); }; api.setWeek = w => { const turn = (st.week < 90) !== (w < 90); st.week = w; if (turn) { baby.show(w < 90); update(); } };
  const baby = api.baby = createBaby({ scene, solid, ghostMat, ids, U, reduced, lite }); let asked = null; const growing = () => st.week < 90;
  api.loadBaby = () => asked ||= fetch(base + 'models/baby.bin').then(r => { if (!r.ok) throw new Error('baby.bin ' + r.status); return r.arrayBuffer(); }).then(b => { baby.attach(b); dirty = 3; }).catch(e => { asked = null; throw e; });
  // Where a part is, for its label
  api.centre = (q, out) => { if (q.sex === 'b') return baby.centre(q.id, out); const b = bodies[q.sex], n = b.by[q.id][0]; return out.copy(n.c).add(b.root.position).addScaledVector(n.off, st.explode); };

  // --- picking and labels: draw part numbers into a tiny picture
  const rt1 = new THREE.WebGLRenderTarget(1, 1), PW = 200, PH = 150, rtL = new THREE.WebGLRenderTarget(PW, PH), bufL = new Uint8Array(PW * PH * 4), buf1 = new Uint8Array(4); let W = 1, H = 1, ox = 0, oy = 0, cx = 0, cy = 0;
  const applyOffset = () => camera.setViewOffset(W, H, cx, cy, W, H);
  function drawIds(rt) { if (growing()) baby.beforePick(); else for (const b of Object.values(bodies)) for (const n of b.nodes) { n.pick.visible = n.mesh.visible && n.want === 1 && n.app > .5 && b.on > .5; if (n.pick.visible) n.pick.matrixWorld.copy(n.mesh.matrixWorld); } const need = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false; renderer.setRenderTarget(rt); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(growing() ? baby.pickScene : pickScene, camera); renderer.setRenderTarget(null); renderer.shadowMap.needsUpdate = need; }
  api.pick = (x, y) => { camera.setViewOffset(W, H, cx + x - .5, cy + y - .5, 1, 1); camera.updateMatrixWorld(); drawIds(rt1); renderer.readRenderTargetPixels(rt1, 0, 0, 1, 1, buf1); applyOffset(); return buf1[0] ? { id: ids[buf1[0] - 1], sex: growing() ? 'b' : buf1[1] > 128 ? 'm' : 'f' } : null; };
  // For every part that can be seen: the middle of what is visible of it
  api.seen = () => {
    applyOffset(); drawIds(rtL); renderer.readRenderTargetPixels(rtL, 0, 0, PW, PH, bufL); const m = new Map();
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const i = (y * PW + x) * 4, v = bufL[i]; if (!v) continue; const k = v * 2 + (bufL[i + 1] > 128); let q = m.get(k); if (!q) m.set(k, q = { n: 0, x: 0, y: 0, id: ids[v - 1], sex: growing() ? 'b' : bufL[i + 1] > 128 ? 'm' : 'f', px: [] }); q.n++; q.x += x; q.y += y; if (q.n % 7 === 1) q.px.push(x, y); }
    return [...m.values()].map(q => { const mx = q.x / q.n, my = q.y / q.n; let b = 1e9, bx = 0, by = 0; for (let i = 0; i < q.px.length; i += 2) { const d = (q.px[i] - mx) ** 2 + (q.px[i + 1] - my) ** 2; if (d < b) { b = d; bx = q.px[i]; by = q.px[i + 1]; } } return { id: q.id, sex: q.sex, n: q.n, x: (bx + .5) / PW * W, y: (1 - (by + .5) / PH) * H }; }).sort((a, b) => b.n - a.n);
  };
  api.setOffset = (x, y) => { ox = x; oy = y; };

  // --- camera flights
  let fly = null; const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  api.flyTo = (pos, target, ms = 1500) => { if (reduced) { fly = null; camera.position.copy(pos); controls.target.copy(target); controls.enabled = true; controls.update(); return; } const s0 = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)), s1 = new THREE.Spherical().setFromVector3(pos.clone().sub(target)); let d = s1.theta - s0.theta; d = ((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; s0.radius = Math.max(s0.radius, .01); s1.radius = Math.max(s1.radius, .01); fly = { t: 0, ms, s0, s1, d, a: controls.target.clone(), b: target.clone() }; controls.enabled = false; };
  const boxOf = (list, wantSex) => { const lo = V(99, 99, 99), hi = V(-99, -99, -99); for (const b of shown()) { if (wantSex && b.sex !== wantSex) continue; for (const n of b.nodes) if (list.includes(n.id)) { const o = V(b.xTo, b.root.position.y, 0).addScaledVector(n.off, st.explodeTo); lo.min(n.a.clone().add(o)); hi.max(V().fromArray(n.hi).add(o)); } } return lo.x > hi.x ? null : [lo, hi]; };
  const free = () => [Math.max(.3, 1 - 2 * Math.abs(ox) / W), Math.max(.35, 1 - 2 * Math.abs(oy) / H)];
  function frameBox([lo, hi], dir, pad, ms, far = 8) { const c = lo.clone().add(hi).multiplyScalar(.5), s = hi.clone().sub(lo), [fx, fy] = free(), k = 2 * Math.tan(camera.fov * Math.PI / 360), v = V(...dir).normalize(), wide = Math.abs(v.z) * s.x + Math.abs(v.x) * s.z, d = Math.max((s.y + .3 * Math.abs(v.y) * s.z) / (k * fy), wide / (k * fx * W / H)) * pad + (Math.abs(v.z) * s.z + Math.abs(v.x) * s.x) / 2; api.flyTo(c.clone().addScaledVector(v, clamp(d, .16, far)), c, ms); }
  // A single sex is enough to look at one organ: both bodies would leave it tiny
  api.focus = (list, dir, pad = 1.35, ms, sex) => { let b = boxOf(list, sex === 'both' ? null : sex || (who === 'both' ? (list.length === 1 && !bodies.f.by[list[0]] ? 'm' : 'f') : null)); if (!b) return; const big = b[1].y - b[0].y > .5; if (who === 'both' && big && !sex) { const d = dir || VIEW[list[0]] || [.26, .06, 1]; if (list.length === 1 || b[1].y - b[0].y > 1.1) { api.home(ms, [d[0] * .6, d[1] * .5, d[2]]); return; } b = boxOf(list) || b; b[0].x = Math.min(b[0].x, -.8); b[1].x = Math.max(b[1].x, .85); } let v = dir || VIEW[list[0]]; const n = bodies[who === 'm' ? 'm' : 'f'].by[list[0]]?.[0]; if (!v) v = [.42, .1, 1]; if (big) v = [v[0] * .6, v[1] * .5, v[2]]; frameBox(b, v, n && n.size.length() < .1 ? pad * 1.7 : pad, ms); };
  api.home = (ms, dir = [.26, .06, 1]) => { if (growing()) { frameBox([V(-.7, -.1, -.95), V(.7, 1.9, 1)], [1, .1, .55], W < H ? 1.2 : 1.04, ms, 12); return; } const e = st.explodeTo, l = shown(), lo = V(99, 0, -.2), hi = V(-99, 0, .2); for (const b of l) { const x = b.xTo; lo.x = Math.min(lo.x, x + b.lo.x * (1 + .25 * e)); hi.x = Math.max(hi.x, x + b.hi.x * (1 + .25 * e)); hi.y = Math.max(hi.y, b.h * (1 + .17 * e)); } lo.y -= .04 * (1 + 2 * e); frameBox([lo, hi], dir, W < H ? 1.3 : 1.07, ms); };
  controls.addEventListener('start', () => { fly = null; controls.enabled = true; api.onUser?.(); }); const stop = () => { if (fly) { fly = null; controls.enabled = true; } }; canvas.addEventListener('pointerdown', stop, true); canvas.addEventListener('wheel', stop, { capture: true, passive: true });

  let composer = null; if (!lite) { composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, camera)); composer.addPass(new OutputPass()); }
  api.resize = () => { const r = canvas.parentElement.getBoundingClientRect(); W = Math.max(1, r.width | 0); H = Math.max(1, r.height | 0); renderer.setPixelRatio(pr); renderer.setSize(W, H, false); camera.aspect = W / H; back.material.uniforms.asp.value = W / H; applyOffset(); composer?.setPixelRatio(pr); composer?.setSize(W, H); dirty = 3; };

  // --- each frame
  let dim = 1, last = performance.now(), ex = 0, phase = 0, breath = 0, frames = 0, slow = 0; const tmp = V(), ls = V();
  api.phase = () => [phase, breath];
  api.frame = (now, forced) => {
    const dt = forced ?? clamp((now - last) / 1000, 0, .1); last = now; const k = r => (reduced ? 1 : 1 - Math.exp(-dt * r));
    U.t.value += dt; if (st.alive && !reduced) { phase += dt * st.bpm / 60; breath += dt * st.breaths / 60; } U.pulse.value = phase; const fw = st.flow; U.flow.value += (fw - U.flow.value) * k(3);
    if (Math.abs(st.explodeTo - ex) > .0004) { ex += (st.explodeTo - ex) * k(5); dirty = 2; } else ex = st.explodeTo; st.explode = ex;
    dim += ((st.sel || st.group ? .5 : 1) * (lite ? .62 : 1) - dim) * k(5); const p = phase % 1, sq = Math.exp(-(((p - .12) / .07) ** 2)) * .6 + Math.exp(-(((p - .3) / .1) ** 2)), br = .5 - .5 * Math.cos(breath * 2 * Math.PI), deep = st.breaths > 20 ? 1.5 : 1;
    if (baby.frame(dt, growing() ? st.week : baby.week, sq)) dirty = Math.max(dirty, 1);
    for (const b of Object.values(bodies)) {
      if (Math.abs(b.xTo - b.x) > 1e-4 || Math.abs(b.onTo - b.on) > 1e-3) { b.x += (b.xTo - b.x) * k(5); b.on += (b.onTo - b.on) * k(7); dirty = 2; } else { b.x = b.xTo; b.on = b.onTo; } b.root.position.x = b.x; b.root.visible = b.on > .01; discs[b.sex].position.x = b.x; discs[b.sex].material.uniforms.a.value = b.on * (1 - ex * .5) * (1 - baby.on); discs[b.sex].visible = b.on * (1 - baby.on) > .01;
      for (const n of b.nodes) {
        if (n.app !== n.want) { n.app = reduced ? n.want : clamp(n.app + Math.sign(n.want - n.app) * dt * 2.6, 0, 1); dirty = 2; } if (n.gh !== n.ghWant) n.gh = reduced ? n.ghWant : clamp(n.gh + Math.sign(n.ghWant - n.gh) * dt * 2.6, 0, 1); n.sel += ((n.selWant || 0) - n.sel) * k(12);
        const app = n.app * b.on, m = n.mesh; m.visible = app > .004; n.ghost.visible = n.gh * b.on > .004; n.u.uApp.value = app; n.u.uSel.value = n.sel; if (!m.visible && !n.ghost.visible) continue;
        let s = 1, sy = 1; if (n.id === 'heart') { s = 1 - .055 * sq; sy = s; } else if (n.id === 'lungs' || n.id === 'bronchi') { s = 1 + .028 * br * deep; sy = 1 + .035 * br * deep; } else if (n.id === 'diaphragm') sy = 1 - .1 * br;
        tmp.copy(n.a).addScaledVector(n.off, ex); if (s !== 1 || sy !== 1) { tmp.x += (n.c.x - n.a.x) * (1 - s); tmp.z += (n.c.z - n.a.z) * (1 - s); tmp.y += (n.id === 'lungs' ? n.hi[1] - n.a.y : n.id === 'diaphragm' ? 0 : n.c.y - n.a.y) * (1 - sy); }
        m.position.copy(tmp); m.scale.set(n.sz * s, n.sz * sy, n.sz * s); if (n.ghost.visible) { n.ghost.position.copy(tmp); n.ghost.scale.copy(m.scale); n.ghost.material.uniforms.a.value = n.gh * b.on * (n.id === 'skin' ? 1 - ex * .4 : 1) * dim; }
        n.u.uHeart.value.copy(b.heart).add(b.root.position);
      }
    }
    cx += (ox - cx) * k(6); cy += (oy - cy) * k(6); applyOffset(); back.material.uniforms.c.value.set(.5 - cx / W, .54 + cy / H);
    if (fly) { fly.t = Math.min(1, fly.t + dt * 1000 / fly.ms); const e = ease(fly.t), L = THREE.MathUtils.lerp, s = new THREE.Spherical(Math.exp(L(Math.log(fly.s0.radius), Math.log(fly.s1.radius), e)) + Math.sin(Math.PI * e) * Math.min(.8, fly.a.distanceTo(fly.b) * .4), L(fly.s0.phi, fly.s1.phi, e), fly.s0.theta + fly.d * e); controls.target.lerpVectors(fly.a, fly.b, e); camera.position.setFromSpherical(s).add(controls.target); camera.lookAt(controls.target); if (fly.t >= 1) { fly = null; controls.enabled = true; controls.update(); } } else controls.update();
    const dist = camera.position.distanceTo(controls.target); camera.near = clamp(dist * .03, .004, .1); camera.updateProjectionMatrix();
    // the lamps stay over the viewer's shoulder, so no side of the body is ever dark
    tmp.copy(camera.position).sub(controls.target); const th = Math.atan2(tmp.x, tmp.z), T = controls.target, R = clamp(dist * .5, .16, 1.55 + ex); const at = (l, a, y, r) => { l.target.position.copy(T); l.position.set(T.x + Math.sin(th + a) * r, T.y + y, T.z + Math.cos(th + a) * r); };
    at(rimL, -2.5, 1.2, 3); at(fill, -.9, .2, 3); ls.set(Math.sin(th + .75), 1.05, Math.cos(th + .75)); if (dirty > 0 || api._th === undefined || Math.abs(th - api._th) > .015 || Math.abs(R - api._R) > R * .06 || T.distanceTo(api._T) > R * .05) { api._th = th; api._R = R; api._T = T.clone(); key.target.position.copy(T); key.position.copy(T).addScaledVector(ls, 4); const c = key.shadow.camera; c.left = c.bottom = -R * 1.25; c.right = c.top = R * 1.25; c.near = .5; c.far = 9; c.updateProjectionMatrix(); key.shadow.normalBias = .0012 + R * .0018; renderer.shadowMap.needsUpdate = true; if (dirty > 0) dirty--; }
    if (composer) composer.render(dt); else renderer.render(scene, camera);
    if (forced === undefined && document.visibilityState === 'visible') { frames++; if (dt > .036) slow++; if (frames > 80) { if (slow > 50 && pr > .75) { pr = Math.max(.75, pr * .8); api.resize(); } frames = slow = 0; } }
  };
  api.resize(); api.setWho('both'); update(); return api;
}
