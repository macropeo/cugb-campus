// Shared by the route worker and the offline validation suite. Links are
// snapped to the collision grid, with a cost for grass, ledges and tight gaps.
export function graph(buffer) {
 const [x0,y0,scale,w,h]=new Int32Array(buffer,0,5)
 const nodes=new Uint8Array(buffer,20)
 if(![1,2].includes(scale)||w*h!==nodes.length||w*h>4e6)throw Error('导航地面版本不匹配')
 const size=w*h, g=new Float32Array(size), dir=new Int8Array(size)
 const seen=new Uint16Array(size), heap=[], weights=[]
 const steps=[1,w,-1,-w,1+w,w-1,-1-w,1-w]
 const pos=n=>[x0+(n%w)/scale,y0+Math.floor(n/w)/scale]
 let stamp=0
 function nearest([x,y],limit) {
  const fx=(x-x0)*scale,fy=(y-y0)*scale,ix=Math.round(fx),iy=Math.round(fy)
  let best=-1,score=Infinity
  for(let r=0;r<=Math.ceil(limit*scale);r++){
   if(score<r-.8)break
   for(let v=iy-r;v<=iy+r;v++){
    if(v<1||v>=h-1)continue
    for(let u=ix-r;u<=ix+r;u+=Math.abs(v-iy)===r?1:Math.max(1,r*2)){
     if(u<1||u>=w-1)continue
     const k=u+v*w
     if(!nodes[k])continue
     const d=Math.hypot(u-fx,v-fy)+(nodes[k]>>4)*.045
     if(d<score){best=k;score=d}
    }
   }
  }
  return best
 }
 function push(n,c){
  let k=heap.length
  while(k>0){
   const i=(k-1)>>>1
   if(weights[i]<=c)break
   heap[k]=heap[i];weights[k]=weights[i];k=i
  }
  heap[k]=n;weights[k]=c
 }
 function pop(){
  const head=heap[0],end=heap.pop(),c=weights.pop()
  let i=0
  while(2*i+1<heap.length){
   let l=i*2+1
   if(l+1<heap.length&&weights[l+1]<weights[l])l++
   if(c<=weights[l])break
   heap[i]=heap[l];weights[i]=weights[l];i=l
  }
  if(heap.length){heap[i]=end;weights[i]=c}
  return head
 }
 function plan(a,b){
  if(stamp>65000){seen.fill(0);stamp=0}
  stamp+=2
  const start=nearest(a,2.5),end=nearest(b,14)
  if(start<0||end<0)return []
  heap.length=weights.length=0
  const ux=end%w,uy=Math.floor(end/w)
  g[start]=0;seen[start]=stamp;push(start,0)
  while(heap.length){
   const n=pop()
   if(seen[n]===stamp+1)continue
   if(n===end){
    const list=[]
    for(let v=end;;v-=steps[dir[v]]){
     list.push(pos(v))
     if(v===start)break
    }
    return list.reverse()
   }
   seen[n]=stamp+1
   const bits=nodes[n],cost=g[n]
   for(let d=0;d<8;d++){
    const k=n+steps[d]
    if(seen[k]===stamp+1)continue
    if(d<4){if(!(bits&(1<<d)))continue}
    else{
     // No squeezing diagonally through fences or building corners.
     const i=d-4,j=(i+1)%4,mask=(1<<i)|(1<<j)
     if((bits&mask)!==mask||!(nodes[n+steps[i]]&(1<<j))||!(nodes[n+steps[j]]&(1<<i)))continue
    }
    const c=cost+(d<4?1:1.414214)*(1+(nodes[k]>>4)*.125)
    if(seen[k]===stamp&&g[k]<=c+.0002)continue
    seen[k]=stamp;dir[k]=d;g[k]=c
    const dx=Math.abs(ux-k%w),dy=Math.abs(uy-Math.floor(k/w))
    push(k,c+1.14*(Math.max(dx,dy)+.414214*Math.min(dx,dy)))
   }
  }
  return []
 }
 return plan
}
const cache=new Map()
export async function route(a,b){
 const inside=([x,y])=>x>=-709&&x<=29&&y>=-171&&y<=351
 const stem=inside(a)&&inside(b)?'footpaths':'townpaths'
 if(!cache.has(stem))cache.set(stem,(async()=>{
  const response=await fetch(new URL('../../assets/journal/'+stem+'.gz',import.meta.url))
  if(!response.ok)throw Error('导航数据未载入')
  let raw=await response.arrayBuffer()
  if(new Uint8Array(raw)[0]===31)raw=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  return graph(raw)
 })())
 try{return (await cache.get(stem))(a,b)}
 catch(e){cache.delete(stem);throw e}
}

