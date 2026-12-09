// Procedural studio environment for reflections. Chrome is only as good as what it reflects: a flat
// grey env makes metal look like plastic. This builds a dark studio with long softbox strips (the
// signature streaks on polished metal), a cool fill, a warm kicker and a restrained SIGNAL bounce,
// then prefilters it with PMREM. No HDR image download, deterministic, rebuilt per tier size.
import * as THREE from './three.js';

/**
 * @param {THREE.WebGLRenderer} renderer
 * @param {{size?:number, signal?:number, strength?:number}} o
 * @returns {{texture:THREE.Texture, dispose:()=>void}}
 */
export function createStudioEnvironment(renderer, { size = 256, signal = 1, strength = 1 } = {}) {
  const scene = new THREE.Scene();
  const disposables = [];
  const add = (geometry, color, scalar, position, rotation = [0, 0, 0]) => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(scalar * strength), side: THREE.DoubleSide, toneMapped: false });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    scene.add(mesh);
    disposables.push(geometry, material);
    return mesh;
  };
  // the room: almost black, a touch lighter at the floor so lower bevels read
  const room = new THREE.BoxGeometry(30, 18, 30);
  const roomMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {},
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = clamp(vP.y / 9.0 * 0.5 + 0.5, 0.0, 1.0);
        vec3 c = mix(vec3(0.020,0.020,0.024), vec3(0.006,0.006,0.008), h);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(room, roomMat));
  disposables.push(room, roomMat);

  // overhead key softbox, long and thin: the main streak across horizontal bevels
  add(new THREE.PlaneGeometry(14, 1.1), '#ffffff', 9, [0, 8.5, -1], [Math.PI / 2, 0, 0]);
  add(new THREE.PlaneGeometry(10, 0.35), '#ffffff', 14, [0, 8.4, 3.5], [Math.PI / 2, 0, 0.0]);
  // vertical side strips: tall highlights along the slash faces
  add(new THREE.PlaneGeometry(0.7, 12), '#eef3ff', 11, [-9, 1, 2], [0, Math.PI / 2, 0]);
  add(new THREE.PlaneGeometry(0.45, 12), '#ffffff', 7, [9, 1, -3], [0, -Math.PI / 2, 0]);
  // back rim strip: separates silhouettes from the black
  add(new THREE.PlaneGeometry(16, 0.28), '#ffffff', 16, [0, 2.2, -12], [0, 0, 0]);
  add(new THREE.PlaneGeometry(0.22, 10), '#dfe7ff', 10, [-4, 0, -12], [0, 0, 0]);
  // warm kicker low right (keeps chrome from reading blue-cold)
  add(new THREE.PlaneGeometry(2.4, 1.6), '#ffd9b8', 2.2, [7, -5, 6], [0, -0.8, 0]);
  // restrained SIGNAL bounce from below-front: pink lives in reflections, not as a neon wash
  add(new THREE.PlaneGeometry(6, 1.2), '#ff1e56', 2.4 * signal, [0, -8.4, 4], [-Math.PI / 2, 0, 0]);
  // a dim front card so faces pointing at the camera are not pure black
  add(new THREE.PlaneGeometry(9, 5), '#ffffff', 0.32, [0, 0, 13], [0, Math.PI, 0]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.012, 0.1, 60, { size });
  pmrem.dispose();
  for (const d of disposables) d.dispose();
  return { texture: target.texture, dispose: () => target.dispose() };
}
