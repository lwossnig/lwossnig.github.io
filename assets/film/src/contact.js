// Build a vertical quantile table from projected points on the actual
// surface. Adjacent columns share samples when distant slopes are sparse.
const width=384,rows=64;
export function contacts(sites) {
  const columns=Array.from({length:width},()=>[]);
  const result=new Float32Array(width*rows*2);
  const {min,floor}=Math;
  for(let i=0;i<sites.length;i+=4) {
    const x=sites[i],y=sites[i+1],light=sites[i+2],weight=sites[i+3];
    if(!(weight>.04 && Math.abs(x)<=1 && Math.abs(y)<.995)) continue;
    const c=min(width-1,floor((x+1)*width*.5));
    const amount=weight*(.09+min(1.25,light)**2);
    columns[c].push({x,y,amount});
  }
  if(!columns.some(c=>c.length)) throw Error('No exposed surface at the joint');
  for(let i=0;i<width;i++) {
    const points=columns[i].slice();
    for(let r=1;points.length<48 && r<width;r++) {
      if(i>=r) points.push(...columns[i-r]);
      if(i+r<width) points.push(...columns[i+r]);
    }
    points.sort((a,b)=>a.y-b.y);
    let sum=0;
    for(const p of points) sum+=p.amount;
    let j=0,val=points[0].amount;
    for(let k=0;k<rows;k++) {
      while(j<points.length-1 && val<sum*(k+.5)/rows) val+=points[++j].amount;
      const h=(i*rows+k)*2;
      result[h]=points[j].x;
      result[h+1]=points[j].y;
    }
  }
  return {width,rows,result};
}
