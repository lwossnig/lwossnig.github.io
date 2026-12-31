import {ARMS,LINKS,SWEEP,FLOOR,CEILING} from './rig.js';
import {NICHE,NICHES} from './workshop.js';

// Scenes made of parts. Workshop: six arms print an android from the inside
// to the outside, line by line. Clockwork: sand rises and becomes wheels that
// already turn. In both a third of the pearls run along the parts, some leave
// and come back, and at the end the wind takes everything apart.
const list=(a,f=x=>x.toFixed(4))=>a.map(f).join(',');
export const figure=/* glsl */ `
uniform float span,lens,focus,yaw;
uniform vec4 goal;
uniform mat4 viewer,limb[${ARMS*LINKS}];
mat3 about(vec3 a,float w) {
  float c=cos(w),s=sin(w),k=1.-c;
  return mat3(c+a.x*a.x*k,a.y*a.x*k+a.z*s,a.z*a.x*k-a.y*s,
    a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.z*a.y*k+a.x*s,
    a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k);
}
// Every part moves with its group. Returns the kind of the part.
int articulate(inout vec3 p,inout vec3 n,inout vec3 q,int g,float t) {
  vec4 A=texelFetch(tracks,ivec2(0,g),0),B=texelFetch(tracks,ivec2(1,g),0),C=texelFetch(tracks,ivec2(2,g),0);
  int kind=int(C.z+.5),type=int(A.w+.5);
  if(type==6) {
    mat4 m=limb[int(C.x+.5)];
    p=(m*vec4(p,1.)).xyz;n=mat3(m)*n;q=mat3(m)*q;
    return kind;
  }
  if(type==3) p+=B.xyz*C.x*(.5+.5*sin(B.w*t+C.y));
  else if(type>0) {
    float w=B.w*t+C.y,x=B.w*t/3.14159265;
    if(type==2) w=C.x*sin(w);
    else if(type==4) w=C.x*(floor(x)+S(0.,.17,fract(x)));
    else if(type==5) w=C.x*clamp(7.*sin(B.w*t),-1.,1.);
    mat3 m=about(B.xyz,w);
    p=A.xyz+m*(p-A.xyz);n=m*n;q=m*q;
  }
  if(current==9 || kind==1) return kind;
  if(kind==0) {
    // The head turns and nods when it is complete. The neck shares it.
    float k=S(.30,.72,p.y);
    if(k>0.) {
      float awake=.18+.82*S(26.,33.,t);
      vec3 c=vec3(0.,.69,-.03);
      mat3 m=about(vec3(0.,1.,0.),k*awake*(.27*sin(.31*t+.4)+.11*sin(.73*t)))*
        about(vec3(1.,0.,0.),k*(.16*(1.-S(26.,34.,t))+.045*awake+.075*awake*sin(.43*t+1.1)));
      p=c+m*(p-c);n=m*n;q=m*q;
    }
    p.y+=.007*sin(.9*t)*S(-.32,.10,p.y)*S(25.,31.,t);
  }
  mat3 m=about(vec3(0.,1.,0.),yaw);
  p=m*p;n=m*n;q=m*q;
  return kind;
}
// Perspective. z grows towards the viewer and is zero at the subject.
vec3 shot(vec3 p) {
  vec4 c=viewer*vec4(p,1.);
  float d=max(.10,-c.z);
  return vec3(lens*c.xy/d,(focus-d)*.62);
}
float distanceOf(vec3 view) {return focus-view.z/.62;}

// ---- Printing ----
// Height of the nozzles, and where a nozzle is. The same path as in rig.js.
float level(float pass,float t) {
  return pass>.5?mix(-.74,1.40,clamp((t-5.)/18.,0.,1.)):mix(-.74,1.34,clamp((t+3.)/18.,0.,1.));
}
float moment(float pass,float y) {
  return pass>.5?5.+18.*clamp((y+.74)/2.14,0.,1.):-3.+18.*clamp((y+.74)/2.08,0.,1.);
}
float girth(float y,bool wide) {
  if(wide) {
    float r=mix(.40,.44,S(-.8,-.3,y));
    r=mix(r,.70,S(-.30,-.10,y));r=mix(r,.30,S(.20,.38,y));r=mix(r,.24,S(.38,.66,y));
    r=mix(r,.33,S(.66,.84,y));r=mix(r,.36,S(.84,1.12,y));return mix(r,.22,S(1.12,1.45,y));
  }
  float r=mix(.34,.36,S(-.8,-.3,y));
  r=mix(r,.40,S(-.30,-.10,y));r=mix(r,.34,S(-.10,.20,y));r=mix(r,.28,S(.20,.38,y));r=mix(r,.24,S(.38,.66,y));
  r=mix(r,.36,S(.66,.84,y));r=mix(r,.42,S(.84,1.12,y));return mix(r,.26,S(1.12,1.45,y));
}
vec3 nozzle(float k,float t) {
  float pass=mod(k,2.),angle=${SWEEP.toFixed(3)}*t+k*${(Math.PI/3).toFixed(7)},y=level(pass,t)+.10*sin(2.3*t+k);
  float a=angle+yaw,x=cos(a)/girth(y,true),z=sin(a)/girth(y,false);
  float r=1./sqrt(x*x+z*z)+.15;
  return vec3(r*cos(angle),y,r*sin(angle));
}
// Moment at which the next arm of a pass goes by this place.
float printed(vec3 d,float order,out float arm) {
  float pass=step(.5,order),start=moment(pass,d.y)+1.8*fract(order*2.);
  float angle=atan(d.z,d.x),third=TAU/3.,offset=pass*TAU/6.;
  float wait=mod(angle-offset-${SWEEP.toFixed(3)}*start,third);
  float due=start+wait/${SWEEP.toFixed(3)};
  arm=pass+2.*mod(floor(mod(angle-offset-${SWEEP.toFixed(3)}*due,TAU)/third+.5),3.);
  return due;
}

// The light of the lamps and of the sun side, shared by both scenes.
void finish(inout Pearl o,vec3 view,vec3 n,vec3 r,float ao,float tone,float gloss,float running,float age,float air,float lamp) {
  float d=distanceOf(view);
  vec3 half1=normalize(key+vec3(0.,0.,1.));
  o.p=view;
  float light=lightAt(o.p,n,ao);
  float spec=pow(max(0.,dot(n,half1)),46.)*gloss;
  // A weak front light keeps the mechanics readable in the shade.
  float fill=(.20*max(0.,dot(n,vec3(.52,.12,.846)))+(current==9?.11:.06))*ao*mix(1.,.45,day);
  float solid1=tone*(.03+.74*light+fill+lamp*pow(ao,.6))+(.46*spec+.13*pow(max(0.,dot(n,vec3(.42,.36,.833))),24.)*gloss)*ao
    +running*.10*gloss*light;
  o.tone=mix(solid1,.40+.42*r.y,air);
  // Even pearls on the parts, mixed sizes in the air.
  float even=(1.30+.22*r.x+.10*running)/(.77+1.03*r.y+.92*pow(r.z,13.));
  o.size=mix(1.10*even,.92,air)*fine*clamp(pow(focus/d,.72)*pow(4.2/focus,current==9?.78:.55),.35,3.2);
  vec3 toEye=normalize(vec3(-view.xy*.42,1.));
  o.alpha*=mix(S(-.14,.03,dot(n,toEye)),1.,air)*mix(age,1.,air)*step(.16,d);
  o.defocus=mix(.04,.20,air)+.34*abs(log(d/focus))*S(.0,.35,abs(log(d/focus)));
}
// The last wind. "loose" is the order in which the pearls go.
vec3 storm(vec3 view,float x,float loose,vec3 r,float t,float part,inout Pearl o) {
  float g=x*x*(3.-2.*x),lane=sin(9.*loose+5.*r.z);
  vec2 target=goal.xy+goal.zw*(vec2(r.y,fract(r.z*7.3))*2.-1.);
  vec2 bow=vec2(.30+.22*lane,.20+.24*sin(5.*loose+1.3*lane));
  // Some pearls become part of the next figure. The storm takes the rest.
  float chosen=step(fract(r.x*53.),part);
  vec2 path=mix(view.xy,target,g*g*(1.3-.3*g))+4.*g*(1.-g)*bow*(.65+.35*r.x);
  vec2 away=view.xy+vec2(1.05+.75*r.y,.30+.42*lane-.55*g)*g*(.35+.65*g);
  path=mix(away,path,chosen);
  o.alpha*=mix((1.-g)*(1.-g)*.62,.85,chosen);
  path+=.075*sin(3.14159*g)*vec2(sin(7.*g+6.*lane+2.*t),cos(6.*g+5.*lane+1.7*t));
  return vec3(path,mix(view.z,.7,g));
}

void android(inout Pearl o,Pack v,float time,vec3 r) {
  float t=wind-40.;
  bool hull=pass!=0 && pass!=6;
  vec3 p=v.a.xyz,n=v.b.xyz,q=v.c.xyz;
  float ao=v.d.x,tone=v.d.y*1.25,order=v.d.z,gloss=v.d.w;
  float running=0.,age=1.;
  if(!hull) {
    // One pearl in three runs along its part. The others only tremble,
    // which keeps the seams and grooves sharp.
    running=step(.66,r.y);
    float f=fract(r.x*17.+t*(.13+.16*r.z)*mix(1.6,1.,running));
    p+=q*v.c.w*.125*mix(.16,1.9,running)*(f-.5);
    age=S(0.,.14,f)*(1.-S(.86,1.,f));
  }
  int kind=articulate(p,n,q,int(v.a.w+.5),t);
  float air=0.,s=1.,loose,gone,trip;
  vec3 d=p;
  o.alpha=1.;
  if(current==9) {
    // Clockwork: every part gathers from a stream of sand.
    float due=-5.2+10.5*order+(hull?.9:1.1*r.x),flight=hull?.9:1.5+.9*r.y;
    s=clamp((t-due)/flight,0.,1.);
    float e=s*s*s*(10.+s*(6.*s-15.));
    if(!hull && s<1.) {
      float lane=floor(r.z*7.),a=TAU*lane/7.+.5*(r.x-.5)+.21*t;
      vec3 from=vec3((1.5+1.1*r.y)*cos(a),-1.75+.2*r.x,(1.0+.6*r.y)*sin(a)+.2);
      vec3 m=mix(from,d,e);
      float turn=(1.-e)*(1.7+.5*sin(lane*2.4))*(mod(lane,2.)<.5?1.:-1.);
      m.xz=rot(turn)*m.xz;
      m+=.20*sin(3.14159*e)*vec3(sin(lane+2.*a),cos(2.*lane+a),0.);
      d=m;
      air=1.-S(.80,1.,s);
      o.alpha*=S(0.,.05,s);
    }
    loose=clamp(.46-.17*d.y-.13*d.x+.06*sin(5.*d.y+3.*d.x),0.,1.);
  } else {
    if(kind==0) {
      if(!hull && fract(r.x*37.7)<.11) {
        // A row of unfinished androids in the background shows every step.
        const vec3 at[6]=vec3[6](${NICHES.map(a=>`vec3(${list([NICHE*Math.cos(a*Math.PI/180),0.10,NICHE*Math.sin(a*Math.PI/180)])})`).join(',')});
        const float ready[6]=float[6](.22,.36,.50,.62,.78,1.);
        int i=int(fract(r.x*911.)*6.);
        float face=atan(-at[i].x,-at[i].z)-yaw+.1*sin(.2*t+float(i)*2.);
        mat3 m=about(vec3(0.,1.,0.),face);
        d=m*d+at[i];n=m*n;
        o.alpha*=step(order,ready[i])*S(-3.8,.5,t-.5*float(i));
        tone*=3.2;
      } else {
        float arm;
        s=clamp((t-printed(d,order,arm)-(hull?.45:.35*(r.x-.5)))/.55+1.,0.,1.);
        if(hull) s=step(1.,s);
        else if(s<1.) {
          // The jet leaves the nozzle as a fine fan and slows down.
          vec3 from=nozzle(arm,t-.55*s);
          float e=1.-(1.-s)*(1.-s);
          vec3 m=mix(from,d,e);
          m+=(r-.5)*.10*sin(3.14159*e);
          d=m;
          air=1.-S(.86,1.,s);
          o.alpha*=S(0.,.06,s);
        }
      }
    }
    // The hall appears from the middle and leaves in the same way.
    if(kind>0) o.alpha*=S(0.,1.,(t+5.6-.55*length(d.xz)*float(kind==1))/1.5);
    loose=clamp(.50-.30*d.y-.17*d.x+.075*sin(6.*d.y+4.*d.x)+.05*sin(17.*d.y-9.*d.x),0.,1.);
    if(kind>0) loose=clamp(.10+.13*length(d)+.05*sin(5.*d.x+3.*d.z)-.06*d.y,0.,.62);
  }
  gone=.02+.56*loose+(hull?0.:.09*r.x);trip=hull?.05:.27+.09*r.y;
  float x=clamp(((t-span+3.4)/8.7-gone)/trip,0.,1.);
  if(hull) {
    o.p=shot(d);
    o.alpha=s>=1. && x<=0. && o.alpha>.5?1.:0.;
    if(distanceOf(o.p)<(kind==1||kind==2?.50*focus:.2)) o.alpha=0.;
    // The arms throw no shadow on the finished android.
    if(current==8 && pass==1 && kind==2) o.p-=key*3.2*S(24.,27.,t);
    return;
  }
  // Some pearls leave the surface, circle the subject and settle again.
  float roam=step(.94,fract(r.x*91.7))*step(1.,s)*(1.-step(.0001,x))*float(kind==0);
  if(roam>0.) {
    float c=fract(r.y*13.+t*(.065+.05*r.z)),up=sin(3.14159*c);
    up*=up;
    float sheet=pow(.5+.5*sin(3.*atan(d.z,d.x)+5.*d.y-.6*t),7.);
    vec3 m=d+n*.8*up*(.018+.30*sheet);
    if(current==8) m.xz=rot(up*(.10+.95*sheet))*m.xz;
    else m.xy=rot(up*(.06+.45*sheet))*m.xy;
    m.y+=.13*up*sheet;
    d=m;
    air=max(air,S(.02,.30,up));
  }
  float lamp=0.;
  if(current==8) {
    // The ring of lamps lights everything from above.
    vec3 up=vec3(0.,1.80,0.)-d;
    float q=dot(up,up);
    lamp=max(0.,dot(n,up)/sqrt(q))*1.9/(1.+1.1*q)+(kind==1?.34:.05);
    if(kind==1 && abs(d.y-1.84)<.034 && abs(length(d.xz)-.695)<.034) lamp=1.6;
  }
  vec3 view=shot(d);
  n=mat3(viewer)*n;
  // An arm that comes close to the lens gets out of focus and disappears.
  if(kind==1 || kind==2) o.alpha*=S(.42*focus,.56*focus,distanceOf(view));
  if(x>0.) {
    view=storm(view,x,loose,r,t,current==9?-1.:kind==0?.125:.02,o);
    air=max(air,S(.0,.16,x));
    o.alpha*=1.-S(.86,1.,x);
  }
  finish(o,view,n,r,ao,tone,gloss,running,age,air,lamp);
  // The hall stays in the background: less light far away.
  if(current==8) {
    float far=S(4.,10.,distanceOf(view));
    o.tone*=mix(1.,.62,far);
    if(kind==2) o.tone*=1.35;
    if(kind==0) {
      // The plates of the head have three times as many pearls as the body.
      // On paper that is more ink, so the pearls are finer there.
      float head=day*(1.-air)*S(.66,.76,v.a.y+.16*S(.14,.17,length(v.a.xz+vec2(0.,.015))))*S(.18,.55,tone);
      o.size*=1.-.42*head;
      o.tone=mix(o.tone,1.22*o.tone+.05,head);
    }
  }
}

`;
export const dustyAir=/* glsl */ `
// Dust in the light of the lamps, sparks at the nozzles, sand in the clock.
Pearl hall(vec3 r) {
  float t=wind-40.;
  uint id=uint(gl_VertexID);
  float role=noise3(id+7717u).x;
  vec3 e=noise3(id*3u+91u);
  Pearl o=Pearl(vec3(0.),.5,1.,0.,.1);
  vec3 p;
  float show=S(-4.6,-1.,t)*(1.-S(span-1.,span+4.2,t)),alpha,size=.8,tone;
  if(current==8 && role<.34) {
    // Sparks fall from the six nozzles, bounce once on the table and die.
    float k=floor(e.x*6.),life=.55+.75*e.y,clock=t/life+e.z*9.+40.,age=fract(clock),born=t-age*life;
    float pass=mod(k,2.),until=pass<.5?20.5:28.5,from=pass<.5?-2.5:5.;
    p=nozzle(k,born);
    vec3 seed=noise3(id*5u+uint(floor(clock))*977u);
    float a=TAU*seed.x,tau=age*life;
    vec3 speed=vec3(cos(a),.3+1.2*seed.y,sin(a))*(.16+.75*seed.z);
    float drop=p.y+speed.y*tau-2.1*tau*tau;
    p.xz+=speed.xz*tau;
    float base=${(FLOOR+.07).toFixed(3)};
    p.y=drop<base?base+.18*(base-drop)*(1.-S(0.,.8,base-drop)):drop;
    alpha=step(from,born)*step(born,until)*(1.-age)*(1.-age)*.50*S(0.,.05,age);
    tone=.92*(1.-.6*age);size=.55+.45*seed.z;
  } else if(current==8 && role<.72) {
    // The cone of light below the lamps, visible in the dust.
    float h=fract(e.y-.012*t*(.4+e.x)),a=TAU*e.x+.06*t+.5*h,R=sqrt(e.z)*mix(.74,1.7,h);
    p=vec3(R*cos(a),mix(1.82,${(FLOOR).toFixed(2)},h),R*sin(a));
    p+=.05*vec3(sin(1.3*t*.3+9.*e.x),sin(.4*t+7.*e.z),cos(.35*t+8.*e.y));
    float beam=.55+.45*cos(36.*a);
    alpha=.17*(1.-.75*h)*(.35+.65*beam*(1.-h));tone=.42;size=.62;
  } else if(current==9 && role<.42) {
    // Sand runs through the clock and jumps from the teeth.
    float lane=floor(e.x*3.),life=1.9+.5*e.y,clock=t/life+e.z*17.+40.,age=fract(clock),tau=age*life;
    vec3 seed=noise3(id*5u+uint(floor(clock))*977u);
    vec3 a=lane<.5?vec3(-1.02,1.95,.02):lane<1.5?vec3(.25,1.95,.10):vec3(.98,1.95,.20);
    float stop=lane<.5?.86:lane<1.5?.72:.60;
    p=a+vec3((seed.x-.5)*.020*(1.+1.4*tau),0.,(seed.y-.5)*.020);
    float fall=1.05*tau*tau+.35*tau,hit=sqrt((1.95-stop+.029)/1.05)-.167;
    if(tau<hit) p.y-=fall;
    else {
      float u=tau-hit;
      p.y=stop+(.10+.55*seed.z)*u-1.05*u*u;
      p.xz+=vec2(seed.x-.5+.3,seed.y-.35)*u*(.2+.9*seed.z);
      p.y-=.8*u*u*seed.x;
    }
    alpha=(tau<hit?.34:.42)*(1.-S(.80,1.,age))*S(.0,.06,age);tone=.36+.22*seed.x;size=.70;
  } else {
    // Slow dust everywhere.
    p=(e-.5)*vec3(7.,4.6,6.);
    p+=vec3(.25*sin(.11*t+9.*e.y),.18*sin(.13*t+8.*e.x),.25*cos(.09*t+7.*e.z));
    alpha=.30*pow(e.y,2.)+.05;tone=.30+.3*e.x;size=.55+.6*pow(e.z,9.);
  }
  vec3 view=shot(p);
  float d=distanceOf(view);
  view.xy+=vec2(.031*sin(cycling(29.)),.026*cos(cycling(22.)));
  o.p=view;o.tone=tone;o.size=size*clamp(focus/d,.4,2.);
  o.alpha=alpha*show*S(.25,.7,d);
  o.defocus=.10+.5*abs(log(d/focus));
  return o;
}
`;
