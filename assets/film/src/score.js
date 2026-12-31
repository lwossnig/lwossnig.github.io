// Hold the optical target still as the camera enters it.
function held(t,duration,end,ramp=1.1) {
  const v=end/(duration-ramp*.5);
  if(t<duration-ramp) return v*t;
  return end-v*Math.max(0,duration-t)**2/(2*ramp);
}
export function action(id,t) {
  if(id===8 || id===9) return t;
  if(id===16) return t;
  if(id===17) {
    if(t<=22) return held(t,22,10.25,2.4);
    const rise=(t-22)/10;
    // Full speed at the change to the planet, at rest only on the ground.
    return 10.25+7.75*rise*rise*(1.5-.5*rise);
  }
  if(id===18) return held(t,23.1,15.18,1.6);
  if(id===19) return t;
  throw Error('Unknown shot '+id);
}
// The camera over the dunes never rests. It starts slowly, flies in the body
// of the shot and slows down while the sand is carried to the next figure.
const ramp=(a,b,t)=>{
  const u=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return (b-a)*u*u*u*(1-u*.5)+Math.max(0,t-b);
};
export function travel(id,t,body) {
  if(id==='sand') return .20*t+.22*(ramp(-5.6,5,t)-ramp(body-5,body+5.6,t));
  if(id==='planet') return 10.25+.20*t+.62*(ramp(0,4,t)-ramp(6,11,t));
  if(id==='galaxy') return 48.8+.21*t;
  return t;
}
