import * as T from 'three'
import {bytes} from './transfer.js?v=mobile3'

// Two opaque planes keep straight RGB and alpha bytes independent of
// premultiplication. Check the reconstructed layer before using it.
async function readPixels(view,checksum){
 const image=await createImageBitmap(new Blob([view],{type:'image/webp'}))
 const sheet=document.createElement('canvas')
 try{
  if(image.width!==384||image.height!==768)throw Error('尺寸不正确')
  sheet.width=384;sheet.height=768
  const ctx=sheet.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(image,0,0)
  const pixels=ctx.getImageData(0,0,384,768).data
  const half=pixels.length>>1
  for(let i=3;i<half;i+=4)pixels[i]=pixels[half+i-3]
  let a=1,b=0
  for(let i=0;i<half;){
   const end=Math.min(i+4096,half)
   for(;i<end;i++){a+=pixels[i];b+=a}
   a%=65521;b%=65521
  }
  if(((b<<16|a)>>>0)!==checksum)throw Error('像素校验错误')
  return pixels.buffer.slice(0,half)
 }finally{image.close?.();sheet.width=sheet.height=1}
}

function layerReader(size,count){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 if(!ctx)throw Error('浏览器无法准备建筑贴图')
 const stride=size*size*4,raw=new Uint8Array(stride*count),filled=new Set()
 async function add(index,blob){
  if(index<1||index>count)throw Error('材质索引无效')
  let image,url
  try{
   if(typeof createImageBitmap==='function'){
    try{image=await createImageBitmap(blob,{resizeWidth:size,resizeHeight:size,resizeQuality:'high'})}catch{}
   }
   if(!image){
    image=new Image();url=URL.createObjectURL(blob)
    await new Promise((done,fail)=>{image.onload=done;image.onerror=()=>fail(Error('无法读取材质图片'));image.src=url})
   }
   ctx.clearRect(0,0,size,size)
   ctx.drawImage(image,0,0,size,size)
   raw.set(ctx.getImageData(0,0,size,size).data,(index-1)*stride)
   filled.add(index)
  }finally{image?.close?.();if(url)URL.revokeObjectURL(url)}
 }
 function finish(){
  canvas.width=canvas.height=1
  if(filled.size!==count)throw Error('建筑贴图未完整载入')
  const tex=new T.DataArrayTexture(raw,size,size,count)
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter
  tex.generateMipmaps=true;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;tex.anisotropy=4
  // Immutable layers. A lost WebGL context is handled by the recovery screen in main.js.
  tex.onUpdate=releaseLayer
  return tex
 }
 function addPixels(index,pixels){
  if(index<1||index>count||pixels.byteLength!==stride)throw Error('材质像素数据异常')
  raw.set(new Uint8Array(pixels),(index-1)*stride);filled.add(index)
 }
 return {add,addPixels,finish,filled}
}
export async function mobileLayers(images,normals,progress,mobile){
 const layers=[layerReader(mobile?384:768,images.length),layerReader(mobile?256:512,normals.length)]
 const total=images.length+normals.length
 let high=0
 const packageBytes=9023954,transferred=new Float64Array(8)
 function update(){
  const n=layers[0].filled.size+layers[1].filled.size
  const v=Math.max(n/total,Math.min(.95,transferred.reduce((a,b)=>a+b,0)/packageBytes)*.87)
  if(v>high){high=v;progress(v)}
 }
 async function bundle(i){
  const buf=await bytes('./assets/mobile/maps-2-'+i+'.bin',{report:n=>{transferred[i]=n;update()}})
  const header=new DataView(buf)
  if(header.getUint32(0,true)!==0x32585554)throw Error('材质包版本错误')
  let pos=8
  for(let n=header.getUint32(4,true);n>0;n--){
   const index=header.getUint16(pos,true),channel=header.getUint16(pos+2,true),length=header.getUint32(pos+4,true)
   pos+=8
   if(channel===3){
    try{
     const content=new Uint8Array(buf,pos+4,length-4)
     layers[0].addPixels(index,await readPixels(content,header.getUint32(pos,true)))
    }catch{
     // With no ImageBitmap, use the ordinary single-image fallback below.
    }
   }
   else{
    const blob=new Blob([new Uint8Array(buf,pos,length)],{type:'image/webp'})
    await layers[channel].add(index,blob)
   }
   pos+=length;update()
  }
  if(pos!==buf.byteLength)throw Error('材质包长度错误')
 }
 async function queue(jobs,action){
  async function next(){while(jobs.length)await action(jobs.shift())}
  await Promise.all([next(),next(),next()])
 }
 if(mobile){
  await queue([0,1,2,3,4,5,6,7],async i=>{
   try{await bundle(i)}catch(e){console.warn('部分材质改为逐张读取',i,e.message)}
  })
 }
 // Retain the individual source images as an independent fallback for old deployments.
 const missing=[]
 for(const [channel,rows]of [images,normals].entries())for(const r of rows){
  if(!layers[channel].filled.has(r.index))missing.push([channel,r.index,channel?r.normal:r.file])
 }
 await queue(missing,async([c,index,name])=>{
  const image=await bytes('./assets/maps/'+name,{essential:true})
  await layers[c].add(index,new Blob([image],{type:'image/webp'}));update()
 })
 return layers.map(t=>t.finish())
}

function releaseLayer(tex){tex.image.data=null;tex.onUpdate=null}
