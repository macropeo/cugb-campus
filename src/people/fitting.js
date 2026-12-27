import {Color} from 'three'
import {tone,TAU} from './mesh.js'
import {palette} from './wardrobe.js'

// The strap is cut from a thin strip with rolled edges. Sample the real jacket along the shoulder,
// so its seams and buckles follow each garment instead of hovering at a fixed offset.
function shell(g,s){
 const start=g.regions.find(r=>r.name==='outerwear')
 const arr=g.p,index=g.tr,polys=[]
 for(let j=start.start;j<start.start+start.count;j+=3){
   const ai=index[j]*3,bi=index[j+1]*3,ci=index[j+2]*3
   if(Math.max(arr[ai+1],arr[bi+1],arr[ci+1])<1.085)continue
   if(Math.max(s*arr[ai],s*arr[bi],s*arr[ci])<.066||Math.min(s*arr[ai],s*arr[bi],s*arr[ci])>.178)continue
   polys.push(ai,bi,ci)
 }
 // Intersect rays sweeping from the back, over the shoulder, and down the chest.
 return (x,phi,fallback)=>{
    const dy=Math.sin(phi),dz=Math.cos(phi),height=1.288
    let max=0
    for(let j=0;j<polys.length;j+=3){
      const a=polys[j],b=polys[j+1],c=polys[j+2]
      const x0=s*arr[a],x1=s*arr[b],x2=s*arr[c]
      if(x>Math.max(x0,x1,x2)||x<Math.min(x0,x1,x2))continue
      const u=(arr[a+1]-height)*dz-arr[a+2]*dy,v=(arr[b+1]-height)*dz-arr[b+2]*dy,w=(arr[c+1]-height)*dz-arr[c+2]*dy
      const D=(x1-x0)*(w-u)-(x2-x0)*(v-u)
      if(Math.abs(D)<1e-12)continue
      const l=((x-x0)*(w-u)+u*(x2-x0))/D,k=(-(x1-x0)*u-(x-x0)*(v-u))/D
      if(l<0||k<0||l+k>1.0001)continue
      const z=arr[a+2]*(1-l-k)+arr[b+2]*l+arr[c+2]*k
      const y=arr[a+1]*(1-l-k)+arr[b+1]*l+arr[c+1]*k
      max=Math.max(max,z*dz+(y-height)*dy)
    }
    return Math.min(.219,max||fallback)
 }
}
function web(g,points,c,trim,lod){
 const S=8
 let prev
 for(let j=0;j<points.length;j++){
    const p=points[j],a=points[Math.max(0,j-1)],b=points[Math.min(points.length-1,j+1)]
    const [x,y,z,width,thick]=p
    let ny=z===a[2]&&z===b[2]?0:b[2]-a[2],nz=-(b[1]-a[1])
    const len=Math.hypot(ny,nz)||1;ny/=len;nz/=len
    const v=g.p.length/3
    for(let k=0;k<S;k++){
      const angle=k*TAU/S+Math.PI/8
      const dx=Math.sign(Math.cos(angle))*Math.pow(Math.abs(Math.cos(angle)),.34)
      const dep=Math.sign(Math.sin(angle))*Math.pow(Math.abs(Math.sin(angle)),.68)*thick
      const X=x+dx*width,Y=y+dep*ny,Z=z+dep*nz
      const bind=Y>1.34?'Chest':Y<1.16?'Spine':['Spine','Chest',(Y-1.16)/.18]
      g.point(X,Y,Z,k===0||k===3?trim:c,bind)
    }
    if(j)g.strip(prev,v,S)
    prev=v
 }
 g.caps(prev-(points.length-1)*S,prev,S)
}
export function straps(g,x,baseZ,w){
 const c=new Color(x.bag===2?'#73513a':x.bag===3?'#27302d':'#1e2b40'),seam=c.clone().multiplyScalar(1.52)
 for(const s of [-1,1]){
   const trace=g.lod?null:shell(g,s)
   const points=[[s*.084,1.318,baseZ,.022,.008]]
   const n=g.lod?8:21
   let prev=.141
   for(let k=0;k<=n;k++){
     const t=k/n,phi=3.23-4.068*t
     const u=.098+.015*Math.sin(t*2.26)+.046*Math.pow(t,6)
     const width=.022+.005*Math.sin(t*3.14)-.005*t
     let r=trace?Math.max(trace(u,phi,prev),trace(u-.017,phi,prev),trace(u+.017,phi,prev)):.148+.023*Math.sin(phi)
     if(!k)r=Math.max(r,-baseZ*.84)
     if(k===n)r=Math.min(r,.182)
     prev=r
     r+=.009
     points.push([s*u,1.288+r*Math.sin(phi),r*Math.cos(phi),width,.0076])
   }
   points.push([s*.177,1.133,.035,.013,.006],[s*.183,1.115,-.013,.012,.005],[s*.17,1.109,-.085,.012,.005],[s*w,1.079,baseZ,.014,.005])
   for(let k=2;k<=n;k++){
     for(const axis of [1,2])points[k][axis]=.53*points[k][axis]+.235*(points[k-1][axis]+points[k+1][axis])
   }
   web(g,points,c,seam,g.lod)
   if(!g.lod){
     const j=Math.round(n*.75)+1,[X,Y,Z]=points[j]
     g.block('Chest','#38434b',[X,Y,Z+.006],[.0255,.009,.008],.43,9)
     g.block('Chest','#737c80',[X,Y,Z+.015],[.021,.0031,.0018],.38,7)
     const threads=points.slice(3,j).map(([x,y,z,w])=>[x+s*(w-.004),y+.006,z+(z>0?.005:-.005)])
     g.tube('Chest',seam,.0011,threads,4)
     g.block('Spine',c,[s*(w-.008),1.108,baseZ],[.013,.041,.027],.55,8)
   }
 }
}
export function cargo(g,x){
 for(const s of [-1,1]){
   const th=(s>0?'L':'R')+'Thigh',base=palette.pants[x.pants]
   const W=.159
   g.block(th,tone(base,.79),[s*W,.657,.023],[.017,.071,.06],.52,10)
   g.block(th,tone(base,1.12),[s*(W+.012),.669,.019],[.006,.057,.0608],.42,10)
   g.block(th,tone(base,.88),[s*(W+.015),.699,.019],[.008,.023,.062],.46,10)
   if(!g.lod){
     for(const Z of [-.02,.06])g.oval(th,'#393635',[s*(W+.023),.694,Z],[.002,.0048,.0048],8,4)
     g.tube(th,tone(base,.61),.0019,[[s*.177,.658,-.032],[s*.177,.612,-.031],[s*.177,.607,.071],[s*.177,.656,.071]],5)
   }
 }
}
export function cuff(g,x){
 for(const s of [-1,1]){
   const h=(s>0?'L':'R'),a=h+'Ankle',k=h+'Knee',mix=[k,a,.5],X=s*.092
   const dark=x.shoes===3||x.shoes===1
   g.loft(k,dark?'#302d32':'#d5cfc3',[[.045,.032,.041,X,0,a],[.077,.034,.042,X,0,mix],[.098,.034,.039,X,0,k],[x.pants===5?.198:.154,.034,.041,X,0,k]],12)
 }
}

