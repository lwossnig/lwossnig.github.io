// Wind over a sand bed, shared by the two desert interludes.
//
// Every grain owns a patch of ground. The camera passes over it, so the
// surface never slides under the pearls. Three groups move with the wind:
//   creep    grains on the bed roll slowly downwind
//   streams  ribbons a few hand widths wide run along the local wind
//   plumes   sand that leaves a crest and falls behind it
// The local wind is the prevailing wind, turned by eddies and by the relief:
// it speeds up on the windward slope and runs along the foot of a lee slope.
export const dunes=/* glsl */ `
uniform float wind,travel,fine;
bool heaven=false,resting=false;
const float BANDS=23.,WINDOW=1.3;
// A tall window shows more ground in front of the camera. There the sand
// begins closer to the viewer, and the bands are a little wider.
float upright() {return 1.-S(.45,1.,frameScale);}
float nearest() {return mix(1.34,current==16?.50:.92,upright());}
float pacing() {return mix(1.2,current==16?1.228:1.21,upright());}

// Camera track in the axes of the view: x to the right, y into the picture.
vec2 track() {
  if(current==16) return vec2(1.72+.050*travel,1.9+.021*travel);
  return rot(-.28)*vec2(49.6+.43*travel,54.+1.19*travel);
}
float halfSpan() {
  float usual=max(1.12,aspect+(current==16?.30:.04));
  // The second desert lies to the right of the subject.
  if(current==16) usual=max(usual,aspect/frameScale-centre+.66);
  return (usual+.06)/1.38;
}

// Position of a grain relative to the camera. One band covers a fixed ratio
// of distances and wraps at its edges, where the grains are transparent.
vec2 patchOf(vec2 s,float band,vec2 o,float dice,out float seen) {
  float step1=pacing(),w=nearest()*pow(step1,band),far=w*pow(step1,WINDOW);
  float depth=far-w,wide=2.*halfSpan()*far;
  vec2 p=vec2(wide*(fract(s.x-o.x/wide)-.5),w+depth*fract(s.y-o.y/depth));
  float e=log(p.y/w)/log(step1);
  float edge=min(e,WINDOW-e)/(WINDOW-1.);
  seen=S(dice-.12,dice+.12,clamp(edge*1.24-.12,0.,1.12));
  return p;
}

float brink(float z) {
  return -.24+.50*z-.0135*max(0.,z-6.)*max(0.,z-6.)+.34*sin(.74*z+.3)+.07*sin(2.3*z);
}
float summit(float z) {
  return .62+2.62*S(1.,7.6,z)*(1.-.62*S(8.8,17.,z))+.17*sin(.93*z+1.)+.05*sin(2.9*z);
}
// Height, then the slope along x and y (uphill is positive), then openness.
float monument(vec2 w,out float d) {
  float top=summit(w.y);
  d=w.x-brink(w.y);
  float e=-d/(3.5*pow(top,.62));
  float body=d<0.?top*(1.-.13*e-.87*S(0.,1.,e)):top-.64*d;
  return max(0.,body)*(1.-S(19.,27.,w.y))*S(-1.,.3,w.y);
}
float swell(vec2 w) {
  vec4 h=textureLod(field,w/128.+vec2(.61,.13),0.);
  vec4 s=textureLod(field,w/47.+vec2(.15,.71),0.);
  float far=S(6.,30.,w.y);
  return h.r*(1.1+3.1*far)+s.r*(.55+.45*far)-.55-1.05*far;
}
vec4 bedAt(vec2 w,float climb) {
  if(current==16) {
    float d,k,e=.012+.006*w.y;
    vec2 dx=vec2(e,0.),dy=vec2(0.,e);
    float m=monument(w,d),mx=monument(w+dx,k),my=monument(w+dy,k);
    float cover=1.-S(.05,.9,m);
    float g=swell(w)*cover,gx=swell(w+dx*4.)*cover,gy=swell(w+dy*4.)*cover;
    vec4 fine=textureLod(field,rot(.4)*w/15.,0.);
    float grit=.16*(fine.r-.45)*(.35+.65*S(.0,.8,abs(d)));
    vec2 slope=vec2(mx-m,my-m)/e+vec2(gx-g,gy-g)/(4.*e)+.34*rot(-.4)*(fine.gb-.5)*S(.02,.5,abs(d));
    return vec4(m+g+grit,slope,.45+.55*fine.a);
  }
  vec2 q=rot(.28)*w;
  vec4 h=textureLod(field,q/128.,0.);
  vec4 s=textureLod(field,q/62.+vec2(.35,.21),0.);
  vec4 b=textureLod(field,q/195.+vec2(.30,.49),0.);
  vec4 f=textureLod(field,q/17.+vec2(.11,.67),0.);
  vec2 slope=(2.*h.gb-1.)*.69+(2.*s.gb-1.)*.59+(2.*b.gb-1.)*.36+(2.*f.gb-1.)*.21;
  vec4 o=vec4(h.r*5.5+s.r*2.25+b.r*4.4,slope,h.a*s.a*(.7+.3*f.a));
  o.x+=.27*(f.r-.4);
  return o;
}
vec2 uphill(vec4 b) {return current==16?b.yz:rot(-.28)*b.yz;}

// Unit direction of the wind close to the ground, and its relative speed.
vec2 breeze(vec2 w,vec4 b,out float pace) {
  float t=wind;
  vec2 q=w-vec2(.27,.08)*t;
  float broad=sin(.33*q.x+.41*q.y+1.4*sin(.21*q.y-.13*q.x+.07*t));
  float local=sin(.93*q.x-.71*q.y+1.7*sin(.52*q.y+.13*t));
  float small=sin(2.7*q.x+2.1*q.y-.5*t+1.2*sin(1.7*q.y));
  float a=current==16?.10+.24*broad+.20*local+.16*small:
    .22+.86*broad+.44*local+.21*small;
  vec2 d=vec2(cos(a),sin(a)),up=uphill(b);
  float rise=dot(up,d);
  float lee=S(.10,.52,-rise);
  vec2 along=vec2(-up.y,up.x)/max(.001,length(up));
  if(dot(along,d)<0.) along=-along;
  d=normalize(mix(d,along,(current==16?.35:.74)*lee));
  pace=(.82+.52*clamp(rise,-.7,.9))*(.86+.20*local);
  return d;
}
// Patches of stronger wind that travel over the dunes.
float squall(vec2 w) {
  vec2 q=w-vec2(.58,.15)*wind;
  float a=sin(.62*q.x+.37*q.y+1.1*sin(.44*q.y))+.62*sin(1.31*q.x-.86*q.y+.9*sin(.7*q.x));
  return S(-.75,1.05,a);
}

// Wind ripples: short windward faces, defects where two trains meet.
float ripples(vec2 w,float relief) {
  vec2 q=current==16?w:rot(.12)*w;
  float bend=.62*sin(.71*q.y+.4*q.x)+.21*sin(1.9*q.y-.8*q.x)+.05*sin(6.1*q.y+2.*q.x);
  float defect=atan(sin(1.9*q.y+.6*q.x),cos(1.1*q.x-.7*q.y)+.35);
  return 66.*(q.x+bend*.52)+defect+3.*relief-1.35*wind;
}
float climbing() {return current==17?S(10.25,18.,elapsed):0.;}

float eye(vec2 o) {
  if(current==16) return 1.93+.012*travel;
  return 2.+bedAt(o,0.).x-.27*(textureLod(field,rot(.28)*o/17.+vec2(.11,.67),0.).r-.4);
}
// Perspective shared by all sand. p.x is relative to the subject.
vec3 view(vec2 p,float height,vec2 o,float climb) {
  float xx=1.38*p.x/p.y,x=xx-(current==16?.62:centre);
  float dx=x+.43,arc=sqrt(max(0.,3.98*3.98-dx*dx))-3.57;
  float horizon=current==16?-.36:mix(.15,arc+.06,S(0.,.66,climb));
  return vec3(x,horizon+(height-eye(o)-climb*23.)*1.38/p.y,1.-.39*log(p.y));
}
vec2 ground(vec2 p,vec2 o,float climb) {return vec2(p.x/(1.+1.85*climb),p.y)+o;}

// Light on the bed. Moving sand takes the light of the ground below it.
float sunOn(vec2 w,vec4 b,float z,float face,out float crest) {
  vec2 s=b.yz;
  if(current==16) {
    float d;
    monument(w,d);
    vec3 n=normalize(vec3(-s.x,1.,-s.y));
    crest=bell((d+.03)/(.018+.010*z))*S(.5,1.6,b.x)*(1.-S(19.,26.,w.y));
    float light=max(0.,dot(n,normalize(vec3(-.80,.34,.42))));
    light=clamp(1.72*light+.30*face*S(.06,.4,light),.03,1.3);
    light*=1.-.55*S(.02,.5,d)*S(.25,.5,-s.x);
    // On paper an open slope lets the dark streams stand out.
    return mix(light,.42+.72*light,day);
  }
  crest=S(.02,.28,s.x)-S(.41,.66,s.x);
  return clamp(.58+1.12*s.x+.27*face+.40*s.y,.04,1.25);
}
float groundTone(vec2 w,vec4 b,float z) {
  float crest,light=sunOn(w,b,z,0.,crest);
  return .142+.86*light*(.4+.6*b.w)+.12*crest;
}

void bedGrain(inout Pearl o,vec4 a,vec3 r) {
  float climb=climbing(),seen=1.;
  vec2 origin=track(),p;
  bool hull=pass!=0 && pass!=6;
  if(hull) {
    float z=nearest()*pow(99./nearest(),a.y);
    p=vec2((a.x-.5)*2.*halfSpan()*z,z);
  } else p=patchOf(a.xy,a.z,origin,r.x,seen);
  p*=1.+4.6*climb*S(1.,3.,p.y);
  vec2 w=ground(p,origin,climb);
  vec4 b=bedAt(w,climb);
  float lift=0.,gust=0.,hopping=0.,age=1.;
  if(!hull) {
    float pace,power=squall(w);
    vec2 d=breeze(w,b,pace);
    // Grains on the bed roll one hand width downwind and start again.
    float turn=fract(a.w*7.3+wind*(.085+.05*r.y));
    float reach=(.045+.05*r.z)*sqrt(p.y);
    if(r.y>.80) {
      // Saltation: low ballistic hops in the direction of the local wind.
      hopping=1.;
      turn=fract(a.w*7.3+wind*(.42+.32*r.z));
      reach=(.10+.55*pow(r.z,3.))*pow(p.y,.6)*(.4+.6*power);
      lift=4.*turn*(1.-turn)*reach*(.07+.14*r.x*r.x)*(1.-.9*climb)*(current==16?.22:1.);
      gust=power;
    }
    age=S(0.,.16,turn)*(1.-S(.80,1.,turn));
    p+=d*reach*(turn-.5);
    w=ground(p,origin,climb);
    b=bedAt(w,climb);
  }
  float z=p.y;
  float ripple=ripples(w,b.x),fineness=1.-S(7.,19.,z);
  o.p=view(p,b.x+lift+.010*sin(ripple)*fineness,origin,climb);
  resting=hopping==0.;
  float face=cos(ripple)+.35*cos(2.*ripple+.7),crest;
  float light=sunOn(w,b,z,face*fineness,crest);
  float sheet=S(.35,1.,squall(w*1.7+4.))*.10;
  o.tone=(.142+.86*light*(.4+.6*b.w)+.24*crest+sheet)*(.88+.22*r.y);
  o.tone+=hopping*(.10+.22*gust);
  o.size=1.44*clamp(2.55/sqrt(z),.74,1.32)*(1.-.12*hopping)+.55*crest*float(current==16);
  o.size*=fine*(1.+.31*climb)*(1.-.30*hopping);
  // Dots per area rise with distance inside a band. Balance the ink.
  if(!hull) o.alpha*=seen*mix(1.,age,.9);
  o.alpha*=mix(1.,.45+.55*gust,hopping);
  o.defocus=.27*abs(log(z*.20));
  o.alpha*=1.-S(62.,88.,z/(1.+4.6*climb));
  if(climb>0.) {
    float arc=sqrt(max(0.,3.98*3.98-(o.p.x+.43)*(o.p.x+.43)))-3.57;
    o.tone+=.39*climb*bell((o.p.y-arc+.031)/.021);
  }
}

// A stream is one path through the wind field. Its pearls run along the
// path one behind the other, so the whole ribbon bends with the relief.
// Behind a crest the pearls keep part of their height.
const uint THREAD=768u;
Pearl streamer(uint id,vec3 r) {
  // Nine ribbons run side by side in one gust and share its life.
  uint s=id/THREAD,g=s/9u;
  vec3 a=noise3(g+911u);
  float life=mix(4.2,8.5,a.x),clock=wind/life+7.*a.y+40.;
  float turn=floor(clock),age=clock-turn;
  vec3 c=noise3(g*13u+uint(turn)*52361u+7001u);
  vec3 e=noise3(s*7u+uint(turn)*30161u+433u);
  age=clamp(age*1.18-.18*e.y,0.,1.);
  vec2 origin=track();
  float seen,climb=climbing();
  vec2 p=patchOf(c.xy,floor(pow(c.z,1.3)*(BANDS-3.)),origin,.5,seen);
  float z0=p.y;
  float len=(.55+1.25*e.x)*pow(z0,.74);
  p.x-=.45*len;
  p+=(vec2(e.z,noise3(s+61u).x)-.5)*vec2(1.3,1.9)*pow(z0,.70);
  p.y=max(p.y,1.1);
  float speed=(.40+.24*e.y)*pow(z0,.42);
  float u=fract((float(id%THREAD)+r.x)/float(THREAD)+wind*speed*(.88+.24*r.y)/len);
  vec2 w=p+origin,d;
  vec4 b=bedAt(w,0.);
  float power=squall(w),pace,air=b.x,top=b.x,ds=len*u/8.,fast=1.;
  for(int i=0;i<8;i++) {
    d=breeze(w,b,pace);
    w+=d*ds*pace;
    b=bedAt(w,0.);
    air=max(b.x,air-(current==16?1.1:.27)*ds*pace);
    fast=mix(fast,pace,.3);
  }
  // Three strands cross each other inside the ribbon.
  float strand=floor(3.*fract(r.z*61.));
  float width=(.014+.046*u)*sqrt(z0)*(.6+.9*e.z);
  float side=width*(.78*sin(TAU*strand/3.+4.6*u-1.1*wind+6.*a.z)+.42*(r.y+fract(r.z*17.)-1.)*abs(r.y+fract(r.z*17.)-1.));
  w+=vec2(-d.y,d.x)*side;
  b=bedAt(w,0.);
  float aloft=max(0.,air-b.x);
  float hop=fract(u*len*2.3+r.y*9.);
  float skim=.012+(current==16?.030:.075)*pow(r.z,2.5)*sqrt(z0)*4.*hop*(1.-hop)+.02*u;
  p=w-origin;
  Pearl o=Pearl(vec3(0),.7,1.,0.,0.);
  if(p.y<1.05) return o;
  o.p=view(p,max(air,b.x)+skim,origin,0.);
  float pulse=.62+.38*sin(9.*u-2.6*wind*speed/len*3.+TAU*c.x);
  float ends=S(0.,.12,u)*(1.-S(.70,1.,u))*pow(sin(3.14159*age),.5);
  // Little sand moves down a steep lee slope, and it should not look like water.
  float sink=current==16?0.:S(.24,.58,(top-b.x)/(len*u+.25));
  // Not every gust blows at once, and close to the viewer the sand is calm.
  float blows=1.-S(.52,.60,a.z);
  float strength=(.38+.46*power)*pulse*clamp(fast,.4,1.)*(1.-.82*sink)*blows;
  strength*=.42+.58*S(1.6,4.6,p.y);
  // A stream is the same sand in the same light, a little brighter where it
  // is dense. It never shines by itself.
  float below=groundTone(w,b,p.y);
  o.tone=mix(min(.80,below*(1.04+.30*strength)+.055*strength),.30-.16*strength,day);
  o.size=clamp(2.7/sqrt(p.y),.70,1.45)*(.94+.26*strength)*mix(1.,fine,.6);
  o.alpha=seen*ends*S(.05,.40,strength)*(1.-.35*S(0.,.5,aloft))*mix(.74,.66,day)*(1.-S(40.,62.,p.y))*(1.-S(0.,.4,climb));
  o.defocus=.22*abs(log(p.y*.20))+.25*S(.1,.8,aloft);
  return o;
}

// Follow the wind from a random point to the highest ground ahead. Sand
// leaves the brink there, spreads in the wake and settles on the lee side.
Pearl plume(uint id,vec3 r) {
  uint s=id/12u;
  vec3 a=noise3(s+50021u);
  float life=mix(2.6,5.2,a.x),clock=wind/life+5.*a.y+40.;
  float turn=floor(clock),age=clock-turn;
  vec3 c=noise3(s*17u+uint(turn)*41143u+211u);
  vec2 origin=track(),d;
  float seen=1.,pace,climb=climbing(),u=fract(r.x+wind*(.16+.08*a.z));
  vec2 w;
  vec4 b;
  float drop,z0;
  if(current==16) {
    // The brink of the large dune is known. Nearer parts get more grains.
    float z=1.5*pow(12.5,c.x);
    w=vec2(brink(z)-.02,z);
    b=bedAt(w,0.);
    z0=max(1.1,z-origin.y);
    drop=S(.6,1.5,b.x);
    d=vec2(1.,.12);
  } else {
    vec2 p=patchOf(c.xy,floor(c.z*(BANDS-5.)),origin,.5,seen);
    z0=p.y;
    w=p+origin;
    b=bedAt(w,0.);
    vec2 best=w;
    float high=b.x,ds=.17*pow(z0,.7);
    vec4 k=b;
    for(int i=0;i<8;i++) {
      d=breeze(w,b,pace);
      w+=d*ds;
      b=bedAt(w,0.);
      if(b.x>high) {high=b.x;best=w;k=b;}
    }
    w=best;b=k;
    d=breeze(w,b,pace);
    vec4 after=bedAt(w+d*.42*sqrt(z0),0.);
    drop=S(.05,.36,(b.x-after.x)/sqrt(z0));
  }
  vec4 k0=b;
  float power=squall(w);
  // Bursts leave the crest one after the other.
  float burst=.30+.70*S(.1,.9,.5+.5*sin(1.9*w.y+1.1*w.x-1.7*wind+2.*a.z));
  float reach=(.62+1.75*r.y*r.y)*pow(z0,.58)*(.60+.4*power);
  float high=b.x+.02+(.05+.30*pow(r.z,2.2))*sqrt(z0)*.62*(u*(1.6-u))*(.50+.5*power)-.30*u*u*reach*(1.-r.z);
  float curl=5.1*u-2.3*wind+2.3*w.y;
  vec2 v=w+d*reach*u+vec2(-d.y,d.x)*(.05+.22*u)*sqrt(z0)*sin(curl+4.*r.z)*.42;
  high+=.075*sqrt(z0)*u*sin(1.3*curl+5.*r.y);
  vec4 under=bedAt(v,0.);
  Pearl o=Pearl(vec3(0),.7,1.,0.,0.);
  vec2 p=v-origin;
  if(p.y<1.05) return o;
  o.p=view(p,max(high,under.x+.01),origin,0.);
  float strength=drop*burst*(.42+.36*power);
  // Thin sand in the air is lit from the side, so it is brighter than the
  // shaded slope behind it, but not brighter than the sunlit one.
  float below=groundTone(w,k0,z0);
  o.tone=mix(min(.78,.20+.52*below+.14*strength*(1.-.5*u)),.32-.16*strength,day);
  o.size=clamp(2.4/sqrt(p.y),.66,1.35)*(.66+.38*r.x)*fine;
  o.alpha=seen*strength*S(0.,.05,u)*pow(1.-u,1.35)*pow(sin(3.14159*age),.45)*
    (1.-S(30.,55.,p.y))*(1.-S(0.,.4,climb));
  o.defocus=.20*abs(log(p.y*.20))+.34*u;
  return o;
}
`;
