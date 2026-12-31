import {travel} from './score.js';
import {figures} from './forge.js';
// One clock for the page. The original's clock omits interludes and their
// two joints. No chapter inside a block loses its native 3.3 second change.
export const joint=5.6;
// The native engine stands still between two motions: 0.45 s on the seed and
// 1.8 s on the finished figure, plus the slow ends of both motions. The film
// leaves out these parts. Growth and change keep their native speed, and the
// springs of the engine close the gap of a few pixels.
const seed=.85,grown=11.7,leave=14.1,landed=16.75;
export const built=grown-seed,step=built+landed-leave;
export const native=e=>e<built?seed+e:leave+e-built;
export const counts={low:50000,medium:150000,fair:450000,high:800000};
// Pearls of a figure. The original engine draws 12,000 to 30,000.
export const crowd={low:60000,medium:160000,fair:400000,high:800000};
const blocks=[
  [2,'sand','Sand',22,[17]],
  [5,'worlds','Many worlds',22,[16]],
  [8,'machine','Clockwork',32,[9]],
  [11,'planet','Planet',32,[17,18]],
  [14,'galaxy','Galaxy',42,[19,18,17]],
  [17,'android','The making of an android',46,[8]]
];
const round=t=>Math.round(t*1e9)/1e9;
// Without interludes the film shows the figures of the original engine only.
export function schedule(list=figures,interludes=true) {
  const chapters=[],period=17.05;
  let end=0;
  function add(ch,length) {
    const start=end;
    end=round(end+length);
    chapters.push({...ch,start,end,index:chapters.length});
  }
  for(let i=0;i<list.length;i++) {
    const block=interludes?blocks.findIndex(b=>b[0]>=i):0;
    const [last,id,name,body,assets]=blocks[block];
    const final=interludes && i===last;
    add({kind:'figure',name:list[i].name,id:list[i].id,figure:i,block},final?built:step);
    if(final) add({kind:'interlude',id,name,block,body,assets,from:i,to:(i+1)%list.length},body+2*joint);
  }
  function locate(time) {
    const t=time<0?((time%end)+end)%end:time%end;
    const chapter=chapters.find(c=>c.end>t);
    const elapsed=round(t-chapter.start);
    const original=chapter.kind==='figure'?round(period*chapter.figure+native(elapsed)):null;
    return {t,chapter,elapsed,original};
  }
  return {chapters,duration:end,locate};
}

// The figures on the graphics card use one smooth clock. A figure grows while
// the change from the last one ends, and it still grows when the next change
// begins. "late" is the delay of the springs in the original engine.
const late=.11,grow=e=>(e+.4-late)/11.5,turn=e=>(e-10.5-late)/3.3;
export function figuresAt(film,{chapter,elapsed,t}) {
  const all=film.chapters,n=all.length,cue={clock:t,span:film.duration,block:chapter.block,
    a:-1,ga:0,b:-1,gb:0,change:0,flight:0,u:0,sizing:1};
  if(chapter.kind==='figure') {
    const before=all[(chapter.index-1+n)%n],after=all[(chapter.index+1)%n];
    if(before.kind==='figure' && turn(elapsed+step)<1)
      return {...cue,a:before.figure,ga:1,b:chapter.figure,gb:grow(elapsed),change:turn(elapsed+step)};
    if(after.kind==='figure' && turn(elapsed)>0)
      return {...cue,a:chapter.figure,ga:grow(elapsed),b:after.figure,gb:grow(elapsed-step),change:turn(elapsed)};
    return {...cue,a:chapter.figure,ga:grow(elapsed)};
  }
  const length=chapter.end-chapter.start,size=(u,swell,shrink)=>1+swell*Math.sin(Math.PI*u)-shrink*u*u*(3-2*u);
  if(elapsed<joint) {
    const u=elapsed/joint;
    return {...cue,a:chapter.from,ga:grow(built+elapsed),flight:1,u,sizing:size(u,.48,.152)};
  }
  if(elapsed>length-joint) {
    const u=1-(length-elapsed)/joint;
    return {...cue,a:chapter.to,ga:grow(elapsed-length),flight:2,u,sizing:size(1-u,.16,.284)};
  }
  return null;
}

// Preserve the local animation keys, absolute wind phase and camera drift.
// The two internal camera moves use the same pairs of assets as before.
export function sceneAt(chapter,elapsed) {
  const t=elapsed-joint;
  const enter=Math.max(0,-t/joint),leave=Math.max(0,(t-chapter.body)/joint);
  const body=Math.max(0,Math.min(chapter.body,t));
  let id=chapter.assets[0],local=body,phase=0;
  if(chapter.id==='planet') {
    if(body>=10) {id=18;local=body-10;}
    else {local+=22;phase=body/10;}
  }
  if(chapter.id==='galaxy') return galaxyAt(chapter,t,body,{enter,leave});
  const origin={8:147,9:210,16:328,17:356,18:388};
  // Poses wait for the joints. Wind, sky and camera drift do not.
  const flow=origin[id]+local+(t-body);
  return {id,elapsed:local,time:flow,wind:t+40,body:chapter.body,travel:travel(chapter.id,t,chapter.body),phase,next:id+1,
    pair:phase>0,enter,leave,block:chapter.block};
}

// A cloud falls together and becomes the planet of the last interlude. The
// flight back to its dunes plays the departure in reverse. "at" and "then"
// are the clocks of the two shots.
function galaxyAt(chapter,t,body,ends) {
  const gather=9,formed=21,near=31,down=41,turn=.9;
  const cue={time:410+t,wind:t+40,body:chapter.body,travel:travel('galaxy',t),block:chapter.block,
    phase:0,pair:false,next:18,...ends};
  if(body<formed) {
    const phase=Math.max(0,(body-gather)/(formed-gather));
    return {...cue,id:19,elapsed:body,at:Math.max(0,t+1),phase,pair:phase>0,then:(near-body)*turn};
  }
  if(body<near) return {...cue,id:18,next:19,elapsed:12,at:(near-body)*turn};
  const phase=Math.max(0,(down-body)/(down-near));
  return {...cue,id:17,elapsed:22+10*phase,phase,pair:phase>0};
}
