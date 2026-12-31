import {joint,schedule,sceneAt} from './film.js';
import {renderer} from './renderer.js';
import {pearls} from './pearls.js';

// This worker owns the graphics card. It draws one frame per message and
// uploads new data in small slices between the frames.
let gpu,beads,last=null,stamp=0,timer=0;
const scenes=new Map(),figures=new Map(),jobs=[];
function settle() {
  // A job is complete when all its slices are on the card.
  while(jobs.length && jobs[0].when()) jobs.shift().resolve({});
}
const until=when=>new Promise(resolve=>{jobs.push({when,resolve});idle();});
// Without frames, for example while the film is paused, a timer continues.
function idle() {
  clearTimeout(timer);
  timer=setTimeout(()=>{
    if(!jobs.length) return;
    if(performance.now()-stamp>60) {
      gpu.pump(3e7);
      if(warm) {heat();if(last && able(last)) frame({...last,delta:null});}
      settle();
    }
    idle();
  },12);
}
let warm=null;
// The first frame of a scene is slow. Draw it once, very small, before the
// film needs it.
function heat() {
  const {cue,quality}=warm,a=scenes.get(cue.id),b=cue.pair?scenes.get(cue.next):null;
  warm=null;
  if(a && (b || !cue.pair)) gpu.draw(cue,a,b,quality,'dark',64,40,{quiet:true});
}
const able=({scene,figure})=>(!scene || (scenes.has(scene.id) && (!scene.pair || scenes.has(scene.next)))) &&
  (!figure || (figures.has(figure.a) && (figure.b<0 || figures.has(figure.b))));
