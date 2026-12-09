import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {brushMaterial,windowGlass} from './brushwork.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {random,noise2} from '../world.js';
import {material,Batch,leafGeometry} from './materials.js';

export function makeCottage(scene){
  const root=new THREE.Group();root.position.set(0,.2,0);root.scale.set(1,.91,1.23);scene.add(root);
  const rng=random(186),collections=new Map();
  const plaster=brushMaterial('plaster'), wood=brushMaterial('timber','#c9c3c4');
  const darkWood=brushMaterial('timber','#b9b9bd'), stone=brushMaterial('stone');
  const glass=windowGlass();
  const iron=new THREE.MeshLambertMaterial({color:'#515049'});
  function add(geo,mat,pos=[0,0,0],rot=[0,0,0]){
    const m=new THREE.Matrix4().compose(new THREE.Vector3(...pos),new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),new THREE.Vector3(1,1,1));
    geo.applyMatrix4(m);if(!collections.has(mat))collections.set(mat,[]);collections.get(mat).push(geo);
  }
  function box(w,h,d,mat,pos,rot) {
    const bevel = (mat===wood || mat===darkWood || mat===stone) && Math.min(w,h,d)>.095;
    const geo = bevel ? new RoundedBoxGeometry(w,h,d,1,.035) : new THREE.BoxGeometry(w,h,d).toNonIndexed();
    add(geo,mat,pos,rot);
  }
  function beam(a,b,width=.22,depth=.23,mat=wood){
    const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),delta=bv.clone().sub(av),g=new RoundedBoxGeometry(width,delta.length(),depth,1,.018);
    const m=new THREE.Matrix4().compose(av.clone().add(bv).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()),new THREE.Vector3(1,1,1));g.applyMatrix4(m);if(!collections.has(mat))collections.set(mat,[]);collections.get(mat).push(g);
  }
  // A solid, two-storey timber frame, with a separate triangular gable at each end.
  box(10.8,.66,12.1,stone,[0,-.03,0]);box(10.65,6.65,11.9,plaster,[0,3.6,0]);
  const triangle=new THREE.Shape();triangle.moveTo(-5.4,6.9);triangle.lineTo(5.4,6.9);triangle.lineTo(0,12.2);triangle.closePath();
  const gable=new THREE.ShapeGeometry(triangle);
  const uv=gable.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)+5.4)/10.8,(uv.getY(i)-6.9)/6.65);
  add(gable.clone(),plaster,[0,0,5.98]);add(gable,plaster,[0,0,-5.98],[0,Math.PI,0]);
  for(const z of [6.04,-6.04]){
    for(const x of [-5.3,-2.7,.4,3.1,5.3])beam([x,.22,z],[x+(rng()-.5)*.13,7,z],.24,.25);
    for(const y of [.52,3.45,6.92])box(11.1,.27,.28,wood,[0,y,z]);
    beam([-5.15,.65,z+.03],[-3.0,3.35,z+.03],.23,.24);
    beam([-2.55,3.35,z+.03],[-1.4,.65,z+.03],.23,.24);
    beam([3.23,.65,z+.03],[5.15,3.35,z+.03],.23,.24);
    beam([0,6.95,z],[0,12.15,z],.25,.28);
    beam([-3.0,9.25,z],[0,10.2,z],.24,.25);beam([0,10.2,z],[3.0,9.25,z],.24,.25);
    beam([-5.5,6.95,z],[-.02,12.4,z],.26,.31);beam([5.5,6.95,z],[.02,12.4,z],.26,.31);
  }
  for(const x of [-5.42,5.42]){
    for(const z of [-5.8,-3.1,-.2,2.8,5.8])box(.25,6.8,.24,darkWood,[x,3.6,z]);
    for(const y of [.5,3.45,6.9])box(.27,.25,12.2,darkWood,[x,y,0]);
    beam([x,.7,-5.6],[x,3.3,-3.4],.24,.23,darkWood);beam([x,3.3,2.4],[x,.7,.1],.24,.23,darkWood);
  }
  // Individually laid, staggered slate shingles, with tiny irregularities in the eaves.
  const pitch=Math.atan2(5.8,6.2),slopeLength=Math.hypot(5.8,6.2);
  const roofBase=brushMaterial('slate','#5e6769');
  const roofTiles=new Batch(new THREE.BoxGeometry(.65,.065,.45),brushMaterial('slate'),{cast:true,receive:true});
  const roofPalette=['#9796a3','#92959f','#9699a4','#818895','#969793','#928e98','#828692'];
  for(const side of [-1,1]){
    box(slopeLength,.13,13.3,roofBase,[side*3.1,9.3,0],[0,0,-side*pitch]);
    for(let row=0;row<20;row++)for(let col=0;col<33;col++){
      const d=(row+.3)*slopeLength/20,x=side*d*Math.cos(pitch),y=12.23-d*Math.sin(pitch),z=-6.65+col*.415+(row%2)*.20;
      roofTiles.add([x,y+.12+rng()*.035,z],[.98+rng()*.06,.9+rng()*.3,.98+rng()*.06],[0,(rng()-.5)*.055,-side*pitch+(rng()-.5)*.035],roofPalette[Math.floor(rng()*roofPalette.length)]);
    }
    // Warm fascia and a dark underside, generous enough to cast a real eave shadow.
    box(.22,.28,13.55,wood,[side*6.25,6.55,0]);
    for(const z of [-6.85,6.85])beam([side*6.3,6.55,z],[0,12.4,z],.23,.3,wood);
  }
  roofTiles.finish(root);
  const ridgeBatch=new Batch(new THREE.CylinderGeometry(.14,.14,.45,8,1,false,0,Math.PI),material('#717970'));
  for(let i=0;i<31;i++)ridgeBatch.add([0,12.35,-6.6+i*.44],[1,1,1],[Math.PI/2,0,0]);ridgeBatch.finish(root);

  function windowUnit(x,y,z,w=1.35,h=1.65,side=false){
    // Reusable plane orientation places the same frames on the facade and side wall.
    const transform=(px,py,pz)=>side?[x+pz,y+py,z+px]:[x+px,y+py,z+pz];
    const dims=(a,b,c)=>side?[c,b,a]:[a,b,c];
    box(...dims(w+.25,h+.28,.16),darkWood,transform(0,0,0));
    box(...dims(w,h,.06),glass,transform(0,0,side?-.1:.1));
    for(let col=0;col<5;col++)box(...dims(.023,h,.055),wood,transform(-w/2+(col+1)*w/6,0,side?-.17:.17));
    for(let row=0;row<5;row++)box(...dims(w,.024,.055),wood,transform(0,-h/2+(row+1)*h/6,side?-.17:.17));
    box(...dims(w+.32,.10,.37),wood,transform(0,-h/2-.12,0));
  }
  windowUnit(-1.9,2.05,6.14,1.05,1.8);windowUnit(3.9,2.05,6.14,1.05,1.8);
  windowUnit(-.75,5.14,6.14,1.52,1.55);windowUnit(3.86,5.12,6.14,.97,1.45);windowUnit(-4.04,5.08,6.14,.91,1.36);
  for(const z of [-3.6,.5,3.8]){windowUnit(-5.55,2.1,z,1.4,2.15,true);windowUnit(-5.55,5.1,z,1.4,1.6,true);}
  // Front door: separate boards, iron strap hinges, ring handle and a stone doorstep.
  box(1.79,2.83,.22,darkWood,[1.5,1.73,6.15]);
  for(const x of [.63,2.37])box(.13,2.84,.16,wood,[x,1.72,6.24]);
  box(1.92,.16,.22,wood,[1.50,3.13,6.25],[0,0,.009]);
  for(let i=0;i<6;i++)box(.245,2.5,.06,wood,[.855+i*.255,1.7,6.29]);
  for(const y of [.9,2.45]){
    box(1.25,.065,.04,iron,[1.45,y,6.36]);
    add(new THREE.CylinderGeometry(.055,.055,.04,8),iron,[.87,y,6.4],[Math.PI/2,0,0]);
  }
  box(.16,.25,.035,iron,[2.05,1.57,6.355]);
  add(new THREE.TorusGeometry(.10,.018,6,18),iron,[2.05,1.5,6.42]);
  for(const y of [.9,2.45])for(const x of [.95,1.35,1.8])
    add(new THREE.SphereGeometry(.027,7,4),iron,[x,y,6.392]);
  box(2.4,.46,1.05,stone,[1.5,.02,6.65]);
  box(2.65,.34,.62,stone,[1.47,-.14,7.30],[0,-.023,0]);
  // The reference's tall ladder is gently tilted against the eaves.
  for(const x of [-4.1,-3.35])beam([x,.05,7.4],[x,8.0,5.95],.09,.11,darkWood);
  for(let i=0;i<18;i++){const t=i/18,y=.35+t*7.5,z=7.4-t*1.45;beam([-4.15,y,z],[-3.30,y,z],.065,.08,wood);}
  // A pale block chimney emerges through the far roof slope.
  const chimney=new Batch(new THREE.BoxGeometry(.52,.30,.51),material('#f3f0dc'));
  for(let j=0;j<9;j++)for(let k=0;k<4;k++){
    const x=-2.55+(k%2)*.53+(j%2)*.07,z=-2.1+Math.floor(k/2)*.52;
    chimney.add([x,10.0+j*.31,z],[1,1,1],[0,rng()*.015,0],j%3?'#c5c4ae':'#aaa999');
  }
  chimney.finish(root);box(1.37,.17,1.35,stone,[-2.28,12.82,-1.85]);box(.8,.05,.8,iron,[-2.28,12.93,-1.85]);

  // Moss and small ivy leaves follow the actual pitched roof surface.
  const ivy=new Batch(leafGeometry(),material('#f7ffe8',{foliage:true}),{cast:false,receive:true});
  for(let i=0;i<3100;i++){
    const x=-rng()*6.1,z=(rng()-.5)*13.2;
    const stripe=Math.sin(z*.85+x*.65)+Math.sin(x*1.7-z*.3)*.4;
    if(stripe<.7&&noise2(x*.9+8,z*.8)<.68)continue;
    const y=12.25-Math.abs(x)*Math.tan(pitch)+.15;
    const size=.10+rng()*.16;
    ivy.add([x,y,z],[size,size,size],[0,rng()*6.28,pitch],new THREE.Color().setHSL(.22+rng()*.07,.38+rng()*.2,.32+rng()*.2));
  }
  ivy.finish(root);
  // A pot worn pale at the lip, with sage within reach of the kitchen door.
  const potX=3.12,potZ=6.78,potY=-.25;
  const clay=brushMaterial('stone','#b7795b');
  const profile=[[.20,0],[.23,.045],[.31,.31],[.30,.40],[.33,.42],[.33,.47],[.27,.48],[.26,.40]];
  add(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),22),clay,[potX,potY,potZ]);
  add(new THREE.CylinderGeometry(.272,.26,.035,22),darkWood,[potX,potY+.425,potZ]);
  const herb=new Batch(leafGeometry(),new THREE.MeshLambertMaterial({color:'#faf5df',side:THREE.DoubleSide}));
  for(let i=0;i<13;i++){
    const a=i*2.40,h=.22+rng()*.31,dx=.22*Math.cos(a),dz=.19*Math.sin(a);
    const start=[potX+dx*.38,potY+.42,potZ+dz*.38],end=[potX+dx,potY+.42+h,potZ+dz];
    beam(start,end,.012,.012,darkWood);
    for(let j=0;j<5;j++){
      const t=.22+j*.17,size=.13+(1-t)*.05;
      herb.add(start.map((v,k)=>v+(end[k]-v)*t),[size*.92,size,size],[0,a+(j%2)*Math.PI,-.28],j%2?'#82956c':'#9da67b');
    }
  }
  herb.finish(root);
  // Old barrel beside the front steps.
  const barrelWood=wood;
  for(let i=0;i<18;i++){
    const a=i/18*Math.PI*2;
    box(.155,1.25,.12,barrelWood,[6.55+Math.sin(a)*.42,.65,6.3+Math.cos(a)*.42],[0,a,0]);
  }
  for(const y of [.2,.65,1.08])add(new THREE.TorusGeometry(.47,.028,5,28),iron,[6.55,y,6.3],[Math.PI/2,0,0]);
  add(new THREE.CylinderGeometry(.42,.42,.06,18),barrelWood,[6.55,1.3,6.3]);

  // Low, irregular foundation masonry, visible beneath the plaster.
  const masonry=new Batch(new RoundedBoxGeometry(.65,.24,.34,1,.055),stone);
  for(let row=0;row<2;row++)for(let col=0;col<17;col++){
    const x=-5.4+col*.65+(row%2)*.3;if(x>.45&&x<2.5)continue;
    masonry.add([x,.13+row*.23,6.11],[.9+rng()*.15,.9+rng()*.15,1],[0,0,(rng()-.5)*.05],['#a6ae93','#d2cebc','#c5c6ac'][Math.floor(rng()*3)]);
  }
  masonry.finish(root);
  for(const [mat,geometries]of collections){
    // Generated pieces share a position/normal/UV layout, so each material is a single draw call.
    const pieces=geometries.map(g=>g.index?g.toNonIndexed():g);
    const geo=mergeGeometries(pieces,false),mesh=new THREE.Mesh(geo,mat);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);new Set([...pieces,...geometries]).forEach(g=>g.dispose());
  }
  return {root,chimney:root.localToWorld(new THREE.Vector3(-2.28,13.15,-1.85))};
}
