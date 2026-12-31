import {TAU,hash,clamp} from './math.js';
import {toolbox,mould,smooth,mix,add,unit,seam,TURN,SWING,LIMB} from './kit.js';
import {bust} from './robot.js';
import {ARMS,LINKS,UPPER,FORE,TOOL,FLOOR,CEILING} from './rig.js';
const {sin,cos,abs,min,max,hypot,floor,PI}=Math;

// The workshop where an android is made: a turntable, two circular rails,
// six arms, a ring of lamps and the ribs of a round hall. Kinds: 0 android,
// 1 hall, 2 arms, 3 turntable.
const up=[0,1,0],down=[0,-1,0];

function arms(tools) {
  const {group,lathe,tube,line,curve,ring,ball,circle,piston,put}=tools;
  for(let k=0;k<ARMS;k++) {
    const hangs=!(k&1),limb=j=>group([0,0,0],up,LIMB,0,k*LINKS+j);
    const wheels=limb(0),base=limb(1),upper=limb(2),fore=limb(3),tool=limb(4);
    const bolts=(o,axis,R,n,r,g,tone=1)=>circle(o,axis,R,n,c=>ball(c,r,{tone,gloss:1,nu:6,nv:4,weight:1.6,hull:false,group:g}));
    // Carriage on the rail: a body between two pairs of wheels.
    put({nu:40,nv:14,weight:1.1,tone:.52,gloss:.7,group:wheels,along:0,
      f(u,v) {
        const a=u*TAU,q=(x,p)=>Math.sign(x)*abs(x)**p,y=v*2-1,e=max(0,1-abs(y)**8)**.25;
        return [.125*q(cos(a),.35)*e,-.115+.050*y,.205*q(sin(a),.35)*e];
      },
      core:()=>[0,-.115,0],paint:(u,v)=>1-.55*max(seam(v-.5,.03),seam((u*8)%1-.5,.03))});
    for(const x of [-.105,.105]) for(const z of [-.15,.15])
      lathe([x,-.185,z],[1,0,0],[[0,-.020],[.030,-.020],[.036,-.014],[.036,.014],[.030,.020],[.012,.020],[0,.026]],{tone:.84,gloss:1,group:wheels,weight:1.4});
    // Slewing ring and shoulder
    lathe([0,-.075,0],up,[[.060,0],[.128,0],[.134,.008],[.134,.026],[.120,.032],[.098,.034],[.098,.050],[.060,.052]],
      {tone:.80,gloss:.9,teeth:44,root:.128,depth:.007,group:base,weight:1.5});
    bolts([0,-.040,0],up,.112,16,.0052,base);
    for(const z of [-.070,.070]) put({nu:26,nv:20,weight:1.3,tone:.72,gloss:.85,group:base,along:0,
      f(u,v) {
        // Two cheeks hold the axle of the upper arm.
        const a=mix(-PI*.62,PI*1.62,u),r=.078*(1-v*.96),x=cos(a)*r,y=sin(a)*r;
        return [x,min(y,.078),z+.010*Math.sign(z)*(1-v**6)];
      },
      core:()=>[0,0,0],paint:(u,v)=>1-.6*seam(v-.32,.05)});
    lathe([0,0,-.092],[0,0,1],[[0,0],[.036,0],[.044,.008],[.044,.022],[.030,.026],[.030,.158],[.044,.162],[.044,.176],[.036,.184],[0,.184]],
      {tone:.90,gloss:1,group:base,weight:1.5,paint:u=>1-.5*seam((u*6)%1-.5,.08)});
    // Upper arm: two rails, cross braces and a drive in between.
    for(const z of [-.046,.046]) {
      tube(line([0,.02,z],[0,UPPER-.02,z*.72]),(v,a)=>.0215*(1+.30*cos(a)**2)*(1-.18*v),{tone:.88,gloss:.9,group:upper,nv:40,nu:14,weight:1.5,slide:.06,
        paint:(u,v)=>1-.6*max(seam((v*18)%1-.5,.035),seam((u*2)%1-.5,.06))});
    }
    for(let i=0;i<9;i++) {
      const y=mix(.10,UPPER-.10,i/8),z=.046*(1-.28*y/UPPER);
      tube(line([0,y-.045,-z],[0,y+.045,z]),.0080,{tone:.60,gloss:.7,group:upper,nv:8,weight:1.2});
      tube(line([0,y+.045,-z],[0,y-.045,z]),.0080,{tone:.60,gloss:.7,group:upper,nv:8,weight:1.2});
    }
    piston([.052,.06,0],[.040,UPPER*.62,0],.0185,{group:upper,weight:1.6,from:.2,to:.4});
    lathe([-.034,.12,0],up,[[0,0],[.028,0],[.032,.006],[.032,.150],[.026,.160],[.026,.172],[.012,.176],[.012,.30],[0,.30]],{tone:.46,gloss:.7,group:upper,weight:1.4,nv:24,
      paint:(u,v)=>1-.6*seam((v*16)%1-.5,.10)*smooth(.55,.5,v)});
    for(let i=0;i<3;i++) tube(curve([-.030,.03,.02*(i-1)],[-.075,.30+.05*i,.018*(i-1)],[-.066,.70,.024*(i-1)],[-.020,UPPER-.05,.018*(i-1)]),.0072,
      {tone:.34+.12*i,gloss:.6,group:upper,nv:40,nu:8,weight:1.5,slide:.09,paint:(u,v)=>1-.45*seam((v*40)%1-.5,.14)});
    // Elbow
    lathe([0,0,-.066],[0,0,1],[[0,0],[.048,0],[.058,.010],[.058,.030],[.044,.036],[.044,.096],[.058,.102],[.058,.122],[.048,.132],[0,.132]],
      {tone:.86,gloss:1,group:fore,weight:1.6,teeth:36,root:.054,depth:.005});
    bolts([0,0,.068],[0,0,1],.040,8,.0045,fore);
    // Forearm: a slim cone with engraved rings and windows.
    lathe([0,.03,0],up,[[.040,0],[.046,.012],[.046,.050],[.036,.062],[.034,.36],[.040,.370],[.040,.392],[.030,.402],[.026,.86],[.034,.870],[.034,.910],[.024,.920],[.022,FORE-.06]],
      {tone:.90,gloss:.95,group:fore,weight:1.5,nv:80,nu:32,slide:.05,
        cut:(u,v)=>v>.10 && v<.36 && abs((u*4)%1-.5)<.22 && abs((v*18)%1-.5)<.36,
        paint:(u,v)=>1-.6*seam((v*60)%1-.5,.10)*smooth(.42,.46,v)*smooth(.80,.76,v)});
    lathe([0,.05,0],up,[[.020,0],[.020,.36]],{tone:.40,gloss:.6,group:fore,weight:1.1,nv:24,paint:(u,v)=>1-.6*seam((v*20)%1-.5,.14)});
    piston([.058,.02,0],[.044,.42,0],.0125,{group:fore,weight:1.5,from:.2,to:.4});
    for(let i=0;i<2;i++) tube(curve([-.044,-.02,.03*(i-.5)],[-.070,.22,.03*(i-.5)],[-.046,.62,.02*(i-.5)],[-.028,FORE-.08,.02*(i-.5)]),.0062,
      {tone:.44,gloss:.6,group:fore,nv:36,nu:8,weight:1.4,slide:.09});
    // Wrist, three rings and the nozzle
    ball([0,0,0],.034,{tone:.70,gloss:1,group:tool,weight:1.6,nu:16,nv:10});
    lathe([0,.012,0],up,[[.020,0],[.044,.004],[.044,.020],[.030,.026],[.030,.040],[.040,.044],[.040,.060],[.024,.066],[.020,.100],[.028,.106],[.028,.124],[.014,.134],[.0060,TOOL-.034],[.0040,TOOL-.030],[0,TOOL-.030]],
      {tone:.98,gloss:1,group:tool,weight:2.2,nv:60,nu:28,paint:(u,v)=>1-.5*seam((u*12)%1-.5,.09)*smooth(.5,.45,v)});
    circle([0,.040,0],up,.050,3,(c,i)=>{
      tube(curve(c,add(c,[c[0]*.35,.05,c[2]*.35]),[c[0]*.22,TOOL-.055,c[2]*.22]),.0052,{tone:.80,gloss:.9,group:tool,nv:18,nu:7,weight:1.6});
    });
  }
}

