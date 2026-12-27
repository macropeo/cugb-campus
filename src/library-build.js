// B002 parametric construction in metres, with local east X, north Y and elevation Z.
// Only a schedule of fabrication dimensions is read by this worker. No model loader.
const TAU=2*Math.PI,PI=Math.PI,cos=Math.cos,sin=Math.sin
const unit=a=>{const n=Math.hypot(...a)||1;return a.map(i=>i/n)}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
// One set of vertices for all repeated rectangular components in each band.
const section=()=>({p:[],s:[],c:[],uv:[],i:[],boxes:[],inks:[],samples:[]})
const lo=section(),hi=section(),fine=section()
let X,palette,partCount=0,pieces=0
let finish,k,band
function start(name,w,d,h,a,b,z){
 finish=palette[name]
 if(!finish)throw Error('Missing finish '+name)
 k=finish[3]
 if(k===32)k=114
 const m=Math.max(w*d,w*h,h*d)
 band=(m>.088||k>=32)?lo:m>.003?hi:fine
 partCount++
}
function face(a,b,c,d){
 const n=unit(cross(sub(b,a),sub(c,a)))
 const {p,s,c:color,uv,i}=band,v=p.length/3
 const ax=Math.abs(n[0]),ay=Math.abs(n[1]),az=Math.abs(n[2])
 const tex=finish[4],u=ax>ay&&ax>az?1:0,r=az>ax&&az>ay?1:2
 const A=Math.round(n[0]*127),B=Math.round(n[2]*127),C=-Math.round(n[1]*127)
 for(let point of d?[a,b,c,d]:[a,b,c]){
  p.push(X+point[0],point[2],-point[1]);s.push(A,B,C,k);color.push(finish[0],finish[1],finish[2],tex)
  if(tex)uv.push(point[u]*.642+(u===0?.38:.11),point[r]*.642)
  else uv.push(0,0)
 }
 i.push(v,v+1,v+2)
 if(d)i.push(v,v+2,v+3)
}
function hexa(a,b,c,d,e,f,g,h){
 face(d,c,b,a);face(e,f,g,h);face(a,b,f,e);face(b,c,g,f);face(c,d,h,g);face(d,a,e,h)
}
function box(m,x0,x1,y0,y1,z0,z1,dx=0,dy=0){
 const w=x1-x0,d=y1-y0,h=z1-z0
 start(m,w,d,h,x0,y0,z0)
 if(!dx&&!dy&&w>0&&d>0&&h>0&&k!==5&&k!==12){
  // Endpoints are rounded once, as for the fully expanded mesh. UVs stay in the
  // local survey coordinates so the grain is continuous along a run of windows.
  band.boxes.push(X+x0,z0,-y1,X+x1,z1,-y0,k)
  band.inks.push(finish[0],finish[1],finish[2],finish[4])
  band.samples.push(x0*.642+.38,y0*.642+.11,y0*.642,z0*.642,
                    x1*.642+.38,y1*.642+.11,y1*.642,z1*.642)
  return
 }
 hexa([x0,y0,z0],[x1,y0,z0+dx],[x1,y1,z0+dx+dy],[x0,y1,z0+dy],
 [x0,y0,z1],[x1,y0,z1+dx],[x1,y1,z1+dx+dy],[x0,y1,z1+dy])
}
function plate(m,a,b,f0,f1,r0,r1,z,h){
 start(m,b-a,Math.max(r0-f0,r1-f1),h-z,a,f0,z)
 hexa([a,f0,z],[b,f1,z],[b,r1,z],[a,r0,z],[a,f0,h],[b,f1,h],[b,r1,h],[a,r0,h])
}
function tilted(m,cx,cy,z,w,h,d,tilt=0,a=0){
 const u=cos(a),v=sin(a)
 const p=(x,y,t)=>[cx+x*u-y*v,cy+x*v+y*u,z+t]
 const l=-w*.5,r=w*.5
 start(m,w,d,h,cx,cy,z)
 hexa(p(l,-tilt,0),p(r,-tilt,0),p(r,d-tilt,0),p(l,d-tilt,0),
 p(l,0,h),p(r,0,h),p(r,d,h),p(l,d,h))
}
function tube(m,a,b,r,n=12,r2=r){
 const axis=unit(sub(b,a))
 const u=unit(cross(axis,Math.abs(axis[2])>.95?[0,1,0]:[0,0,1])),v=cross(axis,u)
 const point=(c,r,t)=>{const x=r*cos(t),y=r*sin(t);return [c[0]+u[0]*x+v[0]*y,c[1]+u[1]*x+v[1]*y,c[2]+u[2]*x+v[2]*y]}
 start(m,2*r,2*r,Math.hypot(...sub(b,a)),...a)
 let p=point(a,r,0),q=point(b,r2,0)
 for(let j=1;j<=n;j++){
  const t=j*TAU/n,p1=point(a,r,t),q1=point(b,r2,t)
  face(p,p1,q1,q);face(a,p1,p);face(b,q,q1)
  p=p1;q=q1
 }
}
function ring(m,fn,z,h,t0=0,t1=TAU,n=44){
 const p=(t,s,k)=>[...fn(t,s),k],step=(t1-t0)/n
 for(let i=0;i<n;i++){
  const a=t0+step*i,b=a+step
  start(m,1,.05,h-z,...p(a,0,z))
  hexa(p(a,0,z),p(a,1,z),p(b,1,z),p(b,0,z),p(a,0,h),p(a,1,h),p(b,1,h),p(b,0,h))
 }
}
function circular(m,x,y,r0,r1,z,h,t0,t1,n=36){
 ring(m,(t,s)=>[x+cos(t)*(s?r1:r0),y+sin(t)*(s?r1:r0)],z,h,t0,t1,n)
}
function wall(name,x0,x1,y0,y1,z0,z1,nx,nz,g=.004){
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  const w=(x1-x0)/nx,h=(z1-z0)/nz
  box(name+((i+3*j)%4),x0+i*w+g/2,x0+(i+1)*w-g/2,y0,y1,z0+j*h+g/2,z0+(j+1)*h-g/2)
 }
}
function frame(m,x1,x2,y1,y2,z1,z2,w){
 box(m,x1,x1+w,y1,y2,z1,z2);box(m,x2-w,x2,y1,y2,z1,z2)
 box(m,x1+w,x2-w,y1,y2,z1,z1+w);box(m,x1+w,x2-w,y1,y2,z2-w,z2)
}
function stations(s){
 if(typeof s==='number')return [s*.0001]
 if(Array.isArray(s))return s.map(x=>x*.0001)
 return Array.from({length:s.n},(_,i)=>(s.from+(s.to-s.from)*i/(s.n-1))*.0001)
}
function secondary({stock,railAxes,pieceCount}){
 for(const family of Object.values(stock))for(const [mat,dims,rows] of family){
  const [w,d,h,sx=0,sy=0]=dims.map(q=>q*.0001)
  for(const [xs,ys,zs] of rows){
   const Xs=stations(xs),Ys=stations(ys),Zs=stations(zs)
   for(const x of Xs)for(const y of Ys)for(const z of Zs){
    const a=z-(sx+sy)*.5
    box(mat,x-w/2,x+w/2,y-d/2,y+d/2,a-h/2,a+h/2,sx,sy);pieces++
   }
  }
 }
 if(pieces!==pieceCount)throw Error('图书馆构件数量异常')
 for(const [m,...dims] of railAxes){
  const [a,b,c,d,e,f,r]=dims.map(t=>t*.0001)
  tube(m,[a,b,c],[d,e,f],r,r>.04?14:10)
 }
}
const L=-10.585,R=10.585,step=(R-L)/23,post=i=>L+i*step
const G=139.69,P=3.26,H=4.46,A=7.765,B=8.498,C=12.092,D=15.415
function mass(){
 // Split footprint around the stepped north return and recessed south entrance.
 for(const roof of [false,true]){
  const extra=roof?.529:0,m=roof?'cement':'wall',bottom=roof?20.534:-.086,top=roof?20.704:20.604
  const a=31.14445+extra,b=23.29445+extra,t=11.16445-extra
  const y0=138.11725-extra,y1=roof?139.78825:144.25,y2=162.42725+extra,y3=176.44725-extra
  box(m,-a,-t,y0,y1,bottom,top);box(m,t,a,y0,y1,bottom,top)
  box(m,-a,a,y1,y2,bottom,top);box(m,-b,b,y2,y3,bottom,top)
  box(m,-b,a,y3,187.365+extra,bottom,top)
  box(m,-b,3.51555+extra,187.365+extra,189.725+extra,bottom,top)
 }
 // Solid masonry around four-storey window openings, with deep reveals.
 const levels=[4.213,4.925,7.431,8.931,11.437,12.937,15.443,16.943,19.449,20.914]
 for(const side of [-1,1]){
  const spans=[10.6635,11.9465,13.3795,14.1105,15.5435,16.8865,18.3195,19.0495,20.4835,21.8255,23.2595,23.9895,25.4225,26.7665,28.1985,28.9305,30.3635,31.6455]
  const sidebays=[137.616,138.757,139.717,145.697,146.617,147.337,148.257,154.262,155.472,162.928]
  for(let j=0;j<levels.length-1;j++){
   const a=levels[j],b=levels[j+1],solid=!(j%2)
   for(let i=0;i<spans.length-1;i+=2){
    const x0=spans[i],x1=solid?spans.at(-1):spans[i+1]
    box('gap',side>0?x0:-x1,side>0?x1:-x0,137.6073,138.2273,a,b)
    if(solid)break
   }
   for(let i=0;i<sidebays.length-1;i+=2){
    box('gap',side>0?31.0345:-31.6545,side>0?31.6545:-31.0345,sidebays[i],solid?sidebays.at(-1):sidebays[i+1],a,b)
    if(solid)break
   }
  }
 }
}
function stairs(){
 for(const [w,b,f,z,h,count,col,upper] of [[7.79,118.475,125.96727,.025,P,20,12,false],[10.42,134.61,138.04,P,H,10,13,true]]){
  const run=(f-b)/count,rise=(h-z)/count,tile=2*w/col
  for(let j=0;j<count;j++){
   const y=b+run*j,at=z+rise*(j+1)
   box('wall',-w,w,y+.039,y+run,z-.027,at-.035)
   for(let i=0;i<col;i++){
    const x=-w+i*tile+.0019
    box('step'+((7*i+5*j+i*j%3)%4),x,x+tile-.0038,y-.008,y+run-.01,at-.035,at)
    box('step'+((i+j+1)%4),x,x+tile-.0038,y+.004,y+.039,at-rise-.005,at-.035)
   }
   if(upper)for(const shift of [.026,.038])box('cap',.01-w,w-.01,y+shift,y+shift+.0034,at,at+.00072)
  }
  for(const sign of [-1,1]){
   const thick=upper?.287:.356,x0=sign===1?w:-w-thick,x1=x0+thick
   const low=z+(upper?.574:.66),high=h+(upper?.484:.752),slope=(high-low)/(f-b+.056)
   const from=b-.042,to=f+.014,n=upper?4:8
   start('brown1',thick,to-from,high,x0,b,z)
   hexa([x0,from,z-.052],[x1,from,z-.052],[x1,to,z-.052],[x0,to,z-.052],[x0,from,low],[x1,from,low],[x1,to,high],[x0,to,high])
   for(let i=0;i<n;i++){
    const a=from+i*(to-from)/n+.0018,d=(to-from)/n-.0036,c=low+(a-from)*slope
    box('brown'+(i%4),x0-.017,x1+.017,a,a+d,c,c+.049,0,d*slope)
   }
   if(!upper){
    const x=(x0+x1)/2
    tube('rail',[x,b+.058,low+.155+slope*.1],[x,f-.075,high+.155-slope*.089],.034,24)
    for(let i=0;i<7;i++){
     const y=b+.16+(f-b-.32)*i/6,top=low+(y-from)*slope+.052
     tube('rail',[x,y,top-.008],[x,y,top+.103],.014)
     tube('rail',[x,y,top-.019],[x,y,top+.007],.042,16)
    }
   }
  }
 }
 box('wall',L,R,138.04,G+3.91,3.102,H-.043)
 for(let i=0;i<15;i++)for(let j=0;j<8;j++){
  const w=(R-L)/15,d=(G+3.91-138.039)/8,x=L+i*w,y=138.039+j*d
  box('step'+((i+j)%4),x+.002,x+w-.002,y+.002,y+d-.002,H-.043,H)
 }
 const y=125.96727
 for(const side of [-1,1]){
  const a=side<0?-23.35444:8.148,b=side<0?-8.148:23.35444
  box('wall',a,b,y-.058,y,0,P-.002)
  wall('brown',a,b,y-.105,y-.058,.021,P-.007,15,4,.005)
  box('brown1',a,b,y-.31,y+.08,P-.037,P+.476)
  for(let i=0;i<14;i++)box('brown'+i%4,a+i*(b-a)/14+.002,a+(i+1)*(b-a)/14-.002,y-.33,y+.096,P+.476,P+.526)
  tube('rail',[a+.021,y-.096,P+.766],[b-.021,y-.096,P+.766],.034,20)
  for(let i=0;i<12;i++){
   const x=a+.14+i*(b-a-.28)/11
   tube('rail',[x,y-.096,P+.519],[x,y-.096,P+.75],.017)
   tube('rail',[x,y-.096,P+.522],[x,y-.096,P+.538],.041)
  }
 }
}

