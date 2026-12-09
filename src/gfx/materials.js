// Material library for NULL//PULSE GPU scenes: physically based metal and glass, print stock, and
// three custom HDR shaders (organic emissive core, fresnel membrane, travelling light orbit).
// Values are tuned against the procedural studio env (environment.js); every material is created
// through a factory so the Look Lab and the title share exactly the same definitions.
import * as THREE from './three.js';
import { brushedMetal, paperFibre } from './textures.js';

export const PALETTE = {
  ink: new THREE.Color('#09090B'),
  paper: new THREE.Color('#FFFFFF'),
  signal: new THREE.Color('#FF1E56'),
};

// Ashima/stegu 3D simplex noise (MIT). Shared by the organic shaders.
export const GLSL_NOISE = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

let shared = null;
function sharedTextures() {
  if (!shared) shared = { brushed: brushedMetal({ size: 512 }), paper: paperFibre({ size: 256 }) };
  return shared;
}
export function disposeSharedTextures() {
  if (!shared) return;
  shared.brushed.roughness.dispose(); shared.brushed.normal.dispose(); shared.paper.dispose();
  shared = null;
}

/** Polished chrome: near-mirror, very slightly warm so it does not read as blue plastic. */
export function chrome({ roughness = 0.07, tint = '#e9e7e4', env = 1.25 } = {}) {
  return new THREE.MeshPhysicalMaterial({ color: tint, metalness: 1, roughness, envMapIntensity: env, name: 'chrome' });
}

/** Brushed steel with anisotropic highlights following the brush direction (U). */
export function brushed({ roughness = 0.34, anisotropy = 0.85, rotation = 0, tint = '#c6c9cf', env = 1.1, repeat = [2, 1] } = {}) {
  const t = sharedTextures().brushed;
  const r = t.roughness.clone(); r.repeat.set(...repeat); r.needsUpdate = true;
  const n = t.normal.clone(); n.repeat.set(...repeat); n.needsUpdate = true;
  return new THREE.MeshPhysicalMaterial({
    color: tint, metalness: 1, roughness, roughnessMap: r, normalMap: n, normalScale: new THREE.Vector2(0.35, 0.35),
    anisotropy, anisotropyRotation: rotation, envMapIntensity: env, name: 'brushed',
  });
}

/** Dark gunmetal for secondary structure (keeps chrome from dominating every surface). */
export function gunmetal({ roughness = 0.42, tint = '#2b2d33', env = 1 } = {}) {
  const t = sharedTextures().brushed;
  return new THREE.MeshPhysicalMaterial({ color: tint, metalness: 1, roughness, roughnessMap: t.roughness, envMapIntensity: env, name: 'gunmetal' });
}

/**
 * Optical glass. With `transmission` (mid/high tier) it refracts what is behind it, has thickness,
 * IOR and a faint dispersion. Without it (low tier / no half float) it falls back to a reflective
 * thin shell that still reads as glass via fresnel and the env, not as a grey translucent card.
 */
