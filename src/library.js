import * as T from 'three'
import {get} from './stream.js'
export async function makeLibrary(mat){
 const schedule=await get('library-dimensions.json')
 const result=await new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./library-build.js?v=parts2',import.meta.url),{type:'module'})
  worker.onmessage=e=>{worker.terminate();e.data.error?reject(Error(e.data.error)):resolve(e.data)}
  worker.onerror=e=>{worker.terminate();reject(Error(e.message))}
  worker.postMessage(schedule)
 })
 const root=new T.Group()
 root.name='图书馆 · 浏览器构造'
 root.userData={ms:result.ms,stock:result.pieces,parts:result.partCount,tri:0,instanced:0,bytes:0}
 const boxesMat=new T.ShaderMaterial({uniforms:mat.uniforms,side:mat.side,
  vertexShader:mat.vertexShader,fragmentShader:mat.fragmentShader,defines:{LIBRARY_BOXES:1}})
 const matrix=new T.Matrix4()
 for(const [i,[p,s,c,uv,idx,boxes,inks,samples]]of result.bands.entries()){
  const n=boxes.length/7
  root.userData.bytes+=p.byteLength+s.byteLength+c.byteLength+uv.byteLength+idx.byteLength
  if(n){
   const cube=new T.BoxGeometry(1,1,1).translate(.5,.5,.5)
   const normals=cube.getAttribute('normal'),surf=new Int8Array(4*normals.count)
   for(let j=0;j<normals.count;j++)surf.set([normals.getX(j)*127,normals.getY(j)*127,normals.getZ(j)*127,0],4*j)
   cube.deleteAttribute('normal')
   cube.setAttribute('surface',new T.BufferAttribute(surf,4,true))
   cube.setAttribute('pigment',new T.InstancedBufferAttribute(inks,4,true))
   const kinds=new Uint8Array(n)
   const paired=new T.InstancedInterleavedBuffer(samples,8,1)
   cube.setAttribute('lowUV',new T.InterleavedBufferAttribute(paired,4,0))
   cube.setAttribute('highUV',new T.InterleavedBufferAttribute(paired,4,4))
   cube.setAttribute('boxKind',new T.InstancedBufferAttribute(kinds,1))
   const mesh=new T.InstancedMesh(cube,boxesMat,n)
   for(let j=0,t=0;j<n;j++,t+=7){
    matrix.makeScale(boxes[t+3]-boxes[t],boxes[t+4]-boxes[t+1],boxes[t+5]-boxes[t+2])
    matrix.setPosition(boxes[t],boxes[t+1],boxes[t+2])
    mesh.setMatrixAt(j,matrix);kinds[j]=boxes[t+6]
   }
   mesh.instanceMatrix.needsUpdate=true
   mesh.computeBoundingBox();mesh.computeBoundingSphere()
   mesh.name=['外墙与窗扇','窗框与挑檐','细部构件'][i]+' · 参数化'
   if(i!==2)mesh.layers.enable(1)
   root.add(mesh)
   root.userData.instanced+=n;root.userData.tri+=n*12
   root.userData.bytes+=kinds.byteLength+samples.byteLength+inks.byteLength+mesh.instanceMatrix.array.byteLength+
    surf.byteLength+cube.index.array.byteLength+cube.attributes.position.array.byteLength+cube.attributes.uv.array.byteLength
  }
  if(!idx.length)continue
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(p,3))
  g.setAttribute('surface',new T.BufferAttribute(s,4,true))
  g.setAttribute('pigment',new T.BufferAttribute(c,4,true))
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
  g.setIndex(new T.BufferAttribute(idx,1))
  g.computeBoundingBox();g.computeBoundingSphere()
  const mesh=new T.Mesh(g,mat)
  mesh.name=['主体与窗洞','窗框与扶手','细部与接缝'][i]
  if(i!==2)mesh.layers.enable(1)
  root.add(mesh);root.userData.tri+=idx.length/3
 }
 const bb=new T.Box3().setFromObject(root)
 root.userData.bounds=[bb.min.toArray(),bb.max.toArray()]
 return root
}

