// The figures in high resolution. The same constructions, levels and stage
// scales as the original engine, but computed for hundreds of thousands of
// pearls and one or two recursion steps deeper.
//
// Every pearl has a fixed place on a shape. In an earlier stage that shape
// does not exist yet, and the pearl lies at the same place on the nearest
// ancestor. So whole copies travel in parallel from their parent.
const {PI,sin,cos,sqrt,floor,round,min,max,abs,hypot,atan2,log2,exp,sinh,cosh,tan,acosh,tanh}=Math;
const TAU=2*PI;
export const RANGE=1.25;                 // stages are stored as 16 bit numbers
const G1=.7548776662466927,G2=.5698402909980532,GOLD=.6180339887498949;

function hash32(value) {
  let x=value>>>0;
  x^=x>>>16;x=Math.imul(x,0x7feb352d);
  x^=x>>>15;x=Math.imul(x,0x846ca68b);
  x^=x>>>16;
  return x>>>0;
}
const random=(id,level,salt=0x51f15e)=>
  hash32(salt^Math.imul(id+1,0x9e3779b1)^Math.imul(level+1,0x85ebca77))/4294967296;

const plane=(n,k)=>Array.from({length:k},()=>new Float32Array(2*n));

// ---- Shapes that are chosen by an address ----
// The address of a pearl counts through all copies, so every copy of the
// smallest size receives the same number of pearls.
function digits(base,depth) {
  const d=new Uint8Array(depth);
  return i=>{
    // Outer levels change fastest. Neighbouring numbers lie far apart.
    for(let k=0;k<depth;k++) {d[k]=i%base;i=floor(i/base);}
    return d;
  };
}
function triangle(n,levels) {
  const out=plane(n,levels.length),deep=max(...levels),read=digits(3,deep),R=sqrt(3)/2;
  const X=[0,1,.5],Y=[0,0,R];
  for(let i=0;i<n;i++) {
    const d=read(i);
    // Even inside every triangle of every stage.
    let u=(i*G1+random(i,0)*.004)%1,v=(i*G2+random(i,1)*.004)%1;
    if(u+v>1) {u=1-u;v=1-v;}
    const lx=u+v*.5,ly=v*R;
    levels.forEach((depth,s)=>{
      let x=lx,y=ly;
      for(let k=depth-1;k>=0;k--) {x=(x+X[d[k]])*.5;y=(y+Y[d[k]])*.5;}
      out[s][2*i]=x;out[s][2*i+1]=y;
    });
  }
  return out;
}
function carpet(n,levels) {
  const out=plane(n,levels.length),deep=max(...levels),read=digits(8,deep);
  const X=[-1,0,1,-1,1,-1,0,1],Y=[-1,-1,-1,0,0,1,1,1];
  for(let i=0;i<n;i++) {
    const d=read(i),a=random(i,10)*2-1,b=random(i,11)*2-1;
    let x=0,y=0,scale=1,level=0;
    levels.forEach((depth,s)=>{
      for(;level<depth;level++) {scale/=3;x+=X[d[level]]*scale*2;y+=Y[d[level]]*scale*2;}
      out[s][2*i]=x+a*scale*.94;out[s][2*i+1]=y+b*scale*.94;
    });
  }
  return out;
}
const share=(deep,growth)=>{
  const w=[];
  let sum=0;
  for(let d=0;d<=deep;d++) w.push(sum+=growth**d);
  return w.map(x=>x/sum);
};
const pick=(value,list)=>{
  let d=0;
  while(d<list.length-1 && value>list[d]) d++;
  return d;
};
function canopy(n,levels) {
  const out=plane(n,levels.length),deep=max(...levels),cdf=share(deep,1.30);
  const ratio=.7,angle=31*PI/180;
  const px=new Float64Array(deep+1),py=new Float64Array(deep+1),qx=new Float64Array(deep+1),qy=new Float64Array(deep+1);
  for(let i=0;i<n;i++) {
    const target=pick((i*GOLD)%1,cdf),along=(i*G1+random(i,3)*.2)%1;
    let h=PI/2,length=1;
    px[0]=0;py[0]=-1;qx[0]=0;qy[0]=0;
    for(let d=1;d<=target;d++) {
      h+=(random(i,d,0x3d61af)<.5?-1:1)*angle;length*=ratio;
      px[d]=qx[d-1];py[d]=qy[d-1];
      qx[d]=px[d]+cos(h)*length;qy[d]=py[d]+sin(h)*length;
    }
    // Branches have a width that shrinks with their length.
    const [ox,oy]=dusty(i,.0105);
    levels.forEach((depth,s)=>{
      const d=min(target,depth),w=.7**d*1.25+.10;
      out[s][2*i]=px[d]+(qx[d]-px[d])*along+ox*w;
      out[s][2*i+1]=py[d]+(qy[d]-py[d])*along+oy*w;
    });
  }
  return out;
}
function hTree(n,levels) {
  const out=plane(n,levels.length),deep=max(...levels),cdf=share(deep,1.86);
  const X=new Float64Array(deep+1),Y=new Float64Array(deep+1);
  for(let i=0;i<n;i++) {
    const target=pick((i*GOLD)%1,cdf);
    let size=1;
    for(let d=1;d<=target;d++) {
      const c=floor(random(i,d,0x7e419d)*4);
      X[d]=X[d-1]+(c&1?1:-1)*size;Y[d]=Y[d-1]+(c&2?1:-1)*size;size*=.5;
    }
    const bar=floor(random(i,0,0x2a69d5)*3),a=((i*G1+random(i,3)*.2)%1)*2-1,[ox,oy]=dusty(i,.010);
    levels.forEach((depth,s)=>{
      const d=min(target,depth),k=.5**d,w=k+.16;
      out[s][2*i]=X[d]+(bar?bar===1?-k:k:a*k)+ox*w;
      out[s][2*i+1]=Y[d]+(bar?a*k:0)+oy*w;
    });
  }
  return out;
}
function fern(n,levels) {
  const out=plane(n,levels.length),deep=max(...levels),choice=new Float64Array(deep);
  for(let i=0;i<n;i++) {
    for(let k=0;k<deep;k++) choice[k]=random(i,k,0x4b1d9f);
    choice[0]=(i*GOLD)%1;choice[1]=(i*G1)%1;
    const sx=(random(i,0,0x13ac71)-.5)*.18,sy=random(i,0,0x71da23)*.18;
    levels.forEach((depth,s)=>{
      let x=sx,y=sy;
      for(let k=depth-1;k>=0;k--) {
        const c=choice[k],u=x,v=y;
        if(c<.01) {x=0;y=.16*v;}
        else if(c<.86) {x=.85*u+.04*v;y=-.04*u+.85*v+1.6;}
        else if(c<.93) {x=.2*u-.26*v;y=.23*u+.22*v+1.6;}
        else {x=-.15*u+.28*v;y=.26*u+.24*v+.44;}
      }
      out[s][2*i]=x;out[s][2*i+1]=y;
    });
  }
  return out;
}

