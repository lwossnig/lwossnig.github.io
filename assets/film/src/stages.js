// How a figure grows: six stages, a smooth curve through them and the frame
// on the screen. Constants of the original engine. Main thread and worker.
import {figures,scalesOf} from './forge.js';
const {min,max,floor,sqrt,sin,cos,PI,round}=Math;
export const BUILD=11.5,CHANGE=3.3;
const TENSION=.34,LAST=5;

export function curve(progress) {
  const j=min(1,max(0,progress))*LAST,from=min(LAST-1,floor(j)),t=j-from,s=t*t,c=s*t;
  const enter=from?TENSION:0,leave=from+1<LAST?TENSION:0;
  return {at:[max(0,from-1),from,from+1,min(LAST,from+2)],
    weight:[2*c-3*s+1,(c-2*s+t)*enter,-2*c+3*s,(c-s)*leave]};
}
// The figure fills the window as in the original: readable, then a little
// larger than the window in one direction.
export function frame(size,index,w,h) {
  const rotate=Boolean(figures[index].rotate) && w>h*1.12;
  const [sw,sh]=rotate?[size[1],size[0]]:size;
  const readable=min(w*.92/sw,h*.88/sh),cover=max(w*1.06/sw,h*1.06/sh);
  return {rotate,readable,final:min(cover,readable*1.65,max(readable*1.2,sqrt(readable*cover)*1.08))};
}
// The original drifts slowly on two sine waves. Full turns per loop of the
// film keep the drift continuous.
const turns=(rate,span)=>2*PI*round(rate*span/(2*PI))/span;
export function drift(index,clock,span) {
  return [sin(clock*turns(.09,span)+index*2.1)*.055,cos(clock*turns(.07,span)+index*1.7)*.038];
}
// Scale and offset of a stage in the coordinates of the window.
export function place(size,index,stage,w,h,clock,span) {
  const f=frame(size,index,w,h),k=stage===LAST?f.final:f.readable*scalesOf(index)[stage];
  const [dx,dy]=drift(index,clock,span);
  return [k*2/w,k*2/h,dx,dy,f.rotate?1:0];
}
