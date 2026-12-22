// A generated elevation field drawn as contour lines across the whole stage.
const land = document.querySelector('.land');
function landscape() {
  const sky = land.querySelector('.sky');
  const w = sky.width, h = sky.height;
  const ctx = sky.getContext('2d');
  // Transparent sky over the page lighting. The stars and the contours
  // are separate so stars stay still as the ridges shift.
  const centers=[];
  let seed=57;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  const portrait=innerWidth<720;
  for(let i=0;i<(portrait?980:2350);i++){
    const light=rnd(), x=rnd()*w, y=rnd()*h, a=(1+rnd()*1.85)*(portrait?2.7:1), b=(1+rnd()*1.65)*(portrait ? .74 : 1);
    ctx.fillStyle='rgba(228,255,186,'+light*.60+')';
    ctx.fillRect(x,y,a,b);
    // The GPU adds a soft highlight at a subset of these exact positions.
    // Keep the dimmer stars and the static fallback unchanged.
    if(light>.65)centers.push((x+a/2)/w, 1-(y+b/2)/h);
  }
  // Cache the ridges separately so the breeze never moves the stars.
  const lines = land.querySelector('.contours').getContext('2d');
  const narrow=matchMedia('(max-width: 790px)');
  function drawRidges(){
    const mobile=narrow.matches, count=mobile?62:126;
    lines.clearRect(0,0,w,h);
    for(let j=0;j<=count;j++){
      const t=j/count;
      lines.beginPath();
      for(let i=0;i<=440;i++){
        const x=i/440;
        let y;
        if(mobile){
          // Two long swells fold into a valley behind the mobile title.
          // A shallow slope keeps the lines legible on tall, narrow screens.
          const swell=Math.sin(Math.PI*x+.74*t-.12);
          y=.386+.29*t+.094*swell*swell+.022*Math.sin(7*x-5*t+.15)
            +.019*Math.sin(5*x+7*t-.8);
        }else{
          const left=.185*Math.exp(-(((x-.035-.18*t)/.145)**2));
          const right=.215*Math.exp(-(((x-.97+.09*t)/.18)**2));
          const ridge=left+right+.050*Math.sin(12*x-6*t)+.022*Math.sin(24*x+10*t)+.012*Math.cos(36*x-8*t);
          y=.643+.54*t-ridge-.095*Math.cos(6*x-5*t);
        }
        lines.lineTo(w*x,h*y);
      }
      lines.lineTo(w,h*1.35);lines.lineTo(0,h*1.35);lines.closePath();
      lines.fillStyle='#06130e';lines.fill();
      lines.lineWidth=mobile?1.58:1.45;
      lines.strokeStyle='hsla('+(79+t*81)+',93%,'+(66-t*18)+'%,'+(.72-t*.30)+')';lines.stroke();
    }
  }
  drawRidges();
  narrow.addEventListener('change',()=>{
    drawRidges();
    lines.canvas.dispatchEvent(new Event('redraw'));
  });
  return centers;
}
const starCenters=landscape();