function hall(tools) {
  const {group,lathe,tube,line,curve,ring,ball,circle,put}=tools;
  // Rails on the floor and below the ceiling, with a rack and sleepers.
  for(const [y,R,s] of [[FLOOR,1.42,1],[CEILING,1.22,-1]]) {
    for(const d of [-.105,.105]) ring([0,y+.004*s,0],up,R+d,.0135,{tone:.92,gloss:1,nv:200,nu:10,weight:1.3});
    lathe([0,y-.030*s,0],[0,s,0],[[R-.030,0],[R-.030,.020],[R+.012,.020],[R+.012,0]],{tone:.62,gloss:.8,teeth:150,root:R+.004,depth:.018,weight:1.0});
    for(let i=0;i<72;i++) {
      const a=TAU*i/72,c=cos(a),q=sin(a);
      tube(line([(R-.17)*c,y-.022*s,(R-.17)*q],[(R+.17)*c,y-.022*s,(R+.17)*q]),(v,b)=>.0125*(1+.4*cos(b)**2),{tone:.40,gloss:.5,nv:8,nu:8,weight:1});
    }
  }
  // Floor: engraved circles and radii, darker to the outside.
  const reach=4.6;
  put({nu:220,nv:90,weight:.34,tone:.34,gloss:.35,along:0,hull:true,
    f(u,v) {const r=mix(.80,reach,v**1.25),a=u*TAU;return [r*cos(a),FLOOR-.055,r*sin(a)];},
    core:()=>[0,-9,0],
    paint(u,v) {
      const r=mix(.80,reach,v**1.25),fine=seam((r*8)%1-.5,.030),big=seam((r*2)%1-.5,.012);
      const n=r<1.75?144:r<3?72:36,ray=seam(((u*n)%1-.5)*r/n*TAU,.0040),tick=seam(((u*360)%1-.5)*r/360*TAU,.0025)*smooth(.03,.02,abs(r-1.86));
      return (.30+2.3*max(.45*fine,big,.75*ray,tick))*smooth(reach,1.5,r);
    }});
  // Lamps: a double ring with 36 bright glasses.
  const L=[0,1.86,0];
  lathe(L,up,[[.60,0],[.60,.030],[.63,.045],[.76,.045],[.79,.030],[.79,0],[.775,-.012],[.615,-.012]],{tone:.66,gloss:.9,weight:1.2,nu:180,paint:(u,v)=>1-.5*seam((u*36)%1-.5,.03)});
  circle(add(L,[0,-.014,0]),up,.695,36,c=>ball(c,.026,{tone:1.25,gloss:1,nu:10,nv:7,weight:2.6}));
  for(const R of [.56,.83]) ring(add(L,[0,.01,0]),up,R,.0075,{tone:.85,gloss:1,nv:160,weight:1.4});
  for(let i=0;i<6;i++) {
    const a=TAU*(i+.5)/6,c=cos(a),q=sin(a);
    tube(line([.695*c,1.90,.695*q],[.98*c,3.1,.98*q]),.0085,{tone:.60,gloss:.8,nv:16,weight:1.2});
    tube(curve([.72*c,1.90,.72*q],[.84*c,2.25,.84*q],[1.3*c,2.5,1.3*q],[1.6*c,3.1,1.6*q]),.0105,{tone:.36,gloss:.6,nv:30,weight:1.2,slide:.09});
  }
  // Ribs of the hall. They rise from the floor and meet above the lamps.
  for(let i=0;i<28;i++) {
    const a=TAU*(i+.5)/28,c=cos(a),q=sin(a),R=4.05;
    const path=t=>{const e=t*PI*.50,k=cos(e)**.55;return [R*k*c,FLOOR-.05+4.5*sin(e)**.9,R*k*q];};
    tube(path,(v,b)=>.050*(1+.55*cos(b)**2)*(1-.3*v),{tone:.78,gloss:.7,nv:64,nu:12,weight:.70,
      paint:(u,v)=>(1-.65*seam((v*26)%1-.5,.05))*(1-.4*seam((u*2)%1-.5,.10))});
    // Spars between the ribs
    for(const t of [.17,.34,.52]) {
      const p=path(t),b=TAU*(i+1.5)/28,r=hypot(p[0],p[2]);
      tube(line(p,[r*cos(b),p[1],r*sin(b)]),  .017,{tone:.60,gloss:.6,nv:10,nu:8,weight:.7});
    }
  }
  // Niches with a base for each unfinished android.
  for(const deg of NICHES) {
    const a=deg*PI/180,o=[NICHE*cos(a),FLOOR-.05,NICHE*sin(a)];
    lathe(o,up,[[0,.17],[.30,.17],[.34,.155],[.34,.120],[.30,.110],[.40,.040],[.44,.030],[.44,0]],{tone:.56,gloss:.7,weight:.9,nu:60,paint:(u,v)=>1-.5*seam((u*24)%1-.5,.06)});
    // A tall frame around the place
    for(const s of [-1,1]) tube(curve(add(o,[-s*.56*sin(a),0,s*.56*cos(a)]),add(o,[-s*.62*sin(a),1.3,s*.62*cos(a)]),add(o,[-s*.40*sin(a),2.45,s*.40*cos(a)]),add(o,[0,2.72,0])),.017,{tone:.62,gloss:.8,nv:46,weight:.9});
  }
}
// Unfinished androids stand behind the turntable. Seen from the front they
// are behind the subject, from left to right.
export const NICHE=3.05,NICHES=[200,224,248,292,316,340];