// ---- Curves ----
// Most pearls lie on the line. A few lie next to it like loose sand.
const pair=[0,0];
function dusty(i,width) {
  const a=random(i,31)*TAU,u=random(i,32),r=width*(u<.80?.34*sqrt(u/.8):.34+2.4*((u-.8)/.2)**3);
  pair[0]=cos(a)*r;pair[1]=sin(a)*r;
  return pair;
}
function follow(n,curves,width=.0022) {
  const out=plane(n,curves.length);
  curves.forEach((curve,s)=>{
    const m=curve.length/2-1;
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(let i=0;i<=m;i++) {
      x0=min(x0,curve[2*i]);x1=max(x1,curve[2*i]);
      y0=min(y0,curve[2*i+1]);y1=max(y1,curve[2*i+1]);
    }
    const w=width*max(x1-x0,y1-y0)*.5;
    for(let i=0;i<n;i++) {
      const p=i/(n-1)*m,k=min(m-1,floor(p)),t=p-k,[ox,oy]=dusty(i,w);
      out[s][2*i]=curve[2*k]+(curve[2*k+2]-curve[2*k])*t+ox;
      out[s][2*i+1]=curve[2*k+1]+(curve[2*k+3]-curve[2*k+1])*t+oy;
    }
  });
  return out;
}
function turtle(axiom,rules,depth,turn,draw) {
  let word=axiom;
  for(let k=0;k<depth;k++) word=word.replace(/[A-Z]/g,c=>rules[c]||c);
  const line=[0,0];
  let x=0,y=0,h=0;
  for(const c of word) {
    if(draw.includes(c)) {x+=cos(h*turn);y+=sin(h*turn);line.push(x,y);}
    else if(c==='+') h++;
    else if(c==='-') h--;
  }
  return Float64Array.from(line);
}
// Seven smaller snowflakes fill a snowflake: one in the middle, turned by 30
// degrees, and one in each of the six tips. The outline keeps half of the
// pearls.
function koch(n,levels) {
  const curves=levels.map(d=>{
    const line=turtle('F--F--F',{F:'F+F--F+F'},d,PI/3,'F');
    // Centre of the first triangle, radius one.
    for(let i=0;i<line.length;i+=2) {
      const k=sqrt(3)/3**d;
      line[i]=line[i]*k-sqrt(3)/2;line[i+1]=line[i+1]*k+.5;
    }
    return line;
  });
  const list=[{x:0,y:0,r:1,turn:0,parent:0,level:0}],limits=[1,1,8,8,57,400];
  for(let i=0;list.length<400;i++) {
    const c=list[i];
    list.push({x:c.x,y:c.y,r:c.r/sqrt(3),turn:c.turn+PI/6,parent:i,level:c.level+1});
    for(let j=0;j<6;j++) {
      const a=c.turn+PI/2+TAU*j/6;
      list.push({x:c.x+c.r*2/3*cos(a),y:c.y+c.r*2/3*sin(a),r:c.r/3,turn:c.turn,parent:i,level:c.level+1});
    }
  }
  list.length=400;
  let inner=0;
  list.forEach((c,i)=>{c.weight=i?c.r**1.1:0;inner+=c.weight;});
  list[0].weight=inner*1.3;
  return travelling(n,list,limits,(c,u,v,own,s)=>{
    const line=curves[s],m=line.length/2-1,p=u*m,k=min(m-1,floor(p)),t=p-k,r=c.r+fine(v)*.0022*(.25+c.r);
    const x=(line[2*k]+(line[2*k+2]-line[2*k])*t)*r,y=(line[2*k+1]+(line[2*k+3]-line[2*k+1])*t)*r;
    const co=cos(c.turn),si=sin(c.turn);
    spot[0]=c.x+x*co-y*si;spot[1]=c.y+x*si+y*co;
    return spot;
  });
}
const arrowhead=(n,levels)=>follow(n,levels.map(d=>turtle('A',{A:'B-A-B',B:'A+B+A'},d,PI/3,'AB')));
const gosper=(n,levels)=>follow(n,levels.map(d=>{
  const line=turtle('A',{A:'A-B--B+A++AA+B-',B:'+A-BB--B-A++A+B'},d,PI/3,'AB');
  const c=cos(d*Math.atan(sqrt(3)/5)),s=sin(d*Math.atan(sqrt(3)/5));
  for(let i=0;i<line.length;i+=2) {const x=line[i],y=line[i+1];line[i]=x*c-y*s;line[i+1]=x*s+y*c;}
  return line;
}));
const hilbert=(n,levels)=>follow(n,levels.map(order=>{
  const side=2**order,line=new Float64Array(2*side*side);
  for(let i=0;i<side*side;i++) {
    let x=0,y=0,v=i;
    for(let s=1;s<side;s*=2) {
      const rx=1&(v>>1),ry=1&(v^rx);
      if(!ry) {if(rx) {x=s-1-x;y=s-1-y;}[x,y]=[y,x];}
      x+=s*rx;y+=s*ry;v>>=2;
    }
    line[2*i]=x;line[2*i+1]=y;
  }
  return line;
}));
// Every fold turns the dragon by 45 degrees. The finished figure lies as in
// the original, which ends after 14 folds.
const dragon=(n,levels)=>follow(n,levels.map(depth=>{
  let line=[0,0,1,0];
  for(let k=0;k<depth;k++) {
    const px=line[line.length-2],py=line[line.length-1];
    for(let i=line.length-4;i>=0;i-=2) line.push(px-(line[i+1]-py),py+(line[i]-px));
  }
  const turn=(14-levels[levels.length-1])*-PI/4,c=cos(turn),s=sin(turn);
  for(let i=0;i<line.length;i+=2) {const x=line[i],y=line[i+1];line[i]=x*c-y*s;line[i+1]=x*s+y*c;}
  return Float64Array.from(line);
}));

