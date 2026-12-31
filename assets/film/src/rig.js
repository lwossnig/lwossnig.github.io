import {smooth,mix,add,sub,cross,unit,keys} from './kit.js';
const {PI,sin,cos,sqrt,hypot,max,min,floor}=Math;

// Cameras and robot arms, computed for every frame.
export const ARMS=6,LINKS=5,SWEEP=.50,UPPER=1.13,FORE=1.10,TOOL=.24;
export const FLOOR=-1.04,CEILING=2.02;
const table=(list,t)=>{
  // Smooth path through given times.
  const n=list.length;
  let i=0;
  while(i<n-2 && t>list[i+1][0]) i++;
  const [t0,...a]=list[i],[t1,...b]=list[i+1],p=list[max(0,i-1)],q=list[min(n-1,i+2)];
  const u=min(1,max(0,(t-t0)/(t1-t0))),h=t1-t0;
  return a.map((x,k)=>{
    const m0=i?(b[k]-p[k+1])/(t1-p[0])*h:0,m1=i+2<n?(q[k+1]-x)/(q[0]-t0)*h:0;
    return (2*u**3-3*u*u+1)*x+(u**3-2*u*u+u)*m0+(-2*u**3+3*u*u)*b[k]+(u**3-u*u)*m1;
  });
};
function look(from,at,roll=0) {
  const w=unit(sub(from,at));
  let u=unit(cross([sin(roll),cos(roll),0],w));
  const v=cross(w,u),d=(a,b)=>-(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]);
  return [u[0],v[0],w[0],0,u[1],v[1],w[1],0,u[2],v[2],w[2],0,d(u,from),d(v,from),d(w,from),1];
}
const orbit=(yaw,pitch,r,at)=>[at[0]+r*sin(yaw)*cos(pitch),at[1]+r*sin(pitch),at[2]+r*cos(yaw)*cos(pitch)];

// time, yaw, pitch, distance, target x y z, lens
const shots={
  8:[[-6,.95,.10,2.9,.10,-.30,0,2.5],[2,.62,.02,2.15,.06,-.20,.05,2.5],[9,.18,.10,2.35,0,.05,.05,2.5],
    [17,-.42,.16,3.0,0,.35,0,2.5],[25,-.72,.12,4.1,0,.42,0,2.5],[33,-.50,.05,4.7,0,.44,0,2.5],
    [41,-.26,.02,4.3,0,.50,0,2.5],[52,-.08,.05,3.9,0,.52,0,2.5]],
  9:[[-6,.62,-.10,2.3,.62,-.25,.1,2.5],[1,.42,-.18,1.35,.66,-.42,.22,2.5],[7,.05,.06,1.55,.42,.05,.10,2.5],
    [14,-.52,.24,2.5,-.10,.18,0,2.5],[22,-.62,.30,4.2,0,.02,0,2.5],[30,-.10,.12,4.75,0,0,0,2.5],
    [38,.46,-.02,4.5,0,0,0,2.5]]
};
export function camera(id,t) {
  const [yaw,pitch,r,x,y,z,lens]=table(shots[id],t),at=[x,y,z];
  return {eye:look(orbit(yaw,pitch,r,at),at),lens,focus:r};
}

// Two passes build the android. Three arms hang from the ceiling and make
// the inner parts, three stand on the floor and add cables and plates.
export const yawOf=t=>-.42+.27*sin(.19*t-.5);
const height=(pass,t)=>pass?mix(-.74,1.40,min(1,max(0,(t-5)/18))):mix(-.74,1.34,min(1,max(0,(t+3)/18)));
const wide=[[-.8,.40],[-.30,.44],[-.10,.70],[.20,.70],[.38,.30],[.66,.24],[.84,.33],[1.12,.36],[1.45,.22]];
const deep=[[-.8,.34],[-.30,.36],[-.10,.40],[.20,.34],[.38,.28],[.66,.24],[.84,.36],[1.12,.42],[1.45,.26]];
export function tip(k,t) {
  const pass=k&1,angle=SWEEP*t+k*PI/3,y=height(pass,t)+.10*sin(2.3*t+k);
  const a=angle+yawOf(t),A=keys(wide,y),B=keys(deep,y),r=1/sqrt((cos(a)/A)**2+(sin(a)/B)**2)+.15;
  return [r*cos(angle),y,r*sin(angle)];
}
export function limbs(t,body) {
  const out=new Float32Array(16*ARMS*LINKS);
  const write=(k,j,o,X,Y,Z)=>out.set([...X,0,...Y,0,...Z,0,...o,1],16*(k*LINKS+j));
  for(let k=0;k<ARMS;k++) {
    // After the last line the carriages roll to a stop beside the view.
    const pass=k&1,done=pass?28.5:20.5,roll=pass?.35:2.1;
    const clock=t<done?t:done+roll*(1-Math.exp(-(t-done)/roll));
    const angle=SWEEP*clock+k*PI/3,c=cos(angle),s=sin(angle);
    const away=smooth(done,done+4.5,t)+smooth(-2.2,-6,t);
    const radial=[c,0,s],side=[-s,0,c],hangs=!pass;
    // The arms draw back when their work is complete.
    let p=tip(k,clock);
    const rest=add([0,hangs?1.42:-.28,0],radial,hangs?1.42:1.58);
    p=[0,1,2].map(i=>mix(p[i],rest[i],min(1,away)));
    const seat=add([0,hangs?CEILING-.20:FLOOR+.22,0],radial,hangs?1.22:1.42);
    const point=unit(add(radial,[0,hangs?.42:-.10,0]));
    const wrist=add(p,point,TOOL),d=sub(wrist,seat),l=min(UPPER+FORE-.004,hypot(...d));
    // Elbow in the plane of the arm, always on the outside.
    const w=unit(d),x=(UPPER**2-FORE**2+l*l)/(2*l),h=sqrt(max(0,UPPER**2-x*x));
    const out1=radial.map((v,i)=>v-w[i]*(w[0]*radial[0]+w[1]*radial[1]+w[2]*radial[2]));
    const elbow=add(add(seat,w,x),unit(out1),h);
    const up=hangs?[0,-1,0]:[0,1,0];
    write(k,0,seat,cross(up,side),up,side);
    const link=(j,a,b)=>{const Y=unit(sub(b,a));write(k,j,a,cross(Y,side),Y,side);};
    // The base turns a little against the arm.
    write(k,1,seat,cross(up,side),up,side);
    link(2,seat,elbow);link(3,elbow,wrist);link(4,wrist,p);
  }
  return out;
}
