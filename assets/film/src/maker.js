import {cast} from './budget.js';
import {forge} from './forge.js';
import {workshop} from './workshop.js';
import {clockwork} from './clockwork.js';
import {sand,planet,galaxy} from './cosmos.js';
import {contacts} from './contact.js';
import {plan} from './joints.js';

// Computes figures and scenes away from the page and from the drawing. The
// data moves on without a copy.
const make={8:workshop,9:clockwork,16:sand,17:sand,18:planet,19:galaxy};
async function answer({figure,n,scene,quality,land}) {
  if(figure!==undefined) {
    const f=await forge(figure,n),probe=16000;
    return {result:{...f,probe:[f.stages[0].slice(0,2*probe),f.stages[5].slice(0,2*probe)]},
      moved:f.stages.map(s=>s.buffer)};
  }
  if(scene!==undefined) {
    const {subject:main,air,fine}=cast(scene,quality),data=await make[scene](main);
    const moved=new Set([data.data.buffer]);
    if(data.mesh) for(const a of [data.mesh.vertices,data.mesh.indices]) moved.add(a.buffer);
    return {result:{...data,id:scene,main,air,fine},moved:[...moved]};
  }
  const sites=contacts(land.samples);
  return {result:{...plan(land.side,land.points,sites,land.block,land.aspect),result:sites.result}};
}
let queue=Promise.resolve();
self.onmessage=({data})=>{
  queue=queue.then(()=>answer(data)).then(
    ({result,moved=[]})=>postMessage({token:data.token,result},moved),
    error=>postMessage({token:data.token,error:error.stack||String(error)}));
};
