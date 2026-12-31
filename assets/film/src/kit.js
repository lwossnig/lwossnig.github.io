import {TAU,hash,clamp} from './math.js';
const {sin,cos,abs,min,max,sqrt,hypot,floor,PI}=Math;

// Tools for machines made of pearls. Every part has a surface f(u,v), optional
// cut-outs and engraving, a moving group and a place in the building order.
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export const mix=(a,b,t)=>a+(b-a)*t;
export const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const unit=a=>{const k=1/(hypot(a[0],a[1],a[2])||1);return [a[0]*k,a[1]*k,a[2]*k];};
export const mixed=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
export const seam=(d,w)=>Math.exp(-((d/w)**2));
export const keys=(list,x)=>{
  if(x<=list[0][0]) return list[0][1];
  for(let i=1;i<list.length;i++) if(x<=list[i][0]) {
    const [a,p]=list[i-1],[b,q]=list[i];
    return mix(p,q,smooth(a,b,x));
  }
  return list[list.length-1][1];
};
// Kinds of movement: TICK turns in steps, FLIP jumps between two ends and
// LIMB follows a matrix that the page computes for every frame.
export const STILL=0,TURN=1,SWING=2,SLIDE=3,TICK=4,FLIP=5,LIMB=6;

export function toolbox(common={}) {
  const groups=[],parts=[];
  // "kind" tells the shader to which subject a part belongs.
  let kind=0;
  function group(pivot,axis,type,rate,amount=0,phase=0) {
    groups.push([...pivot,type,...unit(axis),rate,amount,phase,kind,0]);
    return groups.length-1;
  }
  group([0,0,0],[0,1,0],STILL,0);
  const base={nu:24,nv:12,weight:1,tone:.62,gloss:.4,group:0,from:.2,to:.4,slide:.030,along:1,hull:true,...common};
  const put=o=>parts.push({...base,kind,...o});
  const as=(value,common={})=>{
    kind=value;
    Object.assign(base,common,{group:group([0,0,0],[0,1,0],STILL,0)});
  };
  function frame(axis) {
    const w=unit(axis),u=unit(cross(abs(w[1])>.9?[0,0,1]:[0,1,0],w));
    return [u,cross(w,u),w];
  }
  // Turned part: profile [radius, height] around an axis.
  function lathe(o,axis,profile,opt={}) {
    const [X,Y,W]=frame(axis),len=[0];
    for(let i=1;i<profile.length;i++) len.push(len[i-1]+hypot(profile[i][0]-profile[i-1][0],profile[i][1]-profile[i-1][1]));
    const total=len[len.length-1];
    const at=v=>{
      const s=v*total;
      let i=1;
      while(i<len.length-1 && s>len[i]) i++;
      const t=(s-len[i-1])/(len[i]-len[i-1]||1);
      return [mix(profile[i-1][0],profile[i][0],t),mix(profile[i-1][1],profile[i][1],t)];
    };
    const teeth=opt.teeth||0,R=profile.map(p=>p[0]);
    let ring=null;
    if(base.rings && min(...R)>.45*max(...R)) {
      const H=profile.map(p=>p[1]);
      ring=[(min(...R)+max(...R))/2,(min(...H)+max(...H))/2];
    }
    put({nu:teeth?teeth*4:28,nv:max(6,profile.length*2),along:0,...opt,
      f(u,v) {
        let [r,h]=at(v);
        const a=u*TAU;
        if(teeth && r>opt.root) r-=opt.depth*smooth(.42,.58,abs(((u*teeth)%1)-.5)*2);
        const c=cos(a)*r,s=sin(a)*r;
        return [o[0]+X[0]*c+Y[0]*s+W[0]*h,o[1]+X[1]*c+Y[1]*s+W[1]*h,o[2]+X[2]*c+Y[2]*s+W[2]*h];
      },
      // A ring faces away from the middle of its own section, a solid from
      // its axis.
      core(u,v) {
        if(ring) {
          const a=u*TAU,c=cos(a)*ring[0],s=sin(a)*ring[0];
          return [o[0]+X[0]*c+Y[0]*s+W[0]*ring[1],o[1]+X[1]*c+Y[1]*s+W[1]*ring[1],o[2]+X[2]*c+Y[2]*s+W[2]*ring[1]];
        }
        const h=at(v)[1];
        return add(o,W,mix(h,profile[floor(profile.length/2)][1],.5));
      }});
  }
  function tube(path,radius,opt={}) {
    const r=typeof radius==='number'?()=>radius:radius;
    const cache=[];
    const n=opt.nv||26;
    const ref=opt.ref||[.21,.35,.91];
    const at=v=>{
      const s=clamp(v)*n,i=min(n-1,floor(s));
      for(const k of [i,i+1]) if(!cache[k]) {
        const p=path(k/n),q=path(min(1,k/n+.01)),b=path(max(0,k/n-.01));
        const w=unit(sub(q,b)),x=unit(cross(ref,w));
        cache[k]=[p,x,cross(w,x)];
      }
      const t=s-i,A=cache[i],B=cache[i+1];
      return [0,1,2].map(k=>[0,1,2].map(j=>mix(A[k][j],B[k][j],t)));
    };
    put({nu:10,nv:n,along:1,...opt,
      f(u,v) {
        const [p,x,y]=at(v),a=u*TAU,q=r(v,a),c=cos(a)*q,s=sin(a)*q;
        return [p[0]+x[0]*c+y[0]*s,p[1]+x[1]*c+y[1]*s,p[2]+x[2]*c+y[2]*s];
      },
      core:(u,v)=>at(v)[0]});
  }
  const line=(a,b)=>t=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
  const curve=(...p)=>t=>{
    // Catmull-Rom through the given points.
    const n=p.length-1,s=clamp(t)*n,i=min(n-1,floor(s)),f=s-i;
    const a=p[max(0,i-1)],b=p[i],c=p[i+1],d=p[min(n,i+2)];
    return [0,1,2].map(k=>.5*((2*b[k])+(-a[k]+c[k])*f+(2*a[k]-5*b[k]+4*c[k]-d[k])*f*f+(-a[k]+3*b[k]-3*c[k]+d[k])*f*f*f));
  };
  function ring(o,axis,R,r,opt={}) {
    const [X,Y]=frame(axis);
    const arc=opt.arc||[0,1];
    tube(t=>{
      const a=TAU*mix(arc[0],arc[1],t);
      return add(add(o,X,cos(a)*R),Y,sin(a)*R);
    },r,{nv:48,nu:8,ref:axis,...opt});
  }
  function ball(o,r,opt={}) {
    put({nu:10,nv:6,along:0,...opt,
      f(u,v) {const a=u*TAU,y=2*v-1,q=sqrt(max(0,1-y*y));return [o[0]+r*q*cos(a),o[1]+r*y,o[2]+r*q*sin(a)];},
      core:()=>o});
  }
  function circle(o,axis,R,count,make) {
    const [X,Y]=frame(axis);
    for(let i=0;i<count;i++) {
      const a=TAU*i/count;
      make(add(add(o,X,cos(a)*R),Y,sin(a)*R),i,a);
    }
  }
  // Two sleeves, a bright rod and ball joints at both ends.
  function piston(a,b,r,opt={}) {
    const w=unit(sub(b,a)),l=hypot(...sub(b,a));
    lathe(a,w,[[0,.02*l],[r*.8,.02*l],[r*.8,.09*l],[r,.10*l],[r,.50*l],[r*1.22,.505*l],[r*1.22,.54*l],[r*.9,.55*l],[r*.9,.60*l],[r*.5,.605*l]],{tone:.46,gloss:.7,...opt});
    lathe(a,w,[[r*.48,.58*l],[r*.48,.93*l],[r*.8,.935*l],[r*.8,.99*l],[0,l]],{tone:.98,gloss:1,slide:.05,along:1,...opt});
    ball(a,r*1.05,{tone:.55,gloss:.8,...opt});
    ball(b,r*.95,{tone:.55,gloss:.8,...opt});
  }

  return {parts,groups,group,put,as,frame,lathe,tube,line,curve,ring,ball,circle,piston};
}

