import * as THREE from 'three';
import {random} from '../world.js';

const paints = new Map();
export async function loadPaints(){
  const loader=new THREE.TextureLoader();
  await Promise.all(['bark','timber','plaster','stone'].map(async name=>{
    const tex=await loader.loadAsync('/paint/'+name+'.webp');
    tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
    tex.wrapS=tex.wrapT=THREE.MirroredRepeatWrapping;
    if(name==='bark')tex.repeat.set(1.7,2.2);
    paints.set(name,tex);
  }));
}

export function brushMaterial(kind,tint='#ffffff'){
  return new THREE.MeshLambertMaterial({map:paints.get(kind==='slate'?'stone':kind),color:tint});
}

export function windowGlass(){
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=192;
  const c=canvas.getContext('2d'),rng=random(481);
  const sky=c.createLinearGradient(0,0,0,192);
  sky.addColorStop(0,'#526567');sky.addColorStop(.45,'#92aaa0');sky.addColorStop(1,'#46574b');
  c.fillStyle=sky;c.fillRect(0,0,128,192);
  // Paint leaf reflections that cross several small, slightly uneven panes.
  for(let i=0;i<155;i++){
    const x=rng()*128,y=40+x*.43+rng()**1.25*115,r=1+rng()*8;
    c.fillStyle=i%3?'#334c4945':'#adbd9b49';
    c.beginPath();c.ellipse(x,y,r,r*.64,-.63,0,Math.PI*2);c.fill();
  }
  c.fillStyle='#e2dac25c';c.beginPath();c.moveTo(0,5);c.lineTo(32,3);c.quadraticCurveTo(25,60,9,99);c.lineTo(0,136);c.fill();
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  return new THREE.MeshLambertMaterial({map:tex});
}
