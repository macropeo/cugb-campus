import * as T from 'three'
import {V,xyz,PI,sin,cos,sqrt,sat} from './court.js'
const dark=0x291c19,lemon=0xdafd36
export function ball(c,kind='basket'){
 const root=c.group(),body=c.group(root)
 const r=({basket:.119,goal:.11,tennis:.034,bird:.015})[kind]
 const shade=c.shadow(kind==='bird'?.142:3.65*r)
 const sphere=(size,color)=>c.mesh(new T.SphereGeometry(size,32,20),color,body)
 if(kind==='basket'){
  sphere(r,0xe36221)
  for(let i=0;i<2;i++){
   const o=c.mesh(new T.TorusGeometry(r*.997,.0027,6,54),dark,body)
   if(i)o.rotation.y=PI*.5
  }
  for(const sign of [-1,1]){
   const points=[]
   for(let i=0;i<=50;i++){
    const a=2*PI*i/50,b=sign*(.36+.54*sin(a)**2)
    points.push(V(r*cos(a)*cos(b),r*sin(b),r*sin(a)*cos(b)))
   }
   c.line(points,dark,.0026,body)
  }
 }else if(kind==='goal'){
  sphere(r,0xf7f6ef)
  // Twelve pentagonal panels on the vertices of an icosahedron.
  const nodes=[]
  for(const side of [-1,1]){
   nodes.push(V(0,side,0))
   for(let i=0;i<5;i++){
    const a=PI*(i*2+(side===1?0:1))/5
    nodes.push(V(2*cos(a),side,2*sin(a)).normalize())
   }
  }
  for(const p of nodes){
   const circle=nodes.filter(q=>q.dot(p)>.4&&p!==q).map(q=>p.clone().multiplyScalar(2).add(q).normalize().multiplyScalar(r*1.01))
   const u=circle[0].clone().projectOnPlane(p).normalize(),v=p.clone().cross(u)
   const angle=q=>Math.atan2(q.dot(v),q.dot(u))
   circle.sort((a,b)=>angle(a)-angle(b))
   const p1=p.clone().multiplyScalar(r*1.011),pts=[]
   for(let i=0;i<5;i++){
    const qa=circle[i],qb=circle[(i+1)%5],mid=qa.clone().add(qb).normalize().multiplyScalar(r*1.011)
    for(const q of [p1,qa,mid,p1,mid,qb])pts.push(...q.toArray())
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals()
   c.mesh(g,0x132945,body)
  }
 }else if(kind==='tennis'){
  sphere(r,lemon)
  const points=[]
  for(let i=0;i<=54;i++){
   const a=2*PI*i/54,b=.73*sin(2*a)
   points.push(V(r*cos(a)*cos(b),r*sin(b),r*sin(a)*cos(b)))
  }
  c.line(points,0xfffceb,.0016,body)
 }else{
  sphere(.015,0xfff6cd)
  const feathers=c.mesh(new T.CylinderGeometry(.036,.012,.061,16,1,true),0xfffcf1,body)
  feathers.material.side=T.DoubleSide;feathers.position.y=.04
  const band=c.mesh(new T.CylinderGeometry(.015,.015,.005,12),0x00775f,body)
  band.position.y=.006
  for(let i=0;i<12;i++){
   const t=2*PI*i/12
   c.rod(V(.012*cos(t),.014,.012*sin(t)),V(.037*cos(t),.077,.037*sin(t)),0xfffefa,.0018,body)
  }
 }
 function set(p,spin=0,visible=true){
  root.visible=visible
  root.position.copy(xyz(...p))
  if(kind!=='bird')body.rotation.set(spin,spin*.251,spin*.112)
  shade(p[0],p[1],p[2]-r,visible)
 }
 return {set,root,body,r}
}
export function racket(c,shuttle=false,other=false){
 const o=c.group(),color=other?0xe14b38:0x00bee6
 const a=shuttle?.104:.142,b=shuttle?.127:.184,centre=.506
 c.rod(V(0,-.067,0),V(0,.108,0),0x292b31,.018,o,.014)
 for(const sign of [-1,1])c.rod(V(0,.108,0),V(sign*(shuttle?.002:.068),centre-b*.86,0),color,shuttle?.004:.009,o)
 const head=c.mesh(new T.TorusGeometry(a,shuttle?.005:.011,7,44),color,o)
 head.position.y=centre;head.scale.y=b/a
 for(let i=-5;i<=5;i++){
  const u=i/6,k=sqrt(1-u*u)
  c.rod(V(-a*k,centre+b*u,0),V(a*k,centre+b*u,0),0xf6f6eb,.00085,o)
  c.rod(V(a*u,centre-b*k,0),V(a*u,centre+b*k,0),0xf6f6eb,.00085,o)
 }
 return (hand,to)=>{
  const p=xyz(...hand),dir=xyz(...to).sub(p).normalize()
  o.position.copy(p)
  const normal=V(0,0,1).projectOnPlane(dir)
  if(normal.length()<.02)normal.set(0,1,0).projectOnPlane(dir)
  normal.normalize();o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(dir.clone().cross(normal),dir,normal))
 }
}
export function ring(c,radius,color,vertical=false,lit=false,thickness=.008){
 const o=c.mesh(new T.TorusGeometry(radius,thickness,7,42),color,undefined,lit)
 if(!vertical)o.rotation.x=-PI*.5
 return o
}
export function trail(c,n=14){
 const g=c.own(new T.SphereGeometry(1,6,5)),dots=[]
 for(let i=0;i<n;i++)dots.push(c.mesh(g,0xf1ffcd,undefined,false))
 return (fn,scale=.021)=>{
  for(let i=0;i<n;i++){
   const o=dots[i]
   o.visible=!!fn
   if(fn){o.position.copy(xyz(...fn((i+1)/n)));o.scale.setScalar(scale*(1-i/n*.62))}
  }
 }
}
