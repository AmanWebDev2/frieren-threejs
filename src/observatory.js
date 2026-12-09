import * as THREE from 'three';
import {surface,random,heightAt} from './world.js';

function concreteTexture(){
  const c=document.createElement('canvas');c.width=2048;c.height=1024;const ctx=c.getContext('2d');const r=random(51);
  ctx.fillStyle='#9b9882';ctx.fillRect(0,0,2048,1024);
  for(let row=0;row<12;row++)for(let col=-1;col<29;col++){
    const x=col*78+(row%2)*39,y=row*88;
    const n=110+r()*50;ctx.fillStyle=`rgb(${n+13},${n+9},${n-4})`;ctx.fillRect(x+1,y+1,75,84);
    ctx.strokeStyle='#544f3c55';ctx.lineWidth=1.5;ctx.strokeRect(x+2,y+2,73,82);
  }
  // Remaining limestone plaster, discoloured by decades of rain.
  for(let i=0;i<5000;i++){
    const x=r()*2048,y=r()*1024,w=3+r()*80,h=3+r()*28;
    ctx.fillStyle=`rgba(184,178,148,${r()*.22})`;ctx.fillRect(x,y,w,h);
  }
  for(let i=0;i<450;i++){
    const x=r()*2048,w=1+r()*8,len=r()*800;
    const g=ctx.createLinearGradient(0,0,0,len);g.addColorStop(0,'#292c2377');g.addColorStop(1,'#292c2300');ctx.fillStyle=g;ctx.fillRect(x,0,w,len);
  }
  for(let i=0;i<90000;i++){const v=r()>.5?220:20;ctx.fillStyle=`rgba(${v},${v},${v},${r()*.10})`;ctx.fillRect(r()*2048,r()*1024,1+r()*2,1+r()*2);}
  for(let i=0;i<26;i++){
    let x=r()*2048,y=r()*1024;ctx.beginPath();ctx.moveTo(x,y);
    for(let j=0;j<12;j++){x+=(r()-.5)*16;y+=r()*20;ctx.lineTo(x,y);}ctx.strokeStyle='#34392d99';ctx.lineWidth=.8;ctx.stroke();
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
function copperTexture(){
  const c=document.createElement('canvas');c.width=1024;c.height=1024;const ctx=c.getContext('2d');const r=random(338);
  ctx.fillStyle='#698e7c';ctx.fillRect(0,0,1024,1024);
  for(let i=0;i<950;i++){
    const x=r()*1024,y=r()*1024,rad=5+r()*65,g=ctx.createRadialGradient(x,y,0,x,y,rad);
    g.addColorStop(0,r()>.46?'#8c623b77':'#9baf9666');g.addColorStop(1,'#5a766000');ctx.fillStyle=g;ctx.fillRect(x-rad,y-rad,rad*2,rad*2);
  }
  for(let i=0;i<2500;i++){
    const x=r()*1024,y=r()*1024;ctx.fillStyle=r()>.5?'#213f3418':'#b49c5f22';ctx.fillRect(x,y,.4+r()*2,20+r()*140);
  }
  for(let y=0;y<1024;y+=256){ctx.fillStyle='#172d2855';ctx.fillRect(0,y,1024,3);ctx.fillStyle='#b0aa7d44';ctx.fillRect(0,y+3,1024,1);}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}

export function makeObservatory(scene){
  const group=new THREE.Group();group.position.y=24.6;scene.add(group);
  const stone=surface('#b7b09a',{texture:concreteTexture()});
  const trim=surface('#8c8878');const dark=surface('#191e1b');const rust=surface('#624431',{roughness:.92,metalness:.4});
  const copper=surface('#dce2cf',{texture:copperTexture(),roughness:.65,metalness:.38});
  const rim=surface('#6e7660',{roughness:.64,metalness:.55});
  function mesh(geo,mat,pos=[0,0,0],rot=[0,0,0],parent=group){const o=new THREE.Mesh(geo,mat);o.position.set(...pos);o.rotation.set(...rot);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
  const box=(w,h,d,mat,pos,rot,parent)=>mesh(new THREE.BoxGeometry(w,h,d),mat,pos,rot,parent);
  const cyl=(a,b,h,mat,pos,n=64)=>mesh(new THREE.CylinderGeometry(a,b,h,n),mat,pos);
  const rod=(a,b,r=.035,mat=rust,parent=group)=>{
    const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),v=bv.clone().sub(av);
    const o=mesh(new THREE.CylinderGeometry(r,r,v.length(),6),mat,av.clone().add(bv).multiplyScalar(.5).toArray(),[0,0,0],parent);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());return o;
  };
  // Masonry drum, cornice and a ring of inset arched windows.
  cyl(10.5,11.2,1.2,trim,[0,.2,0]);cyl(9.6,9.8,12,stone,[0,6.4,0]);
  cyl(10.05,9.8,.55,trim,[0,1.5,0]);cyl(9.85,9.8,.4,trim,[0,10.6,0]);cyl(10.75,10.4,.65,trim,[0,12.7,0]);
  cyl(10.8,10.8,.16,dark,[0,13.1,0]);cyl(10.45,10.45,.6,rim,[0,13.45,0]);
  for(let i=0;i<16;i++){
    const a=i/16*Math.PI*2,x=Math.sin(a)*9.72,z=Math.cos(a)*9.72;
    const frame=new THREE.Group();frame.position.set(x,7,z);frame.rotation.y=a;group.add(frame);
    box(1.27,3.2,.13,dark,[0,0,0],[0,0,0],frame);
    box(1.52,.18,.4,trim,[0,-1.68,0],[0,0,0],frame);
    box(.08,3.2,.14,rust,[0,0,.13],[0,0,0],frame);box(1.3,.065,.14,rust,[0,.1,.13],[0,0,0],frame);
    const curve=new THREE.EllipseCurve(0,1.5,.66,.6,0,Math.PI,false,0);
    const pts=curve.getPoints(16).map(p=>new THREE.Vector3(p.x,p.y,.04));
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),20,.09,5,false),trim,[0,0,0],[0,0,0],frame);
    if(i%5===1){box(.21,3.7,.2,rust,[.2,0,.28],[0,0,.27],frame);}
  }
  // Separate dome panels leave a real open slit revealing the old telescope.
  const radius=10.15,domeY=13.8,panelCount=40;
  for(let i=0;i<panelCount;i++){
    const a0=i/panelCount*Math.PI*2,a1=(i+1)/panelCount*Math.PI*2;
    if(i<2||i>38)continue;
    const verts=[],uv=[],ind=[];
    for(let j=0;j<=22;j++)for(let k=0;k<=3;k++){
      const e=j/22*Math.PI/2,a=THREE.MathUtils.lerp(a0,a1,k/3);
      verts.push(radius*Math.cos(e)*Math.sin(a),domeY+radius*Math.sin(e),radius*Math.cos(e)*Math.cos(a));uv.push((k/3)*.24+(i%4)*.25,1-j/22);
      if(j<22&&k<3){const n=j*4+k;ind.push(n,n+1,n+4,n+1,n+5,n+4);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();mesh(g,copper);
    const line=[];for(let j=0;j<=25;j++){const e=j/25*Math.PI/2;line.push(new THREE.Vector3((radius+.035)*Math.cos(e)*Math.sin(a0),domeY+(radius+.035)*Math.sin(e),(radius+.035)*Math.cos(e)*Math.cos(a0)));}
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line),25,.034,4,false),rim);
  }
  const interior=mesh(new THREE.SphereGeometry(9.97,40,20,0,Math.PI*2,0,Math.PI/2),dark,[0,domeY,0]);interior.material=dark.clone();interior.material.side=THREE.BackSide;
  // A bowed shutter is jammed off to one side.
  box(.65,10.5,.18,rust,[3.35,17.8,7.15],[-.36,0,-.19]);
  const scope=new THREE.Group();scope.position.set(.25,16.2,3.0);scope.rotation.x=.84;group.add(scope);
  mesh(new THREE.CylinderGeometry(.75,.92,6.4,24),surface('#6a776e',{metalness:.5,roughness:.65}),[0,1.3,0],[0,0,0],scope);
  mesh(new THREE.CylinderGeometry(.87,.87,.25,24),rust,[0,4.5,0],[0,0,0],scope);
  mesh(new THREE.CircleGeometry(.7,24),dark,[0,4.64,0],[-Math.PI/2,0,0],scope);
  cyl(.65,.9,4.3,rust,[0,14.6,2]);
  // Balcony rail, with two missing bays.
  for(let i=0;i<40;i++){
    const a=i/40*6.283,b=(i+1)/40*6.283;if(i===7||i===8)continue;
    rod([Math.sin(a)*10.6,12.9,Math.cos(a)*10.6],[Math.sin(a)*10.6,14.05,Math.cos(a)*10.6],.038);
    rod([Math.sin(a)*10.6,14.05,Math.cos(a)*10.6],[Math.sin(b)*10.6,14.05,Math.cos(b)*10.6],.035);
    rod([Math.sin(a)*10.6,13.5,Math.cos(a)*10.6],[Math.sin(b)*10.6,13.5,Math.cos(b)*10.6],.025);
  }
  // Rectangular caretaker's wing and a disintegrating zinc roof.
  box(17,6.8,12,stone,[-14.1,3.3,-1]);box(17.5,.5,12.5,trim,[-14.1,6.85,-1]);
  const roof=surface('#525b50',{roughness:.84,metalness:.35});
  for(let i=0;i<21;i++){
    if(i===5||i===6||i===13)continue;
    box(.79,.18,13,roof,[-22.1+i*.8,7.3+(i%3)*.025,-1],[0,0,.02]);
  }
  for(let i=0;i<5;i++){
    box(1.55,2.65,.12,dark,[-20.5+i*3.2,3.8,5.07]);
    box(1.8,.19,.4,trim,[-20.5+i*3.2,2.4,5.2]);
    box(.09,2.7,.16,rust,[-20.5+i*3.2,3.8,5.2]);box(1.55,.08,.17,rust,[-20.5+i*3.2,3.8,5.2]);
    if(i===1||i===3)box(.28,3.2,.17,surface('#5c4c36'),[-20.4+i*3.2,3.8,5.35],[0,0,.5]);
  }
  box(3.2,4.8,.18,dark,[0,2.7,9.85]);box(3.65,.35,.85,trim,[0,5.2,10]);
  box(.55,4.4,.16,surface('#55462e'),[-.6,2.5,10.05],[0,0,.12]);box(.5,4.2,.15,rust,[.6,2.5,10.07],[0,0,-.24]);
  for(let i=0;i<7;i++)box(4.8,.35,1,trim,[0,-.05-i*.28,11.2+i*.7]);
  // Drain pipes, brackets, roof hatch, aerial, and a wind-worn sign establish human scale.
  rod([-22,0,5.35],[-22,6.8,5.35],.11);rod([8.5,1,5],[8.5,11.5,5],.085);
  box(2,.4,2.6,rust,[-16,7.6,-1]);cyl(.45,.5,3.1,rust,[-19,8.4,-4],10);cyl(.75,.75,.18,rust,[-19,10,-4],10);
  rod([-14,7.2,-5],[-14,16,-5],.055);rod([-17,13.5,-5],[-11,13.5,-5],.035);rod([-16,15,-5],[-12,15,-5],.03);
  for(let i=0;i<8;i++)rod([-16+i*.55,13.5,-5.8],[-16+i*.55,13.5,-4.2],.018);
  const signCanvas=document.createElement('canvas');signCanvas.width=512;signCanvas.height=256;const sc=signCanvas.getContext('2d');sc.fillStyle='#273c37';sc.fillRect(0,0,512,256);sc.strokeStyle='#a59e74';sc.lineWidth=5;sc.strokeRect(15,15,482,226);sc.textAlign='center';sc.fillStyle='#c3b995';sc.font='22px Georgia';sc.fillText('OBSERVATOIRE',256,82);sc.font='40px Georgia';sc.fillText('VAL D’AUBE',256,139);sc.font='18px Georgia';sc.fillText('1936  ·  3842 M',256,190);const signTexture=new THREE.CanvasTexture(signCanvas);signTexture.colorSpace=THREE.SRGBColorSpace;
  mesh(new THREE.PlaneGeometry(3.2,1.6),surface('#d2c8a9',{texture:signTexture}),[-5.3,3.5,8.3],[0,-.55,0]);
  // Small utility dish, long disused.
  const dish=new THREE.Group();dish.position.set(18,0,-4);dish.rotation.z=-.1;group.add(dish);
  rod([0,0,0],[0,5,0],.13,rust,dish);
  const pts=[];for(let i=0;i<=20;i++){const r=i/20*2.3;pts.push(new THREE.Vector2(r,r*r*.13));}
  const dm=surface('#8c927a',{metalness:.38,roughness:.85});dm.side=THREE.DoubleSide;
  mesh(new THREE.LatheGeometry(pts,40),dm,[0,5,0],[.52,0,-.3],dish);
  rod([-1.8,5,0],[.2,7.7,.8],.04,rust,dish);rod([1.8,5,0],[.2,7.7,.8],.04,rust,dish);
  // Sparse posts follow the actual mountain, with a sagging wire between them.
  let prev=null;
  for(let i=0;i<20;i++){
    const a=-1.6+i*.16,r=30,x=Math.sin(a)*r,z=Math.cos(a)*r,y=heightAt(x,z)-group.position.y;
    if(i===8||i===9){prev=null;continue;}
    const pos=[x,y+1.5,z];rod([x,y,z],pos,.065);
    if(prev){const cv=new THREE.CatmullRomCurve3([new THREE.Vector3(...prev),new THREE.Vector3((prev[0]+x)/2,(prev[1]+pos[1])/2-.35,(prev[2]+z)/2),new THREE.Vector3(...pos)]);mesh(new THREE.TubeGeometry(cv,10,.018,3,false),rust);}
    prev=pos;
  }
  return group;
}