export const stride=28;
// "shares" divides the pearls between the kinds. "space" is the box in which
// the openness is measured: lowest corner and edge length.
export function mould({parts,groups},n,{shares=[1],space=[-1.2,-.85,-1.2,2.4],tall=[-.7,2.1]}={}) {
  // Area of every cell, then the number of pearls per part.
  let total=0;
  for(const p of parts) {
    const {nu,nv,f}=p,grid=[];
    for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++) grid.push(f(i/nu,j/nv));
    p.grid=grid;
    // Cumulative area of the rows, and of the cells inside each row.
    const cdf=new Float64Array(nu*nv),rows=new Float64Array(nv);
    let sum=0;
    for(let j=0;j<nv;j++) {
      let row=0;
      for(let i=0;i<nu;i++) {
      const a=j*(nu+1)+i,A=grid[a],B=grid[a+1],C=grid[a+nu+1],E=grid[a+nu+2];
      const c1=cross(sub(B,A),sub(C,A)),c2=cross(sub(E,B),sub(C,B));
        row+=.5*(hypot(...c1)+hypot(...c2));
        cdf[j*nu+i]=row;
      }
      sum+=row;rows[j]=sum;
    }
    p.cdf=cdf;p.rows=rows;p.area=sum;
    p.mass=(sum*p.weight+.00022);
  }
  for(let k=0;k<shares.length;k++) {
    const own=parts.filter(p=>p.kind===k),sum=own.reduce((a,p)=>a+p.mass,0)||1;
    for(const p of own) p.mass*=shares[k]/sum;
    if(own.length) total+=shares[k];
  }
  const data=new ArrayBuffer(n*stride),F=new Float32Array(data),B=new Int8Array(data),U=new Uint8Array(data);
  const snorm=x=>max(-127,min(127,Math.round(x*127))),unorm=x=>max(0,min(255,Math.round(x*255)));
  let at=0,seen=0;
  const exact=[];
  const cloud=new Float32Array(n*7);
  for(const p of parts) {
    seen+=p.mass;
    const stop=min(n,Math.round(n*seen/total)),count=stop-at;
    if(p.exact) exact.push([at,stop]);
    const {nu,nv,f,cdf,rows,cut,paint,core}=p;
    const du=.35/nu,dv=.35/nv;
    // An even two-dimensional sequence, bent by the area. No clumps, no gaps.
    const find=(list,from,to,x)=>{
      let lo=from,hi=to;
      while(lo<hi) {const m=(lo+hi)>>1;if(list[m]<x) lo=m+1;else hi=m;}
      return lo;
    };
    const shift=hash(at,3);
    for(let k=0,tries=0;at<stop;k++) {
      const y=((shift+k*.5698402909980532)%1)*p.area,j=find(rows,0,nv-1,y),y0=j?rows[j-1]:0;
      const v=(j+clamp((y-y0)/(rows[j]-y0||1)))/nv;
      const x=((shift*.7+k*.7548776662466927)%1)*cdf[j*nu+nu-1],i=find(cdf,j*nu,j*nu+nu-1,x)-j*nu,x0=i?cdf[j*nu+i-1]:0;
      const u=(i+clamp((x-x0)/(cdf[j*nu+i]-x0||1)))/nu;
      if(cut?.(u,v)) {if(++tries<count*12) continue;}
      const P=f(u,v),a=u<.5?du:-du,b=v<.5?dv:-dv;
      let pu=sub(f(u+a,v),P),pv=sub(f(u,v+b),P);
      if(a<0) pu=[-pu[0],-pu[1],-pu[2]];
      if(b<0) pv=[-pv[0],-pv[1],-pv[2]];
      let N=unit(cross(pu,pv));
      if(dot(N,sub(P,core(u,v)))<0) N=[-N[0],-N[1],-N[2]];
      const T=unit(p.along?pv:pu);
      const h=at*7,o=at*stride;
      cloud[h]=P[0];cloud[h+1]=P[1];cloud[h+2]=P[2];cloud[h+3]=N[0];cloud[h+4]=N[1];cloud[h+5]=N[2];
      F[at*7]=P[0];F[at*7+1]=P[1];F[at*7+2]=P[2];F[at*7+3]=p.group;
      B[o+16]=snorm(N[0]);B[o+17]=snorm(N[1]);B[o+18]=snorm(N[2]);
      B[o+20]=snorm(T[0]);B[o+21]=snorm(T[1]);B[o+22]=snorm(T[2]);B[o+23]=snorm(p.slide*8);
      U[o+25]=unorm(p.tone*(paint?paint(u,v):1)/1.25);
      U[o+26]=unorm(mix(p.from,p.to,clamp(.62*hash(k,14)+.38*clamp((P[1]-tall[0])/tall[1]))));
      U[o+27]=unorm(p.gloss);
      at++;
    }
  }
  // Openness from a coarse occupancy grid: how much matter lies outside.
  const M=104,occ=new Float32Array(M*M*M),scale=M/space[3];
  const cellOf=(x,y,z)=>{
    const i=floor((x-space[0])*scale),j=floor((y-space[1])*scale),k=floor((z-space[2])*scale);
    return i<0||j<0||k<0||i>=M||j>=M||k>=M?-1:(k*M+j)*M+i;
  };
  const per=1/(n*1.1e-5);
  // Limbs lie at the origin until the page moves them.
  const loose=i=>groups[F[i*7+3]][3]===LIMB;
  for(let i=0;i<n;i++) {
    if(loose(i)) continue;
    const c=cellOf(cloud[i*7],cloud[i*7+1],cloud[i*7+2]);
    if(c>=0) occ[c]=min(1,occ[c]+per);
  }
  // Large smooth plates show the cells of the grid. There the value comes from
  // the eight cells around the place.
  const around=(x,y,z)=>{
    const a=(x-space[0])*scale-.5,b=(y-space[1])*scale-.5,c=(z-space[2])*scale-.5,i=floor(a),j=floor(b),k=floor(c);
    if(i<0||j<0||k<0||i>M-2||j>M-2||k>M-2) return 0;
    const u=a-i,v=b-j,w=c-k,o=(k*M+j)*M+i,N=M*M;
    return mix(mix(mix(occ[o],occ[o+1],u),mix(occ[o+M],occ[o+M+1],u),v),
      mix(mix(occ[o+N],occ[o+N+1],u),mix(occ[o+N+M],occ[o+N+M+1],u),v),w);
  };
  let range=0;
  for(let i=0;i<n;i++) {
    const h=i*7;
    let shade=0;
    while(range<exact.length && i>=exact[range][1]) range++;
    const smooth1=range<exact.length && i>=exact[range][0];
    if(loose(i)) {U[i*stride+24]=235;continue;}
    for(const [r,w] of [[.045,.42],[.085,.34],[.15,.24]]) {
      if(smooth1) {shade+=w*around(cloud[h]+cloud[h+3]*r,cloud[h+1]+cloud[h+4]*r,cloud[h+2]+cloud[h+5]*r);continue;}
      const c=cellOf(cloud[h]+cloud[h+3]*r,cloud[h+1]+cloud[h+4]*r,cloud[h+2]+cloud[h+5]*r);
      if(c>=0) shade+=w*occ[c];
    }
    U[i*stride+24]=unorm(1-.86*shade);
  }
  // Random order, so that any first part of the list is a complete robot.
  const order=new Uint32Array(n);
  for(let i=0;i<n;i++) order[i]=i;
  for(let i=n-1;i>0;i--) {
    const j=floor(hash(i,77)*(i+1)),t=order[i];
    order[i]=order[j];order[j]=t;
  }
  const words=new Uint32Array(data),out=new Uint32Array(n*7);
  for(let i=0;i<n;i++) out.set(words.subarray(order[i]*7,order[i]*7+7),i*7);

  // Closed mesh for occlusion and shadow, a little below the pearls.
  let vertices=0,cells=0;
  const solid=parts.filter(p=>p.hull);
  for(const p of solid) {vertices+=(p.nu+1)*(p.nv+1);cells+=p.nu*p.nv;}
  const V=new Float32Array(vertices*7),I=new Uint32Array(cells*6);
  const VU=new Uint8Array(V.buffer);
  let vi=0,ii=0;
  for(const p of solid) {
    const {nu,nv,grid,cut,core,group}=p,start=vi;
    for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++) {
      const P=grid[j*(nu+1)+i],c=core(i/nu,j/nv),d=sub(c,P),k=(p.exact?.0068:.0032)/(hypot(...d)||1);
      V.set([P[0]+d[0]*k,P[1]+d[1]*k,P[2]+d[2]*k,group],vi*7);
      VU[vi*28+26]=unorm(mix(p.from,p.to,.31+.38*clamp((P[1]-tall[0])/tall[1])));
      vi++;
    }
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++) {
      if(cut?.((i+.5)/nu,(j+.5)/nv)) continue;
      const a=start+j*(nu+1)+i;
      I.set([a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1],ii);ii+=6;
    }
  }
  const table=new Float32Array(groups.length*12);
  groups.forEach((g,i)=>table.set(g,i*12));
  return {data:out,stride,packed:true,parts:parts.length,
    texture:{field:table,width:3,height:groups.length},
    mesh:{vertices:V,indices:I.slice(0,ii)}};
}
