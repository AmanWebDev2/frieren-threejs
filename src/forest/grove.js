import * as THREE from 'three';
import {random,noise2} from '../world.js';
import {Batch,groundHeight,windTime} from './materials.js';
import { makeFirs } from './firs.js';
import {brushMaterial} from './brushwork.js';
import {makeGround,indoors,pathMargin,pathX} from './terrain.js';

// The close vegetation is layered on curved, world-oriented sheets. Only distant
// firs use a single silhouette. Branches, roots and all anchor points are 3D.
function paintedCard(texture,bend=.12){
  const geo=new THREE.PlaneGeometry(1,1,4,3);
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i)+.5;
    p.setXYZ(i,x,y,bend*(1-4*x*x)*Math.sin(y*Math.PI));
  }
  const n=geo.attributes.normal;
  for(let i=0;i<n.count;i++)n.setXYZ(i,.06,.98,.17);
  const mat=new THREE.MeshLambertMaterial({map:texture,alphaTest:.39,side:THREE.DoubleSide});
  mat.alphaToCoverage=true;
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;');
    shader.uniforms.windTime=windTime;
    shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec2 site=instanceMatrix[3].xz;
      float phase=dot(site,vec2(.44,.27));
      transformed.x += uv.y*uv.y*(.009*sin(phase+windTime*.82)+.004*sin(phase*2.1+windTime*1.63));
    `);
  };
  return new Batch(geo,mat,{cast:true,receive:true});
}

function makeTreeSites(rng){
  const sites=[];
  function oak(x,z,h,r,spread,angle=rng()*6.28){sites.push({x,z,h,r,spread,angle});}
  oak(-16.3,19.3,20,.75,5.1);
  oak(-19.8,24.7,24,.88,6.2);
  oak(9.9,8.0,16.3,.80,5.9);
  oak(17,-1,15,.62,5.2);
  for(let i=0;i<26;i++){
    const x=14+rng()*43,z=-37+rng()*43,h=10+rng()*8.5;oak(x,z,h,h*.039,3.4+rng()*2.2);
  }
  for(let i=0;i<14;i++){
    const x=-17-rng()*37,z=-28+rng()*32,h=10+rng()*9;oak(x,z,h,h*.041,3.5+rng()*3);
  }
  return sites;
}

function makeCanopy(scene,sites,crowns,rng){
  const vertices=[],uv=[],indices=[],colors=[];
  const light=new THREE.Color('#f4e4b8'), shade=new THREE.Color('#aeb8ab'), moss=new THREE.Color('#87956a');
  // Tapered growth rings track the branch tangent. Root flares share the same bark.
  function limb(points,radii,sides,near){
    const start=vertices.length/3;
    for(let j=0;j<points.length;j++){
      const tangent=points[Math.min(j+1,points.length-1)].clone().sub(points[Math.max(0,j-1)]).normalize();
      const b=new THREE.Vector3(1,0,0).cross(tangent).normalize();
      const a=tangent.clone().cross(b).normalize();
      for(let k=0;k<=sides;k++){
        const phase=2*Math.PI*k/sides,dir=a.clone().multiplyScalar(Math.cos(phase)).addScaledVector(b,Math.sin(phase));
        const r=radii[j]*(1+.045*Math.sin(phase*3+j*.3));
        const v=points[j].clone().addScaledVector(dir,r);
        vertices.push(v.x,v.y,v.z);uv.push(k/sides,1-j/(points.length-1));
        const pigment=shade.clone().lerp(light,.45+.35*dir.x).lerp(moss,near && j<2?.47:0);
        colors.push(pigment.r,pigment.g,pigment.b);
        if(j&&k<sides){
          const q=start+j*(sides+1)+k;
          indices.push(q-sides-1,q,q-sides,q,q+1,q-sides);
        }
      }
    }
  }
  const color=new THREE.Color();
  for(const tree of sites){
    const {x,z,h,r,spread,angle}=tree,ground=groundHeight(x,z),near=Math.hypot(x,z)<30;
    const v=(dx,dy,dz)=>new THREE.Vector3(x+dx,ground+dy,z+dz);
    const leanX=Math.cos(angle)*r*2.6,leanZ=Math.sin(angle)*r*2.2;
    const trunk=[v(0,-.21,0),v(.19*r,.88,0),v(leanX*.24,h*.39,leanZ*.73),v(leanX,h*.72,leanZ*.66),v(leanX*1.5,h*.92,leanZ)];
    limb(trunk,[r*1.36,r*.92,r*.68,r*.40,r*.1],near?13:8,true);
    if(near)for(let k=0;k<6;k++){
      const a=angle+k*1.03,dx=Math.cos(a)*r,dz=Math.sin(a)*r;
      limb([v(.3*dx,r*1.1,.3*dz),v(dx,.12,dz),new THREE.Vector3(x+dx*2.2,groundHeight(x+dx*2.2,z+dz*2.2)-.08,z+dz*2.2)],[r*.45,r*.31,.04],7,true);
    }
    if(x===-16.3){
      const start=v(leanX*.20,6.55,leanZ*.6),fork=v(2.0,7.67,.3),end=v(4.8,8.26,-.7);
      limb([start,fork,end],[.26,.17,.035],9,false);
      for(let k=0;k<6;k++){
        const q=k/5;
        crowns.add([x+1+4.5*q,ground+7.5+.7*q+.42*Math.sin(k),z+.2-k*.21],[2.15,1.42,1],[0,-.55+(k%3)*.47,.16-k*.07],'#a9b89a');
      }
    }
    const count=near?10:6;
    for(let k=0;k<count;k++){
      const a=angle+k*2.39996+.33*rng(), reach=spread*(.5+.53*rng());
      const dx=Math.cos(a)*reach,dz=Math.sin(a)*reach;
      const origin=trunk[2].clone().lerp(trunk[3],.1+rng()*.86);
      const joint=v(leanX+dx*.46,h*(.73+.14*rng()),leanZ+dz*.46);
      const end=v(leanX+dx,h*(.80+.19*rng()),leanZ+dz);
      limb([origin,joint,end],[r*(.28+.17*rng()),r*.19,r*.04],near?8:5,false);
      for(let j=0;j<(near?4:2);j++){
        const size=spread*(.72+rng()*.54);
        const yy=end.y+(rng()-.55)*1.8;
        const sunSide=(dx+dz*.5)/spread;
        color.setHSL(.245+rng()*.035,.14+rng()*.07,.69+.08*sunSide+rng()*.12);
        crowns.add([end.x+(rng()-.5)*size*.65,yy-size*.34,end.z+(rng()-.5)*size*.65],[size*1.45,size,1],[0,-.56+(rng()-.5)*2.45,(rng()-.5)*.32],color);
      }
    }
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
  const bark=brushMaterial('bark');bark.vertexColors=true;bark.side=THREE.DoubleSide;
  const trunks=new THREE.Mesh(geo,bark);trunks.castShadow=trunks.receiveShadow=true;scene.add(trunks);
  // Low secondary growth closes the gap between the canopy and the forest floor.
  // Keep the threshold open and let the clearing reveal the darker firs uphill.
  for(let i=0;i<150;i++){
    const x=(rng()-.5)*93,z=-32+rng()*44;
    if(z>-15 && x<12 && x>-18)continue;
    const h=1.3+rng()**1.4*3.6;
    crowns.add([x,groundHeight(x,z)-.25,z],[h*(1.4+rng()),h,1],[0,-.6+(rng()-.5)*2,0],
      color.setHSL(.27+rng()*.045,.17,.67+rng()*.25));
  }
  crowns.finish(scene);
}

function makeGrass(scene,trees,rng){
  const vertices=[],colors=[],indices=[],normals=[];
  const bottom=new THREE.Color('#526c42'),top=new THREE.Color('#afbf79');
  for(let k=0;k<16;k++){
    const a=rng()*6.28,r=.51*Math.sqrt(rng()),dx=Math.cos(a),dz=Math.sin(a);
    const h=.18+rng()*.52,w=.011+rng()*.018,lean=.10+rng()*.26,first=vertices.length/3;
    for(const [y,spread,curve] of [[0,1,0],[.58,.68,.35],[1,0,1]]){
      const pigment=bottom.clone().lerp(top,y);
      for(let side=-1;side<=1;side+=2){
        vertices.push(dx*(r+lean*curve)-dz*w*side*spread,h*y,dz*(r+lean*curve)+dx*w*side*spread);
        colors.push(pigment.r,pigment.g,pigment.b);normals.push(0,1,0);
      }
    }
    indices.push(first,first+1,first+2,first+1,first+3,first+2,first+2,first+3,first+4);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geo.setIndex(indices);
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  mat.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;');
    s.uniforms.clock=windTime;
    s.vertexShader='uniform float clock;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      transformed.x+=position.y*position.y*.14*sin(clock*1.15+instanceMatrix[3].x*.67+instanceMatrix[3].z*.32);`);
  };
  const grass=new Batch(geo,mat,{cast:false}),color=new THREE.Color();
  for(let k=0;k<6800;k++){
    const x=(rng()-.47)*51,z=-10+rng()*40,patch=noise2(x*.25,z*.25),edge=pathMargin(x,z);
    if(indoors(x,z)||edge>-.03||rng()>.22+patch*.72)continue;
    if(trees.some(t=>Math.abs(x-t.x)<2 && Math.hypot(x-t.x,z-t.z)<t.r*1.7))continue;
    const h=(.25+.63*patch)*(.52+.64*rng())*(edge>-.5?.6:1);
    color.setHSL(.195+patch*.055,.13,.77+.16*patch);
    grass.add([x,groundHeight(x,z)-.025,z],[1.2*h,h,h*1.3],[0,rng()*6.28,0],color);
  }
  grass.finish(scene);
}

