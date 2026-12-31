// The figures on the graphics card. The pearls keep the metal, the sizes and
// the timing of the original engine. There are many more of them, and most
// are finer, so the finished figure stays as sharp as its first piece.
import {RANGE,stride} from './forge.js';
import {curve,place} from './stages.js';
import {flights} from './joints.js';

// As many large pearls as in the original engine.
const LARGE=30000;
const vertex=/* glsl */ `#version 300 es
precision highp float;
precision highp int;
layout(location=0) in vec2 a0;
layout(location=1) in vec2 a1;
layout(location=2) in vec2 a2;
layout(location=3) in vec2 a3;
layout(location=4) in vec2 b0;
layout(location=5) in vec2 b1;
layout(location=6) in vec2 b2;
layout(location=7) in vec2 b3;
layout(location=8) in vec2 grain;
// Memory of the pointer: distance from the regular place, its speed, and the
// regular place in the last frame.
layout(location=9) in vec4 pull;
layout(location=10) in vec2 was;
uniform vec4 ta[4],tb[4],wa,wb,pointer;
uniform vec2 turned,window;
uniform float change,aspect,time,unitPixel,finer,bulk,u,sizing;
const int LARGE=${LARGE};
uniform int flight,glow,twoFigures;
#ifdef MEMORY
uniform float pace;
uniform int fresh;
out vec4 nextPull;
out vec2 nextWas;
#else
out vec3 look;
out float near,gleam;
#endif
`+flights+/* glsl */ `
vec3 noise3(uint id) {
  uvec3 x=(id+17u)*uvec3(1597334677u,3812015801u,2798796415u);
  x=(x^(x>>16u))*2246822519u;
  return vec3(x^(x>>13u))/4294967296.;
}
vec2 put(vec2 s,vec4 t,float turn) {
  s*=${RANGE.toFixed(4)};
  return (turn>.5?vec2(s.y,-s.x):s)*t.xy+t.zw;
}
void main() {
  float rank=grain.x,seed=grain.y,seen=1.;
  vec2 p0=put(a0,ta[0],turned.x),p1=put(a1,ta[1],turned.x),p2=put(a2,ta[2],turned.x),p3=put(a3,ta[3],turned.x);
  vec2 p=wa.x*p1+wa.y*(p2-p0)+wa.z*p2+wa.w*(p3-p1);
  if(twoFigures==1) {
    p0=put(b0,tb[0],turned.y);p1=put(b1,tb[1],turned.y);p2=put(b2,tb[2],turned.y);p3=put(b3,tb[3],turned.y);
    vec2 q=wb.x*p1+wb.y*(p2-p0)+wb.z*p2+wb.w*(p3-p1);
    float k=clamp((change-seed*.08)/.92,0.,1.);
    k=k*k*k*(k*(k*6.-15.)+10.);
    vec2 d=q-p;
    // The flow bends a little to one side, as the springs did.
    p+=d*k+vec2(-d.y,d.x)*.10*sin(3.14159*k)*sin(6.2832*rank*3.);
  }
  vec3 r=noise3(uint(gl_VertexID));
  if(flight==1) p=falling(p,seed,r,u,seen);
  else if(flight==2) p=rising(p,rank,seed,r,u,seen);
  // Loose sand is thinner than a figure.
  if(flight>0 && gl_VertexID>=LARGE) {
    float part=smoothstep(.02,.55,flight==1?flown:1.-flown);
    seen*=mix(1.,step(fract(r.x*31.),.36),part);
  }
#ifdef MEMORY
  // As in the original engine: a pearl close to the pointer stays where it
  // is while the figure moves on, so pearls collect there. A little further
  // out they circle slowly. Without the pointer a spring brings them back,
  // and also when the wind takes the figure away into a scene.
  bool held=pointer.z>.5 && flight!=1;
  vec2 off=pull.xy,speed=pull.zw,moved=p-was;
  if(fresh==1) {off=vec2(0.);speed=vec2(0.);moved=vec2(0.);}
  vec2 pixel=(p-moved+off-pointer.xy)*window*.5;
  float far=length(pixel);
  if(held && far<96.) {
    off-=moved;
    speed=-moved/max(pace,.05);
  } else {
    speed=speed*pow(.88,pace)-off*.018*pace;
    if(held && far<210.)
      speed+=vec2(-pixel.y/window.y,pixel.x/window.x)*(1.-(far-96.)/114.)*.0015*pace;
    off+=speed*pace;
  }
  nextPull=vec4(off,speed);
  nextWas=p;
  gl_Position=vec4(0.);
#else
  p+=pull.xy;
  near=pointer.z*(1.-smoothstep(43.,96.,length((p-pointer.xy)*window*.5)));
  // A soft light passes slowly over the metal.
  float across=.80*p.x*min(aspect,1.8)*.62-.60*p.y,sweep=across-1.9*sin(time*.21+.6);
  gleam=.86-.14*across+.42*exp(-sweep*sweep*5.)+.10*sin(5.*p.x+3.*p.y+.5*time);
  float pulse=.92+.08*sin(time*.8+seed*37.);
  float base=mix(1.65,3.65,fract(seed*19.71))*pulse;
  // The large pearls are those of the original. They lie on top.
  base*=glow==1?3.8:gl_VertexID<LARGE?bulk:finer;
  base*=(1.+.72*near)*(glow==1||gl_VertexID<LARGE?sizing:1.);
  float size=base*unitPixel;
  gl_PointSize=max(1.5,size);
  look=vec3(seed,min(1.,size*size/2.25)*seen,size);
  gl_Position=vec4(p,0.,1.);
  if(look.y<.004 || abs(p.x)>1.02 || abs(p.y)>1.03) gl_Position=vec4(3.,3.,3.,1.);
#endif
}
`;
const fragment=/* glsl */ `#version 300 es
precision highp float;
in vec3 look;
in float near,gleam;
precision highp int;
uniform float dark,veil;
uniform int glow;
out vec4 color;
void main() {
  vec2 q=gl_PointCoord*2.-1.;
  float d=dot(q,q);
  if(d>1.) discard;
  float seed=look.x,tone=fract(seed*8.173);
  vec3 ink=tone<.34?vec3(.080,.078,.075):tone<.67?vec3(.250,.245,.235):vec3(.455,.447,.431);
  vec3 metal=tone<.34?vec3(.330,.324,.312):tone<.67?vec3(.630,.618,.594):vec3(.850,.835,.804);
  vec3 base=mix(ink,metal,dark);
  if(glow==1) {
    color=vec4(base,pow(1.-d,2.8)*(.008+near*.05)*dark*look.y*veil);
    return;
  }
  float z=sqrt(max(0.,1.-d));
  vec3 n=normalize(vec3(q.x,-q.y,z)),light=normalize(vec3(-.62,.72,.84));
  float diffuse=max(dot(n,light),0.);
  float shine=pow(max(dot(reflect(-light,n),vec3(0.,0.,1.)),0.),28.);
  float rim=pow(1.-z,2.4),band=.5+.5*sin((n.y+seed)*13.);
  // Below three pixels the bead is too small for a highlight of its own.
  float bead=smoothstep(1.4,3.6,look.z);
  vec3 c=base*(.24+.72*mix(mix(.72,1.,dark),diffuse,bead));
  c+=mix(vec3(.76,.74,.70),vec3(.97,.96,.94),dark)*mix(.06,shine,bead)*mix(.72,.98,dark);
  vec3 around=mix(mix(vec3(.250,.245,.235),vec3(.455,.447,.431),band),mix(vec3(.330,.324,.312),vec3(.850,.835,.804),band),dark);
  c+=around*rim*bead*mix(.18,.26,dark)*.8;
  c*=mix(1.35-.35*gleam,gleam,dark);
  c=mix(c,mix(vec3(.250,.245,.235),vec3(1.),dark),near*.18);
  c*=mix(mix(1.,1.24,dark),1.,bead);
  float soft=mix(.25,.72,smoothstep(1.5,4.5,look.z));
  float alpha=(1.-smoothstep(soft,1.,d))*mix(.82+z*.15,.66+z*.28,dark);
  color=vec4(c,alpha*look.y*veil);
}
`;

