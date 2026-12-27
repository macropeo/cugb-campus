import * as T from 'three'

// Depth-aware contact shading. Reconstruct in view metres, including logarithmic-depth cameras.
// Read the nearest side of each derivative so sky edges and silhouettes don't cast black outlines.
const fragmentShader=`
uniform sampler2D frame,depth;
uniform vec2 stepUV,halfSpan,limits;
uniform float light,unlog,detail;
varying vec2 st;
vec3 positionAt(vec2 q){
 float d=texture2D(depth,q).r;
 float z=unlog>0.?exp2(d*unlog)-1.:limits.x*limits.y/(limits.y*(1.-d)+limits.x*d);
 return vec3((2.*q-1.)*halfSpan,-1.)*z;
}
vec3 nearSide(vec2 v,vec3 p){
 vec3 plus=positionAt(st+v)-p;
 vec3 minus=p-positionAt(st-v);
 return abs(plus.z)<abs(minus.z)?plus:minus;
}
float occlude(vec3 pos,vec3 n,vec2 p,float metres){
 vec3 v=positionAt(p)-pos;
 float d2=dot(v,v);
 if(d2<.00000008||d2>metres*metres)return 0.;
 float align=dot(v,n)*inversesqrt(d2);
 float clip=1.-smoothstep(.035,1.,d2/(metres*metres));
 return clamp(align-.083,0.,1.)*clip;
}
// Resolve high-contrast subpixel seams and handrails after the hardware MSAA resolve.
// Stay on the local edge, and leave low-contrast texture detail alone.
float brightness(vec3 c){return sqrt(max(.0,dot(c,vec3(.253,.648,.099))));}
vec3 resolveThinEdges(vec3 c){
 vec2 dx=vec2(stepUV.x,0.),dy=vec2(0.,stepUV.y);
 vec3 a=texture2D(frame,st-dx).rgb,b=texture2D(frame,st+dx).rgb;
 vec3 u=texture2D(frame,st-dy).rgb,v=texture2D(frame,st+dy).rgb;
 float l=brightness(c),x=brightness(a),y=brightness(b),m=brightness(u),n=brightness(v);
 float lo=min(l,min(min(x,y),min(m,n))),hi=max(l,max(max(x,y),max(m,n)));
 float contrast=hi-lo;
 if(contrast<.054+.028*hi)return c;
 float amount=smoothstep(.054,.224,contrast);
 float spike=smoothstep(.36,.83,abs(l-.25*(x+y+m+n))/max(.02,contrast));
 float dcx=abs(2.*l-x-y),dcy=abs(2.*l-m-n);
 float d=abs(dcx-dcy)/(dcx+dcy+.001);
 vec3 along=mix(.5*(a+b),.5*(u+v),smoothstep(-.05,.05,dcx-dcy));
 vec3 avg=.25*(a+b+u+v);
 float w=mix(.273,.806,spike);
 vec3 filtered=mix(avg,along,d*(1.-spike)*.865);
 // Mix in display space to prevent halos around narrow glints.
 vec3 g=mix(sqrt(max(c,vec3(0.))),sqrt(max(filtered,vec3(0.))),w*amount);
 return g*g;
}
// A scene-space far focus. Reuse the existing resolved MSAA depth and colour,
// so the UI is always sharp and the frame doesn't require another render target.
// Do not gather the edge of the sky or any near object into the distant roofs.
vec3 distantColour(vec3 centre,vec3 p){
 float metres=length(p);
 float level=smoothstep(242.,780.,metres);
 float sigma=level*clamp(.00174/stepUV.y,1.06,3.6);
 if(sigma<.095)return centre;
 vec2 rad=stepUV*sigma;
 vec3 rgb=1.85*centre;
 float weight=1.85;
 vec2 axis=vec2(.990268,.139173);
 mat2 turn=mat2(-.737369,.67549,-.67549,-.737369);
 // Symmetric, fixed pairs, in a Gaussian-weighted disk.
 for(int i=0;i<7;i++){
  if(i>=5&&detail<1.5)break;
  float t=(float(i)+.36)/(detail>1.5?7.:5.);
  vec2 q=axis*rad*sqrt(4.8*t);
  float w=exp(-2.24*t);
  for(int j=0;j<2;j++){
   vec2 s=st+(j==0?q:-q);
   float z=-positionAt(s).z;
   float accept=smoothstep(.39,.77,z/(-p.z))*(1.-step(.9999*limits.y,z));
   rgb+=texture2D(frame,s).rgb*(w*accept);
   weight+=w*accept;
  }
  axis=turn*axis;
 }
 return mix(centre,rgb/weight,smoothstep(.08,.61,sigma));
}

void main(){
 vec4 linearSample=texture2D(frame,st);
 vec3 raw=resolveThinEdges(linearSample.rgb);
 vec3 p=positionAt(st);
 float z=-p.z;
 if(z<limits.y*.9999&&length(p)>242.)raw=distantColour(raw,p);
 float ao=0.;
 if(z<135.&&z>.025){
  vec3 dx=nearSide(vec2(stepUV.x,0.),p),dy=nearSide(vec2(0.,stepUV.y),p);
  vec3 n=cross(dx,dy);
  float lengthSq=dot(n,n);
  if(lengthSq>1.e-17&&max(abs(dx.z),abs(dy.z))<.21*z){
   n*=inversesqrt(lengthSq);
   float metres=clamp(.455+.042*z,.55,2.4);
   float pixels=clamp(.4*metres/(z*max(.00001,halfSpan.y)*stepUV.y),4.,37.);
   // Fixed screen-space spiral, independent of movement, frame count and water animation.
   vec2 axis=vec2(.9511,.309);
   mat2 rot=mat2(-.737369,.67549,-.67549,-.737369);
   for(int i=0;i<8;i++){
    if(i>=6&&detail<1.5)break;
    float r=(float(i)+.45)/(detail>1.5?8.:6.);
    vec2 q=round(axis*(1.75+pixels*r*r))*stepUV;
    ao+=occlude(p,n,st+q,metres)+occlude(p,n,st-q,metres);
    axis=rot*axis;
   }
   ao/=detail>1.5?16.:12.;
   ao=clamp(ao*1.49,0.,.50)*(1.-smoothstep(76.,135.,z));
  }
 }
 // Keep the darkest bounces cool, preserve small emissive lights and the open sky.
 float l=dot(raw,vec3(.2126,.7152,.0722));
 float shadow=1.-smoothstep(.5,.98,l);
 // Thin grass blades already receive lighting at the root. Do not outline them with dark contours.
 ao*=linearSample.a;
 vec3 color=raw*(1.-ao*vec3(1.06,.998,.911)*shadow);
 color*=1.+light*.043*(smoothstep(.062,.39,l)-.39);
 color+=vec3(.00145,.0026,.0042)*light*shadow;
 // A hint of cool sky fill in shadow and warm sunlight on limestone.
 color*=mix(vec3(1.),mix(vec3(.97,.998,1.023),vec3(1.039,1.009,.985),smoothstep(.10,.61,l)),light);
 color=mix(vec3(dot(color,vec3(.23,.65,.12))),color,1.-.036*light);
 gl_FragColor=vec4(max(vec3(0.),color),1.);
 #include <colorspace_fragment>
}`
export function contactPass(renderer,cam,u,small,enabled){
 let target=null
 const size=new T.Vector2()
 const uniforms={frame:{value:null},depth:{value:null},stepUV:{value:new T.Vector2()},
 halfSpan:{value:new T.Vector2()},limits:{value:new T.Vector2()},unlog:{value:0},detail:{value:1},light:u.light}
 const geom=new T.BufferGeometry()
 geom.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
 const mat=new T.ShaderMaterial({uniforms,fragmentShader,depthTest:false,depthWrite:false,
   vertexShader:'varying vec2 st; void main(){st=.5*position.xy+.5; gl_Position=vec4(position,1.);}'})
 const camera=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(geom,mat)
 quad.frustumCulled=false
 const scene=new T.Scene();scene.add(quad)
 const samples=Math.min(renderer.capabilities.maxSamples,4)
 function release(){
  if(target){target.dispose();target=null}
  uniforms.frame.value=uniforms.depth.value=null
 }
 function begin(q){
  if(!enabled||q<1||small){release();return}
  renderer.getDrawingBufferSize(size)
  const {x:w,y:h}=size
  if(!target){
   const depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType)
   target=new T.WebGLRenderTarget(w,h,{depthTexture,samples,colorSpace:T.SRGBColorSpace,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
   target.texture.name='接触阴影 · 校园颜色'
   uniforms.frame.value=target.texture;uniforms.depth.value=target.depthTexture
  }else if(target.width!==w||target.height!==h)target.setSize(w,h)
  uniforms.stepUV.value.set(1/w,1/h)
  uniforms.halfSpan.value.set(1/cam.projectionMatrix.elements[0],1/cam.projectionMatrix.elements[5])
  uniforms.limits.value.set(cam.near,cam.far)
  uniforms.unlog.value=renderer.capabilities.logarithmicDepthBuffer?Math.log2(cam.far+1):0
  uniforms.detail.value=q
  renderer.setRenderTarget(target)
 }
 function end(){
  if(target){renderer.setRenderTarget(null);renderer.render(scene,camera)}
 }
 return {begin,end,release,get active(){return !!target}}
}

