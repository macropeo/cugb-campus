// The published site and the matching public Git revision carry identical files.
// Local builds only read their own origin. A stalled request never cancels its siblings.
export async function bytes(url,{report,tries=2,stall,expected,integrity,essential=false}={}){
 const src=globalThis.campusSource
 const root=src?.root||globalThis.location.href
 const target=new URL(url,root)
 const path=src&&target.href.startsWith(src.site)?target.href.slice(src.site.length).split('?')[0]:''
 // Only pinned game data, or a boot module with a known SHA-256 digest, may use the secondary origin.
 const mirror=src?.mirror&&/^[a-zA-Z0-9_.\/-]+$/.test(path)&&
  (/^(assets|actors)\//.test(path)||integrity&&/^src\/campus-[0-9a-f]+\.js$/.test(path))
 const feedback=globalThis.campusDownload
 const count=mirror?Math.max(2,tries):tries
 const key=Symbol()
 let failed
 try{
  for(;;){
   const preferMirror=mirror&&src.preferUntil>Date.now()
   for(let i=0;i<count;i++){
    const alt=mirror&&(preferMirror?i%2===0:i%2===1)
    const href=alt?src.mirror+path:target.href
    const controller=new AbortController()
    let timer,timeout=false
    const arm=()=>{
     clearTimeout(timer)
     timer=setTimeout(()=>{timeout=true;controller.abort()},stall||(mirror?(i===0?8500:17000):24000))
    }
    try{
     if(i)feedback?.switching(key,path,alt)
     arm()
     const r=await fetch(href,{signal:controller.signal,cache:i>1?'reload':'default',...(alt?{credentials:'omit',referrerPolicy:'no-referrer'}:{})})
     if(!r.ok){const e=Error('HTTP '+r.status);e.status=r.status;throw e}
     if(r.headers.get('content-type')?.includes('text/html'))throw Error('收到了错误页面')
     let data
     if(!r.body?.getReader){
      data=await r.arrayBuffer();report?.(data.byteLength)
     }else{
      const reader=r.body.getReader(),known=expected?new Uint8Array(expected):null,chunks=[]
      let n=0
      for(;;){
       const {done,value}=await reader.read()
       if(done)break
       if(!value.byteLength)continue
       arm()
       if(known)known.set(value,n)
       else chunks.push(value)
       n+=value.byteLength;report?.(n)
      }
      if(!n)throw Error('收到了空文件')
      if(known){
       if(n!==expected)throw Error('文件长度不一致')
       data=known.buffer
      }else if(chunks.length===1&&chunks[0].byteOffset===0&&chunks[0].buffer.byteLength===n)data=chunks[0].buffer
      else{
       const out=new Uint8Array(n)
       let pos=0
       for(const c of chunks){out.set(c,pos);pos+=c.byteLength}
       data=out.buffer
      }
     }
     clearTimeout(timer)
     if(!data.byteLength||expected&&data.byteLength!==expected)throw Error('文件不完整')
     if(integrity){
      const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',data))
      if(btoa(String.fromCharCode(...hash))!==integrity)throw Error('文件校验未通过')
     }
     if(mirror&&i)src.preferUntil=alt?Date.now()+120000:0
     return data
    }catch(e){
     clearTimeout(timer);controller.abort()
     failed=timeout?Error('连接超时'):e
     if(!mirror&&e.status===404)break
     if(e.status===429)break
     if(i+1<count&&!mirror)await new Promise(resolve=>setTimeout(resolve,360*(i+1)))
    }finally{clearTimeout(timer)}
   }
   const file=target.pathname.split('/').pop()
   if(!essential||!feedback||feedback.done||failed.status===404)throw Error(file+' · '+failed.message)
   await feedback.pause(key,file,failed.message)
  }
 }finally{feedback?.release(key)}
}
export async function unpack(buffer){
 const h=new Uint8Array(buffer,0,Math.min(buffer.byteLength,2))
 if(h[0]!==31||h[1]!==139)return buffer
 if(typeof DecompressionStream==='undefined')throw Error('浏览器无法解压地图，请用新版系统浏览器打开')
 const decoded=new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))
 return new Response(decoded).arrayBuffer()
}
