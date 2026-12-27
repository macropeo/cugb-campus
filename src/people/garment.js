import * as T from 'three'
import {TAU} from './mesh.js'
const {sin,cos,abs,exp,pow,min,max}=Math
const sp=(v,q)=>Math.sign(v)*pow(abs(v),q),bell=x=>exp(-x*x),mix=(a,b,t)=>a+(b-a)*t
function weight(a,b,t){
 if(a===b||t===0)return a
 const names=new Map()
 function push(bone,v){names.set(bone,(names.get(bone)||0)+v)}
 function add(bone,v){
   if(typeof bone==='string')push(bone,v)
   else {push(bone[0],v*(1-bone[2]));push(bone[1],v*bone[2])}
 }
 add(a,1-t);add(b,t)
 const [l,r]=Array.from(names).sort((a,b)=>b[1]-a[1])
 return !r?l[0]:[l[0],r[0],r[1]/(r[1]+l[1])]
}
// Creases are shaped in bind space. Stretching them with the elbow, hip or knee is automatic.
export function drape(g,piece,bone,color,rows,q,sign,x){
 const low=g.lod===2,mid=g.lod===1
 if(low){g.loft(bone,color,rows,g.n,q);return}
 const count=mid?10:piece==='shirt'?28:19
 const begin=g.p.length/3,base=new T.Color(color),paint=base.clone()
 const s=sign||1,hem=rows[0][0]
 let n=0
 for(let i=0;i<rows.length;i++){
   const a=rows[i],b=rows[min(rows.length-1,i+1)]
   const steps=mid?1:min(10,max(1,Math.round((b[0]-a[0])/.0173)))
   for(let k=0;k<steps;k++){
    const f=k/steps
    const h=mix(a[0],b[0],f),w=mix(a[1],b[1],f),d=mix(a[2],b[2],f)
    const X=mix(a[3]||0,b[3]||0,f),Z=mix(a[4]||0,b[4]||0,f)
    const skin=weight(a[5]||bone,b[5]||bone,f),value=mix(a[6]||1,b[6]||1,f)
    for(let j=0;j<count;j++){
      const ang=TAU*j/count
      const side=sp(cos(ang),q),front=sp(sin(ang),q)
      let crease=0,tuck=0,factor=1,shift=0,hang=0,dx=0
      if(piece==='shirt'){
       const seam=abs(side)
       const fold=sin(ang*6.0+1.7*sin(h*13)+.36)+.41*sin(ang*10.+h*15)
       const waist=bell((h-1.064)/.135)
       const rip=sin(84*h+3.3*side+1.6*front)*.6+.38*sin(127*h-6*side+2.1*front)
       crease=(.0044*fold+.0081*rip*waist)*(.21+.79*seam)*(x.top===4?.57:1)
       tuck=.065*fold*waist+.062*rip*waist
       if(x.hair>=2&&x.hair<=4)factor-=.064*waist
       factor-=.021*bell((h-1.186)/.18)
       factor+=.035*bell((h-1.358)/.052)
       // Slope from the collar to the outside of the shoulders.
       hang=-.039*seam*seam*bell((h-1.437)/.079)+.011*front*bell((h-hem)/.046)
       if(h<hem+.057)hang+=.004*cos(ang*3.+1.7)
       if(x.bag&&front>0)tuck-=.234*bell((abs(w*side)-.122)/.024)*bell((h-1.35)/.19)
       if(x.bag&&front<0)tuck-=.344*bell(side/.81)*bell((h-1.191)/.216)
       tuck-=.164*max(0.,abs(side)-.68)*2.6
      }else if(piece==='sleeve'){
       const tension=bell((h-1.117)/.081)+.71*bell((h-.915)/.047)+.56*bell((h-1.241)/.056)
       const fold=sin(111*h+front*2.88+side*3*s)+.36*cos(h*82-side*4.7)
       crease=.004*tension*fold+.0019*cos(ang*4.+h*8.)
       tuck=.067*fold*tension-.146*max(0,-s*side)
       // Deltoid, elbow and a tapered, slightly angled wrist.
       shift=-.025*bell((h-1.463)/.044)*s
       hang=-.027*(.54+.46*side*s)*bell((h-1.427)/.092)
       dx=-.005*bell((h-1.092)/.071)
       factor-=.06*bell((h-1.164)/.084)
       factor+=.019*bell((h-1.35)/.049)
      }else{
       const knee=bell((h-.474)/.079),ankle=bell((h-.2)/.072)
       const fold=sin(h*87-front*2.75+side*3.9*s)+.54*cos(h*107+side*2.5+front*3.8)
       const intensity=.92*knee+1.18*ankle+.34*bell((h-.746)/.104)
       crease=.0038*fold*intensity+.00165*sin(ang*5+h*16.)+.0021*cos(ang*4.1+s*h*4.)
       tuck=.080*fold*intensity-.166*max(0,-s*side)*min(1,h*2)
       hang=.0056*sin(ang*2+s*1.34)*ankle
       factor-=.041*bell((h-.531)/.067)
       dx=.0055*knee-.0038*bell((h-.339)/.096)
      }
      const tone=value*(1+tuck+.024*sin(ang*4+h*23.))*(.884+.122*min(1,Math.max(0,(h-hem)*19.)))
      paint.copy(base).multiplyScalar(max(.33,tone))
      paint.r=min(.99,paint.r);paint.g=min(.99,paint.g);paint.b=min(.99,paint.b)
      g.point(X+side*(w*factor+crease)+shift,h+hang,Z+front*(d+crease)+dx,paint,skin)
    }
    if(n)g.strip(begin+(n-1)*count,begin+n*count,count)
    n++
   }
 }
 g.caps(begin,begin+(n-1)*count,count)
}
