// Optical compositor: HDR scene → physically-motivated bloom (13-tap mip chain, Karis prefilter),
// warm halation, bounded light trails, chromatic aberration, AgX tone mapping, then the graphic
// stage that makes NULL//PULSE a poster and not a 3D menu: a halftone PRINT transform that can take
// the whole frame or a diagonal region of it, a 2D graphic overlay (typography, registration),
// flashes, letterbox, vignette and film grain.
//
// Contract: the compositor owns exposure, tone mapping and output colour. Scene materials write
// linear HDR. Everything is driven by a plain `post` object (see DEFAULT_POST) so a Director, the
// Look Lab and JSON presets all speak the same language. LDR tier: same pipeline in 8-bit targets
// with a lower threshold; if post is disabled entirely, renderPlain() draws with built-in AgX.
import * as THREE from './three.js';

export const DEFAULT_POST = {
  exposure: 1.0,
  bloom: 0.55, threshold: 1.1, knee: 0.6, scatter: 0.72,
  halation: 0.22, halationTint: [1.0, 0.32, 0.28],
  trail: 0.0,
  ca: 0.0025,
  grain: 0.045,
  vignette: 0.35,
  contrast: 1.04, saturation: 1.0, lift: 0.0,
  // print transform
  print: 0,              // 0..1 whole-frame print
  printRegion: 0,        // 0..1 strength of the diagonal print region
  printSplit: 0.0,       // signed offset of the region edge (aspect-corrected screen units)
  printAngle: -0.2618,   // radians of the edge normal (slash angle)
  printScale: 5.5,       // halftone cell in CSS px
  printEdge: 1.0,        // hairline on the region edge (px)
  misregister: 1.2,      // px offset of the SIGNAL plate
  // graphic overlay
  graphic: 1,
  // global events
  flash: 0, flashColor: [1, 1, 1],
  invert: 0,
  letterbox: 0,          // 0..1 of 18% bars
  wipe: 0,               // 0..1 ink wipe (bottom-left to top-right)
};

const TRI = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  return g;
})();
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

