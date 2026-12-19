import './style.css';
import { gsap } from 'gsap';
import { createWorld } from './world.js';

const $ = (s) => document.querySelector(s);
const asset = path => import.meta.env.BASE_URL + path.replace(/^\//, '');
const categories = [
  {id:'wild', name:'山野旷途', en:'THE GREAT WIDE'},
  {id:'street', name:'街巷人间', en:'ORDINARY LIVES'},
  {id:'city', name:'城市几何', en:'URBAN FORMS'},
  {id:'night', name:'入夜以后', en:'AFTER HOURS'},
  {id:'nature', name:'草木时序', en:'SEASONS IN LIGHT'},
];
const category = (id) => categories.find(c=>c.id===id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let photos=[], filtered=[], filter='all', shown=24, query='', order='curated';
let viewerList=[], viewerIndex=0, slideshow=null;
let soundEnabled=false, audioContext=null, toastTimer=null;
try { soundEnabled=localStorage.getItem('light-between-sound')==='on'; } catch {}

function toast(message){
  $('#toast').textContent=message;
  $('#toast').classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3000);
}

function syncSound(){
  $('#sound-toggle').setAttribute('aria-pressed',String(soundEnabled));
  $('#sound-toggle').setAttribute('aria-label',soundEnabled?'关闭交互音效':'开启交互音效');
  $('#sound-toggle span').textContent=soundEnabled?'音效开':'音效关';
}

function tick(deep=false){
  if(!soundEnabled) return;
  try{
    audioContext??=new(window.AudioContext||window.webkitAudioContext)();
    if(audioContext.state==='suspended') audioContext.resume();
    const time=audioContext.currentTime, duration=deep?.075:.035;
    const buffer=audioContext.createBuffer(1,audioContext.sampleRate*duration,audioContext.sampleRate);
    const samples=buffer.getChannelData(0);
    for(let i=0;i<samples.length;i++) samples[i]=(Math.random()*2-1)*Math.pow(1-i/samples.length,3);
    const source=audioContext.createBufferSource(), gain=audioContext.createGain(), lowpass=audioContext.createBiquadFilter();
    source.buffer=buffer; lowpass.type='lowpass'; lowpass.frequency.value=deep?900:1800;
    gain.gain.setValueAtTime(deep?.055:.035,time); gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    source.connect(lowpass);lowpass.connect(gain);gain.connect(audioContext.destination);source.start(time);
    source.onended=()=>{source.disconnect();lowpass.disconnect();gain.disconnect();};
  }catch{soundEnabled=false;syncSound();toast('当前浏览器无法开启音效');}
}
$('#sound-toggle').addEventListener('click',()=>{
  soundEnabled=!soundEnabled;syncSound();tick(true);
  try{localStorage.setItem('light-between-sound',soundEnabled?'on':'off');}catch{}
});
syncSound();

let world=null,hasWebGL=true,view='home',mode='space',transitionTimer=null;
const panels={home:$('#home-panel'),space:$('#space-ui'),atlas:$('#space-ui'),archive:$('#archive-panel'),about:$('#about-panel')};
function animateEntry(){
  if(reduced.matches)return;
  gsap.from('.site-header',{y:-25,autoAlpha:0,duration:1.1,ease:'power3.out'});
  gsap.from('.title-line>span',{yPercent:110,rotate:4,duration:1.8,stagger:.15,delay:.25,ease:'power4.out'});
  gsap.from('.intro-item',{y:20,autoAlpha:0,duration:1.4,stagger:.12,delay:.55,ease:'power3.out'});
  gsap.from('#home-bottom',{autoAlpha:0,duration:1.5,delay:1.2});
}
function sweep(){
  if(reduced.matches)return;
  document.body.classList.remove('is-transitioning');void document.body.offsetWidth;
  document.body.classList.add('is-transitioning');clearTimeout(transitionTimer);
  transitionTimer=setTimeout(()=>document.body.classList.remove('is-transitioning'),1700);
}
function setView(next){
  if(!hasWebGL && (next==='space'||next==='atlas'))next='archive';
  if(next==='space'&&mode==='atlas')next='atlas';
  if(next===view)return;
  const leavingFocus=!!document.activeElement?.closest('#home-bottom,#home-panel,#about-panel,#archive-panel,#space-ui') && panels[view]!==panels[next];
  view=next;
  if(next==='space'||next==='atlas')mode=next;
  ['home','space','atlas','archive','about'].forEach(v=>document.body.classList.toggle('is-'+v,v===next));
  document.querySelectorAll('nav [data-view]').forEach(b=>{
    const active=b.dataset.view===next||b.dataset.view==='space'&&next==='atlas';
    b.classList.toggle('active',active);
    if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  });
  document.querySelectorAll('[data-mode]').forEach(b=>{const active=b.dataset.mode===mode;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
  const show=panels[next],unique=[...new Set(Object.values(panels))];
  unique.forEach(el=>{
    gsap.killTweensOf(el);
    el.inert=el!==show;
    if(el===show){el.hidden=false;el.style.visibility='visible';gsap.fromTo(el,{opacity:0,y:next==='archive'?45:next==='about'?20:15},{opacity:1,y:0,duration:reduced.matches?0:1.1,delay:reduced.matches?0:.25,ease:'power3.out'});}
    else if(!el.hidden){gsap.to(el,{autoAlpha:0,y:el===panels.home?-25:12,duration:reduced.matches?0:.4,onComplete:()=>{if(panels[view]!==el)el.hidden=true;}});}
  });
  const bottom=$('#home-bottom');
  bottom.inert=next!=='home';
  gsap.killTweensOf(bottom);
  gsap.to(bottom,{autoAlpha:next==='home'?1:0,duration:reduced.matches?0:.5});
  if(leavingFocus){
    const target=next==='home'?$('.brand'):next==='archive'?$('#filters button'):next==='about'?$('#about-chapters button'):$('#space-open');
    target?.focus({preventScroll:true});
  }
  if(hasWebGL)world?.setView(next==='archive'?'atlas':next==='about'?'home':next);
  updateSpaceInfo();sweep();tick(true);
}
const currentList=()=>photos.filter(p=>filter==='all'||p.category===filter);
const alt=p=>p.alt||category(p.category).name+'摄影作品 '+p.id.toUpperCase();
function updateSpaceInfo(photo,index=0,total){
  const list=currentList(),p=photo||list[0];
  if(!p)return;
  const count=total||list.length;
  $('#space-instruction').textContent=view==='atlas'
    ?'拖动旋转 · 滚动缩放 · 点击照片看大图'
    :count>1?'拖动或滚动切换 · 点击照片看大图':'点击照片看大图';
  const label=category(p.category).name+' · '+p.id.toUpperCase();
  $('#space-photo-category').textContent=label;
  $('#space-counter').textContent=String(index+1).padStart(2,'0')+' / '+String(count).padStart(2,'0')+'   ↗';
  $('#space-open').dataset.photo=p.id;
  $('#space-open').setAttribute('aria-label','放大 '+label+'。'+alt(p));
  $('#space-range').max=String(count-1);
  $('#space-range').value=String(index);
  $('#space-range').setAttribute('aria-valuetext',label);
  $('#timeline-current').textContent=String(index+1).padStart(2,'0');
  $('#timeline-total').textContent=String(count).padStart(2,'0');
  for(const el of document.querySelectorAll('#space-prev,#space-next,.space-timeline'))el.hidden=count<2;
}
$('#space-open').addEventListener('click',e=>openPhoto(e.currentTarget.dataset.photo,currentList()));
document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{mode=b.dataset.mode;setView(mode);}));
$('#enter-exhibition').addEventListener('click',()=>{mode='space';setView('space');});
$('#scroll-enter').addEventListener('click',()=>{mode='space';setView('space');});
function setFilter(value){
  filter=value;shown=24;
  document.querySelectorAll('[data-filter]').forEach(b=>{const active=b.dataset.filter===value;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
  if(hasWebGL)world?.setFilter(currentList());
  applyFilter();updateSpaceInfo();tick();
}
function buildFilters(){
  const items=[{id:'all',name:'全部'},...categories];
  $('#filters').innerHTML=items.map(c=>'<button class="filter'+(filter===c.id?' active':'')+'" data-filter="'+c.id+'" aria-pressed="'+(filter===c.id)+'">'+c.name+'<span>'+(c.id==='all'?photos.length:photos.filter(p=>p.category===c.id).length)+'</span></button>').join('');
  $('#space-filters').innerHTML=items.map(c=>'<button class="space-filter'+(filter===c.id?' active':'')+'" data-filter="'+c.id+'" aria-pressed="'+(filter===c.id)+'">'+(c.id==='all'?'全部作品':c.name)+'<sup>'+(c.id==='all'?photos.length:photos.filter(p=>p.category===c.id).length)+'</sup></button>').join('');
  $('#about-chapters').innerHTML=categories.map(c=>'<button data-about-category="'+c.id+'">'+c.name+' ↗</button>').join('');
  document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>setFilter(b.dataset.filter)));
  $('#about-chapters').addEventListener('click',e=>{const b=e.target.closest('[data-about-category]');if(b){setFilter(b.dataset.aboutCategory);mode='space';setView('space');}});
}
function applyFilter(){
  filtered=currentList().filter(p=>{
    const c=category(p.category);
    return !query||[p.id,p.filename,c.name,c.en,c.id].join(' ').toLowerCase().includes(query);
  });
  if(order==='date')filtered.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  if(order==='random')for(let i=filtered.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[filtered[i],filtered[j]]=[filtered[j],filtered[i]];}
  renderGrid();
}
function renderGrid(append=false){
  const start=append?$('#photo-grid').children.length:0;
  const grid=$('#photo-grid');
  if(!append)grid.replaceChildren();
  grid.classList.toggle('compact-set',filtered.length<=3);
  filtered.slice(start,shown).forEach((p,i)=>{
    const card=document.createElement('button');
    card.className='photo-card';
    if(p.width>2*p.height)card.classList.add('panorama');
    if(p.height>p.width)card.classList.add('portrait');
    card.dataset.photo=p.id;
    card.style.animationDelay=Math.min(i%12,8)*.045+'s';
    card.setAttribute('aria-label','查看 '+p.id.toUpperCase()+'，'+alt(p));
    card.innerHTML='<span class="photo-card-image"><img loading="lazy" decoding="async" alt=""></span><span class="photo-card-caption"><span class="photo-category"></span><span class="photo-id"></span></span>';
    const img=card.querySelector('img');
    img.width=p.width;
    img.height=p.height;
    img.src=filtered.length<=3&&p.width>2*p.height?p.src:p.thumb;
    card.querySelector('.photo-category').textContent=category(p.category).name;
    card.querySelector('.photo-id').textContent=p.id.toUpperCase();
    grid.append(card);
  });
  $('#filter-note').textContent=(filter==='all'?'全部作品':category(filter).name)+' / '+filtered.length+' 张影像'+(query?' · 搜索结果':'');
  $('.load-more-wrap').hidden=filtered.length<=24;
  $('#loaded-note').textContent='已展出 '+Math.min(shown,filtered.length)+' / '+filtered.length;
  $('#load-more').hidden=shown>=filtered.length;$('#empty-state').hidden=filtered.length>0;
}
$('#sort').addEventListener('change',e=>{order=e.target.value;shown=24;applyFilter();tick();});
$('#search').addEventListener('input',e=>{query=e.target.value.trim().toLowerCase();shown=24;applyFilter();});
$('#reset-search').addEventListener('click',()=>{query='';$('#search').value='';setFilter('all');$('#search').focus();});
$('#load-more').addEventListener('click',()=>{shown+=24;renderGrid(true);tick();});
$('#photo-grid').addEventListener('click',e=>{const b=e.target.closest('[data-photo]');if(b)openPhoto(b.dataset.photo);});
function step(direction){
  if(view==='atlas'){mode='space';setView('space');}
  world?.step(direction);tick();
}
$('#space-prev').addEventListener('click',()=>step(-1));
$('#space-next').addEventListener('click',()=>step(1));
$('#space-range').addEventListener('input',e=>{
  const index=Number(e.target.value);
  if(view==='atlas'){mode='space';setView('space');}
  world?.goTo(index);
});
document.addEventListener('keydown',e=>{
  if(e.target.matches('input,select'))return;
  if($('#lightbox').open){if(e.key==='ArrowLeft'){e.preventDefault();advance(-1);}if(e.key==='ArrowRight'){e.preventDefault();advance(1);}}
  else if(view==='space'||view==='atlas'){
    if(e.key==='ArrowLeft'){e.preventDefault();step(-1);}
    if(e.key==='ArrowRight'){e.preventDefault();step(1);}
    if(e.key==='Escape'){setView('home');}
  }else if(e.key==='Escape')setView('home');
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopSlideshow();world?.pause();}else if(hasWebGL&&!$('#lightbox').open)world?.resume();});
const cursor=$('#cursor');
document.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||reduced.matches)return;
  gsap.to(cursor,{left:e.clientX,top:e.clientY,duration:.2,ease:'power2.out',overwrite:true});
  const over=e.target.closest('#world');
  cursor.classList.toggle('visible',!!over&&!$('#lightbox').open);
  if(!over)cursor.querySelector('span').textContent='';
});
document.addEventListener('pointerdown',()=>cursor.classList.add('dragging'));
document.addEventListener('pointerup',()=>cursor.classList.remove('dragging'));
document.addEventListener('pointerleave',()=>cursor.classList.remove('visible'));
function useContactSheet(){
  hasWebGL=false;
  world?.pause();
  for (const el of document.querySelectorAll('[data-view="space"],#scroll-enter,#enter-exhibition'))el.hidden=true;
  $('#world-error').hidden=false;
  $('#archive-scroll').prepend($('#world-error'));
  setView('archive');
}
$('#retry-catalog').addEventListener('click',()=>location.reload());
async function initialize(){
  const navigation=document.querySelectorAll('[data-view],#scroll-enter,#enter-exhibition');
  navigation.forEach(button=>{button.disabled=true;});
  try{
    const response=await fetch(asset('photos.json'));
    if(!response.ok)throw new Error('Photo archive unavailable');
    const rows=await response.json();
    photos=rows.filter(p=>p.status==='finished'&&category(p.category)).map(p=>({
      ...p,space:asset(p.space),thumb:asset(p.thumb),src:asset(p.src)
    }));
    if(!photos.length)throw new Error('No finished work to show');
    categories.splice(0,categories.length,...categories.filter(c=>photos.some(p=>p.category===c.id)));
    $('.home-index').textContent=photos.length+' 张照片 / '+categories.length+' 个主题';
    $('#nav-count').textContent=photos.length;
    $('#total-count').textContent=photos.length;
    $('#sort option[value="date"]').hidden=!photos.some(p=>p.date);
    const aboutImage=photos.find(p=>p.height>p.width)||photos[0];
    $('.about-photo img').src=aboutImage.src;
    $('.about-photo img').alt=alt(aboutImage);
    buildFilters();applyFilter();updateSpaceInfo();
    navigation.forEach(button=>{button.disabled=false;});
    if(matchMedia('(pointer:coarse)').matches){
      $('#scroll-enter span:last-child').textContent='上滑进入展厅';
      $('.lightbox-hint').textContent='左右滑动切换 · 双击照片放大';
    }
    try{
      const canvas=document.createElement('canvas');
      const context=canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'});
      if(!context){useContactSheet();return;}
      world=createWorld({
        canvas,context,
        container:$('#world'),photos,reduced,onChange:updateSpaceInfo,
        onSelect:(id,list)=>openPhoto(id,list),
        onEnter:()=>{mode='space';setView('space');},
        onHover:hit=>{cursor.querySelector('span').textContent=hit?'查看':view==='home'?'探索':'拖动';}
      });
      $('#world canvas').addEventListener('webglcontextlost',useContactSheet,{once:true});
      animateEntry();
    }catch(error){
      console.warn('3D gallery unavailable',error);
      useContactSheet();
    }
  }catch(e){
    $('#catalog-error').hidden=false;
    console.error(e);
  }
}
initialize();
function updateBodyLock(){document.body.classList.toggle('modal-open',$('#lightbox').open);if($('#lightbox').open)world?.pause();else if(hasWebGL&&!document.hidden)world?.resume();}
function openPhoto(id,list=filtered){
  viewerList=list.length?[...list]:[...photos];
  viewerIndex=viewerList.findIndex(p=>p.id===id);
  if(viewerIndex<0){viewerList=[...photos];viewerIndex=viewerList.findIndex(p=>p.id===id);}
  if(viewerIndex<0)return;
  const strip=$('#filmstrip');
  strip.replaceChildren();
  for(const p of viewerList){
    const button=document.createElement('button');
    button.dataset.id=p.id;
    button.setAttribute('aria-label','查看 '+p.id.toUpperCase()+'，'+alt(p));
    const img=document.createElement('img');
    img.src=filtered.length<=3&&p.width>2*p.height?p.src:p.thumb;img.alt='';img.loading='lazy';
    button.append(img);strip.append(button);
  }
  for(const el of document.querySelectorAll('#slideshow,#prev-photo,#next-photo,#filmstrip,.lightbox-hint'))el.hidden=viewerList.length<2;
  if(!$('#lightbox').open){$('#lightbox').showModal();cursor.classList.remove('visible');if(!reduced.matches)gsap.fromTo($('#lightbox'),{autoAlpha:0,clipPath:'inset(9% 8% 9% 8%)'},{autoAlpha:1,clipPath:'inset(0% 0% 0% 0%)',duration:.65,ease:'power3.out'});}
  updateBodyLock();showPhoto();tick(true);
}

