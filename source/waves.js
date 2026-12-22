import {setupMeteor} from './meteor.js';
import {BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, OrthographicCamera, PlaneGeometry, Points, Scene,
        ShaderMaterial, Vector2, WebGLRenderer} from 'three';

// The original sky stays visible underneath. Each highlight has its own
// phase, period and intensity, with slow variation between successive peaks.
function starlight(centers, seconds, pixelScale) {
  const positions=[], pulses=[];
  for(let i=0;i<centers.length;i+=2){
    positions.push(2*centers[i]-1, 2*centers[i+1]-1, 0);
    pulses.push(2*Math.PI*Math.random(), 2*Math.PI/(6+6*Math.random()), .22+.23*Math.random());
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('pulse',new Float32BufferAttribute(pulses,3));
  const material=new ShaderMaterial({
    transparent:true, depthTest:false, depthWrite:false,
    uniforms:{seconds,pixelScale},
    vertexShader:`
      attribute vec3 pulse;
      uniform float seconds, pixelScale;
      varying float brightness;
      void main(){
        float slow = sin(seconds*.24 + pulse.x*3.7);
        float cycle = .5 + .5*cos(seconds*pulse.y + pulse.x + .65*slow);
        brightness = pulse.z * cycle*cycle*cycle * (.83 + .17*slow);
        gl_Position = vec4(position,1.);
        gl_PointSize = 6.0*pixelScale;
      }`,
    fragmentShader:`
      varying float brightness;
      void main(){
        vec2 p = gl_PointCoord*2.-1.;
        float r2 = dot(p,p);
        float light = .90*exp(-12.*r2) + .10*exp(-3.8*r2);
        gl_FragColor = vec4(.93,1.,.78,brightness*light);
      }`
  });
  const stars=new Points(geometry,material);
  // Composite the contours over the stars, including as a ridge rolls past.
  stars.renderOrder=-1;
  stars.frustumCulled=false;
  return stars;
}

// Move a sparse grid under the original contour drawing. All distances
// are in CSS pixels so the same small movement works at different DPIs.
function terrain(contours, uniforms, renderer) {
  const texture = new CanvasTexture(contours);
  contours.addEventListener('redraw',()=>{texture.needsUpdate=true});
  texture.premultiplyAlpha = true;
  // Portrait layouts compress the drawing much more in X than in Y.
  // Sample along the long footprint without blurring the narrow ridges.
  texture.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const material = new ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, premultipliedAlpha: true,
    uniforms: {...uniforms, map: {value:texture}},
    vertexShader: `
      varying vec2 st;
      uniform vec2 size, cursor;
      uniform float seconds, influence;
      void main() {
        st = uv;
        vec2 delta = (uv-cursor)*size;
        float radius = clamp(size.x*.125,68.,155.);
        float locality = exp(-dot(delta,delta)/(2.*radius*radius));
        // Traveling crests with a shorter, slower counter-wave. Ease out
        // at the edges so the original landscape always covers the panel.
        float phase = uv.x*8.6 + uv.y*3.6 - seconds*.63;
        float swell = 9.5*sin(phase) + 4.5*sin(uv.x*14.7 - uv.y*5.2 + seconds*.47);
        float roll = 7.0*cos(phase*.87 + uv.y*2.);
        float lift = 10.*locality*influence;
        float fadeY = smoothstep(0.,.105,uv.y) * (1.-smoothstep(.82,1.,uv.y));
        float fadeX = smoothstep(0.,.08,min(uv.x,1.-uv.x));
        float scale = smoothstep(220.,1050.,size.x)*.55 + .45;
        vec2 offset = vec2(roll*fadeX,swell+lift)*scale*fadeY;
        gl_Position = vec4(position.xy + 2.*offset/size,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D map;
      void main(){ gl_FragColor=texture2D(map,st); }`
  });
  const surface = new Mesh(new PlaneGeometry(2,2,96,48), material);
  surface.frustumCulled = false;
  return surface;
}

export function setupWaves(reduced, centers) {
  setupMeteor(reduced);
  const feature=document.querySelector('.opening');
  const layer=feature.querySelector('.land');
  const still=layer.querySelector('.contours');
  const canvas=layer.querySelector('.waves');
  const scene=new Scene(), camera=new OrthographicCamera(-1,1,1,-1,0,2);
  const size=new Vector2(), cursor=new Vector2(.5,.5), goal=cursor.clone();
  const seconds={value:0}, influence={value:0}, pixelScale={value:1};
  let renderer, visible=false, lost=false, active=false, paused=false;
  let amount=0, frame=0, last=0;

  function wake(){
    if(active&&!frame)frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;
    if(!active)return;
    const moving=Math.abs(amount-influence.value)>.001 ||
                 (amount>0&&goal.distanceToSquared(cursor)>1e-7);
    const dt=last ? Math.min(.09,(now-last)/1000) : 0;
    // One clock keeps the sky and water in sync with the pause control.
    if(!last || dt>=.031){
      last=now;
      if(!paused){
        seconds.value+=dt;
      }
      cursor.lerp(goal,1-Math.exp(-6*dt));
      influence.value+=(amount-influence.value)*(1-Math.exp(-4.5*dt));
      renderer.render(scene,camera);
      still.hidden=true;
      canvas.hidden=false;
    }
    if(!paused||moving)wake();
    else last=0;
  }
  function resize(){
    if(!active)return;
    const w=layer.clientWidth, h=layer.clientHeight;
    if(!w||!h)return;
    size.set(w,h);
    const scale=Math.min(Math.max(w<550?1.6:1,devicePixelRatio),2,still.width/w,1380/h);
    pixelScale.value=scale*(w<550 ? .78 : 1);
    renderer.setSize(Math.round(w*scale),Math.round(h*scale),false);
    last=0;
    wake();
  }
  function initialize(){
    const context=canvas.getContext('webgl2',{alpha:true,depth:false,antialias:false});
    if(!context)return false;
    renderer=new WebGLRenderer({canvas,context,alpha:true,depth:false,antialias:false});
    if(centers.length)scene.add(starlight(centers,seconds,pixelScale));
    scene.add(terrain(still,{size:{value:size},cursor:{value:cursor},seconds,influence},renderer));
    return true;
  }
  function sync(){
    active=visible&&!reduced.matches&&!document.hidden&&!lost&&!document.querySelector('dialog[open]');
    if(active&&!renderer){
      try { lost=!initialize() } catch { lost=true }
      active=!lost;
    }
    if(active){resize();return}
    cancelAnimationFrame(frame);
    frame=last=amount=influence.value=0;
    if(reduced.matches||lost){
      canvas.hidden=true;
      still.hidden=false;
    }
  }

  feature.addEventListener('pointermove',event=>{
    if(!active||event.pointerType==='touch')return;
    const rect=layer.getBoundingClientRect();
    goal.set((event.clientX-rect.left)/rect.width,1-(event.clientY-rect.top)/rect.height);
    if(influence.value<.001)cursor.copy(goal);
    amount=event.target.closest('.stage,button') ? .35 : 1;
    wake();
  },{passive:true});
  function settle(){amount=0;wake()}
  feature.addEventListener('pointerleave',settle);
  feature.addEventListener('pointercancel',settle);
  window.addEventListener('blur',settle);
  new ResizeObserver(resize).observe(layer);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(layer);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  const dialogs=new MutationObserver(sync);
  document.querySelectorAll('dialog').forEach(dialog=>dialogs.observe(dialog,{attributeFilter:['open']}));
  canvas.addEventListener('webglcontextlost',()=>{lost=true;sync()});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;sync()});
  return {pause(value){paused=value;last=0;wake()}};
}
