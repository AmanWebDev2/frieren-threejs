import * as THREE from 'three';
import { noise2 } from '../world.js';
import { groundHeight } from './materials.js';
import { pathX } from './terrain.js';

// Positions on the projected canopy mask, measured from the lower left.
// The same openings locate the wisps of light in the air and their footprints.
const gaps = [
  [.38,.45,.17,.21], [.62,.56,.20,.12], [.54,.32,.08,.06],
  [.31,.65,.075,.12], [.73,.40,.06,.10]
];

function canopyMask(openings) {
  const size=256, data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/(size-1),v=y/(size-1);
    const brush=noise2(u*14,v*14)*.36+noise2(u*36+5,v*36)*.16-.26;
    let open=0;
    for(const [cx,cy,rx,ry] of openings){
      const d=Math.hypot((u-cx)/rx,(v-cy)/ry);
      open=Math.max(open,1-THREE.MathUtils.smoothstep(d+brush,.46,1.20));
    }
    const leaves=noise2(u*39+3,v*35)*.70+noise2(u*85,v*91)*.30;
    const value=Math.round(255*open*(.22+.78*THREE.MathUtils.smoothstep(leaves,.26,.55)));
    const pixel=4*(y*size+x);
    data[pixel]=data[pixel+1]=data[pixel+2]=value;data[pixel+3]=255;
  }
  const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  return texture;
}

export function addPathLight(scene,sun) {
  const target=new THREE.Vector3(pathX(16),0,16);
  const towardSun=sun.position.clone().sub(sun.target.position).normalize();
  const light=new THREE.SpotLight('#fff1c4',3250,50,.35,.62,2);
  light.name='Sun through the path canopy';
  light.target.position.copy(target);
  light.position.copy(target).addScaledVector(towardSun,28);
  light.castShadow=true;light.shadow.mapSize.set(512,512);
  light.shadow.bias=-.0003;light.shadow.normalBias=.025;
  light.shadow.autoUpdate=false;light.shadow.needsUpdate=true;
  scene.add(light,light.target);
  light.updateMatrixWorld();light.target.updateMatrixWorld();light.shadow.updateMatrices(light);

  const positions=[],uvs=[],indices=[];
  const view=light.shadow.camera;
  const nearStep=new THREE.Vector3(pathX(10),groundHeight(pathX(10),10),10).project(view);
  light.map=canopyMask([...gaps,[(nearStep.x+1)/2,(nearStep.y+1)/2,.14,.105]]);
  for(const [u,v,width] of gaps.slice(0,3)){
    const ray=new THREE.Vector3(u*2-1,v*2-1,0).unproject(view).sub(light.position).normalize();
    const center=light.position.clone().addScaledVector(ray,-light.position.y/ray.y);
    const base=groundHeight(center.x,center.z)+.09;
    const bottom=light.position.clone().addScaledVector(ray,(base-light.position.y)/ray.y);
    const top=bottom.clone().addScaledVector(ray,-10-width*7);
    const first=positions.length/3;
    for(const [point,radius,along] of [[bottom,width*5,0],[top,width*2.6,1]]){
      // The billboard faces the viewer while its long axis follows the actual ray.
      for(const side of [-1,1]){positions.push(point.x,point.y,point.z);uvs.push(side*radius,along);}
    }
    indices.push(first,first+1,first+2,first+2,first+1,first+3);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);
  const material=new THREE.ShaderMaterial({
    uniforms:{axis:{value:towardSun}},
    vertexShader:`uniform vec3 axis;varying vec2 beam;void main(){
      vec3 side=cross(axis,normalize(cameraPosition-position));float s=length(side);
      vec3 p=position+side/max(s,.001)*uv.x;beam=vec2(sign(uv.x),uv.y);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`varying vec2 beam;void main(){
      float core=pow(max(0.,1.-beam.x*beam.x),3.);
      float ends=smoothstep(0.,.22,beam.y)*(1.-smoothstep(.48,1.,beam.y));
      gl_FragColor=vec4(1.,.88,.57,.053*core*ends);
    }`,
    transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending
  });
  const shafts=new THREE.Mesh(geometry,material);shafts.renderOrder=1;scene.add(shafts);
}