// ---- Shapes that travel ----
// "size" is the visible length of each shape, "place" puts a pearl with the
// local coordinates (u,v) on it. A child points to its parent.
function travelling(n,shapes,limits,place,least=6) {
  const out=plane(n,limits.length),m=shapes.length;
  let sum=0;
  for(const s of shapes) sum+=s.weight;
  const free=n-least*m;
  let used=0,at=0;
  shapes.forEach((shape,index)=>{
    used+=shape.weight;
    const stop=index===m-1?n:round(least*(index+1)+free*used/sum),count=stop-at;
    const chain=limits.map(limit=>{
      let k=index;
      while(k>=limit) k=shapes[k].parent;
      return shapes[k];
    });
    for(let j=0;at<stop;at++,j++) {
      const u=(j+.5)/count,v=random(at,41);
      limits.forEach((limit,s)=>{
        const p=place(chain[s],u,v,shape,s);
        out[s][2*at]=p[0];out[s][2*at+1]=p[1];
      });
    }
  });
  return out;
}
const spot=[0,0];
const fine=v=>(v<.86?(v/.86-.5)*.55:(v<.93?-1:1)*(.275+2.2*(((v-.86)%.07)/.07)**3));
function onCircle(c,u,v) {
  const a=c.phase+u*TAU,r=c.r+fine(v)*.0034*(.35+c.r);
  spot[0]=c.x+cos(a)*r;spot[1]=c.y+sin(a)*r;
  return spot;
}
// Descartes: four circles that touch have a fifth. The heap returns the
// largest gap first, in the order of the original.
function gasket(n,limits) {
  const bend=1+2/sqrt(3),offset=1-1/bend,total=limits[limits.length-1];
  const circles=[{k:-1,x:0,y:0,r:1,parent:0},...[0,1,2].map(i=>({k:bend,
    x:offset*cos(-PI/2+TAU*i/3),y:offset*sin(-PI/2+TAU*i/3),r:1/bend,parent:0}))];
  const heap=[];
  let serial=0;
  const before=(a,b)=>a.c.r-b.c.r>1e-12 || (abs(a.c.r-b.c.r)<=1e-12 && a.serial<b.serial);
  function push(item) {
    let i=heap.push(item)-1;
    while(i && before(heap[i],heap[(i-1)>>1])) {
      const p=(i-1)>>1;
      [heap[i],heap[p]]=[heap[p],heap[i]];i=p;
    }
  }
  function pop() {
    const top=heap[0],last=heap.pop();
    if(heap.length) {
      heap[0]=last;
      for(let i=0;;) {
        let k=i;
        for(const j of [2*i+1,2*i+2]) if(j<heap.length && before(heap[j],heap[k])) k=j;
        if(k===i) break;
        [heap[i],heap[k]]=[heap[k],heap[i]];i=k;
      }
    }
    return top;
  }
  function gap(a,b,c,old) {
    const k=2*(a.k+b.k+c.k)-old.k;
    if(k<=0) return;
    push({a,b,old,third:c,serial:serial++,c:{k,r:1/k,
      x:(2*(a.k*a.x+b.k*b.x+c.k*c.x)-old.k*old.x)/k,
      y:(2*(a.k*a.y+b.k*b.y+c.k*c.y)-old.k*old.y)/k}});
  }
  const [outer,p,q,s]=circles;
  gap(p,q,s,outer);gap(outer,q,s,p);gap(outer,p,s,q);gap(outer,p,q,s);
  circles.forEach((c,i)=>c.index=i);
  while(circles.length<total) {
    const {a,b,third:c,old,c:circle}=pop();
    const near=[a,b,c].filter(o=>o.k>0 && o.r>circle.r).sort((x,y)=>y.r-x.r || x.index-y.index)[0];
    circle.index=circles.length;circle.parent=near?.index??0;
    circles.push(circle);
    gap(b,c,circle,a);gap(a,c,circle,b);gap(a,b,circle,c);
  }
  circles.forEach((c,i)=>{c.phase=random(i,0,0xa90117)*TAU;c.weight=c.r**.82*(i?1:.42);});
  return travelling(n,circles,limits,(c,u,v,own)=>{
    const a=own.phase+u*TAU,r=c.r+fine(v)*.0034*(.35+c.r);
    spot[0]=c.x+cos(a)*r;spot[1]=c.y+sin(a)*r;
    return spot;
  });
}

