import {bytes as fetchBytes,unpack} from './transfer.js?v=mobile3'
import {MeshoptDecoder as codec} from '../vendor/meshopt_decoder.module.js'
async function decode(tile){
 const url='../assets/tiles/'+(tile.file||tile.id)+'.pack?v='+tile.bytes
 const data=tile.packed||await fetchBytes(url,{tries:1})
 const buf=data.byteLength===tile.bytes?data:await unpack(data)
 if(buf.byteLength!==tile.bytes)throw Error(tile.id+' 文件长度不一致')
 await codec.ready
 let total=0
 for(const p of tile.parts)total+=p.n*24+p.i*4
 let offset=0
 const dst=new Uint8Array(total)
 for(const p of tile.parts){
  for(let j=0;j<5;j++){
   const [off,len]=p.s[j]
   const n=j===4?p.i:p.n,stride=j===0?12:4
   const view=dst.subarray(offset,offset+n*stride),input=new Uint8Array(buf,off,len)
   if(j===4)codec.decodeIndexBuffer(view,n,stride,input)
   else codec.decodeVertexBuffer(view,n,stride,input)
   offset+=view.length
  }
 }
 if(offset!==total)throw Error(tile.id+' 几何缓冲区不匹配')
 postMessage({data:dst.buffer,id:tile.id},[dst.buffer])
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
