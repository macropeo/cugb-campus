// Close cut lawns. The fragment shader and the near blades evaluate the same palette,
// world-space grain and annual colour shifts. A dry tip never turns the whole lawn yellow.
export const lawnTone=/* glsl */`
vec3 lawnColor(sampler2D grassTex,vec2 xy,float timeOfYear,float mip){
 vec2 other=mat2(.78382,.62099,-.62099,.78382)*xy;
 float broad=textureLod(grassTex,other*.055,clamp(mip+1.,2.35,6.)).g;
 float speck=textureLod(grassTex,xy*.46,mip).g;
 float grain=textureLod(grassTex,other*1.23,mip+.38).r;
 vec3 low=vec3(.045,.099,.022),high=vec3(.189,.327,.078);
 if(timeOfYear<.5){low=vec3(.069,.135,.041);high=vec3(.259,.361,.1);}
 if(timeOfYear>1.5){low=vec3(.092,.116,.04);high=vec3(.332,.276,.094);}
 if(timeOfYear>2.5){low=vec3(.146,.111,.057);high=vec3(.39,.302,.153);}
 float coverVariation=clamp((broad-.37)*3.1+(speck-.37)*.87+(grain-.251)*.6+.37,.049,.938);
 vec3 summer=mix(low,high,coverVariation);
 float fleck=clamp((grain-.251)*.98+(speck-.37)*.97+.978,.65,1.34);
 return summer*fleck;
}
`
