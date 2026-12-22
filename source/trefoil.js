import { setupWaves } from './waves.js';
import './wireframe.js';
import {Scene,OrthographicCamera,WebGLRenderer,Curve,Vector3,Mesh,ShaderMaterial,TubeGeometry} from 'three';

// The curve closes after two turns around its center and three through its plane.
class Trefoil extends Curve {
  getPoint(t, v=new Vector3()) {
    const a=t*Math.PI*2;
    return v.set(Math.sin(a)+2*Math.sin(2*a),Math.cos(a)-2*Math.cos(2*a),1.14*Math.sin(3*a));
  }
}
const canvas=document.querySelector('#object');
const stage=canvas.parentElement;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
// desktop.js draws the still sky and supplies the same coordinates to WebGL.
const waves = setupWaves(reduced, typeof starCenters === "undefined" ? [] : starCenters);
document.addEventListener('portfolio-motion',e=>waves?.pause(!e.detail));
function createStudio() {
  const context=canvas.getContext('webgl2',{antialias:true,alpha:true});
  if(!context) return;
  const renderer=new WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const scene=new Scene(), camera=new OrthographicCamera(-4.3,4.3,3.58,-3.58,.1,30);
  camera.position.z=10;
  const geometry=new TubeGeometry(new Trefoil(),336,.64,60,true);
  const material=new ShaderMaterial({
    vertexShader:`
      varying vec3 vN;
      varying vec2 st;
      varying float depth;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        st=uv; vN=normalMatrix*normal;
        depth=p.z+10.;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 vN;
      varying vec2 st;
      varying float depth;
      void main(){
        vec3 n=normalize(vN);
        float key=clamp(dot(n,normalize(vec3(-.46,.77,.63)))*.5+.5,0.,1.);
        float raised=smoothstep(-1.2,1.8,depth);
        float rim=pow(1.-max(n.z,0.),2.);
        vec3 back=mix(vec3(.01,.17,.135),vec3(.08,.82,.40),key);
        vec3 front=mix(vec3(.19,.62,.02),vec3(.88,1.,.21),key);
        vec3 base=mix(back,front,raised);
        vec2 grid=st*vec2(94.,18.);
        vec2 pixel=max(fwidth(grid),vec2(.0001));
        vec2 lines=abs(fract(grid-.5)-.5)/pixel;
        float wire=(1.-smoothstep(.12,.84,min(lines.x,lines.y)))*(1.-smoothstep(.26,.72,max(pixel.x,pixel.y)));
        vec3 color=mix(base,vec3(.86,1.,.65),wire*.8);
        color+=rim*vec3(.22,.39,.23);
        color+=pow(max(dot(n,normalize(vec3(-.4,.6,.96))),0.),12.)*vec3(.14,.13,.05);
        gl_FragColor=vec4(color,1.);
      }`
  });
  const knot=new Mesh(geometry,material);scene.add(knot);
  knot.position.y=.1;
  const win=canvas.closest('button');
  const space=win.closest('.space');
  const pose={x:0,y:0,z:0}, look={x:0,y:0};
  let onScreen=false, active=false, paused=false, first=true;
  let elapsed=0, last=0, raf=0;

  // Cache the preference so the render loop never polls media queries.
  let motionAllowed=!reduced.matches;
  const allowMotion=()=>motionAllowed && !paused;
  function paint() {
    if(!active)return;
    knot.rotation.set(
      -.14 + pose.x + look.x + .31*Math.sin(.77*elapsed),
       .27 + pose.y + look.y + .48*Math.sin(.54*elapsed),
       .36 + pose.z + .21*elapsed,'YXZ');
    renderer.render(scene,camera);
  }
  // Keep one render loop. Animated poses run at display cadence. At rest,
  // cap the background drifting at 30 fps and skip hidden scenes entirely.
  function tick(now){
    raf=0;
    if(!active)return;
    const interactive=window.gsap?.isTweening([look,pose]);
    if(!last||interactive||now-last>=32){
      if(last&&allowMotion())elapsed+=Math.min(80,now-last)/1000;
      last=now;
      paint();
    }
    if(allowMotion()||interactive)wake();
  }
  function wake(){
    if(active&&!raf)raf=requestAnimationFrame(tick);
  }
  function size(){
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    const span=Math.max(w/h>1.6 ? 3.85 : 4.12,3.94*h/w);
    Object.assign(camera,{left:-span*w/h,right:span*w/h,top:span,bottom:-span});
    camera.updateProjectionMatrix();
    const scale=Math.min(2.35,1152/w,Math.max(1.65,devicePixelRatio));
    renderer.setSize(w*scale,h*scale,false);
    last=0;
    wake();
  }
  function update(){
    const showing=!win.closest('.demo').hidden&&!win.inert;
    const lost=stage.classList.contains('lost');

    active=onScreen&&showing&&!lost&&!document.hidden&&!document.querySelector('dialog[open]');
    stage.classList.toggle('running',onScreen&&showing&&!lost);
    if(!active){
      cancelAnimationFrame(raf);raf=0;
      window.gsap?.killTweensOf([pose,look]);
      look.x=look.y=0;
      return;
    }
    size();
    if(first&&allowMotion()&&window.gsap){
      first=false;
      gsap.from(pose,{z:-1.3,y:-.5,duration:1.9,ease:'power3.out'});
    }
  }
  document.addEventListener('portfolio-motion',event=>{
    paused=!event.detail;
    if(paused)window.gsap?.killTweensOf(pose);
    last=0;wake();
  });
  function aim(x,y){
    if(!active||reduced.matches||!window.gsap)return;
    gsap.to(look,{x,y,overwrite:true,duration:.38,ease:'power2.out',onComplete:wake});
    wake();
  }
  win.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch')return;
    const rect=win.getBoundingClientRect();
    aim(((e.clientY-rect.top)/rect.height-.5)*2.35,((e.clientX-rect.left)/rect.width-.5)*3);
  });
  win.addEventListener('pointerleave',()=>aim(0,0));
  win.addEventListener('studio-focus',()=>{
    if(!allowMotion()||!active||!window.gsap)return;
    gsap.killTweensOf(pose);
    gsap.to(pose,{x:0,y:0,z:pose.z+Math.PI*2,duration:3.6,ease:'power2.inOut'});
    wake();
  });
  new ResizeObserver(size).observe(stage);
  new IntersectionObserver(([entry])=>{
    onScreen=entry.isIntersecting;
    update();
  }).observe(stage);
  space.addEventListener('viewchange',update);
  document.addEventListener('visibilitychange',update);
  const dialogs=new MutationObserver(update);
  document.querySelectorAll('dialog').forEach(el=>dialogs.observe(el,{attributeFilter:['open']}));
  reduced.addEventListener('change',()=>{
    motionAllowed=!reduced.matches;
    window.gsap?.killTweensOf([pose,look]);
    Object.assign(look,{x:0,y:0});Object.assign(pose,{x:0,y:0,z:0});elapsed=0;update();
  });
  canvas.addEventListener('webglcontextlost',()=>{stage.classList.add('lost');update()});
  canvas.addEventListener('webglcontextrestored',()=>{stage.classList.remove('lost');update()});
}
try { createStudio() } catch { stage.classList.add('lost') }
