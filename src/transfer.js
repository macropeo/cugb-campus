// A timeout measures an idle connection, never the whole download on a slow link.
export async function bytes(url,{report,tries=2,stall=24000}={}){
 for(let attempt=1;;attempt++){
  const control=new AbortController()
  let timer,timeout=false
  const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>{timeout=true;control.abort()},stall)}
  try{
   arm()
   const r=await fetch(url,{signal:control.signal,cache:attempt===1?'default':'reload'})
   if(!r.ok){const e=Error(url.split('/').pop()+' HTTP '+r.status);e.status=r.status;throw e}
   if(!r.body?.getReader){
    const b=await r.arrayBuffer()
    report?.(b.byteLength)
    return b
   }
   const reader=r.body.getReader(),chunks=[]
   let n=0
   for(;;){
    const {done,value}=await reader.read()
    if(done)break
    arm();chunks.push(value);n+=value.byteLength;report?.(n)
   }
   if(!n)throw Error('收到了空文件')
   if(chunks.length===1&&chunks[0].byteOffset===0&&chunks[0].buffer.byteLength===n)return chunks[0].buffer
   const out=new Uint8Array(n)
   let offset=0
   for(const part of chunks){out.set(part,offset);offset+=part.byteLength}
   return out.buffer
  }catch(e){
   clearTimeout(timer)
   if(attempt>=tries||e.status===404)throw timeout?Error('网络连接超时，请重试'):e
   await new Promise(resolve=>setTimeout(resolve,420*attempt))
  }finally{clearTimeout(timer)}
 }
}
export async function unpack(buffer){
 const h=new Uint8Array(buffer,0,Math.min(buffer.byteLength,2))
 if(h[0]!==31||h[1]!==139)return buffer
 if(typeof DecompressionStream==='undefined')throw Error('浏览器无法解压地图，请用新版系统浏览器打开')
 const decoded=new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))
 return new Response(decoded).arrayBuffer()
}
