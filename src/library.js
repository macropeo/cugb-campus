import * as T from 'three'
import {get} from './stream.js'
export async function makeLibrary(mat){
 const schedule=await get('library-dimensions.json')
 const result=await new Promise((resolve,reject)=>{
  const worker=new Worker(new URL('./library-build.js',import.meta.url),{type:'module'})
  worker.onmessage=e=>{worker.terminate();e.data.error?reject(Error(e.data.error)):resolve(e.data)}
  worker.onerror=e=>{worker.terminate();reject(Error(e.message))}
  worker.postMessage(schedule)
 })
 const root=new T.Group()
 root.name='图书馆 · 浏览器构造'
 root.userData={ms:result.ms,stock:result.pieces,parts:result.partCount,tri:0}
 for(const [i,[p,s,c,uv,idx]]of result.bands.entries()){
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

