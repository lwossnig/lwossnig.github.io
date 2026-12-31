// The way between a figure and an interlude. The figure falls as sand and
// lands on visible points of the scene. Later sand rises from such points
// and becomes the first piece of the next figure. The graphics card moves
// the pearls (GLSL below). The worker plans the common values here with a
// small sample of the same pearls.
import {hash,clamp} from './math.js';
const {min,max,abs,floor,sin,sqrt}=Math;
const W=128,H=80;
const falls=[1,-1,-1,1,-1,1],rises=[1,-1,1,-1,-1,1],sweeps=[.44,.32,.41,.47,.39,.46];

// Travel times for light scattered by the first grains to hit each patch.
// Two distance sweeps fill the gullies between impacts.
function illuminate(times) {
  for(const sign of [1,-1]) {
    for(let j=0;j<H;j++) for(let i=0;i<W;i++) {
      const x=sign===1?i:W-1-i,y=sign===1?j:H-1-j,k=y*W+x;
      if(i) times[k]=min(times[k],times[k-sign]+.009);
      if(j) times[k]=min(times[k],times[k-W*sign]+.016);
    }
  }
  return Uint8Array.from(times,v=>max(0,min(222,Math.round(v*255))));
}
const cell=(x,y)=>min(W-1,max(0,floor((1+x)*.5*W)))+W*max(0,min(H-1,floor((1+y)*.5*H)));
const folds=(x,y)=>{
  const fold=sin(x*5.2+2.9*y)+.47*sin(8.4*y-4.3*x);
  return [fold,sin(7.32*y-1.92*x+.62*fold)];
};
export function plan(side,points,sites,block,aspect) {
  const n=points.length/2,{result,width,rows}=sites,hit=new Float32Array(W*H).fill(1);
  if(side==='fall') {
    const wind=falls[block],edges=new Float32Array(n);
    for(let i=0;i<n;i++) {
      const x=points[2*i],y=points[2*i+1],h=clamp(.5+.42*y),side=clamp(.5+.5*x*wind),[fold,ribbon]=folds(x,y);
      edges[i]=[.66*(1-h)+.34*(1-side),.19*h+.81*side,.62*(1-h)+.38*side,.68*h+.45*abs(x),
        .35*h+.65*side+.104*ribbon,.5*(1-h)+.5*side][block]+.05*fold;
    }
    // The first pearls leave at once, whatever the size of the figure.
    const first=Float32Array.from(edges).sort()[floor(n*.02)];
    for(let i=0;i<n;i++) {
      const x=points[2*i],y=points[2*i+1],h=clamp(.5+.42*y),[fold,ribbon]=folds(x,y);
      const at=.001+.419*clamp(1.28*(edges[i]-first))+.034*hash(i,3);
      const xx=x*.912+wind*(.116+.352*h+.129*ribbon)/aspect;
      const col=floor(clamp((xx+1)*.5)*(width-1)),deep=clamp(.267+.52*h+.098*fold+.258*(hash(i,122)-.5));
      let k=(col*rows+floor(deep*(rows-1)))*2;
      while(k>col*rows*2 && result[k+1]>y-.063) k-=2;
      const dx=result[k]-x,dy=min(y-.034,result[k+1])-y;
      const toe=at+min(.878-at,.153+.208*min(1.74,sqrt((dx*aspect)**2+dy*dy))+.02);
      const c=cell(x+dx,y+dy);
      hit[c]=min(hit[c],toe);
    }
    return {value:first,impact:illuminate(hit)};
  }
  const wind=rises[block],offset=hash(100,block);
  let latest=0;
  for(let i=0;i<n;i++) {
    // The sample is an even subset of all ranks.
    const a=(i*.6180339887498949)%1,r=hash(i,3),x=(a*5+offset)%1,lane=sin(37.7*a+offset*6.28);
    const col=floor(clamp(.017+.964*x+.009*(r-.5))*(width-1));
    const z=clamp(.19+.54*(.5+.5*sin(33.17*a+2.6*lane))+.15*lane+.12*(hash(i,19)-.5));
    const k=(col*rows+floor(z*(rows-1)))*2,sx=result[k],sy=result[k+1];
    const dx=points[2*i]-sx,dy=points[2*i+1]-sy,crest=sin(4.3*sx+2.9*sy+.76*lane);
    const front=block===4?abs(sx-.31):.5+.41*wind*sx+.13*sy;
    const at=.036+.338*clamp(front+.082*crest+.056*lane)+.049*r;
    latest=max(latest,at+min(.992-at,.372+.142*sqrt(aspect*aspect*dx*dx+dy*dy)+.051*hash(i,23)));
    const c=cell(sx,sy);
    hit[c]=min(hit[c],1-at-.21);
  }
  // The last pearl arrives when the next figure begins to grow.
  return {value:latest/.985,offset,impact:illuminate(hit)};
}

