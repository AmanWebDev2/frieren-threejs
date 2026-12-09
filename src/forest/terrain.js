import * as THREE from 'three';
import { noise2,random } from '../world.js';
import { groundHeight } from './materials.js';

const smooth=THREE.MathUtils.smoothstep;
export const pathX=z=>1.52-Math.max(0,z-7)*.40+1.8*Math.sin(Math.max(0,z-7)*.18);
const pathWidth=z=>1.08+.055*Math.max(0,z-7);
export const pathMargin=(x,z)=>z<7?-99:pathWidth(z)-Math.abs(x-pathX(z))+.34*(noise2(x*.85,z*.65)-.5);
export const indoors=(x,z)=>Math.abs(x)<5.65&&Math.abs(z)<7.6;

export function makeGround(scene,trees){
  // A single continuous wash carries the path into soil, then grass. Underpainting
  // includes exposed roots, wall contact and the depression at the doorstep.
  const size=1024, span=180, canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const c=canvas.getContext('2d'), image=c.createImageData(size,size);
  const meadow=[119,144,88], light=[160,174,112], soil=[120,110,85], sand=[185,158,132];
  const roots=trees.filter(t=>Math.abs(t.x)<39&&Math.abs(t.z)<40);
  for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++,k+=4){
    const x=(i/size-.5)*span,z=(j/size-.5)*span;
    const wash=.68*noise2(x*.085,z*.085)+.32*noise2(x*.37,z*.37);
    const path=smooth(pathMargin(x,z)+.35,.0,.83);
    const wall=Math.hypot(Math.max(0,Math.abs(x)-5.3),Math.max(0,Math.abs(z)-7.25));
    let shade=0;
    let bare=(1-smooth(wall,.03,1.3))*.72;
    for(const tree of roots){
      const dx=x-tree.x,dz=z-tree.z;
      if(Math.abs(dx)>9||Math.abs(dz)>9)continue;
      shade=Math.max(shade,(1-smooth(Math.hypot(dx-1.3,dz+.7),1,tree.spread*1.3))*(.19+wash*.16));
      bare=Math.max(bare,1-smooth(Math.hypot(dx,dz)+wash*.48,tree.r*.55,tree.r*2.5));
    }
    for(let ch=0;ch<3;ch++){
      let value=THREE.MathUtils.lerp(meadow[ch],light[ch],wash);
      value=THREE.MathUtils.lerp(value,soil[ch],bare);
      image.data[k+ch]=THREE.MathUtils.lerp(value,sand[ch],path)*(1+(wash-.5)*.22)*(1-bare*.12)*(1-shade*(ch===2?.67:1));
    }
    image.data[k+3]=255;
  }
  c.putImageData(image,0,0);
  const rng=random(474);
  for(let i=0;i<26000;i++){
    const x=(rng()-.5)*90,z=(rng()-.5)*74, wear=pathMargin(x,z);
    c.fillStyle=wear>0?(i%2?'#e6d7b62c':'#806d6233'):(i%2?'#e0dda124':'#46613b22');
    c.beginPath();c.ellipse((x/span+.5)*size,(z/span+.5)*size,.45+rng()*2.5,.3+rng()*.95,rng()*.8,0,Math.PI*2);c.fill();
  }
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  const geo=new THREE.PlaneGeometry(span,span,180,180);geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setY(i,groundHeight(pos.getX(i),pos.getZ(i)));
  geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map:tex}));mesh.receiveShadow=true;scene.add(mesh);
}