// Steiner chains: a ring of circles rolls between two circles. An inversion
// moves the inner circle off centre. Every circle holds the next chain.
function steiner(n,limits) {
  const list=[{x:0,y:0,r:1,parent:0,turn:.35,level:0}];
  const rings=[9,7,6,5],off=[.26,.30,.30,.28];
  let first=0;
  for(let level=0;level<4;level++) {
    const last=list.length;
    for(let i=first;i<last;i++) {
      const c=list[i],m=rings[level],s=sin(PI/m),inner=(1-s)/(1+s),middle=(1+inner)/2,small=(1-inner)/2;
      const a=off[level]*(level%2?-1:1);
      // Mobius map of the unit disc to itself. It keeps circles circles.
      const image=(x,y,r)=>{
        const d=hypot(x,y),h=atan2(y,x);
        const f=z=>{
          const [zx,zy]=z,nx=zx+a,ny=zy,dx=1+a*zx,dy=a*zy,q=dx*dx+dy*dy;
          return [(nx*dx+ny*dy)/q,(ny*dx-nx*dy)/q];
        };
        // The images of three points give the circle.
        const p=[0,1,2].map(k=>f([x+r*cos(h+TAU*k/3),y+r*sin(h+TAU*k/3)]));
        const [A,B,C]=p,D=2*(A[0]*(B[1]-C[1])+B[0]*(C[1]-A[1])+C[0]*(A[1]-B[1]));
        const sq=q=>q[0]*q[0]+q[1]*q[1];
        const ux=(sq(A)*(B[1]-C[1])+sq(B)*(C[1]-A[1])+sq(C)*(A[1]-B[1]))/D;
        const uy=(sq(A)*(C[0]-B[0])+sq(B)*(A[0]-C[0])+sq(C)*(B[0]-A[0]))/D;
        return [ux,uy,hypot(A[0]-ux,A[1]-uy)];
      };
      const co=cos(c.turn),si=sin(c.turn);
      const add=(x,y,r)=>{
        const [ux,uy,ur]=image(x,y,r);
        list.push({x:c.x+c.r*(ux*co-uy*si),y:c.y+c.r*(ux*si+uy*co),r:c.r*ur*.985,parent:i,
          turn:c.turn+atan2(uy,ux)+PI,level:level+1});
      };
      add(0,0,inner);
      for(let k=0;k<m;k++) add(middle*cos(TAU*(k+.5)/m),middle*sin(TAU*(k+.5)/m),small);
    }
    first=last;
  }
  // Large circles first, like the gasket.
  const order=list.map((_,i)=>i).filter(i=>list[i].r>.0024).sort((a,b)=>list[b].r*.42**list[b].level-list[a].r*.42**list[a].level || a-b);
  const where=[];
  order.forEach((o,i)=>where[o]=i);
  const shapes=order.map(o=>({...list[o],parent:where[list[o].parent]}));
  shapes.forEach((c,i)=>{c.weight=c.r**.92*(i?1:.45);});
  return travelling(n,shapes,limits.map(l=>min(l,shapes.length)),(c,u,v,own)=>{
    const a=c.turn+u*TAU,r=c.r+fine(v)*.0034*(.35+c.r);
    spot[0]=c.x+cos(a)*r;spot[1]=c.y+sin(a)*r;
    return spot;
  });
}

