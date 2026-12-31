import {TAU,hash,clamp} from './math.js';
import {toolbox,mould,smooth,mix,add,unit,seam,TURN,SWING,TICK,FLIP} from './kit.js';
const {sin,cos,abs,min,max,hypot,floor,PI,atan2,sqrt}=Math;

// A clockwork that carries planets. The teeth of all wheels mesh, an
// escapement gives the beat, and the hands are orbits. The wheels lie in
// planes of z, the front looks to +z.
const front=[0,0,1];
export async function clockwork(n) {
  const tools=toolbox({from:.3,to:.5,rings:true});
  const {parts,group,put,lathe,tube,line,curve,ring,ball,circle}=tools;
  const M=.0105;                            // size of a tooth
  // Order of building: from the back to the front.
  const when=z=>{const k=clamp((z+.46)/1.0);return {from:.04+.62*k,to:.22+.66*k};};

  function wheel({at:[x,y],z,teeth,turn,thick=.034,spokes=5,style=0,tone=.80,weight=1.5}) {
    const R=teeth*M/2,o=[x,y,z],P=when(z),h=thick/2,root=R-M*1.05,tip=R+M*.95;
    const rim=max(.030,R*.13),hub=max(.034,R*.17),g=turn;
    // Toothed rim
    lathe(o,front,[[root-rim,-h],[tip,-h],[tip,h],[root,h*1.05],[root-rim*.30,h*1.05],[root-rim*.36,h*.60],[root-rim*.72,h*.60],[root-rim*.80,h*1.05],[root-rim,h*1.05],[root-rim,-h]],
      {tone,gloss:.95,teeth,root:root+M*.2,depth:M*2,group:g,weight:weight*1.15,nv:20,nu:teeth*4,...P,slide:.02});
    // Web with spokes
    const inner=hub*.9,outer=root-rim*.96;
    const between=(u,r)=>{
      const swirl=style===1?.55*(r-inner)/(outer-inner):style===2?.35*sin(PI*(r-inner)/(outer-inner)):0;
      const q=abs(((u*spokes+swirl)%1+1)%1-.5)*TAU/spokes*r;
      const half=style===3?mix(.020,.034,(r-inner)/(outer-inner)):.0135+.10*M+.022*smooth(inner+.05,inner,r)+.018*smooth(outer-.04,outer,r);
      return q-half;
    };
    put({nu:spokes*36,nv:26,weight:weight*1.1,tone:tone*.92,gloss:.85,group:g,along:1,slide:.02,...P,
      f(u,v) {const r=mix(inner,outer,v),a=u*TAU,d=between(u,r);return [x+r*cos(a),y+r*sin(a),z+h*.72-.006*Math.exp(-((min(0,d)/.004)**2))];},
      core:(u,v)=>{const r=mix(inner,outer,v),a=u*TAU;return [x+r*cos(a),y+r*sin(a),z-1];},
      cut:(u,v)=>between(u,mix(inner,outer,v))>0,
      paint:(u,v)=>{const d=between(u,mix(inner,outer,v));return 1.1-.62*Math.exp(-((d/.0034)**2))-.25*seam(d+.0088,.0016);}});
    // Hub, screws and a jewel
    lathe(o,front,[[hub,-h],[hub,h*1.1],[hub*.86,h*1.35],[hub*.62,h*1.35],[hub*.56,h*1.05],[hub*.34,h*1.05],[hub*.32,h*2.2],[hub*.20,h*2.5],[0,h*2.6]],
      {tone:.95,gloss:1,group:g,weight:1.9,nv:24,nu:40,...P});
    circle([x,y,z+h*1.35],front,hub*.74,3,(c,i,a)=>screw(c,hub*.13,g,P,a));
  }
  function screw(o,r,g,P,a=0) {
    lathe(o,front,[[r,-.002],[r,.004],[r*.86,.0062],[0,.0066]],{tone:1.0,gloss:1,group:g,weight:2.2,nu:16,nv:8,hull:false,...P,
      paint(u,v) {const q=(1-max(0,v-.35)/.65)*r,x=q*cos(u*TAU+a);return v>.3 && abs(x)<r*.16?.15:1;}});
  }
  const arbor=(x,y,z0,z1,r=.013)=>lathe([x,y,z0],front,[[0,0],[r,0],[r,(z1-z0)*.30],[r*1.5,(z1-z0)*.32],[r*1.5,(z1-z0)*.42],[r,(z1-z0)*.44],[r,(z1-z0)-.02],[r*.5,(z1-z0)-.014],[r*.45,z1-z0],[0,z1-z0]],
    {tone:.92,gloss:1,weight:1.4,nv:22,...when((z0+z1)/2)});

  // ---- The train. Every pair meets at the sum of its radii ----
  const V=.16,spinOf=[];
  const A={at:[-.60,.36],z:-.17,teeth:108,rate:V,phase:.1};
  // Phase of a wheel so that its gap meets the tooth of its partner.
  const mesh=(a,teeth,dir,z,extra={})=>{
    const d=(a.teeth+teeth)*M/2,th=dir*PI/180,rate=-a.rate*a.teeth/teeth;
    const slot=((th-a.phase)*a.teeth/TAU);
    // Offset in teeth on the partner: opposite sense, half a tooth further.
    const phase=th+PI-(.5-slot)*TAU/teeth;
    return {at:[a.at[0]+d*cos(th),a.at[1]+d*sin(th)],z,teeth,rate,phase,...extra};
  };
  const coax=(a,teeth,z)=>({at:a.at,z,teeth,rate:a.rate,phase:a.phase+.3});
  const make=(w,o={})=>{
    w.group??=group([...w.at,w.z],front,TURN,w.rate,0,w.phase);
    wheel({at:w.at,z:w.z,teeth:w.teeth,turn:w.group,...o});
    return w;
  };
  make(A,{spokes:6,style:1,thick:.050,tone:.86});
  const B=make(mesh(A,48,-24,-.17),{spokes:4,tone:.95});
  const B2=make(coax(B,84,-.07),{spokes:5,style:2,tone:.78});
  const C=make(mesh(B2,40,50,-.07),{spokes:4,tone:.95});
  const C2=make(coax(C,68,.03),{spokes:5,tone:.84});
  const D=make(mesh(C2,36,-48,.03),{spokes:3,tone:.95});
  const D2=make(coax(D,78,.12),{spokes:6,style:1,tone:.80});
  const E=make(mesh(D2,30,-112,.12),{spokes:3,tone:.95});
  const F=make(mesh(A,64,238,-.17),{spokes:5,style:3,tone:.76});
  const F2=make(coax(F,90,-.06),{spokes:7,style:2,tone:.86});
  const G=make(mesh(F2,56,-18,-.06),{spokes:5,tone:.92});
  const G2=make(coax(G,76,.05),{spokes:5,style:1,tone:.76});
  const H=make(mesh(G2,42,-150,.05),{spokes:4,tone:.94});
  const I=make(mesh(A,40,118,-.17),{spokes:4,tone:.94});
  const I2=make(coax(I,58,-.07),{spokes:5,style:2,tone:.84});
  const J=make(mesh(B2,52,-96,-.07),{spokes:5,style:3,tone:.88});
  for(const [w,z] of [[A,.05],[B,.06],[C,.14],[D,.24],[E,.34],[F,.06],[G,.16],[H,.16],[I,.05],[J,.05]]) arbor(w.at[0],w.at[1],-.40,z);

  // ---- Escapement: wheel in steps, fork and balance ----
  const beat=PI*1.15,eg=group([...E.at,.235],front,TICK,beat,TAU/40),er=.215;
  {
    const [x,y]=E.at,o=[x,y,.235],P=when(.24),n=20;
    put({nu:n*24,nv:10,weight:2.6,tone:1,gloss:1,group:eg,...P,
      f(u,v) {
        // Raked teeth, sharp on one side.
        const q=(u*n)%1,edge=er*(1-.24*smooth(0,.92,q)**1.6-.24*smooth(.92,1,q)*0),r=mix(er*.66,edge,v),a=(u+.018*v*q)*TAU;
        return [x+r*cos(a),y+r*sin(a),.235+.010];
      },
      core:(u,v)=>[x+er*v*cos(u*TAU),y+er*v*sin(u*TAU),-1],paint:(u,v)=>1-.5*seam(v-.12,.06)});
    lathe(o,front,[[er*.70,-.008],[er*.70,.012],[er*.60,.012],[er*.60,-.008]],{tone:.95,gloss:1,group:eg,weight:2,...P});
    for(let k=0;k<4;k++) {
      const a=TAU*k/4;
      tube(line([x,y,.242],[x+er*.64*cos(a),y+er*.64*sin(a),.242]),(v,b)=>.0105*(1-.35*v)*(1-.45*abs(sin(b))),{tone:.92,gloss:1,group:eg,nv:14,weight:2,...P});
    }
    lathe(o,front,[[.040,-.012],[.040,.016],[.030,.022],[.012,.022],[.010,.046],[0,.050]],{tone:1,gloss:1,group:eg,weight:2.2,...P});
  }
  const dirB=-128*PI/180,K=[E.at[0]+.52*cos(dirB),E.at[1]+.52*sin(dirB)],pk=[E.at[0]+.265*cos(dirB),E.at[1]+.265*sin(dirB)];
  {
    // Fork: two pallets on the wheel side, a slot on the balance side.
    const g=group([...pk,.25],front,FLIP,beat,.115),P=when(.27),side=[-sin(dirB),cos(dirB)];
    const at=(a,b,z=.255)=>[pk[0]+cos(dirB)*a+side[0]*b,pk[1]+sin(dirB)*a+side[1]*b,z];
    for(const s of [1,-1]) {
      tube(curve(at(0,0),at(-.020,s*.085),at(-.075,s*.128)),(v,b)=>.0155*(1-.25*v)*(1-.35*abs(sin(b))),{tone:.90,gloss:1,group:g,nv:20,nu:12,weight:2.2,...P});
      tube(line(at(-.066,s*.122),at(-.106,s*.112)),.0085,{tone:1.15,gloss:1,group:g,nv:8,nu:8,weight:2.6,...P});
      tube(curve(at(.115,0),at(.140,s*.020),at(.172,s*.017)),.0065,{tone:.95,gloss:1,group:g,nv:12,nu:8,weight:2.4,...P});
    }
    tube(line(at(0,0),at(.120,0)),(v,b)=>.0125*(1-.3*v)*(1-.35*abs(sin(b))),{tone:.92,gloss:1,group:g,nv:14,weight:2.2,...P});
    lathe(at(0,0,.235),front,[[.030,0],[.030,.028],[.022,.034],[.010,.034],[.008,.060],[0,.062]],{tone:1,gloss:1,group:g,weight:2.2,...P});
  }
  {
    const z=.345,P=when(.36),bal=group([...K,z],front,SWING,beat,1.35),R=.345,o=[...K,z];
    lathe(o,front,[[R-.030,-.020],[R,-.020],[R+.006,-.012],[R+.006,.012],[R,.020],[R-.030,.020],[R-.034,.012],[R-.034,-.012],[R-.030,-.020]],{tone:.98,gloss:1,group:bal,weight:2.2,nu:220,nv:26,...P,
      paint:u=>1-.5*seam((u*60)%1-.5,.08)});
    for(let k=0;k<3;k++) {
      const a=TAU*k/3+.3;
      tube(line([K[0],K[1],z],[K[0]+(R-.03)*cos(a),K[1]+(R-.03)*sin(a),z]),(v,b)=>.0150*(1-.25*v)*(1-.4*abs(sin(b))),{tone:.92,gloss:1,group:bal,nv:20,weight:2.1,...P});
    }
    circle(o,front,R+.010,24,(c,i)=>lathe(c,[c[0]-K[0],c[1]-K[1],0],[[.0095,-.004],[.0095,.012],[.0070,.015],[0,.015]],{tone:i%3?.86:1.1,gloss:1,group:bal,weight:2.4,nu:10,nv:6,hull:false,...P}));
    lathe([K[0],K[1],z-.03],front,[[.036,0],[.036,.052],[.026,.060],[.014,.060],[.012,.10],[0,.104]],{tone:1,gloss:1,group:bal,weight:2,...P});
    // Hairspring: the inner turns follow the balance, the outer end is fixed.
    const turns=9,pieces=36;
    for(let k=0;k<pieces;k++) {
      const s0=k/pieces,g=group([...K,z],front,SWING,beat,1.35*(1-(s0+.5/pieces))**1.2);
      tube(t=>{const s=s0+t/pieces,a=TAU*turns*s,r=mix(.045,.225,s);return [K[0]+r*cos(a),K[1]+r*sin(a),z+.034];},.0036,{tone:1.05,gloss:1,group:g,nv:14,nu:6,weight:3,hull:false,...P});
    }
  }

  // ---- Plates, bridges and jewels ----
  const holes=[A,B,C,D,F,G,H,I,J].map(w=>w.at);
  const grain=(x,y)=>{
    // Round graining, the finish of fine movements.
    const s=.074,row=floor(y/s*1.16),c=(x/s+(row&1)*.5),i=floor(c),q=hypot(c-i-.5,(y/s*1.16-row-.5)*.9);
    return .72+.34*cos(q*26)*smooth(.62,.2,q);
  };
  put({nu:420,nv:120,weight:.62,tone:.46,gloss:.55,along:0,...when(-.42),
    f(u,v) {const r=mix(.05,1.40,v),a=u*TAU;return [r*cos(a),r*sin(a),-.36];},
    core:()=>[0,0,-9],
    cut(u,v) {
      const r=mix(.05,1.40,v),a=u*TAU,q=((u*7+.2)%1),w=min(q,1-q)*TAU/7*r;
      const x=r*cos(a),y=r*sin(a);
      if(holes.some(h=>hypot(x-h[0],y-h[1])<.085)) return false;
      return r>.62 && r<1.20 && w>.075+.10*smooth(.10,0,min(r-.62,1.20-r));
    },
    paint(u,v) {
      const r=mix(.05,1.40,v),a=u*TAU,x=r*cos(a),y=r*sin(a);
      let k=grain(x,y);
      for(const h of holes) {const d=hypot(x-h[0],y-h[1]);k*=1-.7*max(seam(d-.034,.006),.5*seam(d-.060,.004));}
      return k*(1-.6*seam(r-1.33,.006))*(1-.5*seam(r-1.25,.004));
    }});
  holes.forEach((h,i)=>{
    // A jewel in a gold setting becomes a bright and a dark ring here.
    lathe([h[0],h[1],-.358],front,[[.052,0],[.052,.008],[.040,.013],[.034,.008],[.030,.008],[.026,.016],[.014,.012],[.012,.004]],{tone:1.05,gloss:1,weight:2,nv:20,nu:34,...when(-.36)});
    for(let k=0;k<3;k++) {const a=TAU*k/3+i;screw([h[0]+.068*cos(a),h[1]+.068*sin(a),-.356],.0105,0,when(-.35),a);}
  });
  // Bridges over the train
  function bridge(points,z,width,tone=.84) {
    const P=when(z),path=curve(...points.map(p=>[p[0],p[1],z]));
    tube(path,(v,b)=>{
      let w=width*(.80+.20*cos(4*PI*v)),c=cos(b),s=sin(b);
      const box=1/max(abs(c)/w,abs(s)/.017)**1;
      return box;
    },{tone,gloss:.9,nv:60,nu:44,weight:1.25,ref:front,...P,slide:.03,
      paint:(u,v)=>(1-.55*seam(abs(((u+.25)%1)-.5)-.17,.012))*(.80+.28*(((v*44)%1)<.5?1:0))});
    points.forEach((p,i)=>{
      lathe([p[0],p[1],z-.022],front,[[width*1.25,0],[width*1.25,.040],[width*1.12,.046],[.030,.046],[.026,.040],[.014,.044],[.010,.036]],{tone:tone*1.08,gloss:1,weight:1.6,nu:44,nv:18,...P});
      for(let k=0;k<2;k++) {const a=1.1+i+PI*k;screw([p[0]+width*.86*cos(a),p[1]+width*.86*sin(a),z+.024],.0125,0,P,a);}
    });
  }
  bridge([[-1.10,.92],I.at,A.at,[-.30,-.02]],.105,.052);
  bridge([[1.18,.62],D.at,C.at],.235,.046,.90);
  bridge([[-1.16,-.62],H.at,G.at,J.at],.125,.050,.80);
  bridge([[1.12,-.86],[K[0]+.16,K[1]-.05],K],.435,.040,.95);

  // ---- Rings of the frame ----
  const slow=group([0,0,0],front,TURN,-.030);
  lathe([0,0,-.34],front,[[1.42,0],[1.62,0],[1.625,.010],[1.625,.040],[1.60,.046],[1.50,.046],[1.49,.036],[1.455,.036],[1.445,.046],[1.42,.046],[1.42,0]],
    {tone:.72,gloss:.9,group:slow,weight:1.15,nu:900,nv:44,...when(-.30),
      paint(u,v) {
        const d=u*360,near=q=>abs(((d/q)%1+1)%1-.5)>.5-.045*1.5/q*2;
        const long=near(30)?1:near(10)?.8:near(5)?.62:0,zone=smooth(.40,.42,v)*smooth(.62,.60,v);
        return 1-.80*zone*max(long,seam((d%1)-.5,.12)*smooth(.52,.50,v));
      }});
  lathe([0,0,-.335],front,[[1.63,0],[1.70,0],[1.70,.030],[1.63,.030]],{tone:.88,gloss:1,group:slow,teeth:320,root:1.68,depth:.020,weight:1.2,...when(-.28)});
  for(let k=0;k<3;k++) {
    // Small pinions drive the ring.
    const th=(28+122*k)*PI/180,R=1.70-.010+.135,p=[R*cos(th),R*sin(th)];
    wheel({at:p,z:-.32,teeth:26,turn:group([...p,-.32],front,TURN,.030*320*.0167/(26*M),0,k),spokes:3,tone:.95});
    arbor(p[0],p[1],-.42,-.20);
  }
  // Two hoops around the machine turn about different axes.
  const hoops=[[1.84,[.25,1,0],.115,.4],[1.98,[1,.18,0],-.085,1.2]];
  for(const [R,axis,rate,phase] of hoops) {
    const g=group([0,0,0],axis,TURN,rate,0,phase);
    tube(t=>[R*cos(t*TAU),R*sin(t*TAU),0],(v,b)=>.0165*(1+.75*abs(cos(b))**3),{tone:.86,gloss:1,group:g,nv:260,nu:14,weight:1.4,ref:front,...when(.42),
      paint:(u,v)=>1-.65*seam((v*180)%1-.5,.10)*(abs(((u+.25)%1)-.5)<.2?1:0)});
    for(let k=0;k<4;k++) {const a=TAU*k/4;ball([R*cos(a),R*sin(a),0],.034,{tone:1,gloss:1,group:g,nu:18,nv:12,weight:1.8,...when(.45)});}
  }

  // ---- Orbits: each hand carries a planet and a counterweight ----
  const Z=.56,P=when(.56);
  lathe([0,0,.05],front,[[.030,0],[.030,.40],[.044,.41],[.044,.44],[.030,.45],[.030,.52]],{tone:.90,gloss:1,weight:1.5,nv:26,...P});
  ball([0,0,Z+.10],.095,{tone:1.06,gloss:1,nu:60,nv:40,weight:2,...P,paint:(u,v)=>1-.45*seam((v*12)%1-.5,.09)});
  const bodies=[[.40,.030,.34,.3,0],[.62,.044,-.26,2.1,1],[.86,.052,.205,4.0,2],[1.12,.088,-.150,5.3,3],[1.40,.070,.110,1.1,4]];
  for(const [R,r,rate,phase,k] of bodies) {
    const z=Z+.052-.030*k,g=group([0,0,z],front,TURN,rate,0,phase);
    lathe([0,0,z-.010],front,[[.040,0],[.074+.004*k,0],[.074+.004*k,.018],[.040,.018]],{tone:.92,gloss:1,group:g,weight:2,...P,paint:u=>1-.5*seam((u*16)%1-.5,.08)});
    tube(line([.06,0,z],[R-r*.9,0,z]),(v,b)=>.0135*(1-.45*v)*(1-.45*abs(sin(b))),{tone:.90,gloss:1,group:g,nv:40,nu:12,weight:2,...P,slide:.06,paint:(u,v)=>1-.6*seam((v*20)%1-.5,.07)});
    tube(line([-.06,0,z],[-.17-.02*k,0,z]),.0085,{tone:.86,gloss:1,group:g,nv:10,weight:2,...P});
    lathe([-.17-.02*k,0,z-.014],front,[[.030,0],[.034,.006],[.034,.022],[.030,.028],[0,.028]],{tone:.96,gloss:1,group:g,weight:2,nu:24,...P});
    // Globes with parallels and an engraved relief
    ball([R,0,z],r,{nu:60,nv:40,tone:[.86,.74,.92,.80,.70][k],gloss:.9,group:g,weight:2.2,...P,
      paint(u,v) {
        const la=(v-.5)*PI,lo=u*TAU;
        return k===3?.78+.30*sin(23*la+.9*sin(3*lo)):.70+.40*sin(5*lo+3*sin(4*la))*sin(6*la+2*sin(3*lo))-.25*seam((u*12)%1-.5,.05);
      }});
    lathe([R,0,z],front,[[r*1.16,-.003],[r*1.24,-.003],[r*1.24,.003],[r*1.16,.003]],{tone:.95,gloss:1,group:g,weight:2,nu:50,...P});
    if(k===3 || k===4) {
      const tilt=unit([.30,.25,1]);
      for(const q of k===3?[1.50,1.66,1.80,1.94]:[1.5]) ring([R,0,z],tilt,r*q,.0036,{tone:.98,gloss:1,group:g,nv:80,nu:6,weight:2.4,...P});
    }
    // Moons on their own small hands
    for(let m=0;m<[0,1,1,2,1][k];m++) {
      const mg=group([R,0,z],front,TURN,0,0,0);
      const a=2.4*m+k,q=r*1.5+.028*(m+1);
      tube(line([R+r*cos(a),r*sin(a),z],[R+q*cos(a),q*sin(a),z]),.0034,{tone:.95,gloss:1,group:g,nv:8,nu:6,weight:2.4,hull:false,...P});
      ball([R+q*cos(a),q*sin(a),z],.0145,{tone:1.05,gloss:1,group:g,nu:14,nv:9,weight:2.4,...P});
    }
  }
  return mould(tools,n,{space:[-2.05,-2.05,-2.05,4.1],tall:[-1.7,3.4]});
}