function atrium(){
 for(const i of [3,7,15,19]){
  const h=(i===7||i===15)?D:C,a=post(i)+.009,b=post(i+1)-.009
  box('wall',a+.048,b-.048,G+.05,G+.62,H,h-.012)
  const n=Math.round((h-H)/.753)
  wall('brown',a,b,G,G+.05,H,h,1,n)
  wall('brown',a,a+.048,G+.05,G+.62,H,h,1,n)
  wall('brown',b-.048,b,G+.05,G+.62,H,h,1,n)
  if(h===C)box('brown2',a,b,G,G+.37,h-.008,h+.016)
 }
 for(const [i,j] of [[0,3],[4,7],[8,15],[16,19],[20,23]]){
  box('wall',post(i),post(j),G+.05,G+.55,A,B)
  wall('brown',post(i),post(j),G,G+.05,A,B,j-i,1)
  if(i===8)continue
  const y=G+.274
  for(let k=i;k<j;k++){
   const a=post(k),b=post(k+1)
   box('door',a+.022,b-.022,y,y+.024,H+.022,A-.648)
   box('door',a+.022,b-.022,y,y+.024,A-.604,A-.022)
   box('frame',a+.023,b-.023,y-.041,y+.043,A-.655,A-.597)
   box('frame',a-.023,a+.023,y-.041,y+.064,H,A)
   box('frame',a+.023,b-.023,y-.04,y+.051,H,H+.055)
  }
  box('frame',post(j)-.023,post(j)+.023,G+.233,G+.338,H,A)
 }
 const y=G+.269
 for(let j=0;j<7;j++){
  const z0=B+j*(D-.556-B)/6,z1=j===6?D:B+(j+1)*(D-.556-B)/6
  for(let i=0;i<23;i++){
   const short=i===3||i===19
   if(i===7||i===15||short&&z1<=C+.1)continue
   const a=post(i),b=post(i+1),zl=short?Math.max(z0+.023,C+.025):z0+.023,zh=z1-.023
   if(z1-zl<.078)continue
   box('frame',a+.021,b-.021,y-.033,y+.052,z0-.018,z0+.022)
   if(j===6)box('frame',a+.021,b-.021,y-.033,y+.052,z1-.039,z1)
   if((j===1||j===5)&&i%4===1){
    const fall=(i===1||i===5||i===17||(i===21&&j===5))?.242:.012
    frame('frame',a+.02,b-.02,y-.067,y+.029,zl,zh,.033)
    const slope=fall/(zh-zl)
    const slat=(x1,x2,u,v)=>tilted('frame',(x1+x2)/2,y-.077-(zh-v)*slope,u,x2-x1,v-u,.055,(v-u)*slope)
    slat(a+.055,a+.097,zl+.019,zh-.02);slat(b-.097,b-.055,zl+.019,zh-.02)
    slat(a+.097,b-.097,zl+.019,zl+.065);slat(a+.097,b-.097,zh-.062,zh-.02)
    tilted('win'+(i+j)%6,(a+b)/2,y-.049-fall*.061,zl+.065,step-.192,zh-zl-.127,.014,(zh-zl-.127)*slope)
    if(fall>.04)for(const x of [a+.077,b-.077])tube('rail',[x,y,zl+.106],[x,y-.042-fall*.61,zl+.34],.009,8)
   }else box('win'+((Math.floor(i/4)+Math.floor(j/3))%6),a+.021,b-.021,y,y+.022,zl,z1-.02)
  }
 }
 for(let i=0;i<=23;i++)box('frame',post(i)-.021,post(i)+.021,y-.038,y+.078,[7,8,15,16].includes(i)?A:B,D)
 for(const s of [-1,1]){
  const x=s*R,a=s===1?x:x-.081,u=s===1?x-.039:x
  box('wall',a,a+.081,137.542,144.14,3.17,20.817)
  for(let j=0;j<4;j++)wall('warm',u,u+.039,137.543+j*.697,137.539+(j+1)*.697,H,20.957,1,22)
  box('brown1',u,u+.039,137.543,138.048,P,H)
 }
}
function foyer(){
 const w=3.5*step,y=G+1.327,r=1.693,d=G+2.079,h=A-.426
 for(let i=0;i<8;i++)box('bone',-w+2*w*i/8+.003,-w+2*w*(i+1)/8-.003,G+.037,y+.472,A-.092,A-.048)
 box('frame',-w,w,G+.004,y+.5,A-.047,A+.013)
 box('frame',-w,w,G-.029,G+.036,A-.043,A+.03)
 for(const [name,low,high,r0]of [['frame',h,A-.094,r+.072],['cap',h-.037,h,r+.059],['bone',h-.043,h-.037,r-.051],['frame',H,h-.04,.071]])tube(name,[0,d,low],[0,d,high],r0,68)
 circular('frame',0,d,r-.071,r+.032,H,H+.034,-PI,PI,76)
 for(let i=0;i<4;i++){
  const a=.201+i*PI/2,pt=(dist,z)=>[dist*cos(a),d+dist*sin(a),z]
  for(const [lo,hi]of [[H+.027,H+.094],[h-.12,h-.052]]){
   const [cx,cy]=pt((.061+r-.084)*.5,lo)
   tilted('frame',cx,cy,lo,r-.145,hi-lo,.063,0,a)
  }
  for(const k of [.103,r-.113])tube('frame',pt(k,H+.092),pt(k,h-.113),.033)
  tilted('rib',...pt(r*.5,H+.091),r-.213,h-H-.215,.014,0,a)
  tube('rail',pt(.56,H+1.062),pt(r-.115,H+1.062),.017)
 }
 for(const sign of [-1,1]){
  const a=sign===1?0:PI
  circular('rib',0,d,r-.006,r+.012,H+.039,h-.046,a-.916,a+.916,32)
  for(const t of [a-.916,a,a+.916])tube('frame',[r*cos(t),d+r*sin(t),H+.034],[r*cos(t),d+r*sin(t),h],.039,14)
  const x=sign>0?w-.035:-w-.015
  wall('brown',x,x+.05,G+.61,y+.132,H,A,1,5)
  box('frame',x-.009,x+.059,y-.024,y+.118,H,A-.093)
  const m=sign>0?r*.898+.074:-w+.055,n=sign>0?w-.055:-r*.898-.074
  frame('frame',m,n,y-.046,y+.06,H+.007,A-.093,.067)
  frame('frame',m+.073,n-.073,y-.051,y+.016,H+.066,h-.036,.048)
  box('frame',m+.067,n-.067,y-.049,y+.026,h-.036,h+.024)
  box('door',m+.121,n-.121,y-.014,y+.008,H+.114,h-.084)
  box('door',m+.07,n-.07,y,y+.021,h+.025,A-.167)
  const u=sign*(r*.898+.305)
  for(const z of [H+.742,H+1.589]){
   tube('rail',[u,y-.129,z],[u,y-.012,z],.014)
   tube('rail',[u,y-.041,z],[u,y-.024,z],.034)
  }
  tube('rail',[u,y-.126,H+.607],[u,y-.126,H+1.724],.019)
  for(const z of [H+.34,H+1.28,H+2.34])tube('frame',[sign*(w-.14),y-.054,z],[sign*(w-.14),y-.054,z+.113],.014)
 }
}
const radius=23.462,cy=x=>137.335+radius-Math.sqrt(radius*radius-x*x)
function crown(){
 const GL=16.914,GH=19.574,top=21.55,mid=GL+(GH-GL)*.49
 const panel=(m,a,b,y0,y1,z,h)=>plate(m,a,b,cy(a)+y0,cy(b)+y0,cy(a)+y1,cy(b)+y1,z,h)
 const fill=(m,a,b,y0,y1,z,h)=>plate(m,a,b,cy(a)+y0,cy(b)+y0,y1,y1,z,h)
 for(let i=0;i<23;i++){
  const a=post(i),b=post(i+1),x=(a+b)*.5
  for(const [z,h,j]of [[D,GL,0],[GH,top,1]]){
   for(let t=0;t<2;t++)panel('warm'+((i*5+t+2*j)%4),a+.003,b-.003,0,.067,z+(h-z)*.5*t+.003,z+(h-z)*.5*(t+1)-.003)
   panel('gap',a,b,.067,.177,z,h)
   fill('cement',a,b,.177,j?140.422:140.414,z+.06,h-.063)
   fill(j?'frame':'bone',a+.004,b-.004,.068,140.42,z,z+.06)
   fill(j?'sill':'cap',a+.002,b-.002,j?-.014:.069,140.44,h-.063,h+(j?.017:0))
  }
  panel('frame',a-.017,a+.017,.051,.185,GL,GH)
  if(i===22)panel('frame',b-.017,b+.017,.051,.185,GL,GH)
  for(const z of [GL+.019,mid,GH-.019])panel('frame',a+.017,b-.017,.058,.163,z-.018,z+.018)
  for(const [low,high]of [[GL+.04,mid-.019],[mid+.019,GH-.04]]){
   if(low<mid&&[5,9,13,17].includes(i)){
    const dy=cy(b)-cy(a),ang=Math.atan2(dy,step),w=Math.hypot(dy,step),fall=i===9||i===13?.176:.045,y=cy(x)+.046
    tilted('curve',x,y,low+.046,w-.131,high-low-.094,.016,fall,ang)
    for(const j of [-1,1]){const u=x+(step/2-.044)*j;tilted('frame',u,cy(u)+.025,low,.048,high-low,.054,fall,ang)}
    tilted('frame',x,y-.021-fall,low,w-.14,.047,.055,.004,ang)
    tilted('frame',x,y-.021,high-.047,w-.14,.047,.055,.004,ang)
   }else panel('curve',a+.017,b-.017,.106,.132,low,high)
  }
 }
 for(const x of [-6.995,6.995])panel('gold',x-.211,x+.211,-.059,-.014,19.882,21.198)
 tube('zinc',[0,138.062,top+.017],[0,138.062,top+.231],.087,24)
 tube('zinc',[0,138.062,top+.214],[0,138.062,top+3.62],.029,20,.014)
}