// Duerer, 1525: six pentagons fit into one, the middle one upside down.
function pentagons(n,limits) {
  const phi=(1+sqrt(5))/2,k=1/(phi*phi);
  const list=[{x:0,y:0,r:1,turn:PI/2,parent:0,level:0}];
  for(let i=0;list.length<limits[limits.length-1];i++) {
    const c=list[i],d=c.r*(1-k);
    list.push({x:c.x,y:c.y,r:c.r*k,turn:c.turn+PI,parent:i,level:c.level+1});
    for(let j=0;j<5;j++) {
      const a=c.turn+TAU*j/5;
      list.push({x:c.x+d*cos(a),y:c.y+d*sin(a),r:c.r*k,turn:c.turn,parent:i,level:c.level+1});
    }
  }
  list.length=limits[limits.length-1];
  list.forEach(c=>{c.weight=c.r**.86;});
  return travelling(n,list,limits,(c,u,v)=>{
    const p=u*5,j=floor(p),t=p-j,a=c.turn+TAU*j/5,b=a+TAU/5,r=c.r*.965+fine(v)*.0040*(.3+c.r);
    spot[0]=c.x+r*(cos(a)+(cos(b)-cos(a))*t);
    spot[1]=c.y+r*(sin(a)+(sin(b)-sin(a))*t);
    return spot;
  });
}

// Regular tiling of the hyperbolic plane in the Poincare disc. Every tile is
// the mirror image of its parent, so it opens over the common edge.
function tiling(n,limits,p=5,q=4) {
  // Corner of the central tile.
  const corner=sqrt(cos(PI/p+PI/q)/cos(PI/p-PI/q));
  const base=Array.from({length:p},(_,k)=>[corner*cos(TAU*(k+.5)/p+PI/2),corner*sin(TAU*(k+.5)/p+PI/2)]);
  // Mirror line through two points: a circle at right angles to the edge.
  function mirror(a,b) {
    const D=2*(a[0]*b[1]-a[1]*b[0]);
    if(abs(D)<1e-9) return null;
    const A=a[0]*a[0]+a[1]*a[1]+1,B=b[0]*b[0]+b[1]*b[1]+1;
    const x=(A*b[1]-B*a[1])/D,y=(B*a[0]-A*b[0])/D;
    return [x,y,x*x+y*y-1];
  }
  const reflect=(m,z)=>{
    if(!m) return z;
    const dx=z[0]-m[0],dy=z[1]-m[1],k=m[2]/(dx*dx+dy*dy);
    return [m[0]+dx*k,m[1]+dy*k];
  };
  const list=[{path:[],c:[0,0],v:base,parent:0}],seen=new Map([['0,0',0]]);
  const total=limits[limits.length-1];
  for(let i=0;i<list.length && list.length<total;i++) {
    const t=list[i];
    for(let k=0;k<p && list.length<total;k++) {
      const m=mirror(t.v[k],t.v[(k+1)%p]),c=reflect(m,t.c);
      const grain=3e4,key=round(c[0]*grain)+','+round(c[1]*grain);
      if(seen.has(key)) continue;
      seen.set(key,list.length);
      list.push({c,v:t.v.map(z=>reflect(m,z)),parent:i,m});
    }
  }
  list.forEach(t=>{t.size=hypot(t.v[0][0]-t.v[1][0],t.v[0][1]-t.v[1][1])+hypot(t.v[2][0]-t.v[1][0],t.v[2][1]-t.v[1][1]);});
  list.forEach(t=>{t.weight=t.size**1.12;});
  // Local coordinates: an edge, a place on it and the distance to the centre.
  return travelling(n,list,limits,(t,u,v)=>{
    const second=v>.70,w=second?(v-.70)/.30:v/.70,scale=second?.52:.93;
    const g=(u*p*(second?1:1))%p,j=floor(g),s=g-j,a=t.v[j],b=t.v[(j+1)%p];
    // Point on the geodesic edge, then towards the centre of the tile.
    const m=mirror(a,b);
    let x,y;
    if(m) {
      const r=sqrt(m[2]),h0=atan2(a[1]-m[1],a[0]-m[0]);
      let dh=atan2(b[1]-m[1],b[0]-m[0])-h0;
      if(dh>PI) dh-=TAU;
      if(dh<-PI) dh+=TAU;
      x=m[0]+r*cos(h0+dh*s);y=m[1]+r*sin(h0+dh*s);
    } else {x=a[0]+(b[0]-a[0])*s;y=a[1]+(b[1]-a[1])*s;}
    const k=scale+fine(w)*.006*(.4+.2/t.size);
    spot[0]=t.c[0]+(x-t.c[0])*k;spot[1]=t.c[1]+(y-t.c[1])*k;
    return spot;
  });
}