const list=a=>`float[6](${a.map(x=>x.toFixed(2)).join(',')})`;
export const flights=/* glsl */ `
uniform highp sampler2D sites;
uniform int block;
uniform float value,shift;
float unit(float x) {return clamp(x,0.,1.);}
vec2 siteAt(int col,int row) {return texelFetch(sites,ivec2(row,col),0).xy;}
float ease(float t) {return t*t*(3.-2.*t);}
// A point between the known points, as long as they lie on one surface.
vec2 between(float col,float row) {
  int i=int(col),j=int(row);
  vec2 a=siteAt(i,j),b=siteAt(i,min(63,j+1))-a,c=siteAt(min(383,i+1),j)-a;
  return a+fract(row)*b*step(abs(b.y),.10)+fract(col)*c*step(abs(c.y),.06);
}
// Part of its way that a pearl has made.
float flown=0.;

// A low scarp, a raking gust, silk swept off a corner, a subsidence, a
// breaking wave and a slow slide.
vec2 falling(vec2 s,float seed,vec3 r,float u,out float seen) {
  float wind=${list(falls)}[block];
  float h=unit(.5+.42*s.y),side=unit(.5+.5*s.x*wind);
  float fold=sin(s.x*5.2+2.9*s.y)+.47*sin(8.4*s.y-4.3*s.x);
  float ribbon=sin(7.32*s.y-1.92*s.x+.62*fold);
  float edge=float[6](.66*(1.-h)+.34*(1.-side),.19*h+.81*side,.62*(1.-h)+.38*side,.68*h+.45*abs(s.x),
    .35*h+.65*side+.104*ribbon,.5*(1.-h)+.5*side)[block]+.05*fold;
  float at=.001+.419*unit(1.28*(edge-value))+.034*seed;
  float drift=(.116+.352*h+.129*ribbon+.035*(r.x-.5))/aspect;
  float col=unit((s.x*.912+wind*drift+1.)*.5)*382.99;
  float row=unit(.267+.52*h+.098*fold+.258*(r.y-.5))*62.99;
  // A grain can land on the near slope, never climb out through it.
  if(siteAt(int(col),int(row)).y>s.y-.063) {
    int lo=0,hi=int(row);
    for(int i=0;i<6;i++) {
      int m=(lo+hi+1)/2;
      if(siteAt(int(col),m).y<=s.y-.063) lo=m; else hi=m-1;
    }
    row=max(0.,float(lo)-r.z);
  }
  vec2 q=between(col,row)+(r.yz-.5)*.004;
  vec2 d=vec2(q.x-s.x,min(s.y-.034,q.y)-s.y);
  float span=min(.878-at,.153+.208*min(1.74,length(d*vec2(aspect,1.)))+.039*r.x);
  float t=unit((u-at)/span),k=ease(t),arc=4.*k*(1.-k);
  flown=k;
  float curl=sin(4.32*t+fold);
  float stream=(.041+.119*h)*wind/aspect*(1.17*curl+.94*ribbon);
  // At contact a few grains ricochet high. The rest skim the lee slope,
  // lose horizontal speed and bury themselves at the sample.
  float age=max(0.,u-at-span),hop=unit(age/(.038+.041*seed));
  float slide=1.-ease(unit(age/.115)),slip=slide*(.022+.068*seed)*k;
  float rebound=4.*hop*(1.-hop)*(.008+.082*seed*seed*seed*seed*seed);
  float buried=min(.997,at+span+.052+.114*r.x);
  seen=1.-smoothstep(buried-.035,buried,u);
  return s+vec2(d.x*k+arc*stream-wind*slip/aspect,
    d.y*k*(.63+.37*k)+arc*(.013+.115*ribbon*step(0.,ribbon)+.057*curl)+rebound+.24*slip);
}

// Coherent patches leave a crest. Neighbours in the figure start as
// neighbours. The gust carries the patch past the first piece before the
// eddy settles.
vec2 rising(vec2 s,float rank,float seed,vec3 r,float time,out float seen) {
  float wind=${list(rises)}[block],sweep=${list(sweeps)}[block],u=time*value;
  float x=fract(rank*5.+shift),lane=sin(37.7*rank+shift*6.28);
  float col=unit(.017+.964*x+.009*(seed-.5))*382.99;
  float h=.5+.5*sin(33.17*rank+2.6*lane);
  float row=unit(.19+.54*h+.15*lane+.12*(r.x-.5))*62.99;
  vec2 a=between(col,row)+(r.yz-.5)*.004,d=s-a;
  float crest=sin(4.3*a.x+2.9*a.y+.76*lane),furrow=sin(9.83*a.x+4.6*a.y+1.3*crest);
  float front=block==4?abs(a.x-.31):.5+.41*wind*a.x+.13*a.y;
  float at=.036+.338*unit(front+.082*crest+.056*lane)+.049*seed;
  float span=min(.992-at,.372+.142*length(d*vec2(aspect,1.))+.051*r.y);
  float t=unit((u-at)/span),k=ease(t),arc=4.*k*(1.-k);
  flown=k;
  float bow=wind*sweep*(.78+.42*crest+.24*lane)/aspect;
  float lift=(.19+.206*lane+.22*h+.05*furrow)*(1.-.6*max(0.,a.y));
  float phase=4.63*t+crest+.423*lane,fold=sin(phase+1.14*furrow);
  float peel=max(.005,at-.027-.038*seed);
  seen=smoothstep(peel,peel+.03,u);
  return a+k*d+arc*vec2(bow*(1.21-.97*k+.262*fold),
    lift*(1.32-.79*t)+.077*fold+.036*sin(phase*2.11));
}
`;
