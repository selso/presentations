const $=q=>document.querySelector(q), stage=$('.stage'), slides=[...stage.querySelectorAll('.s')], B=document.body;
let cur=0, step=0, typed='', pv=null, idle, t0=null;
const steps=i=>Math.max(+slides[i].dataset.steps||0,...[...slides[i].querySelectorAll('[data-n]')].map(e=>+e.dataset.n));
/* Live figures: a deck may define FIG[name]={states:[{...}],draw(section,state),init?(section)} and mark a slide data-fig="name".
   Each click step has one fixed state, so clones (presenter, overview, print) need no animation. */
const figs=typeof FIG==='undefined'?{}:FIG, calm=matchMedia('(prefers-reduced-motion:reduce)');
function setSteps(el,n,anim){
  el.dataset.step=n;
  el.querySelectorAll('[data-n]').forEach(e=>e.classList.toggle('in',+e.dataset.n<=n));
  const F=figs[el.dataset.fig];if(!F)return;if(F.play)return F.play(el,n,el===slides[cur]?nav:0);
  const to=F.states[Math.min(n,F.states.length-1)],from=el._s;cancelAnimationFrame(el._r);
  if(!anim||!from||calm.matches){el._s={...to};return F.draw(el,el._s,n)}
  const t0=performance.now(),run=t=>{const p=Math.min(1,Math.max(0,(t-t0)/800)),e=p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;
    el._s=Object.fromEntries(Object.entries(to).map(([k,v])=>[k,typeof v==='number'?(from[k]??v)+(v-(from[k]??v))*e:v]));F.draw(el,el._s,n);if(p<1)el._r=requestAnimationFrame(run)};
  el._r=requestAnimationFrame(run);
}
/* Used while dragging: draws a state that belongs to no step and mirrors it in the presenter window. */
function freeState(el,s){cancelAnimationFrame(el._r);Object.assign(el._s,s);figs[el.dataset.fig].draw(el,el._s,step);
  const m=pv&&!pv.closed&&pv.document.querySelector('#a .s');if(m)figs[el.dataset.fig].draw(m,el._s,step)}