// Doyle spiral: every circle touches six others, and each is the same step
// of the spiral larger and further round than the one before.
function doyle(n,limits,p=9,q=21) {
  // Two steps A and B with A^p = B^q close the spiral. Newton's method.
  const f=(z,t)=>{
    const w=z**(p/q),s=(p*t+TAU)/q,gap=(x,y)=>x*x+y*y;
    const a=gap(z*cos(t)-1,z*sin(t))/(z+1)**2;
    const b=gap(w*cos(s)-1,w*sin(s))/(w+1)**2;
    const c=gap(z*cos(t)-w*cos(s),z*sin(t)-w*sin(s))/(z+w)**2;
    return [a-b,a-c,a];
  };
  let z=2,t=0;
  for(let k=0;k<200;k++) {
    const [a,b]=f(z,t),e=1e-7,[a1,b1]=f(z+e,t),[a2,b2]=f(z,t+e);
    const j11=(a1-a)/e,j12=(a2-a)/e,j21=(b1-b)/e,j22=(b2-b)/e,d=j11*j22-j12*j21;
    z-=(a*j22-b*j12)/d*.7;t-=(b*j11-a*j21)/d*.7;
  }
  const r=sqrt(f(z,t)[2]),w=z**(p/q),s=(p*t+TAU)/q,least=.0035,shapes=[];
  for(let arm=0;arm<p;arm++) for(let row=0;;row++) {
    const m=w**-row*z**-arm;
    if(m<least) {if(!row) break;else break;}
    shapes.push({m,a:-t*arm-s*row,arm,row});
  }
  // The arms end at different sizes. Continue all of them up to the rim.
  for(let arm=1;arm<p;arm++) for(let row=-1;;row--) {
    const m=w**-row*z**-arm;
    if(m>1.0001) break;
    shapes.push({m,a:-t*arm-s*row,arm,row});
  }
  shapes.sort((x,y)=>x.m-y.m);
  const at=new Map(shapes.map((c,i)=>[c.arm+','+c.row,i]));
  shapes.forEach((c,i)=>{
    c.parent=at.get(c.arm+','+(c.row+1))??0;
    if(c.parent>=i) c.parent=0;
    c.x=c.m*cos(c.a);c.y=c.m*sin(c.a);c.r=c.m*r*.985;c.weight=c.r**.86;
  });
  const total=shapes.length;
  return travelling(n,shapes,limits.map(l=>round(l*total)),(c,u,v)=>{
    // Seven small circles fill every circle.
    let x=c.x,y=c.y,r=c.r,a=c.a+u*TAU;
    const width=.0034*(.12*c.m+c.r);
    if(v>.46) {
      const g=u*7,j=floor(g);
      a=c.a+(g-j)*TAU;r*=.327;
      if(j) {x+=2*r*1.012*cos(c.a+TAU*j/6);y+=2*r*1.012*sin(c.a+TAU*j/6);}
    }
    r+=fine(v>.46?(v-.46)/.54:v/.46)*width;
    spot[0]=x+cos(a)*r;spot[1]=y+sin(a)*r;
    return spot;
  });
}

