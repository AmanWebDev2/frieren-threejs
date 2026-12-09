import * as THREE from 'three';
import {EXTENT,heightAt,gradeAt} from './heightmap.js';

const SIDE=32;
export const sunVector=new THREE.Vector3(.72,.66,.28).normalize();
export const clock={value:0};
const vertex=`
varying vec3 P,N;varying float occlusion;
attribute float skylight;
void main(){
 P=position;N=normal;occlusion=skylight;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragment=`
varying vec3 P,N;varying float occlusion;
uniform sampler2D meadow,stone,soil,talus,cliffPaint,limestone,foothill;
uniform vec3 sun;uniform float time;
float hash(vec2 p){return fract(sin(dot(p,vec2(32.13,115.71)))*43758.54);}
float wash(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float trail(float z){return 11.*sin(z*.018)+.095*z+4.6*sin(z*.055+.4)+2.2*sin(z*.092-.8);}
vec3 triplanar(vec3 p,vec3 n){
 vec3 w=pow(abs(n),vec3(3.));w/=max(dot(w,vec3(1.)),.0001);
 return texture2D(stone,p.zy).rgb*w.x+texture2D(stone,p.xz).rgb*w.y+texture2D(stone,p.xy).rgb*w.z;
}
void main(){
 vec3 n=normalize(N);float dist=length(P-cameraPosition);
 float patches=wash(P.xz*.023)*.67+wash(P.xz*.084+21.)*.33;
 float strata=wash(vec2(P.x*.017+P.z*.023,P.y*.082+3.*wash(P.xz*.006)));
 vec3 green=texture2D(meadow,P.xz*.125).rgb;
 green=mix(green,texture2D(meadow,mat2(.6,-.8,.8,.6)*P.xz*.031).rgb,.47);
 green*=mix(vec3(.79,1.06,.83),vec3(1.12,1.14,.86),smoothstep(.31,.71,patches));
 vec3 warp=vec3(wash(P.xz*.027),wash(P.zy*.024),wash(P.xy*.020));
 vec3 closeRock=triplanar(P*.031+warp*.20,n);
 float fold=wash(vec2(P.x*.013+P.y*.007,P.z*.011+P.y*.005));
 float gully=wash(vec2(P.x*.034+P.z*.012+fold*3.,P.y*.004+P.z*.007));
 // Large vertical walls use their true side planes; the cap uses the XZ plane.
 // Offset a second scale to break repetition without bending the strata.
 vec3 weight=pow(abs(n),vec3(5.));weight/=max(dot(weight,vec3(1.)),.0001);
 vec3 macroP=P*.0038;
 vec3 macroX=texture2D(cliffPaint,vec2(macroP.z+.14*macroP.y,macroP.y)+vec2(.31,.07)).rgb;
 vec3 macroZ=texture2D(cliffPaint,vec2(macroP.x-.18*macroP.y,macroP.y)+vec2(.04,.61)).rgb;
 vec3 macroTop=texture2D(cliffPaint,mat2(.8,-.6,.6,.8)*macroP.xz+vec2(.71,.28)).rgb;
 vec3 wall=macroX*weight.x+macroZ*weight.z+macroTop*weight.y;
 vec3 distantRock=mix(wall,triplanar(P*.017+vec3(.24,.18,.73),n),.27);
 float cleft=smoothstep(.25,.7,fold*.43+gully*.57);
 distantRock*=mix(vec3(.55,.66,.77),vec3(1.12,1.10,1.04),cleft);
 vec3 rock=mix(closeRock,distantRock,smoothstep(30.,135.,dist))*(.95+.12*strata);
 vec3 remoteGrass=mix(vec3(.19,.205,.095),vec3(.46,.46,.19),smoothstep(.18,.81,patches));
 green=mix(green,remoteGrass,smoothstep(45.,230.,dist)*.84);
 float cliff=smoothstep(.21,.55,1.-n.y+(patches-.48)*.36);
 float high=smoothstep(215.,390.,P.y+70.*(gully-.45));
 vec3 loose=mix(texture2D(talus,P.xz*.073+warp.xy*.15).rgb,distantRock*vec3(.98,1.03,.86),smoothstep(40.,180.,dist));
 vec3 c=mix(green,loose,max(high*.66,cliff*.48));
 c=mix(c,rock,max(cliff,high*.95));
 float shoulder=1.-smoothstep(.58,1.3,length((P.xz-vec2(-380.,-515.))/vec2(475.,425.)));
 float limestoneFace=smoothstep(.38,.59,.36*(1.-n.y)+.34*gully+.30*fold+.17*smoothstep(190.,335.,P.y));
 vec3 paleFace=mix(vec3(.39,.41,.35),vec3(.84,.79,.65),smoothstep(.26,.74,dot(wall,vec3(.30,.52,.18))+.24*cleft));
 c=mix(c,paleFace,shoulder*limestoneFace*.27);
 float dryGrass=smoothstep(.20,.79,patches);
 float valleyWall=smoothstep(200.,650.,P.x);
 float lowerSpur=valleyWall*(1.-smoothstep(70.,320.,P.y))*smoothstep(.49,.82,n.y+.16*(patches-.5));
 c=mix(c,mix(vec3(.27,.38,.11),vec3(.54,.56,.21),dryGrass),lowerSpur*.69);
 float snow=smoothstep(455.,570.,P.y+80.*gully+27.*n.z)*smoothstep(.56,.91,n.y-(1.-gully)*.22);
 float snowChute=smoothstep(310.,480.,P.y+62.*gully+34.*n.z)*smoothstep(.20,.65,n.y+.17*n.z+.36*(gully-.45));
 snow=max(snow,valleyWall*snowChute);
 c=mix(c,mix(vec3(.62,.73,.81),vec3(.96,.94,.86),cleft),snow*.94);
 c=mix(c, mix(vec3(.29,.34,.11),vec3(.49,.51,.20),dryGrass),.40*(1.-max(cliff,high)));
 // Broken limestone windows mark the tilted bedding planes on the open ridge.
 float bedding=P.y*.056+P.x*.017+P.z*.008+.94*gully;
 float ledge=smoothstep(.51,.73,fract(bedding))*smoothstep(.10,.39,1.-n.y+.15*gully);
 c=mix(c,rock*vec3(1.27,1.16,.94),ledge*.57);
 // Weathered chalk catches the light in broken planes, with olive turf
 // between the exposures. Use painted strata as a mask to avoid round spots.
 float rockMark=dot(wall,vec3(.28,.52,.20));
 float scrape=smoothstep(.36,.53,rockMark+.13*gully+.22*(1.-n.y));
 vec3 chalk=mix(vec3(.23,.245,.205),vec3(.76,.72,.58),smoothstep(.17,.55,rockMark));
 c=mix(c,chalk,shoulder*scrape*.74);
 float track=abs(P.x-trail(P.z));float fray=.72*(wash(P.xz*.95)-.5)+.13*(wash(P.xz*3.3)-.5);
 float pass=smoothstep(-176.,-150.,P.z)*(1.-smoothstep(-100.,-75.,P.z));
 float edge=1.-smoothstep(.76,1.64,track+fray-pass*.48);
 edge*=smoothstep(-305.,-205.,P.z)*(1.-smoothstep(175.,230.,P.z));
 float pasture=smoothstep(150.,340.,P.x)*(1.-smoothstep(25.,140.,P.y));
 c=mix(c,mix(vec3(.27,.38,.12),vec3(.56,.58,.18),dryGrass),pasture*(1.-cliff)*.64);
 if(edge>.001){
 vec3 dirt=texture2D(soil,P.xz*.29).rgb*mix(.86,1.07,patches);
 float chips=wash(vec2(P.x*.73+P.z*.37,P.z*1.48))*.68+wash(P.xz*2.8)*.32;
 dirt=mix(dirt*vec3(1.36,1.19,1.),mix(vec3(.55,.34,.15),vec3(.97,.77,.46),smoothstep(.38,.66,chips)),.44);
 vec3 flagstone=texture2D(limestone,mat2(.91,-.42,.42,.91)*P.xz*vec2(.21,.28)).rgb;
 float slabs=smoothstep(.39,.74,chips+.09*wash(P.xz*.61));
 dirt=mix(dirt,mix(dirt,flagstone*vec3(1.08,1.14,1.19),slabs),pass*.86);
 float pathLight=smoothstep(.32,.60,chips+.16*strata);
 dirt=mix(dirt,mix(vec3(.47,.28,.14),vec3(.88,.66,.38),pathLight),.22);
 c=mix(c,dirt,edge);
 }
 float cut=smoothstep(-176.,-150.,P.z)*(1.-smoothstep(-100.,-75.,P.z))*(1.-smoothstep(15.,28.,track));
 if(cut>.001){
 float bed=P.y*1.25+P.z*.19+P.x*.12+.48*wash(P.zy*.66)+.40*wash(P.xz*.22);
 float seam=smoothstep(.62,.82,fract(bed))*(.35+.65*wash(P.zy*.50));
 float stroke=wash(P.zy*vec2(.31,.94))*.63+wash(P.xy*1.3)*.37;
 vec3 ochre=mix(vec3(.36,.22,.17),vec3(.88,.65,.43),smoothstep(.27,.74,stroke));
 ochre=mix(ochre,vec3(.28,.19,.21),seam*.17*stroke);
 vec2 bedsUV=vec2(P.z*.057+P.x*.041,P.y*.083+P.z*.003);
 vec3 wallDetail=texture2D(limestone,bedsUV).rgb;
 ochre=mix(ochre,wallDetail*vec3(1.01,1.02,1.13),.93);
 c=mix(c,ochre,cut*smoothstep(.06,.45,1.-n.y));
 // Cool cast shadows interleave sunlit patches along the high-pass bench.
 float shelfShade=smoothstep(.53,.68,wash(P.xz*.071+vec2(4.,17.))*.78+wash(P.xz*.46)*.22);
 c*=mix(vec3(1.),vec3(.48,.46,.62),cut*shelfShade*.42);
 }
 float treeShade=1.-smoothstep(.49,1.,length((P.xz-vec2(73.,7.))/vec2(9.,8.))+.17*(wash(P.xz*1.1)-.5));
 c*=mix(vec3(1.),vec3(.22,.32,.48),treeShade*.95);
 float clouds=smoothstep(.38,.65,wash(P.xz*.0029+vec2(time*.0023,6.))* .7+wash(P.xz*.007-time*.0012)*.3);
 float lit=dot(n,sun);
 float light=smoothstep(-.03,.83,lit);
 // At landscape scale the illustration groups the slope into broad light
 // shapes. Broken accents within each shape preserve the direction of the ridge.
 float valley=smoothstep(155.,500.,P.x);
 if(valley>.001){
   float treeLine=274.+65.*fold+29.*gully;
   float growing=1.-smoothstep(treeLine-55.,treeLine+45.,P.y);
   float forest=valley*growing*smoothstep(.22,.62,n.y)*smoothstep(36.,210.,dist);
   vec2 slopeUV=vec2(P.z+.34*P.x,.70*P.y+.66*P.x-.12*P.z)/236.;
   vec2 faceUV=vec2(abs(n.z)>abs(n.x)?P.x:P.z,P.y)/208.;
   vec3 painted=mix(texture2D(foothill,slopeUV).rgb,texture2D(foothill,faceUV+vec2(.29,.53)).rgb,
     smoothstep(.18,.75,1.-n.y)*.60);
   vec3 grassland=mix(vec3(.28,.39,.11),vec3(.62,.64,.24),dryGrass);
   float clearings=smoothstep(.40,.75,fold+.18*gully);
   c=mix(c,mix(painted,grassland,.15+.31*clearings),forest*.94);
   float cap=valley*smoothstep(273.,430.,P.y+24.*gully)*smoothstep(.18,.64,n.y+.21*n.z);
   c=mix(c,mix(vec3(.60,.74,.83),vec3(.98,.97,.89),smoothstep(.19,.53,lit+.22*cleft)),cap*.92);
 }
 c*=mix(vec3(.38,.46,.62),vec3(1.24,1.21,1.01),light);
 c*=mix(vec3(.36,.40,.56),vec3(1.),occlusion);
 float lee=smoothstep(.22,.64,n.x+.25*(1.-n.y))*smoothstep(.10,.46,1.-n.y);
 c*=mix(vec3(1.),vec3(.42,.49,.61),shoulder*lee);
 // Skylight lifts the distant valley. The near tree remains a dark frame.
 c+=valley*vec3(.019,.035,.029)*smoothstep(160.,800.,dist);
 c*=mix(vec3(.82,.87,.95),vec3(1.06,1.04,.99),clouds);
 // The river follows the surveyed channel. Painting on the terrain keeps its
 // banks continuous through tile LOD changes and avoids coplanar water geometry.
 float channel=-105.+125.*sin(P.x*.0065+.9)+35.*sin(P.x*.016-.7);
 float riverWidth=19.+9.*sin(P.x*.006+1.)+3.*wash(P.xz*.037);
 float bank=abs(P.z-channel);
 float reach=smoothstep(180.,290.,P.x)*(1.-smoothstep(1540.,1720.,P.x));
 float riverbed=(1.-smoothstep(-97.,-82.,P.y))*reach;
 float water=(1.-smoothstep(riverWidth-1.,riverWidth+1.2,bank))*riverbed;
 float shallows=smoothstep(riverWidth*.47,riverWidth+.6,bank);
 float gravel=1.-smoothstep(.4,4.3,abs(bank-riverWidth-1.));
 c=mix(c,vec3(.54,.55,.34),gravel*riverbed*.76);
 vec3 current=mix(vec3(.055,.37,.53),vec3(.18,.59,.60),shallows);
 float glint=wash(vec2(P.x*.099-time*.028,(P.z-channel*.46)*.58));
 current=mix(current,vec3(.69,.84,.79),smoothstep(.69,.82,glint)*.73);
 c=mix(c,current,water);
 float mist=1.-exp(-dist*mix(.00055,.00029+.00035*smoothstep(600.,1950.,dist),valley));vec3 air=mix(vec3(.17,.37,.59),vec3(.58,.75,.84),smoothstep(450.,2700.,dist));
 c=mix(c,air,mist);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;

const passSamples=[1.5,3,5,8,12,19,32,85,250], mountainSamples=[26,85,250];

export function sunVisibilityAt(x,z,y){
 const probes=z>-176 && z<-75 && Math.abs(x)<54?passSamples:mountainSamples;
 let horizon=0;
 for(const d of probes){
  const height=heightAt(x+d*sunVector.x,z+d*sunVector.z);
  horizon=Math.max(horizon,(height-y)/d-sunVector.y);
 }
 return 1-Math.min(.86,horizon*3.3);
}

function tileGeometry(x,z,width){
 const verts=[],normals=[],ao=[],indices=[],row=SIDE+1,spacing=width/SIDE;
 function point(px,pz,drop=0){
   const h=heightAt(px,pz),g=gradeAt(px,pz,Math.max(.7,spacing*.33)),l=Math.hypot(g.dx,1,g.dz);
   verts.push(px,h-drop,pz);normals.push(-g.dx/l,1/l,-g.dz/l);
   ao.push(sunVisibilityAt(px,pz,h));
 }
 for(let j=0;j<=SIDE;j++)for(let i=0;i<=SIDE;i++){
   point(x+i*spacing,z+j*spacing);
   if(i<SIDE&&j<SIDE){const k=j*row+i;indices.push(k,k+row,k+1,k+1,k+row,k+row+1);}
 }
 // Skirts cover the difference between adjacent tessellation levels.
 for(const edge of [Array.from({length:row},(_,i)=>i),Array.from({length:row},(_,i)=>i*row+SIDE),
   Array.from({length:row},(_,i)=>SIDE*row+SIDE-i),Array.from({length:row},(_,i)=>(SIDE-i)*row)]){
   const first=verts.length/3;
   for(let i=0;i<row;i++){
     const v=edge[i]*3;point(verts[v],verts[v+2],spacing*.95+1);
     if(i<SIDE)indices.push(edge[i],edge[i+1],first+i,first+i,edge[i+1],first+i+1);
   }
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
 geo.setAttribute('skylight',new THREE.Float32BufferAttribute(ao,1));geo.setIndex(indices);geo.computeBoundingSphere();return geo;
}

export function makeTerrain(scene,maps){
 const material=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{
  meadow:{value:maps.meadow},stone:{value:maps.stone},soil:{value:maps.soil},talus:{value:maps.talus},cliffPaint:{value:maps.cliff},limestone:{value:maps.limestone},foothill:{value:maps.foothill},sun:{value:sunVector},time:clock}});
 const cache=new Map();let epoch=0,lastX=Infinity,lastZ=Infinity;
 function update(x,z){
  if(Math.hypot(x-lastX,z-lastZ)<10)return;
  lastX=x;lastZ=z;epoch++;
  function visit(tx,tz,w){
   const d=Math.hypot(x-tx-w/2,z-tz-w/2);
   if((w>48||((w>6 && Math.abs(tz+w/2+126)<75+w/2 && Math.abs(tx+w/2)<58+w/2)))&&d<w*1.66){
    const h=w/2;visit(tx,tz,h);visit(tx+h,tz,h);visit(tx,tz+h,h);visit(tx+h,tz+h,h);return;
   }
   const key=tx+','+tz+','+w;let tile=cache.get(key);
   if(!tile){const mesh=new THREE.Mesh(tileGeometry(tx,tz,w),material);scene.add(mesh);tile={mesh,seen:0};cache.set(key,tile);}
   tile.seen=epoch;tile.mesh.visible=true;
  }
  visit(-EXTENT,-EXTENT,EXTENT*2);
  for(const [key,tile] of cache){
   tile.mesh.visible=tile.seen===epoch;
   if(!tile.mesh.visible&&epoch-tile.seen>3){scene.remove(tile.mesh);tile.mesh.geometry.dispose();cache.delete(key);}
  }
 }
 return {update};
}