function frame(m) {
  const {scene,figure,quality,theme,w,h,dpr,share=1,pointer=[0,0,0],delta=0}=m;
  if(!able(m)) throw Error('Not ready: '+JSON.stringify([m.scene?.id,m.scene?.next,m.figure?.a,m.figure?.b]));
  last=m;stamp=performance.now();
  if(warm && !gpu.pump(0)) heat();
  if(scene) {
    const a=scenes.get(scene.id),b=scene.pair?scenes.get(scene.next):null;
    gpu.draw(scene,a,b,quality,theme,w,h,{share});
  } else gpu.wipe(w,h);
  // A repeated picture has no time step. A jump in time has the step zero.
  if(!figure || delta===0) beads.forget();
  if(figure) beads.draw(figure,figures.get(figure.a),figure.b<0?null:figures.get(figure.b),theme,w,h,dpr,share,pointer,delta||0);
  gpu.pump(7e6);
  settle();
}
// Graphics cards compile a program again for every new kind of drawing. That
// can stop the page for a moment. Draw all scenes once with a few grains
// before the film starts, and never again wait in the middle.
function rehearse() {
  const small=id=>{
    const packed=id===8 || id===9,stride=packed?28:id===18?8:4,n=24;
    const data=packed?new Uint32Array(n*7):new Float32Array(n*stride);
    const mesh={vertices:packed?new Float32Array(3*7):new Float32Array(3*stride),indices:new Uint32Array([0,1,2])};
    return gpu.upload({id,stride,packed,data,main:n,air:n,fine:1,
      mesh:id===19?null:mesh,texture:packed?{field:new Float32Array(12),width:3,height:1}:null});
  };
  const kit=new Map();
  const get=id=>{if(!kit.has(id)) kit.set(id,small(id));return kit.get(id);};
  for(const ch of schedule().chapters) {
    if(ch.kind!=='interlude') continue;
    const length=ch.end-ch.start;
    for(const t of [2,joint+1,joint+15,joint+27,joint+36,length-joint-.5,length-4.48,length-2]) {
      if(t>length) continue;
      const cue=sceneAt(ch,t),a=get(cue.id),b=cue.pair?get(cue.next):null;
      gpu.draw(cue,a,b,'low','dark',64,40);
      if(cue.enter>0 || cue.leave>0) gpu.draw(cue,a,b,'low','dark',64,40,{sample:true}).catch(()=>{});
    }
  }
  const f=figureOn({index:0,n:64,stages:Array.from({length:6},()=>new Int16Array(128)),width:2,height:2});
  const cue={a:0,b:0,ga:.3,gb:0,change:.5,flight:0,u:0,clock:0,span:400,block:0,sizing:1};
  for(const flight of [0,1,2]) for(const theme of ['dark','light'])
    beads.draw({...cue,flight},f,flight?null:f,theme,64,40,1,1,[0,0,1],1/60);
  beads.forget();
  gpu.complete();
  gpu.drop(f.buffer);
  for(const asset of kit.values()) asset.free();
}
function figureOn({index,n,stages,width,height}) {
  const all=new Int16Array(12*n);
  stages.forEach((s,k)=>all.set(s,2*n*k));
  return {index,n,size:[width,height],buffer:gpu.stream(all)};
}
// How long does this card need for a figure of 400,000 pearls in this window?
function gauge({w,h,dpr}) {
  const n=400000,spread=new Int16Array(2*n);
  for(let i=0,x=.5,y=.5;i<n;i++) {
    x=(x+.7548776662466927)%1;y=(y+.5698402909980532)%1;
    spread[2*i]=(x-.5)*52000;spread[2*i+1]=(y-.5)*52000;
  }
  const f=figureOn({index:0,n,stages:Array.from({length:6},()=>spread),width:2,height:2});
  gpu.pump(1e9);
  const cue={a:0,b:-1,ga:.6,gb:0,change:0,flight:0,u:0,clock:0,span:400,block:0,sizing:1},times=[];
  for(let k=0;k<7;k++) {
    const start=performance.now();
    gpu.wipe(w,h);
    beads.draw(cue,f,null,'dark',w,h,dpr,1,[0,0,0]);
    gpu.complete();
    times.push(performance.now()-start);
    if(times[k]>150) break;
  }
  gpu.wipe(w,h);
  gpu.drop(f.buffer);
  return Math.min(...times);
}
async function handle(m) {
  if(m.canvas) {
    gpu=renderer(m.canvas);
    beads=pearls(gpu.gl);
    await gpu.ready;
    rehearse();
    return {label:gpu.label};
  }
  if(m.frame) {
    const start=performance.now();
    frame(m.frame);
    if(m.measure) gpu.complete(); else await gpu.breathe();
    return {ms:performance.now()-start};
  }
  if(m.gauge) return {ms:gauge(m.gauge)};
  if(m.keep) {
    for(const [map,list,free] of [[scenes,m.keep.scenes,a=>a.free()],[figures,m.keep.figures,f=>gpu.drop(f.buffer)]])
      for(const [id,item] of map) if(m.keep.all || !list.includes(id)) {free(item);map.delete(id);}
    return {};
  }
  if(m.newFigure) {
    figures.set(m.newFigure.index,figureOn(m.newFigure));
    beads.sow(m.newFigure.n);
    return until(()=>!gpu.pump(0));
  }
  if(m.newScene) {
    scenes.set(m.newScene.id,gpu.upload(m.newScene));
    return until(()=>!gpu.pump(0));
  }
  if(m.warm) {warm=m.warm;return until(()=>!warm);}
  if(m.sample) {
    const {cue,quality,theme,w,h}=m.sample;
    const samples=await gpu.draw(cue,scenes.get(cue.id),cue.pair?scenes.get(cue.next):null,quality,theme,w,h,{sample:true,quiet:true});
    return {samples,moved:[samples.buffer]};
  }
  if(m.landing) {beads.land(m.landing);gpu.impressions(m.landing.impact);}
  return {};
}
let queue=Promise.resolve();
self.onmessage=({data})=>{
  // Only the start is slow. After it, frames never wait for other work.
  const work=()=>handle(data).then(({moved=[],...result})=>postMessage({token:data.token,result},moved),
    error=>postMessage({token:data.token,error:error.stack||String(error)}));
  if(data.canvas) queue=work(); else queue.then(work);
};
