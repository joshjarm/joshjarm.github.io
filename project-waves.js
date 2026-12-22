// Recreate the two cubic curves in ridges.svg at the cover's own resolution.
// One path per cover keeps the artwork, text and link hit areas stationary.
(()=>{
  const ns='http://www.w3.org/2000/svg';
  const visible=new Set();
  const covers=new Map();
  let frame=0, last=0;

  function createPath(cover){
    const svg=document.createElementNS(ns,'svg');
    const path=document.createElementNS(ns,'path');
    svg.setAttribute('class','project-waves');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('viewBox','0 0 800 360');
    svg.setAttribute('preserveAspectRatio','none');
    svg.append(path);
    cover.prepend(svg);
    return path;
  }

  function draw(wave,dt){
    const {phase,speed,goal}=wave;
    wave.time+=dt*speed;
    const follow=1-Math.exp(-dt*7);
    wave.x+=(goal.x-wave.x)*follow;
    wave.lift+=(goal.lift-wave.lift)*(1-Math.exp(-dt*(goal.lift?5:2.9)));

    // A long swell and a weaker countercurrent travel at different speeds.
    // Sample both edges too, where the software screenshots leave a narrow gap.
    const {time,x,lift}=wave;
    function offset(at){
      const near=Math.exp(-8*(at-x)**2);
      return 14*Math.sin(time*.68+phase-5.8*at)
        +5*Math.sin(time*.46+phase*2+8*at)-lift*(7+24*near);
    }
    const left=offset(0), rise=offset(.22), fall=offset(.35);
    const middle=offset(.53), right=offset(.87), end=offset(1);
    const spread=7*Math.sin(time*.52+phase)+lift*6;
    let d='';
    for(let i=0;i<23;i++){
      const t=i/22;
      const fan=(t-.5)*spread;
      d+='M-20 '+(315-50*t+left+fan).toFixed(2)
        +'C180 '+(160+430*t+rise+fan).toFixed(2)
        +' 235 '+(468-210*t+fall).toFixed(2)
        +' 425 '+(230+85*t+middle-fan).toFixed(2)
        +'S700 '+(240-345*t+right).toFixed(2)
        +' 860 '+(85+210*t+end+fan).toFixed(2);
    }
    wave.path.setAttribute('d',d);
  }

  function tick(now){
    if(!last || now-last>=31){
      const dt=last?Math.min(.10,(now-last)/1000):0;
      last=now;
      for(const wave of visible)draw(wave,dt);
    }
    frame=requestAnimationFrame(tick);
  }
  function sync(){
    const root=document.documentElement;
    const active=visible.size && root.dataset.motion==='on' && !document.hidden
      && !root.classList.contains('desktop-open') && !document.querySelector('dialog[open]');
    if(!active){
      cancelAnimationFrame(frame);
      last=frame=0;
      return;
    }
    for(const wave of visible)wave.path??=createPath(wave.cover);
    if(!frame)frame=requestAnimationFrame(tick);
  }

  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const wave=covers.get(entry.target);
      if(entry.isIntersecting)visible.add(wave);
      else{
        visible.delete(wave);
        wave.lift=wave.goal.lift=0;
      }
    }
    sync();
  });
  document.querySelectorAll('#projects .cover').forEach((cover,i)=>{
    const goal={x:.5,lift:0};
    const wave={cover,goal,x:.5,lift:0,time:0,phase:i*2.4,speed:.92+(i*3%7)*.03};
    covers.set(cover,wave);
    observer.observe(cover);
    // The transparent Details button spans the card, so listen on its parent.
    const card=cover.closest('article');
    const settle=()=>{goal.lift=0};
    card.addEventListener('pointermove',event=>{
      if(event.pointerType==='touch'||!frame||!visible.has(wave))return;
      const r=cover.getBoundingClientRect();
      const y=(event.clientY-r.top)/r.height;
      if(y<0||y>1){settle();return}
      const x=(event.clientX-r.left)/r.width;
      if(!goal.lift && wave.lift<.02)wave.x=x;
      goal.x=x;
      goal.lift=.56+.44*y;
    },{passive:true});
    card.addEventListener('pointerleave',settle);
    card.addEventListener('pointercancel',settle);
  });
  window.addEventListener('blur',()=>{for(const wave of visible)wave.goal.lift=0});
  document.addEventListener('portfolio-motion',sync);
  document.addEventListener('visibilitychange',sync);
  const overlays=new MutationObserver(sync);
  overlays.observe(document.documentElement,{attributeFilter:['class']});
  document.querySelectorAll('dialog').forEach(el=>overlays.observe(el,{attributeFilter:['open']}));
})();
