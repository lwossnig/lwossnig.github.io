import {dust} from './dust.js';
import {hash, ordered, TAU} from './math.js';
const {exp,sqrt,sin,cos,log,hypot}=Math;
const gaussian=(i,s)=>sqrt(-2*log(hash(i,s)+1e-8))*cos(hash(i,s+1)*TAU);

export async function bed() {
  const response=await fetch(new URL('../assets/sand.bin',import.meta.url));
  const grid=new Uint16Array(await response.arrayBuffer());
  const field=new Float32Array(512*512*4);
  for (let z=0;z<512;z++) {
    const h=x=>grid[z*512+(x&511)]/8192;
    let peak=-1;
    for (let x=-512;x<512;x++) {
      peak=Math.max(peak-.042,h(x));
      if (x<0) continue;
      const j=z*512+x;
      field[j*4]=grid[j]/65280;
      field[j*4+1]=.498+.498*Math.min(1,Math.max(-1,(h(x+1)-h(x-1))*2));
      field[j*4+2]=.498+.498*Math.min(1,Math.max(-1,(grid[(j+512)&262143]-grid[(j-512)&262143])/4096));
      field[j*4+3]=exp(-3*(peak-h(x)));
    }
  }
  return {width:512,height:512,field};
}

function gridMesh(nx,ny,stride,put,groups=1) {
  const vertices=new Float32Array((nx+1)*(ny+1)*stride*groups);
  const indices=new Uint32Array(nx*ny*6*groups);
  let k=0;
  for (let g=0;g<groups;g++) for (let j=0;j<=ny;j++) for (let i=0;i<=nx;i++) {
    const a=(g*(ny+1)+j)*(nx+1)+i;
    put(vertices,a*stride,i/nx,j/ny,g);
    if (i<nx && j<ny) {
      indices.set([a,a+1,a+nx+1,a+1,a+nx+2,a+nx+1],k);
      k+=6;
    }
  }
  return {vertices,indices};
}

// Each band covers one ratio of distances and holds its own even lattice.
// The shader wraps a band around the camera, so the grains stay on the ground.
const bands=23;
export async function sand(n) {
  const data=new Float32Array(n*4);
  for (let i=0;i<n;i++) {
    const j=Math.floor(i/bands),band=i%bands;
    data[i*4]=(j*.7548776662466927+band*.317)%1;
    data[i*4+1]=(j*.5698402909980532+band*.719)%1;
    data[i*4+2]=band; data[i*4+3]=hash(i,32);
  }
  return {data,stride:4,
    mesh:gridMesh(300,220,4,(v,h,x,y)=>v.set([x,y,0,0],h))};
}

export async function reliefMap() {
  const res=await fetch(new URL('../assets/planet.bin',import.meta.url));
  if (!res.ok) throw Error('Missing planetary relief');
  return new Uint8Array(await res.arrayBuffer());
}
export async function planet(n) {
  const data=new Float32Array(n*8);
  function sphere(v,h,u,t,g) {
    const y=t*2-1, r=sqrt(Math.max(0,1-y*y)), a=u*TAU;
    v[h]=r*cos(a); v[h+1]=y; v[h+2]=r*sin(a); v[h+3]=g;
  }
  for (let i=0;i<n;i++) {
    const h=i*8,t=hash(i,82),w=hash(i,83),p=i/n;
    if (p<.69) sphere(data,h,i*.61803398875+.00053*(w-.5),p/.69,0);
    else if (p<.79) sphere(data,h,i*.61803398875,(p-.69)% .05/.05,p<.74?1:2);
    else if (p<.949) {
      const r=1.18+.65*((Math.floor(t*41)+w*.32)/41)**1.5;
      const a=TAU*hash(i,27);
      data[h]=r*cos(a); data[h+1]=.004*gaussian(i,3); data[h+2]=r*sin(a); data[h+3]=3;
    } else {
      const a=TAU*t,r=1.004+.024*w*w;
      data[h]=r*cos(a); data[h+1]=r*sin(a); data[h+2]=.022*gaussian(i,3); data[h+3]=4;
    }
    if (p<.79) {
      // Jitter the equal-area lattice in its tangent plane. A pair of
      // area-preserving twists remove coherent rows at grazing angles.
      let x=data[h],y=data[h+1],z=data[h+2];
      const q=p<.69?.0037:.011;
      x+=q*(hash(i,71)-.5);y+=q*(hash(i,72)-.5);z+=q*(hash(i,73)-.5);
      const k=1/hypot(x,y,z);
      const a=.56*y+.16*sin(5*y);
      const X=x*cos(a)-z*sin(a),Z=x*sin(a)+z*cos(a);
      // The second twist must read the turned axis, or it folds the lattice
      // into a dark crease across the night side.
      const b=.21*sin(4.8*Z);
      data[h]=k*(X*cos(b)-y*sin(b)); data[h+1]=k*(X*sin(b)+y*cos(b)); data[h+2]=k*Z;
    }
    data[h+4]=w;
  }
  return {data:ordered(data,8),stride:8,
    mesh:gridMesh(208,126,8,sphere,3)};
}

// An irregular galaxy of sheared dust and stellar knots.
export function galaxy(n) {
  const data=new Float32Array(n*4);
  for(let i=0;i<n;i++) dust(i,data,i*4);
  // No spatial order: neighbours must not land on the planet together.
  return {data,stride:4};
}
