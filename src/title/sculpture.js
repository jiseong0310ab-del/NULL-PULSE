// NULL FORM + FRACTURED CORE + PULSE ORGANISM — the title sculpture, modelled procedurally.
//
//   NULL FORM       two monumental slashes "//": left in optical glass with a brushed spine inside,
//                   right in brushed steel built from NP GRID modules inside a separable chrome frame.
//   FRACTURED CORE  an icosahedral shell of 20 wedge shards between the slashes, partly open.
//   PULSE ORGANISM  the SIGNAL core inside the shell: living surface, membrane, light.
//   + resonance orbits (chrome and light), print panels, crop brackets.
//
// Every component is a named node with a rest transform and an explode direction, so a Director
// can assemble, fracture, register (flatten into print) and rebuild the form deterministically.
import * as THREE from '../gfx/three.js';
import * as M from '../gfx/materials.js';
import { canvasTexture } from '../gfx/textures.js';
import { clamp, lerp, hash, EASE } from '../gfx/timeline.js';
import { panelCanvas, PANEL_KINDS } from './print-assets.js';

// Slash proportions (NP GRID '/' is 1 cell wide, 5 rows tall, sheared 1 cell; we exaggerate depth).
export const FORM = { W: 0.92, H: 4.7, S: 1.3, gapCenter: 1.12, glassDepth: 0.78, metalDepth: 0.5 };

function parallelogram(cx, W, H, S, inset = 0) {
  const s = new THREE.Shape();
  const k = S / H; // shear per unit height
  const y0 = -H / 2 + inset, y1 = H / 2 - inset;
  const x = (y, side) => cx + y * k + side * (W / 2 - inset);
  s.moveTo(x(y0, -1), y0); s.lineTo(x(y0, 1), y0); s.lineTo(x(y1, 1), y1); s.lineTo(x(y1, -1), y1); s.closePath();
  return s;
}
/** Parallelogram band between heights ya..yb, horizontally from u0..u1 (fractions of width). */
function cellShape(cx, W, H, S, ya, yb, u0 = 0, u1 = 1) {
  const s = new THREE.Shape(), k = S / H;
  const x = (y, u) => cx + y * k + (u - 0.5) * W;
  s.moveTo(x(ya, u0), ya); s.lineTo(x(ya, u1), ya); s.lineTo(x(yb, u1), yb); s.lineTo(x(yb, u0), yb); s.closePath();
  return s;
}
function extrude(shape, depth, bevel, segments = 3) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.9,
    bevelOffset: 0, bevelSegments: segments, curveSegments: 4, steps: 1,
  });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  g.computeVertexNormals();
  return g;
}
/** Re-centre geometry on its bbox centre; returns the centre so the node can sit there. */
function centred(geometry) {
  geometry.computeBoundingBox();
  const c = new THREE.Vector3(); geometry.boundingBox.getCenter(c);
  geometry.translate(-c.x, -c.y, -c.z);
  return c;
}

class Part {
  constructor(name, object, { dir = [0, 0, 0], spin = [0, 0, 0], group = 'form' } = {}) {
    this.name = name; this.object = object; this.group = group;
    this.rest = { p: object.position.clone(), q: object.quaternion.clone(), s: object.scale.clone() };
    this.dir = new THREE.Vector3(...dir); this.spin = new THREE.Vector3(...spin);
    this.offset = new THREE.Vector3(); this.extraRot = new THREE.Euler(); this.extraScale = 1;
  }
  apply(amount) {
    const o = this.object;
    o.position.copy(this.rest.p).addScaledVector(this.dir, amount).add(this.offset);
    const e = new THREE.Euler(this.spin.x * amount + this.extraRot.x, this.spin.y * amount + this.extraRot.y, this.spin.z * amount + this.extraRot.z);
    o.quaternion.copy(this.rest.q).multiply(new THREE.Quaternion().setFromEuler(e));
    o.scale.copy(this.rest.s).multiplyScalar(this.extraScale);
  }
}

