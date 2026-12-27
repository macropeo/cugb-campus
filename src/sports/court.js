import * as T from 'three'

export const {sin,cos,PI,hypot,abs,min,max,sqrt}=Math
export const mix=(a,b,u)=>a+(b-a)*u
export const sat=(x,a=0,b=1)=>min(b,max(a,x))
export function ease(t){t=sat(t);return t*t*(3-2*t)}
export const smooth=(a,b,t)=>ease((t-a)/(b-a))
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const xyz=(x,y,z)=>V(x,z,-y)
export const G=9.81
export const lerp3=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))
export function flight(a,b,t,seconds,gravity=G){
 const p=lerp3(a,b,t);p[2]+=.5*gravity*seconds*seconds*t*(1-t)
 return p
}
export function joint(a,name){
 const p=a.joints[name].getWorldPosition(V())
 return a.root.worldToLocal(p)
}
// Solve in the unscaled rig. The pole keeps the elbow / knee on the same side of the limb.
export function reach(actor,side,target,leg=false,pole=null){
 const j=actor.joints,A=j[side+(leg?'Thigh':'Arm')],B=j[side+(leg?'Knee':'Elbow')],C=j[side+(leg?'Ankle':'Hand')]
 const p=joint(actor,side+(leg?'Thigh':'Arm')),d=target.clone().sub(p),lenA=B.position.length(),lenB=C.position.length()
 const length=sat(d.length(),abs(lenA-lenB)+.0005,lenA+lenB-.0001)
 d.normalize()
 const lateral=side==='L'?1:-1
 const up=pole||V((leg?.34:.55)*lateral,leg?-.04:-1,leg?1:-.28)
 up.addScaledVector(d,-up.dot(d)).normalize()
 const axial=(lenA*lenA-lenB*lenB+length*length)/(2*length)
 const middle=d.clone().multiplyScalar(axial).addScaledVector(up,sqrt(max(0,lenA*lenA-axial*axial)))
 const aim=(bone,child,v)=>{
   // Transform a direction from character space to the parent's basis.
   const q=new T.Quaternion()
   for(let b=bone.parent;b&&b!==actor.root;b=b.parent)q.premultiply(b.quaternion)
   v.applyQuaternion(q.invert()).normalize()
   bone.quaternion.setFromUnitVectors(child.position.clone().normalize(),v)
 }
 aim(A,B,middle.clone());aim(B,C,d.multiplyScalar(length).sub(middle))
 C.quaternion.identity()
 if(leg){
   const q=new T.Quaternion()
   for(let b=C.parent;b&&b!==actor.root;b=b.parent)q.premultiply(b.quaternion)
   C.quaternion.copy(q.invert())
 }
 return C
}
export function court({scene,people,s,cam},x0,y0,z0,bearing=0){
 const root=new T.Group(),athletes=[],owned=new Set(),palette=new Map()
 root.position.set(x0,z0,-y0);root.rotation.y=-bearing;scene.add(root);root.updateMatrixWorld(true)
 const own=x=>{owned.add(x);return x}
 const mat=(color,lit=true)=>{
  if(color.isMaterial)return color
  const key=String(color)+lit
  if(!palette.has(key))palette.set(key,own(lit?new T.MeshStandardMaterial({color,roughness:.74}):new T.MeshBasicMaterial({color})))
  return palette.get(key)
 }
 function add(o,parent=root){parent.add(o);return o}
 function mesh(geom,color,parent=root,lit=true){return add(new T.Mesh(own(geom),mat(color,lit)),parent)}
 const group=parent=>add(new T.Group(),parent)
 function line(points,color,r=.009,parent=root,lit=true){
  return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),max(4,points.length*2),r,6,false),color,parent,lit)
 }
 function rod(p,q,color,r=.018,parent=root,r2=r){
  const o=mesh(new T.CylinderGeometry(r2,r,1,9),color,parent)
  o.connect=(a,b)=>{
   const d=b.clone().sub(a)
   o.position.copy(a).addScaledVector(d,.5)
   o.scale.y=d.length()
   o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize())
  }
  o.connect(p,q)
  return o
 }
 const disk=own(new T.PlaneGeometry(1,1).rotateX(-PI/2))
 let shadowMap
 function shadow(size){
  if(!shadowMap){
   const c=document.createElement('canvas');c.width=c.height=64
   const k=c.getContext('2d'),g=k.createRadialGradient(32,32,0,32,32,32)
   g.addColorStop(0,'#fff');g.addColorStop(.5,'#ffffff92');g.addColorStop(1,'#ffffff00')
   k.fillStyle=g;k.fillRect(0,0,64,64);shadowMap=own(new T.CanvasTexture(c))
  }
  const m=own(new T.MeshBasicMaterial({map:shadowMap,transparent:true,color:0x0e1b29,depthWrite:false}))
  const o=mesh(disk,m)
  return (x,y,h=0,visible=true)=>{
   o.visible=visible;o.position.set(x,.019,-y)
   o.scale.setScalar(size*(1+.16*min(4,h)));m.opacity=.59/(1+max(h,0)*.75)
  }
 }
 function athlete(options={},lod=0){
  const a=people.createAthlete(options,lod);athletes.push(a)
  const contact=shadow(.88)
  a.stand=(x,y,z=0,angle=0,t=0,pace=0,move=0,run=0)=>{
   a.root.position.copy(root.localToWorld(xyz(x,y,z)))
   a.root.rotation.set(0,PI-bearing-angle,0)
   a.pose(t,pace,move,run)
   contact(x,y,z,a.root.visible&&z<.58)
  }
  a.local=(x,y,z)=>a.root.worldToLocal(root.localToWorld(xyz(x,y,z)))
  a.point=(name)=>{
   const v=root.worldToLocal(a.joints[name].getWorldPosition(V()))
   return [v.x,-v.z,v.y]
  }
  return a
 }
 function frame(position,target,fov=50,minimumWidth=0){
  cam.position.copy(root.localToWorld(xyz(...position)))
  const d=cam.position.distanceTo(root.localToWorld(xyz(...target)))
  const degrees=max(fov,min(104,360/PI*Math.atan(minimumWidth/(2*d*cam.aspect))))
  if(abs(cam.fov-degrees)>.01){cam.fov=degrees;cam.updateProjectionMatrix()}
  cam.lookAt(root.localToWorld(xyz(...target)));cam.updateMatrixWorld(true)
  s.x=cam.position.x;s.y=-cam.position.z;s.z=cam.position.y
  s.yaw=-cam.rotation.clone().reorder('YXZ').y
 }
 function screen(x,y,z){
  const p=root.localToWorld(xyz(x,y,z)).project(cam)
  return [(1+p.x)*.5,(1-p.y)*.5,p.z]
 }
 function dispose(){
  root.removeFromParent()
  for(const a of athletes)a.dispose()
  for(const item of owned)item.dispose()
  owned.clear();palette.clear()
 }
 return {root,mat,mesh,athlete,shadow,add,group,frame,screen,line,rod,dispose,own}
}
