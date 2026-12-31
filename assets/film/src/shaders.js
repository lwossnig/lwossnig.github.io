import {depthLayers,landscape} from './depth.js';
import {figure,dustyAir} from './figure.js';
import {worlds} from './worlds.js';
import {dunes} from './dunes.js';
import {system} from './system.js';

export const vertex = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec4 a0;
layout(location=1) in vec4 a1;
layout(location=2) in vec4 a2;
layout(location=3) in vec4 a3;
layout(location=4) in vec4 a4;
layout(location=5) in vec4 a5;
layout(location=6) in vec4 b0;
layout(location=7) in vec4 b1;
layout(location=8) in vec4 b2;
layout(location=9) in vec4 b3;
layout(location=10) in vec4 b4;
layout(location=11) in vec4 b5;

struct Pack {vec4 a; vec4 b; vec4 c; vec4 d; vec4 e; vec4 f;};
struct Pearl {vec3 p; float tone; float size; float alpha; float defocus;};
uniform int current,following,pass,layer;
uniform float elapsed,phase,clockTime,centre,aspect,frameScale,pixel,day,quality;
uniform vec3 key;
uniform float loopSeconds,localTime;
uniform float then;
uniform highp sampler2D field,rock;
uniform highp sampler2D tracks;
uniform highp sampler2DShadow shadow,fromHull,toHull;
uniform int hulls;
uniform float dawn,direction;
uniform highp sampler2D impact;
out vec4 site;
out vec4 metal;
out vec3 surface;
const float TAU=6.2831853;
// Scenes with machines made of parts: the workshop and the clockwork.
bool crafted() {return current==8||current==9;}
float bell(float x){return exp(-x*x);}
float S(float a,float b,float t) {return smoothstep(a,b,t);}
mat2 rot(float a) {float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void turn(inout vec3 p,inout vec3 n,float yaw,float pitch,float roll) {
  p.xz=rot(-yaw)*p.xz; n.xz=rot(-yaw)*n.xz;
  p.yz=rot(pitch)*p.yz; n.yz=rot(pitch)*n.yz;
  p.xy=rot(roll)*p.xy; n.xy=rot(roll)*n.xy;
}
vec3 noise3(uint id) {
  uvec3 x=(id+17u)*uvec3(1597334677u,3812015801u,2798796415u);
  x=(x^(x>>16u))*2246822519u;
  return vec3(x^(x>>13u))/4294967296.;
}
vec3 sunSpace(vec3 p) {
  vec3 u=normalize(cross(vec3(0,1,0),key));
  return vec3(dot(p,u),dot(p,cross(key,u)),-dot(p,key))*.31;
}
float lightAt(vec3 p,vec3 n,float ao) {
  float light=max(0.,dot(n,key)), vis=1.;
  bool casts=crafted()||current==18;
  bool arriving=phase>0. && following==18;
  if (pass==0 && layer==0 && (casts||arriving)) {
    vec3 q=sunSpace(p)*.5+.5;
    q.z-=.0018+.0019*(1.-light);
    vis=texture(shadow,q);
    // Many lamps soften the shadows of the machines.
    if(crafted()) vis=.24+.76*vis;
  }
  // A narrow strip behind camera right separates the unlit silhouette.
  float rim=(1.-S(.035,.32,abs(n.z)))*(.31+1.08*max(n.x,0.));
  float bounce=.073+.11*max(0.,dot(n,vec3(.88,.31,.34)));
  float direct=1.20*S(.015,.975,light)*vis;
  return pow(ao,.84)*(bounce+direct)+rim;
}
`+dunes+figure+worlds+depthLayers+system+dustyAir+/* glsl */ `
`+landscape+/* glsl */ `
float smoother(float a,float b,float x) {
  float u=clamp((x-a)/(b-a),0.,1.);
  return u*u*u*(10.+u*(6.*u-15.));
}
float visibleAt(vec3 p,highp sampler2DShadow mesh) {
  vec2 xy=p.xy*frameScale+vec2(centre+.031*sin(TAU*29.*(clockTime/loopSeconds)),.026*cos(TAU*22.*(clockTime/loopSeconds)));
  vec2 uv=.5+.5*xy/vec2(aspect,1.);
  if(any(lessThan(uv,vec2(0))) || any(greaterThan(uv,vec2(1)))) return 1.;
  return texture(mesh,vec3(uv,.5-.105*p.z));
}

Pearl pose(Pack v,int id,float t,vec3 r) {
  Pearl o=Pearl(vec3(0),.65,1.,1.,0.);
  if (id==8||id==9) android(o,v,t,r);
  else if (id==16 || id==17) desert(o,v,t,r);
  else if (id==18) globe(o,v,t,r);
  else if (id==19) galaxy(o,v,t,r);
  return o;
}
void main() {
  vec3 r=noise3(uint(gl_VertexID)+uint(layer)*70289u);
  Pearl o;
  if(pass==5) {
    int cell=gl_VertexID/6,corner=gl_VertexID%6;
    int i=cell%208,j=cell/208;
    float x=float(i+int(corner==1||corner==4||corner==5))/208.;
    float y=float(j+int(corner==2||corner==3||corner==5))/136.;
    o=terrain(vec3(x,y,.0),true);
    surface=vec3(o.alpha,0.,0.);
    vec2 pos=o.p.xy*frameScale+vec2(centre,0.);
    gl_Position=vec4(pos.x/aspect,pos.y,-.21*o.p.z+.012,1.);
    return;
  }
  if(layer==2) {
    o=landscape(r);
    if ((hulls&1)!=0) o.alpha*=mix(visibleAt(o.p,fromHull),1.,S(.13,.39,phase));
    if ((hulls&2)!=0) o.alpha*=mix(1.,visibleAt(o.p,toHull),S(.63,1.,phase));
  } else {
    if(pass==0 && current==17 && phase>0.) {
      // Always stay on the ground. Re-sample the same curved horizon
      // at orbital resolution, with no particles travelling through air.
      float rank=noise3(uint(gl_VertexID)+82547u).x;
      float orbital=smoother(.23,.962,phase);
      if(rank<orbital) {
        o=pose(Pack(b0,b1,b2,b3,b4,b5),18,0.,r);
        if((hulls&2)!=0) o.alpha*=visibleAt(o.p,toHull);
        o.alpha*=S(rank,min(rank+.077,1.),orbital);
        float landfall=1.-S(.27,.709,phase);
        float dx=o.p.x+.43;
        float y=sqrt(max(0.,3.98*3.98-dx*dx))-3.57;
        o.p.y+=landfall*(.098-y);
        if(b0.w>.5) o.alpha*=S(.71,.988,phase);
      } else {
        o=pose(Pack(a0,a1,a2,a3,a4,a5),17,elapsed,r);
        if((hulls&1)!=0) o.alpha*=visibleAt(o.p,fromHull);
        o.alpha*=1.-S(max(.0,rank-.08),max(.00001,rank),orbital);
      }
    } else if(current==19 && phase>0. && pass==0) {
      Pearl a=pose(Pack(a0,a1,a2,a3,a4,a5),19,elapsed,r);
      Pearl b=pose(Pack(b0,b1,b2,b3,b4,b5),18,then,r);
      o=accrete(a,b,r,(hulls&2)!=0?visibleAt(b.p,toHull):1.);
    } else o=pose(Pack(a0,a1,a2,a3,a4,a5),current,elapsed,r);
  }
  if(layer==2 && current==18) o.alpha*=S(.0,1.45,localTime);
  surface=vec3(o.alpha,0.,o.p.z);
  vec2 xy=o.p.xy*frameScale;
  xy+=vec2(centre,0.)+float(layer==0)*vec2(.031*sin(cycling(29.)),.026*cos(cycling(22.)));
  gl_Position=vec4(xy.x/aspect,xy.y,-.21*o.p.z,1.);
  if(pass==6) {
    float valid=o.alpha;
    if(layer==2) valid*=1.-step(.565,r.z);
    else if(current==16 || current==17) valid*=float(resting);
    else if(crafted()) valid*=step(.2,o.alpha);
    else if(current==18) {
      float rim=length(o.p.xy);
      valid*=float(a0.w==0.)*S(.79,.89,rim)*S(-.07,.058,o.p.z);
    }
    site=vec4(gl_Position.xy,o.tone,valid);
    return;
  }
  if (pass!=0) {
    if (pass==1) gl_Position=vec4(sunSpace(o.p),1.);
    else gl_Position.z+=.0036;
    return;
  }
  bool sand=current==16 || current==17;
  if(dawn<1.) {
    vec2 at=gl_Position.xy;
    float landed=textureLod(impact,.5+.5*at,0.).r;
    float first=landed-.015-.036*min(o.tone,1.);
    float front=S(first,min(.99,first+.218),dawn);
    float glimmer=S(.016,.64,dawn)*.178*S(.55,1.15,o.tone);
    front=max(front,glimmer*S(-.97,-.47,at.y));
    float light=.5+.5*sin(7.*at.x+3.*at.y);
    float morning=.28+.109*at.y+.057*light-.071*min(o.tone,1.);
    bool sky=sand?heaven:r.z>=.693;
    if(layer==0 && !sand) {
      sky=true;
      // The first stripe of light climbs from the base of the casting.
      if(current==19) morning=.407+.111*at.y+.067*sin(3.*at.x-2.*at.y);
    }
    float rise=S(morning,min(.998,morning+.67),dawn);
    float sun=sky?rise:max(front,rise);
    if(direction<0.) {
      // The lee of the gust goes dark behind the grains. The last low
      // ridge loses detail into shadow before the seed comes to rest.
      float blow=sand||crafted()?1.:-1.;
      float sweep=.406-.161*blow*at.x+.095*at.y+.057*sin(4.31*at.x+2.6*at.y);
      float left=S(sweep-.348,sweep+.477,dawn);
      float thread=S(landed-.18,landed+.221,dawn);
      sun=mix(left,thread,(sand?.74:.46));
      sun*=S(.0,.27,dawn);
      sun=mix(sun,1.,S(.74,.991,dawn));
    }
    // Each grain takes its own light from local incidence and contact.
    // The low source travels for the full joint, even on the near slope.
    sun*=.32+.68*S(.022,.994,dawn);
    // The android brings its own beginning and end.
    if(crafted() && layer==0) sun=1.;
    o.alpha*=sun;
    o.size*=.61+.39*sun;
    o.tone+=.31*sun*(1.-sun)*2.;
  }
  float tone=clamp(o.tone,0.,1.35);
  if(layer==0) tone=clamp(1.08*tone-.026,0.,1.3);
  bool solid=crafted() || sand || current==18;
  float inverse=solid?1.:current==19 && layer==0?landed:0.;
  // A print retains small graphite dots at the key. Dot area carries the
  // broad tone curve, while reflected highlights remain on individual beads.
  float printTone=1.-S(.09,1.24,tone);
  float ink=mix(tone,mix(.035+.99*tone,.38+.67*printTone,inverse),day);
  if(layer>0) {
    float density=.128+.916*(1.-S(.0,1.26,tone));
    ink=mix(tone,density,day);
  }
  float shade=mix(.26,1.,S(-.64,.18,gl_Position.x));
  if(layer>0) shade=mix(.12,.89,shade);
  shade=mix(1.,shade,S(.94,1.44,aspect));
  float diameter=(.77+1.03*r.y+.92*pow(r.z,13.))*pixel*quality*o.size*(.58+.73*ink);
  if(day>.5 && layer==0) {
    float engraving=.685+.555*printTone;
    diameter*=mix(1.,engraving,inverse);
  }
  // A faint defocused bead used to spend hundreds of fragments on the
  // invisible outskirts of the disc. Bound the footprint relative to
  // its optical core. Energy is normalised with the new area below.
  float blur=min(8.,o.defocus*o.defocus*1.76)*pixel;
  blur=min(blur,1.22+.76*diameter);
  // Strongly defocused subpixel grains do not need a full bokeh disc.
  // Preserve their integrated light, and leave hero beads unrestricted.
  if(blur>diameter) blur=mix(blur,min(blur,.84+.56*diameter),S(.0,2.,blur-diameter));
  if(o.alpha<.003 || diameter<.082) {
    gl_Position=vec4(3.,3.,3.,1.); gl_PointSize=1.; metal=vec4(0.); return;
  }
  float point=max(1.65,sqrt(diameter*diameter+blur*blur)+.65);
  float energy=min(1.,diameter*diameter/(point*point)*1.65);
  gl_PointSize=point;
  metal=vec4(ink,energy*o.alpha*shade,blur/point,point);
  if (metal.y<.004 || o.alpha<.001) gl_Position=vec4(3.,3.,3.,1.);
}
`;

export const fragment = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
in vec4 metal;
in vec3 surface;
uniform float day,frameWidth; uniform int pass;
out vec4 color;
void main() {
  if (pass!=0) {
    if (surface.x<.18) discard;
    color=vec4(0.);
    return;
  }
  vec2 q=gl_PointCoord*2.-1.;
  float d=dot(q,q);
  if (d>1.) discard;
  float z=sqrt(1.-d);
  vec3 n=vec3(q.x,-q.y,z);
  float l=max(0.,dot(n,vec3(-.51,.59,.625)));
  float spec=max(0.,dot(n,vec3(-.30,.32,.898)));
  float s2=spec*spec,s4=s2*s2,s8=s4*s4,s16=s8*s8;
  spec=s16*s16*s8*s4*s2;
  float horizon=(n.y+.16)*8.;
  float band=.24*exp(-horizon*horizon);
  float reflection=.445+.76*l+.36*(1.-z)*(1.-z)-band;
  float soft=clamp(metal.z,0.,1.);
  float al=1.-smoothstep(max(.0,1.-2.1/metal.w),1.,sqrt(d));
  al=mix(al,1.-smoothstep(.0,1.,d),soft);
  float diffuse=mix(.98,reflection,smoothstep(1.9,5.,metal.w)*(1.-soft));
  float glint=spec*(1.-soft)*smoothstep(.05,.53,metal.x);
  float silver=(.034+metal.x*1.13)*diffuse+glint*.98;
  float graphite=1.-(.035+1.23*metal.x)*(1.38-.57*diffuse)+glint*.73;
  float value=mix(silver,graphite,day);
  float exposure=.742+.258*smoothstep(.5,.692,gl_FragCoord.x/frameWidth);
  value=mix(mix(.017,.98,day),value,exposure);
  color=vec4(vec3(value),al*metal.y*(.38+.62*min(1.,metal.x*1.8)));
}
`;
