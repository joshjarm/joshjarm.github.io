// Keep the trails above the ridges and below the text. No WebGL required.
export function setupMeteor(reduced) {
  const sky=document.querySelector('.opening');
  const stars=Array.from({length:2},()=>{
    const star=document.createElement('i');
    star.className='meteor';
    star.setAttribute('aria-hidden','true');
    sky.prepend(star);
    return star;
  });
  const rect=selector=>document.querySelector(selector).getBoundingClientRect();
  const between=(min,max)=>min+Math.random()*(max-min);
  const flights=new Set();
  let inView=false, timer, first=true;
  function schedule(){
    timer=setTimeout(cross,first?1050:between(9000,17000));
  }
  function cross(){
    const field=sky.getBoundingClientRect(), w=field.width;
    const title=rect('h1'), build=rect('.build'), intro=rect('.intro');
    const header=rect('header').bottom;
    const wide=w>=810 && title.bottom>header+8 && build.bottom<innerHeight-15;
    let low=Math.min(innerHeight-4,rect('.feature').top-6);
    let high=Math.max(header+4,intro.bottom+3);
    if(!wide && low-high<20 && intro.bottom<header+25){
      // Visitors who followed #fractalite still see sky above the demo.
      high=header+3;
      low=Math.min(innerHeight-4,rect('.stage').top-7,rect('.eyebrow').top-8);
    }
    if(!wide && low-high<20){timer=setTimeout(cross,1500);return}
    function launch(star,right,delay){
      let x,dx,y,dy;
      if(wide){
        // The longest headline leaves a clear lane on each side.
        x=w*between(.018,.042);
        dx=Math.min(w*.19,between(255,340));
        y=title.bottom+(right?between(14,25):between(-10,2));
        dy=between(70,102);
      }else{
        // Leave the middle clear when both trails share a narrow sky.
        x=w*between(.015,.04);
        dx=Math.min(w*(first ? .43 : between(.5,.72)),430);
        y=high+between(0,4);
        dy=Math.min(low-y,between(54,88));
      }
      if(right){x=w-x;dx=-dx}
      const angle=Math.atan2(dy,dx), distance=Math.hypot(dx,dy);
      star.style.width=Math.min(185,distance*.56)+'px';
      const at=t=>'translate3d('+(x+t*dx)+'px,'+(y-field.top+t*dy)+'px,0) rotate('+angle+'rad)';
      const flight=star.animate([
        {transform:at(0),opacity:0},
        {transform:at(.34),offset:.34,opacity:.95},
        {transform:at(.57),offset:.57,opacity:1},
        {transform:at(1),opacity:0}
      ],{delay,duration:first?1750:between(1450,1850)});
      flights.add(flight);
      flight.onfinish=()=>{
        flights.delete(flight);
        if(!flights.size)schedule();
      };
    }
    launch(stars[0],!first && Math.random()<.5,0);
    if(first)launch(stars[1],true,wide?480:750);
    first=false;
  }
  function sync(){
    const active=inView && !document.hidden && !reduced.matches &&
      document.documentElement.dataset.motion!=='off' && !document.querySelector('dialog[open]');
    clearTimeout(timer);
    for(const animation of flights){
      if(!active)animation.pause();
      else if(animation.playState==='paused')animation.play();
    }
    if(active&&!flights.size)schedule();
  }
  // A paused desktop trail shouldn't cover text after a phone rotation.
  let width=sky.clientWidth;
  new ResizeObserver(()=>{
    if(width===sky.clientWidth)return;
    width=sky.clientWidth;
    for(const flight of flights)flight.cancel();
    flights.clear();
    sync();
  }).observe(sky);
  new IntersectionObserver(([e])=>{inView=e.isIntersecting;sync()}).observe(sky);
  document.addEventListener('portfolio-motion',sync);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  const dialogs=new MutationObserver(sync);
  document.querySelectorAll('dialog').forEach(el=>dialogs.observe(el,{attributeFilter:['open']}));
}
