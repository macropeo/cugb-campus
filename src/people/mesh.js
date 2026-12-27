import * as T from 'three'
export const TAU=2*Math.PI,V=(...p)=>new T.Vector3(...p)
export const tone=(c,k)=>new T.Color(c).multiplyScalar(k)
const signpow=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p)
const axis=(x,y,z)=>[x,y,z]
// Continuous strips share vertices. All body regions bind to one metric armature.
export class Tailor {
 constructor(lod=0){
  this.lod=lod;this.n=lod===0?14:lod===1?9:6
  this.p=[];this.c=[];this.uv=[];this.tr=[];this.ids=[];this.w=[];this.b=[];this.info={};this.regions=[]
 }
 joint(name,x,y,z,parent=null){
  const node=new T.Bone();node.name=name;node.position.set(x,y,z)
  if(parent){const par=this.info[parent];node.position.sub(par.pos);par.b.add(node)}
  this.info[name]={b:node,pos:V(x,y,z),i:this.b.length};this.b.push(node)
  return this
 }
 region(tag){
  if(this.regions.length)this.regions.at(-1).count=this.tr.length-this.regions.at(-1).start
  this.regions.push({name:tag,start:this.tr.length,count:0})
 }
 point(x,y,z,col,bone,u=0,v=0){
  this.uv.push(u,v)
  const n=this.p.length/3
  this.p.push(x,y,z);this.c.push(col.r,col.g,col.b)
  const [first,second,wt]=typeof bone==='string'?[bone,bone,0]:bone
  this.ids.push(this.info[first].i,this.info[second].i,0,0)
  this.w.push(1-wt,wt,0,0)
  return n
 }
 strip(i,j,n){
  for(let k=0;k<n;k++){
   const q=(k+1)%n
   this.tr.push(i+k,j+k,j+q,i+k,j+q,i+q)
  }
 }
 caps(lo,hi,n){
  for(let j=1;j<n-1;j++)this.tr.push(lo,lo+j,lo+j+1,hi,hi+j+1,hi+j)
 }
 // [height, x radius, z radius, centre x, centre z, bone weights, shade]
 loft(bone,color,rings,N=this.n,round=1,cap=true,shape=null){
  const start=this.p.length/3
  const c=new T.Color(color)
  for(let i=0;i<rings.length;i++){
   const [y,w,d=w,x=0,z=0,bind=bone,shade=1]=rings[i],col=c.clone().multiplyScalar(shade)
   const base=this.p.length/3
   for(let j=0;j<N;j++){
    const a=TAU*j/N
    let xyz=[x+w*signpow(Math.cos(a),round),y,z+d*signpow(Math.sin(a),round)]
    if(shape)xyz=shape(xyz,i,a)
    this.point(...xyz,col,bind)
   }
   if(i)this.strip(base-N,base,N)
  }
  if(cap)this.caps(start,this.p.length/3-N,N)
 }
 oval(bone,col,p,r,slices=0,bands=0){
  const m=bands||[7,5,4][this.lod],rows=[]
  for(let k=0;k<=m;k++){
   const a=(k/m-.5)*Math.PI*.981,s=Math.cos(a)
   rows.push([p[1]+r[1]*Math.sin(a),s*r[0],s*r[2],p[0],p[2]])
  }
  this.loft(bone,col,rows,slices||this.n)
 }
 block(bone,col,[x,y,z],[w,h,d],R=.18,slices=0){
  const t=Math.min(w,h,d)*R
  this.loft(bone,col,[[y-h,w-t,d-t,x,z,bone,.8],[y-h+t,w,d,x,z],[y+h-t,w,d,x,z],[y+h,w-t,d-t,x,z]],slices||this.n,.36)
 }
 tube(bone,col,r,path,N=6,loop=false){
  const p=path.map(v=>V(...v)),n=p.length,c=new T.Color(col)
  let u=null,lo=this.p.length/3
  for(let i=0;i<n;i++){
   const t=p[loop?(i+1)%n:Math.min(n-1,i+1)].clone().sub(p[loop?(i+n-1)%n:Math.max(i-1,0)]).normalize()
   if(!u)u=Math.abs(t.x)<.82?V(1,0,0):V(0,0,1)
   u.addScaledVector(t,-u.dot(t)).normalize()
   const v=u.clone().cross(t),rad=Array.isArray(r)?r[i]:r
   for(let j=0;j<N;j++){
    const a=TAU*j/N
    const q=p[i].clone().addScaledVector(u,rad*Math.cos(a)).addScaledVector(v,rad*Math.sin(a))
    this.point(q.x,q.y,q.z,c,bone)
   }
   if(i)this.strip(lo+(i-1)*N,lo+i*N,N)
  }
  if(loop)this.strip(lo+(n-1)*N,lo,N)
  else this.caps(lo,lo+(n-1)*N,N)
 }
 circle(bone,col,[x,y,z],r,wire,N=24,axis='x',res=6){
  this.tube(bone,col,wire,Array.from({length:N},(_,i)=>{
   const t=TAU*i/N,c=r*Math.cos(t),s=r*Math.sin(t)
   return axis==='x'?[x,y+c,z+s]:axis==='z'?[x+c,y+s,z]:[x+c,y,z+s]
  }),res,true)
 }
 finish(mat){
  this.region('end');this.regions.pop()
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.ids,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(this.w,4))
  g.setIndex(this.tr);g.computeVertexNormals();g.computeBoundingSphere()
  g.userData.regions=this.regions.filter(r=>r.count)
  const root=new T.SkinnedMesh(g,mat)
  root.name='CampusWalker';root.add(this.b[0]);root.bind(new T.Skeleton(this.b))
  root.frustumCulled=false;root.castShadow=true;root.receiveShadow=true
  return root
 }
}
