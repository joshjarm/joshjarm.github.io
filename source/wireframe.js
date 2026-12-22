import {Scene, OrthographicCamera, WebGLRenderer, PlaneGeometry, Mesh,
        ShaderMaterial, DoubleSide, Vector2} from 'three';

// Wrap a UV grid around the same three-lobed path as the static drawing.
// The camera looks down -Z. Invert the old canvas Y axis before tilting it.
function foldedRing() {
  const geometry = new PlaneGeometry(1, 1, 192, 48);
  const {position, uv} = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const a = uv.getX(i) * 2*Math.PI;
    const t = uv.getY(i) * 2*Math.PI;
    const phase = 3*a + .5;
    const r = 2.02 + .22*Math.cos(phase) + .66*Math.cos(t);
    const z = .62*Math.sin(phase) + .65*Math.sin(t) + .14*Math.cos(2*phase+t);
    position.setXYZ(i, r*Math.cos(a), -r*Math.sin(a), z);
  }
  const material = new ShaderMaterial({
    side: DoubleSide,
    uniforms: {grid: {value: new Vector2()}, weight: {value: 1}},
    vertexShader: `
      varying vec2 st;
      varying float depth;
      void main() {
        st = uv;
        vec4 p = modelViewMatrix * vec4(position, 1.);
        depth = p.z + 10.;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec2 st;
      varying float depth;
      uniform vec2 grid;
      uniform float weight;
      void main() {
        vec2 cell = st * grid;
        vec2 footprint = max(fwidth(cell), vec2(.0001));
        vec2 distancePx = abs(fract(cell-.5)-.5)/footprint;
        // Fade the tightest lines at grazing angles to prevent shimmer.
        vec2 lines = (1.-smoothstep(vec2(0.),vec2(weight),distancePx))
                   * (1.-smoothstep(vec2(.25),vec2(.95),footprint));
        float shade = clamp(.47 + .15*depth + .22*sin(st.y*6.2831853),0.,1.);
        vec3 dark = mix(vec3(.014,.049,.042),vec3(.044,.138,.074),shade);
        vec3 wire = mix(vec3(.05,.45,.30),vec3(.23,.91,.015),smoothstep(.02,.64,shade));
        wire = mix(wire,vec3(.89,1.,.32),smoothstep(.49,.99,shade));
        gl_FragColor = vec4(mix(dark,wire,max(lines.x,lines.y)),1.);
      }`
  });
  return new Mesh(geometry, material);
}

const host = document.querySelector('.mesh-stage');
const canvas = host.querySelector('.mesh-live');
const still = host.querySelector('.mesh');
const toggle = host.querySelector('.mesh-toggle');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let renderer, ring, camera, scene;
let inView=false, paused=false, active=false, failed=false, lost=false;
let time=0, last=0, frame=0;
const tilt = new Vector2(), target = new Vector2();

function init() {
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!context) return false;
  renderer=new WebGLRenderer({canvas,context,alpha:true,antialias:true});
  scene=new Scene();
  camera=new OrthographicCamera(-4,4,2.4,-2.4,.1,24);
  camera.position.z=10;
  ring=foldedRing();
  scene.add(ring);
  canvas.addEventListener('webglcontextlost',()=>{lost=true;sync()});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;sync()});
  return true;
}

function resize() {
  if(!active)return;
  const w=host.clientWidth, h=host.clientHeight;
  const scale=Math.min(3,1050/w);
  const {grid,weight}=ring.material.uniforms;
  grid.value.set(w<200?64:112,w<200?16:26);
  weight.value=scale*(w<200 ? .78 : .92);
  renderer.setSize(w*scale,h*scale,false);
  wake();
}

function paint() {
  // Rotate in the ring's own plane while steering around the viewer's axes.
  ring.rotation.set(-1+.13*Math.sin(.51*time)+tilt.x,
                    .18*Math.sin(.43*time)+tilt.y, .165*time,'YXZ');
  ring.updateMatrix();
  // Sample the silhouette to keep the ring centered even when seen edge-on.
  const m=ring.matrix.elements;
  const p=ring.geometry.attributes.position;
  let lo=Infinity,hi=-Infinity;
  for(let j=0;j<=48;j+=4)for(let i=0;i<192;i+=3){
    const k=j*193+i;
    const y=m[1]*p.getX(k)+m[5]*p.getY(k)+m[9]*p.getZ(k);
    lo=Math.min(lo,y);hi=Math.max(hi,y);
  }
  const center=(hi+lo)*.5;
  const span=Math.max(2.25,(hi-lo)*.53);
  const width=span*canvas.width/canvas.height;
  Object.assign(camera,{left:-width,right:width,top:center+span,bottom:center-span});
  camera.updateProjectionMatrix();
  renderer.render(scene,camera);
}

function wake() {
  if(active&&!frame)frame=requestAnimationFrame(tick);
}
function tick(now) {
  frame=0;
  if(!active)return;
  const moving=tilt.distanceToSquared(target)>1e-7;
  const dt=last ? Math.min(.08,(now-last)/1000) : 0;
  if(!last||moving||dt>=.032){
    if(!paused)time+=dt;
    tilt.lerp(target,1-Math.exp(-11*dt));
    last=now;
    paint();
  }
  if(!paused||moving)wake();
  else last=0;
}

function sync() {
  active=inView&&!document.hidden&&!reduced.matches&&!lost&&!failed&&!document.querySelector('dialog[open]');
  if(active&&!renderer){
    try { failed=!init() } catch { failed=true }
    active=!failed;
  }
  toggle.hidden=canvas.hidden=!active;
  still.hidden=active;
  last=0;
  if(active)resize();
  else {
    cancelAnimationFrame(frame);frame=0;
    target.set(0,0);tilt.set(0,0);
  }
}

canvas.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||!active)return;
  const box=canvas.getBoundingClientRect();
  target.set(((e.clientY-box.top)/box.height-.5)*2.2,((e.clientX-box.left)/box.width-.5)*2.8);
  wake();
});
function resetAim(){target.set(0,0);wake()}
canvas.addEventListener('pointerleave',resetAim);
canvas.addEventListener('pointercancel',resetAim);
document.addEventListener('portfolio-motion',e=>{if(paused===e.detail)toggle.click()});
toggle.addEventListener('click',()=>{
  paused=!paused;
  toggle.title=paused?'Resume wireframe animation':'Pause wireframe animation';
  toggle.setAttribute('aria-label',toggle.title);
  toggle.querySelector('path').setAttribute('d',paused?'M7 5L18 12 7 19Z':'M8 5v14M16 5v14');
  last=0;wake();
});
new ResizeObserver(resize).observe(host);
new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;sync()}).observe(host);
document.addEventListener('visibilitychange',sync);
reduced.addEventListener('change',sync);
const dialogs=new MutationObserver(sync);
document.querySelectorAll('dialog').forEach(el=>dialogs.observe(el,{attributeFilter:['open']}));