function table(tools) {
  const {group,lathe,tube,line,curve,ring,ball,circle,piston}=tools;
  const y=FLOOR;
  lathe([0,y-.055,0],up,[[.80,0],[.80,.020],[.74,.026],[.74,.052],[.66,.060],[.66,.082],[.60,.090],[.60,.112],[.36,.118],[.34,.140],[.16,.146],[.15,.20],[.10,.22]],
    {tone:.74,gloss:.9,weight:1.3,nu:200,nv:60,paint(u,v) {return (1-.55*seam((u*120)%1-.5,.10)*smooth(.30,.26,v))*(1-.5*seam((u*36)%1-.5,.05)*smooth(.42,.46,v)*smooth(.74,.70,v));}});
  lathe([0,y-.030,0],up,[[.72,0],[.772,0],[.772,.024],[.72,.024]],{tone:.86,gloss:1,teeth:120,root:.76,depth:.016,weight:1.4});
  circle([0,y+.060,0],up,.48,24,c=>ball(c,.011,{tone:1.05,gloss:1,nu:8,nv:5,weight:1.6,hull:false}));
  // Column and clamps below the spine
  lathe([0,y+.13,-.05],[0,1,-.10],[[.095,0],[.095,.02],[.066,.03],[.058,.12],[.074,.13],[.074,.16],[.050,.17],[.046,.30],[.060,.31],[.060,.335],[.040,.345]],{tone:.82,gloss:.95,weight:1.6,nv:44,nu:36});
  for(let i=0;i<6;i++) {
    const a=TAU*(i+.5)/6,c=cos(a),s=sin(a);
    piston([.40*c,y+.075,.40*s],[.205*c,-.735+.02*(i&1),.165*s-.03],.0165,{from:.2,to:.4,weight:1.6});
  }
  for(let i=0;i<10;i++) {
    const a=TAU*hash(i,71),b=a+.7*(hash(i,72)-.5);
    tube(curve([.58*cos(a),y+.06,.58*sin(a)],[.44*cos(a),y+.10+.09*hash(i,73),.44*sin(a)],[.17*cos(b),-.86,.15*sin(b)-.03],[.10*cos(b),-.70,.09*sin(b)-.05]),.0072+.005*hash(i,74),
      {tone:.36+.4*hash(i,75),gloss:.6,nv:40,nu:9,weight:1.7,slide:.09,paint:(u,v)=>1-.45*seam((v*30)%1-.5,.14)});
  }
}

export async function workshop(n) {
  const tools=toolbox();
  bust(tools);
  tools.as(1,{rings:true});hall(tools);
  tools.as(2,{from:0,to:.1});arms(tools);
  tools.as(3);table(tools);
  return mould(tools,n,{shares:[.60,.18,.165,.055]});
}
