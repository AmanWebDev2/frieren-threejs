import * as THREE from 'three';
import { groundHeight } from './materials.js';
import { pathX } from './terrain.js';

function wingGeometry(){
  // The leading forewing and rounder hindwing meet in a small, visible notch.
  const wing=new THREE.Shape();
  wing.moveTo(.016,.13);
  wing.bezierCurveTo(.13,.29,.37,.47,.48,.41);
  wing.bezierCurveTo(.54,.34,.44,.07,.30,-.006);
  wing.bezierCurveTo(.46,-.008,.42,-.19,.33,-.25);
  wing.bezierCurveTo(.21,-.32,.10,-.19,.032,-.115);
  wing.quadraticCurveTo(.006,-.035,.016,.13);
  const geometry=new THREE.ShapeGeometry(wing,9);
  const positions=geometry.attributes.position,colors=[];
  const pigment=new THREE.Color(),ivory=new THREE.Color('#fff9dd'),edge=new THREE.Color('#d7c79a');
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),z=positions.getY(i);
    positions.setXYZ(i,x,.065*Math.sin(x*Math.PI*2)+z*.045,z);
    pigment.copy(ivory).lerp(edge,THREE.MathUtils.smoothstep(x,.29,.54)*.68);
    colors.push(pigment.r,pigment.g,pigment.b);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
  return geometry;
}

export function makeButterflies(scene){
  // Each route straddles a different part of the flower border or path bend.
  const routes=[
    [9.7,-.85,1.36,.22], [11.4,1.18,1.75,.25], [12.6,-2.85,.92,.25],
    [14.3,-1.55,1.85,.30], [16.2,.45,2.65,.27], [18.7,-1.2,2.05,.29],
    [21.2,1.1,1.63,.27], [15.1,-4.6,.88,.24]
  ];
  const wingMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,emissive:'#aa9a72',emissiveIntensity:.8});
  const wing=wingGeometry();
  const rightWings=new THREE.InstancedMesh(wing,wingMat,routes.length);
  const leftWings=new THREE.InstancedMesh(wing.clone().scale(-1,1,1),wingMat,routes.length);
  const body=new THREE.InstancedMesh(new THREE.SphereGeometry(1,7,4),new THREE.MeshLambertMaterial({color:'#746a51'}),routes.length);
  const parts=[rightWings,leftWings,body];
  for(const part of parts){
    part.frustumCulled=false;
    part.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(part);
  }
  const bodyShape=new THREE.Matrix4().makeScale(.020,.026,.16);
  const root=new THREE.Object3D(),localWing=new THREE.Matrix4(),world=new THREE.Matrix4();
  return function update(t){
    for(const [i,[z,offset,height,span]] of routes.entries()){
      const cx=pathX(z)+offset;
      const speed=.37+.032*(i%4),p=t*speed+i*2.39996,q=t*(speed*.66)+i*1.72;
      const x=cx+1.28*Math.sin(p)+.25*Math.cos(q*2);
      const depth=z+.78*Math.cos(p)+.55*Math.sin(q);
      const y=groundHeight(x,depth)+height+.37*Math.sin(q)+.11*Math.sin(3*p+.42*i);
      root.position.set(x,y,depth);root.scale.setScalar(span*1.30);
      const dx=1.28*speed*Math.cos(p)-.33*speed*Math.sin(q*2);
      const dz=-.78*speed*Math.sin(p)+.363*speed*Math.cos(q);
      root.rotation.set(.16*Math.cos(q),Math.atan2(dx,dz),.28*Math.sin(p+.7*i),'YXZ');
      const pulse=.5+.5*Math.sin(t*(19+i*.67)+i*1.31);
      const glide=THREE.MathUtils.smoothstep(Math.sin(q*1.83+i),.62,.97);
      const fold=.17+(1-glide)*1.01*pulse;
      root.updateMatrix();
      rightWings.setMatrixAt(i,world.multiplyMatrices(root.matrix,localWing.makeRotationZ(fold)));
      leftWings.setMatrixAt(i,world.multiplyMatrices(root.matrix,localWing.makeRotationZ(-fold)));
      body.setMatrixAt(i,world.multiplyMatrices(root.matrix,bodyShape));
    }
    for(const part of parts)part.instanceMatrix.needsUpdate=true;
  };
}
