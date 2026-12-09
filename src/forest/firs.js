import * as THREE from 'three';
import { Batch, windTime } from './materials.js';
import { brushMaterial } from './brushwork.js';
import { random } from '../world.js';

// A raised midrib carries two arched fans of needles. The branch is modeled
// root-to-tip along local Z so each whorl can grow in a different direction.
function needleFan(texture) {
  const geometry = new THREE.PlaneGeometry(1, 1, 4, 5);
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const pigment = [];
  for (let i = 0; i < pos.count; i++) {
    const x = uv.getX(i) - .5, t = 1 - uv.getY(i);
    const sag = -.24*t*t + .052*Math.sin(t*Math.PI);
    const drape = .34*Math.abs(2*x)**1.35 * Math.sin(t*Math.PI*.85);
    pos.setXYZ(i, x + .065*t*t, sag - drape, t);
    const value=.40+.54*t+.08*Math.abs(x);
    pigment.push(value*.88,value,value*.96);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(pigment,3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({
    map: texture, vertexColors: true, alphaTest: .34, side: THREE.DoubleSide
  });
  material.alphaToCoverage = true;
  material.onBeforeCompile = shader => {
    shader.uniforms.windTime = windTime;
    shader.vertexShader = 'uniform float windTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
      float phase = dot(instanceMatrix[3].xyz, vec3(.38,.17,.24)) + instanceMatrix[2].x;
      transformed.y += position.z * position.z * .012 * sin(.83 * windTime + phase);`);
    // Light both sides as needles with a soft sky fill, even at a grazing angle.
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal = normalize(normal * faceDirection + mat3(viewMatrix)*vec3(0.,.32,0.));');
  };
  return new Batch(geometry, material);
}

export function makeFirs(scene, sites, boughTexture, sprayTexture) {
  const rng = random(50937);
  const fans = [needleFan(boughTexture), needleFan(sprayTexture)];
  const limbs = new Batch(new THREE.CylinderGeometry(.57, 1, 1, 9), brushMaterial('bark'));
  const up = new THREE.Vector3(0,1,0);
  const rotation = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  function limb(a, b, radius) {
    const direction = b.clone().sub(a), length = direction.length();
    rotation.setFromUnitVectors(up, direction.normalize());
    matrix.compose(a.clone().lerp(b,.5),rotation,size.set(radius,length,radius));
    limbs.addMatrix(matrix,'#b9bbb1');
  }
  for (const {x,y,z,h} of sites) {
    const lean = .016*h*(rng()-.4), twist = rng()*Math.PI*2;
    const stem = t => new THREE.Vector3(x+lean*t*t,y+h*t,z+.014*h*Math.sin(t*2.4)*t);
    for(let j=0;j<8;j++) limb(stem(j/8),stem((j+1)/8),h*(.022*(1-j/8)+.001));

    // The leader holds short, upturned sprays around its tip.
    for (let j=0;j<5;j++) {
      rotation.setFromEuler(new THREE.Euler(-.91,twist+j*2.4,0,'YXZ'));
      matrix.compose(stem(.965),rotation,size.set(h*.023,h*.047,h*.047));
      fans[1].addMatrix(matrix,'#a1b8a1');
    }
    const tiers = 17;
    for (let k=0; k<tiers; k++) {
      const level = .19 + k*.79/(tiers-1);
      const count = Math.round(8-4*level);
      for(let j=0;j<count;j++){
        const t=level+(rng()-.5)*.033;
        const a=twist+k*2.40+(j+.39*rng())*Math.PI*2/count;
        const length=h*.37*(1-t)**.77*(.81+rng()*.30);
        const width=length*(.54+rng()*.29), base=stem(t);
        const pitch=.015+(1-t)*.32+(rng()-.5)*.16;
        const along=new THREE.Vector3(Math.sin(a),0,Math.cos(a));
        const joint=base.clone().addScaledVector(along,length*.40);
        joint.y-=length*.40*Math.sin(pitch);
        limb(base,joint,length*.021);
        const fan=fans[rng()<.68?0:1];
        const tint=new THREE.Color().setHSL(.40+rng()*.035,.12,.68+t*.19+rng()*.095);
        // YXZ applies the downward pitch before azimuth around the trunk.
        rotation.setFromEuler(new THREE.Euler(pitch,a,(rng()-.5)*.22,'YXZ'));
        matrix.compose(base,rotation,size.set(width,length,length));
        fan.addMatrix(matrix,tint);

        // Short interior shoots emerge between the long radial boughs. Their
        // cooler colour is visible in the gaps, especially at the top of the tree.
        rotation.setFromEuler(new THREE.Euler(pitch-.10,a+Math.PI/count,.06,'YXZ'));
        matrix.compose(stem(t-.018),rotation,size.set(width*1.13,length*.76,length*.73));
        fans[0].addMatrix(matrix,'#849d8b');
      }
    }
  }
  limbs.finish(scene);
  for(const fan of fans) fan.finish(scene);
}
