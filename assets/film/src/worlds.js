export const worlds = /* glsl */ `
// The bed of both deserts. A few pearls of the first one form its moon.
void desert(inout Pearl o,Pack v,float t,vec3 r) {
  bedGrain(o,v.a,r);
  if(current!=16 && (pass==0 || pass==6) && v.a.w>.954) {
    heaven=true;resting=false;
    float a=TAU*r.x;
    float radius=(.153+.05*S(10.25,18.,t));
    vec2 q=sqrt(r.y)*vec2(cos(a),sin(a));
    o.p=vec3(.085+.0021*wind,.441+.0012*wind+1.14*S(10.25,14.41,t),-.97);
    o.p.xy+=radius*q;
    vec3 moon=vec3(q,sqrt(1.-r.y));
    float c=cos(.012*wind),s=sin(.012*wind);
    vec3 m=vec3(c*moon.x+s*moon.z,moon.y,c*moon.z-s*moon.x);
    vec4 grain=textureLod(rock,vec2(atan(m.z,m.x)/TAU,.5+asin(m.y)/3.14159265),0.);
    float phase=max(0.,dot(normalize(moon+.62*vec3(grain.gb-.5,.0)),normalize(vec3(-.84,.44,.12))));
    o.tone=.055+1.06*phase*(.34+.80*grain.a)+.20*pow(r.y,18.);
    o.size=1.02; o.alpha=1.-S(10.25,14.1,t); o.defocus=.42;
  }
}

void globe(inout Pearl o,Pack v,float t,vec3 r) {
  float outwards=S(0.,7.5,t), pull=S(15.,20.,t);
  float radius=mix(3.98,.90,outwards)*(1.-.995*pull);
  float group=v.a.w;
  vec3 offset=vec3(-.43,-3.57,0.)*(1.-outwards);
  vec3 p=v.a.xyz,n=p;
  float yaw=t*.077+.28, rim=0.;
  float relief=0.;
  if (group<2.5) {
    // Redistribute the equal-area samples into the visible cap when
    // flying over the limb. Keep terrain coordinates on the globe.
    float cap=group<.5?.827*(1.-outwards):0.;
    float w=1.+cap*p.y;
    p.xz*=sqrt(1.-cap*cap)/w;
    p.y=(p.y+cap)/w;
    vec2 uv=vec2(atan(p.z,p.x)/TAU,.5+asin(clamp(p.y,-1.,1.))/3.14159);
    p.xz=rot(yaw)*p.xz;
    float facing=p.z;
    n=p;
    vec4 h=textureLod(rock,uv,0.);
    vec3 east=normalize(vec3(-p.z,0.,p.x)+vec3(.000001,0.,0.));
    vec3 north=cross(east,p);
    vec2 slope=(h.gb-.5)/.45;
    float ice=S(.81,.97,abs(p.y)+.087*(h.a-.61));
    // The desert and globe share a slope field. Longitudinal
    // wrapping lets dune seas cross the meridian without a seam.
    vec2 winds=uv*vec2(8.,3.)+vec2(.18*sin(TAU*uv.x),.17*cos(TAU*uv.x));
    vec4 bed=textureLod(field,winds,0.);
    float dry=(1.-ice)*S(.31,.61,h.a)*(1.-S(.66,.83,h.r));
    slope+=dry*.91*(bed.gb-.5);
    h.a=mix(h.a,.27+.54*bed.a+.18*bed.r,dry*.71);
    relief=(h.r-.5)*.053+.011*dry*(bed.r-.5);
    n=normalize(n-.86*(slope.x*east+slope.y*north));
    p*=1.+relief;
    if (group>.5) {
      float a=group==1.?t*.282-2.47:t*.212+.63;
      float size=group==1.?.179:.092;
      p=p*size+vec3(1.39*sin(a),.3*cos(a*1.43)+.12,1.32*cos(a));
      if (group==2.) p.y-=.63;
    }
    o.p=p*radius;
    float lighting=lightAt(o.p+offset,n,1.);
    float eclipse=bell((t-14.2)*.74);
    float terminator=S(-.06,.22,dot(normalize(p),key));
    float sky=mix(.10,1.,terminator);
    float lee=1.-dry*.48*S(.10,.84,slope.x);
    o.tone=lighting*(.43+.74*h.a+.24*ice)*sky*lee;
    o.tone+=.13*dry*bell((bed.g-.59)/.046)*sky;
    o.tone*=1.-.86*eclipse*(1.-terminator);
    o.alpha*=S(-.085,.045,n.z);
    o.size=group>.5?1.07:1.48+.22*ice+.57*(1.-outwards);
    rim=1.-S(.01,.116,abs(facing));
    o.tone+=rim*(.28+.61*max(0.,-p.x)+.33*eclipse);
    o.tone+=.16*(1.-outwards)*terminator*(.2+.95*h.a);
    o.tone*=1.-.29*day*(1.-outwards);
  } else if (group==3.) {
    float lane=length(p.xz);
    float band=.55+.39*sin(47.*lane+2.1*sin(13.*lane));
    p.xz=rot(t*.19*inversesqrt(lane*lane*lane))*p.xz;
    p.yz=rot(-.265+.13*sin(t*.3))*p.yz;
    p.xy=rot(.31)*p.xy;
    o.p=p*radius;
    o.tone=(.31+.54*r.x)*(.64+.42*band);
    o.alpha*=1.-.91*bell((lane-1.47)/.021);
    o.size=.88+.51*r.y;
  } else {
    o.p=p*radius;
    o.tone=.26+.34*r.y+.34*max(0.,-p.x);
    o.size=.71;
  }
  o.p+=offset;
  o.defocus=.29*abs(p.z-.35);
  o.size*=(1.-.78*pull)*fine;
}

void galaxy(inout Pearl o,Pack v,float t,vec3 r) {
  vec3 p=v.a.xyz;
  float f=1.-exp(-.115*t);
  vec3 drift=vec3(-.51+.58*f,.34-.36*f,.43-.53*f);
  p-=drift;
  p.xy=rot(.016*t)*p.xy;
  p.y+=.04*sin(p.x*4.+p.z*3.+t*.16);
  float magnification=mix(2.22,1.06,f)/max(.49,1.-p.z*.63);
  o.p=p*magnification;
  o.p.x-=.22;
  o.size=(.86+.34*r.y)*min(1.5,magnification)*fine;
  o.tone=(.27+.57*clamp(v.a.w,.0,1.2)+.23*r.x);
  o.alpha=(.53+.38*r.z)*(1.-S(1.24,2.61,length(v.a.xyz)));
  o.defocus=.16+.82*abs(p.z);
}

// The cloud falls together. Pearls near the centre start first, all circle
// inwards on a flat disc, and every pearl lands on its own place on the
// planet, its ring or its moons.
float landed=0.;
Pearl accrete(Pearl a,Pearl b,vec3 r,float seen) {
  float far=length(a.p.xy);
  float start=clamp(.04+.29*far+.14*(r.x-.5),0.,.62);
  float s=clamp((phase-start)/(.30+.07*r.y),0.,1.);
  float fall=s*s*(3.-2.*s);
  // The young planet is small and grows with every pearl that lands.
  float grown=.10+.90*pow(S(.10,1.,phase),.62);
  b.p.xy*=grown;
  float ra=max(far,.001),rb=max(length(b.p.xy),.001);
  float ta=atan(a.p.y,a.p.x),tb=atan(b.p.y,b.p.x);
  float turn=mod(tb-ta,TAU);
  if(turn<1.2) turn+=TAU;
  float angle=ta+turn*pow(s,1.7);
  float disc=sin(3.14159*fall)*(1.-.35*r.z);
  // Many orbits pass close to the centre, so the disc has no hole.
  float radius=mix(ra,rb,fall)*(1.-.99*sin(3.14159*pow(fall,.8))*sqrt(r.z));
  vec2 q=radius*vec2(cos(angle),sin(angle));
  q=rot(.31)*(vec2(1.,1.-.52*disc)*(rot(-.31)*q));
  // The core is a ball of dust, not a point.
  float loose=TAU*fract(r.x*31.7);
  q+=.17*disc*fract(r.y*57.3)*vec2(cos(loose),sin(loose));
  Pearl o=a;
  o.p=vec3(q,mix(a.p.z,b.p.z,fall)+.25*disc*sin(angle));
  float land=S(.80,1.,s);
  landed=land;
  o.tone=mix(a.tone+.22*disc,b.tone,land);
  o.size=mix(a.size,b.size,S(.35,1.,s));
  o.alpha=mix(a.alpha*(1.-.42*disc),b.alpha*seen,land);
  o.defocus=mix(a.defocus,b.defocus,fall);
  return o;
}
`;