function build(gl,vs,fs,captured) {
  const p=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
    const s=gl.createShader(type);
    gl.shaderSource(s,src);gl.compileShader(s);gl.attachShader(p,s);gl.deleteShader(s);
  }
  if(captured) gl.transformFeedbackVaryings(p,captured,gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))
    throw Error(gl.getAttachedShaders(p).map(s=>gl.getShaderInfoLog(s)).join('\n')+gl.getProgramInfoLog(p));
  const at={};
  for(let k=0;k<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);k++) {
    const {name}=gl.getActiveUniform(p,k);
    at[name.replace('[0]','')]=gl.getUniformLocation(p,name);
  }
  gl.useProgram(p);
  gl.uniform1i(at.sites,7);
  return {p,at};
}
const version='#version 300 es\n';
export const memoryVertex=vertex.replace(version,version+'#define MEMORY\n');
export const memoryFragment=version+'precision mediump float;\nout vec4 none;\nvoid main() {none=vec4(0.);}\n';
export function pearls(gl) {
  const paint=build(gl,vertex,fragment),memory=build(gl,memoryVertex,memoryFragment,['nextPull','nextWas']);
  const table=gl.createTexture();
  gl.activeTexture(gl.TEXTURE7);
  gl.bindTexture(gl.TEXTURE_2D,table);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RG32F,64,384,0,gl.RG,gl.FLOAT,null);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  const vao=gl.createVertexArray();
  // Rank and seed belong to the slot, so all figures share them.
  let grains,size=0;
  function sow(n) {
    if(n===size) return;
    size=n;
    const data=new Float32Array(2*n),step=stride(n);
    for(let i=0,rank=0;i<n;i++) {
      let x=(i+101)>>>0;
      x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;x=Math.imul(x,0x846ca68b);x^=x>>>16;
      data[2*i]=rank/n;data[2*i+1]=(x>>>0)/4294967296;
      if((rank+=step)>=n) rank-=n;
    }
    grains??=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,grains);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  }
  let landing=null;
  function land(plan) {
    landing=plan;
    gl.activeTexture(gl.TEXTURE7);
    gl.bindTexture(gl.TEXTURE_2D,table);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,64,384,gl.RG,gl.FLOAT,plan.result);
  }
  function grow(first,figure,progress,cue,w,h) {
    const {at:stages,weight}=curve(progress),numbers=new Float32Array(16);
    let turn=0;
    gl.bindBuffer(gl.ARRAY_BUFFER,figure.buffer);
    stages.forEach((stage,k)=>{
      const t=place(figure.size,figure.index,stage,w,h,cue.clock,cue.span);
      numbers.set(t.slice(0,4),4*k);turn=t[4];
      gl.enableVertexAttribArray(first+k);
      gl.vertexAttribPointer(first+k,2,gl.SHORT,true,0,stage*figure.n*4);
    });
    return {turn,numbers,weight};
  }
  // Two buffers take turns: one is read while the other is written. They
  // exist only after the first movement of the pointer.
  const SLOT=24;
  let states=null,held=0,quiet=Infinity,fresh=true;
  function remember(count,active,delta,pointer,common) {
    quiet=active?0:quiet+delta;
    // After six seconds without the pointer all pearls are back.
    if(quiet>6 || (!states && !active)) {fresh=true;return false;}
    if(held!==size) {
      states?.forEach(b=>gl.deleteBuffer(b));
      states=[0,1].map(()=>{
        const b=gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,b);
        gl.bufferData(gl.ARRAY_BUFFER,size*SLOT,gl.DYNAMIC_COPY);
        return b;
      });
      held=size;fresh=true;
    }
    if(delta>0 || fresh) {
      const {p,at}=memory;
      gl.useProgram(p);
      common(at);
      gl.uniform1f(at.pace,Math.min(2,delta*60));
      gl.uniform1i(at.fresh,fresh?1:0);
      read(states[0]);
      gl.bindBuffer(gl.ARRAY_BUFFER,null);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,states[1]);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS,0,count);
      gl.endTransformFeedback();
      gl.disable(gl.RASTERIZER_DISCARD);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,null);
      states.reverse();
      fresh=false;
    }
    return true;
  }
  function read(b) {
    gl.bindBuffer(gl.ARRAY_BUFFER,b);
    gl.enableVertexAttribArray(9);
    gl.vertexAttribPointer(9,4,gl.FLOAT,false,SLOT,0);
    gl.enableVertexAttribArray(10);
    gl.vertexAttribPointer(10,2,gl.FLOAT,false,SLOT,16);
  }
  // A jump in time or a scene without a figure ends the memory.
  const forget=()=>{fresh=true;};
  function draw(cue,a,b,theme,w,h,dpr,share,pointer,delta=0) {
    sow(a.n);
    gl.disable(gl.DEPTH_TEST);
    gl.viewport(0,0,w,h);
    gl.bindVertexArray(vao);
    const A=grow(0,a,cue.ga,cue,w,h),B=b?grow(4,b,cue.gb,cue,w,h):null;
    if(!b) for(let k=4;k<8;k++) gl.disableVertexAttribArray(k);
    gl.bindBuffer(gl.ARRAY_BUFFER,grains);
    gl.enableVertexAttribArray(8);
    gl.vertexAttribPointer(8,2,gl.FLOAT,false,0,0);
    const dark=theme==='light'?0:1,count=Math.floor(a.n*share);
    const common=at=>{
      gl.uniform4fv(at.ta,A.numbers);gl.uniform4fv(at.wa,A.weight);
      if(B) {gl.uniform4fv(at.tb,B.numbers);gl.uniform4fv(at.wb,B.weight);}
      gl.uniform2f(at.turned,A.turn,B?.turn??0);
      gl.uniform2f(at.window,w/dpr,h/dpr);
      gl.uniform1f(at.aspect,w/h);
      gl.uniform1f(at.time??null,cue.clock);
      gl.uniform1f(at.change,cue.change);
      gl.uniform1i(at.twoFigures,b?1:0);
      gl.uniform1i(at.flight,cue.flight);
      gl.uniform1i(at.block,cue.block);
      gl.uniform1f(at.u,cue.u);
      gl.uniform1f(at.value,landing?.value??0);
      gl.uniform1f(at.shift,landing?.offset??0);
      gl.uniform4f(at.pointer,pointer[0],pointer[1],pointer[2],0);
    };
    if(remember(count,pointer[2]>.5,delta,pointer,common)) read(states[0]);
    else {
      gl.disableVertexAttribArray(9);gl.vertexAttrib4f(9,0,0,0,0);
      gl.disableVertexAttribArray(10);
    }
    const {p,at}=paint;
    gl.useProgram(p);
    common(at);
    gl.enable(gl.BLEND);
    gl.uniform1f(at.sizing,cue.sizing);
    // The size follows the number, so the metal covers the same area.
    gl.uniform1f(at.finer,Math.min(1,(30000/count)**.24));
    // Large in the small first piece, finer in the finished figure.
    const full=k=>Math.min(1,Math.max(0,k))**.8,change=Math.min(1,Math.max(0,cue.change)),turn=b?change*change*(3-2*change):0;
    gl.uniform1f(at.bulk,1-.40*(full(cue.ga)*(1-turn)+(b?full(cue.gb)*turn:0)));
    gl.uniform1f(at.unitPixel,dpr);
    gl.uniform1f(at.dark,dark);
    gl.uniform1f(at.veil,dark?1:.82);
    if(dark) {
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1i(at.glow,1);
      gl.drawArrays(gl.POINTS,0,Math.min(count,LARGE));
    }
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1i(at.glow,0);
    if(count>LARGE) gl.drawArrays(gl.POINTS,LARGE,count-LARGE);
    gl.drawArrays(gl.POINTS,0,Math.min(count,LARGE));
    gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
  }
  return {draw,land,sow,forget};
}