export function glass({ transmission = true, roughness = 0.035, ior = 1.52, thickness = 0.9, dispersion = 0.35, tint = '#f4f8ff', attenuation = '#dfe9ff', attenuationDistance = 3.2, env = 1.15 } = {}) {
  if (transmission) {
    return new THREE.MeshPhysicalMaterial({
      color: tint, metalness: 0, roughness, transmission: 1, thickness, ior, dispersion,
      attenuationColor: attenuation, attenuationDistance, specularIntensity: 1, envMapIntensity: env,
      clearcoat: 0.6, clearcoatRoughness: 0.04, name: 'glass',
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color: tint, metalness: 0, roughness, transparent: true, opacity: 0.16, depthWrite: false,
    envMapIntensity: env * 1.6, clearcoat: 1, clearcoatRoughness: 0.02, ior, side: THREE.DoubleSide, name: 'glass-fallback',
  });
}

/** Print stock: a canvas-printed face, paper fibre bump, matte with a soft sheen. */
export function paper({ map = null, color = '#ffffff', roughness = 0.82 } = {}) {
  return new THREE.MeshPhysicalMaterial({
    color, map, roughness, metalness: 0, normalMap: sharedTextures().paper, normalScale: new THREE.Vector2(0.25, 0.25),
    sheen: 0.4, sheenRoughness: 0.6, sheenColor: '#ffffff', envMapIntensity: 0.6, name: 'paper',
  });
}

export function ink({ roughness = 0.55 } = {}) {
  return new THREE.MeshPhysicalMaterial({ color: '#0b0b0e', roughness, metalness: 0.1, clearcoat: 0.4, clearcoatRoughness: 0.3, name: 'ink' });
}

/**
 * PULSE ORGANISM: a living SIGNAL core. Vertex displacement by layered simplex noise (with
 * finite-difference normals), heartbeat swelling, HDR emissive veins and a hot fresnel rim.
 * Output is linear HDR (no tone mapping): the compositor owns exposure and bloom.
 */
export function coreOrganism() {
  return new THREE.ShaderMaterial({
    name: 'core-organism',
    uniforms: {
      uTime: { value: 0 }, uPulse: { value: 0 }, uGlow: { value: 1 }, uAgitation: { value: 0.35 },
      uColor: { value: PALETTE.signal.clone() }, uDeep: { value: new THREE.Color(0.16, 0.0, 0.02) },
    },
    vertexShader: /* glsl */`
      uniform float uTime, uPulse, uAgitation;
      varying vec3 vN; varying vec3 vV; varying float vD; varying vec3 vP;
      ${GLSL_NOISE}
      float field(vec3 p){
        float t = uTime * 0.35;
        float n = snoise(p * 1.6 + vec3(0.0, t, t * 0.6)) * 0.55 + snoise(p * 3.7 - vec3(t * 1.3)) * 0.22 + snoise(p * 8.0 + t) * 0.06;
        return n * uAgitation + uPulse * 0.16;
      }
      vec3 displaced(vec3 p){ vec3 n = normalize(p); return p + n * field(n); }
      void main(){
        vec3 p = displaced(position);
        vec3 n0 = normalize(position);
        vec3 t1 = normalize(cross(n0, abs(n0.y) < 0.95 ? vec3(0.0,1.0,0.0) : vec3(1.0,0.0,0.0)));
        vec3 t2 = cross(n0, t1);
        float e = 0.012;
        vec3 pa = displaced(normalize(position + t1 * e) * length(position));
        vec3 pb = displaced(normalize(position + t2 * e) * length(position));
        vec3 n = normalize(cross(pa - p, pb - p));
        if (dot(n, n0) < 0.0) n = -n;
        vD = field(n0); vP = position;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * n); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uPulse, uGlow; uniform vec3 uColor, uDeep;
      varying vec3 vN; varying vec3 vV; varying float vD; varying vec3 vP;
      ${GLSL_NOISE}
      void main(){
        float ndv = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 2.6);
        // veins: ridged noise flowing across the surface
        float v = 1.0 - abs(snoise(vP * 3.1 + vec3(0.0, uTime * 0.25, 0.0)));
        v = pow(v, 7.0);
        float cells = smoothstep(0.35, 0.95, snoise(vP * 6.0 - uTime * 0.15) * 0.5 + 0.5);
        vec3 body = mix(uDeep, uColor * 0.55, ndv * 0.6 + vD * 1.2 + 0.15);
        vec3 col = body + uColor * (v * 2.4 + cells * 0.25) * (0.6 + uPulse * 1.6);
        col += mix(uColor, vec3(1.0, 0.72, 0.8), 0.35) * fres * (2.2 + uPulse * 4.0);
        // hot centre facing the camera during the beat
        col += vec3(1.0, 0.55, 0.65) * pow(ndv, 6.0) * uPulse * 1.5;
        gl_FragColor = vec4(col * uGlow, 1.0);
      }`,
  });
}

/** Thin additive fresnel membrane around the core: makes the organism feel volumetric. */
export function membrane() {
  return new THREE.ShaderMaterial({
    name: 'core-membrane', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uGlow: { value: 1 }, uColor: { value: PALETTE.signal.clone() } },
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uGlow; uniform vec3 uColor; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      ${GLSL_NOISE}
      void main(){
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
        float n = snoise(vP * 2.2 + uTime * 0.2) * 0.5 + 0.5;
        gl_FragColor = vec4(uColor * f * (0.5 + n) * 0.9 * uGlow, 1.0);
      }`,
  });
}

/** Light travelling along a tube (uv.x = arc length). Dash count/speed/duty are uniforms. */
export function lightOrbit({ color = '#ffffff', intensity = 3 } = {}) {
  return new THREE.ShaderMaterial({
    name: 'light-orbit', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uGlow: { value: 1 }, uColor: { value: new THREE.Color(color).multiplyScalar(intensity) },
      uCount: { value: 3 }, uDuty: { value: 0.18 }, uSpeed: { value: 0.12 }, uBase: { value: 0.04 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: /* glsl */`
      uniform float uTime, uGlow, uCount, uDuty, uSpeed, uBase; uniform vec3 uColor; varying vec2 vUv;
      void main(){
        float x = fract(vUv.x * uCount - uTime * uSpeed);
        float head = smoothstep(uDuty, 0.0, x) * smoothstep(0.0, 0.01, x);   // bright head, long tail
        float a = uBase + head * head;
        gl_FragColor = vec4(uColor * a * uGlow, 1.0);
      }`,
  });
}
