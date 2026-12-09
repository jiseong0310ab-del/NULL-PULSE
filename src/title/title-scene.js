// Title scene runtime: owns the WebGL renderer, environment, lights, camera, sculpture, graphic
// layer and compositor, and turns a Director state into pixels. Shared by the game title and the
// Look Lab (labs/title.html) so what the owner tunes is exactly what players see.
import * as THREE from '../gfx/three.js';
import { createStudioEnvironment } from '../gfx/environment.js';
import { Compositor } from '../gfx/compositor.js';
import { canvasTexture } from '../gfx/textures.js';
import { buildSculpture } from './sculpture.js';
import { GraphicLayer } from './print-assets.js';
import { merge } from '../gfx/timeline.js';

const v3 = new THREE.Vector3(), v3b = new THREE.Vector3();

export class TitleScene {
  /**
   * @param {{canvas:HTMLCanvasElement, tier:object, doc?:Document, preserveDrawingBuffer?:boolean}} o
   */
  constructor({ canvas, tier, doc = globalThis.document, preserveDrawingBuffer = false }) {
    this.canvas = canvas; this.tier = tier; this.doc = doc;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: true, powerPreference: 'high-performance', preserveDrawingBuffer });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setClearColor(0x000000, 1);
    if ('transmissionResolutionScale' in this.renderer) this.renderer.transmissionResolutionScale = tier.name === 'high' ? 1 : 0.5;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050506);
    this.env = createStudioEnvironment(this.renderer, { size: tier.envSize });
    this.scene.environment = this.env.texture;

    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
    this.lights = {
      key: new THREE.DirectionalLight('#ffffff', 1.6),
      rim: new THREE.DirectionalLight('#dfe6ff', 2.4),
      fill: new THREE.HemisphereLight('#ffffff', '#2a0a12', 0.25),
    };
    this.lights.key.position.set(-3.5, 5.5, 6);
    this.lights.rim.position.set(3, 2.5, -6.5);
    for (const l of Object.values(this.lights)) this.scene.add(l);

    this.sculpture = buildSculpture({ tier, doc });
    this.scene.add(this.sculpture.root);

    this.graphic = new GraphicLayer({ doc, maxDpr: tier.name === 'low' ? 1 : 1.5 });
    this.graphicTex = canvasTexture(this.graphic.canvas);
    this.graphicTex.colorSpace = THREE.NoColorSpace; // composited in display space as-is
    this.graphicTex.minFilter = THREE.LinearFilter; this.graphicTex.generateMipmaps = false;
    this.graphicTex.premultiplyAlpha = true;
    this.compositor = new Compositor(this.renderer, tier);
    this.compositor.setGraphic(this.graphicTex);
    this.size = { w: 1, h: 1, dpr: 1 };
    this.lastCut = -1;
    this.coreScreen = { x: 0.5, y: 0.5, r: 0.1, visible: false };
    this.materialOverrides = null;
    const m = this.sculpture.materials;
    this.materialDefaults = Object.fromEntries(Object.entries(m).map(([k,v]) => [k, Object.fromEntries(['roughness','anisotropy','envMapIntensity','ior','thickness','dispersion'].filter(p => typeof v[p] === 'number').map(p => [p,v[p]]))]));
  }

  /** Compile shaders up front (avoids a hitch on the first cut). */
  warm() {
    try { this.renderer.compile(this.scene, this.camera); } catch { /* optional */ }
  }

  resize(w, h, dpr) {
    const d = Math.min(dpr, this.tier.dpr);
    this.size = { w, h, dpr: d };
    this.renderer.setPixelRatio(d);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.compositor.setSize(w, h, d);
    this.graphic.setSize(w, h, d);
  }

  /** Material tuning from the Look Lab (merged on top of the defaults). */
  setMaterialOverrides(o) {
    this.materialOverrides = o;
    const m = this.sculpture.materials;
    for (const [k, defaults] of Object.entries(this.materialDefaults)) Object.assign(m[k], defaults);
    if (!o) return;
    if (o.chromeRoughness != null) m.chrome.roughness = o.chromeRoughness;
    if (o.brushedRoughness != null) m.brushed.roughness = o.brushedRoughness;
    if (o.anisotropy != null) m.brushed.anisotropy = o.anisotropy;
    if (o.metalEnv != null) for (const k of ['chrome', 'chromeDark', 'brushed', 'gun']) m[k].envMapIntensity = o.metalEnv;
    if (o.glassRoughness != null) m.glass.roughness = o.glassRoughness;
    if (o.glassIor != null) m.glass.ior = o.glassIor;
    if (o.glassThickness != null) m.glass.thickness = o.glassThickness;
    if (o.glassDispersion != null && 'dispersion' in m.glass) m.glass.dispersion = o.glassDispersion;
  }

  applyCamera(c) {
    const cam = this.camera;
    cam.fov = c.fov;
    const tan = Math.tan(THREE.MathUtils.degToRad(c.fov) / 2);
    let dist = c.dist ?? 10;
    if (c.frame) dist = Math.max(c.frame[1] / 2 / tan, c.frame[0] / 2 / (tan * cam.aspect));
    const [tx, ty, tz] = c.target;
    const cp = Math.cos(c.pitch ?? 0);
    cam.position.set(tx + Math.sin(c.yaw ?? 0) * cp * dist, ty + Math.sin(c.pitch ?? 0) * dist, tz + Math.cos(c.yaw ?? 0) * cp * dist);
    cam.up.set(Math.sin(c.roll ?? 0), Math.cos(c.roll ?? 0), 0);
    cam.lookAt(tx, ty, tz);
    cam.updateProjectionMatrix();
    if (c.shiftY) {
      cam.projectionMatrix.elements[9] += c.shiftY * 2;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    }
  }

  /**
   * Render one frame for a Director state.
   * @param {object} state  from director.openingState / syncState
   * @param {number} time   seconds (drives organic motion)
   * @param {object} [overrides]  Look Lab overrides, deep-merged onto the state
   */
  render(state, time, overrides = null) {
    const s = overrides ? merge(state, overrides) : state;
    if (s.cut !== this.lastCut) { this.compositor.resetTrail(); this.lastCut = s.cut; }
    this.applyCamera(s.camera);
    this.sculpture.update(s.sculpture, time);
    this.lights.key.intensity = s.light.key;
    this.lights.rim.intensity = s.light.rim;
    this.lights.fill.intensity = s.light.fill;
    this.scene.environmentIntensity = s.light.env;
    if (this.graphic.draw(s.graphic)) this.graphicTex.needsUpdate = true;
    this.compositor.render(this.scene, this.camera, s.post, time);
    this.trackCore();
    return s;
  }

  /** Where the organism is on screen (normalised), so the DOM activator can encircle it. */
  trackCore() {
    const g = this.sculpture.coreGroup;
    g.getWorldPosition(v3);
    v3b.copy(v3).add(this.camera.up.clone().multiplyScalar(0.62 * this.sculpture.root.scale.x));
    v3.project(this.camera); v3b.project(this.camera);
    this.coreScreen.x = v3.x * 0.5 + 0.5;
    this.coreScreen.y = 1 - (v3.y * 0.5 + 0.5);
    this.coreScreen.r = Math.abs(v3b.y - v3.y) * 0.5; // fraction of height
    this.coreScreen.visible = v3.z < 1;
    return this.coreScreen;
  }

  dispose() {
    this.sculpture.dispose();
    this.compositor.dispose();
    this.graphicTex.dispose();
    this.env.dispose();
    this.renderer.renderLists.dispose();
    this.renderer.dispose();
  }
}
