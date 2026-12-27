const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
// Check slopes and thin obstacles at finer intervals than the movement controller.
export function clearLine(walk,a,b,footpath=false){
 const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.max(1,Math.ceil(Math.hypot(dx,dy)*18))
 let prev=walk.value(...a)&8191
 for(let i=1;i<=n;i++){
  const v=walk.value(a[0]+dx*i/n,a[1]+dy*i/n),z=v&8191
  if((v&32768)||Math.abs(z-prev)>281||footpath&&(v&16384))return false
  prev=z
 }
 return true
}
export function smooth(walk,path,start,goal){
 if(!path.length)return []
 const startIndex=path.findIndex((p,i)=>i<8&&clearLine(walk,start,p))
 if(startIndex<0)return []
 const line=[start,...path.slice(startIndex)]
 if(dist(path.at(-1),goal)<2.4&&clearLine(walk,path.at(-1),goal))line.push(goal)
 const result=[start]
 let i=0
 while(i<line.length-1){
  const a=line[i],hard=!(walk.value(...a)&16384)
  let k=i+1
  for(let j=Math.min(line.length-1,i+36);j>i+1;j--){
   const b=line[j]
   if(clearLine(walk,a,b,hard&&!(walk.value(...b)&16384))){k=j;break}
  }
  if(k===i+1&&!clearLine(walk,a,line[k])){
   // A diagonal across a single post can graze its corner even when all
   // four orthogonal edges were valid. Go round the corner explicitly.
   const b=line[k]
   const elbow=[[a[0],b[1]],[b[0],a[1]]].find(p=>clearLine(walk,a,p)&&clearLine(walk,p,b))
   if(!elbow)return []
   result.push(elbow)
  }
  if(dist(result.at(-1),line[k])>.005)result.push(line[k])
  i=k
 }
 return result
}
export function wayfinder(s,walk,changed){
 let points=[],end=null,serial=0,waiting=false,worker=null,last=0,anchor=null,failed=false,local=false
 let pending=null
 const here=()=>[s.x,s.y]
 const now=()=>performance.now()
 function accept({id,path,failed:err}){
  if(id!==serial||!end)return
  waiting=false;pending=null
  points=smooth(walk,path,anchor,end)
  failed=err||!points.length
  changed()
 }
 async function sameThread(packet){
  const {id,a,b}=packet
  try{const {route}=await import('./graph.js');accept({id,path:await route(a,b)})}
  catch{accept({id,path:[],failed:true})}
 }
 function compute(){
  if(!end||s.mode==='fly'||s.sport||waiting)return
  anchor=here();last=now();waiting=true;failed=false
  const job=pending={id:++serial,a:anchor,b:end}
  if(!local)try{
   if(!worker){
    worker=new Worker(new URL('./directions.js',import.meta.url),{type:'module'})
    worker.onmessage=e=>accept(e.data)
    worker.onerror=()=>{worker?.terminate();worker=null;local=true;if(pending)sameThread(pending)}
   }
   worker.postMessage(job);return
  }catch{local=true}
  sameThread(job)
 }
 function set(p){
  serial++;end=p;waiting=false;points=[];pending=null;anchor=null;failed=false
  if(p)compute()
 }
 function update(){
  if(!end)return null
  const p=here(),direct=dist(p,end)
  if(s.mode==='fly')return {towards:end,meters:direct,line:[],type:'bearing'}
  if(!anchor)compute()
  if(waiting&&now()-last>4500){waiting=false;failed=true;serial++}
  if(!waiting&&(!points.length||dist(p,points[0])>2)){
   if(!points.length){
    if(now()-last>2400&&anchor&&dist(p,anchor)>3)compute()
   }else{
    let nearest=Infinity
    for(let i=1;i<points.length;i++){
     const a=points[i-1],b=points[i],x=b[0]-a[0],y=b[1]-a[1],t=Math.min(1,Math.max(0,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)))
     nearest=Math.min(nearest,Math.hypot(p[0]-a[0]-x*t,p[1]-a[1]-y*t))
     if(nearest<2)break
    }
    if(nearest>3.8&&now()-last>740)compute()
   }
  }
  if(points.length>1){
   let skip=0
   for(let i=1;i<Math.min(10,points.length);i++){
    const step=dist(p,points[i])
    if(i>1&&step>15)break
    if(i<points.length-1&&step<1.55&&clearLine(walk,p,points[i+1]))skip=i
    else if(i>1&&clearLine(walk,p,points[i],true))skip=Math.max(i-1,skip)
   }
   if(skip)points.splice(0,skip)
   if(clearLine(walk,p,points[1]))points[0]=p
   else if(now()-last>740&&!waiting)compute()
   if(dist(points[0],p)<4){
    let meters=0
    for(let i=1;i<points.length;i++)meters+=dist(points[i-1],points[i])
    const target=points.at(-1)
    return {towards:points[1],line:points,meters,type:dist(target,end)>1?'entrance':'walk'}
   }
  }
  return {towards:end,meters:direct,line:[],type:failed?'bearing':'search'}
 }
 return {set,update,get path(){return points},get pending(){return waiting}}
}
export function trail(ctx,pts,project,mini=false){
 if(!pts||pts.length<2)return
 ctx.save()
 ctx.lineWidth=mini?14:6;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#f7fdff';ctx.beginPath()
 for(const [i,p]of pts.entries())ctx[i?'lineTo':'moveTo'](...project(...p))
 ctx.stroke();ctx.lineWidth=mini?8:3.4;ctx.strokeStyle='#0065c4';ctx.stroke()
 ctx.restore()
}