// ---- Bodies ----
function julia(cr,ci,rotation,o) {
  return n=>{
    const cycle=[];
    for(let i=0,x=0,y=0;i<o.period;i++) {cycle.push([x,y]);const u=x*x-y*y+cr;y=2*x*y+ci;x=u;}
    const co=cos(rotation),si=sin(rotation),near=o.attraction**2,[x0,x1,y0,y1]=o.bounds;
    const final=new Float32Array(2*n),base=round(n*.36),band=round(n*.46);
    let at=0;
    [base,band,n-base-band].forEach((count,kind)=>{
      const salt=o.salt^[0,0x51b7a3,0xa93e17][kind];
      let u=random(0,kind,salt),v=random(1,kind,salt);
      for(let got=0,tries=0;got<count;tries++) {
        u=(u+G1)%1;v=(v+G2)%1;
        const X=x0+(x1-x0)*u,Y=y0+(y1-y0)*v;
        let x=X,y=Y,settle=-1,inside=true,dx=0,dy=0;
        for(let k=0;k<110;k++) {
          const xx=x*x,yy=y*y;
          if(xx+yy>4) {inside=false;break;}
          if(settle<0) for(const c of cycle) if((x-c[0])**2+(y-c[1])**2<=near) {settle=k;dx=x-c[0];dy=y-c[1];break;}
          // After it settles near the cycle the point cannot leave.
          if(settle>=0) break;
          y=2*x*y+ci;x=xx-yy+cr;
        }
        if(!inside) continue;
        if(tries<count*80) {
          if(kind===1) {
            // Joints of a mosaic. Points that reach the cycle in the same
            // step form a row, and the direction of their arrival cuts the
            // row into stones. Every step doubles the number of stones.
            if(settle<0) continue;
            const ring=(dx*dx+dy*dy)/near,cut=abs(sin(o.stones*atan2(dy,dx)))*ring**.25;
            if(ring<.86 && cut>.055) continue;
          }
          if(kind===2 && settle>=0 && settle<10) continue;
        }
        final[2*at]=X*co-Y*si;final[2*at+1]=X*si+Y*co;
        at++;got++;
      }
    });
    let a=1e9,b=-1e9,c=1e9,d=-1e9;
    for(let i=0;i<n;i++) {a=min(a,final[2*i]);b=max(b,final[2*i]);c=min(c,final[2*i+1]);d=max(d,final[2*i+1]);}
    const cx=(a+b)/2,cy=(c+d)/2,far=hypot(b-a,d-c)/2*.94;
    const out=plane(n,6);
    [1.18,1.13,1.08,1.035,1.012,1].forEach((power,s)=>{
      const twist=[.08,.05,.03,.01,.004,0][s];
      for(let i=0;i<n;i++) {
        const dx=final[2*i]-cx,dy=final[2*i+1]-cy,r=hypot(dx,dy)/far,w=far*r**power,h=atan2(dy,dx)+twist*(1-r);
        out[s][2*i]=cx+cos(h)*w;out[s][2*i+1]=cy+sin(h)*w;
      }
    });
    out.shared=true;
    return out;
  };
}
// Diffusion-limited aggregation (Witten and Sander, 1981). The walk of all
// grains is slow, so the finished tree is a small file: x, y and parent.
let grown;
async function brownian(n,limits) {
  grown??=new Uint16Array(await (await fetch(new URL('../assets/tree.bin',import.meta.url))).arrayBuffer());
  const nodes=grown.length/3,X=new Float32Array(nodes),Y=new Float32Array(nodes),parent=new Uint16Array(nodes);
  for(let i=0;i<nodes;i++) {X[i]=grown[3*i]/32767.5-1;Y[i]=grown[3*i+1]/32767.5-1;parent[i]=grown[3*i+2];}
  const mass=new Float32Array(nodes).fill(1),cdf=new Float64Array(nodes);
  for(let i=nodes-1;i>0;i--) mass[parent[i]]+=mass[i];
  let total=0;
  for(let i=0;i<nodes;i++) cdf[i]=total+=mass[i]**.45-.35;
  const out=plane(n,limits.length),last=limits.map(l=>max(3,round(l*nodes)));
  let node=0;
  for(let i=0;i<n;i++) {
    const goal=(i+.5)/n*total;
    while(cdf[node]<goal) node++;
    const a=random(i,0,0x71c3)*TAU,r=sqrt(random(i,1,0x71c3)),t=random(i,2,0x71c3);
    last.forEach((stop,s)=>{
      let k=node;
      while(k>=stop) k=parent[k];
      const w=(limits[s]<.01?.0021:.00052*min(60,mass[k]*limits[s]+1)**.40+.00028)*r;
      const q=parent[k];
      out[s][2*i]=X[k]+(X[q]-X[k])*t+cos(a)*w;
      out[s][2*i+1]=Y[k]+(Y[q]-Y[k])*t+sin(a)*w;
    });
  }
  return out;
}

