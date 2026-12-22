const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const filters=$$('.filters button');
const projects=$$('article');
const read=$('.read'), story=$('#story'), gallery=$('#gallery');
const scenes=[
 ['overview','Six windows share one workspace. The minimap tracks the current view.'],
 ['group','Two terminals fill the view while the rest of the workspace stays in place.'],
 ['window','The camera frames a single editor. The minimap shows where it sits in the layout.']
];
let selected=0;
let fade;
function swapCapture(index) {
  selected=index;
  const [file,caption]=scenes[index];
  fade?.pause();
  const img=gallery.open?$('#gallery img'):$('.enlarge img');
  for(const target of $$('.enlarge img,#gallery img')){
    target.src='assets/'+file+'.png';
    target.alt='Fractalite. '+caption;
    target.style.cssText='';
  }
  $('.caption').textContent=caption;
  for(const group of $$('.views'))[...group.children].forEach((btn,i)=>btn.setAttribute('aria-pressed',i===index));
  if(document.documentElement.dataset.motion!=='off'&&!reducedMotion.matches && window.anime){
    fade=anime.animate(img,{opacity:[.54,1],duration:320,ease:'outCubic'});
  }
}
for(const views of $$('.views')){
  [...views.children].forEach((btn,i)=>btn.onclick=()=>swapCapture(i));
}
gallery.addEventListener('keydown',e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();swapCapture((selected+(e.key==='ArrowRight'?1:2))%3);
    $('#gallery [aria-pressed=true]').focus({preventScroll:true});
  }
});
read.onclick=()=>{
  story.hidden=!story.hidden;
  read.setAttribute('aria-expanded',!story.hidden);
  read.querySelector('b').textContent=story.hidden?'+':'−';
  if(!story.hidden){
    story.scrollIntoView({block:'start'});
    if(document.documentElement.dataset.motion!=='off'&&!reducedMotion.matches&&window.gsap)gsap.fromTo(story,{opacity:.2,y:14},{opacity:1,y:0,duration:.42,overwrite:true});
  }
};
function openDialog(dialog){
  dialog.showModal();
  dialog.scrollTop=0;
  if(document.documentElement.dataset.motion!=='off'&&!reducedMotion.matches&&window.gsap){
    gsap.fromTo(dialog,{opacity:0,scale:.977},{opacity:1,scale:1,duration:.23,ease:'power2.out',overwrite:true});
  }
}
$('.enlarge').onclick=()=>openDialog(gallery);
for(const dialog of $$('dialog')){
  dialog.querySelector('.close').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
}
for(const project of projects){
  const dialog=project.querySelector('dialog');
  project.querySelector('.open').onclick=()=>openDialog(dialog);
}
for(const filter of filters){
  filter.onclick=()=>{
    if(filter.getAttribute('aria-pressed')==='true')return;
    filters.forEach(btn=>btn.setAttribute('aria-pressed',btn===filter));
    for(const project of projects)project.hidden=filter!==filters[0]&&project.dataset.kind!==filter.textContent;
    if(document.documentElement.dataset.motion!=='off'&&!reducedMotion.matches&&window.gsap){
      gsap.fromTo('article:not([hidden]) .cover',{opacity:.6,y:9},{opacity:1,y:0,duration:.34,stagger:.048,overwrite:true});
    }
  };
}

const movie=$('#film');
const recording=movie.querySelector('video');
// A folded ring of lime contours. Draw the distant strips first so that
// the near edge of the ribbon hides the far edge, even where it folds.
function drawMesh(canvas){
  const pen=canvas.getContext('2d');
  const {sin,cos,PI}=Math;
  const small=canvas.clientWidth<200;
  const sides=small?72:128, bands=small?17:28;
  const point=(u,v)=>{
    const angle=u/sides*2*PI, t=v/bands*2*PI;
    const phase=3*angle+.5;
    const radius=2.02+.22*cos(phase)+.66*cos(t);
    const x=radius*cos(angle), y=radius*sin(angle);
    const z=.62*sin(phase)+.65*sin(t)+.14*cos(phase*2+t);
    return [x, .54*y-.84*z, .84*y+.54*z];
  };
  const vertices=Array.from({length:sides+1},(_,i)=>Array.from({length:bands+1},(_,j)=>point(i,j)));
  const faces=[];
  for(let i=0;i<sides;i++)for(let j=0;j<bands;j++){
    const points=[vertices[i][j],vertices[i+1][j],vertices[i+1][j+1],vertices[i][j+1]];
    faces.push({points,z:points.reduce((s,p)=>s+p[2]/4,0),j});
  }
  const flat=vertices.flat();
  const bounds=[0,1].map(k=>{
    const a=flat.map(p=>p[k]);
    return [Math.min(...a),Math.max(...a)];
  });
  const [w,h]=bounds.map(([l,r])=>r-l);
  const scale=.96*Math.min(canvas.width/w,canvas.height/h);
  const origin=bounds.map(([l,r],i)=>[canvas.width,canvas.height][i]/2-(l+r)*.5*scale);
  pen.lineJoin='round';
  for(const {points,z,j} of faces.sort((a,b)=>a.z-b.z)){
    const shade=Math.min(1,Math.max(0,.47+.15*z+.22*sin(j/bands*PI*2)));
    const path=new Path2D();
    for(const [x,y] of points)path.lineTo(origin[0]+x*scale,origin[1]+y*scale);
    path.closePath();
    pen.fillStyle='rgb('+(6+shade*7)+','+(17+shade*24)+','+(14+shade*8)+')';
    pen.fill(path);
    pen.strokeStyle='hsl('+(158-shade*82)+' 90% '+(13+shade*52)+'%)';
    pen.lineWidth=(small?3:1.45)+shade*1.12;
    pen.stroke(path);
  }
}
const revealMesh=new IntersectionObserver(([entry])=>{
  if(entry.isIntersecting){drawMesh(entry.target);revealMesh.disconnect()}
},{rootMargin:'300px'});
revealMesh.observe($('.mesh'));
