// The original shot IDs keep their wind and orbital phases. Row 1 is the returning dune.
export const places={
  1:[-.125,.83,.62,.65],
  8:[-.14,.89,.91,.46],
  9:[-.14,.89,.91,.46],
  16:[-.42,.92,.43,.20],
  17:[.15,1.,.72,.21],
  18:[-.87,0,0,0],
  19:[-1.,0,0,0],
};
export const skies={
  1:[-.46,.29,.25,.19],
  8:[.14,.155,.738,-.34],
  9:[.14,.155,.738,-.34],
  16:[-.23,.61,.23,-.31],
  17:[1.80,.0,.677,-.39],
  18:[-1.32,.218,.296,-.35],
  19:[-2.45,.13,.27,-.91],
};
export const companions={
  1:[1.99,.2,.08,0],
  8:[1.41,.383,.146,0],
  9:[1.41,.383,.146,0],
  16:[.123,.82,.086,0],
  17:[.667,.441,.153,0],
  18:[.28,.59,.09,0],
  19:[1.68,.43,.08,0],
};

export const depthLayers=/* glsl */ `
uniform vec4 land,planetSky,companion;

float cycling(float cycles) {return TAU*cycles*(clockTime/loopSeconds);}
float skyTime() {return clockTime>loopSeconds-16.?clockTime-loopSeconds:clockTime;}
float gust(float t) {
  return land.z*(.64+.27*sin(.89*t+.89*sin(t*.27))+.21*sin(.31*t));
}
float groundLevel(float x) {
  float t=skyTime();
  return -.61+.054*sin(3.13*x+.066*t)+.027*cos(6.22*x+.081*t);
}
// The ridge profile has a short slip face and a slower convex shoulder.
// Its projected gradient drives the key, secondary ridges and saltation.
vec3 ridge(float x,float z,float t) {
  float h=.29*x+.12*z+.036*t;
  float a=.72*x+.39*z+.48*sin(h*2.)+.89*sin(.106*z+.02*t);
  float q=sin(a+.69*sin(a-.66));
  float crest=pow(max(0.,q),4.);
  return vec3(.73*q+.62*crest+.29*sin(h),cos(a+.69*sin(a-.66)),crest);
}
Pearl terrain(vec3 r,bool hull) {
  float t=skyTime(),g=gust(t);
  float z=1.49*exp(4.23*r.y);
  float x=(r.x-.5)*2.24*max(aspect,1.18);
  float wx=x*z*.68;
  float wz=z+.207*t;
  vec2 q=rot(.28)*vec2(wx,wz)+vec2(48.+t*.13,51.);
  vec4 h=textureLod(field,q/128.,0.);
  vec4 s=textureLod(field,q/52.+vec2(.35,.21),0.);
  vec4 b=textureLod(field,q/191.+vec2(.3,.49),0.);
  vec3 horn=ridge(wx,wz,t);
  float windward=bell((x-centre+.13)/.38)*bell((z-5.4)/1.04);
  // A travelling slip face cuts across the foreground. Its two slopes
  // meet along a sharp curved edge rather than a sinusoidal height band.
  float line=x-.28+.71*sin(.087*t)+.098*sin(.22*t);
  float knife=z-4.21-1.41*line-.48*sin(3.3*line+.061*t);
  float scarp=exp(-abs(knife)*(knife<0.?2.6:.51));
  float blade=bell(knife/.104);
  float v=(h.r-.49)*2.8+(s.r-.47)*1.54+(b.r-.47)*3.35+.64*horn.x;
  float breadth=land.y*S(3.8,10.5,z);
  float amp=mix(.042,.94,breadth);
  float ripple=wx*68.+4.72*sin(.86*wz+.54*wx)+17.*s.r+
      .83*sin(37.*h.r)+3.71*sin(.54*wz+1.34*wx+7.*b.r)-.71*t;
  float lip=.016*cos(ripple)*min(1.,7./z);
  float altitude=land.x-(land.x+.64)*5.45/z+1.53*(v*amp+lip)/z;
  altitude+=.034*windward+.046*sin(x*4.5+.064*t)*bell((z-4.1)/1.42);
  // Contact shelf under the monument, with a low windward drift.
  float shelf=bell((z-5.56)/1.21);
  altitude=mix(altitude,groundLevel(x-centre)+.018+.053*windward+.10*(z-5.56)+lip*.7,shelf);
  altitude+=.096*scarp*(1.-.76*windward);
  float edge=horn.z*(.42+.58*h.a);
  float slope=(h.g-.5)*1.51+(s.g-.5)*1.08+(b.g-.5)*.93+.39*horn.y;
  float grit=r.z;
  float hop=fract(.67*r.x+37.9*grit+.67*t+.21*sin(.6*t+wx));
  float airborne=hull?0.:S(.806,.916,grit);
  float plume=pow(.5+.5*sin(.872*wz-1.43*t+sin(1.84*wx-.32*t)),3.);
  float lift=4.*hop*(1.-hop)*airborne*g*(.041+1.42*edge+.48*windward+.46*blade)*(.59+plume);
  altitude+=lift*1.64/z;
  x+=hop*airborne*g*(.51+1.17*edge)/z;
  float warm=clamp(.35+1.08*slope+.13*cos(ripple)+.21*horn.y,.027,1.12);
  float dust=bell((altitude-land.x)/.194)*land.w;
  float sun=(.14+.92*warm)*(.41+.59*h.a*s.a)+.34*edge+.09*dust;
  float reflectance=.46+.54*pow(.5+.5*cos(ripple-.62),3.);
  float spark=pow(fract(81.43*grit+sin(wx)),18.);
  float glaze=(.54+.46*reflectance)*(.72+.28*cos(1.7*line));
  float warmFace=scarp*mix(.09,.66,S(-.16,.31,knife));
  float tone=(sun*glaze+.34*sun+.69*spark+.74*lift+.4*plume*airborne+
    .96*blade+.57*warmFace);
  if(land.y<.72) {
    vec2 cell=vec2(wx,wz)*2.7+.18*sin(vec2(wz,wx)*5.3);
    float crack=abs(sin(cell.x+.84*cos(cell.y))+cos(1.37*cell.y+.48*sin(cell.x)));
    tone*=1.-.74*bell(crack/.093)*(1.-S(.41,.72,land.y));
  }
  float contact=bell((x-centre)/.49)*bell((altitude+.44)/.125);
  tone*=1.-.63*contact;
  float distance=S(18.,76.,z);
  tone=mix(tone,.27+.31*warm,distance*(.52+.29*land.w));
  float size=1.58*clamp(2.81/sqrt(z),.48,1.85)+.47*airborne+.73*spark+.62*blade;
  // Smooth compression, preserving fine graphite specks even on the
  // most exposed lee slope. Modulate the troughs with travelling ripples.
  float foreground=1.-S(5.,12.,z);
  float stipple=.5+.5*cos(ripple+1.88*sin(.66*wz));
  float lit=.113+.79*(1.-exp(-1.36*tone))+.126*stipple;
  float dark=.073+.71*tone+.093*stipple+.293*blade;
  tone=mix(tone,mix(dark,lit,day),foreground);
  size*=1.+foreground*(.078+.128*day);
  float alpha=1.-S(73.,102.,z);
  return Pearl(vec3(x-centre,altitude,clamp(.73*log(5.6/z)+lift,-2.,1.47)),tone,size,alpha,.22*abs(log(z*.12)));
}
// Every label belongs to the same orbital system, even behind a crest.
// The nearer satellite hides the corresponding patch of the primary.
Pearl satellite(vec3 r,int index) {
  float t=skyTime();
  vec2 origin=planetSky.xy+vec2(.06*sin(t*.033),.037*sin(t*.076));
  vec2 c=origin;
  float radius=planetSky.z,phaseSun=planetSky.w;
  float z=-2.84;
  float rise=S(62.,78.,t)*(1.-S(78.,87.,t));
  origin.y+=rise*.248;
  c=origin;
  float orbit=.038*t+.67;
  vec2 moon=vec2(1.49*cos(orbit),.65*sin(orbit));
  float satelliteSize=.173+.069*cos(orbit);
  float a=TAU*r.x;
  vec2 q=sqrt(r.y)*vec2(cos(a),sin(a));
  float ringAge=companion.w;
  float tilt=.22+.18*sin(t*.025);
  float cover=1.;
  if(index==0) {
    if(sin(orbit)>0.) cover=S(satelliteSize-.008,satelliteSize+.006,length(q-moon));
    if(r.z>.838 && ringAge>.0) {
      float radial=1.135+(.41+1.13*ringAge)*r.y+.016*sin(473.*r.y);
      vec2 disk=rot(tilt)*vec2(cos(a),.224*sin(a))*radial;
      float gap=1.-.93*bell((radial-1.49)/.034);
      float front=sin(a)<0.?1.:S(.995,1.005,length(disk));
      float f=S(.0,.18,ringAge)*S(.838,.851,r.z);
      q=mix(q,disk,f);
      float shine=.42+.20*cos(81.*radial)+.21*sin(211.*radial);
      return Pearl(vec3(origin+radius*q-vec2(centre,0.),z-.21*sin(a)),shine,
        1.22,gap*front*S(land.x-.04,land.x+.17,origin.y+q.y*radius)*f,.45);
    }
  } else if(index==1) {
    c+=moon*radius;
    radius*=satelliteSize;
    phaseSun+=.25;
    if(sin(orbit)<0.) cover=S(.992,1.005,length(moon+satelliteSize*q));
    z=-2.54;
  } else {
    c=companion.xy+.047*vec2(cos(.031*t),sin(.064*t));
    radius=abs(companion.z);
    phaseSun=-.58+.24*sin(.045*t);
    z=-3.21;
  }
  vec3 n=vec3(q,sqrt(max(0.,1.-dot(q,q))));
  vec2 uv=vec2(atan(n.z,n.x)/TAU+.003*t,.5+asin(clamp(n.y,-1.,1.))/3.14159265);
  vec4 h=textureLod(rock,uv,0.);
  vec3 keyDir=normalize(vec3(-.82,.41,phaseSun));
  float lit=max(.0,dot(normalize(n+.56*vec3(h.gb-.5,0.)),keyDir));
  float limb=pow(r.y,18.);
  float latitude=dot(q,vec2(-sin(tilt),cos(tilt)));
  float bands=.082*sin(36.*latitude+2.1*h.r)+.104*cos(88.*latitude+.36*q.x);
  float shade=.073+lit*(.49+.67*h.a+bands*ringAge)+limb*(.34+.12*n.y);
  if(index==2 && companion.z<0.) {
    c.y=land.x+.049+.017*sin(.11*t);
    float mist=S(.04,.94,r.y);
    shade=1.14-.59*mist;
    q*=.94+1.44*pow(r.y,3.);
    cover*=(1.-S(.065,1.,r.y))*(.48+.32*S(-.12,.29,q.y));
  }
  vec2 sky=c+radius*q;
  float haze=S(land.x-.08,land.x+.22,sky.y);
  float size=clamp(radius*5.7,.76,2.48);
  if(index==1) size*=1.21;
  if(index==2 && companion.z<0.) size=.97+.29*r.y;
  if(index==0 && radius>.47) size*=1.15;
  return Pearl(vec3(sky-vec2(centre,0.),z+.12*n.z),shade,size,
    cover*(.52+.47*haze)*(.81+.17*r.z),.24+.33*(1.-haze));
}
Pearl air(vec3 r) {
  float t=skyTime();
  float x=(r.x-.5)*2.28*max(1.28,aspect);
  float f=r.y-.5;
  float y=land.x+.057*sin(2.8*x+.14*t)+.039*cos(7.3*x-.35*t);
  float wind=gust(t);
  float spray=1.-S(.19,.5,abs(f));
  y+=f*(.31+.27*wind)+.029*sin(11.*x+.84*t+.22*f);
  float d=.5+.5*cos(3.6*x+.42*t+.63*sin(11.*f));
  float alpha=(.31+.67*land.w)*spray*(.51+.49*d);
  float l=.34+.34*d;
  float diameter=.87+.38*wind;
  if(r.z>.977) {
    y=land.x+(1.13-land.x)*r.y;
    x+=.025*cos(.078*t+7.*r.y);
    alpha=.08+.64*S(184.,325.,t);
    diameter=.65+.88*pow(fract(r.z*127.),21.);
    vec2 sky=planetSky.xy+vec2(.06*sin(t*.033),.037*sin(t*.076));
    alpha*=S(planetSky.z-.004,planetSky.z+.006,length(vec2(x,y)-sky));
  }
  return Pearl(vec3(x-centre,y,-1.36),l,diameter,alpha,.56+abs(f));
}
// Near-surface saltation. Adjacent parcels are stretched along the wind,
// split at the stone and reunite in the lee. A gust lifts the high edge.
Pearl veil(vec3 r) {
  float t=skyTime(),wind=gust(t);
  float band=floor(7.*r.y),lane=fract(7.*r.y);
  float spread=lane*lane;
  float x=(fract(r.x+.026*t+.006*sin(.7*t+band))*2.-1.)*(aspect+.59);
  float k=band*.93+.37*t;
  float y=-.839+.093*band+.061*sin(2.96*x+k)+.033*sin(6.2*x-.71*t+.43*band);
  float shadow=bell((x-centre)/.37);
  float wake=bell((x-centre-.26)/.56);
  float gustSize=.56+.44*sin(4.*x-.83*t+2.16*band);
  float plume=.047+.167*gustSize+.112*wake;
  y+=spread*wind*plume+.044*shadow*sin(3.87*band)+.037*r.z;
  float glint=pow(r.z,17.);
  float alpha=(.49+.42*wind)*(.49+.51*gustSize)*(1.-.85*spread);
  float size=1.04+.57*wind+.34*glint;
  return Pearl(vec3(x-centre,y,1.09-.314*band),.38+.47*gustSize+.26*glint,
     size,alpha,.36+.71*spread);
}
// The same distant giant travels behind the dune sea, then falls away
// during the low orbital pass. Its small satellite crosses the lit limb.
Pearl otherWorld(vec3 r,float age,bool orbit) {
  float a=TAU*r.x;
  vec2 q=sqrt(r.y)*vec2(cos(a),sin(a));
  vec3 n=vec3(q,sqrt(1.-r.y));
  float radius=orbit?.263:.677;
  vec2 c=orbit?vec2(-1.16+.019*age,.34+.087*sin(.24*age)):
    vec2(1.93-.024*age,-.24+.036*age);
  bool small=r.z>.77;
  if(small) {
    c=orbit?vec2(-.72+.071*cos(.62*age),.61+.081*sin(.5*age)):
        vec2(-.28+.023*age,.65+.087*cos(age*.31));
    radius=orbit?.074:.067;
  }
  vec2 uv=vec2(atan(n.z,n.x)/TAU+.006*age,.5+asin(n.y)/3.14159);
  vec4 bed=textureLod(rock,uv,0.);
  vec3 light=normalize(vec3(-.82,.42,small?.11:-.48));
  float diff=max(.0,dot(normalize(n+vec3(.39*(bed.gb-.5),0.)),light));
  float rim=pow(r.y,14.);
  float l=.091+.68*diff*(.49+.64*bed.a)+.23*rim;
  if(!small && !orbit) l*=.53;
  float mist=orbit?1.:S(.01,.27,c.y+radius*q.y);
  return Pearl(vec3(c+radius*q-vec2(centre,0.),-3.21+.13*n.z),
      l,small?.9:1.57,.83*(.39+.61*mist),.44+.12*rim);
}
`;
export const landscape=/* glsl */ `
Pearl sandPass(vec3 r,float t) {
  uint id=uint(gl_VertexID);
  float role=noise3(id/768u+3301u).y;
  if(role<.82) {
    Pearl o;
    if(role<.62) o=streamer(id,r);
    else o=plume(id,r);
    o.p.xy+=vec2(.031*sin(cycling(29.)),.026*cos(cycling(22.)));
    return o;
  }
  heaven=true;
  r.z=fract(role*4157.3+r.z);
  if(role<.94) {
    Pearl o=otherWorld(r,t,false);
    o.size*=.68;
    return o;
  }
  float w=r.z,skyHeight=.14+(1.10/frameScale-.14)*r.y;
  float x=(r.x-.5)*max(3.76,2.34*aspect);
  float limb=length(vec2(x-centre-.085-.0021*wind,skyHeight-.441-.0012*wind));
  float alpha=S(.151,.157,limb)*.42;
  if(role<.955) {
    skyHeight=.157+.043*sin(4.*x+.26*wind)+.14*(r.y-.5);
    alpha*=.69+.27*sin(3.*x-wind);
  }
  return Pearl(vec3(x-centre,skyHeight,-3.56),.23+.52*w,.62+.74*pow(w,7.),alpha,.71);
}
Pearl landscape(vec3 r) {
  float t=skyTime();
  float space=current>=18?1.:0.;
  Pearl o;
  if(current==19 && direction>0.) {
    // The foreground sinks below the star field as we lift off.
    float loft=S(.455,.776,dawn);
    if(r.z<.693 && dawn<.783) {
      Pearl bank=terrain(vec3(r.xy,r.z/.693),false);
      bank.p.y-=1.32*loft;
      bank.alpha*=1.-S(.0,.95,loft);
      return bank;
    }
  }
  if(current==16) return worldsPass(r);
  if(crafted()) return hall(r);
  if(current==17) {
    o=sandPass(r,elapsed);
    if(phase>0.) {
      if(!heaven) o.alpha*=1.-S(.24,.79,phase);
      else {
        o.p.y+=1.27*S(.0,.51,phase);
        o.alpha*=1.-S(.03,.39,phase);
      }
    }
  } else if(r.z<.569) o=terrain(vec3(r.xy,r.z/.569),false);
  else if(r.z<.693) o=veil(vec3(r.xy,fract(r.z*113.)));
  else if(r.z<.873) o=satellite(r,0);
  else if(r.z<.895) o=satellite(r,1);
  else if(r.z<.94) o=satellite(r,2);
  else o=air(r);
  if(space>0.) {
    vec3 p=vec3((r.x-.5)*4.42-centre,(r.y-.5)*2.45/frameScale,-3.48);
    p.xy+=.116*vec2(cos(.031*t+r.z*5.),sin(.052*t+r.z*4.));
    float hot=pow(r.z,55.);
    o.p=mix(o.p,p,space);
    o.tone=mix(o.tone,.26+.56*hot,space);
    o.size=mix(o.size,.52+1.03*hot,space);
    o.alpha=mix(o.alpha,.51+.39*hot,space);
    if(current==19 && direction>0. && r.z<.693) o.alpha*=S(.783,.994,dawn);
    o.defocus=mix(o.defocus,.61,space);
    float horizon=current==18?1.-S(.0,.46,phase):0.;
    if(horizon>.0 && (r.z<=.68 || r.z>=.79)) {
      vec2 sky=p.xy+vec2(centre,0.);
      float age=current==18?elapsed:0.;
      float farDisc=length(sky-vec2(-1.16+.019*age,.34+.087*sin(.24*age)));
      float smallDisc=length(sky-vec2(-.72+.071*cos(.62*age),.61+.081*sin(.5*age)));
      o.alpha*=mix(1.,S(.26,.267,farDisc)*S(.072,.076,smallDisc),horizon);
    }
    if(horizon>.0 && r.z>.68 && r.z<.79) {
      o=otherWorld(r,current==18?elapsed:0.,true);
      o.alpha*=horizon;
    }
  }
  return o;
}
`;
