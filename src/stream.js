import {blockers,screens,behind} from './sight.js?v=map4'
import * as T from 'three'
import {bytes} from './transfer.js?v=mobile3'
const worker=()=>globalThis.campusWorker?.()||new Worker(new URL('./decode.js?v=map4',import.meta.url),{type:'module'})
export async function get(url,kind='json'){
 if(kind==='json'&&Object.hasOwn(globalThis.campusManifests||{},url))return globalThis.campusManifests[url]
 const data=await bytes('./assets/'+url+(url==='scene.json'?'?v=map4':''),{essential:!url.startsWith('mobile/')})
 if(kind==='arrayBuffer')return data
 const text=new TextDecoder().decode(data)
 return kind==='json'?JSON.parse(text):text
}
export function textureArray(images,size,normal=false,progress=()=>{}){
 return new Promise((done,fail)=>{
  const w=worker()
  w.onmessage=({data:m})=>{
   if(m.progress!==undefined)return progress(m.progress)
   w.terminate()
   if(m.error)return fail(Error(m.error))
   const tex=new T.DataArrayTexture(new Uint8Array(m.data),size,size,images.length)
   tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
   tex.generateMipmaps=true;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true
   tex.anisotropy=4;done(tex)
  }
  w.onerror=e=>{w.terminate();fail(Error(e.message))}
  w.postMessage({images,size,normal})
 })
}
export function asMesh(part,buffer,base,mat,copies=0){
 const g=new T.BufferGeometry(),v=part.n
 const origin=part.origin
 let pos
 if(origin){
  const coords=new T.InterleavedBuffer(new Uint16Array(buffer,base,v*4),4)
  pos=new T.InterleavedBufferAttribute(coords,3,0)
  g.setAttribute('cellCode',new T.InterleavedBufferAttribute(coords,1,3))
  base-=4*v
 }else pos=new T.BufferAttribute(new Float32Array(buffer,base,v*3),3)
 g.userData.packedBytes=buffer.byteLength
 const attr=new T.BufferAttribute(new Int8Array(buffer,base+12*v,v*4),4,true)
 const color=new T.BufferAttribute(new Uint8Array(buffer,base+16*v,v*4),4,true)
 // Float16BufferAttribute normally copies its input. Use the aligned decoder view directly.
 const uv=new T.Float16BufferAttribute(0,2)
 uv.array=new Uint16Array(buffer,base+20*v,v*2);uv.count=v
 const Index=v<65535?Uint16Array:Uint32Array
 const index=new T.BufferAttribute(new Index(buffer,base+24*v,part.i),1)
 g.setAttribute('position',pos);g.setAttribute('surface',attr);g.setAttribute('pigment',color)
 g.setAttribute('uv',uv);g.setIndex(index)
 g.boundingBox=new T.Box3(new T.Vector3(...part.box.slice(0,3)),new T.Vector3(...part.box.slice(3))).expandByScalar(.27)
 if(origin)g.boundingBox.translate(new T.Vector3(...origin).negate())
 g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere())
 const o=copies?new T.InstancedMesh(g,mat,copies):new T.Mesh(g,mat)
 if(origin)o.position.set(...origin)
 if(copies){
  o.frustumCulled=false
  o.count=0
  o.instanceMatrix.setUsage(T.DynamicDrawUsage)
 }
 o.matrixAutoUpdate=false;o.updateMatrix()
 return o
}
function releaseGeometry(){this.array=null}
function dist(a,p){
 const x=Math.max(0,a[0]-p.x,p.x-a[3]),y=Math.max(0,a[1]-p.y,p.y-a[4]),z=Math.max(0,a[2]-p.z,p.z-a[5])
 return Math.sqrt(x*x+y*y+z*z)
}
export class Stream {
 constructor(desc,scene,mat,small=false){
  this.mainMeshes=[];this.clipMatrix=new T.Matrix4();this.clipView=new T.Frustum()
  this.models=new Map()
  this.groves=new Map()
  for(const t of desc.tiles)if(t.instances){
   const slots=t.instances.map(v=>{
    const box=v.slice(12),matrix=new T.Matrix4().set(...v.slice(0,12),0,0,0,1)
    const bounds=new T.Box3(new T.Vector3(...box.slice(0,3)),new T.Vector3(...box.slice(3))).expandByScalar(.46)
    return {box,bounds,matrix,dist:0,active:false,tier:0}
   })
   this.groves.set(t.id.split('_')[0],{slots,range:1e8,tier:[null,null,null],need:[0,0,0]})
  }
  this.data=desc.tiles.map(t=>{
   const part=t.parts[0],kind=part.kind,
      base=kind.endsWith('0'),group=t.id.split('_')[0],tri=part.i/3
   const bb=new T.Box3(new T.Vector3(...part.box.slice(0,3)),new T.Vector3(...part.box.slice(3)))
   return {...t,grove:this.groves.get(group),group,kind,base,tri,bb,heavy:part.n*24+part.i*4>12000000,box:part.box,state:'off',last:0,priority:0,meshes:[],attempts:0}
  })
  this.small=small;this.scene=scene;this.mat=mat
  this.active=0;this.loaded=0;this.received=0;this.tri=0;this.pending=[];this.workers=[]
  this.revision=0;this.stamp=-1;this.memory=0;this.errors=[];this.failed=[];this.frame=0
  this.distance=2;this.libraryMode=false;this.progress=0;this.baseSize=this.data.filter(x=>x.base).reduce((s,x)=>s+x.bytes,0)
  this.byId=new Map(this.data.map(x=>[x.id,x]));this.view=new T.Frustum()
  this.mainGroups=[];this.panels=blockers(this)
  this.capacity=small?2:Math.min(4,Math.max(2,(navigator.hardwareConcurrency||4)>>1))
  this.workerFailures=0
  for(let i=0;i<this.capacity;i++)this.makeWorker()
 }
 makeWorker(){
  const w=worker();this.workers.push(w)
  w.onmessage=({data:m})=>{
   if(!w.job)return
   let j=w.job;w.job=null;this.active--
   if(m.error){this.fail(j,m.error)}
   else{this.received+=j.bytes;this.pending.push([j,m.data]);j.state='decoded'}
   // The mesh decoder retains its largest WASM allocation. Retire an unusually
   // large decoder before a second trip across the campus.
   if(this.small&&m.data?.byteLength>24*1048576)this.replace(w)
   this.dispatch()
  }
  w.onerror=e=>{
   e.preventDefault()
   const msg=e.message||'浏览器未能启动模型解码'
   if(w.job){this.fail(w.job,msg);this.active--;w.job=null}
   if(++this.workerFailures<=3)this.replace(w)
   else{
    w.terminate();this.workers=this.workers.filter(v=>v!==w)
    if(!this.workers.length)this.errors.push(msg)
   }
   this.stamp=-1000
  }
 }
 replace(w){
  w.terminate();this.workers=this.workers.filter(v=>v!==w);this.makeWorker()
 }
 fail(j,msg){
  this.release(j)
  j.state='off';j.attempts++
  if(j.attempts>2){
   j.state='failed'
   if(!this.small||j.required&&!this.opened)this.errors.push(msg)
   else{
    this.failed.push(j)
    const restart=()=>{
     if(j.state!=='failed')return
     if(j.wanted&&navigator.onLine!==false&&(!j.recoveries||j.recoveries<2))j.recoveries=(j.recoveries||0)+1
     else if(j.wanted)return
     j.state='off';j.attempts=0;this.stamp=-1000
     this.failed=this.failed.filter(f=>f!==j)
    }
    setTimeout(restart,5000)
   }
   console.error(msg)
  }
  this.stamp=-1000
 }
 // A worker may skip a model only if this job pins it until attachment.
 // There is one geometry for each authored mesh/material combination.
 reserve(j){
  if(!j.models)return
  j.held=new Set()
  for(const key of j.models){
   const row=this.models.get(key)
   if(row){row.refs++;j.held.add(key)}
  }
  return [...j.held]
 }
 release(j){
  if(!j.held)return
  for(const key of j.held){
   const row=this.models.get(key)
   if(--row.refs===0){
    this.dropView(row)
    row.geometry.dispose()
    this.models.delete(key)
    this.memory-=row.size
   }
  }
  j.held=null
 }
 attach(j,data){
  if(!j.wanted&&(this.small||!j.base)){this.release(j);j.state='off';return}
  let size=0
  for(const part of data.parts){
   const shared=part.model!==undefined
   const model=shared&&this.models.get(part.model)
   const copies=shared?part.poses.length:j.grove?.slots.length||0
   const mesh=model?new T.InstancedMesh(model.geometry,this.mat,copies):asMesh(part,part.buffer,0,this.mat,copies)
   const g=mesh.geometry
   if(!model){
    for(const attr of [...Object.values(g.attributes),g.index])(attr.isInterleavedBufferAttribute?attr.data:attr).onUpload(releaseGeometry)
    if(shared){
     this.models.set(part.model,{geometry:g,size:part.buffer.byteLength,refs:0})
     this.memory+=part.buffer.byteLength
    }else size+=part.buffer.byteLength
   }
   if(shared){
    if(!j.held.has(part.model)){
     this.models.get(part.model).refs++
     j.held.add(part.model)
    }
    const slots=mesh.userData.slots=[]
    for(let i=0;i<copies;i++){
     const matrix=new T.Matrix4().set(...part.poses[i],0,0,0,1)
     mesh.setMatrixAt(i,matrix)
     slots.push({matrix,bounds:g.boundingBox.clone().applyMatrix4(matrix).expandByScalar(.36)})
    }
    mesh.instanceMatrix.setUsage(T.StaticDrawUsage)
    mesh.count=copies
    mesh.matrixAutoUpdate=false;mesh.updateMatrix()
    // World bounds follow the real transformed crowns. The render, reflection
    // and shadow cameras each perform their own cull, with room for wind.
    const b=part.bounds
    mesh.boundingBox=new T.Box3(new T.Vector3(b[0],b[1],b[2]),new T.Vector3(b[3],b[4],b[5])).expandByScalar(.46)
    mesh.boundingSphere=mesh.boundingBox.getBoundingSphere(new T.Sphere())
    mesh.frustumCulled=true
    mesh.userData.template=part.model
   }
   if(copies)size+=mesh.instanceMatrix.array.byteLength
   if(this.mat.bindWall)this.mat.bindWall(mesh,j.group)
   mesh.name=j.id;mesh.visible=false;mesh.userData.tile=j.id
   mesh.layers.set(0)
   if(j.kind==='s0'||j.kind==='s1'||j.kind==='v0'||(j.group.startsWith('city')&&j.group!=='citywide'))mesh.layers.enable(2)
   if((!j.kind.startsWith('r')&&j.kind!=='s2')||(j.group.startsWith('city')&&j.group!=='citywide'))mesh.layers.enable(1)
   // Draw ordinary and instanced shaders in two runs. Ordering split
   // programs by depth alone can switch the active program on every tree.
   if(copies)mesh.renderOrder=1
   if(!j.grove){
    const box=part.bounds||part.box
    mesh.userData.worldBounds=new T.Box3(new T.Vector3(box[0],box[1],box[2]),new T.Vector3(box[3],box[4],box[5])).expandByScalar(.46)
   }
   this.scene.add(mesh);j.meshes.push(mesh)
  }
  j.state='on';j.attempts=0;j.recoveries=0;j.last=performance.now()
  j.size=size
  this.memory+=j.size;this.loaded++;this.revision++
 }
 evict(j){
  if(j.grove)this.dropView(j)
  for(const mesh of j.meshes){
   this.scene.remove(mesh)
   if(mesh.userData.template===undefined)mesh.geometry.dispose()
   if(mesh.isInstancedMesh)mesh.dispose()
  }
  this.release(j)
  this.memory-=j.size;j.meshes=[];j.previousSlots=null;j.state='off';this.loaded--;this.revision++
 }
 dispatch(){
  if(!this.queue)return
  for(const w of this.workers){
   if(w.job||this.pending.length>(this.small?0:12))continue
   while(this.queue.length){
    const j=this.queue.shift()
    if(!j.wanted||j.state!=='off')continue
    if(this.small&&this.active&&(j.heavy||this.workers.some(v=>v.job?.heavy))){this.queue.unshift(j);break}
    j.state='fetch';w.job=j;this.active++
    w.postMessage({id:j.id,file:j.file,bytes:j.bytes,parts:j.parts,layout:j.layout,resident:this.reserve(j)})
    break
   }
  }
 }
 retryMissing(){
  const feedback=globalThis.campusDownload
  if(!feedback||feedback.done||!this.workers.length)return false
  if(this.waiting)return true
  const missed=this.data.filter(j=>j.state==='failed'&&j.wanted)
  if(!missed.length)return false
  this.waiting=true
  const key=Symbol()
  feedback.pause(key,'tiles/'+missed[0].id,'连接中断').then(()=>{
   for(const tile of missed){tile.attempts=0;tile.state='off'}
   this.stamp=-1000;this.errors.length=0;this.waiting=false
   feedback.release(key)
  })
  return true
 }
 // Per-template instance lists for the player camera. Full static lists
 // remain available to the separate sun and mirror cameras.
 dropView(row){
  if(!row?.view)return
  this.scene.remove(row.view)
  this.memory-=row.view.instanceMatrix.array.byteLength
  row.view.dispose();row.view=null;row.drawn=null
 }
 bucket(row,mesh,slots,count,group){
  mesh.layers.disable(0)
  if(!row.sources){
   row.sources=[];row.total=0;this.mainGroups.push(row)
  }
  row.sources.push({mesh,slots,count,group});row.total+=count
 }
 syncMain(){
  for(const row of this.mainGroups){
   if(row.view)row.view.visible=false
   row.sources=null
  }
  this.mainGroups.length=0
  for(const j of this.data){
   if(j.state!=='on')continue
   for(const mesh of j.meshes){
    if(!mesh.visible)continue
    const id=mesh.userData.template
    if(id!==undefined)this.bucket(this.models.get(id),mesh,mesh.userData.slots,mesh.count,j.group)
    else if(j.grove)this.bucket(j,mesh,j.previousSlots,mesh.count,j.group)
    else this.mainMeshes.push(mesh)
   }
  }
  for(const row of this.mainGroups){
   const first=row.sources[0]
   if(row.view&&row.view.instanceMatrix.count<row.total)this.dropView(row)
   if(!row.view){
    const view=new T.InstancedMesh(first.mesh.geometry,this.mat,row.total)
    this.memory+=view.instanceMatrix.array.byteLength
    view.matrixAutoUpdate=false;view.frustumCulled=false;view.renderOrder=1
    view.instanceMatrix.setUsage(T.DynamicDrawUsage)
    if(this.mat.bindWall)this.mat.bindWall(view,first.group)
    this.scene.add(view)
    row.view=view;row.drawn=[]
   }
   row.view.name=row.view.userData.tile=first.mesh.userData.tile
  }
 }
 clipMain(cam){
  cam.updateMatrixWorld()
  const projection=this.clipMatrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  if(this.previousClip?.equals(projection))return
  this.previousClip=projection.clone()
  const view=this.clipView.setFromProjectionMatrix(projection)
  const eye=cam.position,planes=screens(this.panels,eye,view)
  let hidden=0
  for(const mesh of this.mainMeshes){
   const box=mesh.userData.worldBounds
   let ok=view.intersectsBox(box)
   if(ok&&behind(box,planes,eye)){ok=false;hidden++}
   if(ok)mesh.layers.enable(0)
   else mesh.layers.disable(0)
  }
  for(const row of this.mainGroups){
   const draw=row.view
   let offset=0,dirty=false
   for(const src of row.sources){
    for(let i=0;i<src.count;i++){
     const slot=src.slots[i]
     if(!view.intersectsBox(slot.bounds))continue
     if(behind(slot.bounds,planes,eye)){hidden++;continue}
     if(row.drawn[offset]!==slot){
      draw.setMatrixAt(offset,slot.matrix);row.drawn[offset]=slot;dirty=true
     }
     offset++
    }
   }
   row.drawn.length=offset
   draw.visible=offset>0;draw.count=offset
   if(dirty)draw.instanceMatrix.needsUpdate=true
  }
  this.occluded=hidden
 }
 refresh(cam,quality=1,force=false){
  const now=performance.now()
  let budget=this.progress<.99999?15e6:5e6,n=0
  while(this.pending.length && budget>0 && n++<22){
   const [j,blob]=this.pending.shift();budget-=blob.byteLength
   this.attach(j,blob)
  }
  if(!force&&now-this.stamp<125&&this.prev===this.revision){this.dispatch();return}
  cam.updateMatrixWorld()
  const projection=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  const stamp=quality+'|'+this.distance+'|'+this.libraryMode
  const reuse=!force&&this.prev===this.revision&&this.stamp>=0&&this.settled&&
   this.lastProjection?.equals(projection)&&stamp===this.lastMode&&this.stable&&!this.failed.length
  this.stamp=now;this.prev=this.revision
  if(reuse)return
  this.lastProjection=projection;this.lastMode=stamp
  this.view.setFromProjectionMatrix(projection)
  const factor=(quality===0?.66:quality===2?1.38:1)*this.distance
  const far=cam.position.y>92?1700:(quality===0?250:quality===2?580:382)*this.distance
  const nearRing=Math.max(74,Math.min(155,90+cam.position.y*1.5))
  const firstRing=cam.position.y>92?Math.min(1050,cam.position.y*1.3+200):Math.max(110,cam.position.y*2.2+70)
  let p=cam.position
  this.queue=[]
  const spare=[]
  const candidates=[]
  for(const g of this.groves.values()){
   g.range=1e9;g.tier.fill(null);g.need.fill(0)
   const r=this.small?Math.min(factor,1.23):Math.min(2.85,factor)
   for(const t of g.slots){
    t.dist=dist(t.box,p)
    t.active=t.dist<94*r||(t.dist<(cam.position.y>92?1850:435*r)&&this.view.intersectsBox(t.bounds))
    if(!t.active)continue
    // Six different tree species and the planted hedges share three geometry levels.
    t.tier=t.dist<34*r?2:t.dist<94*r?1:0
    g.need[t.tier]++
    g.range=Math.min(g.range,t.dist)
   }
  }
  for(const j of this.data){
   const d=j.grove?j.grove.range:dist(j.box,p),kind=j.kind,frustum=j.grove?d<1e8:this.view.intersectsBox(j.bb)
   j.range=d;j.show=frustum
   const tier=kind[1]*1,veg=kind[0]==='v'
   let radius=(veg?(tier===2?44:119):(tier===2?41:142))*factor
   if(j.group==='wide')radius=(tier===2?25:96)*factor
   if(j.state==='on')radius*=1.14
   let near=d<radius
   const visible=frustum||d<Math.min(58,radius)
   // Close surroundings include a full turn, contact shadows and reflections.
   // Retain the original far plane, distant roads, skyline and every detail level.
   const inView=frustum&&(kind==='r0'||d<far+35)
   const inRing=d<nearRing||(j.state==='on'&&d<nearRing+24)
   const surface=!this.small||inView||inRing
   j.wanted=(j.base?surface:near&&visible)&&!(j.group==='library'&&!veg&&this.libraryMode)
   if(j.grove)j.wanted=j.base?(!this.small||d<1e8):j.grove.need[tier]>0||(tier===1&&j.grove.need[2]>0)
   j.required=j.wanted&&j.base&&(!this.small||j.grove||d<46||frustum&&d<firstRing||j.group==='wide'||j.group==='citywide')
   if(this.small&&j.required&&j.state==='failed'&&!this.opened&&!this.errors.length)this.errors.push(j.id+' 加载失败')
   if(j.state==='failed'&&this.opened&&j.required&&j.recoveries>=2)j.required=false
   if(j.wanted&&!j.base)candidates.push(j)
   j.priority=(this.small?(j.required?-1000:j.base&&frustum&&d<205?-90:!j.base&&d<40?-165:0):0)+(j.group==='wide'&&j.kind==='r0'?-500:0)+(j.base?d*.18:(tier===1?146:231)+d*.7)+(frustum?0:37)+(j.kind==='r0'?-15:0)
  }
  // Keep a bounded detail budget during fast travel. First priority is the closest occupied area.
  candidates.sort((a,b)=>a.range-b.range+(a.show?0:47)-(b.show?0:47)+((a.kind[1]-b.kind[1])*17))
  let tris=0
  const cap=this.small?4.6e6:quality===0?7.5e6:quality===2?32e6:19e6
  for(const j of candidates){
   const estimate=j.tri*(j.grove?.need[Number(j.kind[1])]||1)
   if(tris+estimate>cap && j.range>9){j.wanted=false;continue}
   tris+=estimate
  }
  // The near and medium crowns are alternatives, never additive. Skip
  // the intermediate transfer on both platforms when the final tier is
  // already queued. Keep resident crowns until their replacement arrives.
  for(const j of this.data)if(!j.grove&&j.kind==='v2'){
   const middle=this.byId.get(j.group+'_v1')
   if(!middle)continue
   if(j.wanted&&j.state!=='failed'){
    if(middle.state!=='on'||j.state==='on')middle.wanted=false
   }else if(j.state==='on'&&middle.wanted&&middle.state!=='on'&&middle.state!=='failed'){
    // Between distance bands a previously loaded full-detail tile is
    // preferable to a temporary jump all the way to the distant tier.
    j.wanted=true
   }
  }
  const best=new Map()
  for(const j of this.data){
   if(j.wanted&&j.state==='off')this.queue.push(j)
   if(j.state!=='on')continue
   if(!j.wanted){spare.push(j);continue}
   j.last=now
   if(j.grove){j.grove.tier[Number(j.kind[1])]=j;continue}
   if(j.kind[0]==='v'&&(best.get(j.group)?.kind||'')<j.kind)best.set(j.group,j)
  }
  this.mainMeshes.length=0;this.previousClip=null
  this.tri=0;let count=0
  for(const g of this.groves.values()){
   for(const j of g.tier)if(j){
    j.meshes[0].count=0;j.slotsChanged=false
    if(!j.previousSlots)j.previousSlots=[]
   }
   for(const t of g.slots)if(t.active){
    const job=g.tier[t.tier]||(t.tier===2?g.tier[1]:null)||g.tier[0]
    if(job){
     const mesh=job.meshes[0],i=mesh.count++
     if(job.previousSlots[i]!==t){
      job.slotsChanged=true;job.previousSlots[i]=t;mesh.setMatrixAt(i,t.matrix)
     }
    }
   }
  }
  for(const j of this.data)if(j.state==='on'){
   if(j.grove){
    const mesh=j.meshes[0]
    mesh.visible=j.wanted&&mesh.count>0
    if(mesh.visible){if(j.slotsChanged)mesh.instanceMatrix.needsUpdate=true;this.tri+=j.tri*mesh.count;count++}
    continue
   }
   const visible=j.wanted&&(j.kind[0]!=='v'||best.get(j.group)===j)&&(j.kind==='r0'||j.range<far)
   for(const mesh of j.meshes){
    mesh.visible=visible
   }
   if(visible){this.tri+=j.tri;count++}
  }
  this.count=count
  let req=0,done=0
  for(const j of this.data)if(j.required){req+=j.bytes;if(j.state==='on')done+=j.bytes}
  this.progress=done/(req||1)
  const limit=(this.small?210:quality===2?1320:910)*1048576
  spare.sort((a,b)=>a.last-b.last)
  for(const j of spare)if(now-j.last>(this.small?2400:12500)||this.memory>limit)this.evict(j)
  if(this.mainPass)this.syncMain()
  this.queue.sort((a,b)=>a.priority-b.priority)
  this.dispatch()
  this.settled=!spare.length&&this.stable
 }
 get stable(){return this.progress>.99998&&!this.active&&!this.pending.length&&!this.queue?.length}
}
