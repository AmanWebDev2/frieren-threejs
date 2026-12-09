import * as THREE from 'three';
import {random} from '../world.js';

export function makeAtmosphere(scene,chimney){
  const uniforms={uTime:{value:0}};
  const sky=new THREE.Mesh(new THREE.SphereGeometry(210,36,20),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,uniforms,
    vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;uniform float uTime;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}
      float wash(vec2 p){vec2 c=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(c),hash(c+vec2(1,0)),f.x),mix(hash(c+vec2(0,1)),hash(c+1.),f.x),f.y);}
      void main(){
        vec3 d=normalize(dir);float h=max(d.y,0.);
        vec3 sky=mix(vec3(.69,.86,.87),vec3(.205,.55,.76),smoothstep(-.06,.58,h));
        vec2 p=d.xz/(.25+h)*1.9+vec2(uTime*.0027,uTime*.0008);
        float mass=wash(p)*.60+wash(p*2.3+4.)*.27+wash(p*6.9+3.)*.10+wash(p*17.)*.03;
        float cloud=smoothstep(.54,.69,mass)*smoothstep(.015,.16,h);
        vec3 chalk=mix(vec3(.69,.79,.85),vec3(1.1,1.12,1.07),smoothstep(.53,.68,mass));
        gl_FragColor=vec4(mix(sky,chalk,cloud*.77),1.);
      }`
  }));
  sky.renderOrder=-100;scene.add(sky);
  // Soft smoke puffs climb on a seekable path above the stone chimney.
  const smokeCanvas=document.createElement('canvas');smokeCanvas.width=smokeCanvas.height=128;
  const c=smokeCanvas.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'rgba(245,248,231,.4)');g.addColorStop(.45,'rgba(245,248,231,.2)');g.addColorStop(1,'rgba(245,248,231,0)');c.fillStyle=g;c.fillRect(0,0,128,128);
  const smokeTexture=new THREE.CanvasTexture(smokeCanvas),smoke=[];
  for(let i=0;i<18;i++){
    const m=new THREE.SpriteMaterial({map:smokeTexture,transparent:true,opacity:0,depthWrite:false,color:'#f5f8e8'});
    const s=new THREE.Sprite(m);s.renderOrder=3;scene.add(s);smoke.push(s);
  }

  // Sparse pollen motes, seen mostly where the sunlight crosses the clearing.
  const r=random(29),motePositions=new Float32Array(95*3),seeds=[];
  for(let i=0;i<95;i++)seeds.push([r()*34-17,r()*9+.4,r()*31-10,r()*6.28]);
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(motePositions,3));
  const motes=new THREE.Points(geometry,new THREE.PointsMaterial({color:'#fff4bd',size:.035,transparent:true,opacity:.58,depthWrite:false,sizeAttenuation:true}));scene.add(motes);

  return {update(t){
    uniforms.uTime.value=t;
    smoke.forEach((s,i)=>{const age=(t*.12+i/18)%1;s.position.copy(chimney).add(new THREE.Vector3(Math.sin(age*4+i*.2)*age*.65+age*1.1,age*6.9,.3+age*.6));const sz=.35+age*2.8;s.scale.set(sz,sz*1.2,sz);s.material.opacity=Math.sin(age*Math.PI)*.35;});
    for(let i=0;i<seeds.length;i++){const[x,y,z,a]=seeds[i];motePositions[i*3]=x+Math.sin(t*.14+a)*.6;motePositions[i*3+1]=y+Math.sin(t*.19+a)*.35;motePositions[i*3+2]=z+Math.cos(t*.12+a)*.45;}geometry.attributes.position.needsUpdate=true;
  }};
}