/* The notes panel shares the window with the slide: the slide shrinks to the space above it. */
function fit(){const h=innerHeight-(B.classList.contains('notes')?$('#nb').offsetHeight:0),k=Math.min(innerWidth/1280,h/720);stage.style.transform=`translate(${(innerWidth-1280*k)/2}px,${(h-720*k)/2}px) scale(${k})`}
const noteAt=(i,n)=>{const T=NOTES[i];return Array.isArray(T)?T[n]||'':n?'':T||''};
const nextNote=()=>Array.isArray(NOTES[cur])?noteAt(cur,step+1)||noteAt(cur+1,0):'';
function notes(){const b=$('#nb');b.querySelector('.now').textContent=Array.isArray(NOTES[cur])?noteAt(cur,step):NOTES[cur]||'';const x=nextNote();b.querySelector('.then').textContent=x&&'Next: '+x;b.scrollTop=0}
function toggleNotes(){B.classList.toggle('notes');notes();fit()}
let nz=26;const zoom=d=>{nz=Math.min(48,Math.max(16,nz+d));$('#nb').style.fontSize=nz+'px'};
function show(i,n=0){
  i=Math.max(0,Math.min(slides.length-1,i));
  if(i!==cur){slides.forEach(s=>s.classList.remove('under','fade','on'));slides[cur].classList.add('under');slides[i].classList.add('fade')}
  const same=i===cur; slides[i].classList.add('on'); cur=i; step=Math.min(n,steps(i)); setSteps(slides[i],step,same);
  try{history.replaceState(null,'','#'+(i+1))}catch(e){}
  notes();presenter();
}
/* A film figure (play, finish) runs its own scenes: a click during a scene completes it instead of advancing. */
let nav=0;
const go=(d,f)=>{nav=d;f();nav=0};
const next=()=>figs[slides[cur].dataset.fig]?.finish?.()||go(1,fwd), prev=()=>go(-1,back);
const fwd=()=>step<steps(cur)?show(cur,step+1):cur<slides.length-1&&show(cur+1);
const back=()=>step>0?show(cur,step-1):cur>0&&show(cur-1,99);
function say(t){const m=$('#msg');m.textContent=t;m.style.display='block';clearTimeout(say.t);say.t=setTimeout(()=>m.style.display='none',5000)}
async function full(){
  if(document.fullscreenElement)return document.exitFullscreen();
  try{await document.documentElement.requestFullscreen();try{await navigator.wakeLock.request('screen')}catch(e){}}
  catch(e){say('Full screen is blocked here. Open the file directly in a browser tab.')}
}
function overview(on=!B.classList.contains('over')){
  const o=$('#over');B.classList.toggle('over',on);o.replaceChildren();if(!on)return;
  slides.forEach((s,i)=>{const b=document.createElement('button');b.setAttribute('aria-label','Slide '+(i+1));b.className=i===cur?'cur':'';const c=s.cloneNode(true);c.className=c.className.replace(/\b(on|under|fade)\b/g,'');setSteps(c,steps(i));b.append(c);b.onclick=e=>{e.stopPropagation();overview(false);show(i)};o.append(b)});
  o.children[cur].focus();
}
/* Presenter window: same page draws into it, so it works offline and needs no server. */
function openPresenter(){
  if(pv&&!pv.closed)return pv.focus();
  pv=open('','presenter','width=1200,height=760');
  if(!pv)return say('The browser blocked the presenter window. Allow pop-ups for this page.');
  const d=pv.document;d.open();d.write(`<!doctype html><html ><meta charset="utf-8"><title>Presenter</title><style>${$('#css').textContent}
  html,body{overflow:hidden;background:#101c21;color:#fff}body{display:grid;grid-template:auto 1fr/3fr 2fr;gap:18px;padding:18px;font:17px Carlito,Calibri,sans-serif}
  .box{position:relative;overflow:hidden;aspect-ratio:16/9;background:#000;width:100%}.box .s{display:flex;width:1280px;height:720px;right:auto;bottom:auto;transform-origin:0 0;animation:none}
  .box .s [data-n]{transition:none}#nt{overflow:auto;font-size:23px;line-height:1.45;max-width:70ch;white-space:pre-line}#tm{font-size:44px;font-variant-numeric:tabular-nums}#side{align-self:end}
  #side button{font:inherit;padding:8px 14px;margin:8px 6px 0 0;cursor:pointer}p.l{opacity:.7;margin-bottom:6px}</style>
  <div><p class="l" id="pos"></p><div class="box" id="a"></div></div><div><p class="l">Next</p><div class="box" id="b"></div></div>
  <div id="nt" tabindex="0"></div><div id="side"><div id="tm">00:00</div><p class="l" id="ck"></p><button id="p">Previous</button><button id="n">Next</button><button id="r">Reset timer</button></div>`);d.close();
  d.getElementById('p').onclick=prev;d.getElementById('n').onclick=next;d.getElementById('r').onclick=()=>{t0=Date.now();tick()};
  d.addEventListener('keydown',keys);pv.addEventListener('resize',presenter);t0=t0||Date.now();presenter();tick();d.fonts.ready.then(presenter);
}
function presenter(){
  if(!pv||pv.closed)return;const d=pv.document;
  const draw=(id,i,n)=>{const h=d.getElementById(id);h.replaceChildren();if(i>=slides.length)return;const c=d.importNode(slides[i],true);c.classList.remove('fade','under');setSteps(c,n);c.style.transform=`scale(${h.clientWidth/1280})`;h.append(c)};
  draw('a',cur,step);step<steps(cur)?draw('b',cur,step+1):draw('b',cur+1,0);
  d.getElementById('pos').textContent=`Slide ${cur+1} / ${slides.length}`;
  const n=d.getElementById('nt'),film=Array.isArray(NOTES[cur]),at=film?cur+'.'+step:''+cur;
  if(n.dataset.i!==at){n.dataset.i=at;n.scrollTop=0;n.textContent=film?noteAt(cur,step):NOTES[cur]||'';const x=nextNote();
    if(x){const p=d.createElement('p');p.style.cssText='opacity:.6;margin-top:18px;font-size:.8em';p.textContent='Next: '+x;n.append(p)}}
}
function tick(){if(!pv||pv.closed)return;const s=Math.floor((Date.now()-t0)/1000),z=x=>String(x).padStart(2,'0');pv.document.getElementById('tm').textContent=z(Math.floor(s/60))+':'+z(s%60);pv.document.getElementById('ck').textContent=new Date().toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})}
setInterval(tick,1000);
function keys(e){
  if(e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key,ov=B.classList.contains('over');
  if(ov){if(k==='Escape'||k==='o'){overview(false);e.preventDefault()}return}
  if(/^\d$/.test(k)){typed+=k;return}
  if(k==='Enter'&&typed){show(typed-1);typed='';e.preventDefault();return}typed='';
  if((k===' '||k==='Enter')&&e.target.closest&&e.target.closest('button'))return;
  const m={ArrowRight:next,ArrowDown:next,PageDown:next,' ':next,Enter:next,ArrowLeft:prev,ArrowUp:prev,PageUp:prev,Backspace:prev,Home:()=>show(0),End:()=>show(slides.length-1),f:full,F5:full,o:overview,p:openPresenter,n:toggleNotes,'+':()=>zoom(2),'-':()=>zoom(-2),b:()=>B.classList.toggle('black'),'.':()=>B.classList.toggle('black')};
  const f=m[k]||m[k.toLowerCase()];if(f){e.preventDefault();if(B.classList.contains('black')&&f!==m.b&&f!==m['.'])B.classList.remove('black');f===overview?overview():f()}
}
addEventListener('keydown',keys);addEventListener('resize',fit);
addEventListener('hashchange',()=>{const n=parseInt(location.hash.slice(1));if(n&&n-1!==cur)show(n-1)});
stage.addEventListener('click',e=>{if(String(getSelection())||e.target.closest('button,[data-drag]'))return;e.clientX<innerWidth*.2?prev():next()});
$('#black').onclick=()=>B.classList.remove('black');
let tx=null;addEventListener('touchstart',e=>tx=e.touches.length===1&&!e.target.closest('[data-drag]')?e.touches[0].clientX:null,{passive:true});
addEventListener('touchend',e=>{if(tx===null||B.classList.contains('over'))return;const d=e.changedTouches[0].clientX-tx;if(Math.abs(d)>50)d<0?next():prev();tx=null});
const wake=()=>{B.classList.remove('idle');clearTimeout(idle);idle=setTimeout(()=>B.classList.add('idle'),2500)};
['mousemove','touchstart'].forEach(x=>addEventListener(x,wake,{passive:true}));
Object.entries({bp:prev,bn:next,bo:()=>overview(),bt:toggleNotes,bs:openPresenter,bf:full}).forEach(([i,f])=>$('#'+i).onclick=e=>{e.currentTarget.blur();f()});
/* Hosted copies get a way back to the list; offline copies do not. */
if(location.protocol!=='file:'){$('#bh').hidden=false;$('#bh').onclick=()=>location.href='./'}
slides.forEach(s=>figs[s.dataset.fig]?.init?.(s));
addEventListener('beforeprint',()=>slides.forEach((s,i)=>setSteps(s,steps(i))));addEventListener('afterprint',()=>show(cur,step));
fit();wake();cur=Math.max(0,Math.min(slides.length-1,(parseInt(location.hash.slice(1))||1)-1));show(cur);
