import {hash,TAU} from './math.js';
const {sin,cos,sqrt,floor,exp}=Math;
// Periodic value noise used as a displacement potential. Folding the
// coordinates concentrates a continuous density into sheets and filaments.
const table=Float32Array.from({length:32768},(_,i)=>2*hash(i,884)-1);
const ease=x=>x*x*(3-2*x);
function noise(x,y,z) {
  const i=floor(x),j=floor(y),k=floor(z);
  const u=ease(x-i),v=ease(y-j),w=ease(z-k);
  const a=i&31,b=(i+1)&31,c=(j&31)<<5,d=((j+1)&31)<<5;
  const e=(k&31)<<10,f=((k+1)&31)<<10;
  const p=table[a+c+e]*(1-u)+table[b+c+e]*u;
  const q=table[a+d+e]*(1-u)+table[b+d+e]*u;
  const r=table[a+c+f]*(1-u)+table[b+c+f]*u;
  const s=table[a+d+f]*(1-u)+table[b+d+f]*u;
  return ((1-v)*p+v*q)*(1-w)+((1-v)*r+v*s)*w;
}
// Masses compete for the same material. Reverse-sign terms open cavities
// in the sheet. The offset nucleus lives near the first ignition.
const masses=[
  [-.291,.149,.033,.38,.95],[.37,-.59,-.044,.28,.84],
  [.82,.25,.101,.31,.73],[-.86,-.41,.036,.26,.68],
  [.17,.58,.021,.25,.62],[-.01,-.31,-.06,.31,-1.63],
  [.45,.22,.17,.25,-1.4],[-.63,.55,-.14,.21,-1.32]
];
export function dust(i,out,h) {
  const a=TAU*hash(i,440),d=.821*sqrt(-2*Math.log(1.-hash(i,441)));
  const deep=(hash(i,443)+hash(i,444)-1);
  let x=d*cos(a),y=d*sin(a)*.89,z=.39*deep;
  for(let j=0;j<4;j++) {
    const scale=1.82*(1<<j),w=.74/scale;
    const X=x*scale,Y=y*scale,Z=z*scale;
    x+=w*noise(X+12,Y,Z);
    y+=w*noise(X,Y+7,Z);
    z+=.34*w*noise(X,Y,Z+5);
  }
  let gain=0;
  for(const m of masses) {
    const dx=x-m[0],dy=y-m[1],dz=z-m[2];
    const w=m[4]*exp(-(dx*dx+dy*dy+.71*dz*dz)/(m[3]*m[3]));
    x-=w*dx;y-=w*dy;z-=w*dz;gain+=w;
  }
  const fold=noise(x*3.7,y*3.7,1.34);
  z=.53*z+.17*fold+.058*noise(x*11,y*11,z*6);
  out[h]=.96*x;out[h+1]=y;out[h+2]=z;
  out[h+3]=.44+.21*noise(x*5,y*5,z*3)+.36*gain;
}
