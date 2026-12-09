import * as THREE from 'three';
import { random, noise2 } from '../world.js';

export const windTime={value:0};
const textures=new Map();

export function paintedTexture(kind){
  if(textures.has(kind))return textures.get(kind);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
  const c=canvas.getContext('2d'),r=random(kind==='plaster'?38:kind==='wood'?74:132);
  c.fillStyle=kind==='plaster'?'#e4dec8':kind==='wood'?'#a29372':'#828575';c.fillRect(0,0,1024,1024);
  if(kind==='plaster'){
    for(let i=0;i<4300;i++){
      const x=r()*1024,y=r()*1024,w=10+r()*75,h=3+r()*22;
      c.fillStyle=r()>.5?'#f7f2dc10':'#897d7020';c.fillRect(x,y,w,h);
    }
    for(let i=0;i<230;i++){
      const x=r()*1024,y=r()*1024;
      c.fillStyle='#968a7c28';c.fillRect(x,y,12+r()*38,4+r()*7);
      c.fillStyle='#eee9d710';c.fillRect(x+3,y+7,35,2);
    }
  }else{
    for(let i=0;i<(kind==='bark'?1000:2500);i++){
      const x=r()*1024,y=r()*1024;
      c.strokeStyle=r()>.5?'#383b2f30':'#dbd6a124';c.lineWidth=.5+r()*3;
      c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+12,y+40,x-8,y+90,x+r()*14-7,y+60+r()*350);c.stroke();
    }
    if(kind==='bark')for(let i=0;i<650;i++){
      const x=r()*1024,y=r()*1024,rad=3+r()*29,g=c.createRadialGradient(x,y,0,x,y,rad);
      g.addColorStop(0,r()>.6?'#bfd58a88':'#45643788');g.addColorStop(1,'#5e785000');c.fillStyle=g;c.fillRect(x-rad,y-rad,rad*2,rad*2);
    }
  }
  for(let i=0;i<60000;i++){const v=r()>.5?230:40;c.fillStyle=`rgba(${v},${v},${v},${r()*.035})`;c.fillRect(r()*1024,r()*1024,1,1);}
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=8;textures.set(kind,texture);return texture;
}

export function material(color,{map=null,foliage=false,bark=false,roughness=.9,metalness=0}={}){
  const mat=new THREE.MeshStandardMaterial({color,roughness,metalness,map,side:foliage?THREE.DoubleSide:THREE.FrontSide});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uWindTime=windTime;
    shader.vertexShader=`uniform float uWindTime;varying vec3 vPaintWorld;\n`+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      ${foliage?`vec3 anchor=vec3(0.);
      #ifdef USE_INSTANCING
      anchor=instanceMatrix[3].xyz;
      #endif
      float flutter=sin(uWindTime*1.45+anchor.x*.47+anchor.z*.31);
      transformed.y+=flutter*position.z*.045;
      transformed.x+=sin(uWindTime*.7+anchor.z*.2)*position.z*.035;`:''}`);
    shader.vertexShader=shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
      vec4 paintP=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      paintP=instanceMatrix*paintP;
      #endif
      vPaintWorld=(modelMatrix*paintP).xyz;`);
    shader.fragmentShader=`varying vec3 vPaintWorld;
      float phash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float pnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(phash(i),phash(i+vec3(1,0,0)),f.x),mix(phash(i+vec3(0,1,0)),phash(i+vec3(1,1,0)),f.x),f.y),mix(mix(phash(i+vec3(0,0,1)),phash(i+vec3(1,0,1)),f.x),mix(phash(i+vec3(0,1,1)),phash(i+vec3(1,1,1)),f.x),f.y),f.z);}
      `+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float pigment=pnoise(vPaintWorld*4.)*.55+pnoise(vPaintWorld*19.)*.2;
      diffuseColor.rgb*=.89+pigment*.24;
      ${bark?`float moss=pnoise(vPaintWorld*1.6+4.)*.65+pnoise(vPaintWorld*.4)*.35;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.65,.83,.48),smoothstep(.48,.75,moss)*.68);`:''}`);
    if(foliage)shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*.13;`);
  };
  mat.customProgramCacheKey=()=>`forest-paint-${foliage}-${bark}`;
  return mat;
}

export class Batch{
  constructor(geometry,mat,{cast=true,receive=true}={}){this.geometry=geometry;this.material=mat;this.items=[];this.cast=cast;this.receive=receive;this.dummy=new THREE.Object3D();}
  add(position,scale=[1,1,1],rotation=[0,0,0],color=null){
    this.dummy.position.set(...position);this.dummy.scale.set(...scale);this.dummy.rotation.set(...rotation);this.dummy.updateMatrix();
    this.items.push({matrix:this.dummy.matrix.clone(),color:color?new THREE.Color(color):new THREE.Color('#f6f6e9')});
  }
  addMatrix(matrix,color){this.items.push({matrix:matrix.clone(),color:new THREE.Color(color)});}
  finish(parent){
    const mesh=new THREE.InstancedMesh(this.geometry,this.material,this.items.length);
    this.items.forEach((v,i)=>{mesh.setMatrixAt(i,v.matrix);mesh.setColorAt(i,v.color);});
    mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.castShadow=this.cast;mesh.receiveShadow=this.receive;mesh.computeBoundingSphere();parent.add(mesh);this.items=[];return mesh;
  }
}

export function leafGeometry(){
  const geo=new THREE.BufferGeometry();
  const p=[0,0,0, -.22,.06,.24, -.27,.07,.55, -.14,.035,.83, 0,0,1, .14,.035,.83, .27,.07,.55, .22,.06,.24, 0,.12,.46];
  const ind=[];for(let i=0;i<8;i++)ind.push(8,i,(i+1)%8);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setIndex(ind);geo.computeVertexNormals();return geo;
}

export function groundHeight(x,z){
  const clearing=THREE.MathUtils.smoothstep(Math.max(Math.abs(x)-5.6,Math.abs(z)-8),0,8);
  const roll=(noise2(x*.085+10,z*.075)-.47)*1.15;
  const bank=4.7*Math.exp(-((x-16)**2/95+(z-1)**2/143))+
             1.4*Math.exp(-((x+15)**2/58+(z-19)**2/64));
  return -.045+clearing*(roll+bank)+Math.max(0,x-16)*.105+Math.max(0,-z-16)*.068;
}
