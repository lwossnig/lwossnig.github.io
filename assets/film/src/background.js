import {schedule,sceneAt,figuresAt,native,joint,built} from './film.js';
import {figures} from './forge.js';

// The film as the background of a website. The original engine draws until
// the film is ready, and again where the film stops. The page keeps its own
// switches: motion on or off, and the theme.
// Milliseconds for 400,000 pearls: below LARGE the card gets all pearls.
const LARGE=4,USUAL=14;
const field=window.__field;
if(field) run();

function run() {
const root=document.documentElement;
const layer=document.querySelector('[data-living-field]');
const original=layer.querySelector('canvas'),vignette=layer.querySelector('.living-field-vignette');
const toggle=document.querySelector('[data-field-toggle]'),label=name=>toggle.querySelector(name);
const nameText=label('[data-field-state]'),actionText=label('[data-field-action]'),countText=label('[data-field-count]'),help=label('.field-help');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const phone=innerWidth<768 || (matchMedia('(pointer:coarse)').matches && Math.min(screen.width,screen.height)<700);
const STORE='leonard-fractal-motion';

const cinema=document.createElement('canvas');
cinema.className='film';
cinema.setAttribute('aria-hidden','true');
cinema.hidden=true;
const veil=document.createElement('div');
veil.className='film-veil';
veil.setAttribute('aria-hidden','true');
layer.before(cinema,veil);

// The original engine has its own list of figures.
const plain=field.names.map(name=>({name,id:figures.find(f=>f.name===name)?.id??name}));
let enabled=field.animated;
let film=enabled?schedule():schedule(plain,false);
const ours=index=>enabled?field.names.indexOf(figures[index].name):index;
const startName=field.names[field.pathIndex(location.pathname)];
let time=(film.chapters.find(c=>c.name===startName)??film.chapters[0]).start;
let view=film.locate(time),theme=root.dataset.theme==='light'?'light':'dark';
let playing=false,raf=0,last=0,epoch=0,seeking=false,busy=false;
let studio,opening,live=false,quality='',planned='',speed=0;

// ---- The switch of the page ----
function stored() {
  try {return localStorage.getItem(STORE);} catch {return null;}
}
function describe() {
  const ch=view.chapter;
  nameText.textContent=ch.name+(playing?'':' · paused');
  if(help) help.hidden=ch.kind!=='figure';
  toggle.setAttribute('aria-pressed',String(!playing));
  toggle.setAttribute('aria-label',(playing?'Pause':'Resume')+' the background film');
  actionText.textContent=playing?'Pause':'Resume';
}
function count(n) {countText.textContent=n.toLocaleString('en-GB')+' metal pearls';}

// ---- Size ----
// Phones change the height of the window while the page scrolls. The canvas
// has the height of the largest window, so the picture stays where it is.
let size=[1,1];
function measure() {
  const box=layer.getBoundingClientRect(),dpr=devicePixelRatio;
  const next=[Math.max(1,Math.round(box.width*dpr)),Math.max(1,Math.round(box.height*dpr))];
  const changed=next[0]!==size[0] || next[1]!==size[1];
  size=next;
  return changed;
}

// ---- The original engine ----
function sketch(c,delta,now) {
  const index=ours(c.chapter.figure);
  original.style.visibility=index<0?'hidden':'';
  if(index<0) return true;
  if(!field.available(index)) {field.ready(index);return false;}
  const at=index*field.seconds+native(c.elapsed);
  if(c.elapsed>=built && !field.available((index+1)%field.names.length)) return false;
  if(delta) field.step(at,delta,now); else field.snap(at);
  field.paint(at);
  return true;
}
function fallback(error) {
  if(!enabled) return;
  console.info('The background film stopped. The simple figures continue.',error);
  const ch=view.chapter,name=film.chapters.find(c=>c.figure===(ch.figure??ch.to)).name;
  const local=ch.kind==='figure'?view.elapsed:0;
  enabled=live=false;
  delete root.dataset.film;
  studio?.stop();
  cinema.hidden=true;
  original.hidden=false;
  original.style.transition=original.style.opacity='';
  vignette.style.opacity='';
  veil.style.opacity=0;
  count(field.count);
  film=schedule(plain,false);
  position((film.chapters.find(c=>c.name===name)??film.chapters[0]).start+local);
}

// ---- The film ----
const pointer=[0,0,0];
function sideOf(c) {
  if(c.chapter.kind==='figure') return '';
  return c.elapsed<joint?'fall':c.elapsed>c.chapter.end-c.chapter.start-joint?'rise':'';
}
// A long time between two frames is no proof: phones that save power show
// only 30 frames per second. The card is slow when the drawing has to wait.
const load={share:1,late:0,at:0};
function meter(waited) {
  const now=performance.now(),gap=now-load.at;
  load.at=now;
  if(gap>250) return;
  load.late=Math.min(30,Math.max(-240,load.late+(gap>24 && waited>9?1:gap<17.5 || waited<4?-1:0)));
  if(load.late>=30) {load.share=Math.max(.12,load.share*.75);load.late=0;}
  else if(load.late<=-240 && load.share<1) {load.share=Math.min(1,load.share*1.15);load.late=0;}
}
function show(c,delta=0) {
  const ch=c.chapter,[w,h]=size,figure=figuresAt(film,c);
  const scene=ch.kind==='interlude'?sceneAt(ch,c.elapsed):null;
  let lift=0;
  if(scene) {
    if(ch.id==='android') {
      // The place of the next figure, in the coordinates of the scene.
      const box=studio.seedBox(film,ch.to,w,h,c.t),aspect=w/h;
      const scale=Math.min(1,aspect*.92),centre=Math.min(.43*aspect,Math.max(0,aspect-1)*.96);
      if(box) scene.goal=[(box[0]*aspect-centre)/scale,box[1]/scale,box[2]*aspect/scale,box[3]/scale];
    }
    const u=1-Math.max(scene.enter,scene.leave);
    lift=u*u*(3-2*u);
  }
  // Scenes are darker at the edges by themselves.
  vignette.style.opacity=lift?1-.65*lift:'';
  veil.style.opacity=lift;
  cinema.hidden=false;
  return studio.draw({scene,figure,quality,theme,w,h,dpr:devicePixelRatio,share:load.share,pointer,delta})
    .then(({ms})=>meter(ms));
}
function plan(c) {
  const key=c.chapter.index+quality;
  const work=studio.plan(film,c.chapter,quality);
  if(key!==planned) {
    planned=key;
    work.catch(error=>{if(planned===key) fallback(error);});
  }
  return work;
}
// The page comes first: the film loads when everything else is there.
const loaded=new Promise(done=>document.readyState==='complete'?done():addEventListener('load',done,{once:true}));
const open=()=>opening??=(async()=>{
  await loaded;
  const made=await (await import('./studio.js')).studio(cinema);
  if(/swiftshader|llvmpipe|basic render|softpipe/i.test(made.label)) {
    made.stop();
    throw Error('No graphics card');
  }
  quality='medium';
  if(!phone) {
    // Two short tests decide how many pearls this card can move.
    const ms=await made.gauge(...size,devicePixelRatio);
    if(ms>70) {made.stop();throw Error('The graphics card is too slow');}
    quality=ms<LARGE?'high':ms<USUAL?'fair':'medium';
    speed=ms;
  }
  root.dataset.film=quality;
  count({medium:160000,fair:400000,high:800000}[quality]);
  return studio=made;
})();
// Points where the joints begin and end. Look some seconds ahead.
function lookAhead(c) {
  for(const s of [0,4]) {
    const next=film.locate(c.t+s),side=sideOf(next);
    if(side && studio.here(film,next.chapter)) return studio.meet(film,next.chapter,side,theme,...size);
  }
}
function repaint() {
  if(live) {if(studio.here(film,view.chapter)) show(view).catch(fallback);}
  else if(view.chapter.kind==='figure') sketch(view);
}
async function position(t) {
  const request=++epoch,c=film.locate(t);
  seeking=true;
  try {
    if(enabled && (live || c.chapter.kind==='interlude')) {
      await open();
      await plan(c);
      const side=sideOf(c);
      if(side) {
        const meeting=studio.meet(film,c.chapter,side,theme,...size);
        await meeting.ready;
        await studio.land(meeting);
      }
      if(request!==epoch) return;
      await show(c);
      if(!live) reveal();
    } else if(c.chapter.kind==='figure') {
      const index=ours(c.chapter.figure);
      if(index>=0) {
        await field.ready(index);
        if(c.elapsed>=built) await field.ready((index+1)%field.names.length);
      }
      if(request!==epoch) return;
      sketch(c);
    }
    if(request!==epoch) return;
    time=c.t;view=c;last=0;
    describe();
  } catch(error) {
    if(enabled) fallback(error); else console.info(error);
  } finally {
    if(request===epoch) seeking=false;
  }
}
// The fine pearls appear over the first figure, at the same places.
function reveal() {
  live=true;
  cinema.style.transition='opacity .8s';
  cinema.style.opacity=1;
  original.style.transition='opacity .9s';
  original.style.opacity=0;
  setTimeout(()=>{if(live) original.hidden=true;},950);
}
function frame(now) {
  if(!playing) return;
  raf=requestAnimationFrame(frame);
  // Sixty pictures per second are enough for a background.
  if(seeking || document.hidden || busy || (last && now-last<12)) return;
  const delta=last?Math.min(.05,(now-last)/1000):1/60,c=film.locate(time+delta);
  if(live) {
    if(c.chapter!==view.chapter) plan(c).catch(()=>{});
    if(!studio.here(film,c.chapter)) return;
    const meeting=lookAhead(c);
    if(sideOf(c)) {
      if(!meeting?.done) return;
      studio.land(meeting).catch(fallback);
    }
    busy=true;
    show(c,delta).catch(fallback).finally(()=>busy=false);
    // The first drawing fades out in the same movement.
    if(!original.hidden && c.chapter.kind==='figure') sketch(c,delta,now);
  } else {
    if(studio && planned!==c.chapter.index+quality) plan(c).catch(()=>{});
    if(c.chapter.kind!=='figure') {position(c.t);return;}
    if(!sketch(c,delta,now)) return;
    if(enabled && studio && studio.here(film,c.chapter)) {
      cinema.style.opacity=0;
      busy=true;
      show(c,delta).then(reveal).catch(fallback).finally(()=>busy=false);
    }
  }
  const turned=c.chapter!==view.chapter;
  time=c.t;view=c;last=now;
  if(turned) describe();
}
function play() {
  if(playing || !field.animated) return;
  playing=true;last=0;
  if(enabled) open().then(()=>plan(view)).catch(fallback);
  raf=requestAnimationFrame(frame);
  describe();
}
function pause() {
  playing=false;
  cancelAnimationFrame(raf);
  last=0;
  describe();
}

toggle.addEventListener('click',()=>{
  if(playing) pause(); else play();
  try {localStorage.setItem(STORE,playing?'running':'paused');} catch {}
});
new MutationObserver(()=>{
  const next=root.dataset.theme==='light'?'light':'dark';
  if(next===theme) return;
  theme=next;
  if(!playing && !seeking) repaint();
}).observe(root,{attributes:true,attributeFilter:['data-theme']});
let wait=0;
addEventListener('resize',()=>{
  clearTimeout(wait);
  wait=setTimeout(()=>{
    if(!measure()) return;
    field.resize();
    if(!playing) position(time);
  },120);
},{passive:true});
addEventListener('pointermove',e=>{
  if(e.pointerType==='touch') return;
  pointer[0]=e.clientX/innerWidth*2-1;pointer[1]=1-e.clientY/innerHeight*2;pointer[2]=1;
},{passive:true});
root.addEventListener('pointerleave',()=>{pointer[2]=0;},{passive:true});
addEventListener('blur',()=>{pointer[2]=0;});
document.addEventListener('visibilitychange',()=>{last=0;});
reduced.addEventListener('change',e=>{if(e.matches && playing) pause();});

// Whoever scrolls wants to read.
const reading=()=>veil.style.setProperty('--film-read',Math.min(1,Math.max(0,(scrollY/innerHeight-.18)/.35)).toFixed(2));
addEventListener('scroll',reading,{passive:true});
reading();
measure();
count(field.count);
// Whoever stopped the motion before sees one finished figure.
const still=stored()==='paused' || !field.animated;
if(still) time+=built-.25;
position(time).then(()=>{if(!still) play();});
// For tests in the browser console
window.__film={play,pause,
  async seek(t) {
    pause();
    await open();
    live=true;cinema.style.opacity=1;original.hidden=true;
    await position(t);
  },
  stats:()=>({time,playing,live,enabled,share:load.share,chapter:view.chapter.name,quality,speed})};
}
