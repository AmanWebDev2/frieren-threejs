import './styles.css';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {buildSurvey,heightAt,trailX} from './heightmap.js';
import {makeTerrain,clock,sunVector} from './terrain.js';
import {makeFlora} from './flora.js';
import {makeOverlook} from './overlook.js';
import {makeSky} from './sky.js';

const host=document.querySelector('#landscape'),play=document.querySelector('#play'),walk=document.querySelector('#walk');
const hint=document.querySelector('#hint'),pad=document.querySelector('#pad');
const state={time:0,view:0,mode:'cinematic',paused:matchMedia('(prefers-reduced-motion: reduce)').matches};
const clamp=THREE.MathUtils.clamp;
start().catch(error=>{
 console.error(error);document.querySelector('#loading').hidden=true;
 const el=document.querySelector('#problem');el.hidden=false;el.textContent='The mountain scene could not load. Check WebGL 2 support and reload this page.';
});

async function start(){
 const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
 renderer.outputColorSpace=THREE.SRGBColorSpace;host.append(renderer.domElement);
 const scene=new THREE.Scene();scene.fog=new THREE.FogExp2('#bdced5',.00052);
 const camera=new THREE.PerspectiveCamera(56,1,.11,8500);
 const orbit=new OrbitControls(camera,renderer.domElement);
 orbit.enableDamping=true;orbit.enablePan=false;orbit.minDistance=2;orbit.maxDistance=170;orbit.maxPolarAngle=Math.PI*.61;
 orbit.rotateSpeed=.55;orbit.zoomSpeed=.65;
 const sun=new THREE.DirectionalLight('#fff0d5',1.9);sun.position.copy(sunVector).multiplyScalar(200);scene.add(sun);
 scene.add(new THREE.HemisphereLight('#cfe7f3','#a8ab81',1.30));
 const loader=new THREE.TextureLoader(),maps={};
 const inputs={cliff:'/alpine/cliff.webp',limestone:'/alpine/limestone.webp',meadow:'/alpine/meadow.webp',foothill:'/alpine/wooded-meadow.webp',stone:'/alpine/stone.webp',soil:'/alpine/soil.webp',talus:'/alpine/talus.webp',
  sky:'/alpine/sky.webp',oak:'/paint/oak.webp',fern:'/paint/fern.webp',wildflowers:'/paint/flowers.webp',bark:'/paint/bark.webp',daisies:'/paint/daisies.webp',bluebells:'/paint/bluebells.webp'};
 await Promise.all(Object.entries(inputs).map(async([name,url])=>{
  const map=await loader.loadAsync(url);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  if(name==='cliff'||name==='foothill')map.wrapS=map.wrapT=THREE.RepeatWrapping;
  else if(name==='sky')map.wrapS=THREE.MirroredRepeatWrapping;
  else if(name!=='daisies'&&name!=='bluebells')map.wrapS=map.wrapT=THREE.MirroredRepeatWrapping;
  maps[name]=map;
 }));
 buildSurvey();
 const terrain=makeTerrain(scene,maps),plants=makeFlora(scene,maps);
 makeSky(scene,maps.sky);makeOverlook(scene,maps);
 const look=new THREE.Vector3(),forward=new THREE.Vector3();
 const keys=new Set();
 let yaw=0,pitch=0,drag=null,dirty=true;
 function cameraPose(t){
  // A slow passage along the actual trail. Each camera has its own lens and horizon.
  const advance=10*Math.sin(t*.021),drift=Math.sin(t*.027);
  let x,z;
  if(state.view===0){
   z=29-advance;x=trailX(z)-2.1;
   camera.position.set(x,heightAt(x,z)+2.23,z);
   look.set(x-5.4,camera.position.y+4.3,z-31);camera.fov=48;
  }else if(state.view===1){
   z=5+drift*.24;x=71.8+advance*.10;
   camera.position.set(x,heightAt(x,z)+2.20,z);
   look.set(x+110,camera.position.y-4.0,z-17);camera.fov=63;
  }else{
   z=-101-advance*.19;x=trailX(z)-6.1;
   camera.position.set(x,heightAt(x,z)+12.2,z);
   look.set(trailX(z-16)+1.25,heightAt(trailX(z-16),z-16)+.1,z-16);camera.fov=44;
  }
  camera.lookAt(look);camera.updateProjectionMatrix();camera.updateMatrixWorld();orbit.target.copy(look);
 }
 function ui(){
  play.textContent=state.paused?'▶':'Ⅱ';play.setAttribute('aria-label',state.paused?'Resume motion':'Pause motion');
  walk.setAttribute('aria-pressed',String(state.mode==='walk'));
  const touch=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
  pad.hidden=state.mode!=='walk'||!touch;
  hint.textContent=state.mode==='walk'?(touch?'Drag to look · Arrows to walk':'WASD to walk · Drag to look · Esc to orbit'):(touch?'Drag to orbit · Pinch to zoom':'Drag to orbit · Scroll to zoom');
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(state.mode==='cinematic'&&Number(b.dataset.view)===state.view)));
 }
 function preset(i){
  keys.clear();drag=null;orbit.enabled=true;state.view=i;state.mode='cinematic';
  // Clear residual orbit damping before returning to a scripted camera.
  orbit.enableDamping=false;orbit.update();orbit.enableDamping=true;
  cameraPose(state.time);dirty=true;ui();
 }
 function walkMode(){
  camera.getWorldDirection(forward);yaw=Math.atan2(forward.x,-forward.z);pitch=Math.asin(clamp(forward.y,-1,1));
  state.mode='walk';orbit.enabled=false;camera.position.y=heightAt(camera.position.x,camera.position.z)+1.72;dirty=true;ui();
 }
 function exitWalk(){
  keys.clear();drag=null;state.mode='orbit';orbit.enabled=true;camera.getWorldDirection(forward);
  orbit.target.copy(camera.position).addScaledVector(forward,12);orbit.update();dirty=true;ui();
 }
 function advanceWalk(dt){
  let ahead=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
  let side=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
  const len=Math.hypot(ahead,side);
  if(len){ahead/=len;side/=len;const stride=(keys.has('ShiftLeft')||keys.has('ShiftRight')?10:4.4)*dt;
   camera.position.x=clamp(camera.position.x+(Math.sin(yaw)*ahead+Math.cos(yaw)*side)*stride,-1950,1950);
   camera.position.z=clamp(camera.position.z+(-Math.cos(yaw)*ahead+Math.sin(yaw)*side)*stride,-1950,1950);
  }
  camera.position.y=heightAt(camera.position.x,camera.position.z)+1.72;
  forward.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
  camera.lookAt(look.copy(camera.position).add(forward));
 }
 orbit.addEventListener('start',()=>{if(state.mode==='cinematic'){state.mode='orbit';ui();}dirty=true;});
 orbit.addEventListener('change',()=>{dirty=true;});
 walk.onclick=()=>state.mode==='walk'?exitWalk():walkMode();
 play.onclick=()=>{state.paused=!state.paused;ui();};
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>preset(Number(b.dataset.view)));
 const dragSurface=renderer.domElement;
 dragSurface.addEventListener('pointerdown',e=>{
  if(state.mode!=='walk')return;drag=e.pointerId;dragSurface.setPointerCapture(drag);
 });
 dragSurface.addEventListener('pointermove',e=>{
  if(drag!==e.pointerId||state.mode!=='walk')return;
  yaw+=e.movementX*.003;pitch=clamp(pitch-e.movementY*.003,-1.22,1.22);dirty=true;
 });
 dragSurface.addEventListener('lostpointercapture',()=>{drag=null;});
 document.querySelectorAll('[data-key]').forEach(b=>{
  b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);});
  b.addEventListener('lostpointercapture',()=>keys.delete(b.dataset.key));
 });
 document.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();if(!e.repeat)play.click();return;}
  if(e.code==='Escape'&&state.mode==='walk')exitWalk();
  if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){
   e.preventDefault();if(state.mode!=='walk')walkMode();keys.add(e.code);
  } else if(e.code.startsWith('Shift'))keys.add(e.code);
 });
 document.addEventListener('keyup',e=>keys.delete(e.code));
 window.addEventListener('blur',()=>{keys.clear();drag=null;});
 function draw(dt=0){
  if(state.mode==='cinematic')cameraPose(state.time);
  else if(state.mode==='walk')advanceWalk(dt);
  else{
   orbit.update();camera.position.y=Math.max(camera.position.y,heightAt(camera.position.x,camera.position.z)+.65);
   camera.lookAt(orbit.target);
  }
  terrain.update(camera.position.x,camera.position.z);plants.update(camera.position.x,camera.position.z);
  clock.value=state.time;renderer.render(scene,camera);dirty=false;
 }
 function resize(){
  const w=host.clientWidth,h=host.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(1500000/(w*h))));renderer.setSize(w,h,false);dirty=true;
 }
 const observer=new ResizeObserver(resize);observer.observe(host);resize();ui();draw();
 document.querySelector('#loading').hidden=true;
 window.__shotReady=true;
 window.__seek=t=>{state.time=Number(t)||0;state.paused=true;preset(state.view);draw();return state.time;};
 window.__scene={camera,renderer,scene,controls:orbit,state,draw,heightAt};
 let previous=performance.now();
 renderer.setAnimationLoop(now=>{
  const dt=Math.max(0,Math.min(.08,(now-previous)/1000));previous=now;if(document.hidden)return;
  if(!state.paused)state.time+=dt;
  if(!state.paused||dirty||state.mode==='orbit'||(state.mode==='walk'&&keys.size))draw(dt);
 });
 window.addEventListener('pagehide',e=>{
  if(e.persisted)return;
  renderer.setAnimationLoop(null);observer.disconnect();orbit.dispose();
  const geos=new Set(),mats=new Set();scene.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)mats.add(o.material);if(o.isInstancedMesh)o.dispose();});
  geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());Object.values(maps).forEach(m=>m.dispose());renderer.dispose();
 },{once:true});
}