class Pass {
  constructor(material) {
    this.material = material;
    this.mesh = new THREE.Mesh(TRI, material);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  render(renderer, target) {
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
  }
  dispose() { this.material.dispose(); }
}

const shader = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({
  vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra,
});

// 13-tap downsample (Jimenez, "Next Generation Post Processing in Call of Duty: AW").
const DOWN = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uPrefilter, uThreshold, uKnee; uniform sampler2D tTrail; uniform float uTrail;
varying vec2 vUv;
vec3 s(vec2 o){ return texture2D(tSrc, vUv + o * uTexel).rgb; }
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 karis(vec3 a, vec3 b, vec3 c, vec3 d){
  float wa = 1.0/(1.0+luma(a)), wb = 1.0/(1.0+luma(b)), wc = 1.0/(1.0+luma(c)), wd = 1.0/(1.0+luma(d));
  return (a*wa+b*wb+c*wc+d*wd)/(wa+wb+wc+wd);
}
void main(){
  vec3 a=s(vec2(-2,2)), b=s(vec2(0,2)), c=s(vec2(2,2));
  vec3 d=s(vec2(-2,0)), e=s(vec2(0,0)), f=s(vec2(2,0));
  vec3 g=s(vec2(-2,-2)), h=s(vec2(0,-2)), i=s(vec2(2,-2));
  vec3 j=s(vec2(-1,1)), k=s(vec2(1,1)), l=s(vec2(-1,-1)), m=s(vec2(1,-1));
  vec3 col;
  if (uPrefilter > 0.5) {
    // Karis average on the first downsample kills single-pixel fireflies from specular glints
    col = karis(j,k,l,m)*0.5 + karis(a,b,d,e)*0.125 + karis(b,c,e,f)*0.125 + karis(d,e,g,h)*0.125 + karis(e,f,h,i)*0.125;
    float br = max(col.r, max(col.g, col.b));
    float rq = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
    rq = rq * rq / (4.0 * uKnee + 1e-4);
    col *= max(rq, br - uThreshold) / max(br, 1e-4);
    col = max(col, texture2D(tTrail, vUv).rgb * uTrail);
  } else {
    col = e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

// 9-tap tent upsample, added onto the next larger mip.
const UP = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uScatter; varying vec2 vUv;
vec3 s(vec2 o){ return texture2D(tSrc, vUv + o * uTexel).rgb; }
void main(){
  vec3 c = s(vec2(0))*4.0 + (s(vec2(-1,0))+s(vec2(1,0))+s(vec2(0,-1))+s(vec2(0,1)))*2.0 + s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1));
  gl_FragColor = vec4(c / 16.0 * uScatter, 1.0);
}`;

const COPY = 'uniform sampler2D tSrc; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tSrc, vUv); }';

const FINAL = /* glsl */`
uniform sampler2D tScene, tBloom, tWide, tGraphic;
uniform vec2 uRes; uniform float uDpr, uTime, uSeed;
uniform float uExposure, uBloom, uHalation, uCa, uGrain, uVignette, uContrast, uSaturation, uLift;
uniform vec3 uHalationTint;
uniform float uPrint, uPrintRegion, uPrintSplit, uPrintAngle, uPrintScale, uPrintEdge, uMisregister;
uniform float uGraphic, uFlash, uInvert, uLetterbox, uWipe, uHasGraphic, uHasBloom;
uniform vec3 uFlashColor, uInk, uPaper, uSignal;
varying vec2 vUv;

const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(vec3(1.6605,-0.1246,-0.0182), vec3(-0.5876,1.1329,-0.1006), vec3(-0.0728,-0.0083,1.1187));
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(vec3(0.6274,0.0691,0.0164), vec3(0.3293,0.9195,0.0880), vec3(0.0433,0.0113,0.8956));
vec3 agxContrast(vec3 x){ vec3 x2=x*x; vec3 x4=x2*x2; return 15.5*x4*x2 - 40.14*x4*x + 31.96*x4 - 6.868*x2*x + 0.4298*x2 + 0.1191*x - 0.00232; }
vec3 agx(vec3 color){
  const mat3 inset = mat3(vec3(0.856627153315983,0.137318972929847,0.11189821299995), vec3(0.0951212405381588,0.761241990602591,0.0767994186031903), vec3(0.0482516061458583,0.101439036467562,0.811302368396859));
  const mat3 outset = mat3(vec3(1.1271005818144368,-0.1413297634984383,-0.14132976349843826), vec3(-0.11060664309660323,1.157823702216272,-0.11060664309660294), vec3(-0.016493938717834573,-0.016493938717834257,1.2519364065950405));
  color = LINEAR_SRGB_TO_LINEAR_REC2020 * color; color = inset * color;
  color = max(color, 1e-10); color = log2(color);
  color = (color + 12.47393) / (4.026069 + 12.47393);
  color = clamp(color, 0.0, 1.0); color = agxContrast(color);
  color = outset * color; color = pow(max(vec3(0.0), color), vec3(2.2));
  color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
  return clamp(color, 0.0, 1.0);
}
vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

vec3 sceneAt(vec2 uv){
  vec2 d = uv - 0.5;
  float k = uCa * dot(d, d) * 4.0;
  vec3 c;
  c.r = texture2D(tScene, uv - d * k).r;
  c.g = texture2D(tScene, uv).g;
  c.b = texture2D(tScene, uv + d * k).b;
  return c;
}
vec3 grade(vec3 hdr){
  vec3 c = agx(hdr * uExposure);
  c = toSRGB(c);
  c = (c - 0.5) * uContrast + 0.5 + uLift;
  c = mix(vec3(luma(c)), c, uSaturation);
  return clamp(c, 0.0, 1.0);
}
// halftone dot coverage at pixel p for value v (0..1), screen angle a, cell size s (device px)
float dot2(vec2 p, float v, float a, float s){
  mat2 r = mat2(cos(a), -sin(a), sin(a), cos(a));
  vec2 q = r * p / s; vec2 f = fract(q) - 0.5;
  float rad = sqrt(clamp(v, 0.0, 1.0)) * 0.62;
  float d = length(f);
  float aa = 0.9 / s;
  return 1.0 - smoothstep(rad - aa, rad + aa, d);
}
void main(){
  vec2 uv = vUv;
  vec2 px = gl_FragCoord.xy;
  vec3 hdr = sceneAt(uv);
  if (uHasBloom > 0.5) {
    vec3 bl = texture2D(tBloom, uv).rgb;
    vec3 wide = texture2D(tWide, uv).rgb;
    hdr += bl * uBloom;
    // halation: the red-orange fringe film shows around very bright sources
    hdr += wide * uHalationTint * uHalation;
  }
  vec3 col = grade(hdr);

  // ---- PRINT: the same render, set as a negative halftone on paper (bright metal = ink).
  float aspect = uRes.x / uRes.y;
  vec2 q = (uv - 0.5) * vec2(aspect, 1.0);
  vec2 nrm = vec2(cos(uPrintAngle), sin(uPrintAngle));
  float sd = dot(q, nrm) - uPrintSplit;
  float edgePx = sd * uRes.y;
  float region = uPrintRegion * (1.0 - smoothstep(-0.75, 0.75, edgePx));
  float pm = clamp(max(uPrint, region), 0.0, 1.0);
  if (pm > 0.001) {
    float s = uPrintScale * uDpr;
    float lum = luma(col);
    float pink = clamp((col.r - max(col.g, col.b)) * 2.2, 0.0, 1.0);
    float inkV = clamp(pow(lum, 0.8) * 1.15 - pink * 0.6, 0.0, 1.0);
    float inkDot = dot2(px, inkV, 0.7854, s);
    float sigDot = dot2(px + vec2(uMisregister * uDpr), pink, 0.2618, s * 0.86);
    float fibre = h12(floor(px / max(1.0, uDpr))) * 0.035;
    vec3 page = uPaper - fibre;
    page = mix(page, uSignal, sigDot * 0.96);
    page = mix(page, uInk, inkDot);
    col = mix(col, page, pm);
  }
  // hairline where space becomes print
  if (uPrintRegion > 0.001 && uPrintEdge > 0.0) {
    float line = 1.0 - smoothstep(uPrintEdge * uDpr * 0.5, uPrintEdge * uDpr * 0.5 + 1.0, abs(edgePx));
    col = mix(col, uSignal, line * uPrintRegion * (1.0 - uPrint));
  }

  // ---- GRAPHIC overlay (premultiplied). Neutral strokes invert inside the print region.
  if (uHasGraphic > 0.5 && uGraphic > 0.001) {
    vec4 g = texture2D(tGraphic, vec2(uv.x, uv.y));
    float sat = max(g.r, max(g.g, g.b)) - min(g.r, min(g.g, g.b));
    vec3 gc = g.a > 0.0 ? g.rgb / g.a : vec3(0.0);
    vec3 inv = mix(vec3(1.0) - gc, gc, step(0.25, sat));
    gc = mix(gc, inv, pm);
    col = mix(col, gc, g.a * uGraphic);
  }

  col = mix(col, vec3(1.0) - col, uInvert);
  col = mix(col, uFlashColor, clamp(uFlash, 0.0, 1.0));

  // ink wipe along the slash diagonal
  if (uWipe > 0.0) {
    float w = dot(uv - 0.5, normalize(vec2(1.0, 1.35))) + 0.75;
    col = mix(col, uInk, step(w, uWipe * 1.5));
  }
  // vignette (filmic, not a dark ring)
  vec2 v = (uv - 0.5) * vec2(aspect, 1.0);
  col *= mix(1.0, smoothstep(1.15, 0.2, length(v)), uVignette * (1.0 - pm));
  // grain: luminance-weighted, stronger in mid tones, temporally varying
  float n = h12(px + uSeed * 1013.0) + h12(px * 1.37 - uSeed * 71.0) - 1.0;
  float wgt = 1.0 - abs(luma(col) - 0.45) * 1.2;
  col += n * uGrain * max(0.25, wgt);
  // letterbox
  float bars = uLetterbox * 0.18;
  col = mix(col, uInk, step(uv.y, bars) + step(1.0 - bars, uv.y));
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export class Compositor {
  constructor(renderer, tier) {
    this.renderer = renderer;
    this.tier = tier;
    this.size = new THREE.Vector2(1, 1);
    this.dpr = 1;
    this.graphic = null;
    const type = tier.hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.type = type;
    this.sceneRT = new THREE.WebGLRenderTarget(1, 1, { type, samples: tier.msaa | 0, depthBuffer: true, colorSpace: THREE.NoColorSpace });
    this.sceneRT.texture.minFilter = this.sceneRT.texture.magFilter = THREE.LinearFilter;
    this.mips = [];
    for (let i = 0; i < tier.bloomLevels; i++) {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false });
      rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter;
      this.mips.push(rt);
    }
    this.trailRT = new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false });
    this.down = new Pass(shader(DOWN, {
      tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uPrefilter: { value: 0 },
      uThreshold: { value: 1 }, uKnee: { value: 0.5 }, tTrail: { value: this.trailRT.texture }, uTrail: { value: 0 },
    }));
    this.up = new Pass(shader(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uScatter: { value: 0.7 } }, {
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true,
    }));
    this.copy = new Pass(shader(COPY, { tSrc: { value: null } }));
    this.final = new Pass(shader(FINAL, {
      tScene: { value: this.sceneRT.texture }, tBloom: { value: null }, tWide: { value: null }, tGraphic: { value: null },
      uRes: { value: new THREE.Vector2() }, uDpr: { value: 1 }, uTime: { value: 0 }, uSeed: { value: 0 },
      uExposure: { value: 1 }, uBloom: { value: 0.5 }, uHalation: { value: 0.2 }, uHalationTint: { value: new THREE.Vector3(1, 0.32, 0.28) },
      uCa: { value: 0 }, uGrain: { value: 0 }, uVignette: { value: 0 }, uContrast: { value: 1 }, uSaturation: { value: 1 }, uLift: { value: 0 },
      uPrint: { value: 0 }, uPrintRegion: { value: 0 }, uPrintSplit: { value: 0 }, uPrintAngle: { value: 0 }, uPrintScale: { value: 5 }, uPrintEdge: { value: 1 }, uMisregister: { value: 1 },
      uGraphic: { value: 1 }, uFlash: { value: 0 }, uInvert: { value: 0 }, uLetterbox: { value: 0 }, uWipe: { value: 0 },
      uHasGraphic: { value: 0 }, uHasBloom: { value: 1 },
      uFlashColor: { value: new THREE.Vector3(1, 1, 1) },
      uInk: { value: new THREE.Vector3(0.035, 0.035, 0.043) }, uPaper: { value: new THREE.Vector3(1, 1, 1) }, uSignal: { value: new THREE.Vector3(1, 0.118, 0.337) },
    }));
    this.trailValid = false;
  }

  setGraphic(texture) { this.graphic = texture; }

  setSize(width, height, dpr) {
    this.dpr = dpr;
    const w = Math.max(1, Math.round(width * dpr)), h = Math.max(1, Math.round(height * dpr));
    this.size.set(w, h);
    this.sceneRT.setSize(w, h);
    let bw = Math.max(1, Math.round(w * this.tier.bloomScale)), bh = Math.max(1, Math.round(h * this.tier.bloomScale));
    this.trailRT.setSize(bw, bh);
    for (const rt of this.mips) { rt.setSize(bw, bh); bw = Math.max(1, bw >> 1); bh = Math.max(1, bh >> 1); }
    this.trailValid = false;
  }

  /** Forget accumulated light (call on every hard cut, seek, pause or resize). */
  resetTrail() { this.trailValid = false; }

  render(scene, camera, post, time = 0) {
    const r = this.renderer, p = post;
    const prevAuto = r.autoClear;
    r.autoClear = true;
    r.setRenderTarget(this.sceneRT);
    r.clear();
    r.render(scene, camera);
    r.autoClear = false;

    const bloomOn = (p.bloom > 0.001 || p.halation > 0.001) && this.mips.length > 0;
    if (bloomOn) {
      const d = this.down.material.uniforms;
      let src = this.sceneRT;
      for (let i = 0; i < this.mips.length; i++) {
        d.tSrc.value = src.texture;
        d.uTexel.value.set(1 / src.width, 1 / src.height);
        d.uPrefilter.value = i === 0 ? 1 : 0;
        d.uThreshold.value = this.tier.hdr ? p.threshold : Math.min(p.threshold, 0.82);
        d.uKnee.value = Math.max(0.01, p.knee);
        d.uTrail.value = i === 0 && this.trailValid ? Math.min(0.96, p.trail) : 0;
        this.down.render(r, this.mips[i]);
        src = this.mips[i];
      }
      const u = this.up.material.uniforms;
      u.uScatter.value = p.scatter;
      for (let i = this.mips.length - 1; i > 0; i--) {
        u.tSrc.value = this.mips[i].texture;
        u.uTexel.value.set(1 / this.mips[i].width, 1 / this.mips[i].height);
        this.up.render(r, this.mips[i - 1]);
      }
      if (p.trail > 0.001) {
        this.copy.material.uniforms.tSrc.value = this.mips[0].texture;
        this.copy.render(r, this.trailRT);
        this.trailValid = true;
      } else this.trailValid = false;
    }

    const f = this.final.material.uniforms;
    f.tBloom.value = bloomOn ? this.mips[0].texture : null;
    f.tWide.value = bloomOn ? this.mips[Math.min(2, this.mips.length - 1)].texture : null;
    f.uHasBloom.value = bloomOn ? 1 : 0;
    f.tGraphic.value = this.graphic;
    f.uHasGraphic.value = this.graphic ? 1 : 0;
    f.uRes.value.copy(this.size); f.uDpr.value = this.dpr; f.uTime.value = time;
    f.uSeed.value = Math.floor(time * 24) % 997; // grain changes at 24 fps like film, not per refresh
    f.uExposure.value = p.exposure; f.uBloom.value = p.bloom; f.uHalation.value = this.tier.halation ? p.halation : 0;
    f.uHalationTint.value.set(...p.halationTint);
    f.uCa.value = p.ca; f.uGrain.value = p.grain; f.uVignette.value = p.vignette;
    f.uContrast.value = p.contrast; f.uSaturation.value = p.saturation; f.uLift.value = p.lift;
    f.uPrint.value = p.print; f.uPrintRegion.value = p.printRegion; f.uPrintSplit.value = p.printSplit; f.uPrintAngle.value = p.printAngle;
    f.uPrintScale.value = p.printScale; f.uPrintEdge.value = p.printEdge; f.uMisregister.value = p.misregister;
    f.uGraphic.value = p.graphic; f.uFlash.value = p.flash; f.uFlashColor.value.set(...p.flashColor);
    f.uInvert.value = p.invert; f.uLetterbox.value = p.letterbox; f.uWipe.value = p.wipe;
    this.final.render(r, null);
    r.autoClear = prevAuto;
  }

  dispose() {
    this.sceneRT.dispose(); this.trailRT.dispose();
    for (const rt of this.mips) rt.dispose();
    this.down.dispose(); this.up.dispose(); this.copy.dispose(); this.final.dispose();
  }
}
