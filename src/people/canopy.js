import * as T from 'three'
// Metres in the student's bind frame, +Z forward. Shared, bounded mesh caches.
const V=(x,y,z)=>new T.Vector3(x,y,z),C=c=>new T.Color(c)
const palette=[0x14558d,0x96465a,0x536070,0xb68342,0x265e5d,0x774869,0x657fb0,0x303c57]
const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.59,metalness:.055})
const pool=new Map(),up=V(0,1,0),loc=V(),hub=V(),axis=V(),right=V()
const TAU=2*Math.PI,clamp=t=>Math.min(1,Math.max(0,t)),ease=x=>clamp(x)**2*(3-2*clamp(x))
function build(lod,tone){
 const id=lod*100+tone
 if(pool.has(id))return pool.get(id)
 const clear=lod===0,mid=lod<2
 const inside=C(0x23313c),alloy=C(0x64747f),grip=C(0x655041),trim=C(0xc3c8c0)
 const geometry=()=>({p:[],c:[],tri:[]}),roof=geometry(),stem=geometry()
 const pt=(g,v,c)=>{
  g.p.push(v.x,v.y,v.z);g.c.push(c.r,c.g,c.b)
  return g.p.length/3-1
 }
 const quad=(g,a,b,c,d)=>{g.tri.push(a,b,d,b,c,d)}
 function rod(g,a,b,r,tint,n=5,r2=r){
  const tangent=b.clone().sub(a).normalize()
  const u=tangent.clone().cross(Math.abs(tangent.y)>.92?V(1,0,0):up).normalize()
  const v=tangent.clone().cross(u)
  const ix=g.p.length/3
  for(let i=0;i<n;i++){
   const th=TAU*i/n,dr=u.clone().multiplyScalar(Math.cos(th)).addScaledVector(v,Math.sin(th))
   pt(g,a.clone().addScaledVector(dr,r),tint);pt(g,b.clone().addScaledVector(dr,r2),tint)
   const j=ix+i*2,k=ix+((i+1)%n)*2
   quad(g,j,k,k+1,j+1)
  }
  for(let i=1;i<n-1;i++)g.tri.push(ix,ix+2*i+2,ix+2*i,ix+1,ix+1+2*i,ix+3+2*i)
 }
 const mast=(a,b,r,color,r2=r)=>rod(stem,V(0,a,0),V(0,b,0),r,color,clear?10:5,r2)
 mast(-.097,.102,.017,grip,.014);mast(.099,.911,.0083,alloy,.0065)
 mast(.096,.12,.015,inside);mast(.543,.594,.014,inside,.018)
 mast(.897,.945,.03,inside,.019);mast(.941,.988,.011,inside,.006)
 if(mid){
  mast(.088,.097,.0149,C(0xe0b881))
  for(let j=0;j<12;j++){
   const loop=k=>V(0,-.096-.041*Math.sin(k*Math.PI/12),.041-.041*Math.cos(k*Math.PI/12))
   rod(stem,loop(j),loop(j+1),.0164,grip,6)
  }
  rod(stem,V(0,-.10,.082),V(0,-.061,.082),.016,grip,6,.014)
 }
 const n=8,steps=clear?10:mid?5:2,radius=.627
 const rings=clear?[0,.1,.22,.36,.5,.62,.72,.82,.9,.944,.958,.977,.993,1]:mid?[0,.25,.50,.7,.9,.96,1]:[0,.4,.76,1]
 const at=(i,u,r)=>{
  const sag=Math.sin(u*Math.PI),angle=(i+u)*TAU/n
  const dist=radius*r*(1-.063*sag*r)
  const y=.922-.226*r**2.21-.013*sag*r*(1-r)+.019*sag*r**5
  return V(Math.cos(angle)*dist,y,Math.sin(angle)*dist)
 }
 for(let i=0;i<n;i++){
  const ink=C(palette[tone]).multiplyScalar(i%2?.975:1.044)
  const base=roof.p.length/3
  for(let k=0;k<rings.length;k++){
   const r=rings[k]
   for(let j=0;j<=steps;j++){
    const u=j/steps
    let tint=ink.clone().multiplyScalar((.96+.06*Math.sin(Math.PI*u))*(1.06-.115*r))
    if(mid&&(j===0||j===steps))tint.multiplyScalar(.85)
    if(r===1)tint.multiplyScalar(.59)
    if(clear&&r===.958)tint.lerp(trim,.74)
    pt(roof,at(i,u,r),tint)
    if(k&&j){
     const d=base+k*(steps+1)+j
     quad(roof,d-steps-2,d-steps-1,d,d-1)
    }
   }
  }
  if(mid){
   const under=r=>at(i,0,r).add(V(0,-.012,0))
   const step=clear?9:4
   for(let j=0;j<step;j++)rod(roof,under(j/step),under((j+1)/step),.0038,inside,4)
   rod(roof,V(0,.574,0),under(.592),.0042,inside,4)
   if(clear){
    rod(roof,under(.555),under(.62),.006,alloy,5)
    rod(roof,under(.984),under(1.018),.005,alloy,6)
   }
  }
 }
 function finish({p,c,tri}){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.setIndex(tri);g.computeVertexNormals();g.computeBoundingSphere();return g
 }
 const result={stem:finish(stem),roof:finish(roof)}
 pool.set(id,result)
 return result
}
function make(parent,lod,tone){
 const item=new T.Group(),g=build(lod,tone)
 item.name='雨伞 · 随手握持'
 const stem=new T.Mesh(g.stem,material),roof=new T.Mesh(g.roof,material)
 stem.name='弯柄与中棒';roof.name='八片伞布与伞骨'
 item.add(stem,roof);parent.add(item)
 return {item,roof}
}
function adjust(rig,progress,base,top){
 const {item,roof}=rig
 const v=ease((progress-.32)/.68)
 item.visible=progress>.04
 item.position.copy(base)
 axis.copy(top).sub(base)
 const len=axis.length()
 item.quaternion.setFromUnitVectors(up,axis.normalize())
 item.scale.set(1,len/.922,1)
 const q=.075+.925*v
 roof.scale.set(q,1+1.1*(1-v),q);roof.position.y=.922*(1-roof.scale.y)
 item.scale.multiplyScalar(.08+.92*ease(progress/.375))
}
export function shelter(s,scene,walk,notice){
 const btn=document.getElementById('autoUmbrella'),switcher=document.getElementById('useUmbrella')
 const first=make(scene,0,0);first.item.visible=false
 const rainy=()=>s.weather==='rain'||s.weather==='shower'
 let weather=s.weather,manual=null,phase=0,auto=true
 try{auto=localStorage.getItem('cugb.rainGear')!=='off'}catch{}
 const wanted=()=>manual??(auto&&rainy())
 function ui(){
  btn.checked=auto;switcher.textContent=wanted()?'收伞':'撑伞'
  switcher.setAttribute('aria-pressed',String(wanted()))
  switcher.disabled=s.mode!=='walk'
 }
 function toggle(){
  if(s.mode!=='walk'){notice('切到步行模式后可撑伞',1600);return}
  manual=!wanted();ui();notice(manual?'已撑伞':'已收伞',1200)
 }
 btn.onchange=()=>{
  auto=btn.checked;manual=null
  try{localStorage.setItem('cugb.rainGear',auto?'on':'off')}catch{}
  ui()
 }
 switcher.onclick=toggle;ui()
 function frame(dt){
  if(s.weather!==weather){manual=null;weather=s.weather;ui()}
  if(switcher.disabled!==(s.mode!=='walk'))ui()
  s.openUmbrella=wanted()&&s.mode==='walk'&&!s.welcoming
  phase=clamp(phase+(s.openUmbrella?dt:-dt)*2.84)
  if(s.mode!=='walk')phase=0
  first.item.visible=false
  if(!s.umbra)s.umbra=new T.Vector4()
  s.umbra.set(0,0,0,0)
 }
 function pov(){
  if(!phase||s.mode!=='walk'||s.welcoming)return
  // Yaw follows the character. Pitch belongs to the observer's neck.
  right.set(Math.cos(s.yaw),0,Math.sin(s.yaw))
  const f=axis.set(Math.sin(s.yaw),0,-Math.cos(s.yaw))
  loc.set(s.x,s.z-.463,-s.y).addScaledVector(right,.284).addScaledVector(f,.24)
  hub.set(s.x,s.z+.445,-s.y).addScaledVector(right,.093).addScaledVector(f,.055)
  adjust(first,phase,loc,hub)
  s.umbra.set(hub.x,hub.y,hub.z,.589*phase)
 }
 function prepare(model,isPlayer,dt){
  if(model.ride)return
  let v=model.cover??0
  if(isPlayer)v=phase
  else v=clamp(v+(rainy()?1:-1)*dt*2.6)
  if(!isPlayer&&model.cover==null)v=Number(rainy())
  model.cover=v
  if(v&&!model.canopy){
   const tint=isPlayer?0:1+(Math.floor(model.seed*487)+model.outfit.color)%7
   model.canopy=make(model.root,model.lod,tint)
  }
  if(model.canopy&&!v)model.canopy.item.visible=false
 }
 function bind(model,isPlayer,t){
  if(!model.cover||!model.canopy)return
  const hand=model.joints.RHand
  hand.updateWorldMatrix(true,false)
  model.root.worldToLocal(loc.set(.014,-.075,.004).applyMatrix4(hand.matrixWorld))
  const walkSway=.011*Math.sin(t*3.82+model.seed*8)
  hub.set(-.109+walkSway,2.14+(loc.y-1.25)*.65,.123+.58*(loc.z-.32)+.014*Math.sin(t*2.67))
  if(model.cover<1)hub.lerp(V(loc.x-.027,loc.y+.74,loc.z+.413),1-ease(model.cover))
  adjust(model.canopy,model.cover,loc,hub)
  if(isPlayer){
   model.root.localToWorld(hub)
   s.umbra.set(hub.x,hub.y,hub.z,.585*model.cover)
  }
 }
 return {frame,pov,prepare,bind,toggle}
}
