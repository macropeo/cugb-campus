import {Color} from 'three'
import {tailoring,names} from './cloth-data.js'
import {palette} from './wardrobe.js'

const clamp=x=>Math.max(0,Math.min(1,x))
const lerp=(a,b,t)=>a+t*(b-a)
export function tailored(g,x,part,ride){
 if(g.lod===2)return false
 const legs=part==='leg',arms=part==='arm',key=legs||arms?part:x.top
 const pack=tailoring(key)
 if(!pack)return false
 const [a,b,tri,uv,weights]=pack
 const female=x.face?x.face>=4:x.hair>=2&&x.hair<=4
 const mix=(female?.857:.081)+[.012,.052,-.04,.083][x.frame]
 const pigment=arms?palette.skin[x.skin]:legs?palette.pants[x.pants]:palette.top[x.color]
 const c=new Color(pigment)
 const off=g.p.length/3
 if(legs)c.multiplyScalar(x.pants===0?1.15:1.38)
 else if(!arms)c.multiplyScalar([1.12,1.42,1.34,1,1,1.36][key])
 const tint=c.clone()
 for(let i=0,j=0;i<a.length;i+=3,j+=2){
    const n=weights[i],o=weights[i+1],r=weights[i+2]/255
    let X=lerp(a[i],b[i],mix)/60000,Y=(legs?.55:1.15)+lerp(a[i+1],b[i+1],mix)/60000,Z=lerp(a[i+2],b[i+2],mix)/60000
    const bind=r>.002?[names[n],names[o],r]:names[n]
    tint.copy(c)
    if(legs){
      const lower=clamp((.87-Y)/.34),s=X>0?1:-1
      const ease=(x.pants===2?1.135:x.pants===4?.863:.989)
      const ankle=clamp((.322-Y)/.241)
      X=lerp(X,.092*s+(X-.092*s)*ease,lower)
      X*=1.-.125*mix*clamp((Y-.485)/.32)
      const waist=clamp((Y-.783)/.099)
      X*=1.-.095*waist;Z*=1.-.179*waist
      Z*=1.+(ease-1.)*lower-.07*mix*clamp((Y-.465)/.34)
      if(ride){
        Z-=.018*clamp((Y-.77)/.105)*clamp((Z-.022)/.092)
      }
      if(x.pants===4)Y+=.013*ankle
    }else if(arms){
      const wrist=clamp((.905-Y)/.077),s=X>0?1:-1
      X=lerp(X,s*.19+(X-s*.19)*.982,wrist)
      tint.multiplyScalar(.98-.122*clamp((Y-1.134)/.085))
    }else{
      const sleeve=n>=3&&n<7,hem=sleeve?0:clamp((1.18-Y)/.17)
      if(sleeve){
        Y+=clamp((.977-Y)/.131)*(x.top===5?.032:.008)
      }
      if(ride&&hem>0){
        Y+=hem*.042;Z+=.019*hem*clamp(Z/.064)
      }
    }
    g.point(X,Y,Z,tint,bind,uv?1+uv[j]/65535:0,uv?uv[j+1]/65535:0)
 }
 for(let i=0;i<tri.length;i+=3)g.tr.push(off+tri[i],off+tri[i+1],off+tri[i+2])
 return true
}
