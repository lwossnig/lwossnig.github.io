import {sceneAt,crowd} from './film.js';
import {RANGE} from './forge.js';
import {place} from './stages.js';

// The page's side of the three workers: one draws, one computes figures and
// one computes scenes.
function office(url) {
  const worker=new Worker(url,{type:'module'}),pending=new Map();
  let serial=0,failure;
  function fail(error) {
    failure=error;
    for(const job of pending.values()) job.reject(error);
    pending.clear();
    worker.terminate();
  }
  worker.onerror=e=>fail(Error(e.message || 'A worker did not start'));
  worker.onmessage=({data})=>{
    const job=pending.get(data.token);
    if(!job) return;
    pending.delete(data.token);
    if(data.error) job.reject(Error(data.error)); else job.resolve(data.result);
  };
  return {fail,ask(message,moved=[]) {
    if(failure) return Promise.reject(failure);
    const token=++serial;
    return new Promise((resolve,reject)=>{
      pending.set(token,{resolve,reject});
      worker.postMessage({token,...message},moved);
    });
  }};
}
export async function studio(canvas,measure) {
  const stage=office(new URL('./worker.js',import.meta.url));
  const smith=office(new URL('./maker.js',import.meta.url)),builder=office(new URL('./maker.js',import.meta.url));
  const surface=canvas.transferControlToOffscreen();
  const {label}=await stage.ask({canvas:surface},[surface]);
  // One entry per figure and scene that is on the card or on its way.
  const figures=new Map(),scenes=new Map();
  let level='';
  const track=(map,key,work)=>{
    const entry={done:false};
    entry.ready=work.then(x=>{entry.done=true;return Object.assign(entry,x);});
    entry.ready.catch(()=>{});
    map.set(key,entry);
    return entry;
  };
  const figure=index=>figures.get(index)??track(figures,index,(async()=>{
    const f=await smith.ask({figure:index,n:crowd[level]});
    if(!figures.has(index)) return {};
    await stage.ask({newFigure:f},f.stages.map(s=>s.buffer));
    return {probe:f.probe,size:[f.width,f.height],seed:f.seed};
  })());
  const scene=id=>scenes.get(id)??track(scenes,id,(async()=>{
    const s=await builder.ask({scene:id,quality:level});
    if(!scenes.has(id)) return {};
    const moved=new Set([s.data.buffer]);
    if(s.mesh) for(const a of [s.mesh.vertices,s.mesh.indices]) moved.add(a.buffer);
    await stage.ask({newScene:s},[...moved]);
    return {};
  })());
  const warmed=new Set();
  async function room(ch) {
    await Promise.all(ch.assets.map(id=>scene(id).ready));
    if(warmed.has(ch.id)) return;
    warmed.add(ch.id);
    await stage.ask({warm:{cue:sceneAt(ch,3),quality:level}});
  }
  // Everything a chapter shows: its own figure or scene and its neighbours.
  function needs(film,ch) {
    const all=film.chapters,after=all[(ch.index+1)%all.length];
    if(ch.kind==='interlude') return {figures:[ch.from,ch.to],scenes:ch.assets};
    const before=all[(ch.index-1+all.length)%all.length];
    return {figures:[ch.figure,...[before,after].filter(c=>c.kind==='figure').map(c=>c.figure)],
      scenes:after.kind==='interlude'?after.assets:[]};
  }
  function plan(film,ch,quality) {
    if(quality!==level) {
      level=quality;
      figures.clear();scenes.clear();warmed.clear();
      stage.ask({keep:{all:true}}).catch(()=>{});
    }
    const all=film.chapters,list=[0,1,2].map(k=>all[(ch.index+k)%all.length]),want=list.map(c=>needs(film,c));
    const keep={figures:[...new Set(want.flatMap(w=>w.figures))],scenes:[...new Set(want.flatMap(w=>w.scenes))]};
    for(const [map,ids] of [[figures,keep.figures],[scenes,keep.scenes]])
      for(const id of [...map.keys()]) if(!ids.includes(id)) map.delete(id);
    for(const id of warmed) if(!list.some(c=>c.id===id)) warmed.delete(id);
    stage.ask({keep}).catch(()=>{});
    keep.figures.forEach(figure);
    for(const c of list) if(c.kind==='interlude') room(c).catch(()=>{});
    return Promise.all([...want[0].figures.map(i=>figure(i).ready),
      ...(ch.kind==='interlude'?[room(ch)]:[])]);
  }
  const here=(film,ch)=>{
    const w=needs(film,ch);
    return w.figures.every(i=>figures.get(i)?.done) && (ch.kind!=='interlude' || w.scenes.every(i=>scenes.get(i)?.done));
  };
  // Landing and starting points of a joint, computed some seconds ahead.
  let joint={key:''};
  function meet(film,ch,side,theme,w,h) {
    const key=[ch.id,side,level,w,h].join('/');
    if(joint.key===key) return joint;
    const mine=joint={key,done:false};
    mine.ready=(async()=>{
      const index=side==='fall'?ch.from:ch.to,f=await figure(index).ready;
      await room(ch);
      const length=ch.end-ch.start,at=ch.id==='android'?6:4.48;
      const {samples}=await stage.ask({sample:{cue:sceneAt(ch,side==='fall'?3.08:length-at),quality:level,theme,w,h}});
      const last=side==='fall'?5:0,raw=f.probe[last?1:0],points=new Float32Array(raw.length);
      const [sx,sy,dx,dy,turn]=place(f.size,index,last,w,h,side==='fall'?ch.start:ch.end%film.duration,film.duration);
      for(let i=0;i<raw.length;i+=2) {
        const x=raw[i]/32767*RANGE,y=raw[i+1]/32767*RANGE;
        points[i]=(turn?y:x)*sx+dx;points[i+1]=(turn?-x:y)*sy+dy;
      }
      const landing=await smith.ask({land:{samples,points,side,block:ch.block,aspect:w/h}},[samples.buffer]);
      if(joint!==mine) return;
      mine.landing=landing;mine.done=true;
    })();
    mine.ready.catch(()=>{if(joint===mine) joint={key:''};});
    return mine;
  }
  // The table goes to the card at the moment when the joint begins.
  let placed='';
  async function land(meeting) {
    if(placed===meeting.key || !meeting.landing) return;
    placed=meeting.key;
    await stage.ask({landing:meeting.landing});
  }
  // Where the first piece of a figure lies, in the window from -1 to 1.
  function seedBox(film,index,w,h,clock) {
    const f=figures.get(index);
    if(!f?.done) return null;
    const [sx,sy,dx,dy,turn]=place(f.size,index,0,w,h,clock,film.duration),[a,b]=f.seed;
    return [dx,dy,(turn?b:a)/2*sx,(turn?a:b)/2*sy];
  }
  const gauge=(w,h,dpr)=>stage.ask({gauge:{w,h,dpr}}).then(r=>r.ms);
  return {label,gauge,plan,here,meet,land,seedBox,draw:frame=>stage.ask({frame,measure}),
    forget:()=>{placed='';},stop:()=>{for(const o of [stage,smith,builder]) o.fail(Error('Film disabled'));}};
}
