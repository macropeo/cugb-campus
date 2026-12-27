import {bytes as fetchBytes,unpack} from './transfer.js?v=mobile3'
import {MeshoptDecoder as codec} from '../vendor/meshopt_decoder.module.js'
// Each part has its own transferable buffer. A single offscreen item must
// never pin an entire decoded block after the rest was uploaded to WebGL.
function expand(part,source,start=0){
 const indexBytes=part.n<65535?2:4
 const dst=new Uint8Array(part.n*24+part.i*indexBytes)
 let pos=0
 for(let j=0;j<5;j++){
  const [off,len]=part.s[j],indices=j===4
  const n=indices?part.i:part.n,stride=indices?indexBytes:j===0?12:4
  const input=new Uint8Array(source,start+off,len)
  const view=dst.subarray(pos,pos+n*stride)
  if(indices)codec.decodeIndexBuffer(view,n,stride,input)
  else codec.decodeVertexBuffer(view,n,stride,input)
  pos+=view.byteLength
 }
 return dst.buffer
}
// The export grid is exactly 2^-14 m. Store the original integers in four
// Uint16s instead of three floats when the entire box fits. Never quantize
// off-grid or out-of-range data. Meshes with custom transforms stay native.
function compactVertices(part,raw){
 if(!part.compactable||part.poses)return raw
 const n=part.n,b=part.box,x=Math.floor(b[0]-.00002),y=Math.floor(b[1]-.00002),z=Math.floor(b[2]-.00002)
 if(b[3]-x>=255.99||b[4]-y>=59.99||b[5]-z>=255.99)return raw
 const xyz=new Float32Array(raw,0,n*3)
 const dst=new Uint16Array(raw,0,n*4)
 for(let j=0;j<xyz.length;j++)if(!Number.isInteger(xyz[j]*16384))return raw
 for(let i=0;i<n;i++){
  const ax=(xyz[3*i]-x)*16384,ay=(xyz[3*i+1]-y)*16384,az=(xyz[3*i+2]-z)*16384
  dst[i*4]=ax;dst[i*4+1]=ay;dst[i*4+2]=az
  dst[i*4+3]=1+((ax>>>16)|((ay>>>16)<<6)|((az>>>16)<<10))
 }
 part.origin=[x,y,z]
 const packed=new Uint8Array(raw)
 packed.copyWithin(8*n,12*n)
 return raw.slice(0,raw.byteLength-4*n)
}
async function decode(tile){
 const url='../assets/tiles/'+(tile.file||tile.id)+'.pack?v='+tile.bytes
 const data=tile.packed||await fetchBytes(url,{tries:1})
 const buf=data.byteLength===tile.bytes?data:await unpack(data)
 if(buf.byteLength!==tile.bytes)throw Error(tile.id+' 文件长度不一致')
 await codec.ready
 let parts=tile.parts,offset=0
 if(tile.layout===1){
  const header=new DataView(buf).getUint32(0,true)
  parts=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,header)))
  offset=4+header
  const indices=parts.reduce((n,p)=>n+p.i*(p.poses?.length||1),0)
  if(indices!==tile.parts[0].i)throw Error(tile.id+' 模型清单不匹配')
 }
 const resident=new Set(tile.resident),refs=new Map(),buffers=[]
 for(const p of parts){
  if(resident.has(p.model))continue
  if(!p.ref){p.compactable=!tile.id.startsWith("grove");p.buffer=compactVertices(p,expand(p,buf,offset));buffers.push(p.buffer);continue}
  if(!refs.has(p.ref))refs.set(p.ref,[])
  refs.get(p.ref).push(p)
 }
 // Bound the peak number of outstanding downloads and compressed buffers.
 const remaining=[...refs.entries()]
 async function load(){
  while(remaining.length){
   const [key,subset]=remaining.pop()
   if(!/^[a-f0-9]{12}$/.test(key))throw Error('无效的树木模型编号')
   const raw=await unpack(await fetchBytes('../assets/shapes/'+key+'.bin',{tries:1}))
   for(const p of subset){p.buffer=expand(p,raw);buffers.push(p.buffer)}
  }
 }
 if(remaining.length)await Promise.all(Array.from({length:Math.min(remaining.length,3)},load))
 const byteLength=buffers.reduce((n,b)=>n+b.byteLength,0)
 postMessage({data:{parts,byteLength},id:tile.id},buffers)
}
async function atlas({images,size,normal}){
 const canvas=new OffscreenCanvas(size,size),ctx=canvas.getContext('2d',{willReadFrequently:true})
 const bytes=new Uint8Array(size*size*4*images.length)
 const jobs=[...images]
 async function load(){
  while(jobs.length){
   const rec=jobs.shift(),file=normal?rec.normal:rec.file
   const raw=await fetchBytes('../assets/maps/'+file)
   const b=await createImageBitmap(new Blob([raw],{type:'image/webp'}),{resizeWidth:size,resizeHeight:size,resizeQuality:'high'})
   ctx.clearRect(0,0,size,size)
   ctx.drawImage(b,0,0,size,size)
   bytes.set(ctx.getImageData(0,0,size,size).data,(rec.index-1)*size*size*4)
   b.close()
   if(jobs.length%7===0)postMessage({progress:1-jobs.length/images.length})
  }
 }
 await Promise.all([load(),load(),load()])
 postMessage({data:bytes.buffer},[bytes.buffer])
}
self.onmessage=e=>{
 const m=e.data
 ;(m.images?atlas(m):decode(m)).catch(e=>postMessage({id:m.id,error:String(e)}))
}