export function buildSculpture({ tier, doc } = {}) {
  const detail = tier?.detail ?? 1;
  const transmission = tier?.transmission !== false;
  const root = new THREE.Group(); root.name = 'title-sculpture';
  const form = new THREE.Group(); form.name = 'form'; root.add(form);
  const parts = new Map();
  const disposables = [];
  const keep = (...xs) => { disposables.push(...xs); return xs[0]; };
  const add = (name, obj, parent, opts) => { obj.name = name; parent.add(obj); const p = new Part(name, obj, opts); parts.set(name, p); return p; };
  const { W, H, S, gapCenter: G, glassDepth, metalDepth } = FORM;
  const xA = -G, xB = G;

  // ---------- materials
  const mat = {
    chrome: keep(M.chrome()),
    chromeDark: keep(M.chrome({ roughness: 0.16, tint: '#9a9ca2', env: 1.0 })),
    brushed: keep(M.brushed({ rotation: Math.atan2(H, S) - Math.PI / 2 })),
    brushedFlat: keep(M.brushed({ rotation: 0, roughness: 0.3, tint: '#d4d6da' })),
    gun: keep(M.gunmetal()),
    glass: keep(M.glass({ transmission })),
    glassFrost: keep(M.glass({ transmission, roughness: 0.32, thickness: 0.25, dispersion: 0.1, env: 0.9 })),
    ink: keep(M.ink()),
    core: keep(M.coreOrganism()),
    membrane: keep(M.membrane()),
    orbitLight: keep(M.lightOrbit({ color: '#ffffff', intensity: 4 })),
    orbitSignal: keep(M.lightOrbit({ color: '#ff1e56', intensity: 5 })),
    slit: keep(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff1e56').multiplyScalar(4), toneMapped: false })),
  };

  // ---------- NULL FORM / glass slash
  const glassGeo = keep(extrude(parallelogram(0, W, H, S), glassDepth, 0.085, Math.round(6 * detail) + 2));
  const glassMesh = new THREE.Mesh(glassGeo, mat.glass); glassMesh.position.set(xA, 0, 0);
  add('glassSlash', glassMesh, form, { dir: [-1.2, 0.35, 0.6], spin: [0.25, -0.5, 0.18] });
  // brushed spine inside the glass: 5 NP GRID modules suspended in the optical mass
  const spine = new THREE.Group(); spine.position.set(xA, 0, 0);
  add('glassSpine', spine, form, { dir: [-1.6, -0.2, -0.6], spin: [0, 0.8, -0.2] });
  for (let i = 0; i < 5; i++) {
    const ya = -H / 2 + 0.34 + i * (H - 0.68) / 5 + 0.035, yb = ya + (H - 0.68) / 5 - 0.07;
    const g = keep(extrude(cellShape(0, W * 0.34, H, S, ya, yb), 0.07, 0.012, 2));
    const c = centred(g);
    const m = new THREE.Mesh(g, i === 2 ? mat.chrome : mat.brushedFlat); m.position.copy(c);
    add(`spine${i}`, m, spine, { dir: [(i - 2) * 0.05, (i - 2) * 0.3, 0.3], spin: [0, 0, (i - 2) * 0.25] });
  }
  // a printed plate sealed inside the glass (refracted print)
  const plateTex = keep(canvasTexture(panelCanvas('registration', { w: 256, h: 362, seed: 4, doc })));
  const plateMat = keep(M.paper({ map: plateTex }));
  const plate = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.42, 0.594)), plateMat);
  plate.position.set(xA - S * 0.31 - 0.05, -H * 0.31, 0.12); plate.rotation.set(0, 0, -0.06);
  add('glassPlate', plate, form, { dir: [-0.8, -0.9, 1.2], spin: [0.6, 0.4, 0.3] });

  // ---------- NULL FORM / metal slash: modules + separable chrome frame
  const metal = new THREE.Group(); metal.position.set(xB, 0, 0);
  add('metalSlash', metal, form, { dir: [1.3, -0.25, -0.4], spin: [-0.2, 0.55, -0.12] });
  const back = new THREE.Mesh(keep(extrude(parallelogram(0, W - 0.06, H - 0.06, S), 0.12, 0.02, 2)), mat.gun);
  back.position.z = -metalDepth / 2 + 0.06;
  add('metalBack', back, metal, { dir: [0.2, 0, -0.8], spin: [0, 0.2, 0] });
  const rows = 5, inset = 0.13, usable = H - inset * 2;
  for (let i = 0; i < rows; i++) {
    const ya = -H / 2 + inset + i * usable / rows + 0.03, yb = ya + usable / rows - 0.06;
    // each row splits into 2 modules at a different place: the NP GRID cell rhythm
    const cut = [0.62, 0.38, 0.5, 0.7, 0.3][i];
    for (const [u0, u1, j] of [[0.12, cut - 0.02, 0], [cut + 0.02, 0.88, 1]]) {
      const relief = [0.22, 0.3, 0.16, 0.34, 0.26][i] + j * 0.06;
      const g = keep(extrude(cellShape(0, W, H, S, ya, yb, u0, u1), relief, 0.022, 3));
      const c = centred(g);
      const useChrome = (i + j) % 3 === 0;
      const m = new THREE.Mesh(g, useChrome ? mat.chromeDark : mat.brushed);
      m.position.set(c.x, c.y, -metalDepth / 2 + 0.12 + relief / 2);
      add(`module${i}${j}`, m, metal, { dir: [0.4 + j * 0.3, (i - 2) * 0.32, 0.9 + hash(i * 3 + j) * 0.8], spin: [hash(i + 9) - 0.5, hash(j + i * 5) - 0.5, (i - 2) * 0.2] });
    }
  }
  // SIGNAL slit: the NP GRID signal cut, lit from within
  const slitG = keep(extrude(cellShape(0, W * 0.9, H, S, -0.02, 0.02), 0.04, 0, 1));
  const slitC = centred(slitG);
  const slit = new THREE.Mesh(slitG, mat.slit); slit.position.set(slitC.x, slitC.y + 0.18, metalDepth * 0.25);
  add('slit', slit, metal, { dir: [1.2, 0.1, 1.4], spin: [0, 0, 0.3] });
  // separable chrome frame: four bars along the parallelogram edges
  const t = 0.075, k = S / H;
  const frameBars = {
    frameL: cellShape(0, W, H, S, -H / 2, H / 2, 0, t / W),
    frameR: cellShape(0, W, H, S, -H / 2, H / 2, 1 - t / W, 1),
    frameT: cellShape(0, W, H, S, H / 2 - t, H / 2, 0, 1),
    frameB: cellShape(0, W, H, S, -H / 2, -H / 2 + t, 0, 1),
  };
  const frameDir = { frameL: [-0.6, 0, 0.9], frameR: [0.9, 0, 0.5], frameT: [0.2, 1.2, 0.6], frameB: [-0.2, -1.2, 0.6] };
  for (const [name, shape] of Object.entries(frameBars)) {
    const g = keep(extrude(shape, metalDepth, 0.022, 3));
    const c = centred(g);
    const m = new THREE.Mesh(g, mat.chrome); m.position.copy(c);
    add(name, m, metal, { dir: frameDir[name], spin: [0, 0, name === 'frameT' ? 0.3 : name === 'frameB' ? -0.3 : 0], group: 'frame' });
  }
  void k;

  // ---------- crop brackets: registration marks made physical
  const bracket = new THREE.Group(); bracket.name = 'brackets'; form.add(bracket);
  const bx = 2.65, by = 3.05, arm = 0.42, th = 0.045;
  const armG = keep(new THREE.BoxGeometry(arm, th, th));
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], i) => {
    const g = new THREE.Group(); g.position.set(sx * bx, sy * by, -0.3);
    const a = new THREE.Mesh(armG, mat.chrome); a.position.set(-sx * arm / 2, 0, 0);
    const b = new THREE.Mesh(armG, mat.chrome); b.rotation.z = Math.PI / 2; b.position.set(0, -sy * arm / 2, 0);
    g.add(a, b);
    add(`bracket${i}`, g, bracket, { dir: [sx * 1.4, sy * 1.2, 0.5], spin: [0, 0, sx * sy * 0.6], group: 'frame' });
  });

  // ---------- FRACTURED CORE: icosahedral shell of wedge shards
  const coreGroup = new THREE.Group(); coreGroup.name = 'core'; coreGroup.position.set(0, 0.05, 0.05); form.add(coreGroup);
  parts.set('core', new Part('core', coreGroup, { dir: [0, 0, 0] }));
  const ico = new THREE.IcosahedronGeometry(0.86, 0).toNonIndexed();
  const pos = ico.getAttribute('position');
  const shardMats = [mat.chrome, mat.gun, mat.chromeDark, mat.glassFrost];
  const shards = [];
  for (let f = 0; f < pos.count / 3; f++) {
    const a = new THREE.Vector3().fromBufferAttribute(pos, f * 3), b = new THREE.Vector3().fromBufferAttribute(pos, f * 3 + 1), c = new THREE.Vector3().fromBufferAttribute(pos, f * 3 + 2);
    const centre = a.clone().add(b).add(c).divideScalar(3);
    const shrink = 0.9; // gaps between shards: light leaks through the cracks
    const [oa, ob, oc] = [a, b, c].map(v => v.clone().sub(centre).multiplyScalar(shrink));
    const [ia, ib, ic] = [oa, ob, oc].map(v => v.clone().multiplyScalar(0.72).addScaledVector(centre.clone().normalize(), -0.14));
    const vs = [oa, ob, oc, ia, ic, ib];
    const tris = [[0, 1, 2], [3, 4, 5], [0, 3, 5], [0, 5, 1], [1, 5, 4], [1, 4, 2], [2, 4, 3], [2, 3, 0]];
    const arr = []; for (const tri of tris) for (const i of tri) arr.push(vs[i].x, vs[i].y, vs[i].z);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.computeVertexNormals();
    keep(g);
    const n = centre.clone().normalize();
    const material = shardMats[(f * 7) % 4 === 3 && transmission ? 3 : (f * 5) % 3];
    const m = new THREE.Mesh(g, material); m.position.copy(centre);
    const p = add(`shard${f}`, m, coreGroup, { dir: n.clone().multiplyScalar(1.6 + hash(f) * 1.4).toArray(), spin: [(hash(f + 1) - 0.5) * 2.4, (hash(f + 2) - 0.5) * 2.4, (hash(f + 3) - 0.5) * 2.4], group: 'shell' });
    p.normal = n; p.openRank = hash(f * 13 + 5); // which shards leave first when the shell opens
    shards.push(p);
  }
  ico.dispose();
  const organismG = keep(new THREE.IcosahedronGeometry(0.5, Math.max(12, Math.round(40 * detail))));
  const organism = new THREE.Mesh(organismG, mat.core); coreGroup.add(organism);
  const membraneM = new THREE.Mesh(keep(new THREE.IcosahedronGeometry(0.64, Math.max(6, Math.round(16 * detail)))), mat.membrane); coreGroup.add(membraneM);
  const coreLight = new THREE.PointLight('#ff1e56', 14, 7, 2); coreGroup.add(coreLight);

  // ---------- resonance orbits
  const orbitGroup = new THREE.Group(); orbitGroup.name = 'orbits'; root.add(orbitGroup);
  const orbitSpec = [
    { r: [2.15, 1.25], tilt: [1.2, 0.25, 0.35], tube: 0.011, mat: mat.chrome, wobble: 0.05 },
    { r: [2.6, 1.9], tilt: [-0.55, 0.6, -0.95], tube: 0.008, mat: mat.chromeDark, wobble: 0.08 },
    { r: [1.55, 1.38], tilt: [0.25, -0.9, 0.5], tube: 0.014, mat: mat.orbitSignal, wobble: 0.04, light: true },
    { r: [3.1, 2.2], tilt: [1.45, -0.2, -0.15], tube: 0.01, mat: mat.orbitLight, wobble: 0.06, light: true },
  ];
  const orbits = orbitSpec.map((o, i) => {
    const pts = [];
    for (let j = 0; j < 96; j++) {
      const a = j / 96 * Math.PI * 2;
      const w = 1 + Math.sin(a * 3 + i) * o.wobble;
      pts.push(new THREE.Vector3(Math.cos(a) * o.r[0] * w, Math.sin(a) * o.r[1] * w, Math.sin(a * 2 + i) * 0.18));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
    const g = keep(new THREE.TubeGeometry(curve, Math.round(260 * Math.max(0.5, detail)), o.tube, 8, true));
    const m = new THREE.Mesh(g, o.mat); m.rotation.set(...o.tilt);
    const holder = new THREE.Group(); holder.add(m);
    const p = add(`orbit${i}`, holder, orbitGroup, { dir: [0, 0, 0], spin: [0.4 * (i % 2 ? 1 : -1), 0.6, 0.2], group: 'orbit' });
    p.light = !!o.light; p.mesh = m;
    return p;
  });

  // ---------- print panels (independent posters floating in the space)
  const panelGroup = new THREE.Group(); panelGroup.name = 'panels'; root.add(panelGroup);
  const panelLayout = [
    // [kind, scale, scattered pos, scattered rot, registered pos (flat grid on z=0.4), seed]
    ['hazard', 0.95, [-2.15, 2.35, -1.6], [0.15, 0.55, 0.12], [-1.45, 2.4], 3],
    ['halftone', 1.1, [2.25, -2.05, -2.2], [-0.2, -0.6, -0.08], [1.45, 2.4], 5],
    ['grid', 0.78, [1.95, 2.7, 0.9], [0.3, -0.35, 0.25], [-1.45, 0.0], 8],
    ['rules', 0.72, [-2.35, -2.6, 0.7], [-0.25, 0.45, -0.18], [1.45, 0.0], 2],
    ['slash', 0.85, [0.4, -3.3, -1.1], [-0.7, 0.1, 0.05], [-1.45, -2.4], 6],
    ['registration', 0.7, [-0.6, 3.25, -2.6], [0.5, -0.2, -0.1], [1.45, -2.4], 9],
  ];
  const paperBack = keep(M.paper({ color: '#f2f2f0' }));
  const panels = panelLayout.map(([kind, s, pos, rot, reg, seed], i) => {
    const tex = keep(canvasTexture(panelCanvas(kind, { w: 384, h: 543, seed, doc })));
    const front = keep(M.paper({ map: tex }));
    const w = 0.92 * s, h = w * 1.414;
    const geo = keep(new THREE.BoxGeometry(w, h, 0.012));
    const mats = [paperBack, paperBack, paperBack, paperBack, front, paperBack];
    const mesh = new THREE.Mesh(geo, mats);
    mesh.position.set(...pos); mesh.rotation.set(...rot);
    const p = add(`panel${i}`, mesh, panelGroup, { dir: [pos[0] * 0.5, pos[1] * 0.4, 1.8 + i * 0.2], spin: [rot[0] * 2, rot[1] * 2, (i % 2 ? 1 : -1) * 0.8], group: 'panel' });
    p.scattered = { p: new THREE.Vector3(...pos), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)) };
    p.registered = { p: new THREE.Vector3(reg[0], reg[1], 0.6), q: new THREE.Quaternion() };
    p.size = [w, h]; p.kind = kind;
    return p;
  });

  const all = [...parts.values()];
  const byGroup = g => all.filter(p => p.group === g);
  const formParts = byGroup('form'), frameParts = byGroup('frame');
  const q = new THREE.Quaternion();

  /**
   * Apply a sculpture state. All fields optional; see DEFAULT_SCULPTURE in director.js.
   */
  function update(s, time) {
    // form: assembled (0) → fractured (1)
    for (const p of formParts) { p.offset.set(0, 0, 0); p.apply(s.explode ?? 0); }
    for (const p of frameParts) p.apply(Math.max(s.explode ?? 0, s.frame ?? 0));
    parts.get('glassSlash').offset.x = -(s.spread ?? 0); parts.get('glassSlash').apply(s.explode ?? 0);
    parts.get('glassSpine').offset.x = -(s.spread ?? 0); parts.get('glassSpine').apply(s.explode ?? 0);
    parts.get('glassPlate').offset.x = -(s.spread ?? 0); parts.get('glassPlate').apply(s.explode ?? 0);
    parts.get('metalSlash').offset.x = s.spread ?? 0; parts.get('metalSlash').apply(s.explode ?? 0);
    // shell: `open` lifts the top-ranked shards off; `shatter` throws all of them
    const open = s.open ?? 0, shatter = s.shatter ?? 0, breathe = (s.pulse ?? 0) * 0.05;
    for (const p of shards) {
      const leave = clamp((open - p.openRank * 0.85) / 0.15);
      const amt = Math.max(EASE.out(leave) * 0.55, shatter);
      p.offset.copy(p.normal).multiplyScalar(breathe);
      p.apply(amt);
      p.object.visible = (s.shell ?? 1) > 0.01;
    }
    // organism
    const u = mat.core.uniforms;
    u.uTime.value = time; u.uPulse.value = s.pulse ?? 0; u.uGlow.value = s.glow ?? 1; u.uAgitation.value = s.agitation ?? 0.35;
    mat.membrane.uniforms.uTime.value = time; mat.membrane.uniforms.uGlow.value = (s.glow ?? 1) * (s.membrane ?? 1);
    const cs = (s.coreScale ?? 1) * (1 + (s.pulse ?? 0) * 0.08);
    organism.scale.setScalar(cs); membraneM.scale.setScalar(cs * (1 + (s.pulse ?? 0) * 0.12));
    coreLight.intensity = 14 * (s.glow ?? 1) * (0.6 + (s.pulse ?? 0) * 1.2) * (s.coreLight ?? 1);
    mat.slit.color.setRGB(1, 0.118, 0.337).multiplyScalar(4 * (s.glow ?? 1) * (s.slit ?? 1));
    // orbits
    orbits.forEach((p, i) => {
      p.extraRot.set(0, 0, (s.orbitSpin ?? 0) * (i % 2 ? -1 : 1) * (0.6 + i * 0.15));
      p.apply(s.orbitTilt ?? 0);
      p.object.visible = (s.orbits ?? 1) > 0.01;
      if (p.light) {
        const m = p.mesh.material.uniforms; m.uTime.value = time * (1 + i * 0.3); m.uGlow.value = (s.orbits ?? 1) * (s.orbitGlow ?? 1);
      }
      p.object.scale.setScalar(lerp(0.6, 1, s.orbits ?? 1) * (s.orbitScale ?? 1));
    });
    // panels: scattered in depth (0) → registered flat grid (1); explode throws them
    const reg = EASE.inOut(clamp(s.register ?? 0));
    for (const [i, p] of panels.entries()) {
      const drift = (s.drift ?? 1) * Math.sin(time * 0.35 + i * 1.7) * 0.06;
      p.object.position.lerpVectors(p.scattered.p, p.registered.p, reg).addScaledVector(p.dir, s.panelExplode ?? 0);
      p.object.position.y += drift;
      q.copy(p.scattered.q).slerp(p.registered.q, reg);
      p.object.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(p.spin.x * (s.panelExplode ?? 0), p.spin.y * (s.panelExplode ?? 0) + drift, p.spin.z * (s.panelExplode ?? 0))));
      p.object.visible = (s.panels ?? 1) > 0.01 && (s.panels ?? 1) * 6 > i;
    }
    form.rotation.set(s.rotX ?? 0, s.rotY ?? 0, s.rotZ ?? 0);
    orbitGroup.rotation.set(s.rotX ?? 0, (s.rotY ?? 0) * 0.6, 0);
    root.scale.setScalar(s.scale ?? 1);
  }

  return {
    root, parts, materials: mat, coreGroup, organism, coreLight, panels, orbits, shards,
    update,
    dispose() { for (const d of disposables) d.dispose?.(); M.disposeSharedTextures(); },
  };
}
