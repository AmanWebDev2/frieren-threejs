import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Batch} from '../forest/materials.js';
import {clock} from './terrain.js';
import {random} from '../world.js';
import {heightAt,gradeAt,noise,riverZ} from './heightmap.js';

// One wind-shaped tree shelters the overlook. Its trunk and boughs have volume
// from every direction, with overlapping painted sprigs at the branch tips.
export function makeOverlook(scene,maps){
 const rng=random(18421);
 const x=79,z=9.9,y=heightAt(x,z);
 const limbs=[],leaves=new Batch(new THREE.PlaneGeometry(1,1),
  new THREE.MeshLambertMaterial({map:maps.oak,alphaTest:.45,side:THREE.DoubleSide}));
 leaves.material.onBeforeCompile=shader=>{
  shader.uniforms.wind=clock;
  shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float phase=dot(instanceMatrix[3].xz,vec2(.45,.27));
   transformed.x+=uv.y*.013*sin(wind*1.06+phase);
   transformed.y+=uv.y*.006*sin(wind*1.67+phase*.8);`);
 };
 const point=(dx,dy,dz)=>new THREE.Vector3(x+dx,y+dy,z+dz);
 function bough(offsets,radii){
  const curve=new THREE.CatmullRomCurve3(offsets.map(o=>point(...o)));
  const steps=offsets.length*4,frames=curve.computeFrenetFrames(steps,false);
  const p=[],uv=[],index=[],sides=10;
  for(let j=0;j<=steps;j++){
   const t=j/steps,center=curve.getPointAt(t),u=t*(radii.length-1),i=Math.min(radii.length-2,Math.floor(u));
   const radius=THREE.MathUtils.lerp(radii[i],radii[i+1],u-i);
   for(let k=0;k<=sides;k++){
    const a=k*2*Math.PI/sides,r=radius*(1+.075*Math.sin(3*a+t));
    const v=center.clone().addScaledVector(frames.normals[j],r*Math.cos(a)).addScaledVector(frames.binormals[j],r*Math.sin(a));
    p.push(v.x,v.y,v.z);uv.push(k/sides*2,t*3);
    if(j && k<sides){const q=j*(sides+1)+k;index.push(q-sides-1,q-sides,q,q-sides,q+1,q);}
   }
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();limbs.push(g);
 }
 bough([[0,-1,0],[-.25,.9,-.2],[.35,3.8,-.65],[.03,6.3,-1.7],[.55,8,-3.4]],[1.03,.68,.54,.34,.08]);
 // Taper exposed roots into the actual surface at the edge of the overlook.
 for(const [dx,dz] of [[-2.8,-.65],[-1.5,1.6],[.55,-2.5],[1.65,.9]]){
  const rootHeight=(u)=>heightAt(x+dx*u,z+dz*u)-y;
  bough([[0,.80,0],[dx*.28,rootHeight(.28)+.21,dz*.28],[dx*.72,rootHeight(.72)+.06,dz*.72],[dx,rootHeight(1)-.07,dz]],
   [.41,.29,.13,.025]);
 }
 for(let k=0;k<12;k++){
  const a=k*2.39996,reach=2.2+rng()*2.5,dx=reach*Math.cos(a),dz=reach*Math.sin(a)-2.7,tip=6.8+rng()*2;
  bough([[.24,2.7+rng()*1.7,-.5],[dx*.25,5.1+rng(),dz*.27-.4],[dx*.8,tip-.65,dz*.72],[dx,tip,dz]],[.32,.27,.13,.025]);
  for(let j=0;j<8;j++){
   const w=2.0+rng()*1.9;
   leaves.add([x+dx+(rng()-.5)*2.3,y+tip+(rng()-.5)*1.3,z+dz+(rng()-.5)*2.3],[w,w*.74,1],[rng()*.32,Math.PI*rng(),(rng()-.5)*.65],new THREE.Color().setHSL(.27,.23,.34+rng()*.18));
  }
 }
 const bark=new THREE.MeshLambertMaterial({map:maps.bark,color:'#a3977f',side:THREE.DoubleSide});
 scene.add(new THREE.Mesh(mergeGeometries(limbs),bark));limbs.forEach(g=>g.dispose());leaves.finish(scene);

 // Low groves give scale to the river terraces. Crossed cards conserve their
 // silhouettes when the viewer approaches the valley floor from another side.
 const thickets=new Batch(new THREE.PlaneGeometry(1,1),new THREE.MeshLambertMaterial({map:maps.oak,alphaTest:.45,side:THREE.DoubleSide}));
 for(let i=0;i<5800;i++){
  const px=170+rng()*1550,pz=-470+rng()*830,bank=Math.abs(pz-riverZ(px));
  if(bank<32||gradeAt(px,pz,4).slope>.42||noise(px*.015,pz*.018)<.57)continue;
  const h=3.3+rng()**1.6*7.7,py=heightAt(px,pz),angle=rng()*Math.PI;
  const color=new THREE.Color().setHSL(.23+rng()*.05,.21,.52+rng()*.22);
  for(const spin of [angle,angle+Math.PI*.5])
   thickets.add([px,py+h*.32,pz],[h*1.55,h,1],[0,spin,0],color);
 }
 thickets.finish(scene);
}
