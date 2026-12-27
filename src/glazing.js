// The material is shared by the whole campus. Each physical window opening gets a
// single rectangle across casements and transoms, and one independent lighting channel.
export const glazing=/* glsl */`
uniform vec4 facadePlane,facadePass;
uniform mat4 facadeMatrix;
uniform sampler2D facadeMap;

vec3 inverseDisplay(vec3 sampleColor){
 vec3 x=clamp(sampleColor,vec3(0.),vec3(.985));
 vec3 a=1.54-1.46*x,b=.596*x-.084;
 return (b+sqrt(b*b+.512*a*x))/(2.*a);
}
vec3 mirrorWindow(vec3 fallback,vec3 n,vec3 eye,vec2 drift,float dist,float paneRough){
 if(facadePass.x<.5||pond.z>.5||facadePass.y>.5)return fallback;
 float alignment=smoothstep(.926,.995,dot(n,facadePlane.xyz));
 float delta=dot(vec4(pos,1.),facadePlane);
 float distanceFade=1.-smoothstep(63.,104.,dist);
 float weight=alignment*(1.-smoothstep(.42,2.28,abs(delta)))*distanceFade;
 if(weight<.003)return fallback;
 // Offset the reflected camera as the plane shifts back on a recessed window.
 vec3 adjusted=pos-2.*delta*facadePlane.xyz;
 vec4 q=facadeMatrix*vec4(adjusted,1.);
 vec2 screen=q.xy/max(.0001,q.w)*.5+.5;
 float edge=max(abs(screen.x-.5),abs(screen.y-.5));
 weight*=1.-smoothstep(.413,.498,edge);
 vec2 uv=screen+drift*clamp(5.4/(dist+1.),.26,1.);
 float lod=clamp(paneRough+.58*log2(max(.5,facadePass.z/720.)),.05,2.84);
 vec3 sampleColor=textureLod(facadeMap,clamp(uv,.002,.998),lod).rgb;
 return mix(fallback,inverseDisplay(sampleColor),weight*.931);
}
float stripAA(float x,float halfSize,float softness){
 return 1.-smoothstep(halfSize-softness,halfSize+softness,abs(x));
}
vec3 windowFinish(vec3 base,vec3 n,vec3 eye,float dist,float lambert,float shadow,float ao){
 float ndv=max(dot(n,eye),.015);
 vec2 key=vec2(texcoord.x,1.-texcoord.y);
 vec2 cell=floor(abs(key));
 vec2 dims=mod(cell,32.)*.25;
 bool haveOpening=dims.x>.1&&dims.y>.1&&abs(n.y)<.73;
 vec2 st=haveOpening?clamp((fract(abs(key))-.08)/.84,0.,1.):vec2(.5);
 vec2 edgeDist=min(st,1.-st)*dims;
 float edge=haveOpening?min(edgeDist.x,edgeDist.y):1.;
 bool lobby=key.x<0.;
 bool curtain=key.y<0.;
 vec2 variant=floor(cell/32.);
 float r=hash(variant+vec2(float(finish),19.443));
 float s=hash(variant+vec2(float(finish)*.379,3.1));
 float tint=hash(variant+vec2(float(finish)*.721,.473));
 float pixel=max(length(dFdx(pos)),length(dFdy(pos)));
 float close=1.-smoothstep(.049,.225,pixel);
 vec2 side=abs(n.z)>abs(n.x)?vec2(1.,0.):vec2(0.,-1.);
 vec2 tangent=vec2(dot(eye.xz,side),eye.y)/ndv;
 vec3 roomLightColor=windowLight(finish,base);
 vec3 ambientRoom=skyFill*(.27+.12*s)+sunCol*(.017+.089*lambert*shadow);
 vec3 interior=base*(.463*skyFill+sunCol*.076*lambert*shadow)*vec3(.87,.94,.97);
 float blind=0.,shade=1.,muted=0.;
 if(haveOpening&&close>.001){
   // Trace through the opening to a recessed reveal and then to the room's
   // floor, side walls or ceiling. Features stay behind the window on a strafing camera.
   vec2 p=st*dims;
   vec2 pad=lobby?vec2(.58,.055):vec2(.42,.823);
   vec2 ceiling=dims+vec2(pad.x,.34);
   vec2 turn=(mix(-pad,ceiling,step(vec2(0.),-tangent))-p)/(-tangent+vec2(.00037));
   turn=max(turn,vec2(.0));
   float depth=lobby?5.4:3.6+r*1.35;
   float hit=min(min(turn.x,turn.y),depth);
   vec2 at=p-tangent*hit;
   vec2 local=(at+pad)/(ceiling+pad);
   float sideWall=1.-smoothstep(.0,.038,min(local.x,1.-local.x));
   float top=1.-smoothstep(.0,.032,1.-local.y);
   float floorHit=1.-smoothstep(.01,.16,local.y);
   float vertical=.45+.43*smoothstep(.04,.92,local.y);
   float bounce=mix(vertical,.55+.32*local.y,sideWall);
   float cornice=stripAA(local.y-.933,.013,.007+pixel*.24);
   float tile=stripAA(abs(fract((at.x*.9+hit)*1.56)-.5),.029,.018+.53*pixel);
   float lightBox=stripAA(abs(fract((at.x+.42)*.595+r)-.5),.248,.036+.7*pixel)*
                  stripAA(abs(fract(hit*.494+.172*s)-.5),.054,.028+.57*pixel);
   float fixtures=top*lightBox*(1.-smoothstep(.064,.2,pixel));
   // A continuous bank of light stays on or off together. Furniture and blinds
   // modulate light transmission, never the switching time.
   float desk=(1.-smoothstep(.28,.36,local.y))*(1.-floorHit)*(1.-sideWall);
   float jamb=stripAA(fract(local.x*3.+.5)-.5,.027,.013+pixel*.33);
   float back=1.-smoothstep(.0,.015,abs(depth-hit));
   float bookcase=back*desk*(.16+.41*jamb);
   float dark=mix(.68,1.,bounce)-.23*floorHit-.26*cornice-.24*bookcase;
   dark=mix(dark,1.-.116*tile,top);
   vec2 atShade=(p-.147*tangent)/max(dims,vec2(.18));
   float verticalFold=.5+.5*sin((p.x-.147*tangent.x)*71.+s*18.);
   float cloth=.72+.26*verticalFold*(1.-smoothstep(.011,.051,pixel));
   float width=(.12+.24*s);
   float curtainPair=1.-smoothstep(width-.02,width+.019,min(atShade.x,1.-atShade.x));
   float drop=1.-r*.56;
   float roller=smoothstep(drop-.012,drop+.006,atShade.y);
   float slats=.78+.165*sin((p.y-.147*tangent.y)*113.+r*1.5)*(1.-smoothstep(.009,.032,pixel));
   float hasBlind=(lobby||curtain)?0.:1.;
   blind=hasBlind*(r>.58?roller*slats:(s>.455?curtainPair*cloth:0.));
   float reveal=1.-smoothstep(.0,.035,min(edgeDist.x,edgeDist.y));
   vec3 unlit=ambientRoom*vec3(.335,.314,.281)*(.16+.64*dark*dark)*(.53+.51*s);
   unlit+=ambientRoom*vec3(.477,.437,.375)*blind;
   unlit*=1.-.56*reveal;
   if(lobby)unlit*=.66;
   interior=mix(interior,.32*interior+unlit,close);
   shade=mix(1.,max(.385,.3+.71*dark-.19*blind-.156*reveal)+fixtures*.53,close);
   muted=mix(.0,.153*blind,close);
 }
 vec3 toward=reflect(-eye,n);
 vec3 incident=campusReflection(toward,dist);
 float bow=(st.x-.5)*(st.y-.5);
 vec2 drift=vec2(.0022*bow+(.00058*r-.00029),.0014*(st.y-.45)*sin(st.x*3.14)+.00061*(s-.49));
 float grime=.96+.06*tint-.07*(1.-smoothstep(.001,.126,edge));
 vec3 outside=mirrorWindow(incident,n,eye,drift,dist,(curtain?.14:.24)+.26*s);
 float fresnel=pow(1.-ndv,4.45);
 float coat=(curtain?.265:lobby?.205:.177)+r*.044;
 vec3 blueGray=mix(vec3(.819,.943,1.),vec3(.808,.995,.948),.49*tint);
 vec3 reflected=outside*blueGray*(coat+(.81-coat)*fresnel);
 vec3 room=interior*(1.-.49*fresnel)*(.75+.25*ao);
 // A subtle seal around the inside edge and a narrow solar highlight.
 float seal=mix(1.,.66,(1.-smoothstep(.0,.018,edge))*close);
 vec3 solar=sunCol*pow(sat(dot(toward,sunDir)),520.)*.58*shadow;
 return (room+reflected*(1.-muted)+solar)*(seal*grime)+roomLightColor*shade;
}
`
