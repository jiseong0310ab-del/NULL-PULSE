// Isolated C02 feasibility experiment. No production imports, storage or audio.
const canvas = document.querySelector('#optics'), plate = document.querySelector('#plate');
const status = document.querySelector('#status'), time = document.querySelector('#time');
const seconds = document.querySelector('#seconds'), stage = document.querySelector('#stage');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const forced = new URLSearchParams(location.search).get('fallback') === '1';
let enabled = !forced, renderer = null, ready = false, t = 0, reason = 'loading', disposed = false;

const vert = `#version 300 es
out vec2 vUv;
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0., 1.);
}`;
const frag = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 outColor;
uniform sampler2D uPlate;
uniform vec2 uCover;
uniform float uTime;
void main(){
  vec2 uv = (vUv-.5)*uCover+.5;
  vec3 s = texture(uPlate,uv).rgb;
  // LDR only: approximate linear-light grade, a restrained localized lighting pass.
  vec3 c=pow(max(s,vec3(0.)),vec3(2.2));
  float lum=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(lum),c,.82);
  vec2 lightPos=vec2(.50+.16*sin(uTime*.31),.68+.08*cos(uTime*.24));
  float light=exp(-dot((vUv-lightPos)*vec2(1.1,1.),(vUv-lightPos)*vec2(1.1,1.))*8.);
  c=c*vec3(.91,.87,1.06)+light*vec3(.043,.026,.055);
  float edge=smoothstep(.27,.76,length((vUv-.5)*vec2(.95,1.)));
  c*=1.-edge*.19;
  outColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);
}`;

function createRenderer() {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true});
  if(!gl) throw Error('WebGL2 unavailable');
  let vs,fs,program,texture,vao;
  const release=()=>{
    if(gl.isContextLost()) return;
    if(texture) gl.deleteTexture(texture);
    if(vao) gl.deleteVertexArray(vao);
    if(program) gl.deleteProgram(program);
    if(vs) gl.deleteShader(vs);
    if(fs) gl.deleteShader(fs);
  };
  function compile(type,src) {
    const shader=gl.createShader(type);
    if(!shader) throw Error('shader allocation failed');
    gl.shaderSource(shader,src);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
      const message=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw Error(message||'shader compile failed');
    }
    return shader;
  }
  try {
    vs=compile(gl.VERTEX_SHADER,vert);fs=compile(gl.FRAGMENT_SHADER,frag);
    program=gl.createProgram(); if(!program) throw Error('program allocation failed');
    gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program)||'link failed');
    gl.deleteShader(vs);gl.deleteShader(fs);vs=fs=null;
    vao=gl.createVertexArray();texture=gl.createTexture();
    if(!vao||!texture) throw Error('texture/VAO allocation failed');
    gl.bindVertexArray(vao);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    const maxSize=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE));
    const scale=Math.min(1,maxSize/Math.max(plate.naturalWidth,plate.naturalHeight));
    const source=document.createElement('canvas');
    source.width=Math.max(1,Math.floor(plate.naturalWidth*scale));
    source.height=Math.max(1,Math.floor(plate.naturalHeight*scale));
    source.getContext('2d').drawImage(plate,0,0,source.width,source.height);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    const sourceAspect=source.width/source.height;
    source.width=source.height=1;
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.useProgram(program);
    gl.uniform1i(gl.getUniformLocation(program,'uPlate'),0);
    const cover=gl.getUniformLocation(program,'uCover'), clock=gl.getUniformLocation(program,'uTime');
    if(gl.getError()!==gl.NO_ERROR) throw Error('texture setup failed');
    return {gl, release, draw(at) {
      if(gl.isContextLost()) throw Error('context lost');
      const dpr=Math.min(devicePixelRatio||1,2), w=Math.max(1,Math.round(stage.clientWidth*dpr)), h=Math.max(1,Math.round(stage.clientHeight*dpr));
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      gl.viewport(0,0,w,h);gl.useProgram(program);gl.bindVertexArray(vao);gl.bindTexture(gl.TEXTURE_2D,texture);
      const a=w/h;
      gl.uniform2f(cover,Math.min(1,a/sourceAspect),Math.min(1,sourceAspect/a));gl.uniform1f(clock,at);
      gl.drawArrays(gl.TRIANGLES,0,3);
      if(gl.getError()!==gl.NO_ERROR) throw Error('draw failed');
    }};
  }catch(error){release();throw error;}
}
function fallback(message) {
  renderer?.release();renderer=null;reason=message;canvas.hidden=true;status.textContent='Original plate / '+message;
}
function renderAt(value) {
  t=Math.max(0,Math.min(15,Number.isFinite(value)?value:0));
  time.value=String(t);seconds.value=t.toFixed(2)+' s';
  if(disposed||!ready) return {mode:'loading',t};
  if(!enabled||reduced.matches){canvas.hidden=true;status.textContent='Original plate / '+(reduced.matches?'reduced motion':'comparison');return {mode:'original',t};}
  try {
    if(!renderer) renderer=createRenderer();
    renderer.draw(t);canvas.hidden=false;reason='WebGL2 LDR';status.textContent=reason;
    return {mode:'webgl2',t,width:canvas.width,height:canvas.height};
  }catch(error){fallback(error.message);return {mode:'fallback',t,reason};}
}
window.cinegraph={renderAt,get ready(){return ready;},get reason(){return reason;},get mode(){return canvas.hidden?'original':'webgl2';}};
time.addEventListener('input',()=>renderAt(Number(time.value)));
document.querySelector('#compare').addEventListener('click',()=>{enabled=!enabled;renderAt(t);});
reduced.addEventListener('change',()=>renderAt(t));
window.addEventListener('resize',()=>renderAt(t));
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();renderer=null;enabled=false;fallback('context lost; original retained');});
canvas.addEventListener('webglcontextrestored',()=>{reason='context restored; toggle optical to retry';status.textContent=reason;});
window.addEventListener('pagehide',event=>{if(!event.persisted){disposed=true;renderer?.release();renderer=null;}});
try{await plate.decode();ready=true;renderAt(0);}catch(error){ready=true;enabled=false;fallback('image unavailable');}
