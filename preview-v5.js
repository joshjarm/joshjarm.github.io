// One site-wide motion preference. Visitors can still explicitly play the film.
(()=>{
  const root=document.documentElement, btn=$('.motion');
  const reel=$('#loop'), videoPanel=$('#showreel'), stage=$('.stage');
  const swap=$('.try'), live=$('#workspace'), word=$('.word'), cycle=$('.cycle');
  const phone=matchMedia('(max-width: 790px)');
  const nav=$('header'), menu=$('.nav-toggle'), links=$('.navlinks');
  const actions=$('.feature-actions'), info=$('.feature-info');
  function setMenu(open){
    nav.classList.toggle('menu-open',open);
    menu.setAttribute('aria-expanded',open);
    menu.setAttribute('aria-label',open?'Close menu':'Open menu');
    menu.querySelector('use').setAttribute('href',open?'#i-x':'#i-menu');
  }
  menu.onclick=()=>setMenu(!nav.classList.contains('menu-open'));
  document.addEventListener('click',e=>{
    if(nav.classList.contains('menu-open')&&!menu.contains(e.target))setMenu(false);
  });
  document.addEventListener('focusin',e=>{
    if(nav.classList.contains('menu-open')&&!menu.contains(e.target)&&!links.contains(e.target))setMenu(false);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&nav.classList.contains('menu-open')){
      setMenu(false);menu.focus({preventScroll:true});
    }
  });
  // Keep the tab order in sync with the visual order. Don't reparent the
  // video or the workspace when the visitor rotates the phone.
  function arrangeFeature(){
    setMenu(false);
    if(phone.matches)stage.after(actions,info);
    else $('.copy').append(info,actions);
  }
  phone.addEventListener('change',arrangeFeature);
  arrangeFeature();
  // Anchor the phone contours to the end of the intro, regardless of
  // whether the player or the taller interactive desktop is visible.
  new ResizeObserver(([entry])=>{
    land.parentElement.style.setProperty('--sky-height',Math.round(entry.target.offsetHeight*2.58)+'px');
  }).observe($('.intro'));
  const labels=['software', 'desktop apps', 'server tools', 'game mods', 'Linux desktop environments'];
  let idx=0, moving=!reducedMotion.matches, visible=false, onPage=false, manual=null, busy=false;
  const icons=(b,name,label)=>{
    b.title=label;b.setAttribute('aria-label',label);
    b.querySelector('use').setAttribute('href','#i-'+name);
  };
  const markVideo=()=>icons($('.play'),reel.paused?'play':'pause',reel.paused?'Play demo':'Pause demo');
  function syncVideo(){
    if(visible&&!document.hidden&&!videoPanel.hidden&&!$('dialog[open]')&&(manual??moving)){
      reel.muted=true;
      reel.play().catch(markVideo);
    }else reel.pause();
  }
  function setMotion(on){
    root.dataset.motion=on?'on':'off';
    moving=on; manual=null;
    icons(btn,on?'pause':'play',on?'Pause motion':'Resume motion');
    document.dispatchEvent(new CustomEvent('portfolio-motion',{detail:on}));
    syncVideo();
  }
  setMotion(moving);
  btn.onclick=()=>setMotion(!moving);
  reducedMotion.addEventListener('change',e=>setMotion(!e.matches));
  reel.addEventListener('play',markVideo);
  reel.addEventListener('pause',markVideo);
  $('.play').onclick=()=>{
    manual=reel.paused;
    if(manual)reel.play().catch(markVideo);else reel.pause();
  };
  // Some static hosts serve the whole MP4 without byte-range support.
  // Share a local copy between the two players when seeking is unavailable.
  async function ensureSeekable(){
    if(location.protocol==='file:' || (reel.seekable.length && reel.seekable.end(0)>.1))return;
    try{
      const response=await fetch(reel.currentSrc||reel.src,{cache:'force-cache'});
      if(!response.ok)return;
      const url=URL.createObjectURL(await response.blob());
      const position=reel.currentTime;
      reel.addEventListener('loadedmetadata',()=>{
        reel.currentTime=position;
        syncVideo();
      },{once:true});
      reel.src=url;
      if(!movie.open && !phone.matches)recording.src=url;
    }catch{
      // Keep native playback available when a host disallows the extra read.
    }
  }
  if(reel.readyState>=2)ensureSeekable();
  else reel.addEventListener('loadeddata',ensureSeekable,{once:true});
  const slider=$('.timeline');
  slider.oninput=()=>{
    const time=slider.valueAsNumber;
    reel.currentTime=time;
    slider.style.setProperty('--played',100*time/slider.max+'%');
  };
  reel.ontimeupdate=()=>{
    const t=reel.currentTime, duration=reel.duration||Number(slider.max);
    $('.transport time').textContent='0:'+String(Math.floor(t)).padStart(2,'0')+' / 0:'+Math.round(duration);
    slider.value=t;
    slider.style.setProperty('--played',100*t/duration+'%');
  };
  new IntersectionObserver(([e])=>{visible=e.isIntersecting&&e.intersectionRatio>=.12;syncVideo()},{threshold:.12}).observe(videoPanel);
  new IntersectionObserver(([e])=>{onPage=e.isIntersecting}).observe($('.build'));
  document.addEventListener('visibilitychange',syncVideo);
  const modals=new MutationObserver(syncVideo);
  $$('dialog').forEach(d=>modals.observe(d,{attributeFilter:['open']}));
  $('.watch').onclick=$('.expand').onclick=()=>{
    reel.pause();
    openDialog(movie);
    recording.currentTime=reel.currentTime;
    recording.play().catch(()=>{});
  };
  movie.addEventListener('close',()=>{
    recording.pause();
    if(Number.isFinite(recording.currentTime))reel.currentTime=recording.ended?0:recording.currentTime;
    syncVideo();
  });

  function switchDemo(tabbed=false){
    const show=live.hidden;
    const from=show ? videoPanel:live, to=show ? live:videoPanel;
    const top=swap.getBoundingClientRect().top;
    if(show)stage.style.setProperty('--reel-height',videoPanel.offsetHeight+'px');
    from.hidden=true;to.hidden=false;
    swap.setAttribute('aria-expanded',show);
    swap.querySelector('span').textContent=show?'Back to video':'Try the desktop';
    swap.querySelector('use').setAttribute('href',show?'#i-play':'#i-monitor');
    stage.classList.toggle('interactive',show);
    if(show){
      desktop.showLayout(0,tabbed);
      // Request fullscreen directly in the tap handler while user activation
      // is still valid. Keep Try tabs available as a quick inline preview.
      if(!tabbed && desktop.compact.matches){
        syncVideo();
        desktop.enterFullscreen();
        return;
      }
      // The shortcut disappears when the player is replaced.
      if(tabbed)live.querySelector('[aria-selected=true]').focus({preventScroll:true});
    }
    syncVideo();
    if(moving&&window.gsap)gsap.fromTo(to,{opacity:0,scale:.982},{opacity:1,scale:1,duration:.42,ease:'power2.out',overwrite:true});
    if(phone.matches && (stage.getBoundingClientRect().top<64 || actions.getBoundingClientRect().bottom>innerHeight-12)){
      stage.scrollIntoView({behavior:moving?'smooth':'instant',block:'start'});
    }else if(!phone.matches && (top>innerHeight*.48 || stage.getBoundingClientRect().bottom>innerHeight+6)){
      stage.scrollIntoView({behavior:moving?'smooth':'instant',block:'nearest'});
    }
  };
  swap.onclick=()=>switchDemo();
  $('.try-tabs').onclick=()=>switchDemo(true);
  window.addEventListener('resize',()=>stage.style.removeProperty('--reel-height'));
  // Keep the line centered as the highlighted phrase changes.
  const fit=()=>{cycle.style.width=word.getBoundingClientRect().width+'px'};
  document.fonts.ready.then(fit);
  new ResizeObserver(fit).observe(word);
  // Give the opening sentence time to read while both stars cross.
  const initialHold=performance.now()+4300;
  setInterval(async()=>{
    if(performance.now()<initialHold||!moving||!onPage||document.hidden||$('dialog[open]')||busy)return;
    busy=true;
    try{
      const out=word.animate({opacity:[1,0],transform:['none','translateY(-55%)']},{duration:230,easing:'ease-in',fill:'forwards'});
      await out.finished;
      out.cancel();
      if(!moving)return;
      idx=(idx+1)%labels.length;
      word.textContent=labels[idx];
      cycle.classList.toggle('long',word.textContent.length>20);
      fit();
      await word.animate({opacity:[0,1],transform:['translateY(55%)','none']},{duration:460,easing:'cubic-bezier(.16,1,.3,1)'}).finished;
    }finally{busy=false}
  },3000);
  const scroll=()=>nav.classList.toggle('scrolled',scrollY>32);
  addEventListener('scroll',scroll,{passive:true});scroll();
  if(moving && window.gsap){
    gsap.timeline({defaults:{duration:.8,ease:'power3.out'}})
      .from('h1 span',{yPercent:80,stagger:.065,opacity:0})
      .from('.build,.bio',{opacity:0,y:12,stagger:.07},.2)
      .from('.feature',{opacity:0,y:16},.32);
    const reveal=new IntersectionObserver(entries=>{
      for(const e of entries)if(e.isIntersecting){
        reveal.unobserve(e.target);
        if(moving)gsap.fromTo(e.target,{y:17,opacity:.25},{y:0,opacity:1,duration:.58,ease:'power2.out'});
      }
    },{rootMargin:'0px 0px 30px'});
    $$('.grid article,#about').forEach(el=>reveal.observe(el));
  }
})();