function auxiliary(){
 // East window hoods are half-ellipses with an oculus. West hoods are solid.
 for(let j=0;j<4;j++){
  const z=7.389+4.006*j
  ring('warm1',(t,b)=>{
   const c=cos(t),s=sin(t),cx=.417
   const a=(c/1.031)**2+(s/.899)**2,h=2*cx*c/(1.031**2)
   let u=b?(-h+Math.sqrt(h*h-4*a*((cx/1.031)**2-1)))/(2*a):1/Math.hypot(c/.309,s/.665)
   if(b&&c<-.00001)u=Math.min(u,-cx/c)
   return [31.69747+cx+c*u,154.867+s*u]
  },z,z+.173,0,TAU,48)
  ring('warm0',(t,s)=>[-31.7245-(s?.77:.001)*cos(t),154.867+(s?.89:.001)*sin(t)],z,z+.178,-PI/2,PI/2,20)
 }
 // Symmetric double flights with rounded returns.
 for(const side of [-1,1]){
  const x0=27.28045*side,x1=23.25747*side
  circular('brown1',x0,128.2363,.001,.802,-.068,1.7825,PI,TAU)
  circular('brown1',x0,128.2363,.802,.996,-.06,2.6085,PI,TAU)
  const theta=side===1?-.5*PI:.5*PI
  circular('brown1',x1,126.9633,.001,.903,-.068,3.253,theta,theta+PI)
  circular('brown1',x1,126.9633,.903,1.097,-.06,4.079,theta,theta+PI)
  const path=[[23.3509,4.017],[26.0525,2.547],[28.5085,2.547],[31.7504,.782]]
  for(const y of [128.0523,131.6613])for(let i=0;i<3;i++){
   const [a,lo]=path[i],[b,hi]=path[i+1]
   const x=side*a,u=side*b,v=y+.351
   start('brown0',b-a,.351,lo,x,y,-.055)
   hexa([x,y,-.055],[u,y,-.055],[u,v,-.055],[x,v,-.055],[x,y,lo],[u,y,hi],[u,v,hi],[x,v,lo])
  }
 }
}
// Three hand-set inscriptions. Widths, curves and stroke centres are measured in the school's 007/008 views.
function signage(){
 const left=[
  [4,7,99,7],[1,91,99,91],[6,4,6,48,4,94],[96,5,95,44,97,95],[6,47,91,47],[50,33,50,60]
 ]
 for(const y of [20,60])left.push([18,y,84,y],[18,y+13,82,y+13],[18,y+15,21,y+1],[77,y+15,82,y])
 const middle=[[6,7,84,7],[0,18,99,18],[9,30,86,30],[12,41,87,41],[10,53,90,53],[82,8,84,17,80,32],[48,1,48,58],[20,62,84,62],[24,75,79,75],[19,89,83,89],[12,53,16,65,21,92],[83,60,80,93]]
 const right=[[3,20,20,6,27,4,42,19],[25,12,26,24],[9,24,45,24],[14,25,14,73],[41,24,41,52],[14,37,43,37],[14,50,43,50],[31,51,38,66],[7,70,60,70],[62,1,70,11],[46,14,97,14],[48,13,45,25],[94,14,96,31],[57,24,58,87],[55,28,87,28],[85,25,83,43],[57,42,91,42],[57,58,95,58],[91,57,90,77],[58,77,99,77]]
 for(const [cx,w,glyph]of [[-4.72,1.126,left],[0,1.274,middle],[4.72,1.236,right]]){
  const pos=(u,v,front)=>{const x=cx+(u-50)*w/105;return [x,cy(x)-(front?.113:.037),20.695+(46-v)*.011]}
  for(const stroke of glyph)for(let i=2;i<stroke.length;i+=2){
   const [u,v,a,b]=stroke.slice(i-2,i+2),k=3.15/Math.hypot(b-v,a-u),x=(v-b)*k,z=(a-u)*k
   const dx=(a-u)*k*.6,dz=(b-v)*k*.6
   const ends=f=>[pos(u+x-dx,v+z-dz,f),pos(a+x+dx,b+z+dz,f),pos(a-x+dx,b-z+dz,f),pos(u-x-dx,v-z-dz,f)]
   start('gold',Math.hypot(a-u,b-v)*.012,.11,.09,cx,137,20)
   band=lo;hexa(...ends(false),...ends(true))
  }
  for(const dx of [-.34,0,.34])tube('gold',[cx+dx,cy(cx+dx)-.05,20.695],[cx+dx,cy(cx+dx)+.025,20.695],.017)
 }
}
self.onmessage=({data})=>{
 try{
  const before=performance.now()
  X=data.centerX;palette={}
  for(const [name,[r,g,b,kind,layer]]of Object.entries(data.finishes))palette[name]=[r,g,b].map(c=>Math.round(Math.sqrt(c)*127.5)).concat([kind,layer])
  mass();secondary(data);stairs();atrium();foyer();crown();auxiliary();signage()
  const transfers=[]
  const bands=[lo,hi,fine].map(({p,s,c,uv,i,boxes,inks,samples})=>{
   const attrs=[new Float32Array(p),new Int8Array(s),new Uint8Array(c),new Float32Array(uv),
    p.length/3<65536?new Uint16Array(i):new Uint32Array(i),
    new Float32Array(boxes),new Uint8Array(inks),new Float32Array(samples)]
   for(const a of attrs)transfers.push(a.buffer)
   return attrs
  })
  postMessage({bands,partCount,pieces,ms:performance.now()-before},transfers)
 }catch(e){postMessage({error:e.message+'\n'+e.stack})}
}