// A leaf is a panel with one or more apps. A branch divides a rectangle.
// Both the live preview and the final placement use the same layout tree.
const desktop = (() => {
  const demo=document.querySelector('#workspace');
  const space=demo.querySelector('.space');
  const windows=[...space.querySelectorAll('.win')];
  const controls=[...demo.querySelectorAll('.tools button')];
  const strip=space.querySelector('.tabstrip');
  const tablist=strip.querySelector('[role=tablist]');
  const arrange=demo.querySelector('.arrange');
  const hint=demo.querySelector('.legend');
  const seams=space.querySelector('.seams');
  const map=space.querySelector('.snap-map');
  const neighbors=[...map.querySelectorAll('.neighbor')];
  const slot=map.querySelector('.drop-slot');
  const pickup=space.querySelector('.pickup');
  const pair=4;
  const name=id=>controls[id].textContent;
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const focus=el=>el?.focus({preventScroll:true});
  const leaf=(ids,active=ids[0])=>({ids,active});
  const split=(axis,a,b,ratio=.5)=>({axis,a,b,ratio});
  const preset=view=>view===pair ? split('auto',leaf([2]),leaf([3]))
    :split('main',leaf([1]),split('y',leaf([2]),leaf([3]),.545),.53);
  let base=0, zoom=0, tree=preset(0), layer=5, layout;
  let gesture=null, suppressClick=false;
  const members=()=>base===pair?[2,3]:[1,2,3];

  function update(node,fn){
    if(node.ids)return fn(node);
    const a=update(node.a,fn), b=update(node.b,fn);
    return !a ? b : !b ? a : {...node,a,b};
  }
  function leaves(node){
    return node.ids ? [node] : [...leaves(node.a),...leaves(node.b)];
  }
  function remove(node,id){
    return update(node,n=>{
      const ids=n.ids.filter(v=>v!==id);
      return ids.length ? leaf(ids,ids.includes(n.active)?n.active:ids[0]) : null;
    });
  }
  function dock(id,target,edge){
    // Remove first, collapsing redundant branches before finding the drop slot.
    return update(remove(tree,id),n=>{
      if(!n.ids.includes(target))return n;
      if(edge==='tab')return leaf([...n.ids,id],id);
      const axis=['left','right'].includes(edge)?'x':'y';
      const added=leaf([id]);
      return ['left','top'].includes(edge)?split(axis,added,n):split(axis,n,added);
    });
  }
  function geometry(node){
    const w=space.clientWidth,h=space.clientHeight;
    const gap=w<515?10:12;
    const area={x:3,y:3,w:w-6,h:h-6};
    const items=[],bars=[];
    const axisOf=n=>{
      // Stack the default panels on tall screens. Keep explicit snaps intact.
      if(n.axis==='main')return h>w*1.12 || (w<515 && n.a.ids && n.b.ids)?'y':'x';
      if(n.axis==='auto')return w<515 || h>w*1.12?'y':'x';
      return n.axis;
    };
    const minimum=(n,axis)=>{
      if(n.ids){
        if(axis==='x')return Math.min(n.ids.length>1?220:148,(area.w-gap*2)/3*(n.ids.length>1?1.65:1));
        return Math.min(102,(area.h-gap*2)/3);
      }
      const a=minimum(n.a,axis),b=minimum(n.b,axis);
      return axisOf(n)===axis?a+gap+b:Math.max(a,b);
    };
    function visit(n,r){
      if(n.ids){
        const rect=n.box ? absolute(n.box,area) : r;
        items.push({node:n,rect,z:n.box?.z||1});
        return;
      }
      const axis=axisOf(n), size=axis==='x'?'w':'h';
      const total=r[size]-gap, low=minimum(n.a,axis), high=total-minimum(n.b,axis);
      const cut=clamp(Math.round(total*n.ratio),Math.ceil(low),Math.floor(high));
      const first={...r,[size]:cut};
      const second={...r,[axis]:r[axis]+cut+gap,[size]:total-cut};
      if(!leaves(n).some(p=>p.box)){
        bars.push({node:n,axis,cut,total,low,high,rect:{...r,[axis]:r[axis]+cut,[size]:gap}});
      }
      visit(n.a,first);visit(n.b,second);
    }
    visit(node,area);
    return {area,items,bars};
  }
  function bound(rect,area){
    const w=clamp(rect.w,Math.min(152,.41*area.w),area.w);
    const h=clamp(rect.h,Math.min(100,.35*area.h),area.h);
    return {w,h,x:clamp(rect.x,area.x,area.x+area.w-w),y:clamp(rect.y,area.y,area.y+area.h-h)};
  }
  function absolute(box,area){
    return bound({x:area.x+area.w*box.x,y:area.y+area.h*box.y,w:box.w*area.w,h:box.h*area.h},area);
  }
  function relative(rect,area,z){
    return {x:(rect.x-area.x)/area.w,y:(rect.y-area.y)/area.h,w:rect.w/area.w,h:rect.h/area.h,z};
  }
  function place(el,r){
    Object.assign(el.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
  }
  const panes=windows.map((win,i)=>{
    const id=i+1;
    const pane=document.createElement('div');
    pane.className='pane';
    pane.id='app-'+id;
    pane.dataset.app=win.dataset.app=id;
    const corner=document.createElement('button');
    corner.className='corner';
    corner.title='Drag to resize '+name(id)+' or use arrow keys';
    corner.setAttribute('aria-label',corner.title);
    win.before(pane);
    pane.append(win,corner);
    return pane;
  });
  const tabs=windows.map((_,i)=>{
    const id=i+1;
    const button=document.createElement('button');
    button.setAttribute('role','tab');
    button.id='tab-'+id;
    button.dataset.app=id;
    button.setAttribute('aria-controls',panes[i].id);
    button.textContent=name(id);
    button.onclick=()=>selectTab(id);
    return button;
  });
  const group=()=>leaves(tree).find(p=>p.ids.length>1);
  function selectTab(id){
    group().active=id;
    render();
    focus(tabs[id-1]);
  }
  function syncTabs(item){
    strip.hidden=!item;
    if(!item)return;
    const {node,rect,z}=item;
    if(tablist.children.length!==node.ids.length || node.ids.some((id,i)=>tablist.children[i]!==tabs[id-1])){
      tablist.replaceChildren(...node.ids.map(id=>tabs[id-1]));
    }
    for(const id of node.ids){
      const selected=id===node.active, tab=tabs[id-1];
      tab.tabIndex=selected?0:-1;
      tab.setAttribute('aria-selected',selected);
    }
    Object.assign(strip.style,{left:rect.x+'px',top:rect.y+'px',width:rect.w+'px',zIndex:z+1});
  }
  function syncBars(){
    while(seams.children.length>layout.bars.length)seams.lastChild.remove();
    layout.bars.forEach((bar,i)=>{
      let el=seams.children[i];
      if(!el){
        el=document.createElement('div');
        el.className='divider';
        el.setAttribute('role','separator');
        el.tabIndex=0;
        el.title='Drag to resize · Double-click to center';
        el.ondblclick=()=>{layout.bars[i].node.ratio=.5;render()};
        seams.append(el);
      }
      el.dataset.index=i;
      el.dataset.axis=bar.axis;
      el.setAttribute('aria-label',bar.axis==='x'?'Resize columns':'Resize rows');
      el.setAttribute('aria-orientation',bar.axis==='x'?'vertical':'horizontal');
      el.setAttribute('aria-valuenow',Math.round(100*bar.cut/bar.total));
      place(el,bar.rect);
    });
  }
  const transitions=new Map();
  function stopMotion(){
    for(const a of transitions.values())a.cancel();
    transitions.clear();
  }
  function render(animate=false){
    if(!space.clientWidth)return;
    const studioWasHidden=windows[0].inert;
    const before=animate?panes.map(p=>p.getBoundingClientRect()):[];
    stopMotion();
    space.dataset.view=zoom||base;
    space.toggleAttribute('data-zoom',!!zoom);
    layout=geometry(zoom?leaf([zoom]):tree);
    const grouped=layout.items.find(p=>p.node.ids.length>1);
    const stacked=grouped&&layout.items.length===1;
    space.dataset.template=['','full','split','overview'][layout.items.length];
    controls.forEach((el,i)=>el.setAttribute('aria-pressed',!grouped&&i===(zoom||base)));
    for(let i=0;i<panes.length;i++){
      const id=i+1,pane=panes[i],win=windows[i];
      const item=layout.items.find(p=>p.node.active===id);
      const isTab=grouped?.node.ids.includes(id)??false;
      pane.hidden=win.inert=!item;
      if(isTab){
        pane.setAttribute('role','tabpanel');
        pane.setAttribute('aria-labelledby',tabs[i].id);
      }else{
        pane.removeAttribute('role');pane.removeAttribute('aria-labelledby');
      }
      if(!item)continue;
      pane.classList.toggle('tabbed',isTab);
      pane.classList.toggle('floating',!!item.node.box);
      pane.style.zIndex=item.z;
      pane.querySelector('.corner').hidden=!!zoom;
      win.setAttribute('aria-label',zoom?'Return to workspace':'Zoom into '+name(id));
      place(pane,item.rect);
    }
    syncTabs(grouped);
    syncBars();
    arrange.querySelector('span').textContent=stacked?'Split windows':grouped?'Group all tabs':'Group as tabs';
    arrange.querySelector('use').setAttribute('href',stacked?'#split-icon':'#tabs-icon');
    const touch=matchMedia('(pointer: coarse)').matches;
    hint.textContent=zoom?(touch?'Tap the window to return':'Click or press Esc to return'):grouped?'Switch tabs or drag one out to split'
      :'Drag to center to group · Edge to snap · Corner to resize';
    if(studioWasHidden!==windows[0].inert || animate)space.dispatchEvent(new Event('viewchange'));
    if(animate&&document.documentElement.dataset.motion!=='off'){
      panes.forEach((el,i)=>{
        const a=before[i],b=el.getBoundingClientRect();
        if(!a.width||!b.width||el.classList.contains('tabbed'))return;
        const start='translate('+(a.x-b.x)+'px,'+(a.y-b.y)+'px) scale('+(a.width/b.width)+','+(a.height/b.height)+')';
        const anim=el.animate([{transform:start},{transform:'none'}],{duration:360,easing:'cubic-bezier(.2,.78,.22,1)'});
        transitions.set(el,anim);
        anim.onfinish=()=>transitions.delete(el);
      });
    }
  }
  function showLayout(view,tabbed=false){
    zoom=0;base=view;
    tree=tabbed?leaf(members()):preset(base);
    render(!tabbed);
  }
  function stepOut(){
    if(zoom){zoom=0;render(true)}
    else showLayout(group()?base:0);
  }
  function choose(id){
    if(id===0||id===pair){showLayout(id);return}
    if(zoom===id){stepOut();return}
    if(id===1&&base===pair){base=0;tree=preset(0)}
    const panel=leaves(tree).find(p=>p.ids.includes(id));
    panel.active=zoom=id;
    render(true);
    if(id===1)windows[0].dispatchEvent(new Event('studio-focus'));
  }
  function detach(id){
    const target=group().ids.find(v=>v!==id);
    const edge=space.clientWidth<505?'bottom':'right';
    tree=dock(id,target,edge);
    render(true);
    focus(windows[id-1]);
  }
  arrange.onclick=()=>{
    if(!zoom&&tree.ids?.length===members().length){showLayout(base);return}
    const id=zoom||group()?.active||members()[0];
    zoom=0;
    tree=leaf(members(),id);
    render();
    focus(tabs[id-1]);
  };
  strip.querySelector('.detach').onclick=()=>detach(group().active);
  controls.forEach((button,i)=>button.onclick=()=>choose(i));
  windows.forEach((win,i)=>win.onclick=()=>choose(i+1));

  // Freeze hit rectangles at pickup. The pointer may be over the source,
  // a child canvas, or the preview itself, none of which should block a drop.
  function point(e){
    const b=space.getBoundingClientRect();
    return {x:(e.clientX-b.left)*space.clientWidth/b.width,y:(e.clientY-b.top)*space.clientHeight/b.height};
  }
  function hit(r,p,pad=0){
    return p.x>=r.x-pad&&p.y>=r.y-pad&&p.x<=r.x+r.w+pad&&p.y<=r.y+r.h+pad;
  }
  function tabBounds(tab){
    const b=tab.getBoundingClientRect(), origin=space.getBoundingClientRect();
    const sx=space.clientWidth/origin.width,sy=space.clientHeight/origin.height;
    return {x:(b.left-origin.left)*sx,y:(b.top-origin.top)*sy,w:b.width*sx,h:b.height*sy};
  }
  function destination(g,p){
    if(g.tab){
      const over=g.tabRects.find(t=>hit(t.rect,p));
      if(over)return over.id===g.id?null:{kind:'reorder',id:over.id,rect:over.rect};
    }
    const candidates=g.items.filter(item=>item!==g.source);
    const target=candidates.find(t=>hit(t.rect,p))||candidates.find(t=>hit(t.rect,p,5));
    if(!target){
      if(!g.tab)return null;
      const r=g.source.rect;
      if(hit(r,p)&&p.y<r.y+strip.offsetHeight)return null;
      const id=g.source.node.ids.find(v=>v!==g.id);
      const edge=hit(r,p)?edgeAt(r,p):null;
      return {kind:'dock',id,edge:edge||((r.w<r.h)?'bottom':'right')};
    }
    const {rect:r,node}=target;
    const top=p.y-r.y;
    const titleHeight=node.ids.length>1?strip.offsetHeight:windows[node.active-1].querySelector('.chrome').offsetHeight;
    // The outer lip snaps above. The main title area accepts tabs.
    const onTitle=top>=Math.min(10,titleHeight*.3)&&top<=titleHeight&&p.x>r.x+16&&p.x<r.x+r.w-16;
    return {kind:'dock',id:node.active,edge:onTitle?'tab':edgeAt(r,p)||'tab'};
  }
  function edgeAt(r,p){
    const side=Math.min(55,r.w*.21),end=Math.min(43,r.h*.23);
    const edges=[
      ['left',(p.x-r.x)/side],['right',(r.x+r.w-p.x)/side],
      ['top',(p.y-r.y)/end],['bottom',(r.y+r.h-p.y)/end]
    ].sort((a,b)=>a[1]-b[1]);
    return edges[0][1]<1?edges[0][0]:null;
  }
  function preview(action){
    const g=gesture;
    const key=action?[action.kind,action.id,action.edge].join('-'):'move';
    if(g.key===key)return;
    g.key=key;
    g.next=null;
    map.hidden=!action;
    pickup.hidden=!action;
    panes[g.source.node.active-1].classList.toggle('moving',!!action&&!g.tab);
    if(!action)return;
    place(panes[g.source.node.active-1],g.source.rect);
    if(action.kind==='reorder'){
      const order=g.source.node.ids.slice();
      const index=order.indexOf(action.id);
      order.splice(order.indexOf(g.id),1);
      order.splice(index,0,g.id);
      g.next=update(tree,n=>n===g.source.node?{...n,ids:order,active:g.id}:n);
      map.dataset.mode='reorder';
      neighbors.forEach(el=>el.hidden=true);
      place(slot,action.rect);slot.firstElementChild.textContent='';
      return;
    }
    g.next=dock(g.id,action.id,action.edge);
    const final=geometry(g.next).items;
    const rest=final.filter(x=>x.node.active!==g.id);
    neighbors.forEach((el,i)=>{
      el.hidden=!rest[i];
      if(rest[i])place(el,rest[i].rect);
    });
    const rect=final.find(x=>x.node.active===g.id).rect;
    place(slot,rect);
    const labels={left:'← Snap left',right:'Snap right →',top:'↑ Snap above',bottom:'↓ Snap below',tab:'Group as tabs'};
    slot.firstElementChild.textContent=labels[action.edge];
    map.dataset.mode=action.edge;
  }
  function resizeBar(bar,delta){
    bar.node.ratio=clamp(bar.cut+delta,bar.low,bar.high)/bar.total;
    render();
  }
  function resizePane(item,dx,dy,z){
    const r=item.rect,a=layout.area;
    const w=clamp(r.w+dx,Math.min(152,a.w*.41),a.w+a.x-r.x);
    const h=clamp(r.h+dy,Math.min(100,a.h*.35),a.h+a.y-r.y);
    item.node.box=relative({...r,w,h},a,z);
    render();
  }
  function move(g,p,e){
    const dx=p.x-g.start.x,dy=p.y-g.start.y;
    if(!g.active){
      if(Math.hypot(dx,dy)<(g.kind==='move'?5:2))return;
      g.active=true;
      stopMotion();
      space.setPointerCapture(e.pointerId);
      if(g.kind==='move'){
        space.dataset.drag='';
        pickup.dataset.app=g.id;
        pickup.textContent=name(g.id);
        hint.textContent=e.pointerType==='touch'?'Center to group · Edge to snap':'Center to group · Edge to snap · Esc to cancel';
      }
    }
    if(g.kind==='divider'){
      resizeBar(g.bar,g.bar.axis==='x'?dx:dy);
      return;
    }
    if(g.kind==='corner'){
      resizePane(g.source,dx,dy,g.z);
      return;
    }
    const action=(!g.tab&&e.shiftKey)?null:destination(g,p);
    preview(action);
    const a=layout.area;
    if(action){
      pickup.style.left=clamp(p.x+12,0,space.clientWidth-pickup.offsetWidth)+'px';
      pickup.style.top=clamp(p.y-35,0,space.clientHeight-pickup.offsetHeight)+'px';
    }else if(!g.tab){
      const r=g.source.rect;
      const w=g.source.node.box?r.w:Math.min(r.w,a.w*.85),h=g.source.node.box?r.h:Math.min(r.h,a.h*.85);
      const next=bound({x:p.x-(g.start.x-r.x)*w/r.w,y:r.y+dy,w,h},a);
      const pane=panes[g.id-1];
      pane.style.zIndex=g.z;
      place(pane,next);
      const box=relative(next,a,g.z);
      g.next=update(tree,n=>n===g.source.node?{...n,box}:n);
    }
  }
  space.addEventListener('pointerdown',e=>{
    if(gesture||zoom||!e.isPrimary||e.button!==0||e.target.closest('.detach'))return;
    const handle=e.target.closest('.divider,.corner,[role=tab],.chrome');
    if(!handle)return;
    stopMotion();
    const kind=handle.matches('.divider')?'divider':handle.matches('.corner')?'corner':'move';
    const id=Number(handle.closest('[data-app]')?.dataset.app);
    const source=layout.items.find(p=>p.node.ids.includes(id));
    const tab=handle.matches('[role=tab]');
    gesture={kind,id,source,tab,start:point(e),pointer:e.pointerId,active:false,original:structuredClone(tree),
      items:layout.items.slice().sort((a,b)=>b.z-a.z),bar:layout.bars[handle.dataset.index],z:layer+=2,
      tabRects:tab?source.node.ids.map(id=>({id,rect:tabBounds(tabs[id-1])})):[]};
    handle.setPointerCapture(e.pointerId);
  });
  space.addEventListener('pointermove',e=>{
    if(e.pointerId===gesture?.pointer)move(gesture,point(e),e);
  });
  function finish(commit){
    const g=gesture;
    if(!g)return;
    gesture=null;
    if(space.hasPointerCapture(g.pointer))space.releasePointerCapture(g.pointer);
    if(!g.active)return;
    suppressClick=true;
    setTimeout(()=>suppressClick=false,0);
    delete space.dataset.drag;
    map.hidden=pickup.hidden=true;
    panes.forEach(panel=>panel.classList.remove('moving'));
    if(!commit)tree=g.original;
    else if(g.next)tree=g.next;
    render();
    if(commit&&g.kind==='move'){
      const item=layout.items.find(t=>t.node.ids.includes(g.id));
      if(item.node.ids.length>1)focus(tabs[item.node.active-1]);
      else focus(windows[g.id-1]);
    }
  }
  space.addEventListener('pointerup',e=>{
    if(e.pointerId!==gesture?.pointer)return;
    // A fast release may be the first event in the destination.
    if(gesture.active)move(gesture,point(e),e);
    finish(true);
  });
  space.addEventListener('click',e=>{
    if(suppressClick){e.stopImmediatePropagation();e.preventDefault()}
  },true);
  space.addEventListener('lostpointercapture',e=>{
    if(gesture?.pointer===e.pointerId&&e.target===space)finish(false);
  });
  space.addEventListener('pointercancel',()=>finish(false));
  window.addEventListener('blur',()=>finish(false));
  // Keep the same panels, tabs and layout tree when switching display modes.
  // Moving the demo outside the animated stage also lets fixed positioning
  // fill the viewport if the browser doesn't grant native fullscreen.
  const expand=demo.querySelector('.fullscreen');
  const compact=matchMedia('(max-width: 790px), (pointer: coarse) and (max-height: 540px) and (max-width: 1024px)');
  const stage=demo.parentElement;
  let expanded=false;
  let background=[];
  function setExpanded(open){
    if(open===expanded)return;
    if(gesture)finish(false);
    if(open)stage.style.height=stage.offsetHeight+'px';
    expanded=open;
    expand.title=open?'Exit fullscreen (Esc)':'Open interactive desktop fullscreen';
    expand.querySelector('span').textContent=open?'Exit fullscreen':'Fullscreen';
    demo.classList.toggle('expanded',open);
    document.documentElement.classList.toggle('desktop-open',open);
    if(open){
      document.body.append(demo);
      demo.setAttribute('role','dialog');
      demo.setAttribute('aria-modal','true');
      background=[...document.querySelectorAll('body > :is(header,main,footer,.skip):not([inert])')];
      background.forEach(el=>el.inert=true);
    }else{
      background.forEach(el=>el.inert=false);
      demo.removeAttribute('role');
      demo.removeAttribute('aria-modal');
      stage.append(demo);
      stage.style.removeProperty('height');
    }
    focus(expand);
    render();
    if(!open){
      const rect=stage.getBoundingClientRect();
      // A phone can launch straight from the shorter video. Bring the
      // workspace controls back into view after exiting or rotating.
      if(compact.matches && (rect.top<64 || rect.bottom>innerHeight-12)){
        stage.scrollIntoView({block:'start',behavior:'instant'});
      }else if(rect.bottom<70||rect.top>innerHeight){
        stage.scrollIntoView({block:'center',behavior:'instant'});
      }
    }
  }
  async function enterFullscreen(){
    if(expanded || demo.hidden)return;
    setExpanded(true);
    if(document.fullscreenEnabled && demo.requestFullscreen){
      try{await demo.requestFullscreen({navigationUI:'hide'})}
      catch{/* The viewport-filling layout stays usable inside embedded browsers. */}
    }
  }
  async function toggleFullscreen(){
    if(!expanded)return enterFullscreen();
    if(document.fullscreenElement===demo){
      try{await document.exitFullscreen()}
      catch{if(document.fullscreenElement===demo)return}
    }
    setExpanded(false);
  }
  expand.addEventListener('click',toggleFullscreen);
  document.addEventListener('fullscreenchange',()=>{
    if(expanded && document.fullscreenElement!==demo)setExpanded(false);
  });
  demo.addEventListener('keydown',e=>{
    const {target,key}=e;
    if(key==='Escape'){
      e.preventDefault();
      if(gesture){finish(false);return}
      if(expanded){toggleFullscreen();return}
      stepOut();
      focus(group()?tabs[group().active-1]:controls[base]);
      return;
    }
    if(gesture)return;
    const dx=key==='ArrowLeft'?-1:key==='ArrowRight'?1:0;
    const dy=key==='ArrowUp'?-1:key==='ArrowDown'?1:0;
    if(target.matches('[role=tab]')&&(dx||key==='Home'||key==='End')){
      e.preventDefault();
      const {ids,active}=group();
      const i=key==='Home'?0:key==='End'?ids.length-1:(ids.indexOf(active)+dx+ids.length)%ids.length;
      selectTab(ids[i]);
    }else if(dx&&target.closest('.tools')){
      e.preventDefault();
      const i=(controls.indexOf(target)+dx+controls.length)%controls.length;
      focus(controls[i]);choose(i);
    }else if(target.matches('.divider')&&(dx||dy)){
      e.preventDefault();
      const bar=layout.bars[target.dataset.index];
      resizeBar(bar,(bar.axis==='x'?dx:dy)*10);
    }else if(target.matches('.corner')&&(dx||dy)){
      e.preventDefault();
      const id=Number(target.parentElement.dataset.app);
      resizePane(layout.items.find(t=>t.node.active===id),dx*10,dy*10,layer+=2);
    }
  });
  new ResizeObserver(()=>{
    if(gesture)finish(false);
    if(space.clientWidth)render();
  }).observe(space);
  document.addEventListener('portfolio-motion',e=>{if(!e.detail)stopMotion()});
  return {showLayout,enterFullscreen,compact};
})();