function centerZoom(){
  const box=$('#image-viewport'),img=$('#lightbox-image');
  if(!box.classList.contains('zoomed')||!img.naturalWidth)return;
  const ratio=img.naturalWidth/img.naturalHeight;
  const width=2*Math.min(box.clientWidth,box.clientHeight*ratio);
  img.style.width=width+'px';
  img.style.height=Math.max(box.clientHeight,width/ratio)+'px';
  box.scrollTop=(box.scrollHeight-box.clientHeight)/2;
  box.scrollLeft=(box.scrollWidth-box.clientWidth)/2;
}
new ResizeObserver(centerZoom).observe($('#image-viewport'));
function setZoom(value){
  $('#image-viewport').classList.toggle('zoomed',value);
  $('#zoom').setAttribute('aria-pressed',String(value));$('#zoom').textContent=value?'⊖ 还原':'⊕ 放大';
  const img=$('#lightbox-image');
  img.style.width='';img.style.height='';
  if(value)centerZoom();
}

function showPhoto(){
  const p=viewerList[viewerIndex];if(!p)return;
  setZoom(false);$('#image-error').hidden=true;
  const img=$('#lightbox-image');img.style.opacity='.35';img.alt=alt(p);
  img.onload=()=>{img.style.opacity='1';$('#image-error').hidden=true;centerZoom();};
  img.onerror=()=>{$('#image-error').hidden=false;img.style.opacity='0';};
  img.src=p.src;
  if(img.complete&&img.naturalWidth)img.style.opacity='1';
  $('#lightbox-category').textContent=category(p.category).name+' · '+p.id.toUpperCase();
  $('#photo-meta').replaceChildren();
  const metadata=[p.date,p.camera,p.width+' × '+p.height+' 原片尺寸',p.filename].filter(Boolean);
  metadata.forEach(t=>{const el=document.createElement('div');el.textContent=t;$('#photo-meta').append(el);});
  $('#lightbox-counter').textContent=`${String(viewerIndex+1).padStart(2,'0')} / ${String(viewerList.length).padStart(2,'0')}`;
  $('#filmstrip').querySelectorAll('button').forEach(b=>b.setAttribute('aria-current',String(b.dataset.id===p.id)));
  const current=$('#filmstrip').querySelector('[aria-current=true]');
  if(current){const strip=$('#filmstrip');strip.scrollTo({left:current.offsetLeft-strip.offsetLeft-strip.clientWidth/2+current.clientWidth/2,behavior:reduced.matches?'instant':'smooth'});}
  const next=viewerList[(viewerIndex+1)%viewerList.length];if(next)new Image().src=next.src;
}
function advance(direction){if(viewerList.length<2)return;viewerIndex=(viewerIndex+direction+viewerList.length)%viewerList.length;showPhoto();tick();}
function stopSlideshow(){clearInterval(slideshow);slideshow=null;$('#slideshow').setAttribute('aria-pressed','false');$('#slideshow').textContent='▶ 自动播放';}
let viewerFullscreen=false;
function closeLightbox(){stopSlideshow();if(viewerFullscreen&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});$('#lightbox').close();updateBodyLock();tick();}
$('#close-lightbox').addEventListener('click',closeLightbox);
$('#lightbox').addEventListener('cancel',e=>{e.preventDefault();closeLightbox();});
$('#prev-photo').addEventListener('click',()=>advance(-1));$('#next-photo').addEventListener('click',()=>advance(1));
$('#zoom').addEventListener('click',()=>setZoom(!$('#image-viewport').classList.contains('zoomed')));
$('#lightbox-image').addEventListener('dblclick',()=>setZoom(!$('#image-viewport').classList.contains('zoomed')));
$('#retry-image').addEventListener('click',()=>{const p=viewerList[viewerIndex];$('#lightbox-image').src=`${p.src}?retry=${Date.now()}`;});
$('#filmstrip').addEventListener('click',e=>{const b=e.target.closest('button');if(b){viewerIndex=viewerList.findIndex(p=>p.id===b.dataset.id);showPhoto();tick();}});
$('#slideshow').addEventListener('click',()=>{
  if(slideshow){stopSlideshow();return;}
  $('#slideshow').setAttribute('aria-pressed','true');$('#slideshow').textContent='Ⅱ 暂停播放';
  slideshow=setInterval(()=>advance(1),5000);tick();
});
$('#fullscreen').hidden=!document.fullscreenEnabled;
document.addEventListener('fullscreenchange',()=>{
  if(!document.fullscreenElement)viewerFullscreen=false;
  $('#fullscreen').textContent=document.fullscreenElement?'⛶ 退出全屏':'⛶ 全屏';
});
$('#fullscreen').addEventListener('click',async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else{await document.documentElement.requestFullscreen();viewerFullscreen=true;}}catch{$('#fullscreen').textContent='全屏不可用';}
});
let touchStart=null;
$('#image-viewport').addEventListener('touchstart',e=>{touchStart={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});
$('#image-viewport').addEventListener('touchend',e=>{
  if(!touchStart||$('#image-viewport').classList.contains('zoomed'))return;
  const dx=e.changedTouches[0].clientX-touchStart.x,dy=e.changedTouches[0].clientY-touchStart.y;
  if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy)*1.4)advance(dx<0?1:-1);touchStart=null;
},{passive:true});
