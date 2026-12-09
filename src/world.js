import * as THREE from 'three';

export function random(seed = 42) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
}
export function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(h(ix, iy), h(ix + 1, iy), u), THREE.MathUtils.lerp(h(ix, iy + 1), h(ix + 1, iy + 1), u), v);
}
export function fbm(x, y, octaves = 5) {
  let f = 0, a = .5;
  for (let i = 0; i < octaves; i++) { f += a * noise2(x, y); x = x * 2.03 + 7; y = y * 2.03 - 13; a *= .5; }
  return f;
}
export const SUN = new THREE.Vector3(-.74, .125, -.647).normalize();

// Shared world-space weathering and atmospheric perspective for every opaque surface.
export function surface(color, { roughness = .92, metalness = 0, texture = null, rock = false } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness, map: texture });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSun = { value: SUN };
    shader.vertexShader = 'varying vec3 vWorld;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      vec4 weatherPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
      weatherPosition = instanceMatrix * weatherPosition;
      #endif
      vWorld = (modelMatrix * weatherPosition).xyz;`);
    shader.fragmentShader = `varying vec3 vWorld;
      uniform vec3 uSun;
      float hn(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
      float n3(vec3 p){vec3 i=floor(p), f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hn(i),hn(i+vec3(1,0,0)),f.x),mix(hn(i+vec3(0,1,0)),hn(i+vec3(1,1,0)),f.x),f.y),mix(mix(hn(i+vec3(0,0,1)),hn(i+vec3(1,0,1)),f.x),mix(hn(i+vec3(0,1,1)),hn(i+vec3(1,1,1)),f.x),f.y),f.z);}
      ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float weather = n3(vWorld * .42) * .5 + n3(vWorld * 2.5) * .22 + n3(vWorld * 12.0) * .12;
      diffuseColor.rgb *= .68 + weather * .62;
      ${rock ? `float beds = sin(vWorld.y * 1.3 + n3(vWorld*.065)*9. + vWorld.x*.18)*.5+.5;
      diffuseColor.rgb *= mix(vec3(.73,.76,.75),vec3(1.13,1.06,.95),beds*.42+weather*.55);
      float worldUp = abs(normalize(cross(dFdx(vWorld),dFdy(vWorld))).y);
      float snow = smoothstep(140.,215.,vWorld.y+n3(vWorld*.05)*55.) * smoothstep(.3,.75,worldUp);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.61,.66,.67),snow*.8);` : ''}`);
    if(rock) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 dp1 = dFdx(vWorld), dp2 = dFdy(vWorld);
      vec3 wn = normalize(cross(dp1,dp2));
      float bumpH = n3(vWorld * 1.8) * .23 + n3(vWorld * 6.5) * .06;
      vec3 rr1 = cross(dp2,wn), rr2 = cross(wn,dp1);
      float det = dot(dp1,rr1);
      vec3 grad = sign(det) * (dFdx(bumpH)*rr1+dFdy(bumpH)*rr2);
      vec3 bn = normalize(abs(det)*wn-grad*.65);
      normal = normalize(mat3(viewMatrix)*bn);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', `
      float dd = length(cameraPosition-vWorld);
      float haze = 1.0-exp(-dd*.00054);
      vec3 viewDir = normalize(vWorld-cameraPosition);
      float sa = pow(max(0.,dot(normalize(viewDir.xz),normalize(uSun.xz))),12.);
      vec3 hazeCol = mix(vec3(.32,.43,.52),vec3(.88,.62,.34),sa*.66);
      float valley = exp(-max(vWorld.y+25.,0.)*.025) * (1.-exp(-dd*.0014));
      gl_FragColor.rgb = mix(gl_FragColor.rgb,hazeCol,clamp(haze+valley*.26,0.,.90));
      float lum = dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722));
      gl_FragColor.rgb *= min(1.,14./max(lum,.001));
    `);
  };
  mat.customProgramCacheKey = () => `weather-atmosphere-${rock}`;
  return mat;
}

export function heightAt(x, z) {
  const r = Math.hypot(x, z);
  const slope = Math.pow(Math.max(0, r - 28), .93) * .64 + THREE.MathUtils.smoothstep(r,34,58)*19;
  const rough = (fbm(x * .035, z * .035) - .46) * 17 + (noise2(x * .23, z * .23) - .5) * 2.8;
  const plateau = 24.2 + (noise2(x * .08, z * .08) - .5) * .9;
  return plateau - slope + rough * THREE.MathUtils.smoothstep(r, 24, 48)
    + Math.exp(-((x + 55) ** 2 / 700 + (z + 28) ** 2 / 2300)) * 12;
}

export function makeTerrain(scene) {
  const rng = random(146);
  const terrain = new THREE.PlaneGeometry(500, 500, 220, 220);
  terrain.rotateX(-Math.PI / 2);
  const p = terrain.attributes.position;
  const cols = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = heightAt(x, z);
    p.setY(i, y);
    const k = fbm(x * .12 + 40, z * .12 - 20);
    const c = new THREE.Color().setRGB(.19 + k * .23, .19 + k * .205, .155 + k * .16);
    cols.push(c.r, c.g, c.b);
  }
  terrain.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  terrain.computeVertexNormals();
  const groundMat = surface('#b1a88c', { rock: true }); groundMat.vertexColors = true;
  const ground = new THREE.Mesh(terrain, groundMat); ground.receiveShadow = true; scene.add(ground);

  // Continuous high-resolution ranges, with ridged erosion and an irregular snow line.
  const farGeo = new THREE.PlaneGeometry(4800, 3200, 340, 260); farGeo.rotateX(-Math.PI / 2);
  const farP = farGeo.attributes.position;
  const peaks = [[-850,-950,300,400],[-350,-1400,410,450],[420,-1100,340,390],[1050,-1700,490,540],[-1650,-1900,470,500],[1600,-650,280,500],[50,-2300,500,600]];
  for (let i = 0; i < farP.count; i++) {
    const x = farP.getX(i), z = farP.getZ(i) - 1320;
    let peak = 0;
    for (const [px,pz,ph,sz] of peaks) peak = Math.max(peak, ph * Math.exp(-((x-px)**2/(sz*sz)+(z-pz)**2/(sz*sz*.6))));
    let h = -100 + peak*.70;
    const ridges = 1 - Math.abs(noise2(x*.006,z*.006)*2-1);
    h += (ridges * 40 + fbm(x*.014,z*.014)*42) * THREE.MathUtils.smoothstep(-z, 180, 600);
    h += (noise2(x*.04,z*.04)-.5)*10;
    farP.setXYZ(i, x, h, z);
  }
  farGeo.computeVertexNormals();
  const ranges = new THREE.Mesh(farGeo, surface('#646e6a',{rock:true})); scene.add(ranges);

  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  const rv=rockGeo.attributes.position;
  for(let i=0;i<rv.count;i++){const x=rv.getX(i),y=rv.getY(i),z=rv.getZ(i),v=.82+noise2(x*7+y*3,z*8)*.35;rv.setXYZ(i,x*v,y*v,z*v);}
  rockGeo.computeVertexNormals();
  const rockMat = surface('#7a7766',{rock:true});
  const rocks = new THREE.InstancedMesh(rockGeo,rockMat,850);
  rocks.castShadow = true; rocks.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for(let i=0;i<850;i++){
    const a=rng()*Math.PI*2,r=22+Math.pow(rng(),.7)*145;
    const x=Math.sin(a)*r,z=Math.cos(a)*r,y=heightAt(x,z);
    const s=.18+Math.pow(rng(),3)*2.0;
    dummy.position.set(x,y+s*.12,z);dummy.scale.set(s*(.8+rng()),s*(.3+rng()*.65),s);dummy.rotation.set(rng(),rng()*6,rng()*.6);dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix);
  }
  scene.add(rocks);

  // A narrow switchback footpath wears into the summit.
  const path = [];
  for(let i=0;i<90;i++){
    const t=i/89,z=11+t*133,x=7+Math.sin(t*6)*20+t*25;
    path.push(new THREE.Vector3(x,heightAt(x,z)+.12,z));
  }
  const vertices=[],indices=[];
  for(let i=0;i<path.length;i++){
    const cur=path[i],next=path[Math.min(i+1,path.length-1)],prev=path[Math.max(0,i-1)];
    const side=new THREE.Vector3().subVectors(next,prev).cross(new THREE.Vector3(0,1,0)).normalize().multiplyScalar(1.15);
    for(const sign of [-1,1]){const x=cur.x+side.x*sign,z=cur.z+side.z*sign;vertices.push(x,heightAt(x,z)+.13,z);}
    if(i<path.length-1){const j=i*2;indices.push(j,j+1,j+2,j+1,j+3,j+2);}
  }
  const pathGeo=new THREE.BufferGeometry();pathGeo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));pathGeo.setIndex(indices);pathGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(pathGeo,surface('#90816b')));

  // Dry alpine grass is individual geometry rather than a texture painted on the mountain.
  const gv=[],gc=[];
  for(let i=0;i<10500;i++){
    const a=rng()*6.283,r=20+Math.sqrt(rng())*112,x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(Math.abs(x-(7+Math.sin((z-11)/133*6)*20+(z-11)/133*25))<2.3 && z>11)continue;
    const y=heightAt(x,z),h=.18+rng()*.65,w=.025+rng()*.045,ang=rng()*6.28;
    for(let j=0;j<2;j++){
      const dx=Math.cos(ang+j*1.57)*w,dz=Math.sin(ang+j*1.57)*w;
      gv.push(x-dx,y,z-dz,x+dx,y,z+dz,x+.15,y+h,z+.09);
      const v=.35+rng()*.25;
      for(let k=0;k<3;k++)gc.push(v*.94,v*.86,v*.47);
    }
  }
  const grassGeo=new THREE.BufferGeometry();grassGeo.setAttribute('position',new THREE.Float32BufferAttribute(gv,3));grassGeo.setAttribute('color',new THREE.Float32BufferAttribute(gc,3));grassGeo.computeVertexNormals();
  const grassMat=surface('#b0ac7d');grassMat.vertexColors=true;grassMat.side=THREE.DoubleSide;scene.add(new THREE.Mesh(grassGeo,grassMat));
  makeTrees(scene,rng);
}

function makeTrees(scene,rng){
  const trunks=[],branches=[];
  // Sparse, wind-shaped conifers with layered branch masses.
  for(let i=0;i<92;i++){
    const a=rng()*6.28,r=48+rng()*130,x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(z>70&&x>0)continue;
    const y=heightAt(x,z),h=4+rng()*7.5;
    trunks.push({x,y,z,h});
    for(let k=0;k<7;k++){
      const t=k/7,spread=(1-t)*h*.22+.14;
      branches.push({x:x+Math.sin(k*2.4)*spread*.18,y:y+h*(.22+t*.7),z,h:h*.28,r:spread,rot:rng()*6});
    }
  }
  const dummy=new THREE.Object3D();
  const ts=new THREE.InstancedMesh(new THREE.CylinderGeometry(.065,.15,1,5),surface('#4b4332'),trunks.length);
  trunks.forEach((v,i)=>{dummy.position.set(v.x,v.y+v.h*.5,v.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,v.h,1);dummy.updateMatrix();ts.setMatrixAt(i,dummy.matrix);});ts.castShadow=true;scene.add(ts);
  const foliage=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,7,1),surface('#343f30'),branches.length);
  branches.forEach((v,i)=>{dummy.position.set(v.x,v.y,v.z);dummy.rotation.set(.04,v.rot,.1);dummy.scale.set(v.r,v.h,v.r*.8);dummy.updateMatrix();foliage.setMatrixAt(i,dummy.matrix);});foliage.castShadow=true;foliage.receiveShadow=true;scene.add(foliage);
}
