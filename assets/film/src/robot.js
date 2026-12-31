import {TAU,hash,clamp} from './math.js';
import {toolbox,mould,smooth,mix,add,sub,dot,cross,unit,mixed,seam,keys,TURN,SWING,SLIDE} from './kit.js';
const {sin,cos,abs,min,max,sqrt,hypot,floor,PI,asin,atan2,sign,exp}=Math;

// An android bust, computed from parametric parts. Units: the head is 0.8
// high, y points up, the face to +z.
export function bust(tools) {
  const {parts,group,put,lathe,tube,line,curve,ring,ball,circle,piston}=tools;
  // ---- Head ----
  const Hc=[0,1.02,0];
  const ell=(p,c,r)=>{
    const x=(p[0]-c[0])/r[0],y=(p[1]-c[1])/r[1],z=(p[2]-c[2])/r[2];
    return (hypot(x,y,z)-1)*min(r[0],r[1],r[2]);
  };
  const blend=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25;};
  const skull=p=>{
    const q=[abs(p[0]),p[1],p[2]];
    let d=ell(q,[0,.075,-.055],[.268,.290,.335]);
    d=blend(d,ell(q,[0,-.085,.115],[.190,.270,.185]),.11);
    d=blend(d,ell(q,[.055,-.255,.085],[.108,.125,.155]),.09);
    d=blend(d,ell(q,[0,-.335,.185],[.062,.052,.062]),.09);
    d=blend(d,ell(q,[.118,-.030,.170],[.075,.070,.075]),.07);
    // Flat planes give the head its cut: temples, cheeks and the brow.
    const plane=(n,k)=>dot(q,unit(n))-k;
    const cut=(a,b,s)=>-blend(-a,-b,s);
    d=cut(d,plane([1,.05,.10],.243),.05);
    d=cut(d,plane([.83,-.24,.60],.262),.05);
    return d;
  };
  const HX=360,HY=180,radius=new Float32Array((HX+1)*(HY+1));
  for(let j=0;j<=HY;j++) for(let i=0;i<=HX;i++) {
    const az=(i/HX*2-1)*PI,el=(j/HY-.5)*PI,c=cos(el);
    const d=[c*sin(az),sin(el),c*cos(az)];
    let a=.05,b=.6;
    for(let k=0;k<18;k++) {const m=(a+b)/2;if(skull([d[0]*m,d[1]*m,d[2]*m])<0) a=m;else b=m;}
    radius[j*(HX+1)+i]=a;
  }
  const reach=(az,el)=>{
    const x=clamp((az/PI+1)/2)*HX,y=clamp(el/PI+.5)*HY,i=min(HX-1,floor(x)),j=min(HY-1,floor(y)),k=j*(HX+1)+i,s=x-i,t=y-j;
    return mix(mix(radius[k],radius[k+1],s),mix(radius[k+HX+1],radius[k+HX+2],s),t);
  };
  const D=PI/180;
  const headPoint=(az,el,lift)=>{
    const r=reach(az,el)+lift,c=cos(el);
    return [Hc[0]+r*c*sin(az),Hc[1]+r*sin(el),Hc[2]+r*c*cos(az)];
  };
  // The face is drawn on a flat sheet in front of the head: x to the side,
  // y up, both from the centre of the head. One degree is about .0052.
  const flat=(s,el)=>{
    const r=reach(s*D,el*D),c=cos(el*D);
    return [r*c*sin(s*D),r*sin(el*D)];
  };
  const spot=(x,y,a,b)=>exp(-x*x/(a*a)-y*y/(b*b));
  // Visor: a slim slit with round ends. Behind them the brow and the cheek
  // meet in one seam.
  const END=.196,SLIT=.0165,middle=x=>.0190+.018*x-.34*max(0,x-.10)**2;
  // Distance to the edge of the visor, positive outside.
  const glass=(x,y)=>{
    const d=y-middle(x),h=SLIT-(d>0?.0010:.0035)*spot(x,0,.030,1);
    return ((x/END)**5+(d/h)**2-1)/max(1,hypot(5*x**4/END**5,2*d/(h*h)));
  };
  // Distance of a plate from its edge at the visor, in degrees.
  const plate=(x,y,side)=>min(side*(y-middle(x))-.0008,glass(x,y))/.0052;
  // Mouth: the line between the lips.
  const parting=x=>-.2300+.0022*exp(-((x/.014)**2))+.30*x*x;
  function relief(x,y) {
    let h=0;
    // Nose: a ridge with a flat back, a round tip and two wings.
    const t=clamp((.030-y)/.172),w=mix(.0150,.0250,t**1.3),back=mix(.003,.0400,t**1.25);
    h+=back*smooth(1.75,.15,x/w)*smooth(-.166,-.138,y)*smooth(.050,.010,y);
    h+=.0085*spot(x-.0235,y+.1425,.0110,.0110);
    // The visor lies in a soft recess.
    h-=.0100*spot(x-.082,y-.004,.052,.026);
    // Cheekbones, the hollow below them and the field around the mouth.
    h+=.0145*spot(x-.125,y+.062+.18*(x-.125),.056,.028);
    h-=.0125*spot(x-.122,y+.172,.050,.062);
    h+=.0105*spot(x,y+.226,.070,.050);
    h-=.0025*spot(x,y+.188,.0065,.014);
    // Lips
    const m=y-parting(x);
    h+=.0066*smooth(.060,.018,x)*exp(-(((m-.0088)/.0080)**2))*(1-.22*spot(x,0,.008,1));
    h+=.0085*smooth(.050,.012,x)*exp(-(((m+.0118)/.0100)**2));
    h-=.0060*smooth(.060,.046,x)*seam(m,.0026);
    // Fold below the lip, chin
    h-=.0060*spot(x,y+.268,.044,.0110);
    h+=.0130*spot(x,y+.318,.046,.032);
    return h;
  }
  // Lines between the plates of the face.
  const cheek=(x,y)=>x-(.0800+.055*smooth(-.215,-.045,y)+.010*smooth(-.24,-.33,y));
  const chin=(x,y)=>y+.300-3.0*x*x;
  const plates1=(x,y)=>max(seam(cheek(x,y),.0030)*smooth(-.005,-.020,y),
    seam(chin(x,y),.0026)*smooth(.080,.076,x),
    seam(x,.0022)*smooth(-.300,-.312,y));
  // Angles are in degrees, s is the angle to the side.
  const panels={
    mask:{r:[-66,66,-66,16],edge:(s,el)=>{const [x,y]=flat(s,el);return min(64-.10*max(0,-el-20)-s,plate(x,y,-1),el+64);},
      from:.80,to:1,lift:.004,tone:.80,face:true,
      line:(s,el)=>plates1(...flat(s,el))},
    brow:{r:[-66,66,-4,64],edge:(s,el)=>{const [x,y]=flat(s,el);return min(64-.34*max(0,el-13)-s,61.5-el,plate(x,y,1));},
      from:.74,to:.90,lift:.006,tone:.79,ridge:true,
      line:(s,el)=>{
        const [x,y]=flat(s,el),k=y-.098+.62*x*x;
        return max(seam(k,.0028),seam(s,.45)*smooth(.004,.012,k),seam(s-24-.25*(el-26),.5)*smooth(.004,.012,k));
      }},
    jaw:{r:[62,126,-58,26],edge:(s,el)=>min(s-66+.10*max(0,-el-20),122-s,el+52+.25*(s-66),22-el,hypot((s-96)*.98,el+2)-27),from:.68,to:.84,lift:.002,tone:.84,two:true,
      hole:(s,el)=>{
        const y=el/3.1,x=(s*.9)/3.4+(floor(y)&1)*.5;
        return el<-20 && el>-44 && s>72 && s<108 && hypot(x-floor(x)-.5,y-floor(y)-.5)<.30;
      }},
    nape:{r:[112,180,-18,34],edge:(s,el)=>min(s-126,176-s,el+14,30-el),from:.62,to:.78,lift:.002,tone:.74,two:true,
      line:(s,el)=>seam(((el+14)%7)-3.5,.7)}
  };
  const shut=.0052;
  for(const [name,p] of Object.entries(panels)) for(const side of p.two?[1,-1]:[1]) {
    const [s0,s1,e0,e1]=p.r;
    const g=group(Hc,name==='mask'?[0,-.1,1]:name==='brow'?[0,.6,.8]:name==='jaw'?[side,-.3,.2]:[side*.4,.1,-1],SLIDE,.55+.13*parts.length%.4,name==='mask'?.004:.008,parts.length*1.7);
    const angles=(u,v)=>[side*mix(s0,s1,u),mix(e0,e1,v)];
    put({nu:p.face?230:p.ridge?150:64,nv:p.face?170:p.ridge?90:64,weight:p.face?9:p.ridge?6.5:1.9,exact:p.face||p.ridge,tone:p.tone,gloss:.85,group:g,from:p.from,to:p.to,slide:p.face||p.ridge?.007:.020,
      f(u,v) {
        const [a,el]=angles(u,v),s=abs(a),d=p.edge(s,el);
        let h=p.lift;
        if(p.face) h+=relief(...flat(s,el));
        // The brow stands out over the visor.
        if(p.ridge) {const [x,y]=flat(s,el),k=y-middle(x)-SLIT;h+=.0095*exp(-(((k-.016)/.020)**2))*smooth(.240,.150,x)*(1-.35*spot(x,0,.030,1));}
        h-=.011*exp(-((max(0,d)/1.15)**2));
        if(p.line) h-=.0050*p.line(s,el);
        return headPoint(a*D,el*D,h);
      },
      cut(u,v) {const [a,el]=angles(u,v),s=abs(a);return p.edge(s,el)<0 || p.hole?.(s,el);},
      paint(u,v) {
        const [a,el]=angles(u,v),s=abs(a),d=p.edge(s,el);
        let k=1-.72*exp(-((d/.75)**2))+.16*exp(-(((d-2.3)/.7)**2));
        if(p.line) k*=1-.80*p.line(s,el);
        if(p.face) {const [x,y]=flat(s,el);k*=1-.72*smooth(.060,.046,x)*seam(y-parting(x),.0026);}
        return k;
      },
      core:()=>Hc});
  }
  // Dark glass in the slit
  put({nu:150,nv:36,weight:5,tone:1.25,gloss:1,group:group(Hc,[0,-.1,1],SLIDE,.55,.004,1),from:.72,to:.84,slide:.003,
    f(u,v) {
      const s=mix(-46,46,u),el=mix(-6,13,v);
      return headPoint(s*D,el*D,-.016+.004*exp(-((s/15)**2)));
    },
    cut(u,v) {
      const [x,y]=flat(abs(mix(-46,46,u)),mix(-6,13,v));
      return glass(x,y)>.0015;
    },
    paint(u,v) {
      const s=mix(-46,46,u),[x,y]=flat(abs(s),mix(-6,13,v)),m=middle(x);
      // A row of narrow sensors behind the glass, and a weak reflection
      const cell=abs(((s+46)/3.1)%1-.5),k=y-m;
      return .045+1.0*seam(k+.0015,.0034)*smooth(.47,.40,cell)*smooth(.185,.120,x)+.22*seam(k-.0095,.0020)*smooth(.15,.06,x);
    },
    core:()=>Hc});
  // Three overlapping cranial shells, cut along lines of equal width.
  for(const [i,a0,a1] of [[0,-11.5,11.5],[1,13,31],[2,-31,-13],[3,32.5,54],[4,-54,-32.5]]) {
    const middle=(a0+a1)/2*D;
    const g=group(Hc,[sin(middle),cos(middle),-.35],SLIDE,.42+.07*i,.010,i*1.9);
    const from=i>2?.60:.66;
    put({nu:40,nv:110,weight:2.8,tone:i?.76:.84,gloss:.8,group:g,from,to:from+.2,slide:.028,
      f(u,v) {
        // v runs from the forehead over the crown to the back.
        const lat=mix(a0,a1,u)*D,lon=mix(i>2?30:28,i>2?150:196,v)*D;
        const x=sin(lat),y=cos(lat)*sin(lon),z=cos(lat)*cos(lon);
        const e=min(u*(a1-a0),(1-u)*(a1-a0),v*160,(1-v)*160);
        const louvre=i===0?.0045*exp(-((((v*22)%1-.5)/.10)**2))*smooth(.30,.36,v)*smooth(.93,.88,v):0;
        return headPoint(atan2(x,z),asin(clamp(y*.5+.5)*2-1),.010-.010*exp(-((e/1.1)**2))-louvre);
      },
      cut(u,v) {
        const lat=mix(a0,a1,u),lon=mix(i>2?30:28,i>2?150:196,v),y=cos(lat*D)*sin(lon*D),z=cos(lat*D)*cos(lon*D),x=sin(lat*D);
        const el=asin(clamp(y*.5+.5)*2-1)/D,az=abs(atan2(x,z))/D;
        if(z>0 && panels.brow.edge(az,el)>-1.6) return true;
        if(z>0 && el<27) return true;
        return hypot((az-96)*.98,el+2)<27.5 || (az<126 && az>60 && el<24) || (i>2 && el<33 && az>120);
      },
      paint(u,v) {
        const e=min(u*(a1-a0),(1-u)*(a1-a0),v*160,(1-v)*160);
        const louvre=i===0?exp(-((((v*22)%1-.5)/.10)**2))*smooth(.30,.36,v)*smooth(.93,.88,v):0;
        return (1-.7*exp(-((e/.8)**2))+.14*exp(-(((e-2)/.6)**2)))*(1-.75*louvre);
      },
      core:()=>Hc});
  }
  // Frame of the skull: a dark shell with bright ribs.
  put({nu:120,nv:80,weight:.75,tone:.24,gloss:.5,from:.42,to:.58,slide:.02,
    f:(u,v)=>headPoint((u*2-1)*PI,mix(-52,90,v)*D,-.050+.012*max(seam((u*30)%1-.5,.12),seam((v*13)%1-.5,.14))),
    paint:(u,v)=>.35+3.0*max(seam((u*30)%1-.5,.12),seam((v*13)%1-.5,.14)),
    core:()=>Hc});
  // Rotor at each side of the head.
  for(const s of [1,-1]) {
    const o=[s*.232,1.012,-.026],x=[s,0,-.05];
    const spin=group(o,x,TURN,s*.55),back=group(o,x,TURN,-s*.31),fast=group(o,x,TURN,s*1.3);
    const P={from:.55,to:.68};
    lathe(o,x,[[.137,-.050],[.137,.000],[.131,.010],[.122,.010],[.118,.002],[.118,-.050]],{tone:.95,gloss:1,weight:2.7,...P});
    lathe(o,x,[[.090,-.030],[.112,-.030],[.112,-.008],[.090,-.008]],{tone:.85,gloss:1,teeth:42,root:.10,depth:.010,group:spin,weight:2.9,...P});
    lathe(o,x,[[.050,-.020],[.086,-.020],[.086,-.002],[.080,.004],[.056,.004],[.050,-.002]],{tone:.88,gloss:1,group:back,weight:2.9,
      paint:u=>1-.7*seam((u*12)%1-.5,.09),...P});
    for(let k=0;k<3;k++) ring(o,x,.066+.009*k,.0022,{tone:.3,group:back,nv:40,weight:2.2,...P});
    lathe(o,x,[[0,.030],[.016,.029],[.024,.020],[.028,.004],[.044,.000],[.046,-.020]],{tone:.96,gloss:1,group:fast,weight:3.1,
      paint:u=>1-.6*seam((u*6)%1-.5,.10),...P});
    circle(add(o,x,.012),x,.1265,16,c=>ball(c,.0050,{tone:.95,gloss:1,nu:6,nv:4,weight:2.5,hull:false,...P}));
    circle(add(o,x,-.006),x,.0985,24,(c,i)=>ball(c,.0066,{tone:1.05,gloss:1,nu:6,nv:4,group:back,weight:2.3,hull:false,...P}));
    // Fins between the rotor and the nape.
    for(let k=0;k<7;k++) {
      const y=1.10-.028*k;
      tube(curve([s*.236,y,-.175],[s*.215,y-.004,-.235],[s*.165,y-.010,-.290],[s*.10,y-.014,-.318]),(v,a)=>.0052+.0034*abs(cos(a)),{tone:.60,gloss:.7,nv:16,weight:1.3,...P});
    }
    // Levers of the lower jaw.
    piston([s*.196,.905,-.02],[s*.150,.742,.105],.0125,{from:.60,to:.7,weight:1.5});
    piston([s*.170,.86,-.09],[s*.105,.735,.02],.0095,{from:.60,to:.7,weight:1.5});
  }
  // ---- Neck ----
  const spine=t=>[0,mix(-.72,.80,t),mix(-.150,-.035,smooth(.30,.95,t))-.030*sin(PI*clamp((t-.25)*1.1))];
  for(let i=0;i<19;i++) {
    const t=.035+i*.050,o=spine(t),w=unit(sub(spine(t+.02),spine(t-.02))),k=i<11?1.22:1;
    const g=group(o,w,SWING,.8,.10,i*.6);
    lathe(o,w,[[.030*k,-.030],[.066*k,-.026],[.078*k,-.018],[.078*k,-.008],[.056*k,-.003],[.050*k,.006],[.070*k,.011],[.070*k,.021],[.034*k,.026]],
      {tone:.70,gloss:.8,group:g,weight:1.5,from:.02+.022*i,to:.10+.022*i,paint:(u,v)=>1-.6*seam((u*8)%1-.5,.10)*smooth(.2,.3,v)});
    if(i%2===0) for(const s of [1,-1]) {
      const side=[s*.074*k,o[1],o[2]-.012];
      piston(side,add(spine(t+.05),[s*.070*k,0,-.012]),.0088,{group:0,from:.10+.022*i,to:.2+.022*i,weight:1.2});
    }
    // Spinous process
    lathe(add(o,[0,0,-.055]),[0,-.35,-1],[[.018,0],[.014,.040],[.022,.052],[.012,.066],[0,.068]],{tone:.62,gloss:.7,from:.05+.022*i,to:.14+.022*i});
  }
  // Windpipe with bellows
  lathe([0,.30,.052],unit([0,1,.12]),Array.from({length:33},(_,i)=>[.043+.0075*(i&1),i*.0118]),{tone:.42,gloss:.6,weight:1.5,nv:66,from:.36,to:.5});
  lathe([0,.665,-.015],[0,1,.03],[[.070,-.016],[.128,-.014],[.140,-.004],[.140,.010],[.120,.018],[.080,.020]],{tone:.78,gloss:.9,teeth:48,root:.13,depth:.006,group:group([0,.665,-.015],[0,1,.03],SWING,.21,.35),weight:1.4,from:.40,to:.5});
  lathe([0,.285,-.035],[0,1,.03],[[.110,-.030],[.205,-.030],[.218,-.018],[.218,.004],[.200,.012],[.176,.012],[.170,.026],[.140,.030],[.128,.018]],{tone:.86,gloss:.9,weight:1.6,from:.34,to:.46,paint:(u,v)=>1-.55*seam((u*24)%1-.5,.07)});
  circle([0,.300,-.035],[0,1,.03],.189,20,c=>ball(c,.0062,{tone:1,gloss:1,nu:6,nv:4,weight:1.3,hull:false,from:.42,to:.48}));
  for(let i=0;i<8;i++) {
    const a=TAU*(i+.5)/8,b=a+.38*(i&1?1:-1);
    piston([.158*sin(a),.305,-.035+.150*cos(a)],[.116*sin(b),.655,-.015+.108*cos(b)],.0205,{from:.40,to:.54,weight:2});
  }
  // Cables from the skull into the chest and the shoulders
  for(let i=0;i<46;i++) {
    const s=i&1?1:-1,k=floor(i/2)/22,a=mix(.62,2.75,k),q=hash(i,5);
    const top=[s*.118*sin(a),.70-.015*q,-.015+.118*cos(a)];
    const low=[s*mix(.075,.235,q),mix(.225,.27,hash(i,6)),mix(.115,-.15,k)+.03*(hash(i,7)-.5)];
    const mid=[s*(.118+.034*hash(i,8))*sin(a),.47+.05*(hash(i,9)-.5),-.03+(.124+.034*hash(i,8))*cos(a)];
    const r=.0068+.0070*hash(i,10);
    tube(curve(top,mid,low),(v,b)=>r*(1+.16*sin(3*b+46*v)),{tone:.42+.5*hash(i,11),gloss:.7,nv:30,nu:9,weight:3.1,from:.44,to:.60,slide:.09,
      paint:(u,v)=>1-.45*seam((v*26+u*2)%1-.5,.14)});
  }

  // ---- Chest ----
  const W=y=>keys([[-.75,.300],[-.52,.330],[-.30,.385],[-.10,.440],[.05,.425],[.15,.330],[.235,.205]],y);
  const Z=y=>keys([[-.75,.180],[-.52,.200],[-.28,.232],[-.08,.262],[.07,.225],[.16,.180],[.235,.150]],y);
  const body=(phi,y,k=1,lift=0)=>{
    const c=cos(phi),s=sin(phi),e=.80;
    const x=(W(y)*k+lift)*sign(s)*abs(s)**e,z=(Z(y)*k+lift)*sign(c)*abs(c)**e;
    // Two flat fields meet at the breastbone.
    return [x,y,z-.030+.020*c*exp(-(((abs(phi)-.62)/.30)**2))*exp(-(((y+.06)/.13)**2))];
  };
  const plates=[
    {n:'sternum',a:[-13,13],y:[-.27,.205],edge:(s,y)=>min((12+14*smooth(.02,.2,y)-s)*.0052,.200-y,y+.262-.0035*s),r:[-28,28],from:.56,to:.7,tone:.95,
      line:(s,y)=>max(seam(s*.005,.0022)*smooth(.0,-.05,y),seam(((y+.27)%.052)-.026,.0026)*smooth(4,6,s)*smooth(.06,.02,y))},
    {n:'pec',two:true,r:[10,72],y:[-.235,.19],edge:(s,y)=>min((s-14.5-14*smooth(.02,.2,y))*.0060,(68-26*smooth(.06,.19,y)-s)*.0056,.168-.0009*(s-30)-y,y+.205-.00052*(s-20)),from:.60,to:.76,tone:1,
      line:(s,y)=>max(seam(y+.112-.0006*s,.0026)*smooth(20,23,s),seam((s-47)*.0058+.12*(y+.02),.0024)*smooth(.10,.07,y)),
      hole:(s,y)=>{const u=(y+.165)/.0125,v=(s-25)/2.7+(floor(u)&1)*.5;return y<-.128 && y>-.183 && s>27 && s<43 && hypot(u-floor(u)-.5,v-floor(v)-.5)<.29;}},
    {n:'flank',two:true,r:[66,124],y:[-.24,.09],edge:(s,y)=>min((s-71)*.0045,(120-s)*.0045,.060-y,y+.222),from:.52,to:.66,tone:.72,louvre:.030},
    {n:'back',two:true,r:[118,179],y:[-.25,.19],edge:(s,y)=>min((s-124)*.0050,(173-s)*.0050,.165-y,y+.232),from:.50,to:.64,tone:.80,line:(s,y)=>seam(((y+.25)%.08)-.04,.003)}
  ];
  for(const p of plates) for(const s of p.two?[1,-1]:[1]) {
    const [r0,r1]=p.r,[y0,y1]=p.y,mid=s*(r0+r1)/2*D;
    const g=group([0,-.05,0],[sin(mid),0,cos(mid)],SLIDE,.48,.007,parts.length*2.3);
    const at=(u,v)=>[s*mix(r0,r1,u),mix(y0,y1,v)];
    const slat=y=>p.louvre?smooth(0,1,((y+1)%p.louvre)/p.louvre):0;
    put({nu:84,nv:84,weight:p.n==='pec'?2.4:1.7,tone:p.tone,gloss:.85,group:g,from:p.from,to:p.to,slide:.026,
      f(u,v) {
        const [a,y]=at(u,v),d=p.edge(abs(a),y);
        let h=.012-.011*exp(-((max(0,d)/.0062)**2))-.016*slat(y);
        if(p.line) h-=.0048*p.line(abs(a),y);
        return body(a*D,y,1,h);
      },
      cut(u,v) {const [a,y]=at(u,v);return p.edge(abs(a),y)<0 || p.hole?.(abs(a),y);},
      paint(u,v) {
        const [a,y]=at(u,v),d=p.edge(abs(a),y);
        let k=1-.72*exp(-((d/.0042)**2))+.15*exp(-(((d-.012)/.0035)**2));
        if(p.line) k*=1-.78*p.line(abs(a),y);
        return k*(1-.55*slat(y)**3);
      },
      core:(u,v)=>[0,at(u,v)[1],-.03]});
  }
  // Inner wall below the plates: dark, with bright stringers.
  put({nu:110,nv:60,weight:.55,tone:.20,gloss:.4,from:.26,to:.42,
    f:(u,v)=>body((u*2-1)*PI,mix(-.25,.17,v),.90,.006*seam((u*28)%1-.5,.14)),
    paint:u=>.5+2.4*seam((u*28)%1-.5,.14),core:(u,v)=>[0,mix(-.25,.17,v),-.03]});
  // Ribs: open hoops, each with a groove and a joint at the front.
  for(let i=0;i<8;i++) {
    const y=-.275-.058*i;
    for(const s of [1,-1]) {
      const g=group([0,y,-.15],[1,0,0],SWING,.62,.018,i*.7);
      const a0=(13+2.5*i)*D,a1=168*D;
      const path=t=>{const a=mix(a0,a1,t);return body(s*a,y-.050*sin(a*.5)*sin(a*.5)+.028*cos(a),.985);};
      tube(path,(v,b)=>.0145*(1+.22*cos(2*b)),{tone:.90,gloss:.9,nv:44,nu:12,weight:1.9,group:g,from:.20+.018*(7-i),to:.32+.018*(7-i),slide:.055,
        paint:(u,v)=>1-.6*seam((v*16)%1-.5,.06)});
      tube(t=>add(path(t),[0,-.021,0]),.0050,{tone:.45,gloss:.6,nv:36,nu:7,weight:1.3,group:g,from:.24,to:.38,slide:.09});
      ball(path(0),.0225,{tone:.72,gloss:.9,group:g,weight:1.5,from:.3,to:.4});
    }
  }
  // Drive inside the ribs: three rings that turn about different axes.
  const heart=[0,-.44,.005];
  const G={from:.24,to:.40,weight:1.7,gloss:1};
  ring(heart,[0,.25,1],.168,.0125,{tone:.86,group:group(heart,[1,.1,0],TURN,.42),...G});
  ring(heart,[1,.2,0],.140,.0100,{tone:.95,group:group(heart,[0,1,.3],TURN,-.61),...G});
  ring(heart,[.3,1,.2],.114,.0085,{tone:.90,group:group(heart,[.2,.1,1],TURN,.83),...G});
  lathe(heart,[0,1,0],Array.from({length:21},(_,i)=>{const a=PI*(i/20-.5);return [.078*cos(a)+.004*(i&1),.078*sin(a)];}),{tone:.62,teeth:18,root:.02,depth:.013,nv:40,group:group(heart,[0,1,.15],TURN,1.1),...G});
  // Lines that feed the drive
  for(let i=0;i<22;i++) {
    const s=i&1?1:-1,a=.5+2.2*hash(i,31),y=-.70+.30*hash(i,32);
    const p=body(s*a,-.20+.05*hash(i,33),.80),q=body(s*(a+.4*(hash(i,34)-.5)),y,.76);
    tube(curve(p,add(mixed(p,q,.5),[s*.03*(hash(i,35)-.5),0,.05*(hash(i,36)-.5)]),q),.0050+.0048*hash(i,37),{tone:.30+.5*hash(i,38),gloss:.5,nv:24,nu:8,weight:1.1,from:.26,to:.4,slide:.08});
  }

  // ---- Shoulders ----
  for(const s of [1,-1]) {
    const S=[s*.545,.060,-.030],x=[s,.10,0];
    const Q={from:.46,to:.62};
    // Collar bones as a truss
    const inner=[s*.150,.232,.090],rear=[s*.150,.225,-.130];
    tube(curve(inner,[s*.31,.236,.082],[s*.46,.158,.030]),(v,b)=>.0175*(1+.12*cos(3*b)),{tone:.92,gloss:.9,nv:26,nu:12,weight:1.8,...Q,slide:.05});
    tube(curve(rear,[s*.31,.215,-.120],[s*.46,.145,-.070]),.0150,{tone:.78,gloss:.8,nv:26,weight:1.6,...Q,slide:.05});
    for(let k=0;k<5;k++) {
      const t=(k+.5)/5;
      const f=[s*mix(.17,.45,t),mix(.236,.165,t*t),mix(.088,.035,t)],b=[s*mix(.17,.45,(t+.12)),mix(.222,.150,t*t),mix(-.128,-.075,t)];
      tube(line(f,b),.0062,{tone:.62,gloss:.7,nv:8,weight:1.3,...Q});
    }
    piston([s*.285,.105,.085],[s*.462,.098,.030],.0165,{...Q,weight:1.6});
    piston([s*.285,.095,-.125],[s*.462,.088,-.090],.0165,{...Q,weight:1.5});
    // Joint: ball, bearing, toothed ring
    const turn=group(S,x,SWING,.27,.55),roll=group(S,x,TURN,s*.24);
    ball(S,.106,{nu:40,nv:26,tone:.50,gloss:1,weight:1.5,group:turn,...Q,paint:(u,v)=>1-.6*max(seam((u*10)%1-.5,.06),seam((v*6)%1-.5,.07))});
    lathe(add(S,x,-.050),x,[[.112,-.022],[.146,-.022],[.152,-.010],[.152,.012],[.140,.022],[.116,.022]],{tone:.82,gloss:.9,weight:1.6,...Q,paint:u=>1-.5*seam((u*20)%1-.5,.08)});
    lathe(add(S,x,.010),x,[[.112,-.010],[.136,-.010],[.136,.012],[.112,.012]],{tone:.66,gloss:.9,teeth:50,root:.125,depth:.009,group:roll,weight:1.7,...Q});
    circle(add(S,x,-.018),x,.127,26,c=>ball(c,.0095,{tone:1.05,gloss:1,nu:7,nv:5,group:roll,weight:1.4,hull:false,...Q}));
    // Two shells of the shoulder guard, open at the side where the joint turns
    for(const [k,e0,e1,r] of [[0,14,86,.178],[1,-22,13,.172]]) {
      const g=group(S,[s*.6,.8,0],SLIDE,.4+.1*k,.007,k*2+s);
      const at=(u,v)=>[mix(-104,104,u),mix(e0,e1,v)];
      const edge=(a,e)=>min((101-abs(a))*.0031*max(.3,cos(e*D)),(e-e0-1)*.0031,(e1-1-e)*.0031);
      put({nu:84,nv:44,weight:2,tone:k?.84:.97,gloss:.85,group:g,from:.62+.04*k,to:.78+.03*k,slide:.026,
        f(u,v) {
          const [a,e]=at(u,v),d=edge(a,e),q=r-.010*exp(-((max(0,d)/.006)**2))-.0045*seam((abs(a)-52)*.0031,.0024);
          const c=cos(e*D);
          return [S[0]+s*q*c*cos(a*D)*.98,S[1]+q*sin(e*D)*1.02,S[2]+q*c*sin(a*D)*.98];
        },
        cut(u,v) {const [a,e]=at(u,v);return edge(a,e)<0 || (k===1 && hypot(a,(e+4)*1.2)<37);},
        paint(u,v) {
          const [a,e]=at(u,v),d=edge(a,e),hole=k===1?(hypot(a,(e+4)*1.2)-37)*.0031:1;
          const q=min(d,hole);
          return (1-.7*exp(-((q/.0042)**2))+.15*exp(-(((q-.012)/.0035)**2)))*(1-.75*seam((abs(a)-52)*.0031,.0024));
        },
        core:()=>S});
    }
    // Upper arm. It ends in open rods; the rest is still sand.
    const A=add(S,[s*.018,-.09,0]),down=[s*.10,-1,.05];
    lathe(A,down,[[.050,-.02],[.078,.000],[.084,.018],[.084,.050],[.071,.060],[.071,.200],[.079,.206],[.079,.236],[.060,.246],[.052,.330],[.060,.336],[.060,.350],[.040,.356]],
      {tone:.76,gloss:.85,weight:1.7,nv:40,nu:40,from:.40,to:.58,slide:.03,paint:(u,v)=>(1-.55*seam((u*12)%1-.5,.08)*smooth(.28,.32,v)*smooth(.66,.62,v))});
    circle(add(A,unit(down),.03),down,.094,5,(c,i)=>{
      const e=add(c,unit(down),.32+.09*hash(i,60));
      piston(c,e,.0135,{from:.42,to:.58,weight:1.5});
    });
    for(let i=0;i<6;i++) {
      const a=TAU*i/6+.4;
      const p=add(A,[.045*cos(a),0,.045*sin(a)]),q=add(add(A,unit(down),.47+.10*hash(i,61)),[.06*cos(a+.5),0,.06*sin(a+.5)]);
      tube(curve(add(S,[-s*.10,.03,.04*cos(a)]),p,q),.0068,{tone:.40,gloss:.5,nv:24,weight:1.2,from:.46,to:.6,slide:.09});
    }
  }
}
export async function robot(n) {
  const tools=toolbox();
  bust(tools);
  return mould(tools,n);
}