export async function makeGrove(scene){
  const rng=random(29714), loader=new THREE.TextureLoader();
  const maps=await Promise.all(['oak','fir','flowers','fern','bluebells','daisies','fir-bough','fir-spray'].map(name=>loader.loadAsync('/paint/'+name+'.webp')));
  maps.forEach(map=>{map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;});
  const [oakMap,firMap,flowerMap,fernMap,bellMap,daisyMap,boughMap,sprayMap]=maps;
  const [crowns,firs,flowers,ferns,bluebells,daisies]=[oakMap,firMap,flowerMap,fernMap,bellMap,daisyMap].map(map=>paintedCard(map));
  const sites=makeTreeSites(rng);makeGround(scene,sites);makeCanopy(scene,sites,crowns,rng);
  const firSites=[[-21,-10,21],[-13,-16,19],[0,-23,20],[9,-25,23],[-30,0,23]];
  for(let i=0;i<85;i++)firSites.push([(rng()-.5)*124,-19-rng()*54,12+rng()*14]);
  const detailedFirs=[];
  for(const [x,z,h] of firSites){
    const tint=new THREE.Color().setHSL(.43,.11,.70+rng()*.2);
    const y=groundHeight(x,z)-.16,w=h*(.75+rng()*.29),a=-.55+(rng()-.5)*.85;
    const tilt=(rng()-.5)*.055;
    if(x<0 && z>=-16){
      detailedFirs.push({x,y,z,h});
      continue;
    }
    firs.add([x,y,z],[w,h,1],[0,a,tilt],tint);
    if(z>-36)firs.add([x,y,z],[w*.96,h*.98,1],[0,a+1.56,0],tint);
  }
  makeFirs(scene,detailedFirs,boughMap,sprayMap);
  firs.finish(scene);makeGrass(scene,sites,rng);
  const colonies=[[-16.0,23.7,1.55,21],[-14.8,22.4,2.4,29],[-12.4,22.2,1.5,20],[-13,19,2.2,19],[-12,15,2.8,25],[-7,12.6,2.1,18],[-9,10.6,1.7,17],[-3.5,9.6,1.4,14],[7.2,8.1,1.6,12],[10.4,11,1.8,12],[4,13,.8,5]];
  const botanicalRng=random(18743);
  for(const [cx,cz,r,count] of colonies)for(let i=0;i<count;i++){
    const a=rng()*6.28,d=Math.sqrt(rng())*r,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d*.7;
    if(pathMargin(x,z)>-.25)continue;
    const size=.38+rng()**1.4*.72,rot=-.58+(rng()-.5)*1.7;
    const h=size*(.84+rng()*.32),y=groundHeight(x,z)-.035;
    const tilt=(rng()-.5)*.22, tint=new THREE.Color().setHSL(.21,.11,.80+rng()*.16);
    const patch=noise2(x*.31+6,z*.36+9)+.16*(botanicalRng()-.5);
    if(patch<.32){
      flowers.add([x,y,z],[size*1.13,h,1],[0,rot,tilt],tint);
      continue;
    }
    const bells=patch>.60;
    const batch=bells?bluebells:daisies;
    // Each colony has a dominant species. Offsetting stems within the clump
    // leaves gaps and gives heads parallax when seen from the side.
    if(noise2(x*.72,z*.72)>.56){
      const leafHeight=.16+size*.22;
      ferns.add([x,y,z],[leafHeight*1.65,leafHeight,.25],[0,rot+.7,tilt],'#a6b396');
    }
    const stems=2+Math.floor(botanicalRng()*3);
    for(let j=0;j<stems;j++){
      const angle=j*2.4+rot,distance=.10+.13*botanicalRng();
      const px=x+distance*Math.cos(angle),pz=z+distance*Math.sin(angle);
      if(pathMargin(px,pz)>-.18)continue;
      const height=h*(bells?.99:.73)*(.70+.36*botanicalRng());
      batch.add([px,groundHeight(px,pz)-.022,pz],[height*(bells?.54:.67),height,.26],
        [0,rot+j*1.14,tilt+(botanicalRng()-.5)*.20],tint);
    }
  }
  flowers.finish(scene);bluebells.finish(scene);daisies.finish(scene);
  for(const tree of sites.concat([{x:-15,z:23,r:1},{x:-10,z:14,r:.5},{x:-5.8,z:6.8,r:.6}])){
    for(let i=0;i<11;i++){
      const a=rng()*6.28,d=tree.r*(.9+2.8*rng()),x=tree.x+Math.cos(a)*d,z=tree.z+Math.sin(a)*d;
      if(indoors(x,z)||pathMargin(x,z)>-.2)continue;
      const h=.43+rng()**1.4*1.05;
      ferns.add([x,groundHeight(x,z)-.04,z],[h*1.27,h,.7],[0,rng()*Math.PI,0],new THREE.Color().setHSL(.25,.12,.70+rng()*.23));
    }
  }
  ferns.finish(scene);
  const stones=new Batch(new THREE.IcosahedronGeometry(1,0),brushMaterial('stone'),{cast:false});
  for(let i=0;i<68;i++){
    const z=8+rng()*20,x=pathX(z)+(rng()-.5)*3.1;
    const r=.018+rng()**3*.063;stones.add([x,groundHeight(x,z)+.012,z],[r*1.5,r*.44,r],[0,rng()*6.28,0],'#d7c5b4');
  }
  stones.finish(scene);
  return {update(time){windTime.value=time;}};
}