const plain=[.2,.36,.6,.82,1,1],round1=[.2,.4,.63,.84,1,1];
export const figures=[
  {id:'triangle',name:'Sierpiński triangle',make:triangle,levels:[1,2,4,6,8,11]},
  {id:'koch',name:'Koch snowflake',make:koch,levels:[0,1,2,3,5,7]},
  {id:'gasket',name:'Apollonian gasket',make:gasket,levels:[4,12,40,128,420,3200]},
  {id:'canopy',name:'Binary canopy',make:canopy,levels:[0,2,4,7,10,13],rotate:true},
  {id:'carpet',name:'Sierpiński carpet',make:carpet,levels:[1,2,3,4,5,7]},
  {id:'tiling',name:'Hyperbolic tiling',make:tiling,levels:[1,6,21,61,166,1161]},
  {id:'hilbert',name:'Hilbert curve',make:hilbert,levels:[1,2,3,4,6,7]},
  {id:'h-tree',name:'Recursive H-tree',make:hTree,levels:[0,1,2,3,4,6]},
  {id:'steiner',name:'Steiner chains',make:steiner,levels:[1,11,40,150,620,4000]},
  {id:'gosper',name:'Gosper flowsnake',make:gosper,levels:[1,2,3,4,5,6]},
  {id:'arrowhead',name:'Sierpiński arrowhead',make:arrowhead,levels:[0,2,4,6,7,9],rotate:true},
  {id:'pentagons',name:'Dürer pentagons',make:pentagons,levels:[1,7,43,259,1555,9331]},
  {id:'fern',name:'Barnsley fern',make:fern,levels:[2,4,7,11,18,30],rotate:true},
  {id:'dragon',name:'Heighway dragon',make:dragon,levels:[2,5,8,11,14,16],rotate:true},
  {id:'doyle',name:'Doyle spiral',make:doyle,levels:[.10,.24,.42,.62,.82,1]},
  {id:'basilica',name:'Filled Julia · Basilica',scales:round1,make:julia(-1,0,0,
    {period:2,stones:2,bounds:[-1.75,1.75,-1.25,1.25],attraction:.07,salt:0x1ba51c})},
  {id:'tree',name:'Brownian tree',make:brownian,levels:[.0010,.012,.06,.22,.58,1]},
  {id:'rosette',name:'Filled Julia · Period-4 rosette',scales:round1,make:julia(.282271390766914,.530060617578526,-8*PI/180,
    {period:4,stones:2,bounds:[-1.6,1.55,-1.35,1.85],attraction:.055,salt:0x4e0517})}
];
export const scalesOf=i=>figures[i].scales||plain;

function box(a) {
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  for(let i=0;i<a.length;i+=2) {
    const x=a[i],y=a[i+1];
    if(x<x0) x0=x;if(x>x1) x1=x;if(y<y0) y0=y;if(y>y1) y1=y;
  }
  return [(x0+x1)/2,(y0+y1)/2,(x1-x0)/2,(y1-y0)/2];
}
// Hilbert order, so that neighbours in one figure are neighbours in the next.
function ordered(a,n) {
  const keys=new Uint32Array(n),count=new Uint32Array(1<<20),order=new Uint32Array(n);
  for(let i=0;i<n;i++) {
    let x=max(0,min(1023,round((a[2*i]+1)*511.5))),y=max(0,min(1023,round((a[2*i+1]+1)*511.5))),key=0;
    for(let s=512;s;s>>=1) {
      const rx=x&s?1:0,ry=y&s?1:0;
      key+=s*s*((3*rx)^ry);
      if(!ry) {
        if(rx) {x=s-1-x;y=s-1-y;}
        const t=x;x=y;y=t;
      }
    }
    count[keys[i]=key]++;
  }
  for(let i=0,sum=0;i<count.length;i++) {const c=count[i];count[i]=sum;sum+=c;}
  for(let i=0;i<n;i++) order[count[keys[i]]++]=i;
  return order;
}
const gcd=(a,b)=>b?gcd(b,a%b):a;
// Slot of a pearl in memory. Any first part of the list is an even sample.
export function stride(n) {
  let k=round(n*GOLD);
  while(gcd(k,n)>1) k++;
  return k;
}
export async function forge(index,n) {
  const {make,levels}=figures[index],sets=await make(n,levels),last=sets.length-1;
  const boxes=sets.map(box);
  sets.forEach((a,s)=>{
    const [cx,cy,w,h]=boxes[sets.shared?last:s],k=1/max(w,h,1e-4);
    for(let i=0;i<a.length;i+=2) {a[i]=(a[i]-cx)*k;a[i+1]=(a[i+1]-cy)*k;}
  });
  const full=sets[last],order=ordered(full,n),step=stride(n);
  const rest=sets.shared?[0,0,0,0,0,0]:[.012,.018,.024,.03,.02,0];
  const unit=32767/RANGE,limit=x=>max(-32767,min(32767,round(x*unit)));
  const stages=sets.map((a,s)=>{
    const out=new Int16Array(2*n),q=rest[s];
    for(let slot=0,rank=0;slot<n;slot++) {
      const i=2*order[rank];
      out[2*slot]=limit(a[i]+(full[i]-a[i])*q);
      out[2*slot+1]=limit(a[i+1]+(full[i+1]-a[i+1])*q);
      if((rank+=step)>=n) rank-=n;
    }
    return out;
  });
  const [,,w0,h0]=box(sets[0]),[,,w,h]=box(full);
  return {index,n,stages,width:2*w,height:2*h,seed:[2*w0,2*h0]};
}
