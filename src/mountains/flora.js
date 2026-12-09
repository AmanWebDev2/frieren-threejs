import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {random} from '../world.js';
import {heightAt,gradeAt,trailX,noise,smooth} from './heightmap.js';
import {clock,sunVisibilityAt} from './terrain.js';

function blades(){
 const rng=random(662),v=[],c=[],indices=[],n=[];
 const base=new THREE.Color('#445f36'),tip=new THREE.Color('#cbd087');
 for(let b=0;b<17;b++){
  const a=rng()*6.283,r=Math.sqrt(rng())*.23,dx=Math.cos(a),dz=Math.sin(a);
  const height=.18+rng()*.44,width=.009+rng()*.013,bend=.065+rng()*.19,first=v.length/3;
  for(const [t,w] of [[0,1],[.60,.67],[1,0]]){
   const color=base.clone().lerp(tip,t);
   for(const side of [-1,1]){
    v.push(dx*(r+bend*t*t)+side*width*w*dz+.09*t*t,height*t,dz*(r+bend*t*t)-side*width*w*dx);
    c.push(color.r,color.g,color.b);n.push(0,1,0);
   }
  }
  indices.push(first,first+1,first+2,first+1,first+3,first+2,first+2,first+3,first+4);
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));geo.setIndex(indices);return geo;
}
function windMaterial(options,card=false){
 const mat=new THREE.MeshLambertMaterial({...options,side:THREE.DoubleSide});
 mat.onBeforeCompile=s=>{
  s.uniforms.t=clock;
  s.vertexShader='uniform float t;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float phase=dot(instanceMatrix[3].xz,vec2(.27,.17));
   transformed.x+=position.y*position.y*(.13*sin(t*1.8+phase)+.05*sin(t*2.9+phase*1.71));`);
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;');
 };
 if(card)mat.alphaToCoverage=true;
 return mat;
}
// Open alpine gentians show their blue throats from above and their
// trumpet-shaped corollas from ground level. The rosette and flower share a draw.
function gentianGeometry(){
 const v=[],c=[];
 function triangle(a,b,d,tint){
  v.push(...a,...b,...d);
  const color=new THREE.Color(tint);
  for(let j=0;j<3;j++)c.push(color.r,color.g,color.b);
 }
 const radial=(angle,radius,y)=>[Math.cos(angle)*radius,y,Math.sin(angle)*radius];
 for(let i=0;i<7;i++){
  const a=i*2.39996,r=.19+(i%3)*.027;
  const tip=radial(a,r,.10+(i%2)*.04),left=radial(a-.36,r*.46,.064),right=radial(a+.36,r*.46,.072);
  triangle([0,.027,0],left,tip,'#345a47');triangle([0,.027,0],tip,right,'#507754');
 }
 for(let i=0;i<5;i++){
  const a=i*2*Math.PI/5;
  const base=radial(a,.014,.10),left=radial(a-.58,.047,.205),right=radial(a+.58,.047,.205);
  const tip=radial(a,.095,.245),heart=[0,.173,0];
  triangle(base,left,right,'#4776ae');triangle(left,tip,right,'#8ec4f5');triangle(heart,right,left,'#579bd5');
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
 geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));geo.computeVertexNormals();
 return geo;
}
function rockyGeometry(){
 const geo=new THREE.IcosahedronGeometry(1,2),p=geo.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const surface=.88+.20*noise(x*2+6,z*3+y)+.10*noise(y*7,x*4);
  p.setXYZ(i,(x+.19*y)*surface,Math.max(-.74,y*surface-.13*x),z*surface);
 }
 geo.deleteAttribute('normal');
 const rounded=mergeVertices(geo);
 rounded.computeVertexNormals();geo.dispose();return rounded;
}
export function makeFlora(scene,maps){
 const card=new THREE.PlaneGeometry(1,1,2,2);card.translate(0,.5,0);
 for(let i=0;i<card.attributes.normal.count;i++)card.attributes.normal.setXYZ(i,0,.98,.16);
 const rockMat=new THREE.MeshLambertMaterial({map:maps.stone});
 rockMat.onBeforeCompile=s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',
   '#include <map_fragment>\n diffuseColor.rgb=mix(vec3(.45,.41,.32)*diffuse,diffuseColor.rgb,.72);');
 };
 const mask=document.createElement('canvas');mask.width=mask.height=64;
 const ctx=mask.getContext('2d'),glaze=ctx.createRadialGradient(32,32,2,32,32,31);
 glaze.addColorStop(0,'rgba(40,52,52,.64)');glaze.addColorStop(.55,'rgba(47,56,52,.38)');glaze.addColorStop(1,'rgba(55,63,56,0)');
 ctx.fillStyle=glaze;ctx.fillRect(0,0,64,64);
 const shadowTex=new THREE.CanvasTexture(mask);shadowTex.colorSpace=THREE.SRGBColorSpace;
 const shadowGeo=new THREE.PlaneGeometry(1,1);shadowGeo.rotateX(-Math.PI/2);
 const shadowMat=new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});

 const prototypes=[
  [blades(),windMaterial({vertexColors:true})],
  [card,windMaterial({map:maps.daisies,alphaTest:.40},true)],
  [card,windMaterial({map:maps.bluebells,alphaTest:.39},true)],
  [rockyGeometry(),rockMat],[shadowGeo,shadowMat],
  [card,windMaterial({map:maps.fern,alphaTest:.42},true)],
  [card,windMaterial({map:maps.wildflowers,alphaTest:.42},true)],
  [gentianGeometry(),windMaterial({vertexColors:true})]
 ];
 const cells=new Map(),S=28,dummy=new THREE.Object3D(),color=new THREE.Color();
 function cell(ix,iz){
  const rng=random((Math.imul(ix,92837111)^Math.imul(iz,689287499)^1172)>>>0);
  const points=prototypes.map(()=>[]), shades=prototypes.map(()=>[]);
  function place(type,x,y,z,w,h,d,angle,col,lean=0){
   dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(lean,angle,0,'YXZ');dummy.updateMatrix();
   const tint=col.clone();
   if(z>-176 && z<-75 && Math.abs(x)<54){
    const visibility=sunVisibilityAt(x,z,y+h*.30);
    tint.multiplyScalar(.43+.57*visibility);tint.b*=1.09-.09*visibility;
   }
   const canopy=1-smooth(.48,1.05,Math.hypot((x-74)/10,(z-6)/10));
   tint.r*=1-.48*canopy;tint.g*=1-.35*canopy;tint.b*=1-.13*canopy;
   points[type].push(dummy.matrix.clone());shades[type].push(tint);
  }
  for(let j=0;j<560;j++){
   const x=(ix+rng())*S,z=(iz+rng())*S;
   const trail=(z>-260&&z<195)?Math.abs(x-trailX(z)):Infinity;
   if(trail<1.02)continue;
   const g=gradeAt(x,z);if(g.slope>.94)continue;
   const patch=noise(x*.11+17,z*.11);
   if(rng()> (.25+.76*patch)*(1-smooth(.36,1.02,g.slope)))continue;
   const y=heightAt(x,z);if(y>385)continue;
   const h=(.42+.64*rng())*(.50+.7*patch)*smooth(.82,1.6,trail);
   color.setHSL(.203+patch*.045,.17,.69+patch*.20);
   place(0,x,y-.045,z,h*(1.3+rng()*.6),h,h*1.55,rng()*6.28,color);
  }
  for(let colony=0;colony<8;colony++){
   const cx=(ix+.12+rng()*.76)*S,cz=(iz+.12+rng()*.76)*S;
   const species=rng();
   const type=species<.11?6:species<.53?1:2;
   for(let j=0;j<22;j++){
    const a=rng()*6.28,r=Math.sqrt(rng())*(.9+2*rng()),x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;
    if((z>-260&&z<195&&Math.abs(x-trailX(z))<1.18)||gradeAt(x,z).slope>.61||heightAt(x,z)>340)continue;
    const h=.26+rng()*.40;place(type,x,heightAt(x,z)-.018,z,h*.75,h,1,rng()*3.14,color.setHSL(.22,.09,.82+rng()*.14),.08*rng());
   }
  }
  // Narrow drifts run along either side of the beaten track.
  if(iz*S<180 && iz*S>-240)for(let i=0;i<90;i++){
   const z=(iz+rng())*S,side=rng()>.45?1:-1;
   const x=trailX(z)+side*(1.5+rng()**1.4*5.8);
   if(x<ix*S||x>(ix+1)*S||noise(x*.37,z*.31)>.68||gradeAt(x,z).slope>.55)continue;
   const h=.27+rng()*.29,type=noise(x*.13,z*.23)>.43?1:2;
   place(type,x,heightAt(x,z)-.035,z,h*.71,h,.5,rng()*Math.PI,color.setHSL(.22,.08,.88),.13*rng());
  }
  // Taller tussocks line the two verges and catch light on the crest.
  if(iz*S<162 && (iz+1)*S>-215){
   for(let j=0;j<310;j++){
    const z=(iz+rng())*S,side=rng()<.5?-1:1;
    const x=trailX(z)+side*(1.35+8.2*rng()**1.55);
    if(x<ix*S || x>(ix+1)*S || gradeAt(x,z).slope>.74)continue;
    if(noise(x*.47,z*.37)<.42)continue;
    const h=.5+rng()*.84;
    color.setRGB(.74+ rng()*.16,.82,.62);
    place(0,x,heightAt(x,z)-.06,z,h*1.4,h,h*1.2,rng()*6.28,color);
   }
  }
  // Bent grasses and low flowers form a darker sill at the overlook.
  if(ix*S<90 && (ix+1)*S>66 && iz*S<20 && (iz+1)*S>-9){
   for(let j=0;j<530;j++){
    const x=69+rng()*16,z=-9+rng()*27;
    if(Math.floor(x/S)!==ix || Math.floor(z/S)!==iz || noise(x*.41,z*.32)<.38)continue;
    const h=.55+rng()*.74;
    place(0,x,heightAt(x,z)-.07,z,h*1.66,h,h*1.45,rng()*6.28,color.setRGB(.31,.46,.39));
    if(j%6===0)place(2,x,heightAt(x,z)-.025,z,h*.42,h*.75,.7,rng()*3.14,color.setRGB(.44,.65,.83));
   }
  }
  // Rooted fern groups sit in the shelter of the oak and in the cracks at
  // the foot of the limestone. Draw each species in one batch per terrain cell.
  const verge=random((Math.imul(ix,94541)^Math.imul(iz,12539)^771)>>>0);
  for(let i=0;i<120;i++){
   const x=(ix+verge())*S,z=(iz+verge())*S;
   const underOak=((x-77)/11)**2+((z-5)/14)**2<1;
   const fromTrail=x-trailX(z);
   const shelf=z>-165&&z<-100&&Math.abs(fromTrail)<6;
   if(!underOak&&!shelf)continue;
   if((shelf && Math.abs(fromTrail)<1.7) || gradeAt(x,z).slope>.75)continue;
   const count=3+Math.floor(verge()*5),shade=underOak?.60:.92;
   for(let j=0;j<count;j++){
    const px=x+(verge()-.5)*1.4,pz=z+(verge()-.5)*1.4;
    if(gradeAt(px,pz).slope>.83 || (shelf&&Math.abs(px-trailX(pz))<1.65))continue;
    const h=(underOak?.43:.26)+verge()*.40;
    const species=underOak?(verge()<.47?7:5):(verge()>.25?5:6);
    if(species===7){
     const size=1.05+verge()*.95;
     place(7,px,heightAt(px,pz)-.02,pz,size,size*(.82+.3*verge()),size,verge()*6.28,color.setRGB(.91,1,1.14));
     continue;
    }
    place(species,px,heightAt(px,pz)-.045,pz,h*1.45,h,1,verge()*Math.PI,
     color.setRGB(shade*.87,shade,shade*(underOak?1.16:.78)),(verge()-.5)*.22);
   }
  }
  function rockShadow(x,z,h,w,d,spin){
   const y=heightAt(x,z);
   if(h>.12){
    const g=gradeAt(x,z),normal=new THREE.Vector3(-g.dx,1,-g.dz).normalize();
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),normal);
    dummy.rotateY(spin);dummy.scale.set(w*2.65,1,d*2.8);
    dummy.position.set(x+.09*h,y+.043+.09*h*g.dx,z);dummy.updateMatrix();
    points[4].push(dummy.matrix.clone());shades[4].push(new THREE.Color(1,1,1));
   }
  }
  // Small groups of weathered stones interrupt the lip of the trail.
  for(const [z,offset,size] of [[19,-2.4,.58],[17.7,-3.3,.27],[18.1,-2.8,.16],[7.8,2.9,.66],[6.3,3.2,.24],[-116,-2.75,.58],[-117,-3.25,.27],[-133,2.35,.82],[-132,1.94,.24]]){
   const x=trailX(z)+offset;
   if(Math.floor(x/S)!==ix || Math.floor(z/S)!==iz)continue;
   place(3,x,heightAt(x,z)-size*.19,z,size*1.4,size*.86,size*1.32,z*.74,color.setRGB(.99,.94,.76),.15);
   rockShadow(x,z,size,size*1.4,size*1.32,z*.74);
  }
  for(let j=0;j<20;j++){
   const x=(ix+rng())*S,z=(iz+rng())*S,trail=Math.abs(x-trailX(z));
   let h=.06+rng()**4*1.1;
   if(trail<1.3&&z>-260&&z<195)h*=.10;
   if(gradeAt(x,z).slope>.85)continue;
   color.setHSL(.19+rng()*.035,.07,.7+rng()*.26);
   const y=heightAt(x,z),w=h*(1.3+rng()),d=h*(.79+rng()),spin=rng()*6.28;
   place(3,x,y-h*.19,z,w,h*.68,d,spin,color,rng()*.24);
   rockShadow(x,z,h,w,d,spin);
  }
  const group=new THREE.Group();
  points.forEach((list,t)=>{
   if(!list.length)return;
   const [geo,mat]=prototypes[t],m=new THREE.InstancedMesh(geo,mat,list.length);
   list.forEach((matrix,i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,shades[t][i]);});
   m.receiveShadow=true;m.castShadow=t===3;m.computeBoundingSphere();group.add(m);
  });
  scene.add(group);return group;
 }
 let last='';
 return {update(x,z){
  const cx=Math.floor(x/S),cz=Math.floor(z/S),pos=cx+','+cz;if(last===pos)return;last=pos;
  const keep=new Set();
  for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
   const a=cx+i,b=cz+j,k=a+','+b;keep.add(k);
   if(!cells.has(k))cells.set(k,cell(a,b));
  }
  for(const [k,group] of cells)if(!keep.has(k)){
   scene.remove(group);for(const mesh of group.children)mesh.dispose();cells.delete(k);
  }
 }};
}
