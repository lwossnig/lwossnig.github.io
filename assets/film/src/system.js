// A sky with several planets. One distant sun lights all of them, so the
// phases agree. Index 0 is the nearest body and hides the others.
export const system=/* glsl */ `
const vec3 SUN=vec3(-.815,.395,.424);
vec3 bodyAt(int i) {
  float t=wind;
  if(i==0) return vec3(-.36+.0215*t,.335+.0016*t,.047);        // moon in transit
  if(i==1) return vec3(-.60+.0040*t,.530-.0012*t,.150);       // rocky world
  if(i==2) return vec3(.405-.0021*t,.300+.0011*t,.545);        // banded giant
  if(i==3) return vec3(-.335+.0016*t,.845-.0010*t,.062);       // small, with a ring
  if(i==4) return vec3(-.93+.0022*t,.250+.0026*t,.040);        // far crescent
  return vec3(-.265-.0010*t,-.235+.0068*t,.112);               // rises behind the dunes
}
float clearOf(vec2 q,int above) {
  float a=1.;
  for(int i=0;i<above;i++) {
    vec3 b=bodyAt(i);
    a*=S(b.z-.0035,b.z+.0035,length(q-b.xy));
  }
  return a;
}
Pearl planetGrain(vec3 r,float pick) {
  int i=pick<.022?0:pick<.187?1:pick<.80?2:pick<.875?3:pick<.90?4:5;
  float share=i==0?pick/.022:i==1?(pick-.022)/.165:i==2?(pick-.187)/.613:
    i==3?(pick-.80)/.075:i==4?(pick-.875)/.025:(pick-.90)/.10;
  vec3 b=bodyAt(i);
  float a=TAU*r.x,t=wind;
  vec2 q=sqrt(r.y)*vec2(cos(a),sin(a));
  float depth=-2.9-.12*float(i);
  if(i==3 && share>.56) {
    float lane=1.42+.92*r.y;
    vec2 ring=rot(.42)*(lane*vec2(cos(a),.23*sin(a)));
    float front=sin(a)<0.?1.:S(.99,1.02,length(ring));
    float gap=1.-.9*bell((lane-1.94)/.035);
    vec2 at=b.xy+b.z*ring;
    return Pearl(vec3(at,depth),.42+.24*sin(60.*lane),.82,.8*front*gap*clearOf(at,3),.2);
  }
  vec3 n=vec3(q,sqrt(max(0.,1.-r.y)));
  vec3 m=n;
  float tilt=i==2?-.19:.31*float(i)-.4;
  m.xy=rot(tilt)*m.xy;
  float spin=(i==2?.021:.013)*t+1.7*float(i);
  m.xz=rot(spin)*m.xz;
  vec2 uv=vec2(atan(m.z,m.x)/TAU,.5+asin(clamp(m.y,-1.,1.))/3.14159265);
  vec4 h=textureLod(rock,uv,0.);
  float shade;
  if(i==2) {
    // Cloud belts. The relief map folds their edges into festoons.
    float lat=m.y+.030*(h.r-.5)+.012*sin(9.*TAU*uv.x+14.*m.y)+.008*sin(23.*TAU*uv.x-31.*m.y);
    float belts=.50*sin(17.*lat+.6)+.27*sin(41.*lat+1.9)+.16*sin(97.*lat);
    shade=(.60+.27*belts+.20*(h.a-.5))*(1.-.24*S(.62,1.,abs(m.y)));
  } else {
    n=normalize(n+.62*vec3(h.gb-.5,0.));
    shade=.40+.72*h.a;
  }
  float sun=max(0.,dot(n,SUN));
  if(i==2) {
    // The moon in transit throws its shadow on the clouds.
    vec3 moon=bodyAt(0);
    vec3 at=vec3((moon.xy-b.xy)/b.z,1.18),ray=at-vec3(q,sqrt(max(0.,1.-r.y)));
    float away=dot(ray,SUN);
    sun*=away>0.?.08+.92*S(.060,.098,length(ray-away*SUN)):1.;
  }
  float limb=pow(r.y,16.);
  float tone=.045+1.12*pow(sun,.82)*shade+limb*(.13+.20*max(0.,dot(q,SUN.xy)));
  vec2 at=b.xy+b.z*q;
  float haze=S(-.40,-.05,at.y);
  return Pearl(vec3(at,depth+.05*n.z),tone,clamp(b.z*4.4,.74,1.50)*fine,
    clearOf(at,i)*(.40+.55*haze)*(.84+.16*r.z),.22+.35*(1.-haze));
}
Pearl skyGrain(vec3 r,float pick) {
  float span=max(1.2,aspect)+.7;
  if(pick<.30) {
    // Dust that hangs over the far dunes and drifts with the wind.
    float x=(fract(r.x+.0062*wind)*2.-1.)*span;
    float y=-.335+.10*r.y*r.y+.018*sin(4.1*x-.23*wind)+.012*sin(9.7*x+.31*wind);
    float d=.55+.45*sin(3.3*x-.41*wind+5.*r.y);
    return Pearl(vec3(x,y,-1.6),.30+.24*d,.92,.40*d*(1.-r.y),.55);
  }
  vec2 q=vec2((r.x*2.-1.)*span,-.42+(1.13/frameScale+.42)*r.y);
  float hot=pow(r.z,40.);
  return Pearl(vec3(q,-3.6),.22+.62*hot,.50+1.0*hot,(.42+.5*hot)*clearOf(q,6)*S(-.36,.25,q.y),.45);
}
// Sky and moving sand of the second desert.
Pearl worldsPass(vec3 r) {
  uint id=uint(gl_VertexID);
  float role=noise3(id/768u+3301u).y;
  if(role<.34) {
    Pearl o=streamer(id,r);
    o.p.xy+=vec2(.031*sin(cycling(29.)),.026*cos(cycling(22.)));
    return o;
  }
  if(role<.70) {
    Pearl o=plume(id,r);
    o.p.xy+=vec2(.031*sin(cycling(29.)),.026*cos(cycling(22.)));
    return o;
  }
  heaven=true;
  float pick=noise3(id+88117u).x;
  if(role<.965) return planetGrain(r,pick);
  return skyGrain(r,pick);
}
`;
